import { apiClient } from '../apiClient';
import type { CentreType, User } from '../../types';

interface BackendUserProfile {
  id: string;
  email: string;
  fullName: string;
  role: string;
  hospitalId: string;
  hospitalName?: string;
  centreType?: CentreType | null;
}

export interface LoginHospitalOption {
  id: string;
  name: string;
  centreType: CentreType | null;
}

function mapUser(u: BackendUserProfile): User {
  return {
    id: u.id,
    name: u.fullName,
    email: u.email,
    role: u.role as User['role'],
    hospitalId: u.hospitalId,
    hospitalName: u.hospitalName,
    centreType: u.centreType ?? null,
  };
}

export const authService = {
  listHospitals: async (): Promise<LoginHospitalOption[]> => {
    const { data } = await apiClient.get<LoginHospitalOption[]>('/auth/hospitals');
    return data;
  },
  login: async (email: string, password: string, hospitalId?: string): Promise<User> => {
    const { data } = await apiClient.post<BackendUserProfile>('/auth/login', {
      email,
      password,
      ...(hospitalId ? { hospitalId } : {}),
    });
    return mapUser(data);
  },
  logout: async (): Promise<void> => {
    await apiClient.post('/auth/logout');
  },
  me: async (): Promise<User> => {
    const { data } = await apiClient.get<BackendUserProfile>('/auth/me');
    return mapUser(data);
  },
};
