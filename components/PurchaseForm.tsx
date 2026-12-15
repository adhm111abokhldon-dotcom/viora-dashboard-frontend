"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, Plus, Trash2 } from "lucide-react";

import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { arSA, enUS } from "react-day-picker/locale";
import { Field, FieldLabel } from "@/components/ui/field";
import { FormInput, SearchChoice } from "@/components/SearchChoice";
import { productImages, ProductThumbnail } from "@/components/ProductThumbnail";
import { beirutToday, parseDateKey, toDateKey } from "@/lib/date-range";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  CreatePurchaseInput,
  Product,
  Purchase,
  PurchaseItemInput,
} from "@/lib/api";

type PurchaseRow = {
  key: number;
  productId: string;
  quantity: string;
  unitCost: string;
  newProduct: boolean;
  name: string;
  brand: string;
  defaultSalePrice: string;
};

type PurchaseFormProps = {
  products: Product[];
  initialPurchase?: Purchase;
  editing?: boolean;
  isSubmitting: boolean;
  onSubmit: (data: CreatePurchaseInput, invoice?: File) => void;
};

function createEmptyRow(key: number): PurchaseRow {
  return {
    key,
    productId: "",
    quantity: "1",
    unitCost: "",
    newProduct: false,
    name: "",
    brand: "",
    defaultSalePrice: "",
  };
}

