import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActivePeriod } from "@/lib/period";
import { clearQueueMemo } from "@/lib/queue-memo";

export const dynamic = "force-dynamic";

// Reset antrean satu kelas: hapus semua registrasi, daftar siswa tetap.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const classId = String(body.classId ?? "");
  if (!classId) return NextResponse.json({ error: "classId wajib" }, { status: 400 });
  const period = await getActivePeriod();
  if (!period) return NextResponse.json({ error: "Belum ada periode aktif" }, { status: 400 });
  const result = await prisma.registration.deleteMany({ where: { classId, class: { periodId: period.id } } });
  clearQueueMemo();
  return NextResponse.json({ ok: true, deleted: result.count });
}
