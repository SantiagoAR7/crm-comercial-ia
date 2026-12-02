export type DraftEmail = {
  template: string;
  days: number;
  months: number;
  time: string | null;
  repeat: number | null;
  enabled: boolean;
};
export type StageSettings = { note: string; draft: DraftEmail[] };
export type BoardSettings = {
  order: string[];
  rules: Record<string, StageSettings>;
  defaults: Record<string, DraftEmail[]>;
};

export type PublishedRule = {
  version: number;
  snapshot: StageSettings;
  published_at: string;
};

export type StageActivation = { version: number; active: boolean; updatedAt: string };
export type ActivationStatus = { ready: boolean; stages: Record<string, StageActivation> };
