import prisma from "../models/prisma";
import { sendWebhook, WebhookPayload } from "./webhook.service";

class SyncService {
  private pendingNotify = new Map<string, NodeJS.Timeout>();

  async notify(sku: string): Promise<void> {
    if (this.pendingNotify.has(sku)) {
      clearTimeout(this.pendingNotify.get(sku)!);
    }

    this.pendingNotify.set(
      sku,
      setTimeout(async () => {
        this.pendingNotify.delete(sku);
        try {
          const record = await prisma.inventory.findUnique({ where: { sku } });
          if (!record) return;

          const payload: WebhookPayload = {
            event: "inventory.updated",
            sku: record.sku,
            product_name: record.product_name,
            quantity: record.quantity,
            updatedAt: record.updatedAt.toISOString(),
            timestamp: Date.now(),
          };

          await sendWebhook(payload);
        } catch (error) {
          console.error(`[SyncService] Error processing SKU ${sku}:`, error);
        }
      }, 300)
    );
  }
}

export const syncService = new SyncService();
