import axios, { AxiosError } from "axios";
import prisma from "../models/prisma";
import { signPayload } from "../utils/signer";

function getWebhookSecret(): string {
  return process.env.WEBHOOK_SECRET || "default-secret";
}
function getWebhookUrl(): string {
  return process.env.WEBHOOK_URL || "";
}

export interface WebhookPayload {
  event: string;
  sku: string;
  product_name: string;
  quantity: number;
  updatedAt: string;
  timestamp: number;
}

export interface SyncLogEntry {
  id: number;
  sku: string;
  status: string;
  attempt: number;
  responseCode: number | null;
  error: string | null;
  createdAt: Date;
}

const DELAYS_MS = [2000, 4000, 8000];

async function logAttempt(
  sku: string,
  status: string,
  attempt: number,
  payload: string,
  signature: string,
  responseCode: number | null,
  error: string | null
): Promise<void> {
  await prisma.syncLog.create({
    data: { sku, eventType: "inventory.updated", status, attempt, maxAttempts: 3, payload, signature, responseCode, error },
  });
}

export async function sendWebhook(payload: WebhookPayload): Promise<void> {
  const secret = getWebhookSecret();
  const webhookUrl = getWebhookUrl();
  const signature = signPayload(payload, secret);
  const payloadStr = JSON.stringify(payload);

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await axios.post(webhookUrl, payload, {
        headers: {
          "Content-Type": "application/json",
          "X-Webhook-Signature": signature,
        },
        timeout: 10000,
      });

      await logAttempt(payload.sku, "SUCCESS", attempt, payloadStr, signature, response.status, null);
      return;
    } catch (error: unknown) {
      let responseCode: number | null = null;
      let errorMessage: string;

      if (error instanceof AxiosError) {
        responseCode = error.response?.status ?? null;
        errorMessage = error.message;
        if (error.code === "ECONNABORTED") {
          errorMessage = "Request timeout";
        }
      } else if (error instanceof Error) {
        errorMessage = error.message;
      } else {
        errorMessage = "Unknown error";
      }

      if (attempt < 3) {
        await logAttempt(payload.sku, "RETRY", attempt, payloadStr, signature, responseCode, errorMessage);
        await new Promise((resolve) => setTimeout(resolve, DELAYS_MS[attempt - 1]));
      } else {
        await logAttempt(payload.sku, "FAILED", attempt, payloadStr, signature, responseCode, errorMessage);
      }
    }
  }
}
