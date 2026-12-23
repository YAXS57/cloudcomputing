"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  BookOpen,
  Clock,
  CheckCircle2,
  Award,
  Megaphone,
  Plus,
  ArrowRight,
  Calendar,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import CourseCard from "@/components/courses/CourseCard";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import api from "@/lib/api";
import { getUser } from "@/lib/auth";
import type { CourseCardData, AnnouncementItem } from "@/lib/types";
import { formatDateShort, getDeadlineStatus, timeAgo, CURRENT_SEMESTER } from "@/lib/utils";

interface StudentDashboardData {
  stats: {
    totalCourses: number;
    totalCredits: number;
    pendingAssignments: number;
    submittedAssignments: number;
    totalAssignments: number;
    averageGrade: number | null;
  };
  courses: CourseCardData[];
  upcomingAssignments: {
    id: string;
    title: string;
    deadline: string;
    course: { id: string; code: string; title: string };
    isSubmitted: boolean;
  }[];
  recentAnnouncements: AnnouncementItem[];
}

export default function StudentDashboard() {
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const user = getUser();

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await api.get("/dashboard/summary");
      setData(res.data.data);
    } catch (err) {
      console.error("Failed to fetch student dashboard:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  return (
    <AppShell
      title="Beranda Mahasiswa"
      breadcrumb={[{ label: "EduCampus" }, { label: "Beranda" }]}
      requiredRole="STUDENT"
    >
      {isLoading || !data ? (
        <div className="py-20">
          <LoadingSpinner size="lg" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Welcome Banner */}
          <div className="bg-gradient-to-r from-campus-800 via-campus-700 to-campus-600 rounded-2xl p-6 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-gold-100 uppercase tracking-wider mb-1">
                Semester {CURRENT_SEMESTER}
              </p>
              <h2 className="text-xl sm:text-2xl font-bold">
                Halo, {user?.name}
              </h2>
              <p className="text-sm text-campus-100 mt-1">
                {user?.department ? `${user.department} · ` : ""}
                {user?.nimNip ? `NIM: ${user.nimNip}` : "Portal Pembelajaran Mahasiswa"}
              </p>
            </div>
            <Link
              href="/courses?action=join"
              className="inline-flex items-center justify-center gap-2 bg-gold-500 hover:bg-gold-600 text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition-colors shadow-sm flex-shrink-0"
            >
              <Plus className="h-4 w-4" />
              Gabung Kelas
            </Link>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: "Mata Kuliah Aktif",
                value: data.stats.totalCourses,
                sub: `${data.stats.totalCredits} SKS diambil`,
                icon: BookOpen,
                tone: "bg-campus-50 text-campus-700",
              },
              {
                label: "Tugas Belum Dikumpul",
                value: data.stats.pendingAssignments,
                sub: "Masih aktif",
                icon: Clock,
                tone: "bg-amber-50 text-amber-700",
              },
              {
                label: "Tugas Terkumpul",
                value: `${data.stats.submittedAssignments}/${data.stats.totalAssignments}`,
                sub: "Total progres tugas",
                icon: CheckCircle2,
                tone: "bg-emerald-50 text-emerald-700",
              },
              {
                label: "Rata-rata Nilai",
                value: data.stats.averageGrade !== null ? data.stats.averageGrade : "—",
                sub: "Skala 100",
                icon: Award,
                tone: "bg-indigo-50 text-indigo-700",
              },
            ].map((s) => (
              <div key={s.label} className="card p-4 sm:p-5 flex items-start gap-3.5">
                <div className={`p-2.5 rounded-xl flex-shrink-0 ${s.tone}`}>
                  <s.icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-2xl font-bold text-slate-900 leading-none">{s.value}</p>
                  <p className="text-xs font-medium text-slate-600 mt-1.5">{s.label}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">{s.sub}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Main Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Courses */}
            <div className="xl:col-span-2 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">Mata Kuliah Saya</h3>
                <Link
                  href="/courses"
                  className="text-xs font-medium text-campus-600 hover:text-campus-700 inline-flex items-center gap-1"
                >
                  Lihat Semua
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {data.courses.length === 0 ? (
                <div className="card text-center py-12">
                  <BookOpen className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-700 font-medium">Anda belum terdaftar di mata kuliah mana pun</p>
                  <p className="text-xs text-slate-500 mt-1 mb-4">
                    Masukkan kode kelas dari dosen pengampu untuk bergabung ke mata kuliah.
                  </p>
                  <Link href="/courses?action=join" className="btn-primary">
                    <Plus className="h-4 w-4" />
                    Gabung Mata Kuliah
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.courses.slice(0, 4).map((course) => (
                    <CourseCard key={course.id} course={course} role="STUDENT" />
                  ))}
                </div>
              )}
            </div>

            {/* Right Sidebar */}
            <div className="space-y-6">
              {/* Upcoming Assignments */}
              <div className="card p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-campus-600" />
                    Agenda & Tenggat Tugas
                  </h3>
                  <Link href="/assignments" className="text-xs text-campus-600 hover:underline">
                    Semua
                  </Link>
                </div>
                {data.upcomingAssignments.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    Tidak ada tenggat tugas aktif saat ini.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {data.upcomingAssignments.map((a) => {
                      const dl = getDeadlineStatus(a.deadline);
                      return (
                        <Link
                          key={a.id}
                          href={`/courses/${a.course.id}?tab=assignments`}
                          className="block p-3 rounded-lg border border-slate-200 hover:border-campus-300 hover:bg-slate-50/70 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold text-campus-700">
                                {a.course.code}
                              </p>
                              <p className="text-sm font-medium text-slate-900 truncate">{a.title}</p>
                            </div>
                            {a.isSubmitted ? (
                              <span className="badge-green">Terkumpul</span>
                            ) : (
                              <span
                                className={
                                  dl.color === "red"
                                    ? "badge-red"
                                    : dl.color === "yellow"
                                    ? "badge-yellow"
                                    : "badge-green"
                                }
                              >
                                {dl.label}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1.5">
                            Batas: {formatDateShort(a.deadline)}
                          </p>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Recent Announcements */}
              <div className="card p-5">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-4">
                  <Megaphone className="h-4 w-4 text-gold-600" />
                  Pengumuman Dosen
                </h3>
                {data.recentAnnouncements.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    Belum ada pengumuman dari dosen.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {data.recentAnnouncements.map((ann) => (
                      <Link
                        key={ann.id}
                        href={ann.course ? `/courses/${ann.course.id}?tab=announcements` : "#"}
                        className="block border-l-2 border-gold-500 pl-3 py-1 hover:bg-slate-50 rounded-r transition-colors"
                      >
                        <p className="text-[11px] font-semibold text-slate-500">
                          {ann.course?.code} · {timeAgo(ann.createdAt)}
                        </p>
                        <p className="text-sm font-medium text-slate-900 line-clamp-1">
                          {ann.title}
                        </p>
                        <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">{ann.content}</p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
