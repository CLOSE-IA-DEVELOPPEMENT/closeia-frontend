import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  AudienceOptions,
  DocumentGroup,
  DocumentSource,
  DocumentSpace,
  GroupMember,
  GroupMemberImportResult,
  GroupRef,
  SchoolOption,
  SourceMetadata,
  SpacePayload,
} from '../models/spaces.model';

@Injectable({ providedIn: 'root' })
export class SpacesService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  listSchools(): Observable<SchoolOption[]> {
    return this.http.get<SchoolOption[]>(`${this.base}/spaces/schools`);
  }

  audience(schoolId: string): Observable<AudienceOptions> {
    return this.http.get<AudienceOptions>(`${this.base}/spaces/audience`, { params: { schoolId } });
  }

  listSpaces(): Observable<DocumentSpace[]> {
    return this.http.get<DocumentSpace[]>(`${this.base}/spaces`);
  }

  createSpace(payload: SpacePayload): Observable<DocumentSpace> {
    return this.http.post<DocumentSpace>(`${this.base}/spaces`, payload);
  }

  updateSpace(id: string, payload: Partial<SpacePayload>): Observable<DocumentSpace> {
    return this.http.patch<DocumentSpace>(`${this.base}/spaces/${id}`, payload);
  }

  deleteSpace(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/spaces/${id}`);
  }

  listSources(spaceId: string): Observable<DocumentSource[]> {
    return this.http.get<DocumentSource[]>(`${this.base}/spaces/${spaceId}/sources`);
  }

  listSourceVersions(spaceId: string, sourceId: string): Observable<DocumentSource[]> {
    return this.http.get<DocumentSource[]>(
      `${this.base}/spaces/${spaceId}/sources/${sourceId}/versions`,
    );
  }

  uploadSource(spaceId: string, file: File, metadata: SourceMetadata): Observable<DocumentSource> {
    return this.fileRequest(`${this.base}/spaces/${spaceId}/sources`, file, metadata);
  }

  replaceSource(spaceId: string, sourceId: string, file: File, metadata: SourceMetadata): Observable<DocumentSource> {
    return this.fileRequest(`${this.base}/spaces/${spaceId}/sources/${sourceId}/replace`, file, metadata);
  }

  updateSource(spaceId: string, sourceId: string, metadata: SourceMetadata): Observable<DocumentSource> {
    return this.http.patch<DocumentSource>(
      `${this.base}/spaces/${spaceId}/sources/${sourceId}`,
      metadata,
    );
  }

  /** Relance l'indexation d'un document en erreur, sans renvoyer le fichier. */
  retrySource(spaceId: string, sourceId: string): Observable<DocumentSource> {
    return this.http.post<DocumentSource>(
      `${this.base}/spaces/${spaceId}/sources/${sourceId}/retry`,
      {},
    );
  }

  deleteSource(spaceId: string, sourceId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/spaces/${spaceId}/sources/${sourceId}`);
  }

  downloadSource(
    spaceId: string,
    sourceId: string,
    version?: number,
  ): Observable<{ url: string; expiresIn: number }> {
    const query = version === undefined ? '' : `?version=${version}`;
    return this.http.get<{ url: string; expiresIn: number }>(
      `${this.base}/spaces/${spaceId}/sources/${sourceId}/download${query}`,
    );
  }

  listGroups(): Observable<DocumentGroup[]> {
    return this.http.get<DocumentGroup[]>(`${this.base}/groups`);
  }

  createGroup(payload: { name: string; description?: string; schoolId?: string }): Observable<DocumentGroup> {
    return this.http.post<DocumentGroup>(`${this.base}/groups`, payload);
  }

  updateGroup(id: string, payload: Pick<DocumentGroup, 'name' | 'description'>): Observable<DocumentGroup> {
    return this.http.patch<DocumentGroup>(`${this.base}/groups/${id}`, payload);
  }

  deactivateGroup(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/groups/${id}`);
  }

  listMembers(groupId: string): Observable<GroupMember[]> {
    return this.http.get<GroupMember[]>(`${this.base}/groups/${groupId}/members`);
  }

  listCandidates(groupId: string): Observable<GroupMember[]> {
    return this.http.get<GroupMember[]>(`${this.base}/groups/${groupId}/candidates`);
  }

  addMember(groupId: string, userId: string): Observable<GroupMember[]> {
    return this.http.post<GroupMember[]>(`${this.base}/groups/${groupId}/members`, { userId });
  }

  downloadMembersTemplate(): Observable<Blob> {
    return this.http.get(`${this.base}/groups/members/template`, { responseType: 'blob' });
  }

  importMembers(groupId: string, file: File): Observable<GroupMemberImportResult> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<GroupMemberImportResult>(
      `${this.base}/groups/${groupId}/members/import`,
      body,
    );
  }

  setUserGroups(userId: string, groupIds: string[], schoolId?: string): Observable<GroupRef[]> {
    return this.http.put<GroupRef[]>(`${this.base}/groups/users/${userId}`, {
      groupIds,
      schoolId,
    });
  }

  removeMember(groupId: string, userId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/groups/${groupId}/members/${userId}`);
  }

  private fileRequest(url: string, file: File, metadata: SourceMetadata): Observable<DocumentSource> {
    const body = new FormData();
    body.append('file', file);
    if (metadata.title !== undefined) body.append('title', metadata.title);
    if (metadata.author !== undefined) body.append('author', metadata.author);
    if (metadata.documentDate !== undefined) body.append('documentDate', metadata.documentDate);
    if (metadata.tags !== undefined) body.append('tags', JSON.stringify(metadata.tags));
    for (const key of ['groupIds', 'classNames', 'roleCodes'] as const) {
      const value = metadata[key];
      if (value !== undefined) body.append(key, JSON.stringify(value));
    }
    return this.http.post<DocumentSource>(url, body);
  }
}
