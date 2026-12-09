"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import PageHeader from "@/components/PageHeader";
import type { Product, ProductImage, ProductUpdateInput } from "@/lib/api";
import { updateProduct } from "@/lib/api";
import { useRouter } from "@/i18n/navigation";
import { useAppToast } from "@/lib/toast";

export default function EditProductForm({ product }: { product: Product }) {
  const t = useTranslations("productEditor");
  const tc = useTranslations("common");
  const queryClient = useQueryClient();
  const router = useRouter();
  const toast = useAppToast();
  const [imagesToDelete, setImagesToDelete] = useState<number[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [name, setName] = useState(product.name);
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
  const [isVisible, setIsVisible] = useState(product.isVisible);

  const mutation = useMutation({
    mutationFn: (input: {
      data: ProductUpdateInput;
      files: File[];
    }) => updateProduct(product.slug, input.data, input.files),
    onSuccess: async () => {
      toast.success("productUpdated");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["product", product.slug] }),
      ]);
      router.push("/products");
    },
    onError: (error) => toast.error(error, "updateProduct"),
  });

  function handleFilesChange(fileList: FileList | null) {
    const selected = Array.from(fileList ?? []);
    if (selected.length > 10) {
      toast.error(new Error(t("maxFiles")), "updateProduct");
      setFiles([]);
      return;
    }
    if (
      selected.some(
        (file) =>
          file.size > 5 * 1024 * 1024 ||
          !["image/jpeg", "image/png", "image/webp"].includes(file.type),
      )
    ) {
      toast.error(new Error(t("invalidImage")), "updateProduct");
      setFiles([]);
      return;
    }
    setFiles(selected);
  }

  function toggleImage(image: ProductImage) {
    setImagesToDelete((current) =>
      current.includes(image.id)
        ? current.filter((id) => id !== image.id)
        : [...current, image.id],
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const imageUpdates: NonNullable<ProductUpdateInput["images"]> = {};
    if (imagesToDelete.length) {
      imageUpdates.deleteIds = imagesToDelete;
    }
    if (files.length) {
      imageUpdates.additions = files.map((_, fileIndex) => ({
        fileIndex,
        type: "detail",
        sortOrder: product.images.length + fileIndex,
      }));
    }

    mutation.mutate({
      files,
      data: {
        product: {
          name: name.trim(),
          brand: brand.trim() || null,
          defaultSalePrice: Number(defaultSalePrice),
          shortDescription: shortDescription.trim() || null,
          description: description.trim() || null,
          benefits: benefits.trim() || null,
          ingredients: ingredients.trim() || null,
          howToUse: howToUse.trim() || null,
          size: size === "" ? null : Number(size),
          sizeUnit: sizeUnit.trim() || null,
          isVisible,
        },
        ...(Object.keys(imageUpdates).length ? { images: imageUpdates } : {}),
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
      <form className="space-y-6" onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>{t("details")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {fields.map((field) => (
              <label key={field.label} className="space-y-2 text-sm font-medium">
                <span>{field.label}</span>
                <Input
                  type={field.type ?? "text"}
                  min={field.type === "number" ? "0" : undefined}
                  step={field.label === t("defaultSalePrice") ? "0.01" : undefined}
                  value={field.value}
                  onChange={(event) => field.setter(event.target.value)}
                  required={field.label === t("name") || field.label === t("defaultSalePrice")}
                  disabled={mutation.isPending}
                />
              </label>
            ))}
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

        <Card>
          <CardHeader>
            <CardTitle>{t("images")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {product.images.length > 0 && (
              <div className="space-y-2">
                {product.images.map((image) => (
                  <label
                    key={image.id}
                    className="flex items-center gap-3 rounded-md border p-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={imagesToDelete.includes(image.id)}
                      onChange={() => toggleImage(image)}
                      disabled={mutation.isPending}
                    />
                    {t("imageRecord", {
                      id: image.id,
                      type: image.type,
                      order: image.sortOrder,
                    })}
                  </label>
                ))}
              </div>
            )}
            <label className="space-y-2 text-sm font-medium">
              <span>{t("addImages")}</span>
              <Input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => handleFilesChange(event.target.files)}
                disabled={mutation.isPending}
              />
              <span className="block text-xs font-normal text-muted-foreground">
                {t("imageHint")}
              </span>
            </label>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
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
