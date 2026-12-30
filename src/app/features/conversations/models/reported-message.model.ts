import { t } from '../../../core/i18n/t';

/** Motifs proposés par l'application mobile. */
export type ReportReason =
  | 'incorrect'
  | 'bad_source'
  | 'incomplete'
  | 'off_topic'
  | 'inappropriate'
  | 'other';

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  incorrect: t('Information incorrecte'),
  bad_source: t('Source incorrecte ou introuvable'),
  incomplete: t('Réponse incomplète'),
  off_topic: t('Réponse hors sujet'),
  inappropriate: t('Contenu inapproprié'),
  other: t('Autre motif'),
};

export type ReportedMessagesPeriod = 'ALL' | 'WEEK' | 'MONTH' | 'CUSTOM';

export interface ReportedMessage {
  id: string;
  question: string;
  answer: string;
  reportedAt: string;
  answeredAt: string;
  modelProvider: string | null;
  modelName: string | null;
  /** Absent si le signalement vient d'une ancienne version de l'application. */
  reason: ReportReason | null;
  comment: string | null;
  conversation: {
    id: string;
    title: string;
  };
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    schoolName: string | null;
  };
}

export interface ReportedMessagesQuery {
  page: number;
  limit: number;
  search?: string;
  from?: string;
  to?: string;
  schoolId?: string;
}

export interface ReportedMessagesPage {
  items: ReportedMessage[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
