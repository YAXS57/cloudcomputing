"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GraduationCap, Eye, EyeOff, Loader2, BookOpen, Award, ShieldCheck } from "lucide-react";
import api from "@/lib/api";
import { setAuthData } from "@/lib/auth";
import { CURRENT_SEMESTER } from "@/lib/utils";

interface LoginForm {
  email: string;
  password: string;
}

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>();

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true);
    setError("");
    try {
      const res = await api.post("/auth/login", data);
      const { user, token } = res.data.data;
      setAuthData(token, user);
      router.push(user.role === "TEACHER" ? "/teacher/dashboard" : "/student/dashboard");
    } catch (err: any) {
      setError(err.response?.data?.message || "Login gagal. Periksa email dan password Anda.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f6f9] flex">
      {/* Left University Identity Panel */}
      <div className="hidden lg:flex lg:w-[46%] bg-gradient-to-br from-campus-900 via-campus-800 to-campus-700 text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-white/5" />
        <div className="absolute -bottom-32 -left-16 w-96 h-96 rounded-full bg-gold-500/10" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="bg-gold-500 p-2.5 rounded-xl shadow-md">
            <GraduationCap className="h-7 w-7 text-white" />
          </div>
          <div>
            <p className="font-bold text-xl tracking-tight">EduCampus</p>
            <p className="text-xs text-campus-200">Portal E-Learning Universitas</p>
          </div>
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <span className="inline-block px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-gold-100">
            Semester {CURRENT_SEMESTER}
          </span>
          <h2 className="text-3xl font-bold leading-tight">
            Satu Platform Terpadu untuk Perkuliahan Digital
          </h2>
          <p className="text-sm text-campus-100/90 leading-relaxed">
            Akses materi pertemuan mingguan, pengumuman dosen, pengumpulan tugas daring, hingga
            rekapitulasi nilai mata kuliah secara terstruktur dan transparan.
          </p>

          <div className="space-y-3 pt-2">
            {[
              { icon: BookOpen, text: "Struktur kelas berbasis Mata Kuliah & Pertemuan 1–16" },
              { icon: Award, text: "Rekap nilai (Gradebook) otomatis & umpan balik dosen" },
              { icon: ShieldCheck, text: "Penyimpanan berkas aman melalui cloud object storage" },
            ].map((item, idx) => (
              <div key={idx} className="flex items-center gap-3 text-sm text-campus-100">
                <div className="p-1.5 rounded-lg bg-white/10">
                  <item.icon className="h-4 w-4 text-gold-100" />
                </div>
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-campus-200/80">
          © 2026 EduCampus Learning Management System
        </p>
      </div>

      {/* Right Login Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          {/* Mobile Brand */}
          <div className="lg:hidden text-center mb-8">
            <div className="inline-flex items-center justify-center bg-campus-700 p-3 rounded-2xl mb-3 shadow-md">
              <GraduationCap className="h-7 w-7 text-white" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">EduCampus LMS</h1>
            <p className="text-xs text-slate-500">Portal E-Learning Universitas</p>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-bold text-slate-900">Masuk ke Portal Akademik</h1>
            <p className="text-sm text-slate-500 mt-1">
              Gunakan akun email institusi atau akun terdaftar Anda.
            </p>
          </div>

          <div className="card shadow-sm">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-3.5 py-2.5 rounded-lg text-sm">
                  {error}
                </div>
              )}

              <div>
                <label className="label-field">Email</label>
                <input
                  type="email"
                  className="input-field"
                  placeholder="nama@kampus.ac.id"
                  {...register("email", {
                    required: "Email wajib diisi",
                    pattern: { value: /^\S+@\S+$/i, message: "Format email tidak valid" },
                  })}
                />
                {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
              </div>

              <div>
                <label className="label-field">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    className="input-field pr-10"
                    placeholder="Masukkan password"
                    {...register("password", { required: "Password wajib diisi" })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
              </div>

              <button type="submit" className="btn-primary w-full py-2.5" disabled={isLoading}>
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                {isLoading ? "Memverifikasi..." : "Masuk"}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 text-center">
              <p className="text-sm text-slate-500">
                Belum memiliki akun akademik?{" "}
                <Link href="/register" className="text-campus-600 hover:text-campus-700 font-semibold">
                  Daftar di sini
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
