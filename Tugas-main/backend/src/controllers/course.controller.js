const { validationResult } = require('express-validator');
const prisma = require('../config/database');
const { uploadToR2, deleteFromR2ByUrl } = require('../utils/r2Upload');
const { generateEnrollCode, toLetterGrade } = require('../utils/grades');

const ALLOWED_COLORS = ['navy', 'emerald', 'indigo', 'amber', 'rose', 'teal'];

// Helper: verify access to course (owner teacher OR enrolled student)
const verifyCourseAccess = async (courseId, user) => {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, teacherId: true },
  });
  if (!course) return { error: 'Mata kuliah tidak ditemukan.', status: 404 };

  if (user.role === 'TEACHER') {
    if (course.teacherId !== user.id) {
      return { error: 'Anda bukan dosen pengampu mata kuliah ini.', status: 403 };
    }
    return { course, isOwner: true };
  }

  const enrollment = await prisma.enrollment.findUnique({
    where: { courseId_studentId: { courseId, studentId: user.id } },
  });
  if (!enrollment) {
    return { error: 'Anda belum terdaftar pada mata kuliah ini.', status: 403 };
  }
  return { course, isOwner: false };
};

// GET /api/courses
const getCourses = async (req, res) => {
  try {
    if (req.user.role === 'TEACHER') {
      const courses = await prisma.course.findMany({
        where: { teacherId: req.user.id },
        include: {
          teacher: { select: { id: true, name: true, email: true, nimNip: true } },
          _count: {
            select: {
              enrollments: true,
              modules: true,
              materials: true,
              assignments: true,
              announcements: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });
      return res.json({ success: true, data: courses });
    }

    // STUDENT: enrolled courses with progress
    const enrollments = await prisma.enrollment.findMany({
      where: { studentId: req.user.id },
      include: {
        course: {
          include: {
            teacher: { select: { id: true, name: true, email: true, nimNip: true } },
            _count: {
              select: {
                enrollments: true,
                modules: true,
                materials: true,
                assignments: true,
                announcements: true,
              },
            },
            assignments: {
              select: {
                id: true,
                deadline: true,
                submissions: {
                  where: { studentId: req.user.id },
                  select: { id: true, grade: true },
                },
              },
            },
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });

    const data = enrollments.map(({ course, enrolledAt }) => {
      const totalAssignments = course.assignments.length;
      const submittedCount = course.assignments.filter((a) => a.submissions.length > 0).length;
      const pendingCount = course.assignments.filter(
        (a) => a.submissions.length === 0 && new Date(a.deadline) >= new Date()
      ).length;
      const progress = totalAssignments > 0 ? Math.round((submittedCount / totalAssignments) * 100) : 0;

      return {
        id: course.id,
        code: course.code,
        title: course.title,
        description: course.description,
        semester: course.semester,
        credits: course.credits,
        schedule: course.schedule,
        color: course.color,
        teacher: course.teacher,
        enrolledAt,
        _count: course._count,
        progress: {
          totalAssignments,
          submittedCount,
          pendingCount,
          percent: progress,
        },
      };
    });

    res.json({ success: true, data });
  } catch (error) {
    console.error('Get courses error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// POST /api/courses (TEACHER)
const createCourse = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: errors.array()[0].msg, errors: errors.array() });
    }

    const { code, title, description, semester, credits, schedule, color } = req.body;

    // Ensure unique enroll code
    let enrollCode = generateEnrollCode(code);
    while (await prisma.course.findUnique({ where: { enrollCode } })) {
      enrollCode = generateEnrollCode(code);
    }

    const course = await prisma.course.create({
      data: {
        code: code.trim().toUpperCase(),
        title: title.trim(),
        description: description.trim(),
        semester: semester.trim(),
        credits: credits ? parseInt(credits, 10) : 3,
        schedule: schedule ? schedule.trim() : null,
        color: ALLOWED_COLORS.includes(color) ? color : 'navy',
        enrollCode,
        teacherId: req.user.id,
      },
      include: {
        teacher: { select: { id: true, name: true, email: true, nimNip: true } },
        _count: {
          select: {
            enrollments: true,
            modules: true,
            materials: true,
            assignments: true,
            announcements: true,
          },
        },
      },
    });

    // Automatically create Pertemuan 1 starter module
    await prisma.courseModule.create({
      data: {
        courseId: course.id,
        weekNumber: 1,
        title: 'Pengantar Mata Kuliah & Kontrak Perkuliahan',
        description: 'Silabus, rencana pembelajaran semester (RPS), dan tata tertib perkuliahan.',
      },
    });

    res.status(201).json({
      success: true,
      message: 'Mata kuliah berhasil dibuat.',
      data: { ...course, _count: { ...course._count, modules: 1 } },
    });
  } catch (error) {
    console.error('Create course error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// GET /api/courses/:id
const getCourseDetail = async (req, res) => {
  try {
    const { id } = req.params;
    const access = await verifyCourseAccess(id, req.user);
    if (access.error) {
      return res.status(access.status).json({ success: false, message: access.error });
    }

    const course = await prisma.course.findUnique({
      where: { id },
      include: {
        teacher: { select: { id: true, name: true, email: true, nimNip: true, department: true } },
        _count: { select: { enrollments: true, materials: true, assignments: true, announcements: true } },
        modules: {
          orderBy: { weekNumber: 'asc' },
          include: {
            materials: { orderBy: { createdAt: 'asc' } },
            assignments: {
              orderBy: { deadline: 'asc' },
              include: {
                _count: { select: { submissions: true } },
                ...(req.user.role === 'STUDENT' && {
                  submissions: {
                    where: { studentId: req.user.id },
                    select: { id: true, fileUrl: true, fileName: true, note: true, submittedAt: true, grade: true, feedback: true },
                  },
                }),
              },
            },
          },
        },
        materials: {
          where: { moduleId: null },
          orderBy: { createdAt: 'desc' },
        },
        assignments: {
          orderBy: { deadline: 'asc' },
          include: {
            module: { select: { id: true, weekNumber: true, title: true } },
            _count: { select: { submissions: true } },
            ...(req.user.role === 'STUDENT' && {
              submissions: {
                where: { studentId: req.user.id },
                select: { id: true, fileUrl: true, fileName: true, note: true, submittedAt: true, grade: true, feedback: true },
              },
            }),
          },
        },
        announcements: {
          orderBy: { createdAt: 'desc' },
          include: {
            author: { select: { id: true, name: true, role: true } },
          },
        },
      },
    });

    // Normalize student submission info
    const mapAssignment = (a) => {
      const mySubmission = req.user.role === 'STUDENT' ? (a.submissions?.[0] || null) : undefined;
      const { submissions, ...rest } = a;
      return {
        ...rest,
        isExpired: new Date(a.deadline) < new Date(),
        ...(req.user.role === 'STUDENT' && {
          mySubmission,
          isSubmitted: !!mySubmission,
          isLate: mySubmission ? new Date(mySubmission.submittedAt) > new Date(a.deadline) : false,
        }),
      };
    };

    const result = {
      ...course,
      enrollCode: req.user.role === 'TEACHER' ? course.enrollCode : undefined,
      modules: course.modules.map((m) => ({
        ...m,
        assignments: m.assignments.map(mapAssignment),
      })),
      assignments: course.assignments.map(mapAssignment),
      unassignedMaterials: course.materials,
    };
    delete result.materials;

    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Get course detail error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// PUT /api/courses/:id (TEACHER)
const updateCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const access = await verifyCourseAccess(id, req.user);
    if (access.error) {
      return res.status(access.status).json({ success: false, message: access.error });
    }

    const { code, title, description, semester, credits, schedule, color } = req.body;

    const updated = await prisma.course.update({
      where: { id },
      data: {
        ...(code && { code: code.trim().toUpperCase() }),
        ...(title && { title: title.trim() }),
        ...(description && { description: description.trim() }),
        ...(semester && { semester: semester.trim() }),
        ...(credits !== undefined && { credits: parseInt(credits, 10) }),
        ...(schedule !== undefined && { schedule: schedule ? schedule.trim() : null }),
        ...(color && ALLOWED_COLORS.includes(color) && { color }),
      },
    });

    res.json({ success: true, message: 'Mata kuliah berhasil diperbarui.', data: updated });
  } catch (error) {
    console.error('Update course error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// DELETE /api/courses/:id (TEACHER)
const deleteCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const access = await verifyCourseAccess(id, req.user);
    if (access.error) {
      return res.status(access.status).json({ success: false, message: access.error });
    }

    await prisma.course.delete({ where: { id } });
    res.json({ success: true, message: 'Mata kuliah berhasil dihapus.' });
  } catch (error) {
    console.error('Delete course error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// POST /api/courses/join (STUDENT)
const joinCourse = async (req, res) => {
  try {
    const { enrollCode } = req.body;
    if (!enrollCode || !enrollCode.trim()) {
      return res.status(400).json({ success: false, message: 'Kode kelas wajib diisi.' });
    }

    const normalized = enrollCode.trim().toUpperCase();
    const course = await prisma.course.findUnique({
      where: { enrollCode: normalized },
      include: { teacher: { select: { name: true } } },
    });

    if (!course) {
      return res.status(404).json({ success: false, message: 'Kode kelas tidak ditemukan. Periksa kembali kode dari dosen.' });
    }

    const existing = await prisma.enrollment.findUnique({
      where: { courseId_studentId: { courseId: course.id, studentId: req.user.id } },
    });

    if (existing) {
      return res.status(409).json({ success: false, message: 'Anda sudah terdaftar di mata kuliah ini.' });
    }

    await prisma.enrollment.create({
      data: { courseId: course.id, studentId: req.user.id },
    });

    res.status(201).json({
      success: true,
      message: `Berhasil bergabung ke mata kuliah ${course.code} - ${course.title}.`,
      data: { id: course.id, code: course.code, title: course.title },
    });
  } catch (error) {
    console.error('Join course error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// DELETE /api/courses/:id/leave (STUDENT)
const leaveCourse = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.enrollment.findUnique({
      where: { courseId_studentId: { courseId: id, studentId: req.user.id } },
    });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Anda tidak terdaftar di mata kuliah ini.' });
    }
    await prisma.enrollment.delete({
      where: { courseId_studentId: { courseId: id, studentId: req.user.id } },
    });
    res.json({ success: true, message: 'Berhasil keluar dari mata kuliah.' });
  } catch (error) {
    console.error('Leave course error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// GET /api/courses/:id/participants
const getParticipants = async (req, res) => {
  try {
    const { id } = req.params;
    const access = await verifyCourseAccess(id, req.user);
    if (access.error) {
      return res.status(access.status).json({ success: false, message: access.error });
    }

    const course = await prisma.course.findUnique({
      where: { id },
      select: {
        id: true,
        enrollCode: true,
        teacher: { select: { id: true, name: true, email: true, nimNip: true, department: true, role: true } },
        enrollments: {
          orderBy: { student: { name: 'asc' } },
          include: {
            student: { select: { id: true, name: true, email: true, nimNip: true, department: true, role: true } },
          },
        },
      },
    });

    res.json({
      success: true,
      data: {
        enrollCode: req.user.role === 'TEACHER' ? course.enrollCode : undefined,
        teacher: course.teacher,
        students: course.enrollments.map((e) => ({
          ...e.student,
          enrolledAt: e.enrolledAt,
        })),
      },
    });
  } catch (error) {
    console.error('Get participants error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// DELETE /api/courses/:id/participants/:studentId (TEACHER)
const removeParticipant = async (req, res) => {
  try {
    const { id, studentId } = req.params;
    const access = await verifyCourseAccess(id, req.user);
    if (access.error) {
      return res.status(access.status).json({ success: false, message: access.error });
    }

    await prisma.enrollment.delete({
      where: { courseId_studentId: { courseId: id, studentId } },
    });

    res.json({ success: true, message: 'Mahasiswa berhasil dikeluarkan dari kelas.' });
  } catch (error) {
    console.error('Remove participant error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// GET /api/courses/:id/grades
const getCourseGrades = async (req, res) => {
  try {
    const { id } = req.params;
    const access = await verifyCourseAccess(id, req.user);
    if (access.error) {
      return res.status(access.status).json({ success: false, message: access.error });
    }

    const assignments = await prisma.assignment.findMany({
      where: { courseId: id },
      orderBy: { deadline: 'asc' },
      select: {
        id: true,
        title: true,
        deadline: true,
        maxScore: true,
        weight: true,
        submissions: {
          where: req.user.role === 'STUDENT' ? { studentId: req.user.id } : undefined,
          select: {
            id: true,
            studentId: true,
            grade: true,
            feedback: true,
            submittedAt: true,
            fileName: true,
            fileUrl: true,
          },
        },
      },
    });

    const computeAverage = (rows) => {
      const graded = rows.filter((r) => r.grade !== null && r.grade !== undefined);
      if (graded.length === 0) return null;

      // Use weighted average if all graded items have positive weights
      const hasWeights = graded.every((r) => r.weight && r.weight > 0);
      if (hasWeights) {
        const totalWeight = graded.reduce((sum, r) => sum + r.weight, 0);
        const weightedSum = graded.reduce((sum, r) => sum + (r.normalizedScore * r.weight), 0);
        return Math.round((weightedSum / totalWeight) * 10) / 10;
      }

      const avg = graded.reduce((sum, r) => sum + r.normalizedScore, 0) / graded.length;
      return Math.round(avg * 10) / 10;
    };

    if (req.user.role === 'STUDENT') {
      const items = assignments.map((a) => {
        const sub = a.submissions[0] || null;
        const normalizedScore = sub && sub.grade !== null ? (sub.grade / a.maxScore) * 100 : null;
        return {
          assignmentId: a.id,
          title: a.title,
          deadline: a.deadline,
          maxScore: a.maxScore,
          weight: a.weight,
          submitted: !!sub,
          submittedAt: sub?.submittedAt || null,
          grade: sub?.grade ?? null,
          normalizedScore,
          feedback: sub?.feedback || null,
          letterGrade: toLetterGrade(normalizedScore),
        };
      });

      const average = computeAverage(items);
      return res.json({
        success: true,
        data: {
          mode: 'STUDENT',
          items,
          average,
          letterGrade: toLetterGrade(average),
        },
      });
    }

    // TEACHER gradebook matrix
    const enrollments = await prisma.enrollment.findMany({
      where: { courseId: id },
      include: {
        student: { select: { id: true, name: true, email: true, nimNip: true } },
      },
      orderBy: { student: { name: 'asc' } },
    });

    const columns = assignments.map((a) => ({
      id: a.id,
      title: a.title,
      maxScore: a.maxScore,
      weight: a.weight,
      deadline: a.deadline,
    }));

    const rows = enrollments.map(({ student }) => {
      const scores = assignments.map((a) => {
        const sub = a.submissions.find((s) => s.studentId === student.id);
        const normalizedScore = sub && sub.grade !== null ? (sub.grade / a.maxScore) * 100 : null;
        return {
          assignmentId: a.id,
          submissionId: sub?.id || null,
          submitted: !!sub,
          grade: sub?.grade ?? null,
          normalizedScore,
          weight: a.weight,
        };
      });
      const average = computeAverage(scores);
      return {
        student,
        scores,
        submittedCount: scores.filter((s) => s.submitted).length,
        average,
        letterGrade: toLetterGrade(average),
      };
    });

    res.json({
      success: true,
      data: {
        mode: 'TEACHER',
        columns,
        rows,
      },
    });
  } catch (error) {
    console.error('Get course grades error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// POST /api/courses/:id/modules (TEACHER)
const createModule = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: errors.array()[0].msg, errors: errors.array() });
    }

    const { id } = req.params;
    const access = await verifyCourseAccess(id, req.user);
    if (access.error) {
      return res.status(access.status).json({ success: false, message: access.error });
    }

    const { weekNumber, title, description } = req.body;
    const week = parseInt(weekNumber, 10);

    const existing = await prisma.courseModule.findUnique({
      where: { courseId_weekNumber: { courseId: id, weekNumber: week } },
    });
    if (existing) {
      return res.status(409).json({ success: false, message: `Pertemuan ke-${week} sudah ada di mata kuliah ini.` });
    }

    const created = await prisma.courseModule.create({
      data: {
        courseId: id,
        weekNumber: week,
        title: title.trim(),
        description: description ? description.trim() : null,
      },
      include: { materials: true, assignments: true },
    });

    res.status(201).json({ success: true, message: 'Pertemuan berhasil ditambahkan.', data: created });
  } catch (error) {
    console.error('Create module error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// PUT /api/courses/:id/modules/:moduleId (TEACHER)
const updateModule = async (req, res) => {
  try {
    const { id, moduleId } = req.params;
    const access = await verifyCourseAccess(id, req.user);
    if (access.error) {
      return res.status(access.status).json({ success: false, message: access.error });
    }

    const { weekNumber, title, description } = req.body;
    const existing = await prisma.courseModule.findFirst({ where: { id: moduleId, courseId: id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Pertemuan tidak ditemukan.' });
    }

    const updated = await prisma.courseModule.update({
      where: { id: moduleId },
      data: {
        ...(weekNumber !== undefined && { weekNumber: parseInt(weekNumber, 10) }),
        ...(title !== undefined && { title: title.trim() }),
        ...(description !== undefined && { description: description ? description.trim() : null }),
      },
    });

    res.json({ success: true, message: 'Pertemuan berhasil diperbarui.', data: updated });
  } catch (error) {
    console.error('Update module error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// DELETE /api/courses/:id/modules/:moduleId (TEACHER)
const deleteModule = async (req, res) => {
  try {
    const { id, moduleId } = req.params;
    const access = await verifyCourseAccess(id, req.user);
    if (access.error) {
      return res.status(access.status).json({ success: false, message: access.error });
    }

    const existing = await prisma.courseModule.findFirst({ where: { id: moduleId, courseId: id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Pertemuan tidak ditemukan.' });
    }

    await prisma.courseModule.delete({ where: { id: moduleId } });
    res.json({ success: true, message: 'Pertemuan berhasil dihapus.' });
  } catch (error) {
    console.error('Delete module error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// POST /api/courses/:id/materials (TEACHER) - FILE upload ke R2 atau LINK/VIDEO
const createMaterial = async (req, res) => {
  try {
    const { id } = req.params;
    const access = await verifyCourseAccess(id, req.user);
    if (access.error) {
      return res.status(access.status).json({ success: false, message: access.error });
    }

    const { title, description, type = 'FILE', moduleId, externalUrl } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Judul materi wajib diisi.' });
    }

    if (moduleId) {
      const mod = await prisma.courseModule.findFirst({ where: { id: moduleId, courseId: id } });
      if (!mod) {
        return res.status(404).json({ success: false, message: 'Pertemuan tidak ditemukan.' });
      }
    }

    let fileUrl = '';
    let fileName = null;
    const materialType = ['FILE', 'LINK', 'VIDEO'].includes(type) ? type : 'FILE';

    if (materialType === 'FILE') {
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'File materi wajib diunggah.' });
      }
      const uploaded = await uploadToR2(req.file, `materials/${id}`);
      fileUrl = uploaded.fileUrl;
      fileName = uploaded.fileName;
    } else {
      if (!externalUrl || !/^https?:\/\//i.test(externalUrl.trim())) {
        return res.status(400).json({ success: false, message: 'URL materi harus dimulai dengan http:// atau https://.' });
      }
      fileUrl = externalUrl.trim();
    }

    const material = await prisma.material.create({
      data: {
        courseId: id,
        moduleId: moduleId || null,
        title: title.trim(),
        description: description ? description.trim() : null,
        type: materialType,
        fileUrl,
        fileName,
      },
    });

    res.status(201).json({ success: true, message: 'Materi berhasil ditambahkan.', data: material });
  } catch (error) {
    console.error('Create material error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// DELETE /api/courses/:id/materials/:materialId (TEACHER)
const deleteMaterial = async (req, res) => {
  try {
    const { id, materialId } = req.params;
    const access = await verifyCourseAccess(id, req.user);
    if (access.error) {
      return res.status(access.status).json({ success: false, message: access.error });
    }

    const material = await prisma.material.findFirst({ where: { id: materialId, courseId: id } });
    if (!material) {
      return res.status(404).json({ success: false, message: 'Materi tidak ditemukan.' });
    }

    if (material.type === 'FILE') {
      await deleteFromR2ByUrl(material.fileUrl);
    }

    await prisma.material.delete({ where: { id: materialId } });
    res.json({ success: true, message: 'Materi berhasil dihapus.' });
  } catch (error) {
    console.error('Delete material error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// POST /api/courses/:id/announcements (TEACHER)
const createAnnouncement = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: errors.array()[0].msg, errors: errors.array() });
    }

    const { id } = req.params;
    const access = await verifyCourseAccess(id, req.user);
    if (access.error) {
      return res.status(access.status).json({ success: false, message: access.error });
    }

    const { title, content } = req.body;
    const announcement = await prisma.announcement.create({
      data: {
        courseId: id,
        authorId: req.user.id,
        title: title.trim(),
        content: content.trim(),
      },
      include: {
        author: { select: { id: true, name: true, role: true } },
      },
    });

    res.status(201).json({ success: true, message: 'Pengumuman berhasil dipublikasikan.', data: announcement });
  } catch (error) {
    console.error('Create announcement error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// DELETE /api/courses/:id/announcements/:announcementId (TEACHER)
const deleteAnnouncement = async (req, res) => {
  try {
    const { id, announcementId } = req.params;
    const access = await verifyCourseAccess(id, req.user);
    if (access.error) {
      return res.status(access.status).json({ success: false, message: access.error });
    }

    const existing = await prisma.announcement.findFirst({ where: { id: announcementId, courseId: id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Pengumuman tidak ditemukan.' });
    }

    await prisma.announcement.delete({ where: { id: announcementId } });
    res.json({ success: true, message: 'Pengumuman berhasil dihapus.' });
  } catch (error) {
    console.error('Delete announcement error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

module.exports = {
  getCourses,
  createCourse,
  getCourseDetail,
  updateCourse,
  deleteCourse,
  joinCourse,
  leaveCourse,
  getParticipants,
  removeParticipant,
  getCourseGrades,
  createModule,
  updateModule,
  deleteModule,
  createMaterial,
  deleteMaterial,
  createAnnouncement,
  deleteAnnouncement,
};

