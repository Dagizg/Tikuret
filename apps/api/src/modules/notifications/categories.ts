export const NOTIFICATION_CATEGORIES = [
  "daily_learning",
  "focus_reminders",
  "habit_reminders",
  "new_content",
  "course_completion",
  "weekly_review",
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const defaultQuietHours = { start: "21:00", end: "07:00" };

export const notificationCategoryLabels: Record<NotificationCategory, { am: string; en: string }> = {
  daily_learning: { am: "የዕለት ተዕለት የመማር ማስታወሻ", en: "Daily learning reminders" },
  focus_reminders: { am: "የትኩረት ጊዜ ማስታወሻ", en: "Scheduled focus reminders" },
  habit_reminders: { am: "የልማድ ማስታወሻ", en: "Habit reminders" },
  new_content: { am: "አዲስ የትምህርት ይዘት", en: "New course content" },
  course_completion: { am: "የትምህርት ማጠናቀቅ", en: "Course completion" },
  weekly_review: { am: "ሳምንታዊ ግምገማ", en: "Weekly review" },
};
