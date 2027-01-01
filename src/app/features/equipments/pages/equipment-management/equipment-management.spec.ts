import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { provideI18n } from '../../../../core/i18n/provide-i18n';
import { SpacesService } from '../../../spaces/services/spaces.service';
import { Equipment, EquipmentPayload } from '../../models/equipment.model';
import { EquipmentsService } from '../../services/equipments.service';
import { EquipmentManagement } from './equipment-management';

const manual = {
  id: 'd1',
  sourceKey: 'manual',
  title: 'Notice',
  version: 2,
  mimeType: 'application/pdf',
};
const projector: Equipment = {
  id: 'eq',
  spaceId: 'a',
  name: 'Vidéoprojecteur',
  description: null,
  location: 'Salle 3',
  qrPayload: 'closeia:equipment:eq',
  documents: [manual],
  steps: [
    {
      id: 's1',
      title: 'Allumer',
      instruction: 'Appuyer sur le bouton.',
      warning: null,
      proof: { ...manual, page: 4 },
    },
    { id: 's2', title: 'Brancher', instruction: 'Câble HDMI.', warning: 'Chaud', proof: null },
  ],
  createdAt: '2026-12-29T10:00:00.000Z',
  updatedAt: '2026-12-29T10:00:00.000Z',
};

describe('EquipmentManagement', () => {
  let fixture: ComponentFixture<EquipmentManagement>;
  let component: EquipmentManagement;
  const api = {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    qrCode: vi.fn(),
  };
  const element = () => fixture.nativeElement as HTMLElement;
  const text = () => element().textContent ?? '';
  const click = async (label: string) => {
    [...element().querySelectorAll('button')]
      .find((button) => button.textContent?.trim() === label)!
      .click();
    await fixture.whenStable();
  };
  const type = async (selector: string, value: string) => {
    const field = element().querySelector<HTMLInputElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };

  async function render(
    spaces = [
      { id: 'a', name: 'Salle info' },
      { id: 'b', name: 'Labo' },
    ],
  ) {
    await TestBed.configureTestingModule({
      imports: [EquipmentManagement],
      providers: [
        provideI18n(),
        { provide: EquipmentsService, useValue: api },
        {
          provide: SpacesService,
          useValue: {
            listSpaces: () => of(spaces),
            listSources: () => of([{ ...manual, status: 'AVAILABLE' }]),
          },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(EquipmentManagement);
    component = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    for (const mock of Object.values(api)) mock.mockReset();
    api.list.mockReturnValue(of([projector]));
  });

  it('lists the equipments of the first space', async () => {
    await render();
    expect(api.list).toHaveBeenCalledWith('a');
    expect(text()).toContain('Vidéoprojecteur');
    expect(text()).toContain('2 étape(s)');
    expect(text()).toContain('1 document(s)');
  });

  it('filters the equipments by name or location', async () => {
    await render();
    component.search.set('salle 3');
    expect(component.filteredEquipments()).toHaveLength(1);
    component.search.set('imprimante');
    expect(component.filteredEquipments()).toHaveLength(0);
  });

  it('asks for a space first', async () => {
    await render([]);
    expect(text()).toContain('Créez d’abord un espace documentaire');
    expect(text()).not.toContain('Nouvel équipement');
  });

  it('creates an equipment from the form', async () => {
    api.create.mockReturnValue(of({ ...projector, id: 'new', name: 'Imprimante' }));
    await render();
    await click('Nouvel équipement');
    await type('[name="name"]', 'Imprimante');
    await type('.step input', 'Allumer');
    await type('.step textarea', 'Appuyer.');
    await click('Enregistrer');
    expect(api.create).toHaveBeenCalledWith(
      'a',
      expect.objectContaining({
        name: 'Imprimante',
        steps: [expect.objectContaining({ title: 'Allumer', instruction: 'Appuyer.' })],
      }),
    );
    expect(api.create.mock.lastCall?.[1]).not.toHaveProperty('id');
    expect(text()).toContain('Fiche enregistrée.');
    expect(component.equipments().map(({ name }) => name)).toEqual([
      'Imprimante',
      'Vidéoprojecteur',
    ]);
  });

  it('does not send an incomplete step', async () => {
    await render();
    await click('Nouvel équipement');
    await type('[name="name"]', 'Imprimante');
    await click('Enregistrer');
    expect(api.create).not.toHaveBeenCalled();
    expect(text()).toContain('Chaque étape doit avoir un titre et une consigne.');
  });

  it('reorders steps and keeps their identifiers', async () => {
    api.update.mockReturnValue(of(projector));
    await render();
    await click('Modifier');
    component.moveStep(0, 1);
    await click('Enregistrer');
    const payload = api.update.mock.lastCall?.[1] as EquipmentPayload;
    expect(payload.steps.map(({ id }) => id)).toEqual(['s2', 's1']);
    expect(payload.steps[1]).toMatchObject({ sourceKey: 'manual', page: 4 });
  });

  it('clears the proofs of an unlinked document', async () => {
    await render();
    await click('Modifier');
    component.toggleSource('manual');
    expect(component.draft()).toMatchObject({ sourceKeys: [] });
    expect(component.draft()!.steps[0]).toMatchObject({ sourceKey: null, page: null });
  });

  it('keeps the form open when the server refuses', async () => {
    api.update.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'Refusé.' } })),
    );
    await render();
    await click('Modifier');
    await click('Enregistrer');
    expect(text()).toContain('Refusé.');
    expect(component.draft()).not.toBeNull();
  });

  it('deletes only after a confirmation', async () => {
    api.delete.mockReturnValue(of(undefined));
    await render();
    await click('Supprimer');
    expect(api.delete).not.toHaveBeenCalled();
    await click('Oui, supprimer');
    expect(api.delete).toHaveBeenCalledWith('eq');
    expect(text()).toContain('Aucun équipement dans cet espace.');
  });

  it('shows the QR code and frees it when closed', async () => {
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:qr');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    api.qrCode.mockReturnValue(of(new Blob(['<svg/>'], { type: 'image/svg+xml' })));
    await render();
    await click('QR code');
    expect(element().querySelector('.qr img')?.getAttribute('src')).toBe('blob:qr');
    await click('Fermer');
    expect(revoke).toHaveBeenCalledWith('blob:qr');
    create.mockRestore();
    revoke.mockRestore();
  });

  it('ignores the slow answer of a previous space', async () => {
    const slow = new Subject<Equipment[]>();
    api.list.mockReturnValueOnce(slow).mockReturnValueOnce(of([]));
    await render();
    component.selectSpace('b');
    slow.next([projector]);
    expect(component.equipments()).toEqual([]);
  });
});
