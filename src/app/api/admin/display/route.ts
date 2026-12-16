import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseYoutube } from "@/lib/youtube";
import { normalizeTickerStyle } from "@/lib/ticker";
import { clearQueueMemo } from "@/lib/queue-memo";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const classId = req.nextUrl.searchParams.get("classId") || null;
  const rows = await prisma.displaySetting.findMany({
    where: { classId },
    orderBy: { order: "asc" },
  });
  const cfg = rows.find((r) => r.type === "TICKER_CONFIG");
  let tickerStyle = normalizeTickerStyle(null);
  try {
    if (cfg) tickerStyle = normalizeTickerStyle(JSON.parse(cfg.value));
  } catch {}
  return NextResponse.json({
    tickerStyle,
    videos: rows.filter((r) => r.type === "VIDEO").map((r) => r.value),
    tickers: rows.filter((r) => r.type === "TICKER").map((r) => ({ value: r.value, active: r.active })),
  });
}

// Mengganti seluruh pengaturan untuk satu cakupan (kelas atau semua kelas).
export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const classId: string | null = body.classId ? String(body.classId) : null;
  const videos: string[] = Array.isArray(body.videos) ? body.videos.map((v: unknown) => String(v).trim()).filter(Boolean) : [];
  const tickers: { value: string; active: boolean }[] = Array.isArray(body.tickers)
    ? body.tickers
        .map((t: { value?: unknown; active?: unknown }) => ({ value: String(t?.value ?? "").trim(), active: t?.active !== false }))
        .filter((t: { value: string }) => t.value)
    : [];

  const tickerStyle = normalizeTickerStyle(body.tickerStyle);

  if (videos.length > 50 || tickers.length > 50) {
    return NextResponse.json({ error: "Maksimal 50 item" }, { status: 400 });
  }
  for (const v of videos) {
    if (!parseYoutube(v)) return NextResponse.json({ error: `URL YouTube tidak valid: ${v}` }, { status: 400 });
  }
  if (tickers.some((t) => t.value.length > 500)) {
    return NextResponse.json({ error: "Teks ticker maksimal 500 karakter" }, { status: 400 });
  }
  if (classId) {
    const exists = await prisma.class.findUnique({ where: { id: classId }, select: { id: true } });
    if (!exists) return NextResponse.json({ error: "Kelas tidak ditemukan" }, { status: 404 });
  }

  await prisma.$transaction([
    prisma.displaySetting.deleteMany({ where: { classId } }),
    prisma.displaySetting.createMany({
      data: [
        ...videos.map((value, order) => ({ classId, type: "VIDEO" as const, value, order, active: true })),
        ...tickers.map((t, order) => ({ classId, type: "TICKER" as const, value: t.value, order, active: t.active })),
        { classId, type: "TICKER_CONFIG" as const, value: JSON.stringify(tickerStyle), order: 0, active: true },
      ],
    }),
  ]);
  clearQueueMemo();
  return NextResponse.json({ ok: true });
}
