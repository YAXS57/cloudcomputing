"use client";
import { useState, useEffect, useCallback } from "react";
import {
  CheckCircle2,
  UserX,
  FileText,
  ExternalLink,
  Loader2,
  MessageSquare,
  Calendar,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import api from "@/lib/api";
import type { AssignmentSubmissionsResponse, SubmissionDetail } from "@/lib/types";
import { formatDate, getLetterGradeColor } from "@/lib/utils";

interface AssignmentSubmissionsModalProps {
  assignmentId: string | null;
  onClose: () => void;
  onGraded?: () => void;
}

export default function AssignmentSubmissionsModal({
  assignmentId,
  onClose,
  onGraded,
}: AssignmentSubmissionsModalProps) {
  const [data, setData] = useState<AssignmentSubmissionsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [tab, setTab] = useState<"submitted" | "missing">("submitted");
  const [gradingSub, setGradingSub] = useState<SubmissionDetail | null>(null);
  const [gradeValue, setGradeValue] = useState("");
  const [feedbackValue, setFeedbackValue] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const fetchDetail = useCallback(async () => {
    if (!assignmentId) return;
    setIsLoading(true);
    setError("");
    try {
      const res = await api.get(`/assignments/teacher/${assignmentId}`);
      setData(res.data.data);
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal memuat data pengumpulan.");
    } finally {
      setIsLoading(false);
    }
  }, [assignmentId]);

  useEffect(() => {
    if (assignmentId) {
      setTab("submitted");
      setGradingSub(null);
      fetchDetail();
    } else {
      setData(null);
    }
  }, [assignmentId, fetchDetail]);

  const startGrading = (sub: SubmissionDetail) => {
    setGradingSub(sub);
    setGradeValue(sub.grade !== null ? String(sub.grade) : "");
    setFeedbackValue(sub.feedback || "");
    setError("");
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSub || !data) return;
    const numeric = parseFloat(gradeValue);
    if (isNaN(numeric) || numeric < 0 || numeric > data.maxScore) {
      setError(`Nilai harus berupa angka 0 sampai ${data.maxScore}.`);
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      await api.patch(`/submissions/${gradingSub.id}/grade`, {
        grade: numeric,
        feedback: feedbackValue,
      });
      setGradingSub(null);
      await fetchDetail();
      onGraded?.();
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal menyimpan nilai.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={!!assignmentId}
      onClose={onClose}
      title={data ? data.title : "Detail Pengumpulan Tugas"}
      size="lg"
    >
      {isLoading ? (
        <div className="py-12">
          <LoadingSpinner />
        </div>
      ) : data ? (
        <div className="space-y-4">
          {/* Assignment meta */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            {data.course && (
              <p className="text-xs font-semibold text-campus-700 mb-1">
                {data.course.code} — {data.course.title}
                {data.module ? ` · Pertemuan ${data.module.weekNumber}` : ""}
              </p>
            )}
            <p className="text-sm text-slate-700 whitespace-pre-line">{data.description}</p>
            <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-slate-500">
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                Tenggat: {formatDate(data.deadline)}
              </span>
              <span>Skor Maks: {data.maxScore}</span>
              {data.weight ? <span>Bobot: {data.weight}%</span> : null}
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs">
              {error}
            </div>
          )}

          {/* Grading Inline Form */}
          {gradingSub && (
            <form
              onSubmit={handleSaveGrade}
              className="bg-campus-50 border border-campus-200 rounded-xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-campus-800">
                  Penilaian: {gradingSub.student.name}
                  {gradingSub.student.nimNip ? ` (${gradingSub.student.nimNip})` : ""}
                </h4>
                <button
                  type="button"
                  onClick={() => setGradingSub(null)}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Batal
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="label-field">Nilai (0 - {data.maxScore})</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max={data.maxScore}
                    value={gradeValue}
                    onChange={(e) => setGradeValue(e.target.value)}
                    className="input-field"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="label-field">Umpan Balik / Komentar Dosen</label>
                  <input
                    type="text"
                    value={feedbackValue}
                    onChange={(e) => setFeedbackValue(e.target.value)}
                    className="input-field"
                    placeholder="Contoh: Analisis sudah baik, perkuat referensi."
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={isSaving} className="btn-primary py-1.5 px-4">
                  {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Simpan Nilai
                </button>
              </div>
            </form>
          )}

          {/* Submitted vs Not Submitted Tabs */}
          <div className="flex border-b border-slate-200 gap-1">
            <button
              onClick={() => setTab("submitted")}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
                tab === "submitted"
                  ? "border-campus-600 text-campus-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <CheckCircle2 className="h-4 w-4" />
              Sudah Mengumpulkan ({data.submissions.length})
            </button>
            <button
              onClick={() => setTab("missing")}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
                tab === "missing"
                  ? "border-red-600 text-red-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <UserX className="h-4 w-4" />
              Belum Mengumpulkan ({data.notSubmittedStudents.length})
            </button>
          </div>

          {tab === "submitted" ? (
            data.submissions.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-500">Belum ada mahasiswa yang mengumpulkan tugas ini.</p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
                {data.submissions.map((sub) => (
                  <div key={sub.id} className="border border-slate-200 rounded-lg p-3.5 bg-white">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-sm text-slate-900">{sub.student.name}</p>
                          {sub.student.nimNip && (
                            <span className="badge-slate">{sub.student.nimNip}</span>
                          )}
                          {sub.isLate && <span className="badge-red">Terlambat</span>}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{sub.student.email}</p>
                        <p className="text-xs text-slate-400 mt-1">
                          Dikumpulkan: {formatDate(sub.submittedAt)}
                        </p>
                        <a
                          href={sub.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-campus-600 hover:underline mt-2"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {sub.fileName}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        {sub.note && (
                          <p className="text-xs text-slate-600 bg-slate-50 rounded px-2.5 py-1.5 mt-2 border border-slate-100">
                            Catatan mahasiswa: {sub.note}
                          </p>
                        )}
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 flex-shrink-0">
                        {sub.grade !== null ? (
                          <div className="flex items-center gap-2">
                            <span className={getLetterGradeColor(sub.letterGrade)}>
                              {sub.letterGrade}
                            </span>
                            <span className="text-base font-bold text-slate-900">
                              {sub.grade}
                              <span className="text-xs font-normal text-slate-400">/{data.maxScore}</span>
                            </span>
                          </div>
                        ) : (
                          <span className="badge-yellow">Belum dinilai</span>
                        )}
                        <button
                          onClick={() => startGrading(sub)}
                          className="btn-primary text-xs py-1.5 px-3"
                        >
                          {sub.grade !== null ? "Ubah Nilai" : "Beri Nilai"}
                        </button>
                      </div>
                    </div>

                    {sub.feedback && (
                      <div className="mt-2.5 bg-campus-50 border border-campus-100 rounded-lg px-3 py-2 flex items-start gap-2">
                        <MessageSquare className="h-3.5 w-3.5 text-campus-600 flex-shrink-0 mt-0.5" />
                        <p className="text-xs text-campus-800">{sub.feedback}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : data.notSubmittedStudents.length === 0 ? (
            <div className="text-center py-8">
              <CheckCircle2 className="h-10 w-10 text-emerald-400 mx-auto mb-2" />
              <p className="text-sm text-slate-600 font-medium">
                {data.totalStudents === 0
                  ? "Belum ada mahasiswa yang terdaftar di mata kuliah ini."
                  : "Seluruh mahasiswa telah mengumpulkan tugas ini!"}
              </p>
            </div>
          ) : (
            <div className="border border-slate-200 rounded-lg overflow-hidden max-h-[50vh] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-medium">NIM</th>
                    <th className="text-left px-4 py-2.5 font-medium">Nama Mahasiswa</th>
                    <th className="text-left px-4 py-2.5 font-medium hidden sm:table-cell">Email</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.notSubmittedStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2.5 text-xs font-mono text-slate-600">
                        {s.nimNip || "-"}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{s.name}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-500 hidden sm:table-cell">
                        {s.email}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm text-red-600 py-4">{error || "Data tidak ditemukan."}</p>
      )}
    </Modal>
  );
}

