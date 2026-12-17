import React, { Suspense } from "react";
import { ErrorBoundary } from "../components/common/ErrorBoundary";
import {
  CardGridSkeleton,
  ChartSkeleton,
  DetailPageSkeleton,
  FormSkeleton,
  TableSkeleton,
} from "../components/skeleton";

export type RouteSkeletonKind = "table" | "cards" | "detail" | "form" | "chart";

function renderRouteFallback(kind: RouteSkeletonKind): React.ReactNode {
  switch (kind) {
    case "cards":
      return (
        <div className="page-container">
          <CardGridSkeleton count={6} />
        </div>
      );
    case "detail":
      return <DetailPageSkeleton />;
    case "form":
      return (
        <div className="page-container">
          <FormSkeleton />
        </div>
      );
    case "chart":
      return (
        <div className="page-container">
          <ChartSkeleton showKpis height={300} />
        </div>
      );
    case "table":
    default:
      return (
        <div className="page-container">
          <TableSkeleton showToolbar rows={6} columns={5} />
        </div>
      );
  }
}

export function withLazyRoute(
  node: React.ReactNode,
  kind: RouteSkeletonKind = "table"
): React.ReactElement {
  return (
    <ErrorBoundary>
      <Suspense fallback={renderRouteFallback(kind)}>{node}</Suspense>
    </ErrorBoundary>
  );
}
