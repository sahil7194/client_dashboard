import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, type Observable, throwError } from 'rxjs';

import { APP_ENV } from '../../../environments/app-env.token';
import { toApiError } from './api-error';
import type { ApiResponse, ListQuery } from './api.types';

/**
 * Thin HttpClient wrapper for the BGV API, as in the console: unwraps the
 * `{ success, message, data, meta }` envelope and turns failures into `ApiError`.
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(APP_ENV).apiBaseUrl.replace(/\/+$/, '');

  get<T>(path: string, query: ListQuery = {}): Observable<T> {
    return this.unwrap(this.http.get<ApiResponse<T>>(this.url(path), { params: toParams(query) }));
  }

  post<T>(path: string, body: unknown = {}): Observable<T> {
    return this.unwrap(this.http.post<ApiResponse<T>>(this.url(path), body));
  }

  put<T>(path: string, body: unknown): Observable<T> {
    return this.unwrap(this.http.put<ApiResponse<T>>(this.url(path), body));
  }

  private unwrap<T>(req: Observable<ApiResponse<T>>): Observable<T> {
    return req.pipe(
      map(res => res.data as T),
      catchError(err => throwError(() => toApiError(err))),
    );
  }

  private url(path: string): string {
    return `${this.base}/${path.replace(/^\/+/, '')}`;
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
