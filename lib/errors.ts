import { ApiError } from "@/lib/api";

export function apiErrorMessage(
  error: unknown,
  translate: (key: "apiUnavailable" | "serverError") => string,
  fallback: string,
): string {
  if (error instanceof ApiError && error.status === 0) {
    return translate("apiUnavailable");
  }
  if (error instanceof ApiError && error.status >= 500) {
    return translate("serverError");
  }
  return error instanceof Error && error.message ? error.message : fallback;
}
