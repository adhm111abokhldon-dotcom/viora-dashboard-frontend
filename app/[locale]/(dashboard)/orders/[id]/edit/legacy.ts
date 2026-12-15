"use server";
import { createHash, timingSafeEqual } from "node:crypto";

export async function saveLegacy(
  id: number,
  changes: { address?: string; adId?: number; isPaymentReceived?: boolean },
  password: string,
) {
  const token = process.env.LEGACY_ADMIN_TOKEN;
  const digest = process.env.LEGACY_OPERATOR_SHA256;
  if (!token || !digest || !/^[a-f0-9]{64}$/i.test(digest))
    return { error: "setup" } as const;
  if (
    typeof password !== "string" ||
    !password ||
    !timingSafeEqual(
      createHash("sha256").update(password).digest(),
      Buffer.from(digest, "hex"),
    )
  )
    return { error: "denied" } as const;
  if (
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    !changes ||
    typeof changes !== "object"
  )
    return { error: "invalid" } as const;
  const { address, adId, isPaymentReceived } = changes;
  if (
    (address !== undefined &&
      (typeof address !== "string" || !address.trim())) ||
    (adId !== undefined && (!Number.isSafeInteger(adId) || adId <= 0)) ||
    (isPaymentReceived !== undefined &&
      typeof isPaymentReceived !== "boolean") ||
    (address === undefined &&
      adId === undefined &&
      isPaymentReceived === undefined)
  )
    return { error: "invalid" } as const;
  const base = (
    process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api"
  ).replace(/\/+$/, "");
  try {
    const response = await fetch(base + "/orders/" + id + "/legacy-details", {
      method: "PATCH",
      redirect: "error",
      headers: {
        "content-type": "application/json",
        "x-legacy-admin-token": token,
      },
      body: JSON.stringify({ address, adId, isPaymentReceived }),
    });
    if (response.status === 403) return { error: "denied" } as const;
    const result = await response.json();
    if (!response.ok || result.id !== id)
      return {
        error: "invalid",
        message:
          response.status < 500 && typeof result.message === "string"
            ? result.message
            : undefined,
      } as const;
    return { error: null } as const;
  } catch {
    return { error: "invalid" } as const;
  }
}
