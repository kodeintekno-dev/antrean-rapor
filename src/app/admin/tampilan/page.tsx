"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import TickerBar from "@/components/TickerBar";
import { DEFAULT_TICKER_STYLE, TICKER_LIMITS, normalizeTickerStyle, type TickerStyle } from "@/lib/ticker";

type Ticker = { value: string; active: boolean };
type ClassOpt = { id: string; name: string };

function move<T>(arr: T[], i: number, d: number) {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const c = [...arr];
  [c[i], c[j]] = [c[j], c[i]];
  return c;
}

export default function TampilanPage() {
  const router = useRouter();
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [scope, setScope] = useState("");
  const [videos, setVideos] = useState<string[]>([]);
  const [tickers, setTickers] = useState<Ticker[]>([]);
  const [style, setStyle] = useState<TickerStyle>(DEFAULT_TICKER_STYLE);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/classes", { cache: "no-store" }).then(async (r) => {
      if (r.status === 401) return router.push("/admin/login");
      const d = await r.json();
      setClasses((d.classes ?? []).map((c: ClassOpt) => ({ id: c.id, name: c.name })));
    });
  }, [router]);

  const load = useCallback(async () => {
    const r = await fetch(`/api/admin/display?classId=${encodeURIComponent(scope)}`, { cache: "no-store" });
    if (r.status === 401) return router.push("/admin/login");
    const d = await r.json();
    setVideos(d.videos ?? []);
    setTickers(d.tickers ?? []);
    setStyle(normalizeTickerStyle(d.tickerStyle));
  }, [scope, router]);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    setMsg("");
    setError("");
    const r = await fetch("/api/admin/display", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ classId: scope || null, videos, tickers, tickerStyle: style }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return setError(d.error ?? "Gagal menyimpan");
    setMsg("Tersimpan");
    load();
  }

  const btn = "rounded-lg bg-slate-100 px-2 py-1 text-sm disabled:opacity-40";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">Admin — Tampilan Antrean</h1>
          <p className="text-sm text-slate-600">
            Jika sebuah kelas punya item sendiri, item &quot;Semua kelas&quot; tidak dipakai untuk kelas itu.
          </p>
        </div>
        <Link href="/admin" className="rounded-xl bg-slate-200 px-4 py-2.5 font-semibold">Kembali</Link>
      </div>

      <select value={scope} onChange={(e) => setScope(e.target.value)} className="w-full rounded-xl sm:w-auto border border-slate-300 bg-white px-3 py-2.5">
        <option value="">Semua kelas</option>
        {classes.map((c) => (
          <option key={c.id} value={c.id}>Kelas {c.name}</option>
        ))}
      </select>

      <section className="rounded-2xl bg-white p-5 shadow">
        <h2 className="font-bold">Video YouTube (URL video atau playlist, diputar berurutan)</h2>
        <ul className="mt-3 space-y-2">
          {videos.map((v, i) => (
            <li key={i} className="flex gap-2">
              <input
                value={v}
                onChange={(e) => setVideos(videos.map((x, k) => (k === i ? e.target.value : x)))}
                placeholder="https://www.youtube.com/watch?v=..."
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2"
              />
              <button className={btn} disabled={i === 0} onClick={() => setVideos(move(videos, i, -1))}>↑</button>
              <button className={btn} disabled={i === videos.length - 1} onClick={() => setVideos(move(videos, i, 1))}>↓</button>
              <button className={btn} onClick={() => setVideos(videos.filter((_, k) => k !== i))}>Hapus</button>
            </li>
          ))}
        </ul>
        <button className="mt-3 rounded-lg bg-sky-100 px-3 py-2 text-sm font-semibold" onClick={() => setVideos([...videos, ""])}>+ Tambah video</button>
      </section>

      <section className="rounded-2xl bg-white p-5 shadow">
        <h2 className="font-bold">Teks ticker (berjalan di bawah layar)</h2>
        <ul className="mt-3 space-y-2">
          {tickers.map((t, i) => (
            <li key={i} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={t.active}
                onChange={(e) => setTickers(tickers.map((x, k) => (k === i ? { ...x, active: e.target.checked } : x)))}
                aria-label="Aktif"
              />
              <input
                value={t.value}
                maxLength={500}
                onChange={(e) => setTickers(tickers.map((x, k) => (k === i ? { ...x, value: e.target.value } : x)))}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2"
              />
              <button className={btn} disabled={i === 0} onClick={() => setTickers(move(tickers, i, -1))}>↑</button>
              <button className={btn} disabled={i === tickers.length - 1} onClick={() => setTickers(move(tickers, i, 1))}>↓</button>
              <button className={btn} onClick={() => setTickers(tickers.filter((_, k) => k !== i))}>Hapus</button>
            </li>
          ))}
        </ul>
        <button className="mt-3 rounded-lg bg-sky-100 px-3 py-2 text-sm font-semibold" onClick={() => setTickers([...tickers, { value: "", active: true }])}>+ Tambah teks</button>

        <div className="mt-5 border-t border-slate-200 pt-4">
          <h3 className="font-semibold">Tampilan ticker</h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="flex justify-between">
                Ukuran font <b className="tabular-nums">{style.fontSize.toFixed(1)}</b>
              </span>
              <input
                type="range"
                className="mt-1 w-full"
                {...TICKER_LIMITS.fontSize}
                value={style.fontSize}
                onChange={(e) => setStyle({ ...style, fontSize: Number(e.target.value) })}
              />
            </label>
            <label className="block text-sm">
              <span className="flex justify-between">
                Kecepatan <b className="tabular-nums">{style.speed.toFixed(1)}</b>
              </span>
              <input
                type="range"
                className="mt-1 w-full"
                {...TICKER_LIMITS.speed}
                value={style.speed}
                onChange={(e) => setStyle({ ...style, speed: Number(e.target.value) })}
              />
            </label>
          </div>
          <p className="mt-4 text-sm text-slate-600">Pratinjau (proporsi sama dengan layar antrean)</p>
          <div className="mt-1 overflow-hidden rounded-xl bg-[#0a2f57] text-white" style={{ containerType: "inline-size" }}>
            <div className="flex">
              <TickerBar
                items={tickers.filter((t) => t.active && t.value.trim()).map((t) => t.value.trim()).length ? tickers.filter((t) => t.active && t.value.trim()).map((t) => t.value.trim()) : ["Harap mengantre dengan tertib di ruang tunggu."]}
                style={style}
              />
            </div>
          </div>
        </div>
      </section>

      {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {msg && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</p>}
      <button onClick={save} className="rounded-xl bg-emerald-600 px-5 py-2.5 font-semibold text-white">Simpan</button>
    </div>
  );
}
