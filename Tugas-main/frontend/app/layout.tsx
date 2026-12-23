import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EduCampus — Portal E-Learning Universitas",
  description:
    "Sistem pembelajaran daring, manajemen mata kuliah, materi, tugas, dan penilaian akademik untuk dosen dan mahasiswa",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="font-sans">{children}</body>
    </html>
  );
}
