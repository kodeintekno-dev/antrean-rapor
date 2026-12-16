import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActivePeriod } from "@/lib/period";
import { clearQueueMemo } from "@/lib/queue-memo";

const NO_PERIOD = { error: "Tidak ada periode aktif. Hanya rekap yang tersedia." };

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const period = await getActivePeriod();
  if (!period) return NextResponse.json(NO_PERIOD, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim();
  if (!name) return NextResponse.json({ error: "Nama kelas wajib diisi" }, { status: 400 });
  try {
    const cls = await prisma.class.update({ where: { id, periodId: period.id }, data: { name } });
    clearQueueMemo();
    return NextResponse.json({ id: cls.id, name: cls.name });
  } catch (e: unknown) {
    if ((e as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "Kelas dengan nama itu sudah ada" }, { status: 409 });
    }
    throw e;
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const period = await getActivePeriod();
  if (!period) return NextResponse.json(NO_PERIOD, { status: 403 });
  await prisma.class.deleteMany({ where: { id, periodId: period.id } });
  clearQueueMemo();
  return NextResponse.json({ ok: true });
}
