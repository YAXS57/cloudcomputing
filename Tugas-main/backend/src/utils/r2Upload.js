const { PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const r2Client = require('../config/r2');

const LOCAL_UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');

const isPlaceholder = (val) => !val || /^your-/i.test(val.trim());

const isR2Configured = () =>
  !isPlaceholder(process.env.R2_ACCOUNT_ID) &&
  !isPlaceholder(process.env.R2_ACCESS_KEY_ID) &&
  !isPlaceholder(process.env.R2_SECRET_ACCESS_KEY) &&
  !isPlaceholder(process.env.R2_BUCKET_NAME) &&
  !isPlaceholder(process.env.R2_PUBLIC_URL);

const uploadToR2 = async (file, folder = 'submissions') => {
  const ext = path.extname(file.originalname);
  const key = `${folder}/${crypto.randomUUID()}${ext}`;

  // Production / R2 configured
  if (isR2Configured()) {
    const command = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
      ContentDisposition: `attachment; filename="${file.originalname.replace(/"/g, '')}"`,
    });

    await r2Client.send(command);

    const baseUrl = process.env.R2_PUBLIC_URL.replace(/\/$/, '');
    return { fileUrl: `${baseUrl}/${key}`, fileName: file.originalname, key };
  }

  // Local fallback storage (URL tetap disimpan di DB, bukan blob)
  const fullPath = path.join(LOCAL_UPLOAD_DIR, key);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, file.buffer);

  const port = process.env.PORT || 5000;
  const baseUrl = (process.env.LOCAL_PUBLIC_URL || `http://localhost:${port}`).replace(/\/$/, '');
  return {
    fileUrl: `${baseUrl}/uploads/${key}`,
    fileName: file.originalname,
    key,
  };
};

const deleteFromR2ByUrl = async (fileUrl) => {
  try {
    if (!fileUrl) return;

    if (isR2Configured()) {
      const baseUrl = process.env.R2_PUBLIC_URL.replace(/\/$/, '');
      if (!fileUrl.startsWith(baseUrl)) return;
      const key = fileUrl.slice(baseUrl.length + 1);
      if (!key) return;
      await r2Client.send(
        new DeleteObjectCommand({
          Bucket: process.env.R2_BUCKET_NAME,
          Key: key,
        })
      );
      return;
    }

    const uploadsMarker = '/uploads/';
    const idx = fileUrl.indexOf(uploadsMarker);
    if (idx === -1) return;
    const relKey = fileUrl.slice(idx + uploadsMarker.length);
    const fullPath = path.join(LOCAL_UPLOAD_DIR, relKey);
    if (fullPath.startsWith(LOCAL_UPLOAD_DIR) && fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch (err) {
    console.warn('Gagal menghapus file (diabaikan):', err.message);
  }
};

module.exports = { uploadToR2, deleteFromR2ByUrl, isR2Configured, LOCAL_UPLOAD_DIR };
