import { Hono } from "hono";
import { z } from "zod";
import { prisma } from "../../db.js";
import { requirePermission } from "../../middleware/auth.js";
import { normalizeLocale, translationFor } from "../../shared/translations.js";
import { readPagination } from "../../shared/pagination.js";
import type { Variables } from "../../types.js";

const learningPathRoutes = new Hono<{ Variables: Variables }>();

const pathInput = z.object({
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().min(1).max(3000),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
  order: z.number().int().min(0).max(10_000).default(0),
  moduleIds: z.array(z.string().uuid()).max(50).default([]),
});

function pathPayload(
  path: {
    id: string;
    name: string;
    description: string;
    status: string;
    order: number;
    createdAt: Date;
    modules: Array<{
      id: string;
      order: number;
      module: {
        id: string;
        slug: string;
        order: number;
        estimatedDuration: number | null;
        translations: Array<{ locale: string; title: string; description: string; objectives: unknown }>;
      };
    }>;
  },
  locale: "am" | "en",
) {
  return {
    id: path.id,
    name: path.name,
    description: path.description,
    status: path.status,
    order: path.order,
    createdAt: path.createdAt,
    modules: path.modules
      .sort((a, b) => a.order - b.order)
      .map((item) => ({
        id: item.module.id,
        slug: item.module.slug,
        order: item.order,
        estimatedDuration: item.module.estimatedDuration,
        ...translationFor(item.module.translations, locale),
      })),
  };
}

const pathInclude = {
  modules: {
    orderBy: { order: "asc" as const },
    include: {
      module: {
        include: { translations: true },
      },
    },
  },
};

learningPathRoutes.get("/api/v1/learning-paths", async (c) => {
  const locale = normalizeLocale(c.req.query("locale"));
  const page = readPagination(c, { defaultLimit: 50, maxLimit: 100 });
  if (page instanceof Response) return page;
  const paths = await prisma.learningPath.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { order: "asc" },
    include: pathInclude,
    take: page.limit,
    skip: page.offset,
  });
  return c.json(paths.map((path) => pathPayload(path, locale)));
});

learningPathRoutes.get("/api/v1/admin/learning-paths", async (c) => {
  const auth = await requirePermission(c, "content.view");
  if ("denied" in auth) return auth.denied;
  const page = readPagination(c, { defaultLimit: 100, maxLimit: 200 });
  if (page instanceof Response) return page;
  const paths = await prisma.learningPath.findMany({
    orderBy: [{ order: "asc" }, { name: "asc" }],
    include: pathInclude,
    take: page.limit,
    skip: page.offset,
  });
  return c.json(paths.map((path) => pathPayload(path, "am")));
});

learningPathRoutes.post("/api/v1/admin/learning-paths", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const parsed = pathInput.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({
      error: "VALIDATION_ERROR",
      message: "Learning path input is invalid.",
      details: parsed.error.issues.map(({ path, message }) => ({ path, message })),
    }, 400);
  }
  if (new Set(parsed.data.moduleIds).size !== parsed.data.moduleIds.length) {
    return c.json({ error: "DUPLICATE_MODULE", message: "A module can only appear once in a learning path." }, 400);
  }
  if (parsed.data.moduleIds.length > 0) {
    const modules = await prisma.learningModule.findMany({
      where: { id: { in: parsed.data.moduleIds } },
      select: { id: true },
    });
    if (modules.length !== parsed.data.moduleIds.length) {
      return c.json({ error: "INVALID_MODULE", message: "One or more modules do not exist." }, 400);
    }
  }
  const path = await prisma.learningPath.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description,
      status: parsed.data.status ?? "DRAFT",
      order: parsed.data.order,
      modules: {
        create: parsed.data.moduleIds.map((moduleId, index) => ({ moduleId, order: index + 1 })),
      },
    },
    include: pathInclude,
  });
  await prisma.auditLog.create({
    data: { actorId: auth.userId, action: "LEARNING_PATH_CREATED", resourceType: "learning_path", resourceId: path.id },
  });
  return c.json(pathPayload(path, "am"), 201);
});

learningPathRoutes.patch("/api/v1/admin/learning-paths/:id", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const parsed = pathInput.partial().safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: "VALIDATION_ERROR", message: "Learning path input is invalid." }, 400);
  }
  const path = await prisma.learningPath.findUnique({ where: { id: c.req.param("id") } });
  if (!path) return c.json({ error: "NOT_FOUND", message: "Learning path not found." }, 404);
  if (parsed.data.status === "PUBLISHED") {
    const publish = await requirePermission(c, "content.publish");
    if ("denied" in publish) return publish.denied;
  }
  if (parsed.data.moduleIds && new Set(parsed.data.moduleIds).size !== parsed.data.moduleIds.length) {
    return c.json({ error: "DUPLICATE_MODULE", message: "A module can only appear once in a learning path." }, 400);
  }
  const updated = await prisma.$transaction(async (transaction) => {
    if (parsed.data.moduleIds) {
      await transaction.learningPathModule.deleteMany({ where: { learningPathId: path.id } });
      if (parsed.data.moduleIds.length > 0) {
        await transaction.learningPathModule.createMany({
          data: parsed.data.moduleIds.map((moduleId, index) => ({
            learningPathId: path.id,
            moduleId,
            order: index + 1,
          })),
        });
      }
    }
    return transaction.learningPath.update({
      where: { id: path.id },
      data: {
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(parsed.data.description ? { description: parsed.data.description } : {}),
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(parsed.data.order !== undefined ? { order: parsed.data.order } : {}),
      },
      include: pathInclude,
    });
  });
  await prisma.auditLog.create({
    data: { actorId: auth.userId, action: "LEARNING_PATH_UPDATED", resourceType: "learning_path", resourceId: path.id },
  });
  return c.json(pathPayload(updated, "am"));
});

learningPathRoutes.delete("/api/v1/admin/learning-paths/:id", async (c) => {
  const auth = await requirePermission(c, "content.edit");
  if ("denied" in auth) return auth.denied;
  const path = await prisma.learningPath.findUnique({ where: { id: c.req.param("id") } });
  if (!path) return c.json({ error: "NOT_FOUND", message: "Learning path not found." }, 404);
  await prisma.learningPath.delete({ where: { id: path.id } });
  await prisma.auditLog.create({
    data: { actorId: auth.userId, action: "LEARNING_PATH_DELETED", resourceType: "learning_path", resourceId: path.id },
  });
  return c.body(null, 204);
});

export { learningPathRoutes };
