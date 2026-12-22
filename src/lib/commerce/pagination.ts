export type PaginationMeta = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  skip: number;
  startItem: number;
  endItem: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
};

export function parsePageNumber(raw?: string | number | null): number {
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 1;
  }
  if (typeof raw !== "string") return 1;
  const parsed = Number.parseInt(raw.trim(), 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
}

export function computePaginationMeta(input: {
  totalItems: number;
  page: number;
  pageSize: number;
}): PaginationMeta {
  const safeTotal = Math.max(0, Math.floor(input.totalItems));
  const safePageSize = Math.max(1, Math.floor(input.pageSize));
  const totalPages = Math.max(1, Math.ceil(safeTotal / safePageSize));
  const page = Math.min(Math.max(1, Math.floor(input.page)), totalPages);
  const skip = (page - 1) * safePageSize;
  const startItem = safeTotal === 0 ? 0 : skip + 1;
  const endItem = safeTotal === 0 ? 0 : Math.min(safeTotal, skip + safePageSize);

  return {
    page,
    pageSize: safePageSize,
    totalItems: safeTotal,
    totalPages,
    skip,
    startItem,
    endItem,
    hasPreviousPage: page > 1,
    hasNextPage: page < totalPages,
  };
}

export function buildPageWindow(
  currentPage: number,
  totalPages: number,
): Array<number | "ellipsis"> {
  const safeTotal = Math.max(1, Math.floor(totalPages));
  const safeCurrent = Math.min(Math.max(1, Math.floor(currentPage)), safeTotal);

  if (safeTotal <= 7) {
    return Array.from({ length: safeTotal }, (_, idx) => idx + 1);
  }

  const pages = new Set<number>([1, safeTotal]);
  for (let p = Math.max(2, safeCurrent - 1); p <= Math.min(safeTotal - 1, safeCurrent + 1); p += 1) {
    pages.add(p);
  }

  const sorted = [...pages].sort((a, b) => a - b);
  const output: Array<number | "ellipsis"> = [];
  for (let i = 0; i < sorted.length; i += 1) {
    const value = sorted[i];
    const previous = sorted[i - 1];
    if (previous !== undefined && value - previous > 1) {
      output.push("ellipsis");
    }
    output.push(value);
  }
  return output;
}
