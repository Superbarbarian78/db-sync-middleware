import { Router, Request, Response } from "express";
import { validateInventory } from "../middleware/validateInventory";
import { upsertInventory } from "../services/inventory.service";
import { syncService } from "../services/sync.service";

const router = Router();

router.post("/", validateInventory, async (req: Request, res: Response) => {
  try {
    const { sku, product_name, quantity } = req.body;
    const record = await upsertInventory({ sku, product_name, quantity });

    syncService.notify(record.sku).catch((err) => {
      console.error("[InventoryRoutes] Sync notification failed:", err);
    });

    res.status(201).json({ success: true, data: record });
  } catch (error) {
    console.error("[InventoryRoutes] Error creating inventory:", error);
    res.status(500).json({ success: false, error: "InternalServerError", message: "Failed to update inventory" });
  }
});

export default router;
