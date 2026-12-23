const express = require('express');
const { body } = require('express-validator');
const {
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
} = require('../controllers/course.controller');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');
const { uploadMaterial } = require('../middleware/upload');

const router = express.Router();

router.use(authenticate);

// List courses (role-aware)
router.get('/', getCourses);

// Student join course by enrollCode
router.post('/join', requireRole('STUDENT'), joinCourse);

// Teacher create course
router.post('/', requireRole('TEACHER'), [
  body('code').trim().notEmpty().withMessage('Kode mata kuliah wajib diisi.'),
  body('title').trim().notEmpty().withMessage('Nama mata kuliah wajib diisi.'),
  body('description').trim().notEmpty().withMessage('Deskripsi mata kuliah wajib diisi.'),
  body('semester').trim().notEmpty().withMessage('Semester wajib diisi.'),
  body('credits').optional().isInt({ min: 1, max: 8 }).withMessage('SKS harus antara 1 sampai 8.'),
], createCourse);

// Course detail (teacher owner or enrolled student)
router.get('/:id', getCourseDetail);
router.put('/:id', requireRole('TEACHER'), updateCourse);
router.delete('/:id', requireRole('TEACHER'), deleteCourse);

// Student leave course
router.delete('/:id/leave', requireRole('STUDENT'), leaveCourse);

// Participants
router.get('/:id/participants', getParticipants);
router.delete('/:id/participants/:studentId', requireRole('TEACHER'), removeParticipant);

// Grades / Gradebook
router.get('/:id/grades', getCourseGrades);

// Modules (Pertemuan 1..16)
router.post('/:id/modules', requireRole('TEACHER'), [
  body('weekNumber').isInt({ min: 1, max: 16 }).withMessage('Nomor pertemuan harus antara 1 sampai 16.'),
  body('title').trim().notEmpty().withMessage('Judul pertemuan wajib diisi.'),
], createModule);
router.put('/:id/modules/:moduleId', requireRole('TEACHER'), updateModule);
router.delete('/:id/modules/:moduleId', requireRole('TEACHER'), deleteModule);

// Materials (File R2 or Link/Video)
router.post('/:id/materials', requireRole('TEACHER'), uploadMaterial.single('file'), createMaterial);
router.delete('/:id/materials/:materialId', requireRole('TEACHER'), deleteMaterial);

// Announcements
router.post('/:id/announcements', requireRole('TEACHER'), [
  body('title').trim().notEmpty().withMessage('Judul pengumuman wajib diisi.'),
  body('content').trim().notEmpty().withMessage('Isi pengumuman wajib diisi.'),
], createAnnouncement);
router.delete('/:id/announcements/:announcementId', requireRole('TEACHER'), deleteAnnouncement);

module.exports = router;

