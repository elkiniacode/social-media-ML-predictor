// --- ENUM TYPES (Aligned 1:1 with Supabase) ---
export type Platform = 'tiktok' | 'youtube' | 'instagram' | 'linkedin';
export type ContentTier = '1_discovery' | '2_personal_experiment' | '3_opinion';
export type TopicCategory =
  | 'quantum' | 'biology' | 'biotech' | 'ai_tools'
  | 'business_ai' | 'education' | 'fitness' | 'lifestyle' | 'other';
export type HookType =
  | 'scale_contrast' | 'cost_contrast' | 'ethics_price_scale'
  | 'personal_failure_arc' | 'interactive_challenge' | 'competition_narrative'
  | 'time_contrast' | 'opinion' | 'other';
export type ExperimentStatus = 'pending' | 'in_progress' | 'complete' | 'failed';
export type RuleResult = 'pass' | 'fail' | 'partial' | 'na';
export type DecisionType = 'posted' | 'skipped' | 'revised';
export type Grade = 'A' | 'B' | 'C' | 'D';

// --- DATABASE TABLES (Aligned 1:1 with Supabase columns) ---
export interface Video {
  id: string;
  video_code: string;
  title: string;
  platform: Platform;
  post_date: string | null;
  video_length_s: number | null;
  content_tier: ContentTier | null;
  topic_category: TopicCategory | null;
  hook_type: HookType | null;
  hook_formula: string | null;
  views: number | null;
  avg_watch_s: number | null;
  completion_pct: number | null;
  new_followers: number | null;
  likes: number | null;
  comments: number | null;
  saves: number | null;
  shares: number | null;
  fyp_pct: number | null;
  search_pct: number | null;
  profile_pct: number | null;
  following_pct: number | null;
  thumbnail_score: number | null;
  script_score: number | null;
  dropoff_second: number | null;
  experiment_id: string | null;
  notes: string | null;
  skip_rate: number | null;
  contaminated: boolean;
  vpd: number | null;
  external_id: string | null;
  rules_passed_count: number | null;
  created_at: string;
  updated_at: string;
}

export interface RuleCheck {
  id: string;
  video_id: string;
  r1_contrast_number: RuleResult;
  r2_single_subject: RuleResult;
  r3a_thumbnail_structure: RuleResult;
  r3b_thumbnail_specificity: RuleResult;
  r4_cta_comments: RuleResult;
  r5_tech_lane: RuleResult;
  r6_discovery_tier: RuleResult;
  r7_thumbnail_kills: RuleResult;
  r8_first_2_seconds: RuleResult;
  r9_tone_match: RuleResult;
  total_score: number;
  notes: string | null;
  created_at: string;
}

export interface AudienceSnapshot {
  id: string;
  video_id: string;
  snapshot_date: string;
  male_pct: number | null;
  female_pct: number | null;
  other_pct: number | null;
  age_18_24_pct: number | null;
  age_25_34_pct: number | null;
  age_35_44_pct: number | null;
  age_45_54_pct: number | null;
  age_55_plus_pct: number | null;
  colombia_pct: number | null;
  mexico_pct: number | null;
  usa_pct: number | null;
  argentina_pct: number | null;
  ecuador_pct: number | null;
  venezuela_pct: number | null;
  other_geo_pct: number | null;
  new_viewers_pct: number | null;
  returning_viewers_pct: number | null;
  non_followers_pct: number | null;
  followers_pct: number | null;
  created_at: string;
}

export interface Experiment {
  id: string;
  experiment_code: string;
  variable_tested: string;
  video_code: string;
  platform: Platform | null;
  register_date: string;
  status: ExperimentStatus;
  pred_views_low: number | null;
  pred_views_high: number | null;
  pred_followers_low: number | null;
  pred_followers_high: number | null;
  pred_completion_pct: number | null;
  thumbnail_score: number | null;
  script_score: number | null;
  model_version: string | null;
  actual_views_7d: number | null;
  actual_views_30d: number | null;
  actual_followers: number | null;
  actual_completion: number | null;
  prediction_accuracy_pct: number | null;
  key_learning: string | null;
  falsification_condition: string | null;
  confirmation_condition: string | null;
  notes: string | null;
  sub_label: string | null;
  tp_penalty: number | null;
  created_at: string;
  updated_at: string;
}

export interface ThumbnailTest {
  id: string;
  video_id: string;
  experiment_id: string | null;
  thumbnail_label: string;
  score: number | null;
  description: string | null;
  views_obtained: number | null;
  ctr_pct: number | null;
  winner: boolean;
  notes: string | null;
  created_at: string;
}

export interface PredictionDecision {
  id: string;
  created_at: string;
  video_working_title: string;
  predicted_views: number | null;
  ci_low: number | null;
  ci_high: number | null;
  grade: Grade | null;
  decision: DecisionType;
  skip_reason: string | null;
  actual_views: number | null;
}

export interface ModelRule {
  id: string;
  rule_code: string;
  name: string;
  description: string;
  evidence_for: string | null;
  evidence_against: string | null;
  confirming_videos: string[] | null;
  status: string;
  confidence: string | null;
  weight: number;
  version_added: string;
  version_updated: string | null;
  notes: string | null;
  created_at: string;
}

export interface TopicPerformance {
  id: string;
  topic_category: TopicCategory;
  platform: Platform;
  sample_size: number | null;
  avg_views: number | null;
  median_views: number | null;
  avg_completion: number | null;
  avg_followers: number | null;
  avg_male_pct: number | null;
  avg_colombia_pct: number | null;
  avg_age_25_34: number | null;
  last_calculated: string;
}

// --- API ENVELOPE ---
export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  meta: {
    model_version: string;
    video_count: number;
    page?: number;
    limit?: number;
    total?: number;
  };
}

// --- ML SERVICE TYPES ---
export interface PredictRequest {
  content_tier: ContentTier;
  thumbnail_score: number;
  rules_passed: number;
  video_length_s: number;
  platform: Platform;
  topic_category: TopicCategory;
  hook_type: HookType;
  post_day_of_week: number;
  post_hour: number;
}

export interface PredictResponse {
  predicted_views: number;
  ci_low: number;
  ci_high: number;
  grade: Grade;
  confidence_pct: number;
  videos_used: number;
  model_phase: 1 | 2;
}

// --- CSV DIFF ---
export interface CsvDiffSummary {
  new: Array<{ video_code: string; title: string }>;
  updated: Array<{ video_code: string; changes: string[] }>;
  errors: Array<{ row: number; message: string }>;
}

// --- RETRAIN STATUS ---
export interface RetrainStatus {
  needs_retraining: boolean;
  current_video_count: number;
  last_trained_at: string | null;
  last_alpha: number | null;
  last_r2: number | null;
  model_phase: 1 | 2;
  next_phase_at: number;
}

// --- AUDIENCE PROFILE (ML Service response for D7) ---
export interface AudienceProfile {
  core_persona: {
    gender_profile: { male: number; female: number };
    age_profile: { age_18_24: number; age_25_34: number; age_35_44: number; age_45_plus: number };
    geography_profile: { colombia: number; latam_other: number; global: number };
    avg_completion_pct: number;
    top_topics: TopicCategory[];
  };
  segments: Array<{
    label: 'Sub-A' | 'Sub-B';
    name: string;
    pct_of_views: number;
    top_content_tier: ContentTier;
    platform_affinity: Platform;
    fkv: number;
  }>;
  per_video_drift: Array<{
    video_id: string;
    similarity_score: number;
    drift_alert: boolean;
  }>;
  persona_confidence_pct: number;
}