export default function PurchaseForm({
  products,
  initialPurchase,
  editing = false,
  isSubmitting,
  onSubmit,
}: PurchaseFormProps) {
  const t = useTranslations("purchases");
  const locale = useLocale();
  const [dateOpen, setDateOpen] = useState(false);
  const options = products.map((p) => ({
    value: String(p.id),
    label: [p.name, p.productNumber].filter(Boolean).join(" · "),
  }));
  const chosen = new Map(products.map((p) => [String(p.id), p]));
  const tc = useTranslations("common");
  const [supplierName, setSupplierName] = useState(
    initialPurchase?.supplierName ?? "",
  );
  const [purchaseDate, setPurchaseDate] = useState(
    initialPurchase?.purchaseDate.slice(0, 10) ?? toDateKey(beirutToday()),
  );
  const [notes, setNotes] = useState(initialPurchase?.notes ?? "");
  const [deliveryCost, setDeliveryCost] = useState(
    String(initialPurchase?.deliveryCost ?? ""),
  );
  const [invoice, setInvoice] = useState<File>();
  const [invoiceError, setInvoiceError] = useState(false);
  const [nextKey, setNextKey] = useState(
    (initialPurchase?.items.length ?? 0) + 1,
  );
  const [rows, setRows] = useState<PurchaseRow[]>(() => {
    if (!initialPurchase?.items.length) return [createEmptyRow(0)];
    return initialPurchase.items.map((item, index) => ({
      ...createEmptyRow(index),
      productId: String(item.productId),
      quantity: String(item.quantity),
      unitCost: String(item.unitCost),
    }));
  });

  function updateRow(key: number, patch: Partial<PurchaseRow>) {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const items: PurchaseItemInput[] = rows.map((row) => {
      const base = {
        quantity: Number(row.quantity),
        unitCost: Number(row.unitCost),
      };
      if (row.newProduct && !editing) {
        return {
          ...base,
          newProduct: {
            name: row.name.trim(),
            ...(row.brand.trim() ? { brand: row.brand.trim() } : {}),
            defaultSalePrice: Number(row.defaultSalePrice),
          },
        };
      }
      return { ...base, productId: Number(row.productId) };
    });

    onSubmit(
      {
        supplierName: supplierName.trim(),
        purchaseDate,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(deliveryCost !== "" ? { deliveryCost: Number(deliveryCost) } : {}),
        items,
      },
      editing ? undefined : invoice,
    );
  }

  return (
    <form
      className="grid items-start gap-4 xl:grid-cols-[minmax(18rem,1fr)_minmax(0,1.6fr)]"
      onSubmit={handleSubmit}
    >
      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">
            {t("supplier")}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <FormInput
            label={t("supplierName")}
            value={supplierName}
            onChange={(event) => setSupplierName(event.target.value)}
            maxLength={150}
            required
            disabled={isSubmitting}
          />
          <Field>
            <FieldLabel htmlFor="purchase-date">{t("purchaseDate")}</FieldLabel>
            <Popover open={dateOpen} onOpenChange={setDateOpen}>
              <PopoverTrigger
                render={
                  <Button
                    id="purchase-date"
                    type="button"
                    variant="outline"
                    disabled={isSubmitting}
                    className="h-9 justify-start"
                  />
                }
              >
                <CalendarDays />
                {parseDateKey(purchaseDate).toLocaleDateString(locale, {
                  dateStyle: "medium",
                  numberingSystem: "latn",
                })}
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  required
                  selected={parseDateKey(purchaseDate)}
                  defaultMonth={parseDateKey(purchaseDate)}
                  locale={locale === "ar" ? arSA : enUS}
                  dir={locale === "ar" ? "rtl" : "ltr"}
                  onSelect={(day) => {
                    setPurchaseDate(toDateKey(day));
                    setDateOpen(false);
                  }}
                />
              </PopoverContent>
            </Popover>
          </Field>
          <FormInput
            label={t("deliveryCost")}
            type="number"
            min="0"
            step="0.01"
            value={deliveryCost}
            onChange={(event) => setDeliveryCost(event.target.value)}
            disabled={isSubmitting}
          />
          <FormInput
            label={t("notes")}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            disabled={isSubmitting}
          />
          {!editing && (
            <label className="space-y-2 text-sm font-medium sm:col-span-2 xl:col-span-1">
              <span>{t("invoice")}</span>
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file && file.size > 5 * 1024 * 1024) {
                    setInvoice(undefined);
                    setInvoiceError(true);
                    event.currentTarget.value = "";
                    return;
                  }
                  setInvoice(file);
                  setInvoiceError(false);
                }}
                disabled={isSubmitting}
              />
              <span className="block text-xs font-normal text-muted-foreground">
                {t("invoiceHint")}
              </span>
              {invoiceError && (
                <span
                  role="alert"
                  className="block text-xs font-normal text-destructive"
                >
                  {t("invoiceTooLarge")}
                </span>
              )}
            </label>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">
            {t("itemsTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {rows.map((row, index) => (
            <div key={row.key} className="space-y-3 border-b pb-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-medium">
                  {t("item", { number: index + 1 })}
                </h3>
                <div className="flex items-center gap-2">
                  {!editing && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        updateRow(row.key, {
                          newProduct: !row.newProduct,
                          productId: "",
                        })
                      }
                      disabled={isSubmitting}
                    >
                      {t(row.newProduct ? "existingProduct" : "newProduct")}
                    </Button>
                  )}
                  {rows.length > 1 && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={t("removeItem")}
                      onClick={() =>
                        setRows((current) =>
                          current.filter((entry) => entry.key !== row.key),
                        )
                      }
                      disabled={isSubmitting}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              </div>

              {row.newProduct && !editing ? (
                <div className="grid gap-4 sm:grid-cols-3">
                  <FormInput
                    label={t("productName")}
                    value={row.name}
                    maxLength={150}
                    onChange={(event) =>
                      updateRow(row.key, { name: event.target.value })
                    }
                    required
                    disabled={isSubmitting}
                  />
                  <FormInput
                    label={t("brand")}
                    value={row.brand}
                    maxLength={100}
                    onChange={(event) =>
                      updateRow(row.key, { brand: event.target.value })
                    }
                    disabled={isSubmitting}
                  />
                  <FormInput
                    label={t("salePrice")}
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.defaultSalePrice}
                    onChange={(event) =>
                      updateRow(row.key, {
                        defaultSalePrice: event.target.value,
                      })
                    }
                    required
                    disabled={isSubmitting}
                  />
                </div>
              ) : (
                <div className="flex items-end gap-3">
                  {row.productId && (
                    <ProductThumbnail
                      urls={productImages(chosen.get(row.productId)?.images)}
                      className="size-10"
                    />
                  )}
                  <SearchChoice
                    className="min-w-0 flex-1"
                    label={t("existingProduct")}
                    value={row.productId}
                    options={options}
                    fallback={
                      initialPurchase?.items.find(
                        (i) => String(i.productId) === row.productId,
                      )?.product?.name ?? row.productId
                    }
                    required
                    disabled={isSubmitting}
                    onChange={(productId) => updateRow(row.key, { productId })}
                  />
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <FormInput
                  label={t("quantity")}
                  type="number"
                  min="1"
                  step="1"
                  value={row.quantity}
                  onChange={(event) =>
                    updateRow(row.key, { quantity: event.target.value })
                  }
                  required
                  disabled={isSubmitting}
                />
                <FormInput
                  label={t("unitCost")}
                  type="number"
                  min="0"
                  step="0.01"
                  value={row.unitCost}
                  onChange={(event) =>
                    updateRow(row.key, { unitCost: event.target.value })
                  }
                  required
                  disabled={isSubmitting}
                />
              </div>
            </div>
          ))}

          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setRows((current) => [...current, createEmptyRow(nextKey)]);
              setNextKey((current) => current + 1);
            }}
            disabled={isSubmitting}
          >
            <Plus className="size-4" />
            {t("addItem")}
          </Button>
        </CardContent>
      </Card>

      <div className="col-span-full flex justify-end gap-2 rounded-lg border bg-card p-3">
        <Button
          type="submit"
          size="lg"
          className="max-sm:w-full"
          disabled={
            isSubmitting ||
            rows.some((row) => !row.newProduct && !row.productId)
          }
        >
          {isSubmitting ? t("saving") : editing ? tc("save") : t("save")}
        </Button>
      </div>
    </form>
  );
}
