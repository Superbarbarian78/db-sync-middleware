import dotenv from "dotenv";
dotenv.config();

import app from "./app";
import prisma from "./models/prisma";

const PORT = parseInt(process.env.PORT || "3000", 10);

async function main(): Promise<void> {
  await prisma.$connect();
  console.log("[Server] Connected to database");

  app.listen(PORT, () => {
    console.log(`[Server] Running on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error("[Server] Failed to start:", err);
  process.exit(1);
});
