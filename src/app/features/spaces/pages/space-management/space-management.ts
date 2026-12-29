import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { t } from '../../../../core/i18n/t';
import { Auth } from '../../../../core/auth/auth';
import {
  DocumentGroup,
  DocumentSource,
  DocumentSpace,
  GroupMember,
  GroupMemberImportResult,
  SchoolOption,
  SourceMetadata,
  SourceStatus,
  SpacePrivacy,
} from '../../models/spaces.model';
import { SpacesService } from '../../services/spaces.service';

type ManagementTab = 'spaces' | 'groups';

@Component({
  selector: 'app-space-management',
  imports: [TranslocoPipe, CommonModule, FormsModule],
  templateUrl: './space-management.html',
  styleUrl: './space-management.css',
})
export class SpaceManagement implements OnInit {
  private readonly transloco = inject(TranslocoService);
  private readonly service = inject(SpacesService);
  protected readonly auth = inject(Auth);

  protected readonly activeTab = signal<ManagementTab>('spaces');
  protected readonly spaces = signal<DocumentSpace[]>([]);
  protected readonly groups = signal<DocumentGroup[]>([]);
  protected readonly schools = signal<SchoolOption[]>([]);
  protected readonly sources = signal<DocumentSource[]>([]);
  protected readonly members = signal<GroupMember[]>([]);
  protected readonly candidates = signal<GroupMember[]>([]);
  protected readonly selectedSpaceId = signal<string | null>(null);
  protected readonly selectedGroupId = signal<string | null>(null);
  protected readonly creatingSpace = signal(false);
  protected readonly creatingGroup = signal(false);
  protected readonly uploadOpen = signal(false);
  protected readonly spaceSettingsOpen = signal(false);
  protected readonly groupSettingsOpen = signal(false);
  protected readonly addMemberOpen = signal(false);
  protected readonly memberImportOpen = signal(false);
  protected readonly memberImportFile = signal<File | null>(null);
  protected readonly memberImportResult = signal<GroupMemberImportResult | null>(null);
  protected readonly sourceGroupIds = signal<string[]>([]);
  protected readonly expandedHistoryId = signal<string | null>(null);
  protected readonly sourceHistories = signal<Record<string, DocumentSource[]>>({});
  protected readonly spaceSearch = signal('');
  protected readonly spacePrivacyFilter = signal<SpacePrivacy | 'ALL'>('ALL');
  protected readonly groupSearch = signal('');
  protected readonly sourceSearch = signal('');
  protected readonly sourceStatusFilter = signal<SourceStatus | 'ALL'>('ALL');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly selectedSpace = computed(
    () => this.spaces().find((space) => space.id === this.selectedSpaceId()) ?? null,
  );
  protected readonly selectedGroup = computed(
    () => this.groups().find((group) => group.id === this.selectedGroupId()) ?? null,
  );
  protected readonly filteredSpaces = computed(() => {
    const term = this.spaceSearch().trim().toLocaleLowerCase('fr');
    const privacy = this.spacePrivacyFilter();
    return this.spaces().filter((space) => {
      const matchesTerm =
        !term ||
        `${space.name} ${space.description ?? ''} ${space.school?.name ?? ''}`
          .toLocaleLowerCase('fr')
          .includes(term);
      return matchesTerm && (privacy === 'ALL' || space.privacy === privacy);
    });
  });
  protected readonly filteredGroups = computed(() => {
    const term = this.groupSearch().trim().toLocaleLowerCase('fr');
    return this.groups().filter((group) =>
      !term || `${group.name} ${group.description ?? ''}`.toLocaleLowerCase('fr').includes(term),
    );
  });
  protected readonly filteredSources = computed(() => {
    const term = this.sourceSearch().trim().toLocaleLowerCase('fr');
    const status = this.sourceStatusFilter();
    return this.sources().filter((source) => {
      const matchesTerm =
        !term ||
        `${source.title} ${source.originalName} ${source.author ?? ''} ${source.tags.join(' ')}`
          .toLocaleLowerCase('fr')
          .includes(term);
      return matchesTerm && (status === 'ALL' || source.status === status);
    });
  });
  protected readonly sourceStatusCounts = computed(() => {
    const counts: Record<SourceStatus, number> = {
      PENDING: 0,
      PROCESSING: 0,
      AVAILABLE: 0,
      ERROR: 0,
    };
    for (const source of this.sources()) counts[source.status] += 1;
    return counts;
  });
  protected readonly groupMemberTotal = computed(() =>
    this.groups().reduce((total, group) => total + group.memberCount, 0),
  );
  protected readonly sourceTotals = computed(() =>
    this.spaces().reduce(
      (totals, space) => ({
        documents: totals.documents + (space.documentCount ?? 0),
        processing: totals.processing + (space.processingCount ?? 0),
      }),
      { documents: 0, processing: 0 },
    ),
  );

