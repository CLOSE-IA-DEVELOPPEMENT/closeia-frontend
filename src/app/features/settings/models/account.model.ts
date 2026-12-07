import { Session } from '../../../shared/models/session';

export type AccountStatus = 'ACTIVE' | 'INVITED' | 'SUSPENDED';

export interface AccountRole {
  code: string;
  name: string;
}

export interface AccountProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  avatarUrl: string | null;
  roles: AccountRole[];
  school: { id: string; name: string } | null;
  status: AccountStatus;
  createdAt: string;
  lastLoginAt: string | null;
  isGoogleConnected: boolean;
  hasPassword: boolean;
}

export interface AccountProfileUpdate {
  firstName: string;
  lastName: string;
}

export interface AccountPasswordUpdate {
  currentPassword: string;
  newPassword: string;
}

export type AccountPasswordSession = Session;
