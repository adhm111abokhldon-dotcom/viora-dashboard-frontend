"use client";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import {
  categories,
  concerns,
  contentFields,
  editableConcerns,
  storeLabel,
  type StoreMetadata,
} from "@/lib/product-storefront";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import { Languages, Store } from "lucide-react";

type Props = {
  value: StoreMetadata;
  onChange?: (patch: StoreMetadata) => void;
  disabled?: boolean;
};
export default function StorefrontFields({ value, onChange, disabled }: Props) {
  const t = useTranslations("storeMeta");
  const editor = useTranslations("productEditor");
  const locale = useLocale();
  const [lang, setLang] = useState<"Ar" | "En">(locale === "ar" ? "Ar" : "En");
  const selected = editableConcerns(value.skinConcerns);
  const legacy = value.skinConcerns?.filter((c) => !concerns.includes(c)) ?? [];
  const categoryLabel = value.category ? storeLabel(t, value.category) : t("none");
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Store className="size-4" />
            {t("heading")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <fieldset
            disabled={disabled}
            className="grid min-w-0 gap-5 md:grid-cols-2"
          >
            <label className="grid content-start gap-2 text-sm font-medium">
              {t("category")}
              {onChange ? (
                <Select<(typeof categories)[number] | "none">
                  value={value.category ?? "none"}
                  disabled={disabled}
                  onValueChange={(category) =>
                    onChange({
                      category: category === "none" ? null : category,
                    })
                  }
                >
                  <SelectTrigger
                    className="w-full data-[size=default]:h-10"
                    aria-label={t("category")}
                  >
                    <SelectValue>{categoryLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent
                    align="start"
                    alignItemWithTrigger={false}
                    dir={locale === "ar" ? "rtl" : "ltr"}
                  >
                    {value.category && !categories.includes(value.category) && (
                      <SelectItem disabled value={value.category}>
                        {categoryLabel}
                      </SelectItem>
                    )}
                    <SelectItem value="none">{t("none")}</SelectItem>
                    {categories.map((k) => (
                      <SelectItem key={k} value={k}>
                        {t(k)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <span className="text-muted-foreground">{categoryLabel}</span>
              )}
            </label>
            <label className="grid gap-2 text-sm font-medium">
              {t("priority")}
              {onChange ? (
                <Input
                  type="number"
                  min={0}
                  max={2147483647}
                  step={1}
                  defaultValue={value.sortOrder ?? 0}
                  onChange={(e) =>
                    onChange({ sortOrder: Number(e.target.value) })
                  }
                />
              ) : (
                <span>{value.sortOrder ?? 0}</span>
              )}
              {onChange && (
                <span className="text-xs font-normal text-muted-foreground">
                  {t("hint")}
                </span>
              )}
            </label>
            <fieldset className="min-w-0 md:col-span-full">
              <legend className="mb-2 text-sm font-medium">
                {t("concerns")}
              </legend>
              {!!legacy.length && (
                <p className="mb-2 text-sm text-muted-foreground">
                  {onChange && t("legacyNotice")} <bdi>{legacy.map((k) => storeLabel(t, k)).join(", ")}</bdi>
                  {onChange && (
                    <button
                      className="ms-2 underline"
                      type="button"
                      onClick={() => onChange({ skinConcerns: selected })}
                    >
                      {t("removeLegacy")}
                    </button>
                  )}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {(onChange ? concerns : selected).map((k) => (
                  <label
                    key={k}
                    className="flex items-center gap-2 rounded-full border px-3 py-2 text-sm has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary"
                  >
                    {onChange && (
                      <input
                        type="checkbox"
                        className="accent-primary"
                        checked={selected.includes(k)}
                        onChange={(e) =>
                          onChange({
                            skinConcerns: e.target.checked
                              ? [...selected, k]
                              : selected.filter((x) => x !== k),
                          })
                        }
                      />
                    )}
                    {t(k)}
                  </label>
                ))}
                {!onChange && !legacy.length && !selected.length && "—"}
              </div>
            </fieldset>
            {(["isFeatured", "isBestSeller"] as const).map((k) => (
              <label
                key={k}
                className="flex items-center gap-2 rounded-lg border p-3 text-sm font-medium"
              >
                {onChange && (
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={value[k] ?? false}
                    onChange={(e) => onChange({ [k]: e.target.checked })}
                  />
                )}
                {t(k)}
                {!onChange && (
                  <span className="ms-auto">{t(value[k] ? "yes" : "no")}</span>
                )}
              </label>
            ))}
          </fieldset>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2">
              <Languages className="size-4" />
              {t("content")}
            </CardTitle>
            <div className="flex rounded-lg bg-muted p-1">
              {(["Ar", "En"] as const).map((l) => (
                <Button
                  type="button"
                  key={l}
                  size="sm"
                  aria-pressed={lang === l}
                  variant={lang === l ? "default" : "ghost"}
                  onClick={() => setLang(l)}
                >
                  {l === "Ar" ? "العربية" : "English"}
                </Button>
              ))}
            </div>
          </div>
          <p className="text-sm text-muted-foreground">{t("fallback")}</p>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          {contentFields.map((k) => {
            const key = `${k}${lang}` as const;
            const text = value[key] ?? "";
            const limit =
              k === "name"
                ? 150
                : k === "seoTitle"
                  ? 70
                  : k === "seoDescription"
                    ? 180
                    : undefined;
            const props = {
              dir: lang === "Ar" ? "rtl" : "ltr",
              lang: lang.toLowerCase(),
              maxLength: limit,
              value: text,
              disabled,
              onChange: (
                e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
              ) => onChange?.({ [key]: e.target.value || null }),
            };
            return (
              <label
                key={key}
                className="grid min-w-0 content-start gap-2 text-sm"
              >
                <span className="flex justify-between gap-2 font-medium">
                  {k === "seoTitle" || k === "seoDescription"
                    ? t(k)
                    : editor(k)}
                  {limit && onChange && (
                    <span dir="ltr" className="text-xs text-muted-foreground">
                      {text.length}/{limit}
                    </span>
                  )}
                </span>
                {!onChange ? (
                  <span
                    dir={props.dir}
                    className="whitespace-pre-wrap wrap-anywhere text-muted-foreground"
                  >
                    {text || "—"}
                  </span>
                ) : k === "name" || k === "seoTitle" ? (
                  <Input {...props} />
                ) : (
                  <textarea
                    {...props}
                    rows={k === "description" ? 4 : 3}
                    className="w-full rounded-lg border border-input bg-card p-3 text-base focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
                  />
                )}
              </label>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
