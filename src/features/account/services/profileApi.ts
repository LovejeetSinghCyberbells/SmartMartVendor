import { apiClient } from '../../../shared/api/apiClient';
import type { AppLanguage, Gender, SessionUser } from '../../auth/services/authApi';

export interface UpdateProfilePayload {
  name?: string;
  email?: string | null;
  phoneToken?: string;
  currentPassword?: string;
  gender?: Gender | null;
  language?: AppLanguage;
}

export const profileApi = {
  getProfile(): Promise<SessionUser> {
    return apiClient.get<SessionUser>('/auth/me');
  },

  updateProfile(payload: UpdateProfilePayload): Promise<SessionUser> {
    const body: Record<string, unknown> = {};
    if (payload.name !== undefined) {
      body.name = payload.name.trim();
    }
    if (payload.email !== undefined) {
      body.email = payload.email === null ? null : payload.email.trim().toLowerCase() || null;
    }
    if (payload.phoneToken !== undefined && payload.phoneToken.trim().length > 0) {
      body.phoneToken = payload.phoneToken.trim();
    }
    if (payload.currentPassword !== undefined && payload.currentPassword.length > 0) {
      body.currentPassword = payload.currentPassword;
    }
    if (payload.gender !== undefined) {
      body.gender = payload.gender;
    }
    if (payload.language !== undefined) {
      body.language = payload.language;
    }
    return apiClient.patch<SessionUser>('/auth/me', body);
  },
};
