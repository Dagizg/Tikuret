-- Store bookmarked lesson content: key takeaways, brain hacks, and reflections.
CREATE TABLE "LessonContentBookmark" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LessonContentBookmark_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LessonContentBookmark_userId_lessonId_contentType_key" ON "LessonContentBookmark"("userId", "lessonId", "contentType");

CREATE INDEX "LessonContentBookmark_userId_createdAt_idx" ON "LessonContentBookmark"("userId", "createdAt");

ALTER TABLE "LessonContentBookmark" ADD CONSTRAINT "LessonContentBookmark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LessonContentBookmark" ADD CONSTRAINT "LessonContentBookmark_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
