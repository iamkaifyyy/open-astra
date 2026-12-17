import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app";

describe("Express API", () => {
  it("returns API index on GET / and GET /api/v1", async () => {
    const app = createApp();
    for (const path of ["/", "/api/v1"]) {
      const res = await request(app).get(path);
      expect(res.status).toBe(200);
      expect(res.body.service).toBe("open-astra-api");
      expect(res.body.endpoints.organizations).toBe("/api/v1/organizations");
      expect(res.body.endpoints.publicPassport).toBe("/api/v1/p/:permalink");
    }
  });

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

  it("returns 404 NotFound JSON for unknown routes", async () => {
    const app = createApp();
    const res = await request(app).get("/api/v1/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("NotFound");
  });

  it("validates passport creation and update payloads", async () => {
    const app = createApp();
    const createRes = await request(app)
      .post("/api/v1/organizations/org-1/passports")
      .send({ idShort: "" });
    expect(createRes.status).toBe(400);
    expect(createRes.body.error).toBe("ValidationError");

    const updateRes = await request(app)
      .patch("/api/v1/organizations/org-1/passports/p-1")
      .send({});
    expect(updateRes.status).toBe(400);
    expect(updateRes.body.error).toBe("ValidationError");
  });

  it("validates template creation and update payloads", async () => {
    const app = createApp();
    const createRes = await request(app)
      .post("/api/v1/organizations/org-1/templates")
      .send({ idShort: "" });
    expect(createRes.status).toBe(400);
    expect(createRes.body.error).toBe("ValidationError");

    const updateRes = await request(app)
      .patch("/api/v1/organizations/org-1/templates/t-1")
      .send({});
    expect(updateRes.status).toBe(400);
    expect(updateRes.body.error).toBe("ValidationError");
  });

  it("validates permalink creation and update payloads", async () => {
    const app = createApp();
    const createRes = await request(app)
      .post("/api/v1/organizations/org-1/permalinks")
      .send({ passportId: "not-a-uuid" });
    expect(createRes.status).toBe(400);
    expect(createRes.body.error).toBe("ValidationError");

    const updateRes = await request(app)
      .patch("/api/v1/organizations/org-1/permalinks/pl-1")
      .send({});
    expect(updateRes.status).toBe(400);
    expect(updateRes.body.error).toBe("ValidationError");
  });
});
