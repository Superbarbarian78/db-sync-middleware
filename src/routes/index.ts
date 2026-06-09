import { Router } from "express";
import inventoryRoutes from "./inventory.routes";
import logRoutes from "./log.routes";

const router = Router();

router.use("/inventory", inventoryRoutes);
router.use("/logs", logRoutes);

export default router;
