export type ReportedMessagesPeriod = 'ALL' | 'WEEK' | 'MONTH' | 'CUSTOM';

export interface ReportedMessage {
  id: string;
  question: string;
  answer: string;
  reportedAt: string;
  answeredAt: string;
  modelProvider: string | null;
  modelName: string | null;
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
