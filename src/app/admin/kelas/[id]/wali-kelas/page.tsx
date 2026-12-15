"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { statusLabel, statusClass, formatTime, type Status } from "@/lib/status";

type QueueItem = {
  id: string;
  queueNumber: number;
  studentName: string;
  status: Status;
  registeredAt: string;
};

export default function WaliKelasPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: classId } = use(params);
  const [className, setClassName] = useState("");
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/public/queue", { cache: "no-store" });
      const data = await res.json();
      const cls = (data.classes ?? []).find((c: { id: string }) => c.id === classId);
      if (cls) {
        setClassName(cls.name);
        setQueue(cls.queue);
      }
    } catch {
      setError("Gagal memuat antrean.");
    }
  }, [classId]);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (!document.hidden) load();
    }, 4000);
    return () => clearInterval(t);
  }, [load]);

  async function cancelReg(q: QueueItem) {
    if (!confirm(`Batalkan registrasi No. ${q.queueNumber} (${q.studentName})? Siswa bisa registrasi ulang.`)) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/registration/${q.id}`, { method: "DELETE" });
      if (!res.ok) setError((await res.json().catch(() => ({}))).error ?? "Gagal membatalkan");
      await load();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  async function act(action: string, registrationId?: string) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/queue-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, classId, registrationId }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Gagal");
      await load();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  const called = queue.find((q) => q.status === "CALLED");
  const waiting = queue.filter((q) => q.status === "WAITING");
  const skipped = queue.filter((q) => q.status === "SKIPPED");
  const done = queue.filter((q) => q.status === "DONE");

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/admin" className="text-sm font-semibold text-[#0b2a4a] underline">← Kembali ke Admin</Link>
      <h1 className="mt-2 text-2xl font-bold">Panel Wali Kelas {className}</h1>
      <p className="text-sm text-slate-600">
        {queue.length} hadir • {waiting.length} menunggu • {done.length} selesai • {skipped.length} dilewati
      </p>

      {error && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm font-medium text-rose-700">{error}</p>}

      <div className="mt-4 rounded-2xl bg-[#0b2a4a] p-5 text-center text-white shadow">
        <p className="text-xs uppercase tracking-wide text-sky-200">Sedang dipanggil</p>
        {called ? (
          <>
            <p className="text-7xl font-extrabold leading-none">{called.queueNumber}</p>
            <p className="mt-1 text-lg font-semibold">{called.studentName}</p>
          </>
        ) : (
          <p className="py-4 text-lg font-semibold text-sky-100">Belum ada yang dipanggil</p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            disabled={busy || !called}
            onClick={() => called && act("done", called.id)}
            className="min-h-14 rounded-xl bg-emerald-500 px-3 text-base font-bold text-white active:scale-[0.98] disabled:opacity-40"
          >
            ✓ Selesai
          </button>
          <button
            disabled={busy || !called}
            onClick={() => called && act("skip", called.id)}
            className="min-h-14 rounded-xl bg-rose-500 px-3 text-base font-bold text-white active:scale-[0.98] disabled:opacity-40"
          >
            Lewati
          </button>
          <button
            disabled={busy || !!called || waiting.length === 0}
            onClick={() => act("next")}
            className="col-span-2 min-h-14 rounded-xl bg-amber-400 px-3 text-base font-bold text-slate-900 active:scale-[0.98] disabled:opacity-40"
          >
            Panggil Berikutnya
          </button>
        </div>
        {called && waiting[0] && (
          <p className="mt-3 text-sm text-sky-100">
            Setelah ini: No. {waiting[0].queueNumber} — {waiting[0].studentName}. Selesaikan/skip dulu, lalu Next.
          </p>
        )}
      </div>

      <section className="mt-5 rounded-2xl bg-white p-4 shadow sm:p-5">
        <h2 className="font-bold">Urutan antrean</h2>
        <ol className="mt-2 divide-y divide-slate-100">
          {queue.map((q) => (
            <li key={q.id} className="py-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 font-bold">
                  {q.queueNumber}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-medium leading-snug">{q.studentName}</span>
                  <span className="block text-xs text-slate-500">datang {formatTime(q.registeredAt)} WIB</span>
                </span>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass[q.status]}`}>
                  {statusLabel[q.status]}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap justify-end gap-2">
                {q.status === "SKIPPED" && (
                  <button
                    disabled={busy || !!called}
                    onClick={() => act("recall", q.id)}
                    className="min-h-11 flex-1 rounded-lg bg-[#0b2a4a] px-4 text-sm font-bold text-white disabled:opacity-40"
                  >
                    Panggil Ulang
                  </button>
                )}
                {q.status === "WAITING" && !called && q.id === waiting[0]?.id && (
                  <button
                    disabled={busy}
                    onClick={() => act("next")}
                    className="min-h-11 flex-1 rounded-lg bg-amber-400 px-4 text-sm font-bold text-slate-900"
                  >
                    Panggil
                  </button>
                )}
                <button
                  disabled={busy}
                  onClick={() => cancelReg(q)}
                  className="min-h-11 rounded-lg border border-rose-300 px-4 text-sm font-bold text-rose-700 disabled:opacity-40"
                  aria-label={`Batalkan registrasi ${q.studentName}`}
                >
                  Batalkan
                </button>
              </div>
            </li>
          ))}
          {queue.length === 0 && <li className="py-3 text-slate-500">Belum ada wali yang registrasi.</li>}
        </ol>
      </section>
    </div>
  );
}
