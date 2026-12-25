-- DropIndex
DROP INDEX "SiteStudent_keyHash_key";

-- AlterTable
ALTER TABLE "SiteStudent" DROP COLUMN "keyHash",
ADD COLUMN     "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "email" DROP DEFAULT,
ALTER COLUMN "phone" DROP DEFAULT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "phone" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "SiteSession" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SiteSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SiteSession_studentId_idx" ON "SiteSession"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "SiteStudent_email_key" ON "SiteStudent"("email");

-- AddForeignKey
ALTER TABLE "SiteSession" ADD CONSTRAINT "SiteSession_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "SiteStudent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

