import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActivePeriod } from "@/lib/period";
import { clearQueueMemo } from "@/lib/queue-memo";

export const dynamic = "force-dynamic";

// Batalkan satu registrasi (siswa kembali bisa registrasi).
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const period = await getActivePeriod();
  if (!period) {
    return NextResponse.json({ error: "Tidak ada periode aktif. Hanya rekap yang tersedia." }, { status: 403 });
  }
  const result = await prisma.registration.deleteMany({ where: { id, class: { periodId: period.id } } });
  if (result.count === 0) {
    return NextResponse.json({ error: "Registrasi tidak ditemukan" }, { status: 404 });
  }
  clearQueueMemo();
  return NextResponse.json({ ok: true });
}
