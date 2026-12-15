export type Status = "WAITING" | "CALLED" | "DONE" | "SKIPPED";

export const statusLabel: Record<Status, string> = {
  WAITING: "Menunggu",
  CALLED: "Dipanggil",
  DONE: "Selesai",
  SKIPPED: "Dilewati",
};

export const statusClass: Record<Status, string> = {
  WAITING: "bg-amber-100 text-amber-800",
  CALLED: "bg-emerald-100 text-emerald-800",
  DONE: "bg-slate-200 text-slate-700",
  SKIPPED: "bg-rose-100 text-rose-800",
};

export function formatTime(iso: string | null | undefined) {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}

export function formatDateTime(iso: string | null | undefined) {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}
