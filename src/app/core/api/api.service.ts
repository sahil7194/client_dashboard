import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, type Observable, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { toApiError } from './api-error';
import type { ApiResponse, ListQuery, Page } from './api.types';

/** From src/environments/environment*.ts, chosen by the build configuration. */
export const API_BASE = environment.apiBaseUrl.replace(/\/+$/, '');

/**
 * Thin HttpClient wrapper for the BGV API: unwraps the `{ success, data, meta }` envelope
 * and turns failures into `ApiError`. Resource services build on this.
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  /** `GET /api/<path>` for list endpoints. */
  list<T>(path: string, query: ListQuery = {}): Observable<Page<T>> {
    return this.http.get<ApiResponse<T[]>>(this.url(path), { params: toParams(query) }).pipe(
      map(res => ({
        items: res.data ?? [],
        meta: res.meta ?? { page: 1, per_page: res.data?.length ?? 0, total: res.data?.length ?? 0, last_page: 1 },
      })),
      catchError(err => throwError(() => toApiError(err))),
    );
  }

  get<T>(path: string, query: ListQuery = {}): Observable<T> {
    return this.unwrap(this.http.get<ApiResponse<T>>(this.url(path), { params: toParams(query) }));
  }

  post<T>(path: string, body: unknown = {}): Observable<T> {
    return this.unwrap(this.http.post<ApiResponse<T>>(this.url(path), body));
  }

  put<T>(path: string, body: unknown): Observable<T> {
    return this.unwrap(this.http.put<ApiResponse<T>>(this.url(path), body));
  }

  patch<T>(path: string, body: unknown): Observable<T> {
    return this.unwrap(this.http.patch<ApiResponse<T>>(this.url(path), body));
  }

  delete(path: string): Observable<void> {
    return this.unwrap(this.http.delete<ApiResponse<void>>(this.url(path)));
  }

  /** Same as `post`, but keeps the envelope so the caller can show `message`. */
  postWithMessage<T>(path: string, body: unknown): Observable<ApiResponse<T>> {
    return this.http
      .post<ApiResponse<T>>(this.url(path), body)
      .pipe(catchError(err => throwError(() => toApiError(err))));
  }

  private unwrap<T>(req: Observable<ApiResponse<T>>): Observable<T> {
    return req.pipe(
      map(res => res.data as T),
      catchError(err => throwError(() => toApiError(err))),
    );
  }

  private url(path: string): string {
    return `${API_BASE}/${path.replace(/^\/+/, '')}`;
  }
}

function toParams(query: ListQuery): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === '') continue;
    params = params.set(key, String(value));
  }
  return params;
}
