"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { parseYoutube } from "@/lib/youtube";
import type { Status } from "@/lib/status";
import TickerBar from "@/components/TickerBar";
import { DEFAULT_TICKER_STYLE, type TickerStyle } from "@/lib/ticker";

type QueueItem = { id: string; queueNumber: number; studentName: string; status: Status };
type ClassQueue = {
  id: string;
  name: string;
  videos: string[];
  tickers: string[];
  tickerStyle?: TickerStyle;
  queue: QueueItem[];
};

const SCHOOL_NAME = process.env.NEXT_PUBLIC_SCHOOL_NAME ?? "Nama Sekolah";
const SCHOOL_TAGLINE = process.env.NEXT_PUBLIC_SCHOOL_TAGLINE ?? "";
const QUEUE_TITLE = process.env.NEXT_PUBLIC_QUEUE_TITLE ?? "SISTEM ANTREAN PENGAMBILAN RAPOR";
const DEFAULT_TICKER = "Harap mengantre dengan tertib di ruang tunggu.";

const num = (cls: string, n: number) => `${cls}-${String(n).padStart(3, "0")}`;

/* ---------- YouTube player (IFrame API) ---------- */
/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

function loadYtApi(): Promise<any> {
  return new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT);
    };
    if (!document.getElementById("yt-iframe-api")) {
      const s = document.createElement("script");
      s.id = "yt-iframe-api";
      s.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(s);
    }
  });
}

function VideoPanel({ urls }: { urls: string[] }) {
  const host = useRef<HTMLDivElement>(null);
  const key = urls.join("\n");

  useEffect(() => {
    const items = key
      .split("\n")
      .map((u) => parseYoutube(u))
      .filter((x): x is NonNullable<typeof x> => !!x);
    if (!host.current || items.length === 0) return;

    let player: any;
    let dead = false;
    let idx = 0;

    const play = () => {
      const it = items[idx % items.length];
      if (it.kind === "playlist") player.loadPlaylist({ list: it.id, listType: "playlist" });
      else player.loadVideoById(it.id);
    };
    const next = () => {
      idx = (idx + 1) % items.length;
      play();
    };

    const el = document.createElement("div");
    host.current.innerHTML = "";
    host.current.appendChild(el);

    loadYtApi().then((YT) => {
      if (dead) return;
      player = new YT.Player(el, {
        width: "100%",
        height: "100%",
        playerVars: { autoplay: 1, mute: 1, controls: 0, rel: 0, playsinline: 1, modestbranding: 1 },
        events: {
          onReady: (e: any) => {
            e.target.mute();
            play();
          },
          onStateChange: (e: any) => {
            if (e.data !== 0) return;
            const list = player.getPlaylist?.();
            if (list && list.length && player.getPlaylistIndex() < list.length - 1) return;
            next();
          },
          onError: () => next(),
        },
      });
    });

    return () => {
      dead = true;
      try {
        player?.destroy();
      } catch {}
    };
  }, [key]);

  return <div ref={host} className="h-full w-full [&_iframe]:h-full [&_iframe]:w-full" />;
}

