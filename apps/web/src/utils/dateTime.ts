const FALLBACK_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Europe/Madrid",
  "Asia/Dubai",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

let cachedTimeZones: string[] | null = null;

export function getSupportedTimeZones(): string[] {
  if (cachedTimeZones) return cachedTimeZones;
  try {
    const intlAny = Intl as typeof Intl & {
      supportedValuesOf?: (key: string) => string[];
    };
    const zones = intlAny.supportedValuesOf?.("timeZone");
    if (Array.isArray(zones) && zones.length > 0) {
      cachedTimeZones = zones.includes("UTC") ? zones : ["UTC", ...zones];
      return cachedTimeZones;
    }
  } catch {
    // Fallback below when runtime does not expose supportedValuesOf
  }
  cachedTimeZones = FALLBACK_TIMEZONES;
  return cachedTimeZones;
}

export function detectLocalTimeZone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (resolved && isSafeTimeZone(resolved)) {
      return resolved;
    }
  } catch {
    // Ignore Intl errors
  }
  return "UTC";
}

export function isSafeTimeZone(tz: string | undefined | null): boolean {
  if (!tz) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export interface DateFormatOptions {
  timeZone?: string | null;
  language?: string | null;
  dateStyle?: "short" | "medium" | "long" | "full";
  timeStyle?: "short" | "medium";
}

function resolveLocaleTag(language: string | undefined | null): string | undefined {
  if (language === "hi") return "hi-IN";
  if (language === "es") return "es-ES";
  if (language === "en") return "en-US";
  return undefined;
}

export function formatDateTime(
  value: string | number | Date | null | undefined,
  options: DateFormatOptions = {},
): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const timeZone = isSafeTimeZone(options.timeZone) ? options.timeZone! : "UTC";
  const locale = resolveLocaleTag(options.language);

  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: options.dateStyle ?? "medium",
      timeStyle: options.timeStyle ?? "short",
      timeZone,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

export function formatDateOnly(
  value: string | number | Date | null | undefined,
  options: Omit<DateFormatOptions, "timeStyle"> = {},
): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const timeZone = isSafeTimeZone(options.timeZone) ? options.timeZone! : "UTC";
  const locale = resolveLocaleTag(options.language);

  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: options.dateStyle ?? "medium",
      timeZone,
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function parseUserAgentSummary(userAgent: string): {
  browser: string;
  os: string;
  summary: string;
} {
  const ua = userAgent.trim();
  if (!ua || ua === "unknown") {
    return {
      browser: "Unknown browser",
      os: "Unknown device",
      summary: "Unknown browser / device",
    };
  }

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Microsoft Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua) && !/Chromium|Edg\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome|Chromium/i.test(ua)) browser = "Safari";
  else if (/node|supertest|axios|playwright/i.test(ua)) browser = "API / Test Client";

  let os = "Unknown OS";
  if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Windows NT/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  return { browser, os, summary: `${browser} on ${os}` };
}
