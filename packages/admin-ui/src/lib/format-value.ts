import { type EntityField, isWallClock, takesTime, wallClockDate } from "@/lib/entity-form";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });
const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const wallClockFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

/**
 * A date in the reader's locale. Only an instant is converted to the reader's time zone: a date-only value is a calendar
 * day, and a timestamp has no time zone, so both are read and shown in UTC.
 */
const formatDate = (field: EntityField, value: string) => {
  if (isWallClock(field)) {
    const date = wallClockDate(value);
    return Number.isNaN(date.getTime()) ? value : wallClockFormat.format(date);
  }
  const dateOnly = !takesTime(field) && DATE_ONLY.test(value);
  const date = new Date(dateOnly ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return value;
  return dateOnly ? dateFormat.format(date) : dateTimeFormat.format(date);
};

/** An option's label, or the stored value if no option has it. */
const optionLabel = (field: EntityField, value: unknown) =>
  field.inputOptions.selectOptions?.find((option) => option.value === value)?.label ?? String(value);

/** A stored value as people read it: an option's label, a date in the reader's locale, and nothing for null. */
export const formatValue = (field: EntityField, value: unknown): string => {
  if (value === null || value === undefined) return "";
  const { type } = field.inputOptions;
  if (type === "multi-select" && Array.isArray(value)) {
    return value.map((choice) => optionLabel(field, choice)).join(", ");
  }
  if (type === "select") return optionLabel(field, value);
  if (type === "date" && typeof value === "string") return formatDate(field, value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};
