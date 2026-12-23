const useSqlite = process.env.USE_SQLITE === 'true';

const { PrismaClient } = useSqlite
  ? require('../../node_modules/.prisma/local-client')
  : require('@prisma/client');

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
});

if (useSqlite) {
  console.log('ℹ️  Menggunakan database lokal SQLite (prisma/dev.db)');
}

module.exports = prisma;
