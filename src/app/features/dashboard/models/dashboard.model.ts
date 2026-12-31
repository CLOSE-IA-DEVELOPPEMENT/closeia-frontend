export type DashboardUserStatus = 'ACTIVE' | 'INVITED' | 'SUSPENDED';

export interface DashboardSummary {
  generatedAt: string;
  scope: 'platform' | 'school';
  users: {
    total: number;
    active: number;
    invited: number;
    suspended: number;
    monthlyRegistrations: { month: string; count: number }[];
  };
  schools: {
    total: number;
    active: number;
    inactive: number;
    recent: {
      id: string;
      name: string;
      city: string | null;
      active: boolean;
      createdAt: string;
      userCount: number;
    }[];
  };
  spaces: { total: number };
  sources: {
    total: number;
    pending: number;
    processing: number;
    available: number;
    error: number;
    recentErrors: {
      id: string;
      spaceId: string;
      spaceName: string;
      title: string;
      updatedAt: string;
      detail?: string | null;
    }[];
  };
  /** Chiffres de l'assistant sur les derniers jours. */
  ai?: {
    days: number;
    questions: number;
    insufficient: number;
    insufficientRate: number;
    averageMs: number | null;
    inputTokens: number;
    outputTokens: number;
    modelErrors: number;
    reports: number;
    pendingReports: number;
  };
}
