"use client";
import Link from "next/link";
import { Users, BookOpen, ClipboardList, Clock, ArrowRight } from "lucide-react";
import type { CourseCardData } from "@/lib/types";
import { getCourseTheme } from "@/lib/utils";

interface CourseCardProps {
  course: CourseCardData;
  role: "TEACHER" | "STUDENT";
}

export default function CourseCard({ course, role }: CourseCardProps) {
  const theme = getCourseTheme(course.color);

  return (
    <Link
      href={`/courses/${course.id}`}
      className="group flex flex-col bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md hover:border-campus-200 transition-all duration-200"
    >
      {/* Banner */}
      <div className={`bg-gradient-to-br ${theme.header} p-4 text-white relative`}>
        <div className="flex items-start justify-between gap-2 mb-3">
          <span className="inline-flex items-center px-2 py-0.5 rounded bg-white/20 backdrop-blur-xs text-[11px] font-semibold tracking-wide">
            {course.code}
          </span>
          <span className="text-[11px] font-medium text-white/90">
            {course.credits} SKS
          </span>
        </div>
        <h3 className="font-semibold text-base leading-snug line-clamp-2 min-h-[2.75rem]">
          {course.title}
        </h3>
        <p className="text-xs text-white/80 mt-1 truncate">{course.semester}</p>
      </div>

      {/* Body */}
      <div className="p-4 flex-1 flex flex-col">
        {role === "STUDENT" && course.teacher && (
          <p className="text-xs font-medium text-slate-600 mb-2 truncate">
            Dosen: {course.teacher.name}
          </p>
        )}

        {course.schedule && (
          <p className="flex items-center gap-1.5 text-xs text-slate-500 mb-3 truncate">
            <Clock className="h-3.5 w-3.5 flex-shrink-0 text-slate-400" />
            <span className="truncate">{course.schedule}</span>
          </p>
        )}

        {/* Meta counts */}
        <div className="flex items-center gap-4 text-xs text-slate-500 mt-auto pt-3 border-t border-slate-100">
          {role === "TEACHER" && (
            <span className="flex items-center gap-1" title="Jumlah mahasiswa">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              {course._count.enrollments ?? 0} mhs
            </span>
          )}
          <span className="flex items-center gap-1" title="Pertemuan">
            <BookOpen className="h-3.5 w-3.5 text-slate-400" />
            {course._count.modules ?? 0} pertemuan
          </span>
          <span className="flex items-center gap-1" title="Tugas">
            <ClipboardList className="h-3.5 w-3.5 text-slate-400" />
            {course._count.assignments ?? 0} tugas
          </span>
        </div>

        {/* Student progress bar */}
        {role === "STUDENT" && course.progress && (
          <div className="mt-3">
            <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
              <span>Progres Tugas</span>
              <span className="font-semibold text-slate-700">
                {course.progress.submittedCount}/{course.progress.totalAssignments} ({course.progress.percent}%)
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-campus-600 rounded-full transition-all duration-300"
                style={{ width: `${course.progress.percent}%` }}
              />
            </div>
          </div>
        )}

        {/* Teacher enroll code footer */}
        {role === "TEACHER" && course.enrollCode && (
          <div className="mt-3 flex items-center justify-between bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-200">
            <span className="text-[11px] text-slate-500">Kode Kelas:</span>
            <span className="font-mono text-xs font-semibold text-campus-700 tracking-wide">
              {course.enrollCode}
            </span>
          </div>
        )}

        <div className="mt-3 flex items-center text-xs font-medium text-campus-600 group-hover:text-campus-700">
          Masuk Kelas
          <ArrowRight className="h-3.5 w-3.5 ml-1 transition-transform group-hover:translate-x-0.5" />
        </div>
      </div>
    </Link>
  );
}

