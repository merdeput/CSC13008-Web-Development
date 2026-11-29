import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "./app.js";

describe("GET /api/health", () => {
  it("returns 200 when the database query succeeds", async () => {
    const pool = { query: vi.fn().mockResolvedValue({ rows: [{ "?column?": 1 }] }) };
    const response = await request(createApp(pool as never)).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok", database: "connected" });
  });

  it("returns 503 without exposing database details when the query fails", async () => {
    const pool = { query: vi.fn().mockRejectedValue(new Error("private connection string")) };
    const response = await request(createApp(pool as never)).get("/api/health");
    expect(response.status).toBe(503);
    expect(response.text).not.toContain("private connection string");
  });
});

describe("GET /api/media", () => {
  it("fetches only variants with the ngrok header and serves JPEG bytes", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(Buffer.from("jpeg"), { headers: { "content-type": "image/jpeg" } }));
    try {
      const app = createApp({ query: vi.fn() } as never, { mediaBaseUrl: "https://media.example", variantsBucket: "variants" });
      const key = "photos/4f28cd04-7f81-473f-bd78-4642814958da/variants/5ce34b24-6c5b-43bb-996f-05365a1b700c-320.jpg";
      const result = await request(app).get(`/api/media/${key}`);
      expect(result.status).toBe(200);
      expect(result.headers["content-type"]).toMatch(/image\/jpeg/);
      expect(fetchMock).toHaveBeenCalledWith(`https://media.example/variants/${key}`, expect.objectContaining({ headers: { "ngrok-skip-browser-warning": "true" } }));
      expect((await request(app).get("/api/media/photo-originals/secret.jpg")).status).toBe(404);
    } finally { fetchMock.mockRestore(); }
  });
});
