import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { defineEntity } from "@/entities";
import { createSchema, serve } from "./harness";

const SaleEntity = defineEntity({
  key: "sales",
  fields: [
    { key: "shop", dbConfig: { type: "varchar" } },
    { key: "soldAt", dbConfig: { type: "timestamptz" } },
    { key: "printedAt", dbConfig: { type: "timestamp" } },
    { key: "bookedOn", dbConfig: { type: "date" } },
  ],
});

let database: Awaited<ReturnType<typeof createSchema>>;
let app: Awaited<ReturnType<typeof serve>>;

beforeAll(async () => {
  database = await createSchema("-c TimeZone=UTC");
  app = await serve(database.pool, { entities: [SaleEntity] });
  const sales = {
    kathmandu: ["2026-01-10T20:00:00Z"],
    // The clocks in London go forward on 2026-03-29 and back on 2026-10-25, both at 01:00 UTC.
    london: ["2026-03-28T23:30:00Z", "2026-03-29T23:30:00Z", "2026-10-24T23:30:00Z", "2026-10-25T23:30:00Z"],
  };
  for (const [shop, times] of Object.entries(sales)) {
    for (const time of times) {
      const sale = { shop, sold_at: time, printed_at: "2026-01-10T20:00:00", booked_on: "2026-01-10" };
      expect((await app.post("/api/sales", sale)).status).toBe(201);
    }
  }
});

afterAll(async () => {
  await app?.close();
  await database?.close();
});

const daysOf = async (shop: string, column: string, timeZone?: string) => {
  const zone = timeZone ? `&timeZone=${timeZone}` : "";
  const { status, body } = await app.get(`/api/sales/aggregate?shop=${shop}&groupBy=${column}:day${zone}`);
  expect(status).toBe(200);
  return body.responseObject.groups.map(({ group, count }: any) => [group[column], count]);
};

describe("aggregate with a time zone", () => {
  it("counts a sale at 20:00 UTC for the next day in Kathmandu", async () => {
    expect(await daysOf("kathmandu", "sold_at")).toEqual([["2026-01-10", 1]]);
    expect(await daysOf("kathmandu", "sold_at", "Asia/Kathmandu")).toEqual([["2026-01-11", 1]]);
  });

  it("follows daylight saving time across both changes", async () => {
    expect(await daysOf("london", "sold_at", "Europe/London")).toEqual([
      ["2026-03-28", 1],
      ["2026-03-30", 1],
      ["2026-10-25", 2],
    ]);
  });

  it.each(["printed_at", "booked_on"])("leaves %s, which has no time zone, as it is", async (column) => {
    expect(await daysOf("kathmandu", column, "Pacific/Kiritimati")).toEqual([["2026-01-10", 1]]);
  });

  it("groups by month in the time zone over MCP", async () => {
    const client = new Client({ name: "time-zone-test", version: "1.0.0" });
    await client.connect(new StreamableHTTPClientTransport(new URL(`${app.baseUrl}/mcp`)));
    const result = await client.callTool({
      name: "sales_aggregate",
      arguments: { groupBy: [{ column: "sold_at", interval: "month" }], timeZone: "Europe/London" },
    });
    await client.close();
    const [{ text }] = result.content as Array<{ text: string }>;
    expect(JSON.parse(text).groups.map(({ group, count }: any) => [group.sold_at, count])).toEqual([
      ["2026-01-01", 1],
      ["2026-03-01", 2],
      ["2026-10-01", 2],
    ]);
  });
});
