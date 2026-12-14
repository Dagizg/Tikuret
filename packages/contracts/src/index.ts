import { z } from "zod";

export const registerSchema = z.object({
  email: z.email(),
  password: z.string().min(10).max(72),
  displayName: z.string().trim().min(1).max(80),
  preferredLanguage: z.enum(["am", "en"]).default("am"),
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(72),
});

export const goalSelectionSchema = z.object({
  goals: z.array(z.object({
    goalId: z.string().uuid(),
    priority: z.number().int().min(1).max(3),
  })).min(1).max(3),
});

export const assessmentAnswerSchema = z.object({
  questionId: z.string().uuid(),
  answer: z.number().int().min(0).max(4).nullable(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type GoalSelectionInput = z.infer<typeof goalSelectionSchema>;
