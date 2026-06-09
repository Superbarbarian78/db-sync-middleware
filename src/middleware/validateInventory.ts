import { Request, Response, NextFunction } from "express";

interface ValidationError {
  field: string;
  message: string;
}

export function validateInventory(req: Request, res: Response, next: NextFunction): void {
  const errors: ValidationError[] = [];
  const { sku, product_name, quantity } = req.body;

  if (!sku || typeof sku !== "string" || sku.trim().length === 0) {
    errors.push({ field: "sku", message: "SKU is required and must be a non-empty string" });
  } else if (sku.length > 100) {
    errors.push({ field: "sku", message: "SKU must be at most 100 characters" });
  }

  if (!product_name || typeof product_name !== "string" || product_name.trim().length === 0) {
    errors.push({ field: "product_name", message: "Product name is required and must be a non-empty string" });
  } else if (product_name.length > 255) {
    errors.push({ field: "product_name", message: "Product name must be at most 255 characters" });
  }

  if (quantity === undefined || quantity === null) {
    errors.push({ field: "quantity", message: "Quantity is required" });
  } else if (!Number.isInteger(quantity)) {
    errors.push({ field: "quantity", message: "Quantity must be an integer" });
  } else if (quantity < 0) {
    errors.push({ field: "quantity", message: "Quantity must be a non-negative integer" });
  }

  if (errors.length > 0) {
    res.status(400).json({ success: false, error: "ValidationError", details: errors });
    return;
  }

  next();
}
