import { expect, it, vi } from "vitest";
import { GET } from "../app/api/usage/route";
import { load } from "../lib/load";
import { normalize } from "../lib/usage";
vi.mock("../lib/load", () => ({ load: vi.fn() }));
const row = {
  service: "edge",
  region: "west",
  date: "2026-01-02",
  requests: 5,
  errors: 1,
  cost_usd: 1,
  p95_ms: 5,
};
it("serves the requested service and period as JSON", async () => {
  vi.mocked(load).mockResolvedValue(
    normalize([row, { ...row, service: "batch", requests: 50 }]),
  );
  const res = await GET(
    new Request(
      "http://localhost/api/usage?service=edge&from=2026-01-02&to=2026-01-02",
    ),
  );
  expect(res.status).toBe(200);
  expect(await res.json()).toMatchObject({
    service: "edge",
    summary: { requests: 5, rate: 20 },
  });
});
it("distinguishes bad filters and unavailable input", async () => {
  vi.mocked(load).mockResolvedValue(normalize([row]));
  expect(
    (await GET(new Request("http://localhost/api/usage?service=missing")))
      .status,
  ).toBe(400);
  vi.mocked(load).mockRejectedValue(Error("read failed"));
  expect((await GET(new Request("http://localhost/api/usage"))).status).toBe(
    503,
  );
});
