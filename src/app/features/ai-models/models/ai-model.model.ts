export interface AiModel {
  id: string;
  name: string;
  description: string;
  answers: number;
  errors: number;
  /** Entre 0 et 1. */
  errorRate: number;
}

export interface AiModelsOverview {
  currentId: string;
  defaultId: string;
  changedAt: string | null;
  criterion: { days: number; minRate: number; minErrors: number; minAnswers: number };
  changeRecommended: boolean;
  models: AiModel[];
}
