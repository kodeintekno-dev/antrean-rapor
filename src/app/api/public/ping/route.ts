import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Endpoint ringan untuk keep-alive database Neon (free plan suspend setelah 5 menit idle).
// Arahkan pinger eksternal (UptimeRobot / cron-job.org) ke /api/public/ping tiap 3-4 menit.
//
// PERINGATAN: jangan biarkan pinger menyala 24/7. Neon free hanya memberi 100 CU-hours/bulan
// dan compute minimum 0.25 CU, jadi compute boleh menyala maksimal ~400 jam/bulan (~13 jam/hari).
// Menyala terus = 720 jam = 180 CU-hours, hampir 2x kuota. Kalau kuota habis, compute
// di-suspend permanen sampai periode tagihan berikutnya dan aplikasi error sampai bulan depan.
// Aktifkan hanya beberapa jam selama hari acara, lalu matikan.
export async function GET() {
  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, latencyMs: Date.now() - startedAt });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
