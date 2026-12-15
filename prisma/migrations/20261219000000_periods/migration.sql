-- CreateEnum
CREATE TYPE "Semester" AS ENUM ('GANJIL', 'GENAP');

-- CreateTable
CREATE TABLE "Period" (
    "id" TEXT NOT NULL,
    "academicYear" TEXT NOT NULL,
    "semester" "Semester" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Period_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Period_academicYear_semester_key" ON "Period"("academicYear", "semester");

-- Periode awal untuk data yang sudah ada
INSERT INTO "Period" ("id", "academicYear", "semester", "active")
VALUES ('period_initial', '2026/2027', 'GANJIL', true);

-- Class: tambah periodId
ALTER TABLE "Class" ADD COLUMN "periodId" TEXT;
UPDATE "Class" SET "periodId" = 'period_initial';
ALTER TABLE "Class" ALTER COLUMN "periodId" SET NOT NULL;

DROP INDEX "Class_name_key";
CREATE UNIQUE INDEX "Class_periodId_name_key" ON "Class"("periodId", "name");
CREATE INDEX "Class_periodId_idx" ON "Class"("periodId");

ALTER TABLE "Class" ADD CONSTRAINT "Class_periodId_fkey"
  FOREIGN KEY ("periodId") REFERENCES "Period"("id") ON DELETE CASCADE ON UPDATE CASCADE;
