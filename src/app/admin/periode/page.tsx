"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Period = {
  id: string;
  academicYear: string;
  semester: "GANJIL" | "GENAP";
  active: boolean;
  label: string;
  classCount: number;
  hasSignature: boolean;
};

export default function PeriodePage() {
  const router = useRouter();
  const [periods, setPeriods] = useState<Period[]>([]);
  const [year, setYear] = useState("");
  const [semester, setSemester] = useState<"GANJIL" | "GENAP">("GANJIL");
  const [copy, setCopy] = useState(true);
  const [activateNow, setActivateNow] = useState(true);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/periods", { cache: "no-store" });
    if (res.status === 401) return router.push("/admin/login");
    const data = await res.json();
    setPeriods(data.periods ?? []);
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  const active = periods.find((p) => p.active);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setError("");
    const label = `${semester === "GANJIL" ? "Ganjil" : "Genap"} ${year}`;
    if (!confirm(`Buat periode ${label}${activateNow ? ` dan jadikan aktif${active ? ` (${active.label} akan dinonaktifkan)` : ""}` : " (tidak diaktifkan)"}?${copy && active ? ` Kelas & siswa disalin dari ${active.label}.` : ""}`)) return;
    const res = await fetch("/api/admin/periods", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ academicYear: year.trim(), semester, copyFromId: copy && active ? active.id : null, activate: activateNow }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setError(data.error ?? "Terjadi kesalahan");
    setMsg(`Periode ${label} dibuat${activateNow ? " dan diaktifkan" : ""}.`);
    setYear("");
    load();
  }

  async function activate(p: Period) {
    if (!confirm(`Aktifkan ${p.label}?${active ? ` ${active.label} akan dinonaktifkan.` : ""} Layar antrean & pendaftaran beralih ke periode ini.`)) return;
    setMsg("");
    setError("");
    const res = await fetch("/api/admin/periods", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id }),
    });
    if (!res.ok) return setError("Gagal mengaktifkan periode");
    setMsg(`${p.label} sekarang aktif.`);
    load();
  }

  async function deactivate(p: Period) {
    if (!confirm(`Nonaktifkan ${p.label}? Pendaftaran ditutup dan hanya rekap yang tersedia. Data tidak dihapus.`)) return;
    setMsg("");
    setError("");
    const res = await fetch("/api/admin/periods", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id, active: false }),
    });
    if (!res.ok) return setError("Gagal menonaktifkan periode");
    setMsg(`${p.label} dinonaktifkan.`);
    load();
  }

  async function remove(p: Period) {
    if (!confirm(`Hapus ${p.label}? Semua kelas & siswa di periode ini akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.`)) return;
    setMsg("");
    setError("");
    const res = await fetch(`/api/admin/periods?id=${encodeURIComponent(p.id)}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return setError(data.error ?? "Gagal menghapus periode");
    }
    setMsg(`${p.label} dihapus.`);
    load();
  }

  return (
    <div>
      <Link href="/admin" className="text-sm font-semibold text-[#0b2a4a] underline">← Admin</Link>
      <h1 className="text-2xl font-bold">Periode (Tahun Ajaran &amp; Semester)</h1>
      <p className="text-sm text-slate-600">
        {active ? `Periode aktif: ${active.label}` : "Belum ada periode aktif. Pendaftaran ditutup."}
      </p>

      {msg && <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{msg}</p>}
      {error && <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm font-medium text-rose-700">{error}</p>}

      <form onSubmit={create} className="mt-5 space-y-3 rounded-2xl bg-white p-4 shadow">
        <div className="flex flex-wrap gap-2">
          <input
            value={year}
            onChange={(e) => setYear(e.target.value)}
            placeholder="Tahun ajaran, contoh: 2027/2028"
            pattern="\d{4}/\d{4}"
            required
            className="flex-1 rounded-xl border border-slate-300 px-3 py-3"
          />
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value as "GANJIL" | "GENAP")}
            className="rounded-xl border border-slate-300 px-3 py-3"
          >
            <option value="GANJIL">Ganjil</option>
            <option value="GENAP">Genap</option>
          </select>
          <button className="rounded-xl bg-[#0b2a4a] px-4 py-3 font-bold text-white">+ Buat Periode</button>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={activateNow} onChange={(e) => setActivateNow(e.target.checked)} />
          Aktifkan sekarang (periode aktif lain otomatis dinonaktifkan)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={copy} onChange={(e) => setCopy(e.target.checked)} disabled={!active} />
          Salin kelas &amp; siswa dari periode aktif{active ? ` (${active.label})` : ""}. Antrean &amp; tanda tangan tidak disalin.
        </label>
      </form>

      <ul className="mt-5 space-y-2">
        {periods.map((p) => (
          <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow">
            <div className="flex-1">
              <p className="font-bold">{p.label}</p>
              <p className="text-sm text-slate-500">{p.classCount} kelas</p>
            </div>
            {p.active ? (
              <>
                <span className="rounded-xl bg-emerald-100 px-3 py-2 text-sm font-bold text-emerald-800">Aktif</span>
                <button onClick={() => deactivate(p)} className="rounded-xl bg-orange-100 px-3 py-2 text-sm font-semibold text-orange-800">
                  Nonaktifkan
                </button>
              </>
            ) : (
              <>
                <Link href={`/admin/rekap?periodId=${p.id}`} className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold">
                  Lihat Rekap
                </Link>
                <button onClick={() => activate(p)} className="rounded-xl bg-sky-700 px-3 py-2 text-sm font-semibold text-white">
                  Aktifkan
                </button>
                {p.hasSignature ? (
                  <button disabled title="Ada tanda tangan" className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-400">
                    Hapus
                  </button>
                ) : (
                  <button onClick={() => remove(p)} className="rounded-xl bg-rose-100 px-3 py-2 text-sm font-semibold text-rose-700">
                    Hapus
                  </button>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
