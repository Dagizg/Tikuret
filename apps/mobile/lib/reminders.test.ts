import { describe, expect, it } from "vitest";
import {
  defaultReminderTimes,
  insideQuietHours,
  nextReminderHour,
  reminderTime,
  shouldScheduleReminder,
  toMinutes,
} from "./reminders.js";

describe("toMinutes", () => {
  it("converts valid 24-hour times", () => {
    expect(toMinutes("00:00")).toBe(0);
    expect(toMinutes("07:30")).toBe(450);
    expect(toMinutes("21:15")).toBe(1275);
  });

  it("rejects malformed times", () => {
    expect(toMinutes("24:00")).toBeNull();
    expect(toMinutes("12:60")).toBeNull();
    expect(toMinutes("noon")).toBeNull();
  });
});

describe("insideQuietHours", () => {
  it("handles quiet hours that cross midnight", () => {
    const quiet = { start: "21:00", end: "07:00" };
    expect(insideQuietHours("23:00", quiet)).toBe(true);
    expect(insideQuietHours("02:30", quiet)).toBe(true);
    expect(insideQuietHours("07:00", quiet)).toBe(false);
    expect(insideQuietHours("15:00", quiet)).toBe(false);
  });

  it("handles quiet hours within one day", () => {
    const quiet = { start: "13:00", end: "14:30" };
    expect(insideQuietHours("13:30", quiet)).toBe(true);
    expect(insideQuietHours("14:30", quiet)).toBe(false);
    expect(insideQuietHours("12:59", quiet)).toBe(false);
  });

  it("treats a missing or zero-length window as no quiet hours", () => {
    expect(insideQuietHours("22:00", null)).toBe(false);
    expect(insideQuietHours("13:00", { start: "13:00", end: "13:00" })).toBe(false);
  });
});

describe("reminderTime", () => {
  it("uses saved times, then category defaults, then 19:00", () => {
    expect(reminderTime("daily_learning", "06:45")).toBe("06:45");
    expect(reminderTime("focus_reminders", null)).toBe(defaultReminderTimes.focus_reminders);
    expect(reminderTime("unknown_category", null)).toBe("19:00");
  });
});

describe("nextReminderHour", () => {
  it("moves forward one hour and wraps at midnight", () => {
    expect(nextReminderHour("08:30")).toBe("09:00");
    expect(nextReminderHour("23:10")).toBe("00:00");
    expect(nextReminderHour("bad")).toBe("19:00");
  });
});

describe("shouldScheduleReminder", () => {
  const quietHours = { start: "21:00", end: "07:00" };

  it("schedules only enabled reminders outside quiet hours", () => {
    expect(shouldScheduleReminder({
      enabled: true,
      category: "daily_learning",
      preferredTime: "19:00",
      quietHours,
    })).toBe(true);
    expect(shouldScheduleReminder({
      enabled: true,
      category: "daily_learning",
      preferredTime: "22:00",
      quietHours,
    })).toBe(false);
    expect(shouldScheduleReminder({
      enabled: false,
      category: "daily_learning",
      preferredTime: "19:00",
      quietHours,
    })).toBe(false);
  });
});
