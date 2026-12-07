export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  roles: string[];
  permissions: string[];
  documentScopes?: string[];
  schoolId?: string;
}

export type SessionUpdate = Partial<Pick<AuthUser, 'fullName' | 'avatarUrl'>>;

export interface Session {
  accessToken: string;
  user: AuthUser;
}
