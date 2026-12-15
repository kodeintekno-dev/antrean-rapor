"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import SignaturePad from "@/components/SignaturePad";
import { statusLabel, statusClass, type Status } from "@/lib/status";

type Student = { id: string; name: string };
type ClassInfo = {
  id: string;
  name: string;
  students: Student[];
  totalStudents: number;
  registered: number;
};
type Ticket = {
  id: string;
  queueNumber: number;
  studentName: string;
  className: string;
  status: Status;
  ahead?: number;
};

export default function HomePage() {
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [loadError, setLoadError] = useState("");
  const [classId, setClassId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [signature, setSignature] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadClasses = useCallback(async () => {
    try {
      const res = await fetch("/api/public/classes", { cache: "no-store" });
      const data = await res.json();
      setClasses(data.classes ?? []);
      setLoadError(
        data.error === "Pendaftaran ditutup" ? "Pendaftaran ditutup." : data.error ? "Data kelas belum tersedia. Hubungi petugas/admin." : "",
      );
    } catch {
      setLoadError("Gagal memuat data kelas. Periksa koneksi lalu muat ulang.");
    }
  }, []);

  useEffect(() => {
    loadClasses();
    const saved = localStorage.getItem("antrean-rapor-ticket");
    if (saved) {
      try {
        setTicket(JSON.parse(saved));
      } catch {
        localStorage.removeItem("antrean-rapor-ticket");
      }
    }
  }, [loadClasses]);

  // Status tiket update realtime via polling.
  useEffect(() => {
    if (!ticket?.id) return;
    const tick = async () => {
      try {
        const res = await fetch(`/api/public/registration/${ticket.id}`, { cache: "no-store" });
        if (res.status === 404) {
          // Registrasi dibatalkan admin.
          localStorage.removeItem("antrean-rapor-ticket");
          setTicket(null);
          loadClasses();
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        setTicket((t) => (t ? { ...t, status: data.status, ahead: data.ahead } : t));
      } catch {
        /* abaikan, coba lagi di polling berikutnya */
      }
    };
    tick();
    pollRef.current = setInterval(() => {
      if (!document.hidden) tick();
    }, 6000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [ticket?.id, loadClasses]);

  const selectedClass = classes.find((c) => c.id === classId);
  const [search, setSearch] = useState("");
  const [countdown, setCountdown] = useState<number | null>(null);
  const filteredStudents = (selectedClass?.students ?? []).filter((s) =>
    s.name.toLowerCase().includes(search.trim().toLowerCase())
  );
  const selectedStudent = selectedClass?.students.find((s) => s.id === studentId);

  function resetForNext() {
    localStorage.removeItem("antrean-rapor-ticket");
    setTicket(null);
    setClassId("");
    setStudentId("");
    setSearch("");
    setSignature(null);
    setError("");
    setCountdown(null);
    loadClasses();
  }

  // Mode kiosk: di layar tablet/PC (>=768px) tiket baru otomatis kembali ke form setelah 15 detik.
  const counting = countdown !== null;
  useEffect(() => {
    if (!counting) return;
    const t = setInterval(() => setCountdown((c) => (c === null ? c : c - 1)), 1000);
    return () => clearInterval(t);
  }, [counting]);

  useEffect(() => {
    if (countdown === 0) resetForNext();
  }); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!classId) return setError("Pilih kelas dulu.");
    if (!studentId) return setError("Pilih nama siswa dulu.");
    if (!signature) return setError("Tanda tangan wajib diisi di kotak tanda tangan.");
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId, studentId, signature }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Gagal registrasi, coba lagi.");
        loadClasses();
        return;
      }
      const t: Ticket = {
        id: data.id,
        queueNumber: data.queueNumber,
        studentName: data.studentName,
        className: data.className,
        status: data.status,
      };
      setTicket(t);
      localStorage.setItem("antrean-rapor-ticket", JSON.stringify(t));
      if (window.matchMedia("(min-width: 768px)").matches) setCountdown(20);
    } catch {
      setError("Gagal terhubung ke server. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  if (ticket) {
    return (
      <div className="mx-auto max-w-md md:max-w-2xl">
        <div className="rounded-3xl bg-white p-6 text-center shadow md:p-10">
          <p className="text-base font-medium text-slate-500 md:text-xl">Nomor antrean Anda</p>
          <p className="my-2 text-8xl font-extrabold text-[#0b2a4a] md:text-[10rem] md:leading-none">{ticket.queueNumber}</p>
          <p className="text-xl font-semibold md:text-3xl">{ticket.studentName}</p>
          <p className="text-slate-600">Kelas {ticket.className}</p>
          <span className={`mt-3 inline-block rounded-full px-3 py-1 text-sm font-semibold ${statusClass[ticket.status]}`}>
            {statusLabel[ticket.status]}
          </span>
          {ticket.status === "WAITING" && typeof ticket.ahead === "number" && (
            <p className="mt-3 text-sm text-slate-600">
              {ticket.ahead === 0
                ? "Anda berikutnya. Mohon bersiap."
                : `Masih ada ${ticket.ahead} antrean di depan Anda.`}
            </p>
          )}
          {ticket.status === "CALLED" && (
            <p className="mt-3 font-semibold text-emerald-700">
              Silakan masuk / temui wali kelas sekarang.
            </p>
          )}
          {ticket.status === "SKIPPED" && (
            <p className="mt-3 text-sm text-rose-700">
              Nomor Anda dilewati. Hubungi wali kelas/petugas untuk dipanggil ulang.
            </p>
          )}
          {ticket.status === "DONE" && (
            <p className="mt-3 text-sm text-slate-600">Terima kasih, pengambilan rapor selesai.</p>
          )}
          <p className="mt-4 text-xs text-slate-400">
            Halaman ini update otomatis. Simpan / screenshot nomor antrean Anda.
          </p>
        </div>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <Link href="/antrean" className="flex min-h-14 flex-1 items-center justify-center rounded-2xl bg-[#0b2a4a] px-4 py-3 text-center text-lg font-semibold text-white">
            Lihat antrean semua kelas
          </Link>
          <button
            onClick={resetForNext}
            className="min-h-14 flex-1 rounded-2xl bg-emerald-600 px-4 py-3 text-lg font-bold text-white shadow hover:bg-emerald-700"
          >
            Registrasi lain{countdown !== null ? ` (${countdown})` : ""}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md md:max-w-5xl">
      <h1 className="text-2xl font-bold md:text-4xl">Registrasi Pengambilan Rapor</h1>
      <p className="mt-1 text-sm text-slate-600 md:text-lg">
        Bapak/Ibu wali siswa, silakan pilih kelas dan nama anak, lalu tanda tangan.
        Nomor antrean mengikuti urutan kedatangan.
      </p>

      <form
        onSubmit={submit}
        className="mt-5 grid gap-6 rounded-3xl bg-white p-5 shadow md:p-8 lg:grid-cols-2"
      >
        <div className="space-y-5">
          {loadError && <p className="rounded-lg bg-amber-50 p-3 text-base text-amber-800">{loadError}</p>}

          <div>
            <label className="mb-2 block text-base font-semibold md:text-lg">1. Pilih kelas</label>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {classes.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => {
                    setClassId(c.id);
                    setStudentId("");
                    setSearch("");
                  }}
                  aria-pressed={c.id === classId}
                  className={`min-h-16 rounded-2xl border-2 px-3 py-2 text-center font-bold transition-colors ${
                    c.id === classId
                      ? "border-[#0b2a4a] bg-[#0b2a4a] text-white"
                      : "border-slate-300 bg-white text-slate-800 hover:border-[#0b2a4a]"
                  }`}
                >
                  <span className="block text-lg md:text-xl">{c.name}</span>
                  <span className="block text-xs font-normal opacity-80">
                    {c.registered}/{c.totalStudents} hadir
                  </span>
                </button>
              ))}
            </div>
            {classes.length === 0 && !loadError && (
              <p className="mt-2 text-sm text-slate-500">Belum ada kelas. Admin perlu membuat kelas dulu.</p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-base font-semibold md:text-lg">2. Pilih nama siswa</label>
            {!classId ? (
              <p className="rounded-xl bg-slate-100 p-4 text-base text-slate-500">Pilih kelas terlebih dahulu.</p>
            ) : selectedStudent ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-emerald-600 bg-emerald-50 p-4">
                <span className="text-lg font-bold">{selectedStudent.name}</span>
                <button
                  type="button"
                  onClick={() => setStudentId("")}
                  className="min-h-12 rounded-xl bg-white px-4 font-semibold shadow"
                >
                  Ganti
                </button>
              </div>
            ) : (
              <>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama siswa…"
                  className="mb-2 min-h-14 w-full rounded-xl border border-slate-300 px-4 text-lg"
                />
                <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-2">
                  {filteredStudents.map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => setStudentId(s.id)}
                      className="block min-h-14 w-full rounded-xl bg-slate-50 px-4 text-left text-lg hover:bg-sky-100"
                    >
                      {s.name}
                    </button>
                  ))}
                  {filteredStudents.length === 0 && (
                    <p className="p-3 text-sm text-slate-500">
                      {selectedClass && selectedClass.students.length === 0
                        ? "Semua siswa kelas ini sudah registrasi, atau daftar siswa belum diisi admin."
                        : "Nama tidak ditemukan."}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

        </div>

        <div className="flex flex-col gap-5">
          <div>
            <label className="mb-2 block text-base font-semibold md:text-lg">3. Tanda tangan</label>
            <SignaturePad onChange={setSignature} />
          </div>

          {error && <p className="rounded-xl bg-rose-50 p-4 text-base font-medium text-rose-700">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-16 w-full rounded-2xl bg-emerald-600 px-4 py-4 text-lg font-bold text-white hover:bg-emerald-700 disabled:opacity-50 lg:mt-auto"
          >
            {submitting ? "Mengirim…" : "Submit — Ambil Nomor Antrean"}
          </button>
        </div>
      </form>

      <Link href="/antrean" className="mt-4 block text-center text-sm font-semibold text-[#0b2a4a] underline">
        Lihat antrean semua kelas (realtime)
      </Link>
    </div>
  );
}
