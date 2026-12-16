import type { Product, ProductImage, ProductUpdateInput } from "./api";

export type GalleryImage = ProductImage & {
  key: string;
  file?: File;
};

export function savedGallery(images: Product["images"]): GalleryImage[] {
  return images
    .map((image, index) => ({
      ...(typeof image === "string" ? { url: image } : image),
      key: "saved-" + index,
    }))
    .sort(
      (a, b) =>
        Number(b.type === "main") - Number(a.type === "main") ||
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
        (a.id ?? 0) - (b.id ?? 0),
    );
}

export function galleryChanges(
  original: GalleryImage[],
  current: GalleryImage[],
) {
  const files: File[] = [];
  const images: NonNullable<ProductUpdateInput["images"]> = {};
  if (
    original.length === current.length &&
    current.every((item, i) => item === original[i])
  ) {
    return { files, images };
  }
  const retained = new Set(
    current.filter((item) => !item.file).map((item) => item.id),
  );
  const removed = original.flatMap((item) =>
    item.id !== undefined && !retained.has(item.id) ? [item.id] : [],
  );
  if (removed.length) images.deleteIds = removed;
  current.forEach((item, sortOrder) => {
    const type =
      sortOrder === 0
        ? "main"
        : item.type === "feedback"
          ? "feedback"
          : "detail";
    if (item.file) {
      const fileIndex = files.push(item.file) - 1;
      (images.additions ??= []).push({ fileIndex, type, sortOrder });
    } else if (
      item.id !== undefined &&
      (item.sortOrder !== sortOrder || item.type !== type)
    ) {
      (images.updates ??= []).push({ id: item.id, type, sortOrder });
    }
  });
  return { files, images };
}
