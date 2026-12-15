-- CreateTable
CREATE TABLE "AssessmentSectionTranslation" (
    "id" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,

    CONSTRAINT "AssessmentSectionTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AssessmentSectionTranslation_sectionId_locale_key" ON "AssessmentSectionTranslation"("sectionId", "locale");

-- AddForeignKey
ALTER TABLE "AssessmentSectionTranslation" ADD CONSTRAINT "AssessmentSectionTranslation_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "AssessmentSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

