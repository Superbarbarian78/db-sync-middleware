import crypto from "crypto";

export function signPayload(payload: object, secret: string): string {
  const data = JSON.stringify(payload);
  return crypto.createHmac("sha256", secret).update(data, "utf8").digest("hex");
}

export function verifySignature(
  payload: object,
  secret: string,
  signature: string
): boolean {
  const expected = signPayload(payload, secret);
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}
