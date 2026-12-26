export type SpacePrivacy = 'PRIVATE' | 'SCHOOL' | 'GROUPS';
export type SourceStatus = 'PENDING' | 'PROCESSING' | 'AVAILABLE' | 'ERROR';

export interface SchoolOption {
  id: string;
  name: string;
  code: string;
}

export interface DocumentSpace {
  id: string;
  schoolId: string;
  school?: SchoolOption;
  name: string;
  description: string | null;
  language: string;
  privacy: SpacePrivacy;
  documentCount?: number;
  processingCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentGroup {
  id: string;
  schoolId: string;
  name: string;
  description: string | null;
  isActive: boolean;
  memberCount: number;
}

export interface GroupMember {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status?: string;
}

export interface GroupMemberImportIssue {
  row: number;
  email: string;
  reason: string;
}

export interface GroupMemberImportResult {
  addedCount: number;
  alreadyMemberCount: number;
  ignoredCount: number;
  issues: GroupMemberImportIssue[];
}

export interface DocumentSource {
  id: string;
  sourceKey: string;
  version: number;
  title: string;
  author: string | null;
  documentDate: string | null;
  tags: string[];
  status: SourceStatus;
  originalName: string;
  mimeType: string;
  sizeBytes: string;
  groups: Pick<DocumentGroup, 'id' | 'name'>[];
  updatedAt: string;
}

export interface SpacePayload {
  name: string;
  description?: string;
  language: string;
  privacy: SpacePrivacy;
  schoolId?: string;
}

export interface SourceMetadata {
  title?: string;
  author?: string;
  documentDate?: string;
  tags?: string[];
  groupIds?: string[];
}
