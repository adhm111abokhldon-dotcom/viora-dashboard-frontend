import { createTranslator } from "next-intl";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  discountChanges,
  discountPreview,
  editableConcerns,
  storeLabel,
} from "../lib/product-storefront.ts";
test("create, preserve, change and remove a discount", () => {
  assert.deepEqual(discountChanges(undefined, "50"), {
    discountPercentage: 50,
  });
  const p = { discountPercentage: 50 };
  assert.deepEqual(discountChanges(p, "50"), {});
  assert.deepEqual(discountChanges(p, "10"), { discountPercentage: 10 });
  for (const value of ["", "0"])
    assert.deepEqual(discountChanges(p, value), { discountPercentage: null });
  assert.deepEqual(discountPreview("30", "50"), {
    regular: 3000,
    percent: 50,
    final: 1500,
    saved: 1500,
  });
  assert.equal(discountPreview("25.50", "25").final, 1913);
  for (const value of ["NaN", "Infinity", "-1", "1.5", "101", "2e1"])
    assert.equal(discountPreview("30", value), null);
});
test("only supported, distinct concerns are editable", () => {
  assert.deepEqual(
    editableConcerns(["fine-lines", "hydration", "hydration", "glow"]),
    ["hydration", "glow"],
  );
  assert.deepEqual(editableConcerns([]), []);
});

test("legacy and unknown categories render without missing messages", () => {
  for (const locale of ["ar", "en"]) {
    const messages = JSON.parse(readFileSync(new URL("../messages/" + locale + ".json", import.meta.url), "utf8"));
    const t = createTranslator({ locale, messages, namespace: "storeMeta", onError(error) {throw error;} });
    assert.equal(storeLabel(t, "acne-cleanser"), locale === "ar" ? "غسول لحب الشباب" : "Acne cleanser");
    assert.equal(storeLabel(t, "unknown-category"), "unknown category");
    assert.equal(storeLabel(t, "serum"), messages.storeMeta.serum);
  }
});
