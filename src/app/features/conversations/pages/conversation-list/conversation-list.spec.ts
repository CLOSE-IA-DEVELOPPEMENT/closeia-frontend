import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { provideI18n } from '../../../../core/i18n/provide-i18n';
import { Auth } from '../../../../core/auth/auth';
import { EtablissementsService } from '../../../etablissements/services/etablissements.service';
import { ReportedMessage } from '../../models/reported-message.model';
import { ReportedMessagesService } from '../../services/reported-messages.service';
import { ConversationList } from './conversation-list';

describe('ConversationList', () => {
  let component: ConversationList;
  let fixture: ComponentFixture<ConversationList>;
  const requests: unknown[] = [];
  const deletedIds: string[] = [];
  let reportData: ReportedMessage[];
  const sampleReport: ReportedMessage = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    question: 'Quelle est la date de l’examen ?',
    answer: 'L’examen aura lieu en juin.',
    reportedAt: '2026-12-12T10:20:00.000Z',
    answeredAt: '2026-12-12T10:19:59.000Z',
    modelProvider: 'google',
    modelName: 'gemini-3.8-flash',
    reason: 'bad_source',
    comment: 'La page citée ne parle pas de l’examen.',
    conversation: {
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      title: 'Calendrier des examens',
    },
    user: {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      email: 'awa@example.test',
      firstName: 'Awa',
      lastName: 'Diallo',
      schoolName: 'Institut Exemple',
    },
  };

  beforeEach(async () => {
    requests.length = 0;
    deletedIds.length = 0;
    reportData = [sampleReport];
    await TestBed.configureTestingModule({
      imports: [ConversationList],
      providers: [
        provideI18n(),
        {
          provide: ReportedMessagesService,
          useValue: {
            list: (query: unknown) => {
              requests.push(query);
              return of({
                items: reportData,
                meta: {
                  total: reportData.length,
                  page: 1,
                  limit: 20,
                  totalPages: Math.max(1, Math.ceil(reportData.length / 20)),
                },
              });
            },
            remove: (id: string) => {
              deletedIds.push(id);
              reportData = reportData.filter((report) => report.id !== id);
              return of(void 0);
            },
          },
        },
        {
          provide: EtablissementsService,
          useValue: { list: () => of({ data: [] }) },
        },
        {
          provide: Auth,
          useValue: {
            user: () => ({ roles: ['PLATFORM_ADMIN'], permissions: [] }),
            hasPermission: () => false,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ConversationList);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('loads the paginated reports using the default weekly filter', () => {
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      page: 1,
      limit: 20,
    });
    expect((requests[0] as { from?: string; to?: string }).from).toBeTruthy();
    expect((requests[0] as { from?: string; to?: string }).to).toBeTruthy();
  });

  it('shows the remove action for a platform administrator', () => {
    expect(fixture.nativeElement.querySelector('.delete-report-button')).not.toBeNull();
  });

  it('shows the reported question, answer and model when details are opened', () => {
    fixture.nativeElement.querySelector('.details-button').click();
    fixture.detectChanges();

    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain(sampleReport.question);
    expect(content).toContain(sampleReport.answer);
    expect(content).toContain(sampleReport.modelName);
    expect(content).toContain(sampleReport.user.email);
  });

  it('shows why the answer was reported', () => {
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.report-reason')?.textContent).toContain(
      'Source incorrecte ou introuvable',
    );

    page.querySelector<HTMLButtonElement>('.details-button')?.click();
    fixture.detectChanges();

    expect(page.querySelector('.reason-panel')?.textContent).toContain(sampleReport.comment);
  });

  it('handles a report sent without a reason or comment', () => {
    component.items.set([{ ...sampleReport, reason: null, comment: null }]);
    component.toggleDetails(sampleReport.id);
    fixture.detectChanges();

    const panel = (fixture.nativeElement as HTMLElement).querySelector('.reason-panel');
    expect(panel?.textContent).toContain('Motif non précisé');
    expect(panel?.textContent).toContain('Aucun commentaire.');
  });

  it('confirms and dismisses a report while keeping the conversation intact', async () => {
    fixture.nativeElement.querySelector('.delete-report-button').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'La conversation, la question et la réponse resteront conservées.',
    );

    fixture.nativeElement.querySelector('.confirm-delete-button').click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(deletedIds).toEqual([sampleReport.id]);
    expect(component.items()).toEqual([]);
    expect(component.meta().total).toBe(0);
    expect(fixture.nativeElement.querySelector('.confirm-dialog')).toBeNull();
  });
});
