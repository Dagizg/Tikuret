ALTER TABLE "LessonProgress"
ADD COLUMN "completedStages" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
