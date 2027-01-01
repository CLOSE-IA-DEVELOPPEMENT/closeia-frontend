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

/** École où la personne connectée a un rôle. */
export interface UserSchool {
  id: string;
  name: string;
  roles: string[];
  current: boolean;
}

export type SessionUpdate = Partial<Omit<AuthUser, 'id'>>;

export interface Session {
  accessToken: string;
  user: AuthUser;
}
