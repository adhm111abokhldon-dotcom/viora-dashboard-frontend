"use client";

import Image from "next/image";
import { useState } from "react";
import { ImageOff } from "lucide-react";
import type { OrderItem, Product } from "@/lib/api";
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

export function orderImages(item: OrderItem) {
  return productImages(item.productImageUrl ? [item.productImageUrl] : []);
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
