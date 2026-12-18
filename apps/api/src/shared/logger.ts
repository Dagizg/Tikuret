type LogLevel = "debug" | "info" | "warn" | "error";

const levelPriority: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function configuredLevel(): number {
  const value = process.env.LOG_LEVEL?.trim().toLowerCase();
  if (value && value in levelPriority) {
    return levelPriority[value as LogLevel];
  }
  return levelPriority.info;
}

function serializeError(error: unknown) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack };
  }
  return { message: String(error) };
}

function write(
  level: LogLevel,
  message: string,
  fields?: Record<string, unknown>,
) {
  if (levelPriority[level] < configuredLevel()) return;
  const line = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    message,
    ...fields,
  });
  if (level === "error" || level === "warn") {
    console.error(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  debug(fieldsOrMessage: Record<string, unknown> | string, message?: string) {
    if (typeof fieldsOrMessage === "string") {
      write("debug", fieldsOrMessage);
    } else {
      write("debug", message ?? "log", fieldsOrMessage);
    }
  },
  info(fieldsOrMessage: Record<string, unknown> | string, message?: string) {
    if (typeof fieldsOrMessage === "string") {
      write("info", fieldsOrMessage);
    } else {
      write("info", message ?? "log", fieldsOrMessage);
    }
  },
  warn(fieldsOrMessage: Record<string, unknown> | string, message?: string) {
    if (typeof fieldsOrMessage === "string") {
      write("warn", fieldsOrMessage);
    } else {
      write("warn", message ?? "log", fieldsOrMessage);
    }
  },
  error(fieldsOrMessage: Record<string, unknown> | string, message?: string) {
    if (typeof fieldsOrMessage === "string") {
      write("error", fieldsOrMessage);
    } else {
      write("error", message ?? "log", fieldsOrMessage);
    }
  },
  serializeError,
};
