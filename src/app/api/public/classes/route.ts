import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActivePeriod, periodLabel } from "@/lib/period";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const period = await getActivePeriod();
    if (!period) return NextResponse.json({ classes: [], periodLabel: null, error: "Pendaftaran ditutup" });
    const classes = await prisma.class.findMany({
      where: { periodId: period.id },
      orderBy: { name: "asc" },
      include: {
        students: {
          where: { registration: null },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        },
        _count: { select: { students: true, registrations: true } },
      },
    });
    return NextResponse.json({
      periodLabel: periodLabel(period),
      classes: classes.map((c) => ({
        id: c.id,
        name: c.name,
        students: c.students,
        totalStudents: c._count.students,
        registered: c._count.registrations,
      })),
    });
  } catch {
    return NextResponse.json({ classes: [], error: "Database belum terhubung" });
  }
}
