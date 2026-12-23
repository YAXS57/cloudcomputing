"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  GraduationCap,
  LayoutDashboard,
  BookOpen,
  ClipboardList,
  UserCircle,
  LogOut,
  Menu,
  X,
  CalendarDays,
  ChevronRight,
} from "lucide-react";
import { getUser, logout, type User } from "@/lib/auth";
import { getInitials, CURRENT_SEMESTER, cn } from "@/lib/utils";

interface AppShellProps {
  children: React.ReactNode;
  title?: string;
  breadcrumb?: { label: string; href?: string }[];
  requiredRole?: "TEACHER" | "STUDENT";
}

export default function AppShell({
  children,
  title,
  breadcrumb,
  requiredRole,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const current = getUser();
    if (!current) {
      router.replace("/login");
      return;
    }
    if (requiredRole && current.role !== requiredRole) {
      router.replace(current.role === "TEACHER" ? "/teacher/dashboard" : "/student/dashboard");
      return;
    }
    setUser(current);
    setMounted(true);
  }, [router, requiredRole]);

  if (!mounted || !user) {
    return (
      <div className="min-h-screen bg-[#f4f6f9] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-slate-300 border-t-campus-600" />
          <p className="text-sm text-slate-500">Memuat portal akademik...</p>
        </div>
      </div>
    );
  }

  const dashboardHref = user.role === "TEACHER" ? "/teacher/dashboard" : "/student/dashboard";

  const navItems = [
    {
      label: "Beranda",
      href: dashboardHref,
      icon: LayoutDashboard,
      active: pathname === dashboardHref,
    },
    {
      label: "Mata Kuliah",
      href: "/courses",
      icon: BookOpen,
      active: pathname === "/courses" || pathname.startsWith("/courses/"),
    },
    {
      label: "Tugas & Evaluasi",
      href: "/assignments",
      icon: ClipboardList,
      active: pathname === "/assignments",
    },
    {
      label: "Profil Akademik",
      href: "/profile",
      icon: UserCircle,
      active: pathname === "/profile",
    },
  ];

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-campus-800 text-white">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-white/10">
        <Link href={dashboardHref} className="flex items-center gap-2.5">
          <div className="bg-gold-500 p-2 rounded-lg shadow-sm">
            <GraduationCap className="h-5 w-5 text-white" />
          </div>
          <div className="leading-tight">
            <div className="font-bold text-base tracking-tight">EduCampus</div>
            <div className="text-[11px] text-campus-200">E-Learning Universitas</div>
          </div>
        </Link>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-campus-200 hover:text-white hover:bg-white/10"
          aria-label="Tutup menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Semester Info */}
      <div className="px-4 pt-4 pb-2">
        <div className="bg-white/10 border border-white/10 rounded-lg px-3 py-2 flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-gold-100 flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-wider text-campus-200">Periode Aktif</p>
            <p className="text-xs font-medium text-white truncate">{CURRENT_SEMESTER}</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-campus-200/80">
          Menu Akademik
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                item.active
                  ? "bg-white text-campus-800 shadow-sm"
                  : "text-campus-100 hover:bg-white/10 hover:text-white"
              )}
            >
              <Icon className={cn("h-4 w-4 flex-shrink-0", item.active ? "text-campus-700" : "text-campus-200")} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* User Card & Logout */}
      <div className="p-3 border-t border-white/10">
        <Link
          href="/profile"
          onClick={() => setSidebarOpen(false)}
          className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-white/10 transition-colors mb-1"
        >
          <div className="h-9 w-9 rounded-full bg-gold-500 text-white font-semibold text-xs flex items-center justify-center flex-shrink-0">
            {getInitials(user.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-white truncate">{user.name}</p>
            <p className="text-[11px] text-campus-200 truncate">
              {user.role === "TEACHER" ? "Dosen" : "Mahasiswa"}
              {user.nimNip ? ` · ${user.nimNip}` : ""}
            </p>
          </div>
        </Link>
        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm text-campus-100 hover:bg-red-500/20 hover:text-red-100 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Keluar dari Portal
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f6f9] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 fixed inset-y-0 left-0 z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full shadow-xl z-10">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              {breadcrumb && breadcrumb.length > 0 ? (
                <nav className="flex items-center gap-1 text-xs text-slate-500 mb-0.5 flex-wrap">
                  {breadcrumb.map((b, i) => (
                    <span key={i} className="flex items-center gap-1">
                      {i > 0 && <ChevronRight className="h-3 w-3 text-slate-400" />}
                      {b.href ? (
                        <Link href={b.href} className="hover:text-campus-600 transition-colors">
                          {b.label}
                        </Link>
                      ) : (
                        <span className="text-slate-700 font-medium truncate">{b.label}</span>
                      )}
                    </span>
                  ))}
                </nav>
              ) : null}
              {title && (
                <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                  {title}
                </h1>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-campus-50 text-campus-700 border border-campus-200">
              {user.role === "TEACHER" ? "Mode Dosen" : "Mode Mahasiswa"}
            </span>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white/60 px-4 sm:px-6 lg:px-8 py-4 mt-auto">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>EduCampus — Portal E-Learning Universitas</span>
            <span>{CURRENT_SEMESTER}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}

