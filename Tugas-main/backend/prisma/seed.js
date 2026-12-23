require('dotenv').config();
const bcrypt = require('bcryptjs');
const prisma = require('../src/config/database');

async function main() {
  console.log('🌱 Seeding database EduCampus E-Learning...');

  const passwordHash = await bcrypt.hash('password123', 12);

  const teacher = await prisma.user.upsert({
    where: { email: 'dosen@kampus.ac.id' },
    update: {},
    create: {
      name: 'Dr. Budi Santoso, M.Kom.',
      email: 'dosen@kampus.ac.id',
      password: passwordHash,
      role: 'TEACHER',
      nimNip: '198504122010121001',
      department: 'Teknik Informatika',
    },
  });

  const students = await Promise.all([
    prisma.user.upsert({
      where: { email: 'siti@mahasiswa.ac.id' },
      update: {},
      create: {
        name: 'Siti Rahmawati',
        email: 'siti@mahasiswa.ac.id',
        password: passwordHash,
        role: 'STUDENT',
        nimNip: '230101001',
        department: 'Teknik Informatika',
      },
    }),
    prisma.user.upsert({
      where: { email: 'andi@mahasiswa.ac.id' },
      update: {},
      create: {
        name: 'Andi Pratama',
        email: 'andi@mahasiswa.ac.id',
        password: passwordHash,
        role: 'STUDENT',
        nimNip: '230101002',
        department: 'Teknik Informatika',
      },
    }),
    prisma.user.upsert({
      where: { email: 'dewi@mahasiswa.ac.id' },
      update: {},
      create: {
        name: 'Dewi Lestari',
        email: 'dewi@mahasiswa.ac.id',
        password: passwordHash,
        role: 'STUDENT',
        nimNip: '230101003',
        department: 'Sistem Informasi',
      },
    }),
  ]);

  const course1 = await prisma.course.upsert({
    where: { enrollCode: 'IF21-WEB1' },
    update: {},
    create: {
      code: 'IF2101',
      title: 'Pemrograman Web Lanjut',
      description:
        'Membahas pengembangan aplikasi web modern berbasis arsitektur client-server, RESTful API, autentikasi JWT, React/Next.js, dan deployment cloud.',
      semester: 'Ganjil 2026/2027',
      credits: 3,
      schedule: 'Senin, 08:00 - 10:30 · Lab Komputer 2',
      enrollCode: 'IF21-WEB1',
      color: 'navy',
      teacherId: teacher.id,
    },
  });

  const course2 = await prisma.course.upsert({
    where: { enrollCode: 'IF22-BD02' },
    update: {},
    create: {
      code: 'IF2204',
      title: 'Sistem Basis Data',
      description:
        'Perancangan skema relasional, normalisasi, transaksi ACID, optimasi query SQL, dan integrasi ORM modern dengan PostgreSQL.',
      semester: 'Ganjil 2026/2027',
      credits: 3,
      schedule: 'Rabu, 13:00 - 15:30 · Gedung B R.304',
      enrollCode: 'IF22-BD02',
      color: 'emerald',
      teacherId: teacher.id,
    },
  });

  // Enroll all students into course1, and first two into course2
  for (const student of students) {
    await prisma.enrollment.upsert({
      where: { courseId_studentId: { courseId: course1.id, studentId: student.id } },
      update: {},
      create: { courseId: course1.id, studentId: student.id },
    });
  }
  for (const student of students.slice(0, 2)) {
    await prisma.enrollment.upsert({
      where: { courseId_studentId: { courseId: course2.id, studentId: student.id } },
      update: {},
      create: { courseId: course2.id, studentId: student.id },
    });
  }

  // Modules for course1
  const mod1 = await prisma.courseModule.upsert({
    where: { courseId_weekNumber: { courseId: course1.id, weekNumber: 1 } },
    update: {},
    create: {
      courseId: course1.id,
      weekNumber: 1,
      title: 'Kontrak Perkuliahan & Arsitektur Web Modern',
      description: 'Pengantar RPS, cara kerja HTTP, pemisahan frontend-backend, dan pengenalan ekosistem JavaScript.',
    },
  });

  const mod2 = await prisma.courseModule.upsert({
    where: { courseId_weekNumber: { courseId: course1.id, weekNumber: 2 } },
    update: {},
    create: {
      courseId: course1.id,
      weekNumber: 2,
      title: 'RESTful API dengan Node.js & Express',
      description: 'Merancang endpoint CRUD, validasi input, middleware autentikasi, dan penanganan error standar.',
    },
  });

  // Sample materials (links & video)
  const existingMaterials = await prisma.material.count({ where: { courseId: course1.id } });
  if (existingMaterials === 0) {
    await prisma.material.createMany({
      data: [
        {
          courseId: course1.id,
          moduleId: mod1.id,
          title: 'Dokumentasi Resmi Next.js (App Router)',
          description: 'Bacaan pendamping minggu pertama mengenai routing dan Server Components.',
          type: 'LINK',
          fileUrl: 'https://nextjs.org/docs',
        },
        {
          courseId: course1.id,
          moduleId: mod2.id,
          title: 'Referensi Express.js Routing & Middleware',
          description: 'Panduan struktur folder API yang rapi dan mudah diuji.',
          type: 'LINK',
          fileUrl: 'https://expressjs.com/en/guide/routing.html',
        },
      ],
    });
  }

  // Sample announcements
  const existingAnnouncements = await prisma.announcement.count({ where: { courseId: course1.id } });
  if (existingAnnouncements === 0) {
    await prisma.announcement.create({
      data: {
        courseId: course1.id,
        authorId: teacher.id,
        title: 'Selamat Datang di Perkuliahan Semester Ganjil 2026/2027',
        content:
          'Silakan pelajari kontrak perkuliahan pada Pertemuan 1 dan pastikan seluruh mahasiswa sudah memiliki repositori GitHub pribadi sebelum pertemuan berikutnya.',
      },
    });
  }

  // Sample assignments
  const existingAssignments = await prisma.assignment.count({ where: { courseId: course1.id } });
  if (existingAssignments === 0) {
    const in5Days = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const in14Days = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    const a1 = await prisma.assignment.create({
      data: {
        courseId: course1.id,
        moduleId: mod1.id,
        title: 'Tugas 1: Analisis Arsitektur Aplikasi Web',
        description:
          'Pilih 1 aplikasi web kampus atau komersial lalu buat diagram arsitektur frontend, backend, database, dan object storage dalam format PDF (maks. 4 halaman).',
        deadline: in5Days,
        maxScore: 100,
        weight: 15,
      },
    });

    await prisma.assignment.create({
      data: {
        courseId: course1.id,
        moduleId: mod2.id,
        title: 'Tugas 2: Implementasi REST API Autentikasi',
        description:
          'Bangun endpoint register, login, dan get profile menggunakan Express.js + Prisma + JWT. Kumpulkan tautan dokumentasi atau file ZIP source code.',
        deadline: in14Days,
        maxScore: 100,
        weight: 20,
      },
    });

    await prisma.submission.create({
      data: {
        assignmentId: a1.id,
        studentId: students[0].id,
        fileUrl: 'https://example.com/sample-submission-siti.pdf',
        fileName: 'Analisis_Arsitektur_Siti_230101001.pdf',
        note: 'Berikut laporan analisis arsitektur e-learning yang telah saya susun, Pak.',
        grade: 90,
        feedback: 'Diagram sangat jelas dan pemisahan layer penyimpanan file sudah tepat. Pertahankan!',
      },
    });
  }

  console.log('✅ Seed selesai!');
  console.log('   Dosen     : dosen@kampus.ac.id / password123');
  console.log('   Mahasiswa : siti@mahasiswa.ac.id / password123');
  console.log('   Kode Kelas: IF21-WEB1 (Pemrograman Web Lanjut), IF22-BD02 (Sistem Basis Data)');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

