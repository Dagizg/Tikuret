import { PrismaClient, ContentStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseCurriculum } from "../src/curriculum";

config({ path: resolve(process.cwd(), ".env") });
config({ path: resolve(process.cwd(), "../../.env"), override: false });

const prisma = new PrismaClient();

async function main() {
  const curriculum = parseCurriculum(
    readFileSync(resolve(process.cwd(), "../../lesons.md"), "utf8"),
  );
  if (curriculum.length !== 8 || curriculum.some((module) => module.lessons.length === 0)) {
    throw new Error("The source curriculum must contain all eight modules and at least one lesson per module.");
  }

  const permissions = await Promise.all([
    "content.view", "content.edit", "content.approve", "content.publish",
    "assessment.manage", "media.manage", "users.manage",
  ].map((key) => prisma.permission.upsert({
    where: { key },
    update: {},
    create: { key, description: key },
  })));

  const adminRole = await prisma.role.upsert({
    where: { name: "ADMIN" },
    update: {},
    create: { name: "ADMIN", description: "Tikuret administrator" },
  });
  await Promise.all(permissions.map((permission) => prisma.rolePermission.upsert({
    where: { roleId_permissionId: { roleId: adminRole.id, permissionId: permission.id } },
    update: {},
    create: { roleId: adminRole.id, permissionId: permission.id },
  })));

  const permissionMap = new Map(permissions.map((permission) => [permission.key, permission]));
  const roleDefinitions = [
    { name: "CONTENT_ADMIN", description: "Manage content, workflow, assessments, media, and editors", permissions: ["content.view", "content.edit", "content.approve", "content.publish", "assessment.manage", "media.manage", "users.manage"] },
    { name: "CONTENT_EDITOR", description: "Create and edit learning content", permissions: ["content.view", "content.edit"] },
    { name: "CONTENT_REVIEWER", description: "Review and approve content", permissions: ["content.view", "content.approve"] },
    { name: "PUBLISHER", description: "Publish approved content", permissions: ["content.view", "content.publish"] },
    { name: "TRANSLATOR", description: "Edit localized content", permissions: ["content.view", "content.edit"] },
    { name: "ASSESSMENT_ADMIN", description: "Manage assessment definitions and scoring", permissions: ["content.view", "assessment.manage"] },
    { name: "MEDIA_MANAGER", description: "Manage the media library", permissions: ["content.view", "media.manage"] },
    { name: "ANALYTICS_VIEWER", description: "View CMS content and dashboards", permissions: ["content.view"] },
  ];
  for (const definition of roleDefinitions) {
    const role = await prisma.role.upsert({
      where: { name: definition.name },
      update: { description: definition.description },
      create: { name: definition.name, description: definition.description },
    });
    await Promise.all(definition.permissions.map((key) => {
      const permission = permissionMap.get(key);
      if (!permission) throw new Error(`Missing seeded permission: ${key}`);
      return prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }));
  }

  const goalSeeds = [
    ["focus", "Focus and self-improvement"],
    ["time", "Time and daily routines"],
    ["learning", "Education and learning"],
    ["career", "Work and career development"],
    ["relationships", "Relationships and communication"],
    ["financial", "Financial organization"],
    ["emotional", "Emotional regulation"],
    ["confidence", "Self-acceptance and confidence"],
    ["health", "Healthy lifestyle"],
  ];
  for (const [key, name] of goalSeeds) {
    await prisma.goal.upsert({
      where: { key },
      update: { name, isActive: true },
      create: { key, name, isActive: true },
    });
  }

  const course = await prisma.course.upsert({
    where: { slug: "foundations" },
    update: { status: ContentStatus.PUBLISHED, order: 1 },
    create: {
      slug: "foundations",
      status: ContentStatus.PUBLISHED,
      order: 1,
      translations: { create: [{ locale: "am", title: "የADHD ትምህርትና የራስ-ማሻሻያ ፕሮግራም", description: "8 ሞጁሎች፣ 32 ትምህርቶች። የትምህርትና የራስ-ግንዛቤ ፕሮግራም፤ የሕክምና ምክርን ወይም የADHD ምርመራን አይተካም።" }] },
    },
  });

  await prisma.courseTranslation.deleteMany({ where: { courseId: course.id, locale: "en" } });
  await prisma.courseTranslation.upsert({
    where: { courseId_locale: { courseId: course.id, locale: "am" } },
    update: {
      title: "የADHD ትምህርትና የራስ-ማሻሻያ ፕሮግራም",
      description: "8 ሞጁሎች፣ 32 ትምህርቶች። የትምህርትና የራስ-ግንዛቤ ፕሮግራም፤ የሕክምና ምክርን ወይም የADHD ምርመራን አይተካም።",
    },
    create: {
      courseId: course.id,
      locale: "am",
      title: "የADHD ትምህርትና የራስ-ማሻሻያ ፕሮግራም",
      description: "8 ሞጁሎች፣ 32 ትምህርቶች። የትምህርትና የራስ-ግንዛቤ ፕሮግራም፤ የሕክምና ምክርን ወይም የADHD ምርመራን አይተካም။",
    },
  });

  for (const curriculumModule of curriculum) {
    const slug = `module-${curriculumModule.number}`;
    const module = await prisma.learningModule.upsert({
      where: { courseId_slug: { courseId: course.id, slug } },
      update: {
        order: curriculumModule.number,
        status: ContentStatus.PUBLISHED,
        estimatedDuration: curriculumModule.lessons.length * 7,
      },
      create: {
        courseId: course.id,
        slug,
        order: curriculumModule.number,
        status: ContentStatus.PUBLISHED,
        estimatedDuration: curriculumModule.lessons.length * 7,
      },
    });
    await prisma.moduleTranslation.upsert({
      where: { moduleId_locale: { moduleId: module.id, locale: "am" } },
      update: {
        title: curriculumModule.title,
        description: curriculumModule.objective,
        objectives: curriculumModule.lessons[0]?.blocks.find((block) => block.type === "objectives")?.items ?? [],
      },
      create: {
        moduleId: module.id,
        locale: "am",
        title: curriculumModule.title,
        description: curriculumModule.objective,
        objectives: curriculumModule.lessons[0]?.blocks.find((block) => block.type === "objectives")?.items ?? [],
      },
    });

    for (const [lessonIndex, curriculumLesson] of curriculumModule.lessons.entries()) {
      const lesson = await prisma.lesson.upsert({
        where: { moduleId_slug: { moduleId: module.id, slug: curriculumLesson.key.replace(".", "-") } },
        update: {
          order: lessonIndex + 1,
          estimatedDuration: 7,
          status: ContentStatus.PUBLISHED,
          contentVersion: 1,
        },
        create: {
          moduleId: module.id,
          slug: curriculumLesson.key.replace(".", "-"),
          order: lessonIndex + 1,
          estimatedDuration: 7,
          status: ContentStatus.PUBLISHED,
          contentVersion: 1,
        },
      });
      await prisma.lessonTranslation.upsert({
        where: { lessonId_locale: { lessonId: lesson.id, locale: "am" } },
        update: {
          title: curriculumLesson.title,
          contentBlocks: curriculumLesson.blocks,
          introduction: `የ${curriculumLesson.key} ትምህርት።`,
          keyTakeaway: curriculumLesson.blocks.find((block) => block.type === "takeaway")?.text ?? null,
        },
        create: {
          lessonId: lesson.id,
          locale: "am",
          title: curriculumLesson.title,
          contentBlocks: curriculumLesson.blocks,
          introduction: `የ${curriculumLesson.key} ትምህርት።`,
          keyTakeaway: curriculumLesson.blocks.find((block) => block.type === "takeaway")?.text ?? null,
        },
      });

      const knowledgeCheck = curriculumLesson.blocks.find((block) => block.type === "knowledge_check");
      if (knowledgeCheck?.type === "knowledge_check" && knowledgeCheck.questions.length > 0) {
        const quiz = await prisma.quiz.upsert({
          where: { lessonId_version: { lessonId: lesson.id, version: 1 } },
          update: {
            title: `የ${curriculumLesson.key} የእውቀት ማረጋገጫ`,
            status: ContentStatus.PUBLISHED,
          },
          create: {
            lessonId: lesson.id,
            title: `የ${curriculumLesson.key} የእውቀት ማረጋገጫ`,
            version: 1,
            passingScore: 0,
            status: ContentStatus.PUBLISHED,
          },
        });

        for (const [questionIndex, item] of knowledgeCheck.questions.entries()) {
          const question = await prisma.quizQuestion.upsert({
            where: { quizId_order: { quizId: quiz.id, order: questionIndex + 1 } },
            update: {
              questionType: "SELF_CHECK",
              points: 1,
              configuration: { expectedAnswer: item.answer },
            },
            create: {
              quizId: quiz.id,
              questionType: "SELF_CHECK",
              order: questionIndex + 1,
              points: 1,
              configuration: { expectedAnswer: item.answer },
            },
          });
          await prisma.quizQuestionTranslation.upsert({
            where: { questionId_locale: { questionId: question.id, locale: "am" } },
            update: { questionText: item.prompt, explanation: item.answer },
            create: {
              questionId: question.id,
              locale: "am",
              questionText: item.prompt,
              explanation: item.answer,
            },
          });
        }
      }
    }
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const admin = await prisma.user.upsert({
      where: { email: adminEmail.toLowerCase() },
      update: { passwordHash },
      create: {
        email: adminEmail.toLowerCase(),
        passwordHash,
        profile: { create: { displayName: "Tikuret Administrator", preferredLanguage: "en" } },
      },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: admin.id, roleId: adminRole.id } },
      update: {},
      create: { userId: admin.id, roleId: adminRole.id },
    });
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
