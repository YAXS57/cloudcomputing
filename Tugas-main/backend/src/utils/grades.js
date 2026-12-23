const crypto = require('crypto');

const generateEnrollCode = (courseCode = 'KLS') => {
  const prefix = courseCode
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4) || 'KLS';
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${suffix}`;
};

const toLetterGrade = (score) => {
  if (score === null || score === undefined) return null;
  if (score >= 85) return 'A';
  if (score >= 80) return 'A-';
  if (score >= 75) return 'B+';
  if (score >= 70) return 'B';
  if (score >= 65) return 'B-';
  if (score >= 60) return 'C+';
  if (score >= 55) return 'C';
  if (score >= 45) return 'D';
  return 'E';
};

module.exports = { generateEnrollCode, toLetterGrade };

