import { Request, Response, NextFunction } from "express";
import { Prisma } from "@prisma/client";

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error("[ErrorHandler]", err);

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      res.status(409).json({ success: false, error: "Conflict", message: "A record with this unique field already exists" });
      return;
    }
    if (err.code === "P2025") {
      res.status(404).json({ success: false, error: "NotFound", message: "Record not found" });
      return;
    }
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    res.status(400).json({ success: false, error: "ValidationError", message: "Invalid data provided" });
    return;
  }

  res.status(500).json({ success: false, error: "InternalServerError", message: "An unexpected error occurred" });
}
