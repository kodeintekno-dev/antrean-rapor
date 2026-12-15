-- CreateEnum
CREATE TYPE "DisplayType" AS ENUM ('VIDEO', 'TICKER');

-- CreateTable
CREATE TABLE "DisplaySetting" (
    "id" TEXT NOT NULL,
    "classId" TEXT,
    "type" "DisplayType" NOT NULL,
    "value" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DisplaySetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DisplaySetting_classId_type_order_idx" ON "DisplaySetting"("classId", "type", "order");

-- AddForeignKey
ALTER TABLE "DisplaySetting" ADD CONSTRAINT "DisplaySetting_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE;
