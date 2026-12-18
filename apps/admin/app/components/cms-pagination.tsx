"use client";

import { useEffect, useState } from "react";

export const CMS_PAGE_SIZE = 10;

export type PaginationState = {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  setPage: (page: number) => void;
};

export function usePagination<T>(
  items: T[],
  pageSize = CMS_PAGE_SIZE,
): PaginationState & { items: T[] } {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  useEffect(() => {
    setPage((current) => Math.min(current, pageCount));
  }, [pageCount]);
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * pageSize;
  return {
    page: currentPage,
    setPage,
    pageCount,
    total: items.length,
    pageSize,
    items: items.slice(start, start + pageSize),
  };
}

export function PaginationControls({
  pagination,
}: {
  pagination: PaginationState;
}) {
  if (pagination.pageCount <= 1) return null;
  const start = (pagination.page - 1) * pagination.pageSize + 1;
  const end = Math.min(
    pagination.total,
    pagination.page * pagination.pageSize,
  );
  return (
    <nav className="cmsPagination" aria-label="Pagination">
      <span className="cmsMuted">
        Showing {start}–{end} of {pagination.total}
      </span>
      <div className="cmsActions">
        <button
          type="button"
          className="cmsSecondary"
          disabled={pagination.page <= 1}
          onClick={() => pagination.setPage(pagination.page - 1)}
        >
          Previous
        </button>
        <span className="cmsMuted">
          Page {pagination.page} of {pagination.pageCount}
        </span>
        <button
          type="button"
          className="cmsSecondary"
          disabled={pagination.page >= pagination.pageCount}
          onClick={() => pagination.setPage(pagination.page + 1)}
        >
          Next
        </button>
      </div>
    </nav>
  );
}
