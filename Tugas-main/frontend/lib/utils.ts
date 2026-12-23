import { format, formatDistanceToNow, isPast } from "date-fns";
import { id } from "date-fns/locale";
import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatDate(date: string | Date) {
  return format(new Date(date), "dd MMMM yyyy, HH:mm", { locale: id });
}

export function formatDateShort(date: string | Date) {
  return format(new Date(date), "dd MMM yyyy", { locale: id });
}

export function timeAgo(date: string | Date) {
  return formatDistanceToNow(new Date(date), { addSuffix: true, locale: id });
}

export function isDeadlinePassed(deadline: string | Date) {
  return isPast(new Date(deadline));
}

export function getDeadlineStatus(deadline: string | Date) {
  const d = new Date(deadline);
  const now = new Date();
  const diff = d.getTime() - now.getTime();
  const hours = diff / (1000 * 60 * 60);

  if (diff < 0) return { label: "Berakhir", color: "red" as const };
  if (hours < 24) return { label: "< 24 jam", color: "red" as const };
  if (hours < 72) return { label: `${Math.ceil(hours / 24)} hari lagi`, color: "yellow" as const };
  return { label: `${Math.ceil(hours / 24)} hari lagi`, color: "green" as const };
}

export function getInitials(name?: string | null) {
  if (!name) return "?";
  const cleaned = name
    .replace(/^(Dr\.|Prof\.|Ir\.|H\.|Hj\.)\s*/gi, "")
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export const COURSE_COLOR_STYLES: Record<
  string,
  { label: string; header: string; accent: string; swatch: string }
> = {
  navy: {
    label: "Biru Kampus",
    header: "from-campus-700 to-campus-500",
    accent: "bg-campus-50 text-campus-700 border-campus-200",
    swatch: "bg-campus-600",
  },
  emerald: {
    label: "Hijau Zamrud",
    header: "from-emerald-800 to-emerald-600",
    accent: "bg-emerald-50 text-emerald-700 border-emerald-200",
    swatch: "bg-emerald-600",
  },
  indigo: {
    label: "Biru Nila",
    header: "from-indigo-800 to-indigo-600",
    accent: "bg-indigo-50 text-indigo-700 border-indigo-200",
    swatch: "bg-indigo-600",
  },
  amber: {
    label: "Kuning Emas",
    header: "from-amber-700 to-amber-500",
    accent: "bg-amber-50 text-amber-800 border-amber-200",
    swatch: "bg-amber-600",
  },
  rose: {
    label: "Merah Marun",
    header: "from-rose-800 to-rose-600",
    accent: "bg-rose-50 text-rose-700 border-rose-200",
    swatch: "bg-rose-600",
  },
  teal: {
    label: "Toska",
    header: "from-teal-800 to-teal-600",
    accent: "bg-teal-50 text-teal-700 border-teal-200",
    swatch: "bg-teal-600",
  },
};

export function getCourseTheme(color?: string) {
  return COURSE_COLOR_STYLES[color || "navy"] || COURSE_COLOR_STYLES.navy;
}

export function getLetterGradeColor(letter?: string | null) {
  if (!letter) return "badge-slate";
  if (letter.startsWith("A")) return "badge-green";
  if (letter.startsWith("B")) return "badge-blue";
  if (letter.startsWith("C")) return "badge-yellow";
  return "badge-red";
}

export const CURRENT_SEMESTER = "Ganjil 2026/2027";
