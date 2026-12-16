import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Endpoint ringan untuk keep-alive database Neon (free plan suspend setelah 5 menit idle).
// Arahkan pinger eksternal (UptimeRobot / cron-job.org) ke /api/public/ping tiap 3-4 menit.
export async function GET() {
  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, latencyMs: Date.now() - startedAt });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
