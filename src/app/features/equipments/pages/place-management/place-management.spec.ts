import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { placeKind } from '../../utils/place-kind';
import { provideI18n } from '../../../../core/i18n/provide-i18n';
import { PlacesService } from '../../services/places.service';
import { PlaceManagement, codeFromName } from './place-management';

const api = { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(), qrCode: vi.fn() };

const place = (id: string, floor: number) => ({
  id,
  floor,
  code: id,
  name: id,
  description: '',
  x: 1,
  y: 2,
  width: null,
  depth: null,
});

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
      width: null,
      depth: null,
    });
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Salle 12');
  });

  it('maps one floor and previews the new place among those of its floor', async () => {
    api.list.mockReturnValue(of([place('a', 0), place('b', 1)]));
    const page = (await render()).componentInstance;
    expect(page.mapPoints().map(({ id }) => id)).toEqual(['a']);
    page.select('b');
    expect(page.mapPoints().map(({ id }) => id)).toEqual(['b']);
    page.startCreate();
    page.patch({ northSouth: 8, south: true });
    expect(page.previewPoints()).toEqual([
      expect.objectContaining({ id: 'b' }),
      expect.objectContaining({ id: 'draft', x: 0, y: -8 }),
    ]);
  });

  it('moves a pin only after confirmation', async () => {
    api.list.mockReturnValue(of([place('a', 0)]));
    api.update.mockImplementation((id, changes) => of({ ...place(id, 0), ...changes }));
    const page = (await render()).componentInstance;
    page.onMoved({ id: 'a', x: 5, y: -3 });
    expect(page.mapPoints()[0]).toMatchObject({ x: 5, y: -3 });
    expect(api.update).not.toHaveBeenCalled();
    page.saveMove();
    expect(api.update).toHaveBeenCalledWith('a', { x: 5, y: -3 });
    expect(page.places()[0]).toMatchObject({ x: 5, y: -3 });
    expect(page.move()).toBeNull();
  });

  it('edits a place without touching its printed code', async () => {
    api.list.mockReturnValue(of([place('a', 0)]));
    api.update.mockImplementation((id, changes) => of({ ...place(id, 0), ...changes }));
    const page = (await render()).componentInstance;
    page.startEdit(page.places()[0]);
    page.patch({ name: 'Bibliothèque', width: 8 });
    page.save();
    expect(api.update).not.toHaveBeenCalled(); // un seul côté de la salle
    page.patch({ depth: 6 });
    page.save();
    expect(api.update.mock.calls[0][1]).toMatchObject({ name: 'Bibliothèque', width: 8, depth: 6 });
    expect(api.update.mock.calls[0][1]).not.toHaveProperty('code');
  });

  it('chooses an icon from the name', () => {
    expect(placeKind('Bibliothèque').icon).toBe('book');
    expect(placeKind('Salle informatique').icon).toBe('monitor');
    expect(placeKind('Jardin').icon).toBe('mapPin');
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
