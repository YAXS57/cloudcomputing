"use client";
import { useState, useEffect } from "react";
import { Loader2, CheckCircle2 } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import api from "@/lib/api";
import { getUser, updateStoredUser, type User } from "@/lib/auth";
import { getInitials } from "@/lib/utils";

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [nimNip, setNimNip] = useState("");
  const [department, setDepartment] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const u = getUser();
    if (u) {
      setUser(u);
      setName(u.name || "");
      setNimNip(u.nimNip || "");
      setDepartment(u.department || "");
    }
    api
      .get("/auth/me")
      .then((res) => {
        const fresh: User = res.data.data.user;
        setUser(fresh);
        updateStoredUser(fresh);
        setName(fresh.name || "");
        setNimNip(fresh.nimNip || "");
        setDepartment(fresh.department || "");
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await api.patch("/auth/profile", { name, nimNip, department });
      const updated: User = res.data.data.user;
      setUser(updated);
      updateStoredUser(updated);
      setSuccess("Profil akademik berhasil diperbarui.");
    } catch (err: any) {
      setError(err.response?.data?.message || "Gagal memperbarui profil.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppShell
      title="Profil Akademik"
      breadcrumb={[
        { label: "EduCampus", href: user?.role === "TEACHER" ? "/teacher/dashboard" : "/student/dashboard" },
        { label: "Profil Akademik" },
      ]}
    >
      <div className="max-w-2xl space-y-6">
        <div className="card flex items-center gap-4">
          <div className="h-16 w-16 rounded-2xl bg-campus-700 text-white font-bold text-xl flex items-center justify-center flex-shrink-0">
            {getInitials(user?.name)}
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">{user?.name}</h2>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="badge-blue">
                {user?.role === "TEACHER" ? "Dosen Pengampu" : "Mahasiswa"}
              </span>
              {user?.department && <span className="badge-slate">{user.department}</span>}
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="card space-y-4">
          <h3 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
            Informasi Identitas Akademik
          </h3>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-3.5 py-2.5 rounded-lg text-sm">
              {error}
            </div>
          )}
          {success && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-3.5 py-2.5 rounded-lg text-sm flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              {success}
            </div>
          )}

          <div>
            <label className="label-field">Nama Lengkap</label>
            <input
              type="text"
              className="input-field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-field">
                {user?.role === "TEACHER" ? "NIP / NIDN" : "NIM"}
              </label>
              <input
                type="text"
                className="input-field"
                value={nimNip}
                onChange={(e) => setNimNip(e.target.value)}
                placeholder={user?.role === "TEACHER" ? "198504122010121001" : "230101001"}
              />
            </div>
            <div>
              <label className="label-field">Program Studi</label>
              <input
                type="text"
                className="input-field"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Teknik Informatika"
              />
            </div>
          </div>

          <div>
            <label className="label-field">Email (tidak dapat diubah)</label>
            <input
              type="email"
              className="input-field bg-slate-50 text-slate-500 cursor-not-allowed"
              value={user?.email || ""}
              disabled
            />
          </div>

          <div className="pt-2 flex justify-end">
            <button type="submit" disabled={isSaving} className="btn-primary px-6">
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Perubahan
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}

