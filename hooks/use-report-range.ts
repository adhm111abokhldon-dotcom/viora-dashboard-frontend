"use client";

import { useMemo, useState } from "react";

import {
  getComparisonWindow,
  getPresetWindow,
  toApiRange,
  type DateWindow,
  type PresetRange,
  type RangeSelection,
} from "@/lib/date-range";

export type ComparisonMode = "previous" | "custom";

/**
 * All date-range state for a report page: the selected period, the comparison
 * period, and both as API-ready ranges. Reuse on reports, ads, products pages.
 */
export function useReportRange(initialPreset: PresetRange = "last-7-days", onChange?: () => void) {
  const [selection, setSelection] = useState<RangeSelection>(initialPreset);
  const [customWindow, setCustomWindow] = useState<DateWindow | null>(null);
  const [comparisonMode, setComparisonMode] = useState<ComparisonMode>("previous");
  const [customComparison, setCustomComparison] = useState<DateWindow | null>(null);

  const activeWindow = useMemo(
    () => (selection === "custom" ? customWindow : getPresetWindow(selection)),
    [selection, customWindow],
  );

  const comparisonWindow = useMemo(() => {
    // "All time" has nothing before it to compare with.
    if (selection === "max") return null;
    if (comparisonMode === "custom") return customComparison;
    return activeWindow ? getComparisonWindow(selection, activeWindow) : null;
  }, [selection, comparisonMode, customComparison, activeWindow]);

  const apiRange = useMemo(
    () => toApiRange(selection, activeWindow),
    [selection, activeWindow],
  );

  const comparisonApiRange = useMemo(
    () => (comparisonWindow ? toApiRange("custom", comparisonWindow) : null),
    [comparisonWindow],
  );

  return {
    selection,
    activeWindow,
    apiRange,
    comparisonMode,
    comparisonWindow,
    comparisonApiRange,
    selectPreset: (preset: PresetRange) => {
      setSelection(preset);
      onChange?.();
    },
    selectCustom: (window: DateWindow) => {
      if (window.from > window.to) return;
      setCustomWindow(window);
      onChange?.();
      setSelection("custom");
    },
    setComparisonMode,
    setCustomComparison,
  };
}

export type ReportRangeState = ReturnType<typeof useReportRange>;