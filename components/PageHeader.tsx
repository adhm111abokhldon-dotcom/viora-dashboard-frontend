import type { ReactNode } from "react";

/*
 * Single source of truth for page headers so every page shares the
 * same title/description/actions typography and spacing.
 */
export default function PageHeader({
  title,
  description,
  actions,
  compact,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "flex flex-wrap items-center justify-between gap-2" : "flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"}>
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {title}
        </h1>

        {description ? (
          <p className="text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>

      {actions ? (
        <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}
