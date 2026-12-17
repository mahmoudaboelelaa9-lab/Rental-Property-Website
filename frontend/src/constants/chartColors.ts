export const CHART_SERIES_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
  "var(--chart-7)",
  "var(--chart-8)",
] as const;

export const EXPENSE_CATEGORY_COLORS: Record<string, string> = {
  Maintenance: "var(--chart-3)",
  "Service Order": "var(--chart-1)",
  Penalty: "var(--chart-4)",
  Other: "var(--chart-2)",
};

export function getExpenseCategoryColor(category: string, index: number): string {
  return (
    EXPENSE_CATEGORY_COLORS[category] ??
    CHART_SERIES_COLORS[(index + 4) % CHART_SERIES_COLORS.length]
  );
}
