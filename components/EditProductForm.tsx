"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormInput } from "@/components/SearchChoice";
import ProductGalleryEditor from "@/components/ProductGalleryEditor";
import {
  galleryChanges,
  savedGallery,
  type GalleryImage,
} from "@/lib/product-gallery";
import { Package, Save, Tags } from "lucide-react";
import StorefrontFields from "./StorefrontFields";
import {
  discountChanges,
  discountPreview,
  type StoreMetadata,
} from "@/lib/product-storefront";
import type { Product } from "@/lib/api";
import { createProduct, updateProduct } from "@/lib/api";
import { useRouter } from "@/i18n/navigation";
import { invalidateProducts } from "@/lib/invalidate";
import { useAppToast } from "@/lib/toast";

export default function EditProductForm({ product }: { product?: Product }) {
  const t = useTranslations("productEditor");
  const meta = useTranslations("storeMeta");
  const [storeChanges, setStoreChanges] = useState<StoreMetadata>({});
  const products = useTranslations("products");
  const tc = useTranslations("common");
  const queryClient = useQueryClient();
  const router = useRouter();
  const toast = useAppToast();
  const [original] = useState(() => savedGallery(product?.images ?? []));
  const [images, setImages] = useState<GalleryImage[]>(original);
  const { files, images: imageUpdates } = galleryChanges(original, images);
  const changed = Object.keys(imageUpdates).length > 0;
  const [name, setName] = useState(product?.name ?? "");
  const [costPrice, setCostPrice] = useState(String(product?.costPrice ?? ""));
  const [editedQuantity, setEditedQuantity] = useState<string>();
  const stockQuantity = editedQuantity ?? String(product?.stockQuantity ?? "");
  const [brand, setBrand] = useState(product?.brand ?? "");
  const [defaultSalePrice, setDefaultSalePrice] = useState(
    String(product?.defaultSalePrice ?? ""),
  );
  const [discount, setDiscount] = useState(
    String(product?.discountPercentage ?? ""),
  );
  const preview = discountPreview(defaultSalePrice, discount);
  const money = (value: number) => "$" + (value / 100).toFixed(2);
  const [size, setSize] = useState(
    product?.size === null || product?.size === undefined
      ? ""
      : String(product?.size),
  );
  const [sizeUnit, setSizeUnit] = useState(product?.sizeUnit ?? "");
  const [isVisible, setIsVisible] = useState(product?.isVisible ?? false);

  const mutation = useMutation({
    mutationFn: () => {
      const fields = {
        ...storeChanges,
        ...discountChanges(product, discount),
        name: name.trim(),
        costPrice: Number(costPrice),
        defaultSalePrice: Number(defaultSalePrice),
        brand: brand.trim() || null,
        size: size === "" ? null : Number(size),
        sizeUnit: sizeUnit.trim() || null,
        isVisible,
      };
      const gallery = changed ? { images: imageUpdates } : {};
      const quantity = { stockQuantity: Number(stockQuantity) };
      if (!product) {
        return createProduct(
          { product: { ...fields, ...quantity }, ...gallery },
          files,
        );
      }
      return updateProduct(
        product.slug,
        {
          product: {
            ...fields,
            ...(editedQuantity === undefined ? {} : quantity),
          },
          ...gallery,
        },
        files,
      );
    },
    onSuccess: async () => {
      toast.success(product ? "productUpdated" : "productCreated");
      await invalidateProducts(queryClient, changed);
      router.push("/products");
    },
    onError: (error) =>
      toast.error(error, product ? "updateProduct" : "createProduct"),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (preview && !mutation.isPending && name.trim()) mutation.mutate();
  }

  const busy = mutation.isPending;

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-7xl space-y-4 [&_input]:scroll-mt-36 [&_textarea]:scroll-mt-36"
    >
      <div className="sticky top-14 z-10 -mt-2 flex flex-wrap items-center justify-between gap-2 border-b bg-background py-3">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            {product ? t("title") : products("add")}
          </h1>
          {product?.productNumber && (
            <bdi className="hidden text-sm font-medium text-muted-foreground sm:inline">
              {product.productNumber}
            </bdi>
          )}
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => router.push("/products")}
            disabled={busy}
          >
            {tc("cancel")}
          </Button>
          <Button type="submit" size="lg" disabled={busy || !name.trim()}>
            <Save />
            {busy ? tc("saving") : tc("save")}
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(21rem,1fr)]">
        <div className="min-w-0 space-y-4">
          <Card className="max-sm:[--card-spacing:0.75rem]">
            <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b">
              <CardTitle className="flex items-center gap-2 text-base">
                <Package className="size-4 text-muted-foreground" />
                {t("details")}
              </CardTitle>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  role="switch"
                  className="peer sr-only"
                  checked={isVisible}
                  onChange={(event) => setIsVisible(event.target.checked)}
                  disabled={busy}
                />
                <span
                  aria-hidden
                  className="flex h-5 w-9 items-center rounded-full bg-muted-foreground p-0.5 peer-checked:justify-end peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-disabled:opacity-50"
                >
                  <span className="size-4 rounded-full bg-white" />
                </span>
                {t("storeVisibility")}
              </label>
            </CardHeader>
            <CardContent className="grid min-w-0 grid-cols-2 gap-4">
              <FormInput
                label={meta("canonical")}
                fieldClass="col-span-full"
                className="h-10 font-medium"
                required
                maxLength={150}
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={busy}
              />
              <div className="col-span-full grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <FormInput
                  label={t("brand")}
                  fieldClass="max-sm:col-span-full"
                  className="h-10"
                  value={brand}
                  onChange={(event) => setBrand(event.target.value)}
                  disabled={busy}
                />
                <FormInput
                  label={t("size")}
                  className="h-10 tabular-nums"
                  type="number"
                  min="0"
                  step="0.01"
                  value={size}
                  onChange={(event) => setSize(event.target.value)}
                  disabled={busy}
                />
                <FormInput
                  label={t("sizeUnit")}
                  className="h-10"
                  value={sizeUnit}
                  onChange={(event) => setSizeUnit(event.target.value)}
                  disabled={busy}
                />
              </div>
            </CardContent>
          </Card>
          <Card className="max-sm:[--card-spacing:0.75rem]">
            <CardHeader className="flex items-center justify-between border-b">
              <CardTitle className="flex items-center gap-2 text-base">
                <Tags className="size-4 text-muted-foreground" />
                {t("pricingStock")}
              </CardTitle>
              <span className="text-xs font-medium text-muted-foreground">
                USD
              </span>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <FormInput
                label={t("costPrice")}
                className="h-10 tabular-nums"
                type="number"
                step="0.01"
                min="0"
                max="99999999.99"
                required
                value={costPrice}
                onChange={(event) => setCostPrice(event.target.value)}
                disabled={busy}
              />
              <FormInput
                label={t("defaultSalePrice")}
                className="h-10 tabular-nums"
                type="number"
                step="0.01"
                min="0"
                max="99999999.99"
                required
                value={defaultSalePrice}
                onChange={(event) => setDefaultSalePrice(event.target.value)}
                disabled={busy}
              />
              <FormInput
                label={t("discount")}
                type="number"
                min="0"
                max="100"
                step="1"
                value={discount}
                disabled={busy}
                onChange={(e) => setDiscount(e.target.value)}
              />
              <div aria-live="polite" className="self-center text-sm">
                {!preview ? (
                  t("invalidDiscount")
                ) : preview.percent && defaultSalePrice ? (
                  <>
                    <p>
                      {t("storePrice")}{" "}
                      <bdi>
                        {money(preview.regular)} − {preview.percent}% →{" "}
                        <strong>{money(preview.final)}</strong>
                      </bdi>
                    </p>
                    <p>
                      {t("savings")} <bdi>{money(preview.saved)}</bdi>
                    </p>
                  </>
                ) : (
                  t("noDiscount")
                )}
              </div>
              <FormInput
                label={t("availableQuantity")}
                fieldClass="max-sm:col-span-full"
                className="h-10 tabular-nums"
                type="number"
                min="0"
                max="2147483647"
                step="1"
                required
                value={stockQuantity}
                onChange={(event) => setEditedQuantity(event.target.value)}
                disabled={busy}
              />
            </CardContent>
          </Card>
        </div>

        <ProductGalleryEditor
          images={images}
          onChange={setImages}
          disabled={busy}
          removed={imageUpdates.deleteIds?.length ?? 0}
          reset={changed ? () => setImages(original) : undefined}
        />
      </div>
      <StorefrontFields
        value={{ ...product, ...storeChanges }}
        disabled={busy}
        onChange={(patch) => setStoreChanges((prev) => ({ ...prev, ...patch }))}
      />
    </form>
  );
}
