const express = require('express');
const { body } = require('express-validator');
const {
  createAssignment,
  getTeacherAssignments,
  getAssignmentWithSubmissions,
  updateAssignment,
  deleteAssignment,
  getStudentAssignments,
} = require('../controllers/assignment.controller');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');

const router = express.Router();

router.use(authenticate);

// TEACHER routes
router.post('/', requireRole('TEACHER'), [
  body('courseId').trim().notEmpty().withMessage('Mata kuliah wajib dipilih.'),
  body('title').trim().notEmpty().withMessage('Judul tugas wajib diisi.'),
  body('description').trim().notEmpty().withMessage('Deskripsi tugas wajib diisi.'),
  body('deadline').isISO8601().withMessage('Format deadline tidak valid. Gunakan format ISO 8601.'),
  body('maxScore').optional().isFloat({ min: 1, max: 1000 }).withMessage('Skor maksimal tidak valid.'),
  body('weight').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0, max: 100 }).withMessage('Bobot harus 0-100%.'),
], createAssignment);

router.get('/teacher', requireRole('TEACHER'), getTeacherAssignments);
router.get('/teacher/:id', requireRole('TEACHER'), getAssignmentWithSubmissions);
router.put('/:id', requireRole('TEACHER'), updateAssignment);
router.delete('/:id', requireRole('TEACHER'), deleteAssignment);

// STUDENT routes
router.get('/student', requireRole('STUDENT'), getStudentAssignments);

module.exports = router;
