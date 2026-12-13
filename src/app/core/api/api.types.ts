/** Every BGV API response uses this envelope. */
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
  /** List endpoints only. */
  meta?: PageMeta;
  /** 422 / 409 only: field → message. */
  errors?: Record<string, string>;
}

export interface PageMeta {
  page: number;
  per_page: number;
  total: number;
  last_page: number;
}

export interface Page<T> {
  items: T[];
  meta: PageMeta;
}

/** `page`, `per_page` and any resource filters. Empty values are dropped before sending. */
export type ListQuery = Record<string, string | number | boolean | null | undefined>;

/** A failed request, normalised from `HttpErrorResponse`. */
export interface ApiError {
  /** HTTP status; 0 when the server could not be reached. */
  status: number;
  message: string;
  errors: Record<string, string>;
}
