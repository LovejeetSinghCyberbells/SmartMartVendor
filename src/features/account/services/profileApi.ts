import { apiClient } from '../../../shared/api/apiClient';
import type { SessionUser } from '../../auth/services/authApi';

export interface UpdateProfilePayload {
  name?: string;
  email?: string;
  phone?: string;
}

export const profileApi = {
  getProfile(): Promise<SessionUser> {
    return apiClient.get<SessionUser>('/auth/me');
  },

  updateProfile(payload: UpdateProfilePayload): Promise<SessionUser> {
    const body: UpdateProfilePayload = {};
    if (payload.name !== undefined) {
      body.name = payload.name.trim();
    }
    if (payload.email !== undefined && payload.email.trim().length > 0) {
      body.email = payload.email.trim().toLowerCase();
    }
    if (payload.phone !== undefined && payload.phone.trim().length > 0) {
      body.phone = payload.phone.trim();
    }
    return apiClient.patch<SessionUser>('/auth/me', body);
  },
};
