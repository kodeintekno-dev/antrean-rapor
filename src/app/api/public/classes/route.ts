import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { periodLabel } from "@/lib/period";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // Satu query bersarang (periode → kelas → siswa) menggantikan dua round-trip terpisah,
    // dan relationLoadStrategy "join" membuat semuanya jadi satu SQL.
    const period = await prisma.period.findFirst({
      where: { active: true },
      relationLoadStrategy: "join",
      select: {
        academicYear: true,
        semester: true,
        classes: {
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            students: {
              where: { registration: null },
              orderBy: { name: "asc" },
              select: { id: true, name: true },
            },
            _count: { select: { students: true, registrations: true } },
          },
        },
      },
    });
    if (!period) return NextResponse.json({ classes: [], periodLabel: null, error: "Pendaftaran ditutup" });
    return NextResponse.json({
      periodLabel: periodLabel(period),
      classes: period.classes.map((c) => ({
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
