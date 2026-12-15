import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeTickerStyle } from "@/lib/ticker";
import { getActivePeriod, periodLabel } from "@/lib/period";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const period = await getActivePeriod();
    if (!period) {
      return NextResponse.json({ updatedAt: new Date().toISOString(), classes: [], periodLabel: null, error: "Pendaftaran ditutup" });
    }
    const classes = await prisma.class.findMany({
      where: { periodId: period.id },
      orderBy: { name: "asc" },
      include: {
        registrations: {
          orderBy: { queueNumber: "asc" },
          include: { student: { select: { name: true } } },
        },
        _count: { select: { students: true } },
      },
    });
    const settings = await prisma.displaySetting.findMany({ orderBy: { order: "asc" } });
    const pick = (classId: string, type: "VIDEO" | "TICKER") => {
      const of = (id: string | null) =>
        settings.filter((s) => s.classId === id && s.type === type && (type === "VIDEO" || s.active)).map((s) => s.value);
      const own = of(classId);
      return own.length > 0 ? own : of(null);
    };
    const styleOf = (classId: string) => {
      const find = (id: string | null) => settings.find((s) => s.classId === id && s.type === "TICKER_CONFIG");
      const row = find(classId) ?? find(null);
      try {
        return normalizeTickerStyle(row ? JSON.parse(row.value) : null);
      } catch {
        return normalizeTickerStyle(null);
      }
    };
    return NextResponse.json({
      updatedAt: new Date().toISOString(),
      periodLabel: periodLabel(period),
      classes: classes.map((c) => ({
        id: c.id,
        name: c.name,
        tickerStyle: styleOf(c.id),
        videos: pick(c.id, "VIDEO"),
        tickers: pick(c.id, "TICKER"),
        totalStudents: c._count.students,
        queue: c.registrations.map((r) => ({
          id: r.id,
          queueNumber: r.queueNumber,
          studentName: r.student.name,
          status: r.status,
          registeredAt: r.registeredAt.toISOString(),
        })),
      })),
    });
  } catch {
    return NextResponse.json({ updatedAt: new Date().toISOString(), classes: [], error: "Database belum terhubung" });
  }
}
