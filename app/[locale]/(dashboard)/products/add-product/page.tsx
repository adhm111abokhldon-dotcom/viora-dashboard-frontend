import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";

export default async function AddProductPage() {
  redirect({ href: "/purchases/add-purchase", locale: await getLocale() });
}
