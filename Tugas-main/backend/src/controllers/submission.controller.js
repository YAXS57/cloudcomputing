const { validationResult } = require('express-validator');
const prisma = require('../config/database');
const { uploadToR2, deleteFromR2ByUrl } = require('../utils/r2Upload');
const { toLetterGrade } = require('../utils/grades');

// STUDENT: Submit assignment (must be enrolled in the course)
const submitAssignment = async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const { note } = req.body;

    if (!req.file) {
      return res.status(400).json({ success: false, message: 'File tugas wajib diunggah.' });
    }

    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: { course: { select: { id: true, title: true } } },
    });
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Tugas tidak ditemukan.' });
    }

    // Verify student enrollment
    const enrollment = await prisma.enrollment.findUnique({
      where: { courseId_studentId: { courseId: assignment.courseId, studentId: req.user.id } },
    });
    if (!enrollment) {
      return res.status(403).json({ success: false, message: 'Anda tidak terdaftar di mata kuliah tugas ini.' });
    }

    if (new Date(assignment.deadline) < new Date()) {
      return res.status(400).json({ success: false, message: 'Deadline sudah lewat. Tidak bisa mengumpulkan tugas.' });
    }

    const { fileUrl, fileName } = await uploadToR2(req.file, `submissions/${assignment.courseId}`);

    const existingSubmission = await prisma.submission.findUnique({
      where: { assignmentId_studentId: { assignmentId, studentId: req.user.id } },
    });

    let submission;
    if (existingSubmission) {
      await deleteFromR2ByUrl(existingSubmission.fileUrl);
      submission = await prisma.submission.update({
        where: { assignmentId_studentId: { assignmentId, studentId: req.user.id } },
        data: {
          fileUrl,
          fileName,
          note: note ? note.trim() : null,
          submittedAt: new Date(),
          grade: null,
          feedback: null,
        },
        include: {
          student: { select: { id: true, name: true, nimNip: true } },
          assignment: { select: { title: true, maxScore: true } },
        },
      });
    } else {
      submission = await prisma.submission.create({
        data: {
          assignmentId,
          studentId: req.user.id,
          fileUrl,
          fileName,
          note: note ? note.trim() : null,
        },
        include: {
          student: { select: { id: true, name: true, nimNip: true } },
          assignment: { select: { title: true, maxScore: true } },
        },
      });
    }

    res.status(201).json({ success: true, message: 'Tugas berhasil dikumpulkan.', data: submission });
  } catch (error) {
    console.error('Submit assignment error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// TEACHER: Grade a submission
const gradeSubmission = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, message: errors.array()[0].msg, errors: errors.array() });
    }

    const { submissionId } = req.params;
    const { grade, feedback } = req.body;

    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
      include: {
        assignment: {
          include: { course: { select: { teacherId: true } } },
        },
      },
    });

    if (!submission) {
      return res.status(404).json({ success: false, message: 'Submission tidak ditemukan.' });
    }

    if (submission.assignment.course.teacherId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Anda tidak memiliki akses untuk menilai tugas ini.' });
    }

    const numericGrade = parseFloat(grade);
    if (numericGrade < 0 || numericGrade > submission.assignment.maxScore) {
      return res.status(400).json({
        success: false,
        message: `Nilai harus antara 0 sampai ${submission.assignment.maxScore}.`,
      });
    }

    const updated = await prisma.submission.update({
      where: { id: submissionId },
      data: {
        grade: numericGrade,
        feedback: feedback ? feedback.trim() : null,
      },
      include: {
        student: { select: { id: true, name: true, email: true, nimNip: true } },
        assignment: { select: { title: true, maxScore: true } },
      },
    });

    res.json({
      success: true,
      message: 'Nilai berhasil disimpan.',
      data: {
        ...updated,
        letterGrade: toLetterGrade((updated.grade / updated.assignment.maxScore) * 100),
      },
    });
  } catch (error) {
    console.error('Grade submission error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

// STUDENT: Get my submission for an assignment
const getMySubmission = async (req, res) => {
  try {
    const { assignmentId } = req.params;

    const submission = await prisma.submission.findUnique({
      where: { assignmentId_studentId: { assignmentId, studentId: req.user.id } },
      include: { assignment: { select: { title: true, deadline: true, maxScore: true } } },
    });

    res.json({ success: true, data: submission || null });
  } catch (error) {
    console.error('Get my submission error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

module.exports = { submitAssignment, gradeSubmission, getMySubmission };
