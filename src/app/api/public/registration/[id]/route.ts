import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const reg = await prisma.registration.findUnique({
      where: { id },
      include: { student: { select: { name: true } }, class: { select: { name: true } } },
    });
    if (!reg) return NextResponse.json({ error: "Registrasi tidak ditemukan" }, { status: 404 });
    const ahead = await prisma.registration.count({
      where: {
        classId: reg.classId,
        queueNumber: { lt: reg.queueNumber },
        status: { in: ["WAITING", "CALLED"] },
      },
    });
    return NextResponse.json({
      id: reg.id,
      queueNumber: reg.queueNumber,
      studentName: reg.student.name,
      className: reg.class.name,
      status: reg.status,
      ahead,
      registeredAt: reg.registeredAt.toISOString(),
    });
  } catch {
    return NextResponse.json({ error: "Database belum terhubung" }, { status: 503 });
  }
}