  protected newSpace = {
    name: '',
    description: '',
    language: 'fr',
    privacy: 'PRIVATE' as SpacePrivacy,
    schoolId: '',
  };
  protected newGroup = { name: '', description: '', schoolId: '' };
  protected groupEdit = { name: '', description: '' };
  protected upload = { title: '', author: '', documentDate: '', tags: '' };
  protected selectedFile: File | null = null;
  protected editingSourceId: string | null = null;
  protected sourceEdit = { title: '', author: '', documentDate: '', tags: '' };
  protected candidateUserId = '';

  ngOnInit(): void {
    this.loadSchools();
    this.loadSpaces();
    if (this.auth.hasPermission('groups.read')) this.loadGroups();
  }

  protected setTab(tab: ManagementTab): void {
    this.activeTab.set(tab);
    this.selectedSpaceId.set(null);
    this.selectedGroupId.set(null);
    this.creatingSpace.set(false);
    this.creatingGroup.set(false);
    this.clearMessages();
  }

  protected backToOverview(): void {
    this.selectedSpaceId.set(null);
    this.selectedGroupId.set(null);
    this.creatingSpace.set(false);
    this.creatingGroup.set(false);
    this.uploadOpen.set(false);
    this.spaceSettingsOpen.set(false);
    this.groupSettingsOpen.set(false);
    this.addMemberOpen.set(false);
    this.clearMessages();
  }

  protected toggleCreateSpace(): void {
    this.creatingSpace.update((open) => !open);
    this.selectedSpaceId.set(null);
    this.sources.set([]);
    this.clearMessages();
  }

  protected toggleCreateGroup(): void {
    this.creatingGroup.update((open) => !open);
    this.selectedGroupId.set(null);
    this.members.set([]);
    this.candidates.set([]);
    this.clearMessages();
  }

  protected toggleUpload(): void {
    this.uploadOpen.update((open) => !open);
  }

  protected toggleSpaceSettings(): void {
    this.spaceSettingsOpen.update((open) => !open);
  }

  protected toggleGroupSettings(): void {
    this.groupSettingsOpen.update((open) => !open);
  }

  protected toggleAddMember(): void {
    this.addMemberOpen.update((open) => !open);
  }

  protected toggleMemberImport(): void {
    this.memberImportOpen.update((open) => !open);
    this.memberImportFile.set(null);
    this.clearMessages();
  }

  protected onMemberImportFileSelected(event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const file = input.files?.[0] ?? null;
    if (file && (!file.name.toLocaleLowerCase('en').endsWith('.xlsx') || file.size > 5 * 1024 * 1024)) {
      this.memberImportFile.set(null);
      input.value = '';
      this.error.set(t('Choisissez un fichier .xlsx de 5 Mo maximum.'));
      return;
    }
    this.memberImportFile.set(file);
    this.clearMessages();
  }

