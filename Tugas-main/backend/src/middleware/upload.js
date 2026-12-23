const multer = require('multer');

const SUBMISSION_ALLOWED_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/zip',
  'application/x-zip-compressed',
  'application/x-rar-compressed',
  'image/jpeg',
  'image/png',
  'text/plain',
];

const MATERIAL_ALLOWED_TYPES = [
  ...SUBMISSION_ALLOWED_TYPES,
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

const storage = multer.memoryStorage();

const createUploader = (allowedTypes, maxSizeMB, message) =>
  multer({
    storage,
    limits: { fileSize: maxSizeMB * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error(message), false);
      }
    },
  });

// Upload tugas mahasiswa (maks 10MB)
const upload = createUploader(
  SUBMISSION_ALLOWED_TYPES,
  10,
  'Format file tidak didukung. Hanya PDF, DOCX, ZIP, JPG, PNG, atau TXT yang diizinkan.'
);

// Upload materi perkuliahan dosen (maks 20MB)
const uploadMaterial = createUploader(
  MATERIAL_ALLOWED_TYPES,
  20,
  'Format file materi tidak didukung. Gunakan PDF, PPT/PPTX, DOC/DOCX, XLS/XLSX, ZIP, atau gambar.'
);

module.exports = { upload, uploadMaterial };
