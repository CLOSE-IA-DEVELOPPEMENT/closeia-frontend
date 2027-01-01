import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { provideI18n } from '../../../../core/i18n/provide-i18n';
import { PlacesService } from '../../services/places.service';
import { PlaceManagement, codeFromName } from './place-management';

const api = { list: vi.fn(), create: vi.fn(), delete: vi.fn(), qrCode: vi.fn() };

async function render() {
  await TestBed.configureTestingModule({
    imports: [PlaceManagement],
    providers: [provideI18n(), { provide: PlacesService, useValue: api }],
  }).compileComponents();
  const fixture = TestBed.createComponent(PlaceManagement);
  await fixture.whenStable();
  return fixture;
}

describe('PlaceManagement', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.list.mockReturnValue(of([]));
  });

  it('turns a name into a code accepted by the server', () => {
    expect(codeFromName(' Bibliothèque – 1er étage ')).toBe('BIBLIOTHEQUE-1ER-ETAGE');
    expect(codeFromName('é'.repeat(60))).toHaveLength(40);
  });

  it('creates a place and lists it', async () => {
    api.create.mockImplementation((payload) => of({ ...payload, id: 'p' }));
    const fixture = await render();
    const page = fixture.componentInstance;
    page.startCreate();
    page.patch({ name: ' Salle 12 ', eastWest: 4.5, west: true, northSouth: null as never, floor: 1 });
    page.save();
    expect(api.create).toHaveBeenCalledWith({
      name: 'Salle 12',
      code: 'SALLE-12',
      description: '',
      x: -4.5,
      y: 0,
      floor: 1,
    });
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Salle 12');
  });

  it('filters by floor and previews the new place among those of its floor', async () => {
    const place = (id: string, floor: number) => ({
      id,
      floor,
      code: id,
      name: id,
      description: '',
      x: 1,
      y: 2,
    });
    api.list.mockReturnValue(of([place('a', 0), place('b', 1)]));
    const page = (await render()).componentInstance;
    page.floor.set(1);
    expect(page.filteredPlaces().map(({ id }) => id)).toEqual(['b']);
    page.startCreate();
    page.patch({ northSouth: 8, south: true });
    expect(page.previewPoints()).toEqual([
      expect.objectContaining({ id: 'b' }),
      expect.objectContaining({ id: 'draft', x: 0, y: -8 }),
    ]);
  });

  it('refuses an empty name and shows the reason given by the server', async () => {
    const page = (await render()).componentInstance;
    page.startCreate();
    page.save();
    expect(api.create).not.toHaveBeenCalled();
    expect(page.error()).not.toBe('');

    const message = 'Ce code existe déjà dans votre établissement.';
    api.create.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { message } })),
    );
    page.patch({ name: 'Salle 12' });
    page.save();
    expect(page.error()).toBe(message);
  });
});
