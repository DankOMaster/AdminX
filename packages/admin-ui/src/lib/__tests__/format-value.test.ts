import { type IDbColumnType, defineEntity } from "adminxjs/entities";
import { afterEach, describe, expect, it, vi } from "vitest";

import { formatValue } from "@/lib/format-value";

const fieldOf = (type: IDbColumnType) =>
  defineEntity({ key: "things", fields: [{ key: "value", dbConfig: { type } }] }).fields[1];

/** How this machine's locale writes a time. */
const written = (value: Date, timeZone?: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone }).format(value);

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("formatValue", () => {
  it.each(["UTC", "Asia/Kathmandu", "America/New_York"])("shows a timestamp as it's stored, in %s", (zone) => {
    vi.stubEnv("TZ", zone);
    const field = fieldOf("timestamp");
    const stored = written(new Date("2025-01-31T09:30:00Z"), "UTC");
    expect(formatValue(field, "2025-01-31T09:30:00")).toBe(stored);
    expect(formatValue(field, "2025-01-31T09:30:00.123456")).toBe(stored);
    // New York's clocks skipped this time.
    expect(formatValue(field, "2024-03-10T02:30:00")).toBe(written(new Date("2024-03-10T02:30:00Z"), "UTC"));
  });

  it("shows a timestamptz in the reader's time zone", () => {
    const instant = "2025-01-31T09:30:00.000Z";
    expect(formatValue(fieldOf("timestamptz"), instant)).toBe(written(new Date(instant)));
  });

  it("shows a date as the same day everywhere", () => {
    const day = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });
    expect(formatValue(fieldOf("date"), "2025-01-31")).toBe(day.format(new Date("2025-01-31T00:00:00Z")));
  });

  it("shows what isn't a date as it is, and nothing for null", () => {
    expect(formatValue(fieldOf("timestamp"), "infinity")).toBe("infinity");
    expect(formatValue(fieldOf("timestamptz"), "infinity")).toBe("infinity");
    expect(formatValue(fieldOf("timestamp"), null)).toBe("");
  });
});
