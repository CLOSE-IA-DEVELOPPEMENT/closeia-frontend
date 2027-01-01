import {
  Component,
  OnInit,
  WritableSignal,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { t } from '../../../../core/i18n/t';
import { Auth } from '../../../../core/auth/auth';
import { Icon, IconName } from '../../../../shared/ui/icon/icon';
import { GroupManagement } from '../../components/group-management/group-management';
import {
  AudienceOptions,
  DocumentGroup,
  DocumentSource,
  DocumentSpace,
  SchoolOption,
  SourceMetadata,
  SourceStatus,
  SpacePrivacy,
} from '../../models/spaces.model';
import { SpacesService } from '../../services/spaces.service';

type ManagementTab = 'spaces' | 'groups';
type Panel = 'create' | 'settings' | 'upload' | 'edit';

/** Rôles par défaut, avant la réponse du serveur. */
const ROLE_NAMES: Record<string, string> = {
  STUDENT: t('Étudiant'),
  STAFF: t('Personnel'),
  GUEST: t('Invité'),
};

const emptySpace = () => ({
  name: '',
  description: '',
  language: 'fr',
  privacy: 'SCHOOL' as SpacePrivacy,
  schoolId: '',
});
const emptySource = () => ({ title: '', author: '', documentDate: '', tags: '' });

@Component({
  selector: 'app-space-management',
  imports: [TranslocoPipe, FormsModule, Icon, GroupManagement],
  templateUrl: './space-management.html',
  styleUrls: ['../../styles/common.css', './space-management.css'],
  host: {
    '(document:keydown.escape)': 'closePanel()',
    '(document:click)': 'closeMenus($event)',
  },
})
export class SpaceManagement implements OnInit {
  private readonly transloco = inject(TranslocoService);
  private readonly service = inject(SpacesService);
  protected readonly auth = inject(Auth);

  /** « ?space=… » : espace à ouvrir, par exemple depuis une alerte. */
  readonly space = input<string>();

  protected readonly activeTab = signal<ManagementTab>('spaces');
  protected readonly spaces = signal<DocumentSpace[]>([]);
  protected readonly groups = signal<DocumentGroup[]>([]);
  protected readonly schools = signal<SchoolOption[]>([]);
  protected readonly sources = signal<DocumentSource[]>([]);
  protected readonly selectedSpaceId = signal<string | null>(null);
  /** Formulaire ouvert dans le panneau latéral. */
  protected readonly panel = signal<Panel | null>(null);
  /** Groupes auxquels appartient l'espace en cours de création ou de modification. */
  protected readonly spaceGroupIds = signal<string[]>([]);
  /** false : tous ceux qui voient l'espace ; true : seulement les destinataires choisis. */
  protected readonly restricted = signal(false);
  protected readonly sourceClassNames = signal<string[]>([]);
  protected readonly sourceRoleCodes = signal<string[]>([]);
  protected readonly audience = signal<AudienceOptions>({ classNames: [], roles: [] });
  protected readonly sourceGroupIds = signal<string[]>([]);
  protected readonly expandedHistoryId = signal<string | null>(null);
  protected readonly sourceHistories = signal<Record<string, DocumentSource[]>>({});
  protected readonly spaceSearch = signal('');
  protected readonly spacePrivacyFilter = signal<SpacePrivacy | 'ALL'>('ALL');
  protected readonly sourceSearch = signal('');
  protected readonly sourceStatusFilter = signal<SourceStatus | 'ALL'>('ALL');
  protected readonly busy = signal(false);
  protected readonly retryingId = signal<string | null>(null);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly selectedSpace = computed(
    () => this.spaces().find((space) => space.id === this.selectedSpaceId()) ?? null,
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
  protected readonly filteredSources = computed(() => {
    const term = this.sourceSearch().trim().toLocaleLowerCase('fr');
    const status = this.sourceStatusFilter();
    return this.sources().filter((source) => {
      const matchesTerm =
        !term ||
        `${source.title} ${source.originalName} ${source.author ?? ''} ${source.tags.join(' ')}`
          .toLocaleLowerCase('fr')
          .includes(term);
      // « En traitement » regroupe l'attente et l'indexation, comme le compteur affiché.
      const shown = source.status === 'PENDING' ? 'PROCESSING' : source.status;
      return matchesTerm && (status === 'ALL' || shown === status);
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
  protected readonly statusFilters = computed(() => {
    const counts = this.sourceStatusCounts();
    const filters: { value: SourceStatus | 'ALL'; label: string; count: number }[] = [
      { value: 'ALL', label: t('Tous'), count: this.sources().length },
      { value: 'AVAILABLE', label: t('Disponibles'), count: counts.AVAILABLE },
      { value: 'PROCESSING', label: t('En traitement'), count: counts.PENDING + counts.PROCESSING },
      { value: 'ERROR', label: t('En erreur'), count: counts.ERROR },
    ];
    return filters.filter(({ value, count }) => value === 'ALL' || count > 0);
  });
  protected readonly canWrite = computed(() => this.auth.hasPermission('spaces.write'));
  /** Groupes proposés pour un document : ceux de l'espace s'il est réservé à des groupes. */
  protected readonly sourceGroupOptions = computed(() => {
    const space = this.selectedSpace();
    if (!space) return [];
    return this.groups().filter(
      (group) =>
        group.schoolId === space.schoolId &&
        (space.privacy !== 'GROUPS' || (space.groupIds ?? []).includes(group.id)),
    );
  });

  protected readonly privacyFilters: readonly { value: SpacePrivacy | 'ALL'; label: string }[] = [
    { value: 'ALL', label: t('Tous') },
    { value: 'SCHOOL', label: t('École') },
    { value: 'GROUPS', label: t('Groupes') },
    { value: 'PRIVATE', label: t('Privés') },
  ];
  protected readonly privacyChoices: readonly {
    value: SpacePrivacy;
    label: string;
    hint: string;
  }[] = [
    {
      value: 'SCHOOL',
      label: t('Toute l’école'),
      hint: t('Les étudiants et le personnel de l’établissement.'),
    },
    {
      value: 'GROUPS',
      label: t('Des groupes précis'),
      hint: t('Seulement les membres des groupes que vous choisissez.'),
    },
    {
      value: 'PRIVATE',
      label: t('Privé'),
      hint: t('Seulement les administrateurs. Aucun étudiant ne le voit.'),
    },
  ];

  protected spaceForm = emptySpace();
  protected sourceForm = emptySource();
  protected selectedFile: File | null = null;
  protected editedSource: DocumentSource | null = null;

  constructor() {
    effect(() => {
      const id = this.space();
      untracked(() => {
        if (id) this.activeTab.set('spaces');
        this.loadSpaces(id);
      });
    });
  }

  ngOnInit(): void {
    this.loadSchools();
    if (this.auth.hasPermission('groups.read')) this.loadGroups();
  }

  protected setTab(tab: ManagementTab): void {
    this.activeTab.set(tab);
    this.backToOverview();
  }

  protected backToOverview(): void {
    this.selectedSpaceId.set(null);
    this.panel.set(null);
    this.clearMessages();
  }

  protected closePanel(): void {
    if (!this.busy()) this.panel.set(null);
  }

  /** Referme les menus « … » quand on clique ailleurs, ou sur l'une de leurs actions. */
  protected closeMenus(event: Event): void {
    const target = event.target as Element;
    document.querySelectorAll('app-space-management details.menu[open]').forEach((menu) => {
      if (!menu.querySelector('summary')?.contains(target)) menu.removeAttribute('open');
    });
  }

  protected openCreateSpace(): void {
    this.spaceForm = emptySpace();
    if (this.schools().length === 1) this.spaceForm.schoolId = this.schools()[0].id;
    this.spaceGroupIds.set([]);
    this.openPanel('create');
  }

  protected openSpaceSettings(space: DocumentSpace): void {
    this.spaceForm = {
      name: space.name,
      description: space.description ?? '',
      language: space.language,
      privacy: space.privacy,
      schoolId: space.schoolId,
    };
    this.spaceGroupIds.set(space.groupIds ?? []);
    this.openPanel('settings');
  }

  protected openUpload(space: DocumentSpace): void {
    this.sourceForm = emptySource();
    this.selectedFile = null;
    this.setAudience([], [], []);
    this.loadAudience(space.schoolId);
    this.openPanel('upload');
  }

  protected openSourceEdit(space: DocumentSpace, source: DocumentSource): void {
    this.editedSource = source;
    this.sourceForm = {
      title: source.title,
      author: source.author ?? '',
      documentDate: source.documentDate ?? '',
      tags: source.tags.join(', '),
    };
    this.setAudience(
      source.groups.map((group) => group.id),
      source.classNames ?? [],
      source.roleCodes ?? [],
    );
    this.loadAudience(space.schoolId);
    this.openPanel('edit');
  }

  /** Groupes de l'établissement choisi dans le formulaire d'espace. */
  protected formGroups(): DocumentGroup[] {
    return this.groups().filter((group) => group.schoolId === this.spaceForm.schoolId);
  }

  protected onFormSchoolChange(): void {
    this.spaceGroupIds.set([]);
  }

  protected toggle(list: WritableSignal<string[]>, value: string): void {
    list.update((values) =>
      values.includes(value) ? values.filter((item) => item !== value) : [...values, value],
    );
  }

  /** Classes connues de l'école, plus celles déjà choisies qui n'ont plus d'étudiant. */
  protected classOptions(): string[] {
    return [...new Set([...this.audience().classNames, ...this.sourceClassNames()])];
  }

  protected roleName(code: string): string {
    return this.audience().roles.find((role) => role.code === code)?.name ?? ROLE_NAMES[code] ?? code;
  }

  protected privacyIcon(privacy: SpacePrivacy): IconName {
    return privacy === 'SCHOOL' ? 'school' : privacy === 'GROUPS' ? 'users' : 'shield';
  }

  protected privacyLabel(privacy: SpacePrivacy): string {
    return privacy === 'SCHOOL'
      ? t('Toute l’école')
      : privacy === 'GROUPS'
        ? t('Groupes')
        : t('Privé');
  }

  /** Noms des groupes auxquels appartient l'espace. */
  protected ownerGroups(space: DocumentSpace): string[] {
    const ids = new Set(space.groupIds ?? []);
    return (space.groups ?? []).filter((group) => ids.has(group.id)).map((group) => group.name);
  }

  protected selectSpace(space: DocumentSpace): void {
    this.sources.set([]);
    this.sourceSearch.set('');
    this.sourceStatusFilter.set('ALL');
    this.expandedHistoryId.set(null);
    this.selectedSpaceId.set(space.id);
    this.clearMessages();
    this.loadSources(space.id);
  }

  protected saveSpace(): void {
    const editing = this.panel() === 'settings' ? this.selectedSpace() : null;
    const { name, description, language, privacy, schoolId } = this.spaceForm;
    if (name.trim().length < 2) {
      this.error.set(t('Donnez un nom à l’espace.'));
      return;
    }
    if (!editing && this.schools().length > 1 && !schoolId) {
      this.error.set(t('Choisissez un établissement.'));
      return;
    }
    if (privacy === 'GROUPS' && !this.spaceGroupIds().length) {
      this.error.set(t('Choisissez au moins un groupe auquel appartient cet espace.'));
      return;
    }
    const payload = {
      name: name.trim(),
      description: description.trim(),
      language,
      privacy,
      groupIds: privacy === 'GROUPS' ? this.spaceGroupIds() : [],
    };
    this.clearMessages();
    this.busy.set(true);
    const request = editing
      ? this.service.updateSpace(editing.id, payload)
      : this.service.createSpace({ ...payload, schoolId: schoolId || undefined });
    request.subscribe({
      next: (space) => {
        this.panel.set(null);
        this.notice.set(editing ? t('Paramètres de l’espace enregistrés.') : t('Espace créé.'));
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
        this.panel.set(null);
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

  protected uploadSource(): void {
    const space = this.selectedSpace();
    const file = this.selectedFile;
    if (!space || !file) {
      this.error.set(t('Choisissez un fichier à importer.'));
      return;
    }
    if (!this.audienceIsValid()) return;
    this.clearMessages();
    this.busy.set(true);
    this.service.uploadSource(space.id, file, this.sourceMetadata(space)).subscribe({
      next: (source) => {
        this.notice.set(
          source.status === 'AVAILABLE'
            ? t('Source importée et indexée. Elle est maintenant disponible dans les recherches.')
            : source.status === 'ERROR'
              ? t('Document importé, mais l’assistant ne peut pas encore le lire. La raison est indiquée sous son titre.')
              : t('Source importée. Son traitement documentaire est en cours.'),
        );
        this.selectedFile = null;
        this.panel.set(null);
        this.busy.set(false);
        this.loadSources(space.id);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected saveSource(): void {
    const space = this.selectedSpace();
    const source = this.editedSource;
    if (!space || !source || !this.audienceIsValid()) return;
    this.clearMessages();
    this.busy.set(true);
    this.service.updateSource(space.id, source.id, this.sourceMetadata(space)).subscribe({
      next: () => {
        this.notice.set(t('Document mis à jour.'));
        this.panel.set(null);
        this.busy.set(false);
        this.loadSpaces(space.id);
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
    }).subscribe({
      next: (updated) => {
        this.notice.set(this.transloco.translate('Version {n} importée. La version précédente est conservée.', { n: updated.version }));
        this.busy.set(false);
        this.loadSources(space.id);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  /** En erreur, ou bloqué « en traitement » depuis plus de cinq minutes. */
  protected canRetry(source: DocumentSource): boolean {
    if (source.status === 'AVAILABLE' || !this.canWrite()) return false;
    return (
      source.status === 'ERROR' || Date.now() - new Date(source.updatedAt).getTime() > 5 * 60_000
    );
  }

  protected retrySource(source: DocumentSource): void {
    const space = this.selectedSpace();
    if (!space || this.busy()) return;
    this.clearMessages();
    this.busy.set(true);
    this.retryingId.set(source.id);
    this.service.retrySource(space.id, source.id).subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.retryingId.set(null);
        if (updated.status === 'AVAILABLE') {
          this.notice.set(t('Document indexé. L’assistant peut maintenant l’utiliser.'));
        } else {
          this.error.set(t('Le document n’a toujours pas pu être indexé. La raison est indiquée sous son titre.'));
        }
        this.loadSources(space.id);
      },
      error: (error: unknown) => {
        this.retryingId.set(null);
        this.fail(error);
      },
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

  protected statusLabel(status: string): string {
    return ({
      PENDING: t('En attente'),
      PROCESSING: t('En traitement'),
      AVAILABLE: t('Disponible'),
      ERROR: t('Erreur'),
    } as Record<string, string>)[status] ?? status;
  }

  protected formatDate(date: string): string {
    return new Intl.DateTimeFormat(this.transloco.getActiveLang(), { dateStyle: 'medium' }).format(
      new Date(date),
    );
  }

  protected formatBytes(raw: string): string {
    const bytes = Number(raw);
    if (!Number.isFinite(bytes)) return '—';
    return bytes < 1024 * 1024
      ? `${Math.max(1, Math.round(bytes / 1024))} ${this.transloco.translate('Ko')}`
      : `${(bytes / (1024 * 1024)).toFixed(1)} ${this.transloco.translate('Mo')}`;
  }

  private openPanel(panel: Panel): void {
    this.clearMessages();
    this.panel.set(panel);
  }

  private setAudience(groupIds: string[], classNames: string[], roleCodes: string[]): void {
    this.sourceGroupIds.set(groupIds);
    this.sourceClassNames.set(classNames);
    this.sourceRoleCodes.set(roleCodes);
    this.restricted.set(groupIds.length + classNames.length + roleCodes.length > 0);
  }

  private audienceIsValid(): boolean {
    const chosen =
      this.sourceGroupIds().length + this.sourceClassNames().length + this.sourceRoleCodes().length;
    if (!this.restricted() || chosen > 0 || this.selectedSpace()?.privacy === 'PRIVATE') return true;
    this.error.set(t('Choisissez au moins un groupe, une classe ou un rôle.'));
    return false;
  }

  private loadAudience(schoolId: string): void {
    this.service.audience(schoolId).subscribe({
      next: (audience) => this.audience.set(audience),
      error: (error: unknown) => this.fail(error),
    });
  }

  private sourceMetadata(space: DocumentSpace): SourceMetadata {
    const { title, author, documentDate, tags } = this.sourceForm;
    const shared = this.restricted() && space.privacy !== 'PRIVATE';
    return {
      title: title.trim() || undefined,
      author: author.trim(),
      documentDate: documentDate || undefined,
      tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
      // Sans le droit de lire les groupes, on ne touche pas à ceux déjà choisis.
      groupIds: !this.auth.hasPermission('groups.read')
        ? undefined
        : shared
          ? this.sourceGroupIds()
          : [],
      classNames: shared ? this.sourceClassNames() : [],
      roleCodes: shared ? this.sourceRoleCodes() : [],
    };
  }

  private loadSchools(): void {
    this.service.listSchools().subscribe({
      next: (schools) => {
        this.schools.set(schools);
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

  protected loadGroups(): void {
    this.service.listGroups().subscribe({
      next: (groups) => this.groups.set(groups),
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
