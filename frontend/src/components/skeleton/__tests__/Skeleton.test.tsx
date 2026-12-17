import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  DetailPageSkeleton,
  Skeleton,
  SkeletonRegion,
  StatCardSkeleton,
  TableSkeleton,
} from "../index";

afterEach(() => {
  cleanup();
});

describe("Skeleton loading system", () => {
  it("renders SkeletonRegion with accessible status semantics", () => {
    render(
      <SkeletonRegion label="Loading properties...">
        <Skeleton width={120} height={16} />
      </SkeletonRegion>
    );

    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Loading properties...")).toBeInTheDocument();
  });

  it("marks shimmer blocks aria-hidden for screen readers", () => {
    const { container } = render(<TableSkeleton rows={3} columns={4} label="Loading rows..." />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    const hiddenBlocks = container.querySelectorAll('[aria-hidden="true"]');
    expect(hiddenBlocks.length).toBeGreaterThanOrEqual(16);
  });

  it("renders StatCardSkeleton and DetailPageSkeleton without throwing", () => {
    const { container } = render(
      <>
        <StatCardSkeleton count={3} label="Loading KPI cards..." />
        <DetailPageSkeleton showStats={false} label="Loading contract..." />
      </>
    );
    expect(screen.getByText("Loading KPI cards...")).toBeInTheDocument();
    expect(screen.getByText("Loading contract...")).toBeInTheDocument();
    expect(container.querySelectorAll('[role="status"]').length).toBe(2);
  });
});
