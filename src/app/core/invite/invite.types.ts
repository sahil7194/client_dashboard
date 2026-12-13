import type { Ref, VerificationTypeKey } from '../models';
import type { InviteRefTable } from './invite-fields';

/**
 * The candidate-invite contract.
 *
 * The BGV API has no candidate endpoints yet (the console's CommunicationService
 * stubs the operator side the same way). Planned, all under the invite's token,
 * which is the only credential the candidate has:
 *
 * - `GET  /api/candidate-invites/{token}`                 → InviteDetails
 * - `GET  /api/candidate-invites/{token}/options/{table}` → Ref[]  (`search`, `state_id`)
 * - `POST /api/candidate-invites/{token}/uploads`         multipart `file` → UploadedFile
 * - `PUT  /api/candidate-invites/{token}/draft`           InviteDraft → InviteDraft
 * - `POST /api/candidate-invites/{token}/submit`          InviteSubmitBody → InviteReceipt
 *
 * Every response uses the usual `{ success, message, data, errors }` envelope.
 * 404: unknown token. 410: expired. 409: already submitted. 422: field errors.
 */

export type InviteStatus = 'pending' | 'submitted' | 'expired';

export interface InviteDetails {
  token: string;
  status: InviteStatus;
  /** Prefilled from the employee record. */
  candidate: {
    first_name: string;
    last_name: string | null;
    email: string;
    mobile: string | null;
  };
  /** The client company that asked for the checks. */
  company: Ref;
  /** Who the candidate can ask for help or a new link. */
  hr_email: string | null;
  /** Checks to fill in, in any order; the form sorts them. */
  checks: VerificationTypeKey[];
  /** `YYYY-MM-DDTHH:MM:SS`, local time. */
  expires_at: string;
  /** Saved progress, or null on a first visit. */
  draft: InviteDraft | null;
  /** Set when `status` is `submitted`. */
  receipt: InviteReceipt | null;
}

/** The form's raw values, saved between visits. */
export interface InviteDraft {
  /** Key of the step the candidate was on: `personal`, a check key, or `review`. */
  step: string;
  /** Furthest step reached, as an index into the step list. */
  reached: number;
  personal: Record<string, unknown>;
  checks: Partial<Record<VerificationTypeKey, Record<string, unknown>[]>>;
  /** `YYYY-MM-DDTHH:MM:SS`, set by the server. */
  saved_at?: string;
}

/** What `POST …/uploads` returns. `path` is what the form stores and sends. */
export interface UploadedFile {
  path: string;
  name: string;
  size: number;
  content_type: string;
}

/** Upload progress, then the stored file. */
export type UploadEvent = { kind: 'progress'; percent: number } | { kind: 'done'; file: UploadedFile };

export interface InviteSubmitBody {
  /** `employees` columns plus parents' names; dates `DD-MM-YYYY`. */
  personal: Record<string, unknown>;
  /** One array per check, each entry a record body shaped like the console's save body. */
  verifications: Partial<Record<VerificationTypeKey, Record<string, unknown>[]>>;
  consent: {
    accuracy: true;
    authorisation: true;
    /** The name the candidate typed to sign. */
    signature: string;
    /** `YYYY-MM-DDTHH:MM:SS`, local time on the candidate's device. */
    signed_at: string;
  };
}

export interface InviteReceipt {
  reference: string;
  /** `YYYY-MM-DDTHH:MM:SS`. */
  submitted_at: string;
}

export type { InviteRefTable };
