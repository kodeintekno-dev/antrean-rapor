"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { statusLabel, statusClass, type Status } from "@/lib/status";

type StudentRow = {
  id: string;
  name: string;
  queueNumber: number | null;
  status: Status | null;
};
type ClassRow = { id: string; name: string; registered: number; students: StudentRow[] };

export default function AdminPage() {
  const router = useRouter();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [newClass, setNewClass] = useState("");
  const [bulk, setBulk] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [openClass, setOpenClass] = useState<string | null>(null);
  const [noPeriod, setNoPeriod] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/classes", { cache: "no-store" });
    if (res.status === 401) return router.push("/admin/login");
    const data = await res.json();
    setClasses(data.classes ?? []);
    setNoPeriod(!data.period);
  }, [router]);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  async function call(url: string, method: string, body?: unknown) {
    setError("");
    setMsg("");
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Terjadi kesalahan");
      return null;
    }
    await load();
    return data;
  }

  async function addClass(e: React.FormEvent) {
    e.preventDefault();
    if (!newClass.trim()) return;
    const data = await call("/api/admin/classes", "POST", { name: newClass.trim() });
    if (data) {
      setMsg(`Kelas ${data.name} dibuat.`);
      setNewClass("");
      setOpenClass(data.id);
    }
  }

  async function addStudents(classId: string) {
    const names = bulk[classId] ?? "";
    if (!names.trim()) return;
    const data = await call("/api/admin/students", "POST", { classId, names });
    if (data) {
      setMsg(`${data.added} siswa ditambahkan, ${data.skipped} dilewati (duplikat).`);
      setBulk((b) => ({ ...b, [classId]: "" }));
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">Admin — Kelas &amp; Siswa</h1>
          <p className="text-sm text-slate-600">Buat kelas, isi siswa (bisa bulk 1 nama per baris), pantau registrasi.</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto [&>*]:text-center [&>*]:text-sm sm:[&>*]:text-base">
          <Link href="/admin/periode" className="rounded-xl bg-amber-400 px-4 py-2.5 font-semibold text-slate-900">
            Periode
          </Link>
          <Link href="/admin/tampilan" className="rounded-xl bg-sky-700 px-4 py-2.5 font-semibold text-white">
            Tampilan Antrean
          </Link>
          <Link href="/admin/rekap" className="rounded-xl bg-emerald-600 px-4 py-2.5 font-semibold text-white">
            Rekap Laporan
          </Link>
          <button
            onClick={async () => {
              await fetch("/api/admin/logout", { method: "POST" });
              // Hard navigation agar cache router (data admin) dibuang.
              window.location.replace("/admin/login");
            }}
            className="rounded-xl bg-white px-4 py-2.5 font-semibold shadow"
          >
            Logout
          </button>
        </div>
      </div>

      {noPeriod && (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm font-medium text-amber-900">
          Tidak ada periode aktif, hanya rekap yang tersedia.{" "}
          <Link href="/admin/periode" className="underline">Atur periode</Link>
        </p>
      )}
      {msg && <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{msg}</p>}
      {error && <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm font-medium text-rose-700">{error}</p>}

      <form onSubmit={addClass} className="mt-5 flex flex-col gap-2 rounded-2xl bg-white p-3 shadow sm:flex-row sm:p-4">
        <input
          value={newClass}
          onChange={(e) => setNewClass(e.target.value)}
          placeholder="Nama kelas baru, contoh: 7A / X RPL 1 / Paket C 12"
          className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-3 text-base"
        />
        <button className="rounded-xl bg-[#0b2a4a] px-4 py-3 font-bold text-white">+ Buat Kelas</button>
      </form>

      <div className="mt-5 space-y-4">
        {classes.length === 0 && (
          <p className="rounded-2xl bg-white p-6 text-center text-slate-500 shadow">
            Belum ada kelas. Buat kelas pertama di atas.
          </p>
        )}
        {classes.map((c) => {
          const open = openClass === c.id;
          return (
            <section key={c.id} className="rounded-2xl bg-white shadow">
              <div className="grid grid-cols-2 items-center gap-2 p-3 sm:flex sm:flex-wrap sm:p-4 [&>a]:text-center [&>button:not(:first-child)]:text-center">
                <button onClick={() => setOpenClass(open ? null : c.id)} className="col-span-2 min-w-0 py-1 text-left sm:flex-1">
                  <span className="text-lg font-bold">Kelas {c.name}</span>
                  <span className="block text-sm text-slate-500">
                    {c.students.length} siswa • {c.registered} sudah registrasi
                  </span>
                </button>
                <Link
                  href={`/admin/kelas/${c.id}/wali-kelas`}
                  className="rounded-xl bg-amber-400 px-3 py-2.5 text-sm font-bold text-slate-900"
                >
                  Panel Wali Kelas
                </Link>
                <Link href={`/admin/rekap?classId=${c.id}`} className="rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-semibold">
                  Rekap
                </Link>
                <button
                  onClick={async () => {
                    const name = prompt("Nama kelas baru:", c.name);
                    if (name?.trim()) await call(`/api/admin/classes/${c.id}`, "PATCH", { name: name.trim() });
                  }}
                  className="rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-semibold"
                >
                  Edit
                </button>
                <button
                  onClick={async () => {
                    if (confirm(`Reset antrean kelas ${c.name}? Semua registrasi & tanda tangan kelas ini dihapus, daftar siswa tetap. Untuk dipakai ulang semester berikutnya.`)) {
                      const data = await call("/api/admin/reset", "POST", { classId: c.id });
                      if (data) setMsg(`Antrean kelas ${c.name} direset (${data.deleted} registrasi dihapus).`);
                    }
                  }}
                  className="rounded-xl bg-orange-100 px-3 py-2.5 text-sm font-semibold text-orange-800"
                >
                  Reset Antrean
                </button>
                <button
                  onClick={async () => {
                    if (confirm(`Hapus kelas ${c.name} beserta semua siswa dan registrasinya? Tidak bisa dibatalkan.`)) {
                      await call(`/api/admin/classes/${c.id}`, "DELETE");
                    }
                  }}
                  className="rounded-xl bg-rose-100 px-3 py-2.5 text-sm font-semibold text-rose-800"
                >
                  Hapus Kelas
                </button>
              </div>

              {open && (
                <div className="border-t border-slate-100 p-3 sm:p-4">
                  <label className="block text-sm font-semibold">
                    Tambah siswa — ketik / tempel daftar, 1 siswa per baris
                  </label>
                  <textarea
                    value={bulk[c.id] ?? ""}
                    onChange={(e) => setBulk((b) => ({ ...b, [c.id]: e.target.value }))}
                    rows={6}
                    placeholder={"Ahmad Fauzi\nSiti Nurhaliza\nBudi Santoso"}
                    className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 font-mono text-base sm:text-sm"
                  />
                  <button
                    onClick={() => addStudents(c.id)}
                    className="mt-2 w-full rounded-xl bg-emerald-600 px-4 py-2.5 font-bold text-white sm:w-auto"
                  >
                    Tambahkan Siswa
                  </button>
                  <span className="mt-1 block text-xs text-slate-500 sm:ml-2 sm:inline">Baris kosong &amp; nama duplikat otomatis dilewati.</span>

                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b text-slate-500">
                          <th className="py-2 pr-2">No.</th>
                          <th className="py-2 pr-2">Nama Siswa</th>
                          <th className="py-2 pr-2">Status</th>
                          <th className="py-2" />
                        </tr>
                      </thead>
                      <tbody>
                        {c.students.map((s) => (
                          <tr key={s.id} className="border-b border-slate-50">
                            <td className="py-2 pr-2 font-bold">{s.queueNumber ?? "-"}</td>
                            <td className="min-w-[8rem] py-2 pr-2">{s.name}</td>
                            <td className="py-2 pr-2">
                              {s.status ? (
                                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusClass[s.status]}`}>
                                  {statusLabel[s.status]}
                                </span>
                              ) : (
                                <span className="text-slate-400">Belum hadir</span>
                              )}
                            </td>
                            <td className="py-2 text-right">
                              <button
                                onClick={async () => {
                                  if (confirm(`Hapus siswa ${s.name}?`)) {
                                    await call("/api/admin/students", "DELETE", { studentId: s.id });
                                  }
                                }}
                                className="px-2 py-2 text-sm font-semibold text-rose-600"
                              >
                                Hapus
                              </button>
                            </td>
                          </tr>
                        ))}
                        {c.students.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-3 text-slate-500">Belum ada siswa di kelas ini.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
