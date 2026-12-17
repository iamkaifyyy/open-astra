import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app";

describe("Express API", () => {
  it("returns version on GET /api/v1/status", async () => {
    const app = createApp();
    const res = await request(app).get("/api/v1/status");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ version: "7.13.1" });
  });

  it("returns runtime info on GET /api/v1/health", async () => {
    const app = createApp();
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body.runtime).toBe("node-express");
  });

  it("validates request body when DB is unavailable or body is invalid", async () => {
    const app = createApp();
    const res = await request(app)
      .post("/api/v1/organizations/org-1/passports")
      .send({ idShort: "" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("ValidationError");
  });
});