  protected downloadMembersTemplate(): void {
    this.clearMessages();
    this.service.downloadMembersTemplate().subscribe({
      next: (file) => {
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'modele-membres-groupe.xlsx';
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected importMembers(): void {
    const group = this.selectedGroup();
    const file = this.memberImportFile();
    if (!group || !file) {
      this.error.set(t('Sélectionnez le fichier Excel à importer.'));
      return;
    }
    this.clearMessages();
    this.busy.set(true);
    this.service.importMembers(group.id, file).subscribe({
      next: (result) => {
        this.memberImportResult.set(result);
        this.memberImportFile.set(null);
        this.notice.set(this.transloco.translate('{n} membre(s) ajouté(s).', { n: result.addedCount }));
        this.busy.set(false);
        this.loadMembers(group.id);
        this.loadCandidates(group.id);
        this.loadGroups(group.id);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected selectSpace(space: DocumentSpace): void {
    this.creatingSpace.set(false);
    this.uploadOpen.set(false);
    this.spaceSettingsOpen.set(false);
    this.selectedSpaceId.set(space.id);
    this.clearMessages();
    this.loadSources(space.id);
  }

  protected selectGroup(group: DocumentGroup): void {
    const changedGroup = this.selectedGroupId() !== group.id;
    this.creatingGroup.set(false);
    this.groupSettingsOpen.set(false);
    this.addMemberOpen.set(false);
    if (changedGroup) {
      this.memberImportOpen.set(false);
      this.memberImportFile.set(null);
      this.memberImportResult.set(null);
    }
    this.selectedGroupId.set(group.id);
    this.groupEdit = { name: group.name, description: group.description ?? '' };
    this.clearMessages();
    this.loadMembers(group.id);
    this.loadCandidates(group.id);
  }

  protected createSpace(): void {
    this.clearMessages();
    this.busy.set(true);
    this.service.createSpace({
      name: this.newSpace.name.trim(),
      description: this.newSpace.description.trim() || undefined,
      language: this.newSpace.language,
      privacy: this.newSpace.privacy,
      schoolId: this.newSpace.schoolId || undefined,
    }).subscribe({
      next: (space) => {
        this.newSpace = { name: '', description: '', language: 'fr', privacy: 'PRIVATE', schoolId: '' };
        this.creatingSpace.set(false);
        this.notice.set(t('Espace créé.'));
        this.busy.set(false);
        this.loadSpaces(space.id);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected updateSpace(): void {
    const space = this.selectedSpace();
    if (!space) return;
    this.clearMessages();
    this.busy.set(true);
    this.service.updateSpace(space.id, {
      name: space.name,
      description: space.description ?? '',
      language: space.language,
      privacy: space.privacy,
    }).subscribe({
      next: () => {
        this.notice.set(t('Paramètres de l’espace enregistrés.'));
        this.busy.set(false);
        this.loadSpaces(space.id);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected deleteSpace(space: DocumentSpace): void {
    if (!window.confirm(this.transloco.translate('Supprimer l’espace « {name} » et le retirer des nouvelles recherches ?', { name: space.name }))) return;
    this.clearMessages();
    this.busy.set(true);
    this.service.deleteSpace(space.id).subscribe({
      next: () => {
        this.notice.set(t('Espace supprimé logiquement.'));
        this.selectedSpaceId.set(null);
        this.sources.set([]);
        this.uploadOpen.set(false);
        this.busy.set(false);
        this.loadSpaces();
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected onFileSelected(event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const file = input.files?.[0] ?? null;
    this.selectedFile = file;
    if (file && file.size > 25 * 1024 * 1024) {
      this.error.set(t('Le fichier dépasse la limite de 25 Mo.'));
      this.selectedFile = null;
    }
  }

  protected toggleSourceGroup(groupId: string, event: Event): void {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const selected = new Set(this.sourceGroupIds());
    if (input.checked) selected.add(groupId);
    else selected.delete(groupId);
    this.sourceGroupIds.set([...selected]);
  }

  protected uploadSource(): void {
    const space = this.selectedSpace();
    const file = this.selectedFile;
    if (!space || !file) {
      this.error.set(t('Choisissez un fichier à importer.'));
      return;
    }
    this.clearMessages();
    this.busy.set(true);
    this.service.uploadSource(space.id, file, this.sourceMetadata()).subscribe({
      next: (source) => {
        this.notice.set(
          source.status === 'AVAILABLE'
            ? t('Source importée et indexée. Elle est maintenant disponible dans les recherches.')
            : source.status === 'ERROR'
              ? t('Source importée, mais son indexation a échoué. Vérifiez le statut et les journaux du service.')
              : t('Source importée. Son traitement documentaire est en cours.'),
        );
        this.upload = { title: '', author: '', documentDate: '', tags: '' };
        this.selectedFile = null;
        this.sourceGroupIds.set([]);
        this.uploadOpen.set(false);
        this.busy.set(false);
        this.loadSources(space.id);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected beginSourceEdit(source: DocumentSource): void {
    this.editingSourceId = source.id;
    this.sourceEdit = {
      title: source.title,
      author: source.author ?? '',
      documentDate: source.documentDate ?? '',
      tags: source.tags.join(', '),
    };
    this.sourceGroupIds.set(source.groups.map((group) => group.id));
  }

  protected saveSource(source: DocumentSource): void {
    const space = this.selectedSpace();
    if (!space) return;
    this.clearMessages();
    this.busy.set(true);
    this.service.updateSource(space.id, source.id, this.sourceMetadata(this.sourceEdit)).subscribe({
      next: () => {
        this.notice.set(t('Métadonnées de la source mises à jour.'));
        this.editingSourceId = null;
        this.busy.set(false);
        this.loadSources(space.id);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected replaceSource(source: DocumentSource, event: Event): void {
    const space = this.selectedSpace();
    const input = event.target;
    if (!space || !(input instanceof HTMLInputElement)) return;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!window.confirm(this.transloco.translate('Importer une nouvelle version de « {name} » ?', { name: source.title }))) return;
    this.clearMessages();
    this.busy.set(true);
    this.service.replaceSource(space.id, source.id, file, {
      title: source.title,
      author: source.author ?? undefined,
      documentDate: source.documentDate ?? undefined,
      tags: source.tags,
      groupIds: source.groups.map((group) => group.id),
    }).subscribe({
      next: (updated) => {
        this.notice.set(this.transloco.translate('Version {n} importée. La version précédente est conservée.', { n: updated.version }));
        this.busy.set(false);
        this.loadSources(space.id);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected deleteSource(source: DocumentSource): void {
    const space = this.selectedSpace();
    if (!space || !window.confirm(this.transloco.translate('Supprimer la source « {name} » ?', { name: source.title }))) return;
    this.clearMessages();
    this.busy.set(true);
    this.service.deleteSource(space.id, source.id).subscribe({
      next: () => {
        this.notice.set(t('Source supprimée logiquement.'));
        this.busy.set(false);
        this.loadSources(space.id);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected openSource(source: DocumentSource): void {
    this.openSourceVersion(source, undefined);
  }

  protected toggleSourceHistory(source: DocumentSource): void {
    if (this.expandedHistoryId() === source.id) {
      this.expandedHistoryId.set(null);
      return;
    }
    this.expandedHistoryId.set(source.id);
    if (this.sourceHistories()[source.id]) return;
    const space = this.selectedSpace();
    if (!space) return;
    this.service.listSourceVersions(space.id, source.id).subscribe({
      next: (versions) => this.sourceHistories.update((histories) => ({
        ...histories,
        [source.id]: versions,
      })),
      error: (error: unknown) => this.fail(error),
    });
  }

  protected openSourceVersion(source: DocumentSource, version: number | undefined): void {
    const space = this.selectedSpace();
    if (!space) return;
    const openedWindow = window.open('about:blank', '_blank');
    if (!openedWindow) {
      this.error.set(t('Le navigateur a bloqué l’ouverture du document. Autorisez les fenêtres contextuelles puis réessayez.'));
      return;
    }
    openedWindow.opener = null;
    this.service.downloadSource(space.id, source.id, version).subscribe({
      next: ({ url }) => {
        openedWindow.location.href = url;
      },
      error: (error: unknown) => {
        openedWindow.close();
        this.fail(error);
      },
    });
  }

  protected createGroup(): void {
    this.clearMessages();
    this.busy.set(true);
    this.service.createGroup({
      name: this.newGroup.name.trim(),
      description: this.newGroup.description.trim() || undefined,
      schoolId: this.newGroup.schoolId || undefined,
    }).subscribe({
      next: (group) => {
        this.notice.set(t('Groupe créé.'));
        this.newGroup = { name: '', description: '', schoolId: '' };
        this.creatingGroup.set(false);
        this.busy.set(false);
        this.loadGroups(group.id);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected saveGroup(): void {
    const group = this.selectedGroup();
    if (!group) return;
    this.clearMessages();
    this.busy.set(true);
    this.service.updateGroup(group.id, {
      name: this.groupEdit.name.trim(),
      description: this.groupEdit.description.trim(),
    }).subscribe({
      next: () => {
        this.notice.set(t('Groupe mis à jour.'));
        this.busy.set(false);
        this.loadGroups(group.id);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected deleteGroup(group: DocumentGroup): void {
    if (!window.confirm(this.transloco.translate('Désactiver le groupe « {name} » ?', { name: group.name }))) return;
    this.clearMessages();
    this.busy.set(true);
    this.service.deactivateGroup(group.id).subscribe({
      next: () => {
        this.notice.set(t('Groupe désactivé.'));
        this.selectedGroupId.set(null);
        this.members.set([]);
        this.candidates.set([]);
        this.busy.set(false);
        this.loadGroups();
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected addCandidate(): void {
    const group = this.selectedGroup();
    if (!group || !this.candidateUserId) return;
    this.clearMessages();
    this.busy.set(true);
    this.service.addMember(group.id, this.candidateUserId).subscribe({
      next: (members) => {
        this.members.set(members);
        this.candidateUserId = '';
        this.notice.set(t('Membre ajouté au groupe.'));
        this.busy.set(false);
        this.loadCandidates(group.id);
        this.loadGroups(group.id);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected removeMember(member: GroupMember): void {
    const group = this.selectedGroup();
    if (!group) return;
    this.clearMessages();
    this.busy.set(true);
    this.service.removeMember(group.id, member.id).subscribe({
      next: () => {
        this.notice.set(t('Membre retiré du groupe.'));
        this.busy.set(false);
        this.loadMembers(group.id);
        this.loadCandidates(group.id);
        this.loadGroups(group.id);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected statusLabel(status: string): string {
    return ({
      PENDING: t('En attente'),
      PROCESSING: t('En traitement'),
      AVAILABLE: t('Disponible'),
      ERROR: t('Erreur'),
    } as Record<string, string>)[status] ?? status;
  }

  protected formatBytes(raw: string): string {
    const bytes = Number(raw);
    if (!Number.isFinite(bytes)) return '—';
    return bytes < 1024 * 1024
      ? `${Math.max(1, Math.round(bytes / 1024))} ${this.transloco.translate('Ko')}`
      : `${(bytes / (1024 * 1024)).toFixed(1)} ${this.transloco.translate('Mo')}`;
  }

  private sourceMetadata(edit = this.upload): SourceMetadata {
    const tags = edit.tags.split(',').map((tag) => tag.trim()).filter(Boolean);
    return {
      title: edit.title.trim() || undefined,
      author: edit.author.trim() || undefined,
      documentDate: edit.documentDate || undefined,
      tags,
      groupIds: this.auth.hasPermission('groups.read') ? this.sourceGroupIds() : undefined,
    };
  }

  private loadSchools(): void {
    this.service.listSchools().subscribe({
      next: (schools) => {
        this.schools.set(schools);
        if (schools.length === 1) {
          this.newSpace.schoolId = schools[0].id;
          this.newGroup.schoolId = schools[0].id;
        }
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  private loadSpaces(selectId?: string): void {
    this.service.listSpaces().subscribe({
      next: (spaces) => {
        this.spaces.set(spaces);
        const selected = selectId ?? this.selectedSpaceId();
        const nextId = selected && spaces.some((space) => space.id === selected) ? selected : null;
        this.selectedSpaceId.set(nextId);
        if (nextId) this.loadSources(nextId);
        else this.sources.set([]);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  private loadGroups(selectId?: string): void {
    if (!this.auth.hasPermission('groups.read')) {
      this.groups.set([]);
      return;
    }
    this.service.listGroups().subscribe({
      next: (groups) => {
        this.groups.set(groups);
        const selected = selectId ?? this.selectedGroupId();
        const nextId = selected && groups.some((group) => group.id === selected) ? selected : null;
        this.selectedGroupId.set(nextId);
        if (nextId) this.selectGroup(groups.find((group) => group.id === nextId)!);
        else {
          this.members.set([]);
          this.candidates.set([]);
        }
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  private loadSources(spaceId: string): void {
    this.expandedHistoryId.set(null);
    this.sourceHistories.set({});
    this.service.listSources(spaceId).subscribe({
      next: (sources) => this.sources.set(sources),
      error: (error: unknown) => this.fail(error),
    });
  }

  private loadMembers(groupId: string): void {
    this.service.listMembers(groupId).subscribe({
      next: (members) => this.members.set(members),
      error: (error: unknown) => this.fail(error),
    });
  }

  private loadCandidates(groupId: string): void {
    if (!this.auth.hasPermission('groups.write')) {
      this.candidates.set([]);
      return;
    }
    this.service.listCandidates(groupId).subscribe({
      next: (candidates) => {
        this.candidates.set(candidates);
        this.candidateUserId = candidates[0]?.id ?? '';
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  private clearMessages(): void {
    this.error.set('');
    this.notice.set('');
  }

  private fail(error: unknown): void {
    this.busy.set(false);
    const response = error as { error?: { message?: string | string[] }; message?: string };
    const message = response?.error?.message ?? response?.message;
    this.error.set(Array.isArray(message) ? message.join(' ') : message ?? t('Une erreur est survenue. Réessayez.'));
  }
}
