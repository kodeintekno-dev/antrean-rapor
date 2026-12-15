import { prisma } from "@/lib/prisma";

export type PeriodInfo = { id: string; academicYear: string; semester: "GANJIL" | "GENAP" };

export function periodLabel(p: { academicYear: string; semester: "GANJIL" | "GENAP" }) {
  return `Semester ${p.semester === "GANJIL" ? "Ganjil" : "Genap"} TA ${p.academicYear}`;
}

export async function getActivePeriod(): Promise<PeriodInfo | null> {
  const p = await prisma.period.findFirst({
    where: { active: true },
    select: { id: true, academicYear: true, semester: true },
  });
  return p;
}
