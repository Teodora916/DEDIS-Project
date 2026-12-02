import { apiClient } from './client';

export interface MeDto {
  userId: string;
  email: string;
  name: string;
  role: string;
}

export const accountApi = {
  me: () => apiClient.get<MeDto>('/api/auth/me'),
};
