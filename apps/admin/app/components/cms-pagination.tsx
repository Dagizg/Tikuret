"use client";

import { useEffect, useState } from "react";

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "../../components/ui/pagination";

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

function pageItems(page: number, pageCount: number): Array<number | "ellipsis"> {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }
  const pages = new Set<number>([1, pageCount, page - 1, page, page + 1]);
  if (page <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }
  if (page >= pageCount - 2) {
    pages.add(pageCount - 1);
    pages.add(pageCount - 2);
    pages.add(pageCount - 3);
  }
  const sorted = [...pages]
    .filter((value) => value >= 1 && value <= pageCount)
    .sort((left, right) => left - right);
  const items: Array<number | "ellipsis"> = [];
  let previous = 0;
  for (const value of sorted) {
    if (previous && value - previous > 1) items.push("ellipsis");
    items.push(value);
    previous = value;
  }
  return items;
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
    <div className="cmsPaginationFooter">
      <p className="cmsMuted">
        Showing {start}–{end} of {pagination.total}
      </p>
      <Pagination className="mx-0 w-auto">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              disabled={pagination.page <= 1}
              onClick={() => pagination.setPage(pagination.page - 1)}
            />
          </PaginationItem>
          {pageItems(pagination.page, pagination.pageCount).map((item, index) =>
            item === "ellipsis" ? (
              <PaginationItem key={`ellipsis-${index}`}>
                <PaginationEllipsis />
              </PaginationItem>
            ) : (
              <PaginationItem key={item}>
                <PaginationLink
                  isActive={item === pagination.page}
                  onClick={() => pagination.setPage(item)}
                >
                  {item}
                </PaginationLink>
              </PaginationItem>
            ),
          )}
          <PaginationItem>
            <PaginationNext
              disabled={pagination.page >= pagination.pageCount}
              onClick={() => pagination.setPage(pagination.page + 1)}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}
