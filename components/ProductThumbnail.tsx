"use client";

import Image from "next/image";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ImageOff } from "lucide-react";
import type { OrderItem, Product, ProductListResponse } from "@/lib/api";
import { cn } from "@/lib/utils";

export function productImages(images: Product["images"] = []) {
  return images
    .map((image, index) => typeof image === "string"
      ? { url: image, main: false, order: index }
      : { url: image?.url, main: image?.type === "main", order: image?.sortOrder ?? index })
    .sort((a, b) => Number(b.main) - Number(a.main) || a.order - b.order)
    .map(({ url }) => url?.trim())
    .filter((url): url is string => Boolean(url && /^(https?:\/\/|\/(?!\/)|data:image\/)/i.test(url)));
}

// Reuse previously visited catalog pages without requesting each product.
export function useCachedImages() {
  const client = useQueryClient();
  const cache = new Map<number, string[]>();
  function add(product: Product) {
    const urls = productImages(product.images);
    if (urls.length) cache.set(product.id, urls);
  }
  for (const [, data] of client.getQueriesData<ProductListResponse | Product[]>({ queryKey: ["products"] })) {
    (Array.isArray(data) ? data : data?.data)?.forEach(add);
  }
  for (const [, product] of client.getQueriesData<Product>({ queryKey: ["product"] })) {
    if (product) add(product);
  }
  return (item: OrderItem) => [
    ...productImages(item.productImageUrl ? [item.productImageUrl] : []),
    ...productImages(item.product?.images),
    ...(cache.get(item.productId) ?? []),
  ];
}

export function ProductThumbnail({ urls, className }: { urls: string[]; className?: string }) {
  const [failed, setFailed] = useState<string[]>([]);
  const src = urls.find((url) => !failed.includes(url));
  return (
    <span aria-hidden className={cn("relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg border bg-muted text-muted-foreground", className)}>
      {src ? (
        <Image key={src} unoptimized fill alt="" src={src} className="object-cover"
          onError={() => setFailed((old) => [...old, src])} />
      ) : <ImageOff className="size-4" />}
    </span>
  );
}
