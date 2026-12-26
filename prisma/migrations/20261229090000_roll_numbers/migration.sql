-- AlterTable
ALTER TABLE "User" ADD COLUMN     "rollNo" TEXT;

-- CreateTable
CREATE TABLE "RollCounter" (
    "batch" INTEGER NOT NULL,
    "last" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "RollCounter_pkey" PRIMARY KEY ("batch")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_rollNo_key" ON "User"("rollNo");

-- Students who have already given their class get their numbers in the order they joined (December 2026: Class 11 is the 2028 batch).
WITH numbered AS (
    SELECT "id", b, ROW_NUMBER() OVER (PARTITION BY b ORDER BY "createdAt", "id") AS n
    FROM (SELECT "id", "createdAt", CASE WHEN "className" LIKE '%11%' THEN 28 ELSE 27 END AS b FROM "User" WHERE "role" = 'STUDENT' AND TRIM("className") <> '' AND "id" NOT LIKE 'sample-%') s
)
UPDATE "User" u SET "rollNo" = numbered.b || 'JE' || CASE WHEN n < 1000 THEN LPAD(n::text, 3, '0') ELSE n::text END FROM numbered WHERE u."id" = numbered."id";

INSERT INTO "RollCounter" ("batch", "last")
SELECT 2000 + LEFT("rollNo", 2)::int, COUNT(*)::int FROM "User" WHERE "rollNo" IS NOT NULL GROUP BY 1;
