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

/** Cause retenue par l'administrateur. Seule « model » compte dans le critère de changement de modèle. */
export type ReportCause = 'document' | 'missing' | 'retrieval' | 'model' | 'unfounded';

export const REPORT_CAUSES: readonly { code: ReportCause; label: string; hint: string }[] = [
  {
    code: 'document',
    label: t('Le document contient l’erreur'),
    hint: t('Remplacez ensuite le document dans la page Espaces.'),
  },
  {
    code: 'missing',
    label: t('L’information manque dans les documents'),
    hint: t('Ajoutez ensuite un document dans la page Espaces.'),
  },
  {
    code: 'retrieval',
    label: t('Le mauvais passage a été cité'),
    hint: t('Le document est bon, mais l’IA s’est appuyée sur un autre passage.'),
  },
  {
    code: 'model',
    label: t('Le bon passage est cité, mais la réponse est fausse'),
    hint: t('Erreur du modèle d’IA : elle compte dans le critère de changement de modèle.'),
  },
  {
    code: 'unfounded',
    label: t('Signalement non fondé'),
    hint: t('La réponse de l’IA était correcte.'),
  },
];

export type ReportStatus = 'pending' | 'handled';

export interface ReportReferenceView {
  marker: number;
  documentName: string;
  version: string;
  page: number | null;
  excerpt: string;
  spaceName: string | null;
}

export interface ReportHandlingPayload {
  cause: ReportCause;
  reply: string;
}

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
  references: ReportReferenceView[];
  status: ReportStatus;
  cause: ReportCause | null;
  /** Réponse lue par l'étudiant dans l'application. */
  reply: string | null;
  handledAt: string | null;
  handledBy: string | null;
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
  status?: ReportStatus;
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
