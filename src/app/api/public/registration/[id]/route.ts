import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Row = {
  id: string;
  queueNumber: number;
  status: "WAITING" | "CALLED" | "DONE" | "SKIPPED";
  registeredAt: Date;
  studentName: string;
  className: string;
  ahead: number;
};

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    // Satu query dengan subquery menghitung sisa antrean, menggantikan findUnique + count
    // yang sebelumnya butuh dua round-trip ke Neon (latensi polling jadi separuh).
    const rows = await prisma.$queryRaw<Row[]>`
      SELECT
        r."id",
        r."queueNumber",
        r."status",
        r."registeredAt",
        s."name" AS "studentName",
        c."name" AS "className",
        (
          SELECT COUNT(*)::int
          FROM "Registration" r2
          WHERE r2."classId" = r."classId"
            AND r2."queueNumber" < r."queueNumber"
            AND r2."status" IN ('WAITING', 'CALLED')
        ) AS "ahead"
      FROM "Registration" r
      JOIN "Student" s ON s."id" = r."studentId"
      JOIN "Class" c ON c."id" = r."classId"
      WHERE r."id" = ${id}
      LIMIT 1
    `;
    const reg = rows[0];
    if (!reg) return NextResponse.json({ error: "Registrasi tidak ditemukan" }, { status: 404 });
    return NextResponse.json({
      id: reg.id,
      queueNumber: reg.queueNumber,
      studentName: reg.studentName,
      className: reg.className,
      status: reg.status,
      ahead: reg.ahead,
      registeredAt: new Date(reg.registeredAt).toISOString(),
    });
  } catch {
    return NextResponse.json({ error: "Database belum terhubung" }, { status: 503 });
  }
}
