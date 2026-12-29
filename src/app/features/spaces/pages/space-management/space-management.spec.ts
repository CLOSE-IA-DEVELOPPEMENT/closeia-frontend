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

  beforeEach(async () => {
    const service = {
      listSchools: () => of([]),
      listSpaces: () => of(spaces),
      listGroups: () => of([] as DocumentGroup[]),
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

  it('filters spaces by search text and privacy', () => {
    const search = fixture.nativeElement.querySelector(
      'input[placeholder="Rechercher un espace, établissement…"]',
    ) as HTMLInputElement;
    search.value = 'notes';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.overview-card')).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('Notes personnelles');

    search.value = '';
    search.dispatchEvent(new Event('input'));
    const privacy = fixture.nativeElement.querySelector('.overview-view select') as HTMLSelectElement;
    privacy.value = 'SCHOOL';
    privacy.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.overview-card')).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('Cours de mathématiques');
  });

  it('filters document sources by processing status', () => {
    (fixture.nativeElement.querySelector('.overview-card') as HTMLButtonElement).click();
    fixture.detectChanges();

    const status = fixture.nativeElement.querySelector(
      '.source-browser-toolbar select',
    ) as HTMLSelectElement;
    status.value = 'ERROR';
    status.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Géométrie.pdf');
    expect(fixture.nativeElement.textContent).not.toContain('Algèbre.pdf');
  });
});
