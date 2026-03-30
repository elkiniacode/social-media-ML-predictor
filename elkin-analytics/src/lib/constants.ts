export const MODEL_VERSION = 'v2.3';
export const MAX_RULE_SCORE = 13;
export const TIER_THRESHOLDS = {
  tier1_min: 8,  // 8-13 = Tier 1 (Discovery)
  tier2_min: 4,  // 4-7  = Tier 2 (Experiment)
  // <4 = Tier 3 (Opinion)
} as const;

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 50;
export const MAX_LIMIT = 100;

export const WARN_BELOW_VIDEOS = 30;
export const PHASE2_THRESHOLD = 40;
export const KMEANS_THRESHOLD = 50;

export const ML_TIMEOUT_MS = 45_000;
export const ML_SPINNER_DELAY_MS = 3_000;

export const LOO_CV_DEPLOY_GATE = 0.40;
export const LOO_CV_TARGET = 0.50;

export const PREDICT_RATE_LIMIT = 30; // requests per minute

export const PERSONA_DRIFT_ALERT = 70; // similarity_score below this = drift alert

export const RULE_WEIGHTS = {
  R1: 2,
  R2: 1,
  R3a: 2,
  R3b: 1,
  R4: 1,
  R5: 1,
  R6: 1,
  R7: 2,
  R8: 1,
  R9: 1,
} as const;
