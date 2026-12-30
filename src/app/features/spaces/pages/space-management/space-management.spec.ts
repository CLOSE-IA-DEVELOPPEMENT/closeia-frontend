import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { provideI18n } from '../../../../core/i18n/provide-i18n';
import { Auth } from '../../../../core/auth/auth';
import {
  DocumentGroup,
  DocumentSource,
  DocumentSpace,
} from '../../models/spaces.model';
import { SpacesService } from '../../services/spaces.service';
import { SpaceManagement } from './space-management';

describe('SpaceManagement', () => {
  let fixture: ComponentFixture<SpaceManagement>;

  const spaces: DocumentSpace[] = [
    {
      id: 'space-school',
      schoolId: 'school-1',
      name: 'Cours de mathématiques',
      description: 'Cours et exercices',
      language: 'fr',
      privacy: 'SCHOOL',
      documentCount: 2,
      processingCount: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    },
    {
      id: 'space-private',
      schoolId: 'school-1',
      name: 'Notes personnelles',
      description: null,
      language: 'fr',
      privacy: 'PRIVATE',
      documentCount: 0,
      processingCount: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    },
  ];
  const sources: DocumentSource[] = [
    {
      id: 'source-available',
      sourceKey: 'key-available',
      version: 1,
      title: 'Algèbre.pdf',
      author: 'Équipe pédagogique',
      documentDate: null,
      tags: ['algèbre'],
      status: 'AVAILABLE',
      originalName: 'algebre.pdf',
      mimeType: 'application/pdf',
      sizeBytes: '1024',
      groups: [],
      updatedAt: '2026-01-02T00:00:00.000Z',
    },
    {
      id: 'source-error',
      sourceKey: 'key-error',
      version: 1,
      title: 'Géométrie.pdf',
      author: null,
      documentDate: null,
      tags: ['géométrie'],
      status: 'ERROR',
      originalName: 'geometrie.pdf',
      mimeType: 'application/pdf',
      sizeBytes: '2048',
      groups: [],
      updatedAt: '2026-01-02T00:00:00.000Z',
    },
  ];

  const groups: DocumentGroup[] = [
    {
      id: 'group-1',
      schoolId: 'school-1',
      name: 'L3 Informatique',
      description: null,
      isActive: true,
      memberCount: 2,
    },
  ];
  const created: unknown[] = [];
  const updated: unknown[] = [];

  beforeEach(async () => {
    created.length = 0;
    updated.length = 0;
    const service = {
      listSchools: () => of([{ id: 'school-1', name: 'École', code: 'E1' }]),
      listSpaces: () => of(spaces),
      listGroups: () => of(groups),
      audience: () => of({ classNames: ['3e A'], roles: [{ code: 'STUDENT', name: 'Étudiant' }] }),
      createSpace: (payload: unknown) => {
        created.push(payload);
        return of(spaces[0]);
      },
      updateSource: (_space: string, _source: string, metadata: unknown) => {
        updated.push(metadata);
        return of(sources[0]);
      },
      listSources: (spaceId: string) => of(spaceId === 'space-school' ? sources : []),
    };
    await TestBed.configureTestingModule({
      imports: [SpaceManagement],
      providers: [
        provideI18n(),
        { provide: SpacesService, useValue: service },
        { provide: Auth, useValue: { hasPermission: () => true } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SpaceManagement);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  const page = () => fixture.nativeElement as HTMLElement;
  const button = (text: string) =>
    [...page().querySelectorAll('button')].find((item) => item.textContent?.includes(text))!;
  const click = (text: string) => {
    button(text).click();
    fixture.detectChanges();
  };
  const type = (selector: string, value: string) => {
    const field = page().querySelector<HTMLInputElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  it('filters spaces by search text and privacy', () => {
    type('input[type="search"]', 'notes');
    expect(page().querySelectorAll('.card')).toHaveLength(1);
    expect(page().textContent).toContain('Notes personnelles');

    type('input[type="search"]', '');
    click('École');
    expect(page().querySelectorAll('.card')).toHaveLength(1);
    expect(page().textContent).toContain('Cours de mathématiques');
  });

  it('filters documents by processing status', () => {
    click('Cours de mathématiques');
    click('En erreur');
    expect(page().textContent).toContain('Géométrie.pdf');
    expect(page().textContent).not.toContain('Algèbre.pdf');
  });

  it('requires the owning groups when a space is reserved to groups', async () => {
    click('Créer un espace');
    await fixture.whenStable();
    type('[name="spaceName"]', 'Réseaux');
    page().querySelectorAll<HTMLInputElement>('input[name="spacePrivacy"]')[1].click();
    await fixture.whenStable();
    fixture.detectChanges();

    click('Créer l’espace');
    expect(created).toEqual([]);
    expect(page().querySelector('.panel-error')?.textContent).toContain('au moins un groupe');

    page().querySelector<HTMLInputElement>('.option input')!.click();
    click('Créer l’espace');
    expect(created).toEqual([
      expect.objectContaining({ name: 'Réseaux', privacy: 'GROUPS', groupIds: ['group-1'] }),
    ]);
  });

  it('shares a document with a class only', async () => {
    click('Cours de mathématiques');
    click('Modifier et partager');
    await fixture.whenStable();
    page().querySelectorAll<HTMLInputElement>('input[name="audience"]')[1].click();
    fixture.detectChanges();

    click('Enregistrer');
    expect(updated).toEqual([]);

    [...page().querySelectorAll<HTMLLabelElement>('.option')]
      .find((option) => option.textContent?.includes('3e A'))!
      .click();
    click('Enregistrer');
    expect(updated).toEqual([
      expect.objectContaining({ groupIds: [], classNames: ['3e A'], roleCodes: [] }),
    ]);
  });
});
