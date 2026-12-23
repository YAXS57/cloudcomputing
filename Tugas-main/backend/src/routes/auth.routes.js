const express = require('express');
const { body } = require('express-validator');
const { register, login, getMe, updateProfile } = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.post('/register', [
  body('name').trim().notEmpty().withMessage('Nama lengkap wajib diisi.'),
  body('email').isEmail().withMessage('Format email tidak valid.').normalizeEmail(),
  body('password').isLength({ min: 6 }).withMessage('Password minimal 6 karakter.'),
  body('role').optional().isIn(['TEACHER', 'STUDENT']).withMessage('Role tidak valid.'),
  body('nimNip').optional().isString(),
  body('department').optional().isString(),
], register);

router.post('/login', [
  body('email').isEmail().withMessage('Format email tidak valid.').normalizeEmail(),
  body('password').notEmpty().withMessage('Password wajib diisi.'),
], login);

router.get('/me', authenticate, getMe);

router.patch('/profile', authenticate, [
  body('name').optional().trim().notEmpty().withMessage('Nama tidak boleh kosong.'),
  body('nimNip').optional().isString(),
  body('department').optional().isString(),
], updateProfile);

module.exports = router;
