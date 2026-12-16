import { describe, expect, it } from "vitest";
import app from "../src/worker";

describe("worker", () => {
  it("returns a deterministic health response", async () => {
    const response = await app.request(
      "http://localhost/api/health",
      undefined,
      { APP_TIMEZONE: "America/Detroit" }
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "ok",
      timezone: "America/Detroit"
    });
  });

  it("returns JSON 404s for unknown API routes", async () => {
    const response = await app.request(
      "http://localhost/api/missing",
      undefined,
      { APP_TIMEZONE: "America/Detroit" }
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Not found" });
  });
});
