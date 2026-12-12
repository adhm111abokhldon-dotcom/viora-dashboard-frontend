"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";

import { beirutToday, toDateKey } from "@/lib/date-range";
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

const fieldClass =
  "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50";

export default function PurchaseForm({
  products,
  initialPurchase,
  editing = false,
  isSubmitting,
  onSubmit,
}: PurchaseFormProps) {
  const t = useTranslations("purchases");
  const tc = useTranslations("common");
  const [supplierName, setSupplierName] = useState(
    initialPurchase?.supplierName ?? "",
  );
  const [purchaseDate, setPurchaseDate] = useState(
    initialPurchase?.purchaseDate.slice(0, 10) ??
      toDateKey(beirutToday()),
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
    <form className="space-y-6" onSubmit={handleSubmit}>
      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">{t("supplier")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
          <label className="space-y-2 text-sm font-medium">
            <span>{t("supplierName")}</span>
            <Input
              value={supplierName}
              onChange={(event) => setSupplierName(event.target.value)}
              maxLength={150}
              required
              disabled={isSubmitting}
            />
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>{t("purchaseDate")}</span>
            <Input
              type="date"
              value={purchaseDate}
              onChange={(event) => setPurchaseDate(event.target.value)}
              required
              disabled={isSubmitting}
            />
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>{t("deliveryCost")}</span>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={deliveryCost}
              onChange={(event) => setDeliveryCost(event.target.value)}
              disabled={isSubmitting}
            />
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>{t("notes")}</span>
            <Input
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              disabled={isSubmitting}
            />
          </label>
          {!editing && (
            <label className="space-y-2 text-sm font-medium sm:col-span-2">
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
                <span role="alert" className="block text-xs font-normal text-destructive">
                  {t("invoiceTooLarge")}
                </span>
              )}
            </label>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="border-b">
          <CardTitle className="text-base font-semibold">{t("itemsTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 pt-5">
          {rows.map((row, index) => (
            <div
              key={row.key}
              className="space-y-4 rounded-lg border p-4"
            >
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
                  <label className="space-y-2 text-sm font-medium">
                    <span>{t("productName")}</span>
                    <Input
                      value={row.name}
                      maxLength={150}
                      onChange={(event) =>
                        updateRow(row.key, { name: event.target.value })
                      }
                      required
                      disabled={isSubmitting}
                    />
                  </label>
                  <label className="space-y-2 text-sm font-medium">
                    <span>{t("brand")}</span>
                    <Input
                      value={row.brand}
                      maxLength={100}
                      onChange={(event) =>
                        updateRow(row.key, { brand: event.target.value })
                      }
                      disabled={isSubmitting}
                    />
                  </label>
                  <label className="space-y-2 text-sm font-medium">
                    <span>{t("salePrice")}</span>
                    <Input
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
                  </label>
                </div>
              ) : (
                <label className="block max-w-xl space-y-2 text-sm font-medium">
                  <span>{t("existingProduct")}</span>
                  <select
                    className={fieldClass}
                    value={row.productId}
                    onChange={(event) =>
                      updateRow(row.key, { productId: event.target.value })
                    }
                    required
                    disabled={isSubmitting}
                  >
                    <option value="">{t("selectProduct")}</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name} · #{product.productNumber}
                      </option>
                    ))}
                    {row.productId &&
                      !products.some(
                        (product) => String(product.id) === row.productId,
                      ) && (
                        <option value={row.productId}>
                          {row.productId}
                        </option>
                      )}
                  </select>
                </label>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-2 text-sm font-medium">
                  <span>{t("quantity")}</span>
                  <Input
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
                </label>
                <label className="space-y-2 text-sm font-medium">
                  <span>{t("unitCost")}</span>
                  <Input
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
                </label>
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

      <div className="flex justify-end gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? t("saving")
            : editing
              ? tc("save")
              : t("save")}
        </Button>
      </div>
    </form>
  );
}
