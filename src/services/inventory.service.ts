import prisma from "../models/prisma";

export interface InventoryInput {
  sku: string;
  product_name: string;
  quantity: number;
}

export interface InventoryRecord {
  id: number;
  sku: string;
  product_name: string;
  quantity: number;
  updatedAt: Date;
}

export async function upsertInventory(data: InventoryInput): Promise<InventoryRecord> {
  const record = await prisma.inventory.upsert({
    where: { sku: data.sku },
    update: {
      product_name: data.product_name,
      quantity: data.quantity,
    },
    create: {
      sku: data.sku,
      product_name: data.product_name,
      quantity: data.quantity,
    },
  });

  return record;
}

export async function getInventoryBySku(sku: string): Promise<InventoryRecord | null> {
  return prisma.inventory.findUnique({ where: { sku } });
}
