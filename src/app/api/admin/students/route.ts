import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActivePeriod } from "@/lib/period";
import { clearQueueMemo } from "@/lib/queue-memo";

const NO_PERIOD = { error: "Tidak ada periode aktif. Hanya rekap yang tersedia." };

export const dynamic = "force-dynamic";

// Tambah siswa: { classId, names: string } — 1 siswa per baris (bulk) atau 1 nama.
export async function POST(req: NextRequest) {
  const period = await getActivePeriod();
  if (!period) return NextResponse.json(NO_PERIOD, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const classId = String(body.classId ?? "");
  const raw = String(body.names ?? "");
  const lines = raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const names = [...new Set(lines)];
  if (!classId || names.length === 0) {
    return NextResponse.json({ error: "Isi minimal satu nama siswa" }, { status: 400 });
  }
  const cls = await prisma.class.findFirst({ where: { id: classId, periodId: period.id } });
  if (!cls) return NextResponse.json({ error: "Kelas tidak ditemukan" }, { status: 404 });

  const result = await prisma.student.createMany({
    data: names.map((name) => ({ name, classId })),
    skipDuplicates: true,
  });
  clearQueueMemo();
  return NextResponse.json({
    added: result.count,
    skipped: lines.length - result.count,
    total: lines.length,
  });
}

// Hapus siswa: { studentId }
export async function DELETE(req: NextRequest) {
  const period = await getActivePeriod();
  if (!period) return NextResponse.json(NO_PERIOD, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const studentId = String(body.studentId ?? "");
  if (!studentId) return NextResponse.json({ error: "studentId wajib" }, { status: 400 });
  await prisma.student.deleteMany({ where: { id: studentId, class: { periodId: period.id } } });
  clearQueueMemo();
  return NextResponse.json({ ok: true });
}
