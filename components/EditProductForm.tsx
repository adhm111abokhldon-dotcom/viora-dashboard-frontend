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
import PageHeader from "@/components/PageHeader";
import type { Product, ProductUpdateInput } from "@/lib/api";
import { updateProduct } from "@/lib/api";
import { useRouter } from "@/i18n/navigation";
import { useAppToast } from "@/lib/toast";

export default function EditProductForm({ product }: { product: Product }) {
  const t = useTranslations("productEditor");
  const tc = useTranslations("common");
  const queryClient = useQueryClient();
  const router = useRouter();
  const toast = useAppToast();
  const [original] = useState(() => savedGallery(product.images));
  const [images, setImages] = useState<GalleryImage[]>(original);
  const { files, images: imageUpdates } = galleryChanges(original, images);
  const changed = Object.keys(imageUpdates).length > 0;
  const [name, setName] = useState(product.name);
  const [editedQuantity, setEditedQuantity] = useState<string>();
  const stockQuantity = editedQuantity ?? String(product.stockQuantity ?? "");
  const [brand, setBrand] = useState(product.brand ?? "");
  const [defaultSalePrice, setDefaultSalePrice] = useState(
    String(product.defaultSalePrice),
  );
  const [shortDescription, setShortDescription] = useState(
    product.shortDescription ?? "",
  );
  const [description, setDescription] = useState(product.description ?? "");
  const [benefits, setBenefits] = useState(product.benefits ?? "");
  const [ingredients, setIngredients] = useState(product.ingredients ?? "");
  const [howToUse, setHowToUse] = useState(product.howToUse ?? "");
  const [size, setSize] = useState(
    product.size === null || product.size === undefined
      ? ""
      : String(product.size),
  );
  const [sizeUnit, setSizeUnit] = useState(product.sizeUnit ?? "");
  const [isVisible, setIsVisible] = useState(product.isVisible ?? false);

  const mutation = useMutation({
    mutationFn: (input: { data: ProductUpdateInput; files: File[] }) =>
      updateProduct(product.slug, input.data, input.files),
    onSuccess: async () => {
      toast.success("productUpdated");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["inventory"], exact: true }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["product", product.slug] }),
        ...(changed
          ? [
              queryClient.invalidateQueries({ queryKey: ["orders"] }),
              queryClient.invalidateQueries({ queryKey: ["order"] }),
            ]
          : []),
      ]);
      router.push("/products");
    },
    onError: (error) => toast.error(error, "updateProduct"),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    mutation.mutate({
      files,
      data: {
        product: {
          name: name.trim(),
          brand: brand.trim() || null,
          defaultSalePrice: Number(defaultSalePrice),
          ...(editedQuantity !== undefined
            ? { stockQuantity: Number(stockQuantity) }
            : {}),
          shortDescription: shortDescription.trim() || null,
          description: description.trim() || null,
          benefits: benefits.trim() || null,
          ingredients: ingredients.trim() || null,
          howToUse: howToUse.trim() || null,
          size: size === "" ? null : Number(size),
          sizeUnit: sizeUnit.trim() || null,
          isVisible,
        },
        ...(changed ? { images: imageUpdates } : {}),
      },
    });
  }

  const fields: Array<{
    label: string;
    value: string;
    setter: (value: string) => void;
    type?: string;
  }> = [
    { label: t("name"), value: name, setter: setName },
    { label: t("brand"), value: brand, setter: setBrand },
    {
      label: t("defaultSalePrice"),
      value: defaultSalePrice,
      setter: setDefaultSalePrice,
      type: "number",
    },
    {
      label: t("shortDescription"),
      value: shortDescription,
      setter: setShortDescription,
    },
    { label: t("description"), value: description, setter: setDescription },
    { label: t("benefits"), value: benefits, setter: setBenefits },
    { label: t("ingredients"), value: ingredients, setter: setIngredients },
    { label: t("howToUse"), value: howToUse, setter: setHowToUse },
    { label: t("size"), value: size, setter: setSize, type: "number" },
    { label: t("sizeUnit"), value: sizeUnit, setter: setSizeUnit },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={product.name} />
      <form
        className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]"
        onSubmit={handleSubmit}
      >
        <Card>
          <CardHeader>
            <CardTitle>{t("details")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {fields.map((field) => (
              <FormInput
                key={field.label}
                label={field.label}
                type={field.type ?? "text"}
                min={field.type === "number" ? "0" : undefined}
                step={
                  field.label === t("defaultSalePrice") ? "0.01" : undefined
                }
                value={field.value}
                onChange={(event) => field.setter(event.target.value)}
                required={
                  field.label === t("name") ||
                  field.label === t("defaultSalePrice")
                }
                disabled={mutation.isPending}
              />
            ))}
            <FormInput
              label={t("availableQuantity")}
              type="number"
              min="0"
              max="2147483647"
              step="1"
              required
              value={stockQuantity}
              onChange={(event) => setEditedQuantity(event.target.value)}
              disabled={mutation.isPending}
            />
            <label className="flex items-center gap-3 text-sm font-medium sm:col-span-2">
              <input
                type="checkbox"
                checked={isVisible}
                onChange={(event) => setIsVisible(event.target.checked)}
                disabled={mutation.isPending}
              />
              {t("visible")}
            </label>
          </CardContent>
        </Card>

        <ProductGalleryEditor
          images={images}
          onChange={setImages}
          disabled={mutation.isPending}
          removed={imageUpdates.deleteIds?.length ?? 0}
          reset={changed ? () => setImages(original) : undefined}
        />

        <div className="col-span-full flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/products")}
            disabled={mutation.isPending}
          >
            {tc("cancel")}
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? tc("saving") : tc("save")}
          </Button>
        </div>
      </form>
    </div>
  );
}
