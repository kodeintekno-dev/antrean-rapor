import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActivePeriod, periodLabel } from "@/lib/period";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const classId = req.nextUrl.searchParams.get("classId") || undefined;
  const allPeriods = await prisma.period.findMany({ orderBy: [{ academicYear: "desc" }, { semester: "desc" }] });
  const requested = req.nextUrl.searchParams.get("periodId");
  // Default: periode aktif, atau periode terbaru bila tidak ada yang aktif.
  const current =
    allPeriods.find((p) => p.id === requested) ?? allPeriods.find((p) => p.active) ?? allPeriods[0];
  const periods = allPeriods.map((p) => ({ id: p.id, label: periodLabel(p), active: p.active }));
  if (!current) return NextResponse.json({ classes: [], periods, periodId: null, periodLabel: null });
  const periodId = current.id;
  const classes = await prisma.class.findMany({
    where: { periodId, ...(classId ? { id: classId } : {}) },
    orderBy: { name: "asc" },
    include: {
      students: {
        orderBy: { name: "asc" },
        include: {
          registration: {
            select: {
              id: true,
              queueNumber: true,
              status: true,
              registeredAt: true,
              calledAt: true,
              completedAt: true,
            },
          },
        },
      },
    },
  });
  return NextResponse.json({
    periods,
    periodId,
    periodLabel: periodLabel(current),
    classes: classes.map((c) => ({
      id: c.id,
      name: c.name,
      rows: c.students
        .map((s) => ({
          studentId: s.id,
          studentName: s.name,
          queueNumber: s.registration?.queueNumber ?? null,
          registrationId: s.registration?.id ?? null,
          status: s.registration?.status ?? null,
          registeredAt: s.registration?.registeredAt.toISOString() ?? null,
          calledAt: s.registration?.calledAt?.toISOString() ?? null,
          completedAt: s.registration?.completedAt?.toISOString() ?? null,
        }))
        .sort((a, b) => (a.queueNumber ?? 9999) - (b.queueNumber ?? 9999)),
    })),
  });
}
