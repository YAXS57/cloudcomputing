"use client";
import { Suspense, useState, useEffect, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Plus, Search, BookOpen, Loader2, KeyRound } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import CourseCard from "@/components/courses/CourseCard";
import Modal from "@/components/ui/Modal";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import api from "@/lib/api";
import { getUser } from "@/lib/auth";
import type { CourseCardData } from "@/lib/types";
import { COURSE_COLOR_STYLES, CURRENT_SEMESTER } from "@/lib/utils";

function CoursesContent() {
  const user = getUser();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [courses, setCourses] = useState<CourseCardData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Create Course Modal (Teacher)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    code: "",
    title: "",
    description: "",
    semester: CURRENT_SEMESTER,
    credits: "3",
    schedule: "",
    color: "navy",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Join Course Modal (Student)
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [enrollCode, setEnrollCode] = useState("");
  const [joinMessage, setJoinMessage] = useState("");

  const fetchCourses = useCallback(async () => {
    try {
      const res = await api.get("/courses");
      setCourses(res.data.data);
    } catch (err) {
      console.error("Failed to fetch courses:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  useEffect(() => {
    const action = searchParams.get("action");
    if (action === "create" && user?.role === "TEACHER") {
      setShowCreateModal(true);
    } else if (action === "join" && user?.role === "STUDENT") {
      setShowJoinModal(true);
    }
  }, [searchParams, user?.role]);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError("");
    try {
      const res = await api.post("/courses", {
        ...createForm,
        credits: parseInt(createForm.credits, 10),
      });
      setShowCreateModal(false);
      setCreateForm({
        code: "",
        title: "",
        description: "",
        semester: CURRENT_SEMESTER,
        credits: "3",
        schedule: "",
        color: "navy",
      });
      await fetchCourses();
      const createdId = res.data.data?.id;
      if (createdId) {
        router.push(`/courses/${createdId}`);
      }
    } catch (err: any) {
      setFormError(err.response?.data?.message || "Gagal membuat mata kuliah.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleJoinCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError("");
    setJoinMessage("");
    try {
      const res = await api.post("/courses/join", { enrollCode });
      setJoinMessage(res.data.message);
      setEnrollCode("");
      await fetchCourses();
      const joinedId = res.data.data?.id;
      setTimeout(() => {
        setShowJoinModal(false);
        setJoinMessage("");
        if (joinedId) router.push(`/courses/${joinedId}`);
      }, 600);
    } catch (err: any) {
      setFormError(err.response?.data?.message || "Kode kelas tidak valid.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filtered = courses.filter((c) => {
    const q = searchQuery.toLowerCase();
    return (
      c.title.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      (c.teacher?.name || "").toLowerCase().includes(q)
    );
  });

  return (
    <AppShell
      title="Mata Kuliah"
      breadcrumb={[
        { label: "EduCampus", href: user?.role === "TEACHER" ? "/teacher/dashboard" : "/student/dashboard" },
        { label: "Mata Kuliah" },
      ]}
    >
      <div className="space-y-6">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode atau nama mata kuliah..."
              className="input-field pl-10"
            />
          </div>

          {user?.role === "TEACHER" ? (
            <button
              onClick={() => {
                setFormError("");
                setShowCreateModal(true);
              }}
              className="btn-primary flex-shrink-0"
            >
              <Plus className="h-4 w-4" />
              Buat Mata Kuliah
            </button>
          ) : (
            <button
              onClick={() => {
                setFormError("");
                setJoinMessage("");
                setShowJoinModal(true);
              }}
              className="btn-primary flex-shrink-0"
            >
              <KeyRound className="h-4 w-4" />
              Gabung dengan Kode Kelas
            </button>
          )}
        </div>

        {/* Grid */}
        {isLoading ? (
          <div className="py-16">
            <LoadingSpinner size="lg" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="card text-center py-14">
            <BookOpen className="h-12 w-12 text-slate-300 mx-auto mb-3" />
            <p className="font-semibold text-slate-700">
              {searchQuery
                ? "Mata kuliah tidak ditemukan"
                : user?.role === "TEACHER"
                ? "Anda belum membuat mata kuliah"
                : "Anda belum terdaftar di mata kuliah mana pun"}
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {searchQuery
                ? "Coba ubah kata kunci pencarian Anda."
                : user?.role === "TEACHER"
                ? "Buat kelas baru untuk mulai menyusun pertemuan, mengunggah materi kuliah, dan memberi tugas."
                : "Minta kode kelas dari dosen pengampu lalu klik tombol Gabung dengan Kode Kelas."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((course) => (
              <CourseCard key={course.id} course={course} role={user?.role || "STUDENT"} />
            ))}
          </div>
        )}
      </div>

      {/* Create Course Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Buat Mata Kuliah Baru"
        size="lg"
      >
        <form onSubmit={handleCreateCourse} className="space-y-4">
          {formError && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="label-field">Kode MK *</label>
              <input
                type="text"
                className="input-field uppercase"
                placeholder="IF2101"
                value={createForm.code}
                onChange={(e) => setCreateForm({ ...createForm, code: e.target.value })}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label-field">Nama Mata Kuliah *</label>
              <input
                type="text"
                className="input-field"
                placeholder="Pemrograman Web Lanjut"
                value={createForm.title}
                onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="label-field">Semester *</label>
              <input
                type="text"
                className="input-field"
                placeholder="Ganjil 2026/2027"
                value={createForm.semester}
                onChange={(e) => setCreateForm({ ...createForm, semester: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label-field">SKS</label>
              <select
                className="input-field"
                value={createForm.credits}
                onChange={(e) => setCreateForm({ ...createForm, credits: e.target.value })}
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} SKS
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-field">Jadwal & Ruang</label>
              <input
                type="text"
                className="input-field"
                placeholder="Senin, 08:00 · R.302"
                value={createForm.schedule}
                onChange={(e) => setCreateForm({ ...createForm, schedule: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="label-field">Deskripsi Singkat / Capaian Pembelajaran *</label>
            <textarea
              rows={3}
              className="input-field resize-none"
              placeholder="Jelaskan ruang lingkup materi perkuliahan dan capaian pembelajaran..."
              value={createForm.description}
              onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="label-field">Warna Banner Kartu</label>
            <div className="flex flex-wrap gap-2">
              {Object.entries(COURSE_COLOR_STYLES).map(([key, style]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCreateForm({ ...createForm, color: key })}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                    createForm.color === key
                      ? "border-campus-600 bg-campus-50 text-campus-800"
                      : "border-slate-200 hover:bg-slate-50 text-slate-600"
                  }`}
                >
                  <span className={`h-3 w-3 rounded-full ${style.swatch}`} />
                  {style.label}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            Kode kelas (enrollment code) dan Pertemuan 1 akan dibuat secara otomatis setelah mata kuliah tersimpan.
          </p>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={() => setShowCreateModal(false)} className="btn-secondary flex-1">
              Batal
            </button>
            <button type="submit" disabled={isSubmitting} className="btn-primary flex-1">
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Mata Kuliah
            </button>
          </div>
        </form>
      </Modal>

      {/* Join Course Modal */}
      <Modal
        isOpen={showJoinModal}
        onClose={() => setShowJoinModal(false)}
        title="Gabung ke Mata Kuliah"
        size="sm"
      >
        <form onSubmit={handleJoinCourse} className="space-y-4">
          <p className="text-sm text-slate-600">
            Masukkan kode kelas yang dibagikan oleh dosen pengampu untuk mendaftar sebagai peserta.
          </p>
          {formError && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs">
              {formError}
            </div>
          )}
          {joinMessage && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-3 py-2 rounded-lg text-xs">
              {joinMessage}
            </div>
          )}
          <div>
            <label className="label-field">Kode Kelas</label>
            <input
              type="text"
              className="input-field font-mono uppercase tracking-wider text-center text-base"
              placeholder="CONTOH: IF21-WEB1"
              value={enrollCode}
              onChange={(e) => setEnrollCode(e.target.value)}
              required
            />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={() => setShowJoinModal(false)} className="btn-secondary flex-1">
              Batal
            </button>
            <button type="submit" disabled={isSubmitting} className="btn-primary flex-1">
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Gabung Kelas
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}

export default function CoursesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center"><LoadingSpinner size="lg" /></div>}>
      <CoursesContent />
    </Suspense>
  );
}

