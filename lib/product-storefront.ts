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
  category?: (typeof categories)[number] | null;
  skinConcerns?: Array<(typeof concerns)[number]>;
  isFeatured?: boolean;
  isBestSeller?: boolean;
  sortOrder?: number;
};
