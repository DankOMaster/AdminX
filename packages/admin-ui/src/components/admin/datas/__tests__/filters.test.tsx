import { fireEvent, render, screen } from "@testing-library/react";
import { defineEntity } from "adminxjs/entities";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FilterBar } from "../filters";

const events = defineEntity({
  key: "events",
  fields: [
    { key: "startsAt", dbConfig: { type: "timestamp" } },
    { key: "seenAt", dbConfig: { type: "timestamptz" } },
  ],
});

/** Shows the filters, and types a value into one of its boxes. */
const enter = (label: string, value: string) => {
  const onChange = vi.fn();
  render(<FilterBar entity={events} filters={{}} onChange={onChange} />);
  const box = screen.getByLabelText(label);
  fireEvent.change(box, { target: { value } });
  fireEvent.blur(box);
  return onChange;
};

describe("filters by date and time", () => {
  beforeEach(() => {
    vi.stubEnv("TZ", "Asia/Kathmandu"); // 5:45 ahead of UTC
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("asks for a timestamp as it was entered, and shows it that way", () => {
    expect(enter("Starts at from", "2025-01-31T09:30")).toHaveBeenCalledWith({
      "starts_at[gte]": ["2025-01-31T09:30"],
    });
  });

  it("shows a timestamp filter from the URL as it is", () => {
    render(<FilterBar entity={events} filters={{ "starts_at[lte]": ["2025-01-31T09:30:00"] }} onChange={vi.fn()} />);
    expect(screen.getByLabelText("Starts at to")).toHaveValue("2025-01-31T09:30");
  });

  it("asks for a timestamptz in UTC, and shows it in the browser's time zone", () => {
    expect(enter("Seen at from", "2025-01-31T09:30")).toHaveBeenCalledWith({
      "seen_at[gte]": ["2025-01-31T03:45:00.000Z"],
    });
    render(<FilterBar entity={events} filters={{ "seen_at[lte]": ["2025-01-31T03:45:00.000Z"] }} onChange={vi.fn()} />);
    expect(screen.getAllByLabelText("Seen at to")[1]).toHaveValue("2025-01-31T09:30");
  });
});
