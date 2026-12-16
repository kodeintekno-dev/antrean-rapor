import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActivePeriod } from "@/lib/period";
import { clearQueueMemo } from "@/lib/queue-memo";

export const dynamic = "force-dynamic";

// action: "next" | "done" | "skip" | "recall"
// next: panggil antrean menunggu berikutnya (yang sedang dipanggil harus selesai/skip dulu)
// done/skip: untuk registrationId yang dipilih
// recall: panggil ulang yang dilewati
// Pemanggilan (next/recall) dilakukan dalam transaksi Serializable agar dua perangkat
// tidak bisa memanggil dua nomor sekaligus dalam satu kelas.
const BUSY = "BUSY";

async function callWithGuard<T>(fn: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<T>) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await prisma.$transaction(fn, { isolationLevel: "Serializable" });
    } catch (e) {
      // P2034: konflik transaksi, ulangi.
      if ((e as { code?: string })?.code === "P2034" && attempt < 2) continue;
      throw e;
    }
  }
  throw new Error(BUSY);
}

export async function POST(req: NextRequest) {
  if (!(await getActivePeriod())) {
    return NextResponse.json({ error: "Tidak ada periode aktif. Hanya rekap yang tersedia." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? "");
  const classId = String(body.classId ?? "");
  const registrationId = String(body.registrationId ?? "");
  const now = new Date();
  const alreadyCalled = () =>
    NextResponse.json({ error: "Masih ada yang sedang dipanggil. Selesaikan atau lewati dulu." }, { status: 409 });

  try {
    if (action === "next") {
      if (!classId) return NextResponse.json({ error: "classId wajib" }, { status: 400 });
      const result = await callWithGuard(async (tx) => {
        const called = await tx.registration.findFirst({ where: { classId, status: "CALLED" } });
        if (called) return "called" as const;
        const next = await tx.registration.findFirst({
          where: { classId, status: "WAITING" },
          orderBy: { queueNumber: "asc" },
        });
        if (!next) return "empty" as const;
        return tx.registration.update({ where: { id: next.id }, data: { status: "CALLED", calledAt: now } });
      });
      if (result === "called") return alreadyCalled();
      if (result === "empty") return NextResponse.json({ error: "Tidak ada antrean menunggu" }, { status: 404 });
      clearQueueMemo();
      return NextResponse.json({ ok: true, id: result.id, queueNumber: result.queueNumber });
    }

    if (!registrationId) return NextResponse.json({ error: "registrationId wajib" }, { status: 400 });
    const reg = await prisma.registration.findUnique({ where: { id: registrationId } });
    if (!reg) return NextResponse.json({ error: "Registrasi tidak ditemukan" }, { status: 404 });

    if (action === "done") {
      await prisma.registration.update({
        where: { id: registrationId },
        data: { status: "DONE", completedAt: now },
      });
    } else if (action === "skip") {
      await prisma.registration.update({ where: { id: registrationId }, data: { status: "SKIPPED" } });
    } else if (action === "recall") {
      const result = await callWithGuard(async (tx) => {
        const called = await tx.registration.findFirst({
          where: { classId: reg.classId, status: "CALLED", id: { not: registrationId } },
        });
        if (called) return "called" as const;
        await tx.registration.update({ where: { id: registrationId }, data: { status: "CALLED", calledAt: now } });
        return "ok" as const;
      });
      if (result === "called") return alreadyCalled();
    } else {
      return NextResponse.json({ error: "Aksi tidak dikenal" }, { status: 400 });
    }
    clearQueueMemo();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Server sibuk, coba lagi." }, { status: 503 });
  }
}
