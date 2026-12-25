-- CreateTable
CREATE TABLE "SiteStudent" (
    "id" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "className" TEXT NOT NULL DEFAULT '',
    "school" TEXT NOT NULL DEFAULT '',
    "city" TEXT NOT NULL DEFAULT '',
    "state" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "consentAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteStudent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiteResult" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'custom',
    "title" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "max" INTEGER NOT NULL,
    "correct" INTEGER NOT NULL,
    "incorrect" INTEGER NOT NULL,
    "unattempted" INTEGER NOT NULL,
    "usedSec" INTEGER NOT NULL,
    "durationSec" INTEGER NOT NULL,
    "report" JSONB NOT NULL,
    "takenAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SiteResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SiteStudent_keyHash_key" ON "SiteStudent"("keyHash");

-- CreateIndex
CREATE INDEX "SiteResult_takenAt_idx" ON "SiteResult"("takenAt");

-- CreateIndex
CREATE INDEX "SiteResult_kind_idx" ON "SiteResult"("kind");

-- CreateIndex
CREATE UNIQUE INDEX "SiteResult_studentId_testId_key" ON "SiteResult"("studentId", "testId");

-- AddForeignKey
ALTER TABLE "SiteResult" ADD CONSTRAINT "SiteResult_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "SiteStudent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
