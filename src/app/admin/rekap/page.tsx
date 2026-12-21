"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { statusLabel, statusClass, formatTime, formatDateTime, type Status } from "@/lib/status";
import { buildRekapPdf } from "@/lib/rekap-pdf";

type Row = {
  studentId: string;
  studentName: string;
  queueNumber: number | null;
  registrationId: string | null;
  status: Status | null;
  registeredAt: string | null;
  calledAt: string | null;
  completedAt: string | null;
};
type ClassReport = { id: string; name: string; rows: Row[] };

function Rekap() {
  const params = useSearchParams();
  const [classId, setClassId] = useState(params.get("classId") ?? "");
  const [periodId, setPeriodId] = useState(params.get("periodId") ?? "");
  const [periods, setPeriods] = useState<{ id: string; label: string; active: boolean }[]>([]);
  const [periodName, setPeriodName] = useState("");
  const [allClasses, setAllClasses] = useState<{ id: string; name: string }[]>([]);
  const [report, setReport] = useState<ClassReport[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const q = new URLSearchParams();
    if (classId) q.set("classId", classId);
    if (periodId) q.set("periodId", periodId);
    const res = await fetch(`/api/admin/report?${q}`, { cache: "no-store" });
    const data = await res.json();
    setReport(data.classes ?? []);
    setPeriods(data.periods ?? []);
    setPeriodName(data.periodLabel ?? "");
    if (!periodId && data.periodId) setPeriodId(data.periodId);
    setLoading(false);
  }, [classId, periodId]);

  useEffect(() => {
    fetch(`/api/admin/report${periodId ? `?periodId=${periodId}` : ""}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setAllClasses((d.classes ?? []).map((c: ClassReport) => ({ id: c.id, name: c.name }))))
      .catch(() => {});
  }, [periodId]);

  useEffect(() => {
    load();
  }, [load]);

  function downloadCsv() {
    const esc = (v: string | number | null) => `"${String(v ?? "").replaceAll('"', '""')}"`;
    const lines = [
      [esc(periodName)].join(","),
      ["Kelas", "No Antrean", "Nama Siswa", "Jam Registrasi", "Jam Dipanggil", "Jam Selesai", "Status"].join(","),
    ];
    for (const c of report) {
      for (const r of c.rows) {
        lines.push(
          [
            esc(c.name),
            esc(r.queueNumber),
            esc(r.studentName),
            esc(r.registeredAt ? formatDateTime(r.registeredAt) : ""),
            esc(r.calledAt ? formatDateTime(r.calledAt) : ""),
            esc(r.completedAt ? formatDateTime(r.completedAt) : ""),
            esc(r.status ? statusLabel[r.status] : "Belum Hadir"),
          ].join(","),
        );
      }
    }
    const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${baseName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const [busy, setBusy] = useState(false);
  // "Semester Ganjil TA 2026/2027" -> "semester-ganjil_2026_2027"
  const [namePart, yearPart = ""] = periodName.toLowerCase().split(/\s+ta\s+/);
  const fileTag =
    [
      namePart.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""),
      yearPart.replace(/[^0-9]+/g, "_").replace(/^_+|_+$/g, ""),
    ]
      .filter(Boolean)
      .join("_") || "rekap";
  const baseName = `rekap-rapor-${fileTag}`;

  async function downloadPdf() {
    setBusy(true);
    try {
      const blob = await buildRekapPdf(report, periodName);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${baseName}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } finally {
      setBusy(false);
    }
  }

  async function printPdf() {
    setBusy(true);
    try {
      const blob = await buildRekapPdf(report, periodName);
      const url = URL.createObjectURL(blob);
      const frame = document.createElement("iframe");
      frame.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
      frame.src = url;
      frame.onload = () => {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
        setTimeout(() => {
          frame.remove();
          URL.revokeObjectURL(url);
        }, 60000);
      };
      document.body.appendChild(frame);
    } finally {
      setBusy(false);
    }
  }

  const totalHadir = report.reduce((n, c) => n + c.rows.filter((r) => r.status).length, 0);
  const totalSiswa = report.reduce((n, c) => n + c.rows.length, 0);

  return (
    <div>
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin" className="text-sm font-semibold text-[#0b2a4a] underline">← Admin</Link>
          <h1 className="text-xl font-bold sm:text-2xl">Rekap Kehadiran Wali Siswa</h1>
          <p className="text-sm text-slate-600">{totalHadir} dari {totalSiswa} siswa walinya hadir/registrasi</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap [&>*]:text-sm sm:[&>*]:text-base">
          <select
            value={periodId}
            onChange={(e) => {
              setPeriodId(e.target.value);
              setClassId("");
            }}
            className="col-span-2 min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 sm:col-span-1"
          >
            {periods.map((p) => (
              <option key={p.id} value={p.id}>{p.label}{p.active ? " (aktif)" : ""}</option>
            ))}
          </select>
          <select
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            className="col-span-2 min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 sm:col-span-1"
          >
            <option value="">Semua kelas</option>
            {allClasses.map((c) => (
              <option key={c.id} value={c.id}>Kelas {c.name}</option>
            ))}
          </select>
          <button onClick={downloadCsv} className="rounded-xl bg-emerald-600 px-4 py-2.5 font-bold text-white">
            Unduh CSV
          </button>
          <button
            onClick={downloadPdf}
            disabled={busy || loading || report.length === 0}
            className="rounded-xl bg-rose-600 px-4 py-2.5 font-bold text-white disabled:opacity-50"
          >
            {busy ? "Memproses…" : "Unduh PDF"}
          </button>
          <button
            onClick={printPdf}
            disabled={busy || loading || report.length === 0}
            className="rounded-xl bg-[#0b2a4a] px-4 py-2.5 font-bold text-white disabled:opacity-50"
          >
            Cetak
          </button>
          <button onClick={load} className="rounded-xl bg-white px-4 py-2.5 font-semibold shadow">
            Muat Ulang
          </button>
        </div>
      </div>

      <div className="print-area mt-5 rounded-2xl bg-white p-3 shadow sm:p-5">
        <h2 className="hidden text-xl font-bold print:block">Rekap Pengambilan Rapor {periodName}</h2>
        {loading && <p className="text-slate-500">Memuat…</p>}
        {!loading && report.length === 0 && <p className="text-slate-500">Belum ada data.</p>}
        {report.map((c) => (
          <section key={c.id} className="mt-5 first:mt-0">
            <h3 className="font-bold">
              Kelas {c.name}{" "}
              <span className="text-sm font-normal text-slate-500">
                ({c.rows.filter((r) => r.status).length}/{c.rows.length} hadir)
              </span>
            </h3>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-slate-500">
                    <th className="py-2 pr-2">No.</th>
                    <th className="py-2 pr-2">Nama Siswa</th>
                    <th className="py-2 pr-2">Jam Registrasi</th>
                    <th className="py-2 pr-2">Jam Dipanggil</th>
                    <th className="py-2 pr-2">Jam Selesai</th>
                    <th className="py-2 pr-2">Status</th>
                    <th className="py-2">Tanda Tangan</th>
                  </tr>
                </thead>
                <tbody>
                  {c.rows.map((r) => (
                    <tr key={r.studentId} className="border-b border-slate-50 align-middle">
                      <td className="py-2 pr-2 font-bold">{r.queueNumber ?? "-"}</td>
                      <td className="py-2 pr-2">{r.studentName}</td>
                      <td className="py-2 pr-2">{formatTime(r.registeredAt)}</td>
                      <td className="py-2 pr-2">{formatTime(r.calledAt)}</td>
                      <td className="py-2 pr-2">{formatTime(r.completedAt)}</td>
                      <td className="py-2 pr-2">
                        {r.status ? (
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusClass[r.status]}`}>
                            {statusLabel[r.status]}
                          </span>
                        ) : (
                          <span className="text-slate-400">Belum Hadir</span>
                        )}
                      </td>
                      <td className="py-2">
                        {r.registrationId ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={`/api/admin/signature/${r.registrationId}`} loading="lazy" alt={`Tanda tangan wali ${r.studentName}`} className="h-12 w-28 object-contain" />
                        ) : (
                          "-"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export default function RekapPage() {
  return (
    <Suspense>
      <Rekap />
    </Suspense>
  );
}
