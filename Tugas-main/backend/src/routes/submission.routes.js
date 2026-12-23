const express = require('express');
const { body } = require('express-validator');
const { submitAssignment, gradeSubmission, getMySubmission } = require('../controllers/submission.controller');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');
const { upload } = require('../middleware/upload');

const router = express.Router();

router.use(authenticate);

// STUDENT: Submit assignment
router.post('/:assignmentId', requireRole('STUDENT'), upload.single('file'), submitAssignment);

// STUDENT: Get my submission
router.get('/:assignmentId/mine', requireRole('STUDENT'), getMySubmission);

// TEACHER: Grade submission
router.patch('/:submissionId/grade', requireRole('TEACHER'), [
  body('grade').isFloat({ min: 0 }).withMessage('Nilai harus berupa angka positif.'),
  body('feedback').optional({ nullable: true }).isString(),
], gradeSubmission);

module.exports = router;
