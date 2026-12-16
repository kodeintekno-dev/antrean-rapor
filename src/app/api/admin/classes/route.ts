import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActivePeriod, periodLabel } from "@/lib/period";
import { clearQueueMemo } from "@/lib/queue-memo";

export const dynamic = "force-dynamic";

export async function GET() {
  const period = await getActivePeriod();
  if (!period) return NextResponse.json({ classes: [], period: null });
  const classes = await prisma.class.findMany({
    where: { periodId: period.id },
    orderBy: { name: "asc" },
    include: {
      students: {
        orderBy: { name: "asc" },
        include: { registration: { select: { queueNumber: true, status: true } } },
      },
      _count: { select: { registrations: true } },
    },
  });
  return NextResponse.json({
    period: { ...period, label: periodLabel(period) },
    classes: classes.map((c) => ({
      id: c.id,
      name: c.name,
      registered: c._count.registrations,
      students: c.students.map((s) => ({
        id: s.id,
        name: s.name,
        queueNumber: s.registration?.queueNumber ?? null,
        status: s.registration?.status ?? null,
      })),
    })),
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim();
  if (!name) return NextResponse.json({ error: "Nama kelas wajib diisi" }, { status: 400 });
  const period = await getActivePeriod();
  if (!period) return NextResponse.json({ error: "Belum ada periode aktif. Atur di menu Periode." }, { status: 400 });
  try {
    const cls = await prisma.class.create({ data: { name, periodId: period.id } });
    clearQueueMemo();
    return NextResponse.json({ id: cls.id, name: cls.name });
  } catch (e: unknown) {
    if ((e as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "Kelas dengan nama itu sudah ada" }, { status: 409 });
    }
    throw e;
  }
}
