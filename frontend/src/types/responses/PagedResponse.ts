export interface PagedResponse<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageNumber?: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage?: boolean;
  hasNextPage?: boolean;
}

export interface PaginationQuery {
  page?: number;
  pageSize?: number;
}
