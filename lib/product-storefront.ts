export const categories = [
  "serum",
  "cream",
  "cleanser",
  "toner",
  "eye-care",
  "mask",
  "sunscreen",
  "mist",
  "exfoliant",
  "ampoule",
  "bundle",
  "other",
] as const;
export const concerns = [
  "acne-pores",
  "pigmentation",
  "anti-aging",
  "hydration",
  "glow",
] as const;
export const contentFields = [
  "name",
  "shortDescription",
  "description",
  "benefits",
  "ingredients",
  "howToUse",
  "seoTitle",
  "seoDescription",
] as const;
export type StoreMetadata = Partial<
  Record<`${(typeof contentFields)[number]}${"En" | "Ar"}`, string | null>
> & {
  discountPercentage?: number | null;
  category?: (typeof categories)[number] | null;
  skinConcerns?: Array<(typeof concerns)[number]>;
  isFeatured?: boolean;
  isBestSeller?: boolean;
  sortOrder?: number;
};

// Old catalog slugs may have display labels without being valid edit options.
type StoreKey = keyof typeof import("../messages/en.json").storeMeta;

export function storeLabel(
  t: { (key: StoreKey): string; has(key: StoreKey): boolean },
  slug: string,
) {
  const key = slug as StoreKey;
  return t.has(key) ? t(key) : slug.replaceAll("-", " ");
}

export function editableConcerns(values: readonly string[] = []) {
  return concerns.filter((c) => values.includes(c));
}

export function discountPreview(price: string, input: string) {
  if (input && !/^\d+$/.test(input)) return null;
  const percent = input === "" ? 0 : Number(input);
  if (!Number.isInteger(percent) || percent < 0 || percent > 100) return null;
  const regular = Math.round(Number(price) * 100);
  const final = Math.round((regular * (100 - percent)) / 100);
  return { percent, regular, final, saved: regular - final };
}

export function discountChanges(
  product: StoreMetadata | undefined,
  input: string,
) {
  if (product && input === String(product.discountPercentage ?? "")) return {};
  return { discountPercentage: Number(input) || null };
}
