"use client";
import { useState, useEffect, useCallback } from "react";
import { Copy, Check, Trash2, Users, GraduationCap, Award, MessageSquare } from "lucide-react";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import api from "@/lib/api";
import type { PersonRef } from "@/lib/types";
import { formatDateShort, getInitials, getLetterGradeColor } from "@/lib/utils";

interface ParticipantsTabProps {
  courseId: string;
  isTeacher: boolean;
  onChanged?: () => void;
}

export function ParticipantsTab({ courseId, isTeacher, onChanged }: ParticipantsTabProps) {
  const [teacher, setTeacher] = useState<PersonRef | null>(null);
  const [students, setStudents] = useState<(PersonRef & { enrolledAt: string })[]>([]);
  const [enrollCode, setEnrollCode] = useState<string | undefined>();
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const fetchParticipants = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.get(`/courses/${courseId}/participants`);
      setTeacher(res.data.data.teacher);
      setStudents(res.data.data.students);
      setEnrollCode(res.data.data.enrollCode);
    } catch (err) {
      console.error("Failed to fetch participants:", err);
    } finally {
      setIsLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchParticipants();
  }, [fetchParticipants]);

  const handleCopy = () => {
    if (!enrollCode) return;
    navigator.clipboard.writeText(enrollCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleRemove = async (student: PersonRef) => {
    if (!confirm(`Keluarkan ${student.name} dari mata kuliah ini?`)) return;
    try {
      await api.delete(`/courses/${courseId}/participants/${student.id}`);
      await fetchParticipants();
      onChanged?.();
    } catch (err: any) {
      alert(err.response?.data?.message || "Gagal mengeluarkan mahasiswa.");
    }
  };

  if (isLoading) {
    return (
      <div className="py-12">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {isTeacher && enrollCode && (
        <div className="bg-campus-50 border border-campus-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-campus-800">Kode Kelas untuk Mahasiswa</p>
            <p className="text-xs text-slate-600 mt-0.5">
              Bagikan kode ini agar mahasiswa dapat bergabung ke mata kuliah melalui menu Mata Kuliah.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-bold bg-white border border-campus-200 text-campus-800 px-3.5 py-1.5 rounded-lg tracking-widest">
              {enrollCode}
            </span>
            <button onClick={handleCopy} className="btn-primary py-2 px-3">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Disalin" : "Salin"}
            </button>
          </div>
        </div>
      )}

      {/* Dosen Pengampu */}
      {teacher && (
        <div className="card p-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
            <GraduationCap className="h-4 w-4 text-campus-600" />
            Dosen Pengampu
          </h3>
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-full bg-campus-700 text-white font-semibold text-sm flex items-center justify-center">
              {getInitials(teacher.name)}
            </div>
            <div>
              <p className="font-semibold text-slate-900">{teacher.name}</p>
              <p className="text-xs text-slate-500">
                {teacher.email}
                {teacher.nimNip ? ` · NIP/NIDN: ${teacher.nimNip}` : ""}
                {teacher.department ? ` · ${teacher.department}` : ""}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Mahasiswa Terdaftar */}
      <div className="card p-0 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Users className="h-4 w-4 text-campus-600" />
            Daftar Mahasiswa Terdaftar ({students.length})
          </h3>
        </div>
        {students.length === 0 ? (
          <div className="text-center py-10 px-4">
            <Users className="h-10 w-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm text-slate-500">Belum ada mahasiswa yang bergabung di kelas ini.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="text-left px-5 py-3 font-medium">No</th>
                  <th className="text-left px-4 py-3 font-medium">NIM</th>
                  <th className="text-left px-4 py-3 font-medium">Nama Lengkap</th>
                  <th className="text-left px-4 py-3 font-medium hidden md:table-cell">Program Studi</th>
                  <th className="text-left px-4 py-3 font-medium hidden sm:table-cell">Bergabung</th>
                  {isTeacher && <th className="text-right px-5 py-3 font-medium">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 text-xs text-slate-500">{idx + 1}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{s.nimNip || "-"}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{s.name}</p>
                      <p className="text-xs text-slate-500">{s.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 hidden md:table-cell">
                      {s.department || "-"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 hidden sm:table-cell">
                      {formatDateShort(s.enrolledAt)}
                    </td>
                    {isTeacher && (
                      <td className="px-5 py-3 text-right">
                        <button
                          onClick={() => handleRemove(s)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Keluarkan dari kelas"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

interface GradesTabProps {
  courseId: string;
}

export function GradesTab({ courseId }: GradesTabProps) {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchGrades = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.get(`/courses/${courseId}/grades`);
      setData(res.data.data);
    } catch (err) {
      console.error("Failed to fetch grades:", err);
    } finally {
      setIsLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchGrades();
  }, [fetchGrades]);

  if (isLoading) {
    return (
      <div className="py-12">
        <LoadingSpinner />
      </div>
    );
  }

  if (!data) {
    return <div className="card text-center py-8 text-sm text-slate-500">Data nilai tidak tersedia.</div>;
  }

  // STUDENT VIEW
  if (data.mode === "STUDENT") {
    return (
      <div className="space-y-5">
        <div className="card p-5 bg-gradient-to-r from-campus-800 to-campus-600 text-white border-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-gold-100 font-medium">
              Nilai Akhir Sementara
            </p>
            <p className="text-sm text-campus-100 mt-0.5">
              Dihitung berdasarkan tugas yang sudah dinilai oleh dosen (otomatis terbobot jika bobot diisi).
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-3xl font-bold leading-none">
                {data.average !== null ? data.average : "—"}
              </p>
              <p className="text-[11px] text-campus-200 mt-1">Skala 100</p>
            </div>
            {data.letterGrade && (
              <span className="h-12 w-12 rounded-xl bg-gold-500 text-white font-bold text-lg flex items-center justify-center shadow-sm">
                {data.letterGrade}
              </span>
            )}
          </div>
        </div>

        <div className="card p-0 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Award className="h-4 w-4 text-campus-600" />
              Rincian Nilai Tugas & Evaluasi
            </h3>
          </div>
          {data.items.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-10">
              Belum ada komponen penilaian pada mata kuliah ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.items.map((item: any) => (
                <div key={item.assignmentId} className="p-4 sm:px-5 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-slate-900 text-sm">{item.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Batas: {formatDateShort(item.deadline)}
                        {item.weight ? ` · Bobot ${item.weight}%` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {!item.submitted ? (
                        <span className="badge-red">Belum mengumpulkan</span>
                      ) : item.grade === null ? (
                        <span className="badge-yellow">Menunggu nilai</span>
                      ) : (
                        <>
                          <span className={getLetterGradeColor(item.letterGrade)}>
                            {item.letterGrade}
                          </span>
                          <span className="font-bold text-slate-900 text-base">
                            {item.grade}
                            <span className="text-xs font-normal text-slate-400">
                              /{item.maxScore}
                            </span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  {item.feedback && (
                    <div className="bg-campus-50 border border-campus-100 rounded-lg px-3 py-2 flex items-start gap-2">
                      <MessageSquare className="h-3.5 w-3.5 text-campus-600 flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-campus-800">{item.feedback}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // TEACHER GRADEBOOK MATRIX
  return (
    <div className="card p-0 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Award className="h-4 w-4 text-campus-600" />
            Buku Nilai (Gradebook)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Rekap otomatis seluruh mahasiswa dan komponen tugas pada mata kuliah ini.
          </p>
        </div>
      </div>

      {data.rows.length === 0 ? (
        <p className="text-sm text-slate-500 text-center py-10">
          Belum ada mahasiswa terdaftar untuk menampilkan rekap nilai.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="text-left px-5 py-3 font-medium sticky left-0 bg-slate-50 z-10 min-w-[200px]">
                  Mahasiswa
                </th>
                {data.columns.map((col: any) => (
                  <th key={col.id} className="text-center px-3 py-3 font-medium min-w-[110px]">
                    <div className="truncate max-w-[130px] mx-auto" title={col.title}>
                      {col.title}
                    </div>
                    <div className="text-[10px] font-normal text-slate-400">
                      Maks {col.maxScore}
                      {col.weight ? ` · ${col.weight}%` : ""}
                    </div>
                  </th>
                ))}
                <th className="text-center px-4 py-3 font-semibold text-campus-800 bg-campus-50/70 min-w-[110px]">
                  Rata-rata
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.map((row: any) => (
                <tr key={row.student.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3 sticky left-0 bg-white z-10">
                    <p className="font-medium text-slate-900">{row.student.name}</p>
                    <p className="text-[11px] font-mono text-slate-500">
                      {row.student.nimNip || row.student.email}
                    </p>
                  </td>
                  {row.scores.map((s: any) => (
                    <td key={s.assignmentId} className="px-3 py-3 text-center">
                      {!s.submitted ? (
                        <span className="text-xs text-slate-300">—</span>
                      ) : s.grade === null ? (
                        <span className="badge-yellow text-[10px]">Belum dinilai</span>
                      ) : (
                        <span className="font-semibold text-slate-800">{s.grade}</span>
                      )}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-center bg-campus-50/40">
                    {row.average !== null ? (
                      <div className="inline-flex items-center gap-1.5">
                        <span className="font-bold text-campus-800">{row.average}</span>
                        <span className={getLetterGradeColor(row.letterGrade)}>
                          {row.letterGrade}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

