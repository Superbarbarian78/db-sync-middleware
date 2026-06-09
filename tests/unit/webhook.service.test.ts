import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { sendWebhook, WebhookPayload } from "../../src/services/webhook.service";
import { signPayload } from "../../src/utils/signer";

jest.mock("../../src/models/prisma", () => ({
  syncLog: {
    create: jest.fn().mockResolvedValue({ id: 1 }),
  },
}));

const mock = new MockAdapter(axios);
const WEBHOOK_URL = "https://webhook.site/test";
const SECRET = "test-secret";

const samplePayload: WebhookPayload = {
  event: "inventory.updated",
  sku: "TEST-001",
  product_name: "Test Product",
  quantity: 10,
  updatedAt: "2026-06-09T12:00:00.000Z",
  timestamp: 1717958400000,
};

function getMockCreate(): jest.Mock {
  return (jest.requireMock("../../src/models/prisma") as any).syncLog.create;
}

beforeEach(() => {
  mock.reset();
  jest.clearAllMocks();
  process.env.WEBHOOK_URL = WEBHOOK_URL;
  process.env.WEBHOOK_SECRET = SECRET;
});

describe("WebhookService", () => {
  describe("sendWebhook", () => {
    it("sends a signed payload and logs SUCCESS on 2xx", async () => {
      mock.onPost(WEBHOOK_URL).reply(200, { ok: true });

      await sendWebhook(samplePayload);

      const expectedSig = signPayload(samplePayload, SECRET);
      const request = mock.history.post[0];
      expect(request).toBeDefined();
      expect(request.headers?.["X-Webhook-Signature"]).toBe(expectedSig);
      expect(request.headers?.["Content-Type"]).toBe("application/json");
      expect(JSON.parse(request.data)).toMatchObject(samplePayload);
      expect(getMockCreate()).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: "SUCCESS", sku: "TEST-001" }),
        })
      );
    });

    it("retries up to 3 times on failure and finally logs FAILED", async () => {
      mock.onPost(WEBHOOK_URL).reply(500);

      await sendWebhook(samplePayload);

      expect(mock.history.post.length).toBe(3);
      const createCalls = getMockCreate().mock.calls;
      const failedCalls = createCalls.filter((args: unknown[]) => (args[0] as any).data.status === "FAILED");
      expect(failedCalls.length).toBe(1);
    }, 30000);

    it("logs RETRY on intermediate failures", async () => {
      mock.onPost(WEBHOOK_URL).reply(500);

      await sendWebhook(samplePayload);

      const createCalls = getMockCreate().mock.calls;
      const retryCalls = createCalls.filter((args: unknown[]) => (args[0] as any).data.status === "RETRY");
      expect(retryCalls.length).toBe(2);
    }, 30000);

    it("handles network timeout errors gracefully", async () => {
      mock.onPost(WEBHOOK_URL).networkError();

      await sendWebhook(samplePayload);

      expect(mock.history.post.length).toBe(3);
      const createCalls = getMockCreate().mock.calls;
      const failedCalls = createCalls.filter((args: unknown[]) => (args[0] as any).data.status === "FAILED");
      expect(failedCalls.length).toBe(1);
      expect((failedCalls[0][0] as any).data.error).toContain("Network Error");
    }, 30000);

    it("sends correct headers including X-Webhook-Signature", async () => {
      mock.onPost(WEBHOOK_URL).reply(200);

      await sendWebhook(samplePayload);

      const request = mock.history.post[0];
      expect(request.headers?.["X-Webhook-Signature"]).toBeDefined();
      expect(request.headers?.["Content-Type"]).toBe("application/json");
    });
  });
});
