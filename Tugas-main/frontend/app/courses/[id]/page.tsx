"use client";
import { Suspense, useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  ClipboardList,
  Megaphone,
  Users,
  Award,
  Plus,
  ChevronDown,
  ChevronUp,
  FileText,
  Link2,
  Video,
  ExternalLink,
  Trash2,
  Copy,
  Check,
  Clock,
  CheckCircle2,
  Upload,
  Loader2,
  Eye,
  LogOut,
  Calendar,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import Modal from "@/components/ui/Modal";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import SubmitAssignmentModal from "@/components/assignments/SubmitAssignmentModal";
import AssignmentSubmissionsModal from "@/components/assignments/AssignmentSubmissionsModal";
import { ParticipantsTab, GradesTab } from "@/components/courses/CourseTabsContent";
import api from "@/lib/api";
import { getUser } from "@/lib/auth";
import type { CourseDetail, AssignmentItem, MaterialItem } from "@/lib/types";
import {
  formatDate,
  formatDateShort,
  getDeadlineStatus,
  getCourseTheme,
  timeAgo,
} from "@/lib/utils";

type TabKey = "materials" | "assignments" | "announcements" | "participants" | "grades";

function CourseDetailContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const courseId = params.id;
  const user = getUser();
  const isTeacher = user?.role === "TEACHER";

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [activeTab, setActiveTab] = useState<TabKey>("materials");
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [copiedCode, setCopiedCode] = useState(false);

  // Modals
  const [showModuleModal, setShowModuleModal] = useState(false);
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
  const [submitTarget, setSubmitTarget] = useState<AssignmentItem | null>(null);
  const [viewSubmissionsId, setViewSubmissionsId] = useState<string | null>(null);

  // Form states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const [moduleForm, setModuleForm] = useState({ weekNumber: "1", title: "", description: "" });

  const materialFileRef = useRef<HTMLInputElement>(null);
  const [materialFile, setMaterialFile] = useState<File | null>(null);
  const [materialForm, setMaterialForm] = useState({
    moduleId: "",
    title: "",
    description: "",
    type: "FILE" as "FILE" | "LINK" | "VIDEO",
    externalUrl: "",
  });

  const [assignmentForm, setAssignmentForm] = useState({
    moduleId: "",
    title: "",
    description: "",
    deadline: "",
    maxScore: "100",
    weight: "",
  });

  const [announcementForm, setAnnouncementForm] = useState({ title: "", content: "" });

  useEffect(() => {
    const tabParam = searchParams.get("tab") as TabKey | null;
    if (
      tabParam &&
      ["materials", "assignments", "announcements", "participants", "grades"].includes(tabParam)
    ) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const fetchCourse = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      const res = await api.get(`/courses/${courseId}`);
      const detail: CourseDetail = res.data.data;
      setCourse(detail);
      setExpandedModules((prev) => {
        if (Object.keys(prev).length > 0) return prev;
        const init: Record<string, boolean> = {};
        detail.modules.forEach((m) => {
          init[m.id] = true;
        });
        return init;
      });
    } catch (err: any) {
      setLoadError(err.response?.data?.message || "Gagal memuat data mata kuliah.");
    } finally {
      setIsLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchCourse();
  }, [fetchCourse]);

  const toggleModule = (id: string) => {
    setExpandedModules((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyCode = () => {
    if (!course?.enrollCode) return;
    navigator.clipboard.writeText(course.enrollCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  // Add Module
  const openAddModule = () => {
    const usedWeeks = new Set((course?.modules || []).map((m) => m.weekNumber));
    let nextWeek = 1;
    while (usedWeeks.has(nextWeek) && nextWeek <= 16) nextWeek++;
    setModuleForm({ weekNumber: String(nextWeek), title: "", description: "" });
    setFormError("");
    setShowModuleModal(true);
  };

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError("");
    try {
      const res = await api.post(`/courses/${courseId}/modules`, {
        weekNumber: parseInt(moduleForm.weekNumber, 10),
        title: moduleForm.title,
        description: moduleForm.description,
      });
      setShowModuleModal(false);
      setExpandedModules((prev) => ({ ...prev, [res.data.data.id]: true }));
      await fetchCourse();
    } catch (err: any) {
      setFormError(err.response?.data?.message || "Gagal menambahkan pertemuan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteModule = async (moduleId: string, weekNumber: number) => {
    if (!confirm(`Hapus Pertemuan ${weekNumber}? Materi di dalamnya akan tetap aman di luar pertemuan.`)) {
      return;
    }
    try {
      await api.delete(`/courses/${courseId}/modules/${moduleId}`);
      await fetchCourse();
    } catch (err: any) {
      alert(err.response?.data?.message || "Gagal menghapus pertemuan.");
    }
  };

  // Add Material
  const openAddMaterial = (moduleId = "") => {
    setMaterialForm({ moduleId, title: "", description: "", type: "FILE", externalUrl: "" });
    setMaterialFile(null);
    setFormError("");
    setShowMaterialModal(true);
  };

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError("");
    try {
      if (materialForm.type === "FILE") {
        if (!materialFile) {
          setFormError("Silakan pilih berkas materi terlebih dahulu.");
          setIsSubmitting(false);
          return;
        }
        const fd = new FormData();
        fd.append("file", materialFile);
        fd.append("title", materialForm.title);
        fd.append("description", materialForm.description);
        fd.append("type", "FILE");
        if (materialForm.moduleId) fd.append("moduleId", materialForm.moduleId);
        await api.post(`/courses/${courseId}/materials`, fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      } else {
        await api.post(`/courses/${courseId}/materials`, materialForm);
      }
      setShowMaterialModal(false);
      await fetchCourse();
    } catch (err: any) {
      setFormError(err.response?.data?.message || "Gagal menambahkan materi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteMaterial = async (materialId: string) => {
    if (!confirm("Hapus materi ini?")) return;
    try {
      await api.delete(`/courses/${courseId}/materials/${materialId}`);
      await fetchCourse();
    } catch (err: any) {
      alert(err.response?.data?.message || "Gagal menghapus materi.");
    }
  };

  // Add Assignment
  const openAddAssignment = (moduleId = "") => {
    setAssignmentForm({
      moduleId,
      title: "",
      description: "",
      deadline: "",
      maxScore: "100",
      weight: "",
    });
    setFormError("");
    setShowAssignmentModal(true);
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError("");
    try {
      await api.post("/assignments", {
        courseId,
        moduleId: assignmentForm.moduleId || null,
        title: assignmentForm.title,
        description: assignmentForm.description,
        deadline: new Date(assignmentForm.deadline).toISOString(),
        maxScore: parseFloat(assignmentForm.maxScore) || 100,
        weight: assignmentForm.weight ? parseFloat(assignmentForm.weight) : null,
      });
      setShowAssignmentModal(false);
      await fetchCourse();
    } catch (err: any) {
      setFormError(err.response?.data?.message || "Gagal membuat tugas.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAssignment = async (id: string) => {
    if (!confirm("Hapus tugas ini? Seluruh pengumpulan mahasiswa pada tugas ini akan ikut terhapus.")) return;
    try {
      await api.delete(`/assignments/${id}`);
      await fetchCourse();
    } catch (err: any) {
      alert(err.response?.data?.message || "Gagal menghapus tugas.");
    }
  };

  // Announcements
  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError("");
    try {
      await api.post(`/courses/${courseId}/announcements`, announcementForm);
      setAnnouncementForm({ title: "", content: "" });
      setShowAnnouncementModal(false);
      await fetchCourse();
    } catch (err: any) {
      setFormError(err.response?.data?.message || "Gagal mempublikasikan pengumuman.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!confirm("Hapus pengumuman ini?")) return;
    try {
      await api.delete(`/courses/${courseId}/announcements/${id}`);
      await fetchCourse();
    } catch (err: any) {
      alert(err.response?.data?.message || "Gagal menghapus pengumuman.");
    }
  };

  // Delete or Leave Course
  const handleDeleteCourse = async () => {
    if (!confirm("Yakin ingin menghapus mata kuliah ini beserta seluruh materi, tugas, dan pengumpulan?")) return;
    try {
      await api.delete(`/courses/${courseId}`);
      router.push("/courses");
    } catch (err: any) {
      alert(err.response?.data?.message || "Gagal menghapus mata kuliah.");
    }
  };

  const handleLeaveCourse = async () => {
    if (!confirm("Keluar dari mata kuliah ini?")) return;
    try {
      await api.delete(`/courses/${courseId}/leave`);
      router.push("/courses");
    } catch (err: any) {
      alert(err.response?.data?.message || "Gagal keluar dari mata kuliah.");
    }
  };

  const renderMaterialRow = (mat: MaterialItem) => {
    const Icon = mat.type === "VIDEO" ? Video : mat.type === "LINK" ? Link2 : FileText;
    const tone =
      mat.type === "VIDEO"
        ? "bg-rose-50 text-rose-600"
        : mat.type === "LINK"
        ? "bg-indigo-50 text-indigo-600"
        : "bg-campus-50 text-campus-700";

    return (
      <div
        key={mat.id}
        className="flex items-start justify-between gap-3 p-3 rounded-lg bg-slate-50/80 border border-slate-200/80 hover:border-campus-200 transition-colors"
      >
        <div className="flex items-start gap-3 min-w-0">
          <div className={`p-2 rounded-lg flex-shrink-0 ${tone}`}>
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <a
              href={mat.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-slate-900 hover:text-campus-600 inline-flex items-center gap-1.5 break-words"
            >
              {mat.title}
              <ExternalLink className="h-3 w-3 flex-shrink-0 text-slate-400" />
            </a>
            {mat.description && (
              <p className="text-xs text-slate-500 mt-0.5">{mat.description}</p>
            )}
            <p className="text-[11px] text-slate-400 mt-1">
              {mat.type === "FILE"
                ? mat.fileName || "Berkas Materi"
                : mat.type === "VIDEO"
                ? "Video Pembelajaran"
                : "Tautan Referensi"}
            </p>
          </div>
        </div>
        {isTeacher && (
          <button
            onClick={() => handleDeleteMaterial(mat.id)}
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg flex-shrink-0"
            title="Hapus materi"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    );
  };

  const renderAssignmentRow = (a: AssignmentItem, compact = false) => {
    const dl = getDeadlineStatus(a.deadline);
    return (
      <div
        key={a.id}
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border transition-colors ${
          compact
            ? "p-3 bg-amber-50/40 border-amber-200/80"
            : "p-4 bg-white border-slate-200 hover:border-campus-200"
        }`}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="p-2 rounded-lg bg-amber-100 text-amber-700 flex-shrink-0">
            <ClipboardList className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-semibold text-slate-900">{a.title}</p>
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
                  {a._count?.submissions ?? 0}/{course?._count.enrollments ?? 0} terkumpul
                </span>
              )}
              {a.weight ? <span className="badge-slate">Bobot {a.weight}%</span> : null}
              {!isTeacher && a.mySubmission?.grade !== null && a.mySubmission?.grade !== undefined && (
                <span className="badge-blue">
                  Nilai: {a.mySubmission.grade}/{a.maxScore}
                </span>
              )}
            </div>
            {!compact && (
              <p className="text-xs text-slate-600 mt-1 line-clamp-2">{a.description}</p>
            )}
            <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
              <Calendar className="h-3 w-3" />
              Tenggat: {formatDate(a.deadline)}
              {!compact && a.module ? ` · Pertemuan ${a.module.weekNumber}` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0 pl-11 sm:pl-0">
          {isTeacher ? (
            <>
              <button
                onClick={() => setViewSubmissionsId(a.id)}
                className="btn-secondary text-xs py-1.5 px-3"
              >
                <Eye className="h-3.5 w-3.5" />
                Pengumpulan
              </button>
              <button
                onClick={() => handleDeleteAssignment(a.id)}
                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                title="Hapus tugas"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          ) : (
            !a.isExpired && (
              <button
                onClick={() => setSubmitTarget(a)}
                className="btn-primary text-xs py-1.5 px-3"
              >
                <Upload className="h-3.5 w-3.5" />
                {a.isSubmitted ? "Kirim Ulang" : "Kumpulkan"}
              </button>
            )
          )}
        </div>
      </div>
    );
  };

  const tabs: { key: TabKey; label: string; icon: any; count?: number }[] = [
    { key: "materials", label: "Materi & Pertemuan", icon: BookOpen, count: course?.modules.length },
    { key: "assignments", label: "Tugas & Evaluasi", icon: ClipboardList, count: course?.assignments.length },
    { key: "announcements", label: "Pengumuman", icon: Megaphone, count: course?.announcements.length },
    { key: "participants", label: "Peserta Kelas", icon: Users, count: course?._count.enrollments },
    { key: "grades", label: "Rekap Nilai", icon: Award },
  ];

  const theme = getCourseTheme(course?.color);

  return (
    <AppShell
      title={course ? `${course.code} · ${course.title}` : "Detail Mata Kuliah"}
      breadcrumb={[
        { label: "EduCampus", href: isTeacher ? "/teacher/dashboard" : "/student/dashboard" },
        { label: "Mata Kuliah", href: "/courses" },
        { label: course?.code || "Memuat..." },
      ]}
    >
      {isLoading ? (
        <div className="py-20">
          <LoadingSpinner size="lg" />
        </div>
      ) : loadError || !course ? (
        <div className="card text-center py-12">
          <p className="text-red-600 font-medium">{loadError || "Mata kuliah tidak ditemukan."}</p>
          <button onClick={() => router.push("/courses")} className="btn-secondary mt-4">
            Kembali ke Daftar Mata Kuliah
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Course Header Banner */}
          <div className={`rounded-2xl bg-gradient-to-br ${theme.header} text-white p-6 shadow-sm`}>
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-2 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded bg-white/20 text-xs font-semibold tracking-wide">
                    {course.code}
                  </span>
                  <span className="px-2.5 py-0.5 rounded bg-white/15 text-xs">
                    {course.semester}
                  </span>
                  <span className="px-2.5 py-0.5 rounded bg-white/15 text-xs">
                    {course.credits} SKS
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{course.title}</h2>
                <p className="text-sm text-white/90 leading-relaxed">{course.description}</p>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-white/85 pt-1">
                  <span>Dosen Pengampu: <strong>{course.teacher.name}</strong></span>
                  {course.schedule && <span>Jadwal: {course.schedule}</span>}
                  <span>{course._count.enrollments ?? 0} Mahasiswa</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                {isTeacher && course.enrollCode && (
                  <button
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-2 bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-medium px-3 py-2 rounded-lg transition-colors"
                    title="Salin kode kelas"
                  >
                    <span className="opacity-80">Kode:</span>
                    <span className="font-mono font-bold tracking-wider">{course.enrollCode}</span>
                    {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                )}
                {isTeacher ? (
                  <button
                    onClick={handleDeleteCourse}
                    className="inline-flex items-center gap-1.5 bg-red-500/25 hover:bg-red-500/40 border border-white/20 text-white text-xs font-medium px-3 py-2 rounded-lg transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus Kelas
                  </button>
                ) : (
                  <button
                    onClick={handleLeaveCourse}
                    className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-medium px-3 py-2 rounded-lg transition-colors"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Keluar Kelas
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* LMS Tabs */}
          <div className="bg-white border border-slate-200 rounded-xl px-2 flex overflow-x-auto">
            {tabs.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => setActiveTab(t.key)}
                  className={`flex items-center gap-2 px-4 py-3.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                    isActive
                      ? "border-campus-600 text-campus-700"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {t.label}
                  {t.count !== undefined && (
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                        isActive ? "bg-campus-100 text-campus-800" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {t.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* TAB 1: MATERI & PERTEMUAN */}
          {activeTab === "materials" && (
            <div className="space-y-4">
              {isTeacher && (
                <div className="flex flex-wrap gap-2 justify-end">
                  <button onClick={openAddModule} className="btn-primary">
                    <Plus className="h-4 w-4" />
                    Tambah Pertemuan
                  </button>
                  <button onClick={() => openAddMaterial("")} className="btn-secondary">
                    <Upload className="h-4 w-4" />
                    Unggah Materi
                  </button>
                  <button onClick={() => openAddAssignment("")} className="btn-secondary">
                    <ClipboardList className="h-4 w-4" />
                    Tambah Tugas
                  </button>
                </div>
              )}

              {course.modules.length === 0 ? (
                <div className="card text-center py-12">
                  <BookOpen className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                  <p className="font-medium text-slate-700">Belum ada pertemuan yang dibuat</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {isTeacher
                      ? "Tambahkan Pertemuan 1 s/d 16 untuk menyusun materi perkuliahan secara terstruktur."
                      : "Dosen belum menambahkan materi pertemuan untuk mata kuliah ini."}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {course.modules.map((mod) => {
                    const isOpen = !!expandedModules[mod.id];
                    return (
                      <div key={mod.id} className="card p-0 overflow-hidden">
                        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-white hover:bg-slate-50/70 transition-colors">
                          <button
                            onClick={() => toggleModule(mod.id)}
                            className="flex items-center gap-3.5 text-left flex-1 min-w-0"
                          >
                            <span className="h-10 w-10 rounded-xl bg-campus-50 border border-campus-200 text-campus-700 font-bold text-xs flex flex-col items-center justify-center leading-tight flex-shrink-0">
                              <span className="text-[9px] uppercase font-medium">P</span>
                              <span className="text-sm">{mod.weekNumber}</span>
                            </span>
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold text-campus-600 uppercase tracking-wide">
                                Pertemuan {mod.weekNumber}
                              </p>
                              <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                                {mod.title}
                              </h3>
                            </div>
                          </button>

                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="hidden sm:inline text-xs text-slate-400">
                              {mod.materials.length} materi · {mod.assignments.length} tugas
                            </span>
                            {isTeacher && (
                              <button
                                onClick={() => handleDeleteModule(mod.id, mod.weekNumber)}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                                title="Hapus pertemuan"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              onClick={() => toggleModule(mod.id)}
                              className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg"
                            >
                              {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>

                        {isOpen && (
                          <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-3 bg-white">
                            {mod.description && (
                              <p className="text-sm text-slate-600">{mod.description}</p>
                            )}

                            {mod.materials.length === 0 && mod.assignments.length === 0 ? (
                              <p className="text-xs text-slate-400 italic py-2">
                                Belum ada materi atau tugas pada pertemuan ini.
                              </p>
                            ) : (
                              <div className="space-y-2">
                                {mod.materials.map(renderMaterialRow)}
                                {mod.assignments.map((a) => renderAssignmentRow(a, true))}
                              </div>
                            )}

                            {isTeacher && (
                              <div className="flex flex-wrap gap-2 pt-2">
                                <button
                                  onClick={() => openAddMaterial(mod.id)}
                                  className="btn-secondary text-xs py-1.5 px-3"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  Tambah Materi
                                </button>
                                <button
                                  onClick={() => openAddAssignment(mod.id)}
                                  className="btn-secondary text-xs py-1.5 px-3"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  Tambah Tugas
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Unassigned Materials */}
              {course.unassignedMaterials.length > 0 && (
                <div className="card p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">Materi Tambahan & Referensi Umum</h3>
                  <div className="space-y-2">{course.unassignedMaterials.map(renderMaterialRow)}</div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: TUGAS & EVALUASI */}
          {activeTab === "assignments" && (
            <div className="space-y-4">
              {isTeacher && (
                <div className="flex justify-end">
                  <button onClick={() => openAddAssignment("")} className="btn-primary">
                    <Plus className="h-4 w-4" />
                    Buat Tugas Baru
                  </button>
                </div>
              )}
              {course.assignments.length === 0 ? (
                <div className="card text-center py-12">
                  <ClipboardList className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                  <p className="font-medium text-slate-700">Belum ada tugas pada mata kuliah ini</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {course.assignments.map((a) => renderAssignmentRow(a, false))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PENGUMUMAN */}
          {activeTab === "announcements" && (
            <div className="space-y-4">
              {isTeacher && (
                <div className="flex justify-end">
                  <button
                    onClick={() => {
                      setFormError("");
                      setShowAnnouncementModal(true);
                    }}
                    className="btn-primary"
                  >
                    <Plus className="h-4 w-4" />
                    Buat Pengumuman
                  </button>
                </div>
              )}
              {course.announcements.length === 0 ? (
                <div className="card text-center py-12">
                  <Megaphone className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                  <p className="font-medium text-slate-700">Belum ada pengumuman</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Informasi penting terkait jadwal, perubahan ruang, atau evaluasi akan tampil di sini.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {course.announcements.map((ann) => (
                    <div key={ann.id} className="card p-5 border-l-4 border-l-gold-500">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-semibold text-slate-900">{ann.title}</h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Oleh {ann.author.name} · {timeAgo(ann.createdAt)} ({formatDateShort(ann.createdAt)})
                          </p>
                        </div>
                        {isTeacher && (
                          <button
                            onClick={() => handleDeleteAnnouncement(ann.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      <p className="text-sm text-slate-700 mt-3 whitespace-pre-line leading-relaxed">
                        {ann.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: PESERTA KELAS */}
          {activeTab === "participants" && (
            <ParticipantsTab courseId={courseId} isTeacher={isTeacher} onChanged={fetchCourse} />
          )}

          {/* TAB 5: REKAP NILAI */}
          {activeTab === "grades" && <GradesTab courseId={courseId} />}
        </div>
      )}

      {/* Modal: Tambah Pertemuan */}
      <Modal isOpen={showModuleModal} onClose={() => setShowModuleModal(false)} title="Tambah Pertemuan" size="md">
        <form onSubmit={handleCreateModule} className="space-y-4">
          {formError && <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs">{formError}</div>}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label-field">Pertemuan Ke-</label>
              <input
                type="number"
                min="1"
                max="16"
                className="input-field"
                value={moduleForm.weekNumber}
                onChange={(e) => setModuleForm({ ...moduleForm, weekNumber: e.target.value })}
                required
              />
            </div>
            <div className="col-span-2">
              <label className="label-field">Topik / Judul Pertemuan *</label>
              <input
                type="text"
                className="input-field"
                placeholder="Contoh: Arsitektur RESTful API"
                value={moduleForm.title}
                onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })}
                required
              />
            </div>
          </div>
          <div>
            <label className="label-field">Deskripsi / Sub-CPMK (opsional)</label>
            <textarea
              rows={3}
              className="input-field resize-none"
              placeholder="Ringkasan pokok bahasan pada pertemuan ini..."
              value={moduleForm.description}
              onChange={(e) => setModuleForm({ ...moduleForm, description: e.target.value })}
            />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setShowModuleModal(false)} className="btn-secondary flex-1">Batal</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary flex-1">
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Pertemuan
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Tambah Materi */}
      <Modal isOpen={showMaterialModal} onClose={() => setShowMaterialModal(false)} title="Tambah Materi Perkuliahan" size="md">
        <form onSubmit={handleCreateMaterial} className="space-y-4">
          {formError && <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs">{formError}</div>}
          <div>
            <label className="label-field">Jenis Materi</label>
            <div className="grid grid-cols-3 gap-2">
              {(["FILE", "LINK", "VIDEO"] as const).map((tp) => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setMaterialForm({ ...materialForm, type: tp })}
                  className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${
                    materialForm.type === tp
                      ? "border-campus-600 bg-campus-50 text-campus-800"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {tp === "FILE" ? "Berkas (PDF/PPT)" : tp === "LINK" ? "Tautan Web" : "Video"}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label-field">Pertemuan (opsional)</label>
            <select
              className="input-field"
              value={materialForm.moduleId}
              onChange={(e) => setMaterialForm({ ...materialForm, moduleId: e.target.value })}
            >
              <option value="">Materi Umum (di luar pertemuan)</option>
              {course?.modules.map((m) => (
                <option key={m.id} value={m.id}>
                  Pertemuan {m.weekNumber}: {m.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label-field">Judul Materi *</label>
            <input
              type="text"
              className="input-field"
              placeholder="Contoh: Slide Kuliah Minggu 2"
              value={materialForm.title}
              onChange={(e) => setMaterialForm({ ...materialForm, title: e.target.value })}
              required
            />
          </div>

          {materialForm.type === "FILE" ? (
            <div>
              <label className="label-field">Pilih Berkas (PDF, PPT/PPTX, DOC/DOCX, ZIP, maks. 20MB)</label>
              <div
                onClick={() => materialFileRef.current?.click()}
                className="border-2 border-dashed border-slate-300 rounded-xl p-5 text-center cursor-pointer hover:border-campus-500 transition-colors"
              >
                <input
                  ref={materialFileRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.zip,.jpg,.jpeg,.png,.txt"
                  onChange={(e) => setMaterialFile(e.target.files?.[0] || null)}
                />
                {materialFile ? (
                  <p className="text-sm font-medium text-campus-700 break-all">{materialFile.name}</p>
                ) : (
                  <p className="text-xs text-slate-500">Klik untuk memilih berkas materi (disimpan ke Cloudflare R2)</p>
                )}
              </div>
            </div>
          ) : (
            <div>
              <label className="label-field">URL {materialForm.type === "VIDEO" ? "Video" : "Tautan"} *</label>
              <input
                type="url"
                className="input-field"
                placeholder="https://..."
                value={materialForm.externalUrl}
                onChange={(e) => setMaterialForm({ ...materialForm, externalUrl: e.target.value })}
                required
              />
            </div>
          )}

          <div>
            <label className="label-field">Keterangan Singkat (opsional)</label>
            <textarea
              rows={2}
              className="input-field resize-none"
              value={materialForm.description}
              onChange={(e) => setMaterialForm({ ...materialForm, description: e.target.value })}
            />
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={() => setShowMaterialModal(false)} className="btn-secondary flex-1">Batal</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary flex-1">
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Materi
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Tambah Tugas */}
      <Modal isOpen={showAssignmentModal} onClose={() => setShowAssignmentModal(false)} title="Buat Tugas Baru" size="lg">
        <form onSubmit={handleCreateAssignment} className="space-y-4">
          {formError && <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs">{formError}</div>}
          <div>
            <label className="label-field">Judul Tugas *</label>
            <input
              type="text"
              className="input-field"
              placeholder="Contoh: Tugas 2: Perancangan ERD"
              value={assignmentForm.title}
              onChange={(e) => setAssignmentForm({ ...assignmentForm, title: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label-field">Terkait Pertemuan (opsional)</label>
              <select
                className="input-field"
                value={assignmentForm.moduleId}
                onChange={(e) => setAssignmentForm({ ...assignmentForm, moduleId: e.target.value })}
              >
                <option value="">Tidak terikat pertemuan</option>
                {course?.modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    Pertemuan {m.weekNumber}: {m.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-field">Tenggat Waktu *</label>
              <input
                type="datetime-local"
                className="input-field"
                value={assignmentForm.deadline}
                onChange={(e) => setAssignmentForm({ ...assignmentForm, deadline: e.target.value })}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-field">Skor Maksimal</label>
              <input
                type="number"
                min="1"
                max="1000"
                className="input-field"
                value={assignmentForm.maxScore}
                onChange={(e) => setAssignmentForm({ ...assignmentForm, maxScore: e.target.value })}
              />
            </div>
            <div>
              <label className="label-field">Bobot Nilai % (opsional)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                className="input-field"
                placeholder="Contoh: 15"
                value={assignmentForm.weight}
                onChange={(e) => setAssignmentForm({ ...assignmentForm, weight: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label-field">Instruksi Tugas *</label>
            <textarea
              rows={4}
              className="input-field resize-none"
              placeholder="Tuliskan deskripsi, ketentuan format berkas, dan kriteria penilaian..."
              value={assignmentForm.description}
              onChange={(e) => setAssignmentForm({ ...assignmentForm, description: e.target.value })}
              required
            />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setShowAssignmentModal(false)} className="btn-secondary flex-1">Batal</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary flex-1">
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Publikasikan Tugas
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Pengumuman */}
      <Modal isOpen={showAnnouncementModal} onClose={() => setShowAnnouncementModal(false)} title="Buat Pengumuman Kelas" size="md">
        <form onSubmit={handleCreateAnnouncement} className="space-y-4">
          {formError && <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs">{formError}</div>}
          <div>
            <label className="label-field">Judul Pengumuman *</label>
            <input
              type="text"
              className="input-field"
              placeholder="Contoh: Informasi Jadwal Pengganti"
              value={announcementForm.title}
              onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="label-field">Isi Pengumuman *</label>
            <textarea
              rows={4}
              className="input-field resize-none"
              placeholder="Tulis informasi yang perlu diketahui seluruh peserta kelas..."
              value={announcementForm.content}
              onChange={(e) => setAnnouncementForm({ ...announcementForm, content: e.target.value })}
              required
            />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setShowAnnouncementModal(false)} className="btn-secondary flex-1">Batal</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary flex-1">
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Publikasikan
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Student Submit Assignment */}
      <SubmitAssignmentModal
        isOpen={!!submitTarget}
        onClose={() => setSubmitTarget(null)}
        assignment={submitTarget}
        onSuccess={fetchCourse}
      />

      {/* Modal: Teacher View Submissions (Sudah & Belum Mengumpulkan) */}
      <AssignmentSubmissionsModal
        assignmentId={viewSubmissionsId}
        onClose={() => setViewSubmissionsId(null)}
        onGraded={fetchCourse}
      />
    </AppShell>
  );
}

export default function CourseDetailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center"><LoadingSpinner size="lg" /></div>}>
      <CourseDetailContent />
    </Suspense>
  );
}

