import type { Ref } from '@/core/models';

/** The signed-in user, as `/auth/login` and `/auth/me` return it. */
export interface AuthUser {
  id: number;
  first_name: string;
  last_name: string | null;
  gender: string | null;
  date_of_birth: string | null;
  email: string;
  mobile: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  team: Ref | null;
  level: Ref | null;
  /**
   * The client company this user belongs to. Not returned by the API yet: until it is,
   * lists are not narrowed and the server must scope them.
   */
  company?: Ref | null;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  /** Seconds until the token expires. */
  expires_in: number;
  user: AuthUser;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
  confirm_password: string;
}
