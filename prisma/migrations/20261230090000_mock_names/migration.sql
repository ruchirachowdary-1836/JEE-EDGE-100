-- One naming style for the built-in mocks. A title an administrator has changed does not match, so it is kept.
UPDATE "MockExam" SET "title" = 'JEE Main Full Mock ' || right("title", 1) WHERE "ownerId" IS NULL AND "title" ~ '^JEE Main 2027 practice paper [1-5]$';
UPDATE "MockExam" SET "title" = 'JEE Main Full Mock 6' WHERE "ownerId" IS NULL AND "title" = 'Full Mock Test 1 (JEE Main pattern, 75 questions)';
UPDATE "MockExam" SET "title" = 'JEE Main Starter Mock' WHERE "ownerId" IS NULL AND "title" = 'Starter Mock 1 (30 questions)';
UPDATE "MockExam" SET "title" = 'JEE Advanced Full Mock 1' WHERE "ownerId" IS NULL AND "title" = 'JEE Advanced practice paper 1';
