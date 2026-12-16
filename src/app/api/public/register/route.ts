import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getActivePeriod } from "@/lib/period";
import { clearQueueMemo } from "@/lib/queue-memo";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  // Longgar karena banyak wali bisa berbagi satu IP (WiFi sekolah).
  if (!rateLimit(`register:${clientIp(req)}`, 40, 60_000)) {
    return NextResponse.json({ error: "Terlalu banyak permintaan. Coba lagi sebentar lagi." }, { status: 429 });
  }
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Data tidak valid" }, { status: 400 });
  }
  const classId = String(body.classId ?? "");
  const studentId = String(body.studentId ?? "");
  const signature = String(body.signature ?? "");

  if (!classId || !studentId) return NextResponse.json({ error: "Pilih kelas dan nama siswa" }, { status: 400 });
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(signature) || signature.length < 1000 || signature.length > 500_000) {
    return NextResponse.json({ error: "Tanda tangan wajib diisi" }, { status: 400 });
  }

  const period = await getActivePeriod();
  if (!period) return NextResponse.json({ error: "Pendaftaran ditutup" }, { status: 403 });

  const student = await prisma.student.findFirst({
    where: { id: studentId, classId, class: { periodId: period.id } },
    include: { registration: true, class: { select: { name: true } } },
  });
  if (!student) return NextResponse.json({ error: "Siswa tidak ditemukan di kelas tersebut" }, { status: 404 });
  if (student.registration) {
    return NextResponse.json(
      { error: "Siswa ini sudah registrasi. Silakan cek antrean atau hubungi petugas." },
      { status: 409 },
    );
  }

  // Nomor antrean per kelas; ulangi bila bentrok karena registrasi bersamaan.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const reg = await prisma.$transaction(async (tx) => {
        const last = await tx.registration.findFirst({
          where: { classId },
          orderBy: { queueNumber: "desc" },
          select: { queueNumber: true },
        });
        return tx.registration.create({
          data: {
            classId,
            studentId,
            signature,
            queueNumber: (last?.queueNumber ?? 0) + 1,
          },
        });
      });
      clearQueueMemo();
      return NextResponse.json({
        id: reg.id,
        queueNumber: reg.queueNumber,
        studentName: student.name,
        className: student.class.name,
        status: reg.status,
      });
    } catch (e: unknown) {
      const code = (e as { code?: string })?.code;
      if (code === "P2002" && attempt < 4) {
        // Bisa bentrok nomor antrean atau siswa sudah registrasi; cek yang kedua.
        const existing = await prisma.registration.findUnique({ where: { studentId } });
        if (existing) {
          return NextResponse.json({ error: "Siswa ini sudah registrasi." }, { status: 409 });
        }
        continue;
      }
      throw e;
    }
  }
  return NextResponse.json({ error: "Gagal registrasi, silakan coba lagi" }, { status: 500 });
}
