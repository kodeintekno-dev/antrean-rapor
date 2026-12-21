import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { periodLabel } from "@/lib/period";
import { clearQueueMemo } from "@/lib/queue-memo";

export const dynamic = "force-dynamic";

export async function GET() {
  const periods = await prisma.period.findMany({
    orderBy: [{ academicYear: "desc" }, { semester: "desc" }],
    include: { _count: { select: { classes: true } } },
  });
  // Cek tanda tangan per periode dalam satu round-trip bersamaan.
  const sigChecks = await Promise.all(
    periods.map((p) =>
      prisma.registration.findFirst({
        where: { class: { periodId: p.id }, signature: { not: "" } },
        select: { id: true },
      }),
    ),
  );
  return NextResponse.json({
    periods: periods.map((p, i) => ({
      id: p.id,
      academicYear: p.academicYear,
      semester: p.semester,
      active: p.active,
      label: periodLabel(p),
      classCount: p._count.classes,
      hasSignature: Boolean(sigChecks[i]),
    })),
  });
}

// Buat periode: { academicYear: "2026/2027", semester, copyFromId?, activate? }
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const academicYear = String(body.academicYear ?? "").trim();
  const semester = body.semester === "GENAP" ? "GENAP" : body.semester === "GANJIL" ? "GANJIL" : null;
  const copyFromId = body.copyFromId ? String(body.copyFromId) : null;
  const activate = body.activate !== false;

  const m = /^(\d{4})\/(\d{4})$/.exec(academicYear);
  if (!m || Number(m[2]) !== Number(m[1]) + 1) {
    return NextResponse.json({ error: "Tahun ajaran harus berformat 2026/2027" }, { status: 400 });
  }
  if (!semester) return NextResponse.json({ error: "Pilih semester Ganjil atau Genap" }, { status: 400 });

  try {
    const period = await prisma.$transaction(async (tx) => {
      const created = await tx.period.create({ data: { academicYear, semester } });
      if (copyFromId) {
        const classes = await tx.class.findMany({
          where: { periodId: copyFromId },
          include: { students: { select: { name: true } } },
        });
        for (const c of classes) {
          await tx.class.create({
            data: {
              name: c.name,
              periodId: created.id,
              students: { create: c.students.map((s) => ({ name: s.name })) },
            },
          });
        }
      }
      if (activate) {
        await tx.period.updateMany({ where: { active: true }, data: { active: false } });
        await tx.period.update({ where: { id: created.id }, data: { active: true } });
      }
      return created;
    });
    clearQueueMemo();
    return NextResponse.json({ id: period.id });
  } catch (e: unknown) {
    if ((e as { code?: string })?.code === "P2002") {
      return NextResponse.json({ error: "Periode itu sudah ada" }, { status: 409 });
    }
    throw e;
  }
}

// Aktifkan / nonaktifkan periode: { id, active?: boolean } (default true)
export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const id = String(body.id ?? "");
  if (body.active === false) {
    const r = await prisma.period.updateMany({ where: { id }, data: { active: false } });
    if (r.count === 0) return NextResponse.json({ error: "Periode tidak ditemukan" }, { status: 404 });
    clearQueueMemo();
    return NextResponse.json({ ok: true });
  }
  const exists = await prisma.period.findUnique({ where: { id }, select: { id: true } });
  if (!exists) return NextResponse.json({ error: "Periode tidak ditemukan" }, { status: 404 });
  await prisma.$transaction([
    prisma.period.updateMany({ where: { active: true }, data: { active: false } }),
    prisma.period.update({ where: { id }, data: { active: true } }),
  ]);
  clearQueueMemo();
  return NextResponse.json({ ok: true });
}

// Hapus periode: hanya bila tidak aktif dan belum ada tanda tangan.
// Kelas, siswa, & pengaturan tampilan ikut terhapus (onDelete: Cascade).
export async function DELETE(req: NextRequest) {
  const id = String(req.nextUrl.searchParams.get("id") ?? "");
  if (!id) return NextResponse.json({ error: "id wajib" }, { status: 400 });
  const period = await prisma.period.findUnique({ where: { id }, select: { id: true, active: true } });
  if (!period) return NextResponse.json({ error: "Periode tidak ditemukan" }, { status: 404 });
  if (period.active) {
    return NextResponse.json({ error: "Periode aktif tidak bisa dihapus. Nonaktifkan dulu." }, { status: 403 });
  }
  const sig = await prisma.registration.findFirst({
    where: { class: { periodId: id }, signature: { not: "" } },
    select: { id: true },
  });
  if (sig) {
    return NextResponse.json({ error: "Periode ini sudah ada tanda tangan, tidak bisa dihapus." }, { status: 409 });
  }
  await prisma.period.deleteMany({ where: { id } });
  clearQueueMemo();
  return NextResponse.json({ ok: true });
}
