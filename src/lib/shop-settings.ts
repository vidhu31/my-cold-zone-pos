import { cache } from "react";
import { prisma } from "@/lib/db";

/**
 * Per-request memoized ShopSettings loader so layout + page share a single fast
 * read query instead of running duplicate upsert writes on every tab switch.
 */
export const getShopSettings = cache(async () => {
  const existing = await prisma.shopSettings.findUnique({
    where: { id: "default" },
  });
  if (existing) return existing;

  return prisma.shopSettings.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });
});
