import { syncService } from "../../src/services/sync.service";
import type { PrismaClient } from "@prisma/client";

jest.mock("../../src/models/prisma", () => ({
  inventory: {
    findUnique: jest.fn(),
  },
}));

const mockSendWebhook = jest.fn().mockResolvedValue(undefined);

jest.mock("../../src/services/webhook.service", () => ({
  sendWebhook: (...args: unknown[]) => mockSendWebhook(...args),
}));

const mockPrisma = jest.requireMock<{ inventory: { findUnique: jest.Mock } }>("../../src/models/prisma");

jest.useFakeTimers();

describe("SyncService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.clearAllTimers();
  });

  it("fetches inventory record and calls sendWebhook with correct payload", async () => {
    const mockRecord = {
      sku: "TEST-001",
      product_name: "Test Product",
      quantity: 15,
      updatedAt: new Date("2026-06-09T12:00:00.000Z"),
    };
    mockPrisma.inventory.findUnique.mockResolvedValue(mockRecord);

    syncService.notify("TEST-001");
    jest.advanceTimersByTime(300);
    await Promise.resolve();

    expect(mockPrisma.inventory.findUnique).toHaveBeenCalledWith({ where: { sku: "TEST-001" } });
    expect(mockSendWebhook).toHaveBeenCalledWith(
      expect.objectContaining({
        event: "inventory.updated",
        sku: "TEST-001",
        product_name: "Test Product",
        quantity: 15,
      })
    );
  });

  it("debounces rapid notifications for the same SKU", async () => {
    mockPrisma.inventory.findUnique.mockResolvedValue({
      sku: "TEST-001",
      product_name: "Test",
      quantity: 20,
      updatedAt: new Date(),
    });

    syncService.notify("TEST-001");
    syncService.notify("TEST-001");
    syncService.notify("TEST-001");
    jest.advanceTimersByTime(300);
    await Promise.resolve();

    expect(mockSendWebhook).toHaveBeenCalledTimes(1);
  });

  it("processes different SKUs independently", async () => {
    mockPrisma.inventory.findUnique.mockImplementation(
      ({ where: { sku } }: { where: { sku: string } }) =>
        Promise.resolve({
          sku,
          product_name: `Product ${sku}`,
          quantity: 10,
          updatedAt: new Date(),
        })
    );

    syncService.notify("SKU-001");
    syncService.notify("SKU-002");
    jest.advanceTimersByTime(300);
    await Promise.resolve();

    expect(mockSendWebhook).toHaveBeenCalledTimes(2);
  });

  it("does nothing when inventory record is not found", async () => {
    mockPrisma.inventory.findUnique.mockResolvedValue(null);

    syncService.notify("MISSING-SKU");
    jest.advanceTimersByTime(300);
    await Promise.resolve();

    expect(mockSendWebhook).not.toHaveBeenCalled();
  });
});
