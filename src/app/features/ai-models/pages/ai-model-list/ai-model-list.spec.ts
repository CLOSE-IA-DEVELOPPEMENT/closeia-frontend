import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { provideI18n } from '../../../../core/i18n/provide-i18n';
import { AiModelsOverview } from '../../models/ai-model.model';
import { AiModelsService } from '../../services/ai-models.service';
import { AiModelList } from './ai-model-list';

describe('AiModelList', () => {
  const model = (id: string, answers = 0, errors = 0) => ({
    id,
    name: id,
    description: '',
    answers,
    errors,
    errorRate: answers ? errors / answers : 0,
  });
  const overview: AiModelsOverview = {
    currentId: 'defaut',
    defaultId: 'defaut',
    changedAt: null,
    criterion: { days: 30, minRate: 0.05, minErrors: 5, minAnswers: 50 },
    changeRecommended: false,
    models: [model('defaut', 60, 1), model('autre')],
  };

  async function setup(data: Partial<AiModelsOverview>) {
    const change = vi.fn(() => of(null));
    await TestBed.configureTestingModule({
      imports: [AiModelList],
      providers: [
        provideI18n(),
        provideRouter([]),
        {
          provide: AiModelsService,
          useValue: { overview: () => of({ ...overview, ...data }), change },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AiModelList);
    await fixture.whenStable();
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    return { fixture, page, change, button: page.querySelector<HTMLButtonElement>('li button')! };
  }

  it('keeps other models locked until the criterion is reached', async () => {
    const { button, page } = await setup({});
    expect(button.disabled).toBe(true);
    expect(page.textContent).toContain('Critère non atteint');
  });

  it('changes the model after confirmation once the criterion is reached', async () => {
    const { fixture, button, page, change } = await setup({ changeRecommended: true });
    button.click();
    fixture.detectChanges();
    expect(change).not.toHaveBeenCalled();
    page.querySelector<HTMLButtonElement>('[role="alertdialog"] .primary')!.click();
    expect(change).toHaveBeenCalledWith('autre');
  });

  it('always allows going back to the default model', async () => {
    const { button } = await setup({ currentId: 'autre' });
    expect(button.disabled).toBe(false);
  });
});
