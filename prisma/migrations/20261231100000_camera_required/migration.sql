-- every test is taken with the camera on
ALTER TABLE "MockExam" ALTER COLUMN "proctoring" SET DEFAULT 'REQUIRED';
UPDATE "MockExam" SET "proctoring" = 'REQUIRED';