/* ---------- Page ---------- */
export default function AntreanPage() {
  const [classes, setClasses] = useState<ClassQueue[]>([]);
  const [classId, setClassId] = useState("");
  const [error, setError] = useState("");
  const [now, setNow] = useState<Date | null>(null);
  const [full, setFull] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const pushed = useRef(false);
  const [periodText, setPeriodText] = useState("");

  useEffect(() => {
    const k = new URLSearchParams(window.location.search).get("kelas");
    if (k) setClassId(k);
  }, []);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/public/queue", { cache: "no-store" });
        const data = await res.json();
        if (!alive) return;
        setClasses(data.classes ?? []);
        setPeriodText(data.periodLabel ?? "Pendaftaran ditutup");
        setError(data.error ? (data.periodLabel === null ? "Pendaftaran ditutup." : "Data antrean belum tersedia.") : "");
      } catch {
        if (alive) setError("Gagal memuat antrean.");
      }
    };
    load();
    const t = setInterval(() => {
      if (!document.hidden) load();
    }, 5000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const exitFull = useCallback(() => {
    setFull(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);

  const enterFull = useCallback(async () => {
    setFull(true);
    if (!pushed.current) {
      history.pushState({ antreanFull: true }, "");
      pushed.current = true;
    }
    try {
      await root.current?.requestFullscreen?.();
    } catch {
      /* cadangan: mode CSS fixed */
    }
  }, []);

  useEffect(() => {
    // Tombol Back browser keluar dari layar penuh
    const onPop = () => {
      pushed.current = false;
      exitFull();
    };
    // Esc keluar dari layar penuh: bersihkan entri riwayat
    const onFs = () => {
      if (!document.fullscreenElement) {
        setFull(false);
        if (pushed.current) {
          pushed.current = false;
          history.back();
        }
      }
    };
    window.addEventListener("popstate", onPop);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, [exitFull]);

  const changeClass = (id: string) => {
    setClassId(id);
    const u = new URL(window.location.href);
    if (id) u.searchParams.set("kelas", id);
    else u.searchParams.delete("kelas");
    history.replaceState(history.state, "", u);
  };

  const cls = classes.find((c) => c.id === classId);
  const called = cls?.queue.find((q) => q.status === "CALLED");
  const waiting = cls?.queue.filter((q) => q.status === "WAITING") ?? [];
  const skipped = cls?.queue.filter((q) => q.status === "SKIPPED") ?? [];
  const tickers = cls && cls.tickers.length ? cls.tickers : [DEFAULT_TICKER];
  const all = !cls;
  const cols = Math.max(1, Math.ceil(Math.sqrt(classes.length)));

  const time = now
    ? new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone: "Asia/Jakarta" })
        .format(now)
        .replace(/\./g, ":")
    : "--:--:--";
  const date = now
    ? new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(now)
    : "";

  return (
    <div
      ref={root}
      className={full ? "fixed inset-0 z-[100] bg-[#0b2a4a]" : "overflow-hidden rounded-2xl shadow-lg"}
    >
      {!full && (
        <div className="flex flex-wrap items-center gap-3 bg-white px-4 py-3">
          <select
            value={classId}
            onChange={(e) => changeClass(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5"
          >
            <option value="">Semua kelas</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                Kelas {c.name}
              </option>
            ))}
          </select>
          <button onClick={enterFull} className="rounded-xl bg-[#0b2a4a] px-4 py-2.5 font-semibold text-white">
            Layar penuh
          </button>
          {error && <span className="text-sm text-amber-800">{error}</span>}
        </div>
      )}

      <div
        className={`flex flex-col bg-[#0e3a66] text-slate-900 ${full ? "h-screen" : "aspect-video max-h-[85vh] w-full"}`}
        style={{ containerType: "size" }}
      >
        {/* Header */}
        <header className="grid shrink-0 grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)] items-center gap-[2cqw] bg-gradient-to-r from-[#0a2f57] to-[#1b5a99] px-[2cqw] py-[1.2cqw] text-white">
          <div className="flex min-w-0 items-center gap-[1.2cqw]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.jpg" alt="Logo" className="h-[5cqw] w-[5cqw] shrink-0 rounded-lg bg-white object-contain p-[0.3cqw]" />
            <div className="min-w-0">
              <p className="text-[1.6cqw] font-bold leading-tight text-balance">{SCHOOL_NAME}</p>
              {SCHOOL_TAGLINE && <p className="mt-[0.2cqw] text-[0.85cqw] leading-snug text-sky-100/80">{SCHOOL_TAGLINE}</p>}
            </div>
          </div>
          <div className="text-center">
            <p className="text-[2.1cqw] font-extrabold leading-[1.1] tracking-wide text-balance">{QUEUE_TITLE}</p>
            <p className="mt-[0.4cqw] text-[1cqw] text-sky-100">
              {[cls ? `Kelas ${cls.name}` : "Semua kelas", periodText].filter(Boolean).join(" • ")}
            </p>
          </div>
          <div className="text-right">
            <p className="whitespace-nowrap text-[2.4cqw] font-extrabold leading-tight tabular-nums">
              {time} <span className="text-[1.1cqw] font-bold text-amber-400">WIB</span>
            </p>
            <p className="text-[1cqw] text-sky-100">{date}</p>
          </div>
        </header>
        <div className="h-[0.35cqw] shrink-0 bg-amber-400" />

        {/* Body */}
        {all ? (
          <div
            className="grid min-h-0 flex-1 gap-[1.5cqw] p-[1.5cqw]"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoRows: "1fr" }}
          >
            {classes.map((c) => {
              const cur = c.queue.find((q) => q.status === "CALLED");
              const sisa = c.queue.filter((q) => q.status === "WAITING").length;
              return (
                <section key={c.id} className="flex min-h-0 flex-col overflow-hidden rounded-xl bg-amber-400 shadow-lg">
                  <div className="px-[1.5cqw] py-[0.6cqw] text-[1.5cqw] font-extrabold">Kelas {c.name} • Panggilan Sekarang</div>
                  <div className="flex min-h-0 flex-1 flex-col items-center justify-center bg-[#0b2a4a] px-[1cqw] py-[1cqw] text-center text-white">
                    {cur ? (
                      <>
                        <p className="text-[3.6cqw] font-extrabold leading-none text-amber-400">{num(c.name, cur.queueNumber)}</p>
                        <p className="mt-[0.5cqw] max-w-full truncate text-[1.5cqw] font-bold">{cur.studentName}</p>
                      </>
                    ) : (
                      <p className="text-[1.4cqw] font-semibold text-sky-100">Belum ada panggilan</p>
                    )}
                  </div>
                  <div className="bg-slate-50 py-[0.6cqw] text-center text-[1.2cqw]">
                    Sisa Antrean: <b>{sisa} Orang</b>
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
        <div className="grid min-h-0 flex-1 grid-cols-[1.7fr_1fr] gap-[1.5cqw] p-[1.5cqw] portrait:grid-cols-1 portrait:grid-rows-[1fr_1fr]">
          <section className="flex min-h-0 flex-col overflow-hidden rounded-xl bg-[#0b2a4a] shadow-lg ring-1 ring-sky-300/30">
            <div className="shrink-0 px-[1.5cqw] py-[0.8cqw] text-[1.3cqw] font-bold text-white">
              Video Informasi &amp; Dokumentasi Sekolah
            </div>
            <div className="m-[0.8cqw] mt-0 min-h-0 flex-1 overflow-hidden rounded-lg bg-black">
              {cls && cls.videos.length > 0 ? (
                <VideoPanel urls={cls.videos} />
              ) : (
                <div className="flex h-full items-center justify-center bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/logo.jpg" alt="" className="h-1/2 object-contain" />
                </div>
              )}
            </div>
          </section>

          <div className="flex min-h-0 flex-col gap-[1cqw]">
            {/* Panggilan */}
            <section className="shrink-0 overflow-hidden rounded-xl bg-amber-400 shadow-lg">
              <div className="px-[1.5cqw] py-[0.5cqw] text-[1.2cqw] font-extrabold">Panggilan Sekarang</div>
              <div className="bg-[#0b2a4a] px-[1.5cqw] py-[0.8cqw] text-center text-white">
                {!cls ? (
                  <p className="text-[1.4cqw] font-semibold">Pilih kelas</p>
                ) : called ? (
                  <>
                    <p className="text-[1.1cqw] font-bold">NOMOR ANTREAN</p>
                    <p className="text-[3.2cqw] font-extrabold leading-none text-amber-400">{num(cls.name, called.queueNumber)}</p>
                    <p className="mt-[0.4cqw] truncate text-[1.3cqw] font-bold">{called.studentName}</p>
                    <p className="text-[1cqw] text-sky-100">Wali Kelas {cls.name}</p>
                  </>
                ) : (
                  <p className="py-[1cqw] text-[1.4cqw] font-semibold text-sky-100">Belum ada panggilan</p>
                )}
              </div>
              <div className="px-[1.5cqw] py-[0.4cqw] text-center text-[1cqw] font-extrabold">
                {called ? "SEDANG DIPANGGIL • SILAKAN MASUK" : "MENUNGGU PANGGILAN"}
              </div>
            </section>

            {/* Daftar */}
            <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-white shadow-lg">
              <div className="shrink-0 bg-[#0b2a4a] px-[1.5cqw] py-[0.5cqw] text-[1cqw] font-bold text-white">
                DAFTAR ANTREAN BERIKUTNYA
              </div>
              <ul className="min-h-0 flex-1 space-y-[0.3cqw] overflow-hidden p-[0.6cqw]">
                {cls &&
                  waiting.slice(0, 5).map((q, i) => (
                    <li key={q.id} className="flex items-center gap-[1cqw] rounded-lg border border-slate-200 px-[1cqw] py-[0.4cqw]">
                      <span className="text-[1cqw] font-extrabold">NO. {num(cls.name, q.queueNumber)}</span>
                      <span className="min-w-0 flex-1 truncate text-[1cqw] font-semibold">{q.studentName}</span>
                      <span
                        className={`shrink-0 rounded-md px-[0.8cqw] py-[0.2cqw] text-[0.8cqw] font-bold ${
                          i === 0 ? "bg-[#0e5aa7] text-white" : "bg-amber-400 text-slate-900"
                        }`}
                      >
                        STATUS: {i === 0 ? "BERSIAP" : "MENUNGGU"}
                      </span>
                    </li>
                  ))}
                {cls && waiting.length > 5 && (
                  <li className="text-center text-[0.9cqw] font-semibold text-slate-500">
                    ... dan {waiting.length - 5} antrean lainnya
                  </li>
                )}
                {cls && waiting.length === 0 && (
                  <li className="py-[1cqw] text-center text-[1.1cqw] text-slate-500">Tidak ada yang menunggu</li>
                )}
                {skipped.length > 0 && cls && (
                  <li className="truncate text-[0.9cqw] text-rose-700">
                    Dilewati: {skipped.map((q) => `${num(cls.name, q.queueNumber)} ${q.studentName}`).join(", ")}
                  </li>
                )}
              </ul>
              <div className="shrink-0 border-t border-slate-200 bg-slate-50 py-[0.4cqw] text-center text-[0.9cqw]">
                Sisa Antrean: <b>{waiting.length} Orang</b>
              </div>
            </section>
          </div>
        </div>
        )}

        {/* Ticker */}
        {!all && (
        <footer className="flex shrink-0 items-stretch overflow-hidden bg-[#0a2f57] text-white">
          <div className="flex shrink-0 items-center bg-white px-[1.5cqw] py-[0.4cqw]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-kodein.png" alt="KODEIN" className="h-[3.6cqw] object-contain" />
          </div>
          <TickerBar items={tickers} style={cls?.tickerStyle ?? DEFAULT_TICKER_STYLE} />
        </footer>
        )}
      </div>
    </div>
  );
}
