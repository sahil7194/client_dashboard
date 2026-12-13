import { HttpClient, HttpEventType } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, filter, map, type Observable, throwError } from 'rxjs';

import { APP_ENV } from '../../../environments/app-env.token';
import { ApiService } from '../api/api.service';
import { toApiError } from '../api/api-error';
import type { ApiResponse } from '../api/api.types';
import type { Ref } from '../models';
import type { InviteRefTable } from './invite-fields';
import type {
  InviteDetails,
  InviteDraft,
  InviteReceipt,
  InviteSubmitBody,
  UploadedFile,
  UploadEvent,
} from './invite.types';
import { InviteStubApi } from './invite-stub';

/** The candidate-invite endpoints (see invite.types.ts). Failures are `ApiError`s. */
export abstract class InviteApi {
  abstract get(token: string): Observable<InviteDetails>;
  abstract options(token: string, table: InviteRefTable, filters?: Record<string, string | number>): Observable<Ref[]>;
  abstract upload(token: string, file: File): Observable<UploadEvent>;
  abstract saveDraft(token: string, draft: InviteDraft): Observable<InviteDraft>;
  abstract submit(token: string, body: InviteSubmitBody): Observable<InviteReceipt>;
}

@Injectable({ providedIn: 'root' })
export class InviteHttpApi extends InviteApi {
  private readonly api = inject(ApiService);
  private readonly http = inject(HttpClient);
  private readonly base = inject(APP_ENV).apiBaseUrl.replace(/\/+$/, '');

  get(token: string): Observable<InviteDetails> {
    return this.api.get<InviteDetails>(path(token));
  }

  options(token: string, table: InviteRefTable, filters: Record<string, string | number> = {}): Observable<Ref[]> {
    return this.api.get<Ref[]>(`${path(token)}/options/${table}`, filters);
  }

  upload(token: string, file: File): Observable<UploadEvent> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http
      .post<ApiResponse<UploadedFile>>(`${this.base}/${path(token)}/uploads`, form, {
        reportProgress: true,
        observe: 'events',
      })
      .pipe(
        filter(e => e.type === HttpEventType.UploadProgress || e.type === HttpEventType.Response),
        map((e): UploadEvent => {
          if (e.type === HttpEventType.UploadProgress) {
            return { kind: 'progress', percent: e.total ? Math.round((e.loaded / e.total) * 100) : 0 };
          }
          return { kind: 'done', file: (e as { body: ApiResponse<UploadedFile> }).body.data! };
        }),
        catchError(err => throwError(() => toApiError(err))),
      );
  }

  saveDraft(token: string, draft: InviteDraft): Observable<InviteDraft> {
    return this.api.put<InviteDraft>(`${path(token)}/draft`, draft);
  }

  submit(token: string, body: InviteSubmitBody): Observable<InviteReceipt> {
    return this.api.post<InviteReceipt>(`${path(token)}/submit`, body);
  }
}

function path(token: string): string {
  return `candidate-invites/${encodeURIComponent(token)}`;
}

/** Stub data while `useStubApi` is on (local), the API otherwise. */
export function provideInviteApi() {
  return {
    provide: InviteApi,
    useFactory: () => (inject(APP_ENV).useStubApi ? new InviteStubApi() : inject(InviteHttpApi)),
  };
}
