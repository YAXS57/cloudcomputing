"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ClipboardList,
  Plus,
  Calendar,
  CheckCircle2,
  Clock,
  Upload,
  Eye,
  Trash2,
  Loader2,
  FileText,
  ExternalLink,
  MessageSquare,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import Modal from "@/components/ui/Modal";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import SubmitAssignmentModal from "@/components/assignments/SubmitAssignmentModal";
import AssignmentSubmissionsModal from "@/components/assignments/AssignmentSubmissionsModal";
import api from "@/lib/api";
import { getUser } from "@/lib/auth";
import type { AssignmentItem, CourseCardData } from "@/lib/types";
import { formatDate, getDeadlineStatus, getLetterGradeColor } from "@/lib/utils";

type StudentFilter = "all" | "pending" | "submitted" | "graded" | "expired";

export default function AssignmentsPage() {
  const user = getUser();
  const isTeacher = user?.role === "TEACHER";

  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [courses, setCourses] = useState<CourseCardData[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [studentFilter, setStudentFilter] = useState<StudentFilter>("all");
  const [isLoading, setIsLoading] = useState(true);

  const [submitTarget, setSubmitTarget] = useState<AssignmentItem | null>(null);
  const [detailTarget, setDetailTarget] = useState<AssignmentItem | null>(null);
  const [viewSubmissionsId, setViewSubmissionsId] = useState<string | null>(null);

  // Create Assignment Modal (Teacher)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [createForm, setCreateForm] = useState({
    courseId: "",
    title: "",
    description: "",
    deadline: "",
    maxScore: "100",
    weight: "",
  });

  const fetchData = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const [coursesRes, assignmentsRes] = await Promise.all([
        api.get("/courses"),
        api.get(user.role === "TEACHER" ? "/assignments/teacher" : "/assignments/student"),
      ]);
      setCourses(coursesRes.data.data);
      setAssignments(assignmentsRes.data.data);
    } catch (err) {
      console.error("Failed to fetch assignments:", err);
    } finally {
      setIsLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFormError("");
    try {
      await api.post("/assignments", {
        courseId: createForm.courseId,
        title: createForm.title,
        description: createForm.description,
        deadline: new Date(createForm.deadline).toISOString(),
        maxScore: parseFloat(createForm.maxScore) || 100,
        weight: createForm.weight ? parseFloat(createForm.weight) : null,
      });
      setShowCreateModal(false);
      setCreateForm({ courseId: "", title: "", description: "", deadline: "", maxScore: "100", weight: "" });
      await fetchData();
    } catch (err: any) {
      setFormError(err.response?.data?.message || "Gagal membuat tugas.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus tugas ini beserta seluruh pengumpulan mahasiswa?")) return;
    try {
      await api.delete(`/assignments/${id}`);
      await fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || "Gagal menghapus tugas.");
    }
  };

  const filtered = assignments.filter((a) => {
    if (selectedCourseId && a.courseId !== selectedCourseId) return false;
    if (!isTeacher) {
      if (studentFilter === "pending") return !a.isSubmitted && !a.isExpired;
      if (studentFilter === "submitted") return !!a.isSubmitted;
      if (studentFilter === "graded") return a.mySubmission?.grade !== null && a.mySubmission?.grade !== undefined;
      if (studentFilter === "expired") return !!a.isExpired && !a.isSubmitted;
    }
    return true;
  });

  return (
    <AppShell
      title="Tugas & Evaluasi"
      breadcrumb={[
        { label: "EduCampus", href: isTeacher ? "/teacher/dashboard" : "/student/dashboard" },
        { label: "Tugas & Evaluasi" },
      ]}
    >
      <div className="space-y-5">
        {/* Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="input-field w-auto min-w-[200px]"
            >
              <option value="">Semua Mata Kuliah</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>

            {!isTeacher && (
              <div className="flex flex-wrap gap-1.5">
                {[
                  { k: "all", label: "Semua" },
                  { k: "pending", label: "Belum Dikumpul" },
                  { k: "submitted", label: "Terkumpul" },
                  { k: "graded", label: "Sudah Dinilai" },
                  { k: "expired", label: "Berakhir" },
                ].map((f) => (
                  <button
                    key={f.k}
                    onClick={() => setStudentFilter(f.k as StudentFilter)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      studentFilter === f.k
                        ? "bg-campus-600 text-white border-campus-600"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {isTeacher && (
            <button
              onClick={() => {
                setFormError("");
                setCreateForm((prev) => ({
                  ...prev,
                  courseId: selectedCourseId || courses[0]?.id || "",
                }));
                setShowCreateModal(true);
              }}
              disabled={courses.length === 0}
              className="btn-primary flex-shrink-0"
            >
              <Plus className="h-4 w-4" />
              Buat Tugas Baru
            </button>
          )}
        </div>

        {/* List */}
        {isLoading ? (
          <div className="py-16">
            <LoadingSpinner size="lg" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="card text-center py-14">
            <ClipboardList className="h-12 w-12 text-slate-300 mx-auto mb-3" />
            <p className="font-semibold text-slate-700">Tidak ada tugas yang sesuai</p>
            <p className="text-xs text-slate-500 mt-1">
              {courses.length === 0
                ? isTeacher
                  ? "Buat mata kuliah terlebih dahulu sebelum membuat tugas."
                  : "Gabung ke mata kuliah untuk melihat daftar tugas."
                : "Ubah filter di atas atau tunggu penugasan berikutnya dari dosen."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((a) => {
              const dl = getDeadlineStatus(a.deadline);
              return (
                <div
                  key={a.id}
                  className="card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-campus-200 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      {a.course && (
                        <Link
                          href={`/courses/${a.course.id}`}
                          className="text-[11px] font-semibold px-2 py-0.5 rounded bg-campus-50 text-campus-700 border border-campus-200 hover:bg-campus-100"
                        >
                          {a.course.code}
                        </Link>
                      )}
                      {a.module && (
                        <span className="text-[11px] text-slate-500">
                          Pertemuan {a.module.weekNumber}
                        </span>
                      )}
                      {!isTeacher ? (
                        a.isSubmitted ? (
                          <span className="badge-green">
                            <CheckCircle2 className="h-3 w-3" />
                            Sudah Dikumpulkan
                          </span>
                        ) : a.isExpired ? (
                          <span className="badge-red">Melewati Tenggat</span>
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
                            <Clock className="h-3 w-3" />
                            {dl.label}
                          </span>
                        )
                      ) : (
                        <span className="badge-blue">
                          {a._count?.submissions ?? 0}/{a.course?._count?.enrollments ?? 0} terkumpul
                        </span>
                      )}
                      {!isTeacher &&
                        a.mySubmission?.grade !== null &&
                        a.mySubmission?.grade !== undefined && (
                          <span className={getLetterGradeColor(a.mySubmission.letterGrade)}>
                            Nilai: {a.mySubmission.grade}/{a.maxScore}
                          </span>
                        )}
                    </div>

                    <h3 className="text-base font-semibold text-slate-900">{a.title}</h3>
                    <p className="text-xs text-slate-600 line-clamp-2">{a.description}</p>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5 flex-wrap">
                      <Calendar className="h-3.5 w-3.5" />
                      Tenggat: {formatDate(a.deadline)}
                      {a.course?.teacher?.name ? ` · ${a.course.teacher.name}` : ""}
                      {a.weight ? ` · Bobot ${a.weight}%` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    {isTeacher ? (
                      <>
                        <button
                          onClick={() => setViewSubmissionsId(a.id)}
                          className="btn-primary text-xs py-2 px-3"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Periksa & Nilai
                        </button>
                        <button
                          onClick={() => handleDelete(a.id)}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                          title="Hapus tugas"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        {a.isSubmitted && (
                          <button
                            onClick={() => setDetailTarget(a)}
                            className="btn-secondary text-xs py-2 px-3"
                          >
                            Detail
                          </button>
                        )}
                        {!a.isExpired && (
                          <button
                            onClick={() => setSubmitTarget(a)}
                            className="btn-primary text-xs py-2 px-3"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            {a.isSubmitted ? "Kirim Ulang" : "Kumpulkan"}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Assignment Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Buat Tugas Baru"
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs">
              {formError}
            </div>
          )}
          <div>
            <label className="label-field">Mata Kuliah *</label>
            <select
              className="input-field"
              value={createForm.courseId}
              onChange={(e) => setCreateForm({ ...createForm, courseId: e.target.value })}
              required
            >
              <option value="">Pilih Mata Kuliah</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-field">Judul Tugas *</label>
            <input
              type="text"
              className="input-field"
              placeholder="Contoh: Tugas 3: Studi Kasus Normalisasi Database"
              value={createForm.title}
              onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="label-field">Tenggat Waktu *</label>
              <input
                type="datetime-local"
                className="input-field"
                value={createForm.deadline}
                onChange={(e) => setCreateForm({ ...createForm, deadline: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label-field">Skor Maksimal</label>
              <input
                type="number"
                min="1"
                max="1000"
                className="input-field"
                value={createForm.maxScore}
                onChange={(e) => setCreateForm({ ...createForm, maxScore: e.target.value })}
              />
            </div>
            <div>
              <label className="label-field">Bobot % (opsional)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                className="input-field"
                placeholder="15"
                value={createForm.weight}
                onChange={(e) => setCreateForm({ ...createForm, weight: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label-field">Instruksi Tugas *</label>
            <textarea
              rows={4}
              className="input-field resize-none"
              value={createForm.description}
              onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
              required
            />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setShowCreateModal(false)} className="btn-secondary flex-1">
              Batal
            </button>
            <button type="submit" disabled={isSaving} className="btn-primary flex-1">
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              Publikasikan Tugas
            </button>
          </div>
        </form>
      </Modal>

      {/* Student Submit Modal */}
      <SubmitAssignmentModal
        isOpen={!!submitTarget}
        onClose={() => setSubmitTarget(null)}
        assignment={submitTarget}
        onSuccess={fetchData}
      />

      {/* Student Submission Detail Modal */}
      <Modal
        isOpen={!!detailTarget}
        onClose={() => setDetailTarget(null)}
        title="Detail Pengumpulan Tugas"
        size="md"
      >
        {detailTarget?.mySubmission && (
          <div className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
              <p className="text-xs font-semibold text-campus-700">
                {detailTarget.course?.code} · {detailTarget.course?.title}
              </p>
              <h4 className="font-semibold text-slate-900 mt-0.5">{detailTarget.title}</h4>
            </div>

            <div className="border border-slate-200 rounded-lg p-4 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Status</span>
                <span className="badge-green">Sudah Dikumpulkan</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Waktu Kirim</span>
                <span className="text-slate-900 text-xs">{formatDate(detailTarget.mySubmission.submittedAt)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Berkas</span>
                <a
                  href={detailTarget.mySubmission.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-campus-600 hover:underline inline-flex items-center gap-1 text-xs font-medium truncate"
                >
                  <FileText className="h-3.5 w-3.5 flex-shrink-0" />
                  <span className="truncate">{detailTarget.mySubmission.fileName}</span>
                  <ExternalLink className="h-3 w-3 flex-shrink-0" />
                </a>
              </div>
              {detailTarget.mySubmission.note && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-xs text-slate-500 mb-1">Catatan Anda</p>
                  <p className="text-xs text-slate-700">{detailTarget.mySubmission.note}</p>
                </div>
              )}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <span className="text-slate-500">Penilaian</span>
                {detailTarget.mySubmission.grade !== null ? (
                  <div className="flex items-center gap-2">
                    <span className={getLetterGradeColor(detailTarget.mySubmission.letterGrade)}>
                      {detailTarget.mySubmission.letterGrade}
                    </span>
                    <span className="font-bold text-lg text-slate-900">
                      {detailTarget.mySubmission.grade}
                      <span className="text-xs font-normal text-slate-400">/{detailTarget.maxScore}</span>
                    </span>
                  </div>
                ) : (
                  <span className="badge-yellow">Menunggu penilaian</span>
                )}
              </div>
              {detailTarget.mySubmission.feedback && (
                <div className="bg-campus-50 border border-campus-100 rounded-lg p-3 flex items-start gap-2">
                  <MessageSquare className="h-4 w-4 text-campus-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] font-semibold text-campus-700 mb-0.5">Umpan Balik Dosen</p>
                    <p className="text-xs text-campus-900">{detailTarget.mySubmission.feedback}</p>
                  </div>
                </div>
              )}
            </div>

            <button onClick={() => setDetailTarget(null)} className="btn-secondary w-full">
              Tutup
            </button>
          </div>
        )}
      </Modal>

      {/* Teacher View Submissions Modal */}
      <AssignmentSubmissionsModal
        assignmentId={viewSubmissionsId}
        onClose={() => setViewSubmissionsId(null)}
        onGraded={fetchData}
      />
    </AppShell>
  );
}

