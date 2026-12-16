import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeTickerStyle } from "@/lib/ticker";
import { getActivePeriod, periodLabel } from "@/lib/period";
import { readQueueMemo, writeQueueMemo, clearQueueMemo } from "@/lib/queue-memo";

export const dynamic = "force-dynamic";

type SettingRow = { classId: string | null; type: string; value: string; active: boolean };

function pick(settings: SettingRow[], classId: string, type: "VIDEO" | "TICKER") {
  const of = (id: string | null) =>
    settings.filter((s) => s.classId === id && s.type === type && (type === "VIDEO" || s.active)).map((s) => s.value);
  const own = of(classId);
  return own.length > 0 ? own : of(null);
}

function styleOf(settings: SettingRow[], classId: string) {
  const find = (id: string | null) => settings.find((s) => s.classId === id && s.type === "TICKER_CONFIG");
  const row = find(classId) ?? find(null);
  try {
    return normalizeTickerStyle(row ? JSON.parse(row.value) : null);
  } catch {
    return normalizeTickerStyle(null);
  }
}

async function buildPayload() {
  // Periode & pengaturan tampilan tidak saling bergantung: kirim dalam satu round-trip
  // bersamaan supaya latensi ke database tidak berlipat (penting untuk Neon free).
  const [period, settings] = await Promise.all([
    getActivePeriod(),
    prisma.displaySetting.findMany({ orderBy: { order: "asc" } }),
  ]);
  if (!period) {
    return {
      updatedAt: new Date().toISOString(),
      classes: [],
      periodLabel: null,
      error: "Pendaftaran ditutup",
    };
  }
  // relationLoadStrategy "join" menggabungkan relasi kelas + registrasi + siswa jadi
  // satu query SQL, bukan beberapa query berurutan seperti strategi default.
  const classes = await prisma.class.findMany({
    where: { periodId: period.id },
    orderBy: { name: "asc" },
    relationLoadStrategy: "join",
    include: {
      registrations: {
        orderBy: { queueNumber: "asc" },
        include: { student: { select: { name: true } } },
      },
      _count: { select: { students: true } },
    },
  });

  return {
    updatedAt: new Date().toISOString(),
    periodLabel: periodLabel(period),
    classes: classes.map((c) => ({
      id: c.id,
      name: c.name,
      tickerStyle: styleOf(settings, c.id),
      videos: pick(settings, c.id, "VIDEO"),
      tickers: pick(settings, c.id, "TICKER"),
      totalStudents: c._count.students,
      queue: c.registrations.map((r) => ({
        id: r.id,
        queueNumber: r.queueNumber,
        studentName: r.student.name,
        status: r.status,
        registeredAt: r.registeredAt.toISOString(),
      })),
    })),
  };
}

export async function GET() {
  const memo = readQueueMemo();
  if (memo) {
    return NextResponse.json(memo);
  }
  try {
    const data = await buildPayload();
    writeQueueMemo(data);
    return NextResponse.json(data);
  } catch {
    clearQueueMemo();
    return NextResponse.json({ updatedAt: new Date().toISOString(), classes: [], error: "Database belum terhubung" });
  }
}
