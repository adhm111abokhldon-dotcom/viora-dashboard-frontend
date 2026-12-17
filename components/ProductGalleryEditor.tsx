"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Images,
  Replace,
  RotateCcw,
  Star,
  Trash2,
} from "lucide-react";
import { ProductThumbnail, productImages } from "@/components/ProductThumbnail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldError } from "@/components/ui/field";
import type { GalleryImage } from "@/lib/product-gallery";

const formats = ["image/jpeg", "image/png", "image/webp"];

export default function ProductGalleryEditor({
  images,
  onChange,
  disabled,
  reset,
  removed,
}: {
  images: GalleryImage[];
  onChange: (images: GalleryImage[]) => void;
  disabled: boolean;
  reset?: () => void;
  removed: number;
}) {
  const t = useTranslations("productEditor");
  const input = useRef<HTMLInputElement>(null);
  const replacementInput = useRef<HTMLInputElement>(null);
  const replacementKey = useRef<string | null>(null);
  const previews = useRef(new Set<string>());
  const [error, setError] = useState("");
  const locked = images.some((image) => !image.file && !image.id);
  const busy = disabled || locked;
  const pending = images.filter((image) => image.file).length;

  useEffect(() => {
    const urls = previews.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    const urls = previews.current;
    for (const url of urls) {
      if (!images.some((image) => image.url === url)) {
        URL.revokeObjectURL(url);
        urls.delete(url);
      }
    }
  }, [images]);

  function select(files: File[], replace?: number) {
    if (busy || !files.length) return;
    if (
      pending +
        files.length -
        (replace !== undefined && images[replace].file ? 1 : 0) >
      10
    ) {
      setError(t("maxFiles"));
      return;
    }
    if (
      files.some(
        (file) =>
          !formats.includes(file.type) ||
          !file.size ||
          file.size > 5 * 1024 * 1024,
      )
    ) {
      setError(t("invalidImage"));
      return;
    }
    setError("");
    const additions = files.map((file) => {
      const url = URL.createObjectURL(file);
      previews.current.add(url);
      return { key: url, url, file };
    });
    if (replace === undefined) onChange([...images, ...additions]);
    else
      onChange(
        images.map((image, i) =>
          i === replace ? { ...image, ...additions[0] } : image,
        ),
      );
  }

  function move(from: number, to: number) {
    const next = [...images];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  }

  return (
    <Card className="min-w-0">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2 border-b">
        <CardTitle className="flex items-center gap-2 text-base">
          <Images className="size-4 text-muted-foreground" />
          {t("images")} ({images.length})
        </CardTitle>
        {reset && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => {
              setError("");
              reset();
            }}
          >
            <RotateCcw />
            {t("resetImages")}
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {images.length > 0 && (
          <ol className="grid gap-3 lg:max-h-[28rem] lg:overflow-y-auto lg:p-1">
            {images.map((image, index) => {
              const src = image.file ? image.url : productImages([image])[0];
              const label = t("imageNumber", { number: index + 1 });
              return (
                <li
                  key={image.key}
                  aria-label={label}
                  className="grid min-w-0 grid-cols-[5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 border-b pb-3 last:border-0 last:pb-0 sm:grid-cols-[6rem_minmax(0,1fr)] sm:first:grid-cols-[8rem_minmax(0,1fr)] lg:max-xl:first:grid-cols-[5rem_minmax(0,1fr)]"
                >
                  <div className="col-start-2 row-start-1 flex h-7 items-center justify-between gap-1">
                    {index === 0 ? (
                      <Badge>
                        <Star />
                        {t("mainImage")}
                      </Badge>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={(event) => {
                          move(index, 0);
                          event.currentTarget.closest("ol")?.scrollTo({ top: 0 });
                        }}
                      >
                        <Star />
                        {t("makeMain")}
                      </Button>
                    )}
                    <bdi
                      dir="ltr"
                      className="px-1 text-xs tabular-nums text-muted-foreground"
                    >
                      #{index + 1}
                    </bdi>
                  </div>
                  <a
                    href={src}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={t("previewImage", { number: index + 1 })}
                    className="col-start-1 row-span-2 row-start-1 block rounded-lg focus-visible:ring-2 focus-visible:ring-ring sm:row-span-3 sm:row-start-1"
                  >
                    <ProductThumbnail
                      urls={src ? [src] : []}
                      className="aspect-square h-auto w-full border-0 [&_img]:object-contain"
                    />
                  </a>
                  <div className="flex min-w-0 items-center gap-2 text-xs">
                    {image.file && (
                      <Badge variant="secondary">{t("newImage")}</Badge>
                    )}
                    <bdi className="truncate" title={image.file?.name}>
                      {image.file?.name ?? t("existingImage")}
                    </bdi>
                  </div>
                  <div className="max-sm:col-span-full flex flex-wrap items-center gap-1.5 max-sm:[&_button]:h-10 max-sm:[&_button]:min-w-10">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={busy || index === 0}
                      title={t("earlier")}
                      aria-label={t("earlier")}
                      onClick={() => move(index, index - 1)}
                    >
                      <ArrowLeft className="rtl:rotate-180" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={busy || index === images.length - 1}
                      title={t("later")}
                      aria-label={t("later")}
                      onClick={() => move(index, index + 1)}
                    >
                      <ArrowRight className="rtl:rotate-180" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy}
                      onClick={() => {
                        replacementKey.current = image.key;
                        replacementInput.current?.click();
                      }}
                    >
                      <Replace />
                      {t("replaceImage")}
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      className="ms-auto"
                      size="icon"
                      disabled={busy}
                      title={t("deleteImage")}
                      aria-label={t("deleteImage")}
                      onClick={() => {
                        setError("");
                        onChange(images.filter((item) => item !== image));
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <input
          ref={replacementInput}
          type="file"
          hidden
          disabled={busy}
          accept={formats.join(",")}
          onChange={(event) => {
            const index = images.findIndex(
              (image) => image.key === replacementKey.current,
            );
            if (index >= 0) select(Array.from(event.target.files ?? []), index);
            event.target.value = "";
          }}
        />
        <input
          ref={input}
          type="file"
          hidden
          multiple
          disabled={busy}
          accept={formats.join(",")}
          onChange={(event) => {
            select(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          className="h-auto w-full flex-col gap-2 border-dashed bg-muted px-3 py-4 whitespace-normal"
          onClick={() => input.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            select(Array.from(event.dataTransfer.files));
          }}
        >
          <span className="flex items-center gap-2">
            <ImagePlus />
            {t("uploadImages")}
          </span>
          <span className="text-xs font-normal text-muted-foreground">
            {t("imageHint")}
          </span>
        </Button>
        {locked && <FieldError>{t("missingImageId")}</FieldError>}
        {error && <FieldError>{error}</FieldError>}
        <div aria-live="polite" className="text-xs text-muted-foreground">
          {reset && (pending || removed)
            ? t("pendingImages", { pending, removed })
            : t("galleryHint")}
        </div>
      </CardContent>
    </Card>
  );
}
