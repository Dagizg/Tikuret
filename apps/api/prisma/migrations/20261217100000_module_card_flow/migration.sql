ALTER TABLE "LearningModule"
ADD COLUMN "cardFlow" JSONB NOT NULL DEFAULT '[]'::jsonb;
