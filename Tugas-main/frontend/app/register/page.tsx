"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GraduationCap, Eye, EyeOff, Loader2, UserCheck, BookOpen } from "lucide-react";
import api from "@/lib/api";
import { setAuthData } from "@/lib/auth";

interface RegisterForm {
  name: string;
  email: string;
  password: string;
  role: "TEACHER" | "STUDENT";
  nimNip: string;
  department: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterForm>({
    defaultValues: { role: "STUDENT" },
  });

  const selectedRole = watch("role");

  const onSubmit = async (data: RegisterForm) => {
    setIsLoading(true);
    setError("");
    try {
      const res = await api.post("/auth/register", data);
      const { user, token } = res.data.data;
      setAuthData(token, user);
      router.push(user.role === "TEACHER" ? "/teacher/dashboard" : "/student/dashboard");
    } catch (err: any) {
      setError(err.response?.data?.message || "Registrasi gagal. Silakan coba lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-lg">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center bg-campus-700 p-3 rounded-2xl mb-3 shadow-md">
            <GraduationCap className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Registrasi Akun EduCampus</h1>
          <p className="text-sm text-slate-500 mt-1">
            Lengkapi identitas akademik untuk mengakses portal e-learning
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
              <label className="label-field">Peran Akademik</label>
              <div className="grid grid-cols-2 gap-3">
                <label className="cursor-pointer">
                  <input type="radio" value="STUDENT" className="sr-only peer" {...register("role")} />
                  <div className="border-2 border-slate-200 peer-checked:border-campus-600 peer-checked:bg-campus-50 rounded-xl p-3 flex items-center gap-2.5 transition-colors">
                    <div className="p-2 rounded-lg bg-slate-100 text-campus-700">
                      <UserCheck className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-800">Mahasiswa</div>
                      <div className="text-[11px] text-slate-500">Peserta kelas</div>
                    </div>
                  </div>
                </label>
                <label className="cursor-pointer">
                  <input type="radio" value="TEACHER" className="sr-only peer" {...register("role")} />
                  <div className="border-2 border-slate-200 peer-checked:border-campus-600 peer-checked:bg-campus-50 rounded-xl p-3 flex items-center gap-2.5 transition-colors">
                    <div className="p-2 rounded-lg bg-slate-100 text-campus-700">
                      <BookOpen className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-800">Dosen</div>
                      <div className="text-[11px] text-slate-500">Pengampu kelas</div>
                    </div>
                  </div>
                </label>
              </div>
            </div>

            <div>
              <label className="label-field">Nama Lengkap {selectedRole === "TEACHER" ? "(beserta gelar)" : ""}</label>
              <input
                type="text"
                className="input-field"
                placeholder={selectedRole === "TEACHER" ? "Dr. Budi Santoso, M.Kom." : "Siti Rahmawati"}
                {...register("name", { required: "Nama lengkap wajib diisi" })}
              />
              {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label-field">{selectedRole === "TEACHER" ? "NIP / NIDN" : "NIM"}</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder={selectedRole === "TEACHER" ? "198504122010121001" : "230101001"}
                  {...register("nimNip")}
                />
              </div>
              <div>
                <label className="label-field">Program Studi</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="Teknik Informatika"
                  {...register("department")}
                />
              </div>
            </div>

            <div>
              <label className="label-field">Email</label>
              <input
                type="email"
                className="input-field"
                placeholder={selectedRole === "TEACHER" ? "dosen@kampus.ac.id" : "nama@mahasiswa.ac.id"}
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
                  placeholder="Minimal 6 karakter"
                  {...register("password", {
                    required: "Password wajib diisi",
                    minLength: { value: 6, message: "Password minimal 6 karakter" },
                  })}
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
              {isLoading ? "Membuat Akun..." : "Daftar Sekarang"}
            </button>
          </form>

          <p className="text-center text-sm text-slate-500 mt-4 pt-4 border-t border-slate-100">
            Sudah memiliki akun?{" "}
            <Link href="/login" className="text-campus-600 hover:text-campus-700 font-semibold">
              Masuk ke Portal
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
