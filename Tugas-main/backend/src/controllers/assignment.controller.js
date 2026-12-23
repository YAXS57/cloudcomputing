const { validationResult } = require('express-validator');
const prisma = require('../config/database');
const { toLetterGrade } = require('../utils/grades');

// TEACHER: Create assignment in a course
const createAssignment = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: errors.array()[0].msg, errors: errors.array() });
    }

    const { courseId, moduleId, title, description, deadline, maxScore, weight } = req.body;

    const course = await prisma.course.findFirst({
      where: { id: courseId, teacherId: req.user.id },
    });
    if (!course) {
      return res.status(404).json({ success: false, message: 'Mata kuliah tidak ditemukan atau Anda tidak memiliki akses.' });
    }

    if (moduleId) {
      const mod = await prisma.courseModule.findFirst({ where: { id: moduleId, courseId } });
      if (!mod) {
        return res.status(404).json({ success: false, message: 'Pertemuan tidak ditemukan pada mata kuliah ini.' });
      }
    }

    const assignment = await prisma.assignment.create({
      data: {
        courseId,
        moduleId: moduleId || null,
        title: title.trim(),
        description: description.trim(),
        deadline: new Date(deadline),
        maxScore: maxScore ? parseFloat(maxScore) : 100,
        weight: weight !== undefined && weight !== '' && weight !== null ? parseFloat(weight) : null,
      },
      include: {
        course: { select: { id: true, code: true, title: true } },
        module: { select: { id: true, weekNumber: true, title: true } },
        _count: { select: { submissions: true } },
      },
    });

    res.status(201).json({ success: true, message: 'Tugas berhasil dibuat.', data: assignment });
  } catch (error) {
    console.error('Create assignment error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// TEACHER: Get all assignments across teacher's courses (optional ?courseId= filter)
const getTeacherAssignments = async (req, res) => {
  try {
    const { courseId } = req.query;

    const assignments = await prisma.assignment.findMany({
      where: {
        course: { teacherId: req.user.id },
        ...(courseId && { courseId }),
      },
      include: {
        course: {
          select: {
            id: true,
            code: true,
            title: true,
            semester: true,
            _count: { select: { enrollments: true } },
          },
        },
        module: { select: { id: true, weekNumber: true, title: true } },
        _count: { select: { submissions: true } },
      },
      orderBy: { deadline: 'asc' },
    });

    res.json({ success: true, data: assignments });
  } catch (error) {
    console.error('Get teacher assignments error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// TEACHER: Get one assignment with submitted AND not-submitted students
const getAssignmentWithSubmissions = async (req, res) => {
  try {
    const { id } = req.params;

    const assignment = await prisma.assignment.findFirst({
      where: { id, course: { teacherId: req.user.id } },
      include: {
        course: {
          select: {
            id: true,
            code: true,
            title: true,
            semester: true,
            enrollments: {
              include: {
                student: { select: { id: true, name: true, email: true, nimNip: true, department: true } },
              },
              orderBy: { student: { name: 'asc' } },
            },
          },
        },
        module: { select: { id: true, weekNumber: true, title: true } },
        submissions: {
          include: {
            student: { select: { id: true, name: true, email: true, nimNip: true, department: true } },
          },
          orderBy: { submittedAt: 'desc' },
        },
      },
    });

    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Tugas tidak ditemukan.' });
    }

    const submittedIds = new Set(assignment.submissions.map((s) => s.studentId));
    const notSubmittedStudents = assignment.course.enrollments
      .map((e) => e.student)
      .filter((student) => !submittedIds.has(student.id));

    const submissions = assignment.submissions.map((s) => ({
      ...s,
      isLate: new Date(s.submittedAt) > new Date(assignment.deadline),
      letterGrade:
        s.grade !== null ? toLetterGrade((s.grade / assignment.maxScore) * 100) : null,
    }));

    const { enrollments, ...courseInfo } = assignment.course;

    res.json({
      success: true,
      data: {
        ...assignment,
        course: courseInfo,
        totalStudents: enrollments.length,
        submissions,
        notSubmittedStudents,
      },
    });
  } catch (error) {
    console.error('Get assignment with submissions error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// TEACHER: Update assignment
const updateAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, deadline, moduleId, maxScore, weight } = req.body;

    const existing = await prisma.assignment.findFirst({
      where: { id, course: { teacherId: req.user.id } },
    });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Tugas tidak ditemukan.' });
    }

    const updated = await prisma.assignment.update({
      where: { id },
      data: {
        ...(title !== undefined && { title: title.trim() }),
        ...(description !== undefined && { description: description.trim() }),
        ...(deadline !== undefined && { deadline: new Date(deadline) }),
        ...(moduleId !== undefined && { moduleId: moduleId || null }),
        ...(maxScore !== undefined && { maxScore: parseFloat(maxScore) }),
        ...(weight !== undefined && { weight: weight === '' || weight === null ? null : parseFloat(weight) }),
      },
    });

    res.json({ success: true, message: 'Tugas berhasil diperbarui.', data: updated });
  } catch (error) {
    console.error('Update assignment error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// TEACHER: Delete assignment
const deleteAssignment = async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await prisma.assignment.findFirst({
      where: { id, course: { teacherId: req.user.id } },
    });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Tugas tidak ditemukan.' });
    }

    await prisma.assignment.delete({ where: { id } });

    res.json({ success: true, message: 'Tugas berhasil dihapus.' });
  } catch (error) {
    console.error('Delete assignment error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// STUDENT: Get all assignments from enrolled courses
const getStudentAssignments = async (req, res) => {
  try {
    const { courseId } = req.query;

    const assignments = await prisma.assignment.findMany({
      where: {
        course: {
          enrollments: { some: { studentId: req.user.id } },
        },
        ...(courseId && { courseId }),
      },
      include: {
        course: {
          select: {
            id: true,
            code: true,
            title: true,
            semester: true,
            teacher: { select: { id: true, name: true } },
          },
        },
        module: { select: { id: true, weekNumber: true, title: true } },
        submissions: {
          where: { studentId: req.user.id },
          select: {
            id: true,
            submittedAt: true,
            grade: true,
            feedback: true,
            fileUrl: true,
            fileName: true,
            note: true,
          },
        },
      },
      orderBy: { deadline: 'asc' },
    });

    const assignmentsWithStatus = assignments.map((a) => {
      const sub = a.submissions[0] || null;
      return {
        ...a,
        mySubmission: sub
          ? {
              ...sub,
              isLate: new Date(sub.submittedAt) > new Date(a.deadline),
              letterGrade: sub.grade !== null ? toLetterGrade((sub.grade / a.maxScore) * 100) : null,
            }
          : null,
        isSubmitted: !!sub,
        isExpired: new Date(a.deadline) < new Date(),
        submissions: undefined,
      };
    });

    res.json({ success: true, data: assignmentsWithStatus });
  } catch (error) {
    console.error('Get student assignments error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

module.exports = {
  createAssignment,
  getTeacherAssignments,
  getAssignmentWithSubmissions,
  updateAssignment,
  deleteAssignment,
  getStudentAssignments,
};
