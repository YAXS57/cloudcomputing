const prisma = require('../config/database');

const getDashboardSummary = async (req, res) => {
  try {
    const now = new Date();

    if (req.user.role === 'TEACHER') {
      const [courses, ungradedCount, totalSubmissions, announcements, upcomingAssignments] = await Promise.all([
        prisma.course.findMany({
          where: { teacherId: req.user.id },
          include: {
            _count: { select: { enrollments: true, assignments: true, materials: true, modules: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.submission.count({
          where: { grade: null, assignment: { course: { teacherId: req.user.id } } },
        }),
        prisma.submission.count({
          where: { assignment: { course: { teacherId: req.user.id } } },
        }),
        prisma.announcement.findMany({
          where: { course: { teacherId: req.user.id } },
          include: {
            course: { select: { id: true, code: true, title: true } },
            author: { select: { name: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        prisma.assignment.findMany({
          where: { course: { teacherId: req.user.id }, deadline: { gte: now } },
          include: {
            course: {
              select: {
                id: true,
                code: true,
                title: true,
                _count: { select: { enrollments: true } },
              },
            },
            _count: { select: { submissions: true } },
          },
          orderBy: { deadline: 'asc' },
          take: 5,
        }),
      ]);

      const totalStudents = courses.reduce((acc, c) => acc + c._count.enrollments, 0);
      const totalCredits = courses.reduce((acc, c) => acc + c.credits, 0);

      return res.json({
        success: true,
        data: {
          stats: {
            totalCourses: courses.length,
            totalStudents,
            totalCredits,
            ungradedSubmissions: ungradedCount,
            totalSubmissions,
          },
          courses,
          upcomingAssignments,
          recentAnnouncements: announcements,
        },
      });
    }

    // STUDENT dashboard
    const enrollments = await prisma.enrollment.findMany({
      where: { studentId: req.user.id },
      include: {
        course: {
          include: {
            teacher: { select: { name: true } },
            _count: { select: { assignments: true, materials: true, modules: true } },
            assignments: {
              select: {
                id: true,
                deadline: true,
                maxScore: true,
                submissions: {
                  where: { studentId: req.user.id },
                  select: { id: true, grade: true },
                },
              },
            },
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });

    const courseIds = enrollments.map((e) => e.courseId);

    const [upcomingAssignments, recentAnnouncements] = courseIds.length
      ? await Promise.all([
          prisma.assignment.findMany({
            where: { courseId: { in: courseIds }, deadline: { gte: now } },
            include: {
              course: { select: { id: true, code: true, title: true } },
              submissions: {
                where: { studentId: req.user.id },
                select: { id: true, grade: true },
              },
            },
            orderBy: { deadline: 'asc' },
            take: 6,
          }),
          prisma.announcement.findMany({
            where: { courseId: { in: courseIds } },
            include: {
              course: { select: { id: true, code: true, title: true } },
              author: { select: { name: true } },
            },
            orderBy: { createdAt: 'desc' },
            take: 5,
          }),
        ])
      : [[], []];

    let totalCredits = 0;
    let totalAssignments = 0;
    let submittedCount = 0;
    let pendingCount = 0;
    const normalizedGrades = [];

    const courses = enrollments.map(({ course }) => {
      totalCredits += course.credits;
      const cTotal = course.assignments.length;
      const cSubmitted = course.assignments.filter((a) => a.submissions.length > 0).length;
      const cPending = course.assignments.filter(
        (a) => a.submissions.length === 0 && new Date(a.deadline) >= now
      ).length;

      totalAssignments += cTotal;
      submittedCount += cSubmitted;
      pendingCount += cPending;

      course.assignments.forEach((a) => {
        const sub = a.submissions[0];
        if (sub && sub.grade !== null && sub.grade !== undefined) {
          normalizedGrades.push((sub.grade / a.maxScore) * 100);
        }
      });

      return {
        id: course.id,
        code: course.code,
        title: course.title,
        description: course.description,
        semester: course.semester,
        credits: course.credits,
        schedule: course.schedule,
        color: course.color,
        teacher: course.teacher,
        _count: course._count,
        progress: {
          totalAssignments: cTotal,
          submittedCount: cSubmitted,
          pendingCount: cPending,
          percent: cTotal > 0 ? Math.round((cSubmitted / cTotal) * 100) : 0,
        },
      };
    });

    const averageGrade =
      normalizedGrades.length > 0
        ? Math.round((normalizedGrades.reduce((a, b) => a + b, 0) / normalizedGrades.length) * 10) / 10
        : null;

    res.json({
      success: true,
      data: {
        stats: {
          totalCourses: courses.length,
          totalCredits,
          pendingAssignments: pendingCount,
          submittedAssignments: submittedCount,
          totalAssignments,
          averageGrade,
        },
        courses,
        upcomingAssignments: upcomingAssignments.map((a) => ({
          id: a.id,
          title: a.title,
          deadline: a.deadline,
          course: a.course,
          isSubmitted: a.submissions.length > 0,
        })),
        recentAnnouncements,
      },
    });
  } catch (error) {
    console.error('Get dashboard summary error:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server.' });
  }
};

module.exports = { getDashboardSummary };

