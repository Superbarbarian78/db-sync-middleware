import request from "supertest";
import app from "../../src/app";
import prisma from "../../src/models/prisma";
import { execSync } from "child_process";
import path from "path";
import fs from "fs";

const TEST_DB_PATH = path.join(__dirname, "..", "..", "prisma", "test.db");

beforeAll(async () => {
  process.env.DATABASE_URL = `file:${TEST_DB_PATH}`;
  process.env.WEBHOOK_URL = "http://127.0.0.1:1";
  process.env.WEBHOOK_SECRET = "test-secret";

  if (fs.existsSync(TEST_DB_PATH)) {
    fs.unlinkSync(TEST_DB_PATH);
  }

  execSync("npx prisma db push --skip-generate", {
    env: { ...process.env, DATABASE_URL: `file:${TEST_DB_PATH}` },
    cwd: path.join(__dirname, "..", ".."),
    stdio: "pipe",
  });
});

afterAll(async () => {
  await prisma.$disconnect();
  if (fs.existsSync(TEST_DB_PATH)) {
    fs.unlinkSync(TEST_DB_PATH);
  }
});

describe("POST /api/inventory", () => {
  it("creates a new inventory record and returns 201", async () => {
    const res = await request(app)
      .post("/api/inventory")
      .send({ sku: "INTEG-001", product_name: "Integration Product", quantity: 25 })
      .expect("Content-Type", /json/)
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.data.sku).toBe("INTEG-001");
    expect(res.body.data.product_name).toBe("Integration Product");
    expect(res.body.data.quantity).toBe(25);
    expect(res.body.data.id).toBeDefined();
  });

  it("upserts an existing SKU and returns 201", async () => {
    const res = await request(app)
      .post("/api/inventory")
      .send({ sku: "INTEG-001", product_name: "Integration Product Updated", quantity: 50 })
      .expect(201);

    expect(res.body.data.quantity).toBe(50);
    expect(res.body.data.product_name).toBe("Integration Product Updated");
  });

  it("returns 400 when SKU is missing", async () => {
    const res = await request(app)
      .post("/api/inventory")
      .send({ product_name: "No SKU", quantity: 10 })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe("ValidationError");
  });

  it("returns 400 when quantity is negative", async () => {
    const res = await request(app)
      .post("/api/inventory")
      .send({ sku: "NEG-001", product_name: "Negative Qty", quantity: -1 })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe("ValidationError");
  });

  it("returns 400 when quantity is not an integer", async () => {
    const res = await request(app)
      .post("/api/inventory")
      .send({ sku: "FLOAT-001", product_name: "Float Qty", quantity: 10.5 })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe("ValidationError");
  });

  it("returns 400 when product_name is missing", async () => {
    const res = await request(app)
      .post("/api/inventory")
      .send({ sku: "NO-NAME", quantity: 5 })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe("ValidationError");
  });
});

describe("GET /api/logs", () => {
  it("returns sync logs with pagination metadata", async () => {
    const res = await request(app)
      .get("/api/logs")
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta).toBeDefined();
    expect(res.body.meta.page).toBe(1);
    expect(res.body.meta.limit).toBe(20);
  });

  it("accepts page and limit query parameters", async () => {
    const res = await request(app)
      .get("/api/logs?page=1&limit=5")
      .expect(200);

    expect(res.body.meta.page).toBe(1);
    expect(res.body.meta.limit).toBe(5);
  });
});

describe("GET /health", () => {
  it("returns health check status", async () => {
    const res = await request(app)
      .get("/health")
      .expect(200);

    expect(res.body.status).toBe("ok");
    expect(res.body.timestamp).toBeDefined();
  });
});
