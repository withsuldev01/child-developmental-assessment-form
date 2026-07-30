import Link from "next/link";

import { Button } from "@/components/ui/button";

type SearchParamValue = string | undefined;

export function DashboardPagination({
  currentPage,
  totalItems,
  pathname,
  searchParams,
}: {
  currentPage: number;
  totalItems: number;
  pathname: string;
  searchParams?: Record<string, SearchParamValue>;
}) {
  const pageSize = 10;
  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const firstItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const lastItem = Math.min(currentPage * pageSize, totalItems);

  function href(page: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams ?? {})) {
      if (value?.trim()) params.set(key, value);
    }
    if (page > 1) params.set("page", String(page));
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  }

  return (
    <nav
      aria-label="목록 페이지 이동"
      className="mt-4 flex flex-col gap-3 border-t border-stone-100 pt-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-zinc-500">
        {firstItem}–{lastItem} / 총 {totalItems}건
      </p>
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <PageButton href={href(1)} disabled={currentPage === 1}>
            처음
          </PageButton>
          <PageButton href={href(currentPage - 1)} disabled={currentPage === 1}>
            이전
          </PageButton>
          <span className="min-w-16 text-center text-sm font-medium tabular-nums text-zinc-700">
            {currentPage} / {totalPages}
          </span>
          <PageButton href={href(currentPage + 1)} disabled={currentPage === totalPages}>
            다음
          </PageButton>
          <PageButton href={href(totalPages)} disabled={currentPage === totalPages}>
            마지막
          </PageButton>
        </div>
      )}
    </nav>
  );
}

function PageButton({
  children,
  disabled,
  href,
}: {
  children: React.ReactNode;
  disabled: boolean;
  href: string;
}) {
  if (disabled) {
    return (
      <Button type="button" variant="outline" size="sm" disabled className="rounded-lg">
        {children}
      </Button>
    );
  }

  return (
    <Button asChild variant="outline" size="sm" className="rounded-lg">
      <Link href={href}>{children}</Link>
    </Button>
  );
}
