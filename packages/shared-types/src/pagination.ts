/**
 * Standard pagination parameters accepted by list endpoints.
 */
export interface PaginationQuery {
  page: number;
  limit: number;
}

/**
 * Standard pagination metadata returned alongside paginated collections.
 */
export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

/**
 * Helper wrapper for paginated service results.
 */
export interface PaginatedResult<TItem> {
  items: TItem[];
  pagination: PaginationMeta;
}
