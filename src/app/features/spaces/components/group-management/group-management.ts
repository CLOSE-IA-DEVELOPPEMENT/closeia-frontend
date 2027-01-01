import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Observable } from 'rxjs';
import { Auth } from '../../../../core/auth/auth';
import { t } from '../../../../core/i18n/t';
import { Icon } from '../../../../shared/ui/icon/icon';
import {
  DocumentGroup,
  GroupMember,
  GroupMemberImportResult,
  SchoolOption,
} from '../../models/spaces.model';
import { SpacesService } from '../../services/spaces.service';

type Panel = 'create' | 'edit' | 'add' | 'import';

/** Onglet « Groupes » : les groupes, leurs membres, l'ajout un par un ou depuis Excel. */
@Component({
  selector: 'app-group-management',
  imports: [TranslocoPipe, FormsModule, Icon],
  templateUrl: './group-management.html',
  styleUrls: ['../../styles/common.css', './group-management.css'],
  host: { '(document:keydown.escape)': 'closePanel()' },
})
export class GroupManagement {
  private readonly transloco = inject(TranslocoService);
  private readonly service = inject(SpacesService);
  private readonly auth = inject(Auth);

  readonly groups = input.required<DocumentGroup[]>();
  readonly schools = input<SchoolOption[]>([]);
  /** La liste des groupes ou leur nombre de membres a changé. */
  readonly changed = output<void>();

  protected readonly canWrite = computed(() => this.auth.hasPermission('groups.write'));
  protected readonly selectedId = signal<string | null>(null);
  protected readonly selected = computed(
    () => this.groups().find((group) => group.id === this.selectedId()) ?? null,
  );
  protected readonly search = signal('');
  protected readonly filtered = computed(() => {
    const term = this.search().trim().toLocaleLowerCase('fr');
    return this.groups().filter((group) =>
      `${group.name} ${group.description ?? ''}`.toLocaleLowerCase('fr').includes(term),
    );
  });
  protected readonly members = signal<GroupMember[]>([]);
  protected readonly candidates = signal<GroupMember[]>([]);
  protected readonly candidateSearch = signal('');
  protected readonly shownCandidates = computed(() => {
    const term = this.candidateSearch().trim().toLocaleLowerCase('fr');
    return this.candidates()
      .filter((user) =>
        `${user.firstName} ${user.lastName} ${user.email}`.toLocaleLowerCase('fr').includes(term),
      )
      .slice(0, 50);
  });
  protected readonly panel = signal<Panel | null>(null);
  protected readonly file = signal<File | null>(null);
  protected readonly importResult = signal<GroupMemberImportResult | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected form = { name: '', description: '', schoolId: '' };

  protected select(group: DocumentGroup): void {
    this.clearMessages();
    this.members.set([]);
    this.selectedId.set(group.id);
    this.loadPeople();
  }

  protected back(): void {
    this.clearMessages();
    this.selectedId.set(null);
  }

  protected openForm(group: DocumentGroup | null): void {
    const schools = this.schools();
    this.form = {
      name: group?.name ?? '',
      description: group?.description ?? '',
      schoolId: group?.schoolId ?? (schools.length === 1 ? schools[0].id : ''),
    };
    this.open(group ? 'edit' : 'create');
  }

  protected openAdd(): void {
    this.candidateSearch.set('');
    this.open('add');
  }

  protected openImport(): void {
    this.file.set(null);
    this.importResult.set(null);
    this.open('import');
  }

  protected closePanel(): void {
    if (!this.busy()) this.panel.set(null);
  }

  protected submit(): void {
    if (this.panel() === 'import') this.importMembers();
    else this.saveGroup();
  }

  private saveGroup(): void {
    const group = this.panel() === 'edit' ? this.selected() : null;
    const name = this.form.name.trim();
    const description = this.form.description.trim();
    if (name.length < 2) {
      this.error.set(t('Donnez un nom au groupe.'));
      return;
    }
    if (!group && this.schools().length > 1 && !this.form.schoolId) {
      this.error.set(t('Choisissez un établissement.'));
      return;
    }
    const request = group
      ? this.service.updateGroup(group.id, { name, description })
      : this.service.createGroup({
          name,
          description: description || undefined,
          schoolId: this.form.schoolId || undefined,
        });
    this.run(request, () => {
      this.panel.set(null);
      this.notice.set(group ? t('Groupe mis à jour.') : t('Groupe créé.'));
    });
  }

  protected deactivate(group: DocumentGroup): void {
    const question = this.transloco.translate('Désactiver le groupe « {name} » ?', {
      name: group.name,
    });
    if (!window.confirm(question)) return;
    this.run(this.service.deactivateGroup(group.id), () => {
      this.panel.set(null);
      this.selectedId.set(null);
      this.notice.set(t('Groupe désactivé.'));
    });
  }

  protected add(user: GroupMember): void {
    const group = this.selected();
    if (!group) return;
    this.run(this.service.addMember(group.id, user.id), () => this.loadPeople());
  }

  protected remove(member: GroupMember): void {
    const group = this.selected();
    if (!group) return;
    this.run(this.service.removeMember(group.id, member.id), () => {
      this.notice.set(t('Membre retiré du groupe.'));
      this.loadPeople();
    });
  }

  protected onFile(event: Event): void {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0] ?? null;
    this.clearMessages();
    if (file && (!file.name.toLowerCase().endsWith('.xlsx') || file.size > 5 * 1024 * 1024)) {
      field.value = '';
      this.file.set(null);
      this.error.set(t('Choisissez un fichier .xlsx de 5 Mo maximum.'));
      return;
    }
    this.file.set(file);
  }

  private importMembers(): void {
    const group = this.selected();
    const file = this.file();
    if (!group || !file) {
      this.error.set(t('Sélectionnez le fichier Excel à importer.'));
      return;
    }
    this.run(this.service.importMembers(group.id, file), (result) => {
      this.importResult.set(result);
      this.file.set(null);
      this.loadPeople();
    });
  }

  protected downloadTemplate(): void {
    this.service.downloadMembersTemplate().subscribe({
      next: (file) => {
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'modele-membres-groupe.xlsx';
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected initials(user: GroupMember): string {
    return `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();
  }

  private open(panel: Panel): void {
    this.clearMessages();
    this.panel.set(panel);
  }

  private loadPeople(): void {
    const id = this.selectedId();
    if (!id) return;
    this.service.listMembers(id).subscribe({
      next: (members) => {
        if (this.selectedId() === id) this.members.set(members);
      },
      error: (error: unknown) => this.fail(error),
    });
    if (!this.canWrite()) return;
    this.service.listCandidates(id).subscribe({
      next: (candidates) => {
        if (this.selectedId() === id) this.candidates.set(candidates);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  private run<T>(request: Observable<T>, done: (result: T) => void): void {
    if (this.busy()) return;
    this.clearMessages();
    this.busy.set(true);
    request.subscribe({
      next: (result) => {
        this.busy.set(false);
        done(result);
        this.changed.emit();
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
    const message = (error as { error?: { message?: string | string[] } })?.error?.message;
    this.error.set(
      Array.isArray(message)
        ? message.join(' ')
        : (message ?? t('Une erreur est survenue. Réessayez.')),
    );
  }
}
