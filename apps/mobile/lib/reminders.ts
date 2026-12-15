export type QuietHours = { start: string; end: string } | null;

export const defaultReminderTimes: Record<string, string> = {
  daily_learning: "19:00",
  focus_reminders: "08:00",
  habit_reminders: "20:00",
  new_content: "18:00",
  course_completion: "19:30",
  weekly_review: "17:00",
};

export function toMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function insideQuietHours(time: string, quietHours: QuietHours) {
  if (!quietHours) return false;
  const value = toMinutes(time);
  const start = toMinutes(quietHours.start);
  const end = toMinutes(quietHours.end);
  if (value === null || start === null || end === null) return false;
  if (start === end) return false;
  if (start < end) return value >= start && value < end;
  return value >= start || value < end;
}

export function reminderTime(category: string, preferredTime: string | null) {
  return preferredTime ?? defaultReminderTimes[category] ?? "19:00";
}

export function nextReminderHour(time: string) {
  const minutes = toMinutes(time);
  if (minutes === null) return "19:00";
  const hours = Math.floor(minutes / 60);
  return `${String((hours + 1) % 24).padStart(2, "0")}:00`;
}

export function shouldScheduleReminder(input: {
  enabled: boolean;
  category: string;
  preferredTime: string | null;
  quietHours: QuietHours;
}) {
  if (!input.enabled) return false;
  return !insideQuietHours(reminderTime(input.category, input.preferredTime), input.quietHours);
}
