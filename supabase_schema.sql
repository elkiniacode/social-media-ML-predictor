-- ============================================================
-- ELKIN_IA ANALYTICS SYSTEM — Supabase Schema v2.3
-- Stack: elkin-analytics (Next.js/Vercel) + elkin-ml-service (FastAPI/Railway)
-- Updated: March 28, 2026 — synced from elkin_ia_brain_v2.xlsx
-- Videos: 21 total (V001–V015 including sub-variants)
-- ============================================================

-- ── ENUM TYPES ────────────────────────────────────────────────
CREATE TYPE platform_type AS ENUM ('tiktok', 'youtube', 'instagram', 'linkedin');
CREATE TYPE content_tier AS ENUM ('1_discovery', '2_personal_experiment', '3_opinion');
CREATE TYPE topic_category AS ENUM ('quantum', 'biology', 'biotech', 'ai_tools', 'business_ai', 'education', 'fitness', 'lifestyle', 'other');
CREATE TYPE hook_type AS ENUM ('scale_contrast', 'cost_contrast', 'ethics_price_scale', 'personal_failure_arc', 'interactive_challenge', 'competition_narrative', 'time_contrast', 'opinion', 'other');
CREATE TYPE experiment_status AS ENUM ('pending', 'in_progress', 'complete', 'failed');
CREATE TYPE rule_result AS ENUM ('pass', 'fail', 'partial', 'na');

-- ── TABLE 1: VIDEOS ──────────────────────────────────────────
-- One row per video-platform combination
CREATE TABLE videos (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_code          TEXT NOT NULL,          -- e.g. V001, V002 (same code across platforms)
  title               TEXT NOT NULL,
  platform            platform_type NOT NULL,
  post_date           DATE,
  video_length_s      INTEGER,               -- seconds
  content_tier        content_tier,
  topic_category      topic_category,
  hook_type           hook_type,
  hook_formula        TEXT,                  -- A, B, C, D, E from our model

  -- Performance metrics
  views               INTEGER,
  avg_watch_s         NUMERIC(6,2),
  completion_pct      NUMERIC(5,2),
  new_followers       INTEGER,
  likes               INTEGER,
  comments            INTEGER,
  saves               INTEGER,
  shares              INTEGER,

  -- Traffic
  fyp_pct             NUMERIC(5,2),          -- % from For You / suggested
  search_pct          NUMERIC(5,2),
  profile_pct         NUMERIC(5,2),
  following_pct       NUMERIC(5,2),

  -- Quality scores (set manually or by Claude analysis)
  thumbnail_score     NUMERIC(3,1),          -- /10
  script_score        NUMERIC(3,1),          -- /10
  dropoff_second      INTEGER,               -- second where majority leaves

  -- Experiment linkage
  experiment_id       TEXT,                  -- e.g. ELK-001

  -- Metadata
  notes               TEXT,

  -- S1: New columns (v2.3)
  skip_rate           NUMERIC(5,2),          -- Instagram skip rate % (compare vs 79.3% habitual)
  contaminated        BOOLEAN DEFAULT FALSE, -- WhatsApp-shared = exclude from ML training
  vpd                 NUMERIC(8,2),          -- views per day (calculated)
  external_id         TEXT,                  -- YouTube/TikTok video ID for dedup (Session 3)

  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ── TABLE 2: RULE CHECKS ─────────────────────────────────────
-- Per video: which of the 9 rules passed/failed (weighted scoring, max 13)
CREATE TABLE rule_checks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id    UUID REFERENCES videos(id) ON DELETE CASCADE,
  r1_contrast_number       rule_result DEFAULT 'na',  -- weight: 2
  r2_single_subject        rule_result DEFAULT 'na',  -- weight: 1
  r3a_thumbnail_structure  rule_result DEFAULT 'na',  -- weight: 2 (large number + face)
  r3b_thumbnail_specificity rule_result DEFAULT 'na', -- weight: 1 (specific/scientific numbers)
  r4_cta_comments          rule_result DEFAULT 'na',  -- weight: 1
  r5_tech_lane             rule_result DEFAULT 'na',  -- weight: 1
  r6_discovery_tier        rule_result DEFAULT 'na',  -- weight: 1
  r7_thumbnail_kills       rule_result DEFAULT 'na',  -- weight: 2
  r8_first_2_seconds       rule_result DEFAULT 'na',  -- weight: 1 (TikTok only)
  r9_tone_match            rule_result DEFAULT 'na',  -- weight: 1 (thumbnail tone = content tone)
  total_score              INTEGER GENERATED ALWAYS AS (
    (CASE WHEN r1_contrast_number = 'pass' THEN 2 ELSE 0 END) +
    (CASE WHEN r2_single_subject = 'pass' THEN 1 ELSE 0 END) +
    (CASE WHEN r3a_thumbnail_structure = 'pass' THEN 2 ELSE 0 END) +
    (CASE WHEN r3b_thumbnail_specificity = 'pass' THEN 1 ELSE 0 END) +
    (CASE WHEN r4_cta_comments = 'pass' THEN 1 ELSE 0 END) +
    (CASE WHEN r5_tech_lane = 'pass' THEN 1 ELSE 0 END) +
    (CASE WHEN r6_discovery_tier = 'pass' THEN 1 ELSE 0 END) +
    (CASE WHEN r7_thumbnail_kills = 'pass' THEN 2 ELSE 0 END) +
    (CASE WHEN r8_first_2_seconds = 'pass' THEN 1 ELSE 0 END) +
    (CASE WHEN r9_tone_match = 'pass' THEN 1 ELSE 0 END)
  ) STORED,
  notes       TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── TABLE 3: AUDIENCE SNAPSHOTS ──────────────────────────────
-- Demographic data per video (from TikTok/YT analytics)
CREATE TABLE audience_snapshots (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id        UUID REFERENCES videos(id) ON DELETE CASCADE,
  snapshot_date   DATE DEFAULT CURRENT_DATE,

  -- Gender
  male_pct        NUMERIC(5,2),
  female_pct      NUMERIC(5,2),
  other_pct       NUMERIC(5,2),

  -- Age buckets
  age_18_24_pct   NUMERIC(5,2),
  age_25_34_pct   NUMERIC(5,2),
  age_35_44_pct   NUMERIC(5,2),
  age_45_54_pct   NUMERIC(5,2),
  age_55_plus_pct NUMERIC(5,2),

  -- Geography (top 6)
  colombia_pct    NUMERIC(5,2),
  mexico_pct      NUMERIC(5,2),
  usa_pct         NUMERIC(5,2),
  argentina_pct   NUMERIC(5,2),
  ecuador_pct     NUMERIC(5,2),
  venezuela_pct   NUMERIC(5,2),
  other_geo_pct   NUMERIC(5,2),

  -- Viewer type
  new_viewers_pct       NUMERIC(5,2),
  returning_viewers_pct NUMERIC(5,2),
  non_followers_pct     NUMERIC(5,2),
  followers_pct         NUMERIC(5,2),

  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ── TABLE 4: EXPERIMENTS ─────────────────────────────────────
CREATE TABLE experiments (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  experiment_code     TEXT UNIQUE NOT NULL,  -- ELK-001a, ELK-001b, etc.
  variable_tested     TEXT NOT NULL,
  video_code          TEXT NOT NULL,
  platform            platform_type,
  register_date       DATE NOT NULL,
  status              experiment_status DEFAULT 'pending',

  -- Predictions
  pred_views_low      INTEGER,
  pred_views_high     INTEGER,
  pred_followers_low  INTEGER,
  pred_followers_high INTEGER,
  pred_completion_pct NUMERIC(5,2),
  thumbnail_score     NUMERIC(3,1),
  script_score        NUMERIC(3,1),
  model_version       TEXT DEFAULT 'v2.3',

  -- Actuals (filled when results arrive)
  actual_views_7d     INTEGER,
  actual_views_30d    INTEGER,
  actual_followers    INTEGER,
  actual_completion   NUMERIC(5,2),

  -- Analysis
  prediction_accuracy_pct NUMERIC(5,2) GENERATED ALWAYS AS (
    CASE
      WHEN actual_views_30d IS NOT NULL AND pred_views_high > 0
      THEN ROUND(
        100.0 - ABS(actual_views_30d - (pred_views_low + pred_views_high) / 2.0)
        / ((pred_views_low + pred_views_high) / 2.0) * 100, 1
      )
      ELSE NULL
    END
  ) STORED,

  key_learning        TEXT,
  falsification_condition TEXT,
  confirmation_condition  TEXT,
  notes               TEXT,

  -- S2: New columns (v2.3)
  sub_label           TEXT,                  -- 'a','b' for ELK-001a/ELK-001b
  tp_penalty          NUMERIC(4,2),          -- temporal penalty (1.0 fresh, 0.15-0.25 old)

  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ── TABLE 5: THUMBNAIL TESTS ─────────────────────────────────
-- A/B test results for thumbnails
CREATE TABLE thumbnail_tests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id        UUID REFERENCES videos(id) ON DELETE CASCADE,
  experiment_id   UUID REFERENCES experiments(id),
  thumbnail_label TEXT NOT NULL,             -- 'A', 'B', 'Winner'
  score           NUMERIC(3,1),
  description     TEXT,
  views_obtained  INTEGER,
  ctr_pct         NUMERIC(5,2),
  winner          BOOLEAN DEFAULT FALSE,
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ── TABLE 6: MODEL RULES ─────────────────────────────────────
-- Track evolution of the 9 rules over time
CREATE TABLE model_rules (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_code           TEXT NOT NULL,         -- R1, R2, R3a, R3b, ... R9
  name                TEXT NOT NULL,
  description         TEXT NOT NULL,
  evidence_for        TEXT,
  evidence_against    TEXT,
  confirming_videos   TEXT[],                -- array of video_codes
  status              TEXT DEFAULT 'candidate', -- candidate, confirmed, updated, deprecated
  confidence          TEXT,                  -- HIGH, MEDIUM, LOW + data point count
  weight              INTEGER DEFAULT 1,     -- scoring weight in checklist
  version_added       TEXT NOT NULL,
  version_updated     TEXT,
  notes               TEXT,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ── TABLE 7: TOPIC PERFORMANCE ───────────────────────────────
-- Aggregated view: topic × platform performance
-- (populated by analysis scripts, not direct input)
CREATE TABLE topic_performance (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_category  topic_category NOT NULL,
  platform        platform_type NOT NULL,
  sample_size     INTEGER,
  avg_views       NUMERIC(10,2),
  median_views    NUMERIC(10,2),
  avg_completion  NUMERIC(5,2),
  avg_followers   NUMERIC(6,2),
  avg_male_pct    NUMERIC(5,2),
  avg_colombia_pct NUMERIC(5,2),
  avg_age_25_34   NUMERIC(5,2),
  last_calculated TIMESTAMPTZ DEFAULT NOW()
);

-- ── TABLE 8: PREDICTION DECISIONS (S4 — new) ────────────────
-- Tracks what user decided after seeing a prediction
CREATE TABLE prediction_decisions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  video_working_title TEXT NOT NULL,
  predicted_views     INTEGER,
  ci_low              INTEGER,
  ci_high             INTEGER,
  grade               TEXT CHECK (grade IN ('A','B','C','D')),
  decision            TEXT CHECK (decision IN ('posted','skipped','revised')) NOT NULL,
  skip_reason         TEXT,
  actual_views        INTEGER
);


-- ── VIEWS (for Looker Studio) ─────────────────────────────────

-- Master analytics view — joins everything
CREATE VIEW v_full_analytics AS
SELECT
  v.video_code,
  v.title,
  v.platform,
  v.post_date,
  v.video_length_s,
  v.content_tier,
  v.topic_category,
  v.hook_type,
  v.views,
  v.avg_watch_s,
  v.completion_pct,
  v.new_followers,
  v.likes,
  v.comments,
  v.saves,
  v.thumbnail_score,
  v.script_score,
  v.dropoff_second,
  v.fyp_pct,
  v.contaminated,
  v.skip_rate,
  v.vpd,
  rc.total_score AS rules_passed_count,
  a.male_pct,
  a.age_25_34_pct,
  a.age_18_24_pct,
  a.colombia_pct,
  v.experiment_id,
  -- Derived metrics
  CASE WHEN v.views > 0 THEN ROUND(v.new_followers::NUMERIC / v.views * 1000, 2) ELSE NULL END AS followers_per_1k_views,
  CASE WHEN v.views > 0 THEN ROUND(v.saves::NUMERIC / v.views * 1000, 2) ELSE NULL END AS saves_per_1k_views,
  CASE WHEN v.views > 0 AND v.video_length_s > 0 THEN ROUND(v.avg_watch_s / v.video_length_s * 100, 2) ELSE NULL END AS watch_pct
FROM videos v
LEFT JOIN rule_checks rc ON rc.video_id = v.id
LEFT JOIN audience_snapshots a ON a.video_id = v.id;

-- Experiment results view
CREATE VIEW v_experiment_results AS
SELECT
  e.experiment_code,
  e.sub_label,
  e.variable_tested,
  e.video_code,
  e.platform,
  e.register_date,
  e.status,
  e.pred_views_low,
  e.pred_views_high,
  e.actual_views_7d,
  e.actual_views_30d,
  e.prediction_accuracy_pct,
  e.actual_followers,
  e.thumbnail_score,
  e.script_score,
  e.model_version,
  e.tp_penalty,
  e.key_learning
FROM experiments e
ORDER BY e.register_date DESC;


-- ── INDEXES ───────────────────────────────────────────────────
CREATE INDEX idx_videos_platform ON videos(platform);
CREATE INDEX idx_videos_content_tier ON videos(content_tier);
CREATE INDEX idx_videos_post_date ON videos(post_date);
CREATE INDEX idx_videos_topic ON videos(topic_category);
CREATE INDEX idx_videos_contaminated ON videos(contaminated);
CREATE INDEX idx_videos_external_id ON videos(external_id);
CREATE INDEX idx_audience_video ON audience_snapshots(video_id);
CREATE INDEX idx_rules_video ON rule_checks(video_id);
CREATE INDEX idx_decisions_created ON prediction_decisions(created_at DESC);
CREATE INDEX idx_decisions_decision ON prediction_decisions(decision);


-- ══════════════════════════════════════════════════════════════
-- SEED DATA
-- ══════════════════════════════════════════════════════════════

-- ── SEED: MODEL RULES (9 rules: R1-R9, R3 split into R3a/R3b) ──
INSERT INTO model_rules (rule_code, name, description, evidence_for, evidence_against, confirming_videos, status, confidence, weight, version_added, version_updated) VALUES
('R1','Contrast number in sentence 1','Specific quantified contrast before 5-second mark. Not a concept — a number.',
 'Protein: 200K×70yr → 11.2K. Biocomputer: $35K+800K → best script.',
 'Alpha School: number at 0:23 → 473.',
 ARRAY['V004','V009','V001','V002','V003','V006'], 'confirmed', 'HIGH — 6 data points', 2, 'v1.0', NULL),
('R2','Single subject only','One topic per video. Every additional subject bleeds attention.',
 'Training (one arc) → 920. Quantum → 4.3K. Biocomputer (one topic) → decent retention.',
 'Alpha School (4 subjects) → 473.',
 ARRAY['V004','V008','V011','V003','V009'], 'confirmed', 'HIGH — 5 data points', 1, 'v1.0', NULL),
('R3a','Thumbnail: large number + shocked face','Must communicate contrast without reading. Large number visible, shocked face, visual contrast.',
 'Protein IG: skip 36.1% vs 79.3% habitual. Protein YT new thumb: 23.7 F/KV. Image 4 split-screen (9.1/10).',
 'Training video (bending on grass) → 920 despite Tier 2 script.',
 ARRAY['V001','V003','V005c','V005d','V004','V006','V008'], 'confirmed', 'HIGH — 7 data points', 2, 'v1.0', 'v2.3'),
('R3b','Thumbnail numbers must be specific/scientific','Specific scientific numbers self-select interested audience before algorithm acts.',
 'Protein IG: skip rate 36.1% vs 79.3% habitual baseline. 5.3 saves/1K views.',
 'No counter-evidence yet.',
 ARRAY['V005c','V005d','V004'], 'confirmed', 'HIGH — 3 data points', 1, 'v2.3', NULL),
('R4','CTA generating keyword comments','Ask viewers to write specific word. Low friction, high algorithm reward.',
 'Proteína CTA → 91 comments, 119 followers from one video.',
 'No counter-evidence.',
 ARRAY['V004','V002','V003','V009'], 'confirmed', 'HIGH — 4 data points', 1, 'v1.0', NULL),
('R5','Stay in science/tech/business-AI lane','Personal life, fitness, lifestyle consistently underperform. Audience follows the explainer, not the person.',
 'Fitness: 633-920. Mujeres/cachos: 357. Every off-lane video underperforms 3-8x.',
 'Training (920) shows personal+AI can work at Tier 2 max.',
 ARRAY['V011','V013','V014','V010','V007'], 'confirmed', 'HIGH — 5 data points', 1, 'v1.0', NULL),
('R6','Discovery > experiment > opinion','Tier hierarchy confirmed across 3 platforms. Each tier 3-8x lower than above.',
 'Discovery avg 6,300. Experiment avg 920. Opinion avg 450.',
 'No exception found.',
 ARRAY['V004','V010','V011','V001','V002','V013'], 'confirmed', 'HIGH — 6 data points', 1, 'v2.1', NULL),
('R7','Thumbnail failure kills any content tier','Bad thumbnail = absolute ceiling ~1,000 views regardless of content quality.',
 '4 confirmed: Protein YT old (764), Training TT (920), Biocomputer YT old (918), Biocomputer YT new (701).',
 'No counter-evidence — every bad thumbnail under 1K.',
 ARRAY['V005','V009','V011','V009b'], 'confirmed', 'HIGHEST — 4 data points, 0 exceptions', 2, 'v2.1', NULL),
('R8','First 2 seconds must match thumbnail — TikTok ONLY','Face must appear in first 2 seconds on TikTok. Mismatch = bait-and-switch → 0:02 cliff. YouTube does NOT show this pattern.',
 'Biocomputer TikTok: 9.5/10 thumb → 0.17% completion. Drop at 0:02. Stock footage opened.',
 'YouTube does NOT show this pattern. Biocomputer YT: 35.6% completion despite same mismatch.',
 ARRAY['V009c'], 'confirmed', 'MEDIUM — 1 confirming, 1 disconfirming (platform-specific)', 1, 'v2.3', NULL),
('R9','Thumbnail emotional tone must match content tone','Visual emotional promise must equal video emotional delivery. Horror face → must shock. Curiosity → must satisfy curiosity.',
 'Biocomputer YT: horror thumbnail → science education → 0 comments despite ethical CTA. Protein YT: curiosity → curiosity → 19 comments.',
 'Only 2 data points. Needs more evidence.',
 ARRAY['V009b','V005c'], 'candidate', 'LOW — 2 data points', 1, 'v2.3', NULL);

-- ── SEED: EXPERIMENTS (with sub-labels and tp_penalty) ───────
INSERT INTO experiments (experiment_code, variable_tested, video_code, platform, register_date, status, pred_views_low, pred_views_high, pred_followers_low, pred_followers_high, actual_views_30d, actual_followers, thumbnail_score, script_score, falsification_condition, confirmation_condition, key_learning, sub_label, tp_penalty) VALUES
('ELK-001a','Thumbnail replacement on old video (>3mo)','V005','youtube','2026-03-22','complete',4500,8000,80,220,1750,23,8.4,NULL,'Views < 1,000 → thumbnail alone insufficient','Views > 4,000 → thumbnail confirmed as bottleneck','Old video plateaus fast. One spike only. 23.7 F/KV best YT follower yield.','a',0.20),
('ELK-001b','Same content new thumbnail on IG','V005','instagram','2026-03-24','in_progress',NULL,NULL,NULL,NULL,NULL,3,8.4,NULL,NULL,NULL,'Skip rate 36.1% vs 79.3% habitual. 5.3 saves/1K. R3 specificity confirmed.','b',NULL),
('ELK-002a','Thumbnail A vs B + repost on TikTok','V009','tiktok','2026-03-24','complete',5000,14000,150,400,713,1,9.5,9.6,'0:02 cliff persists → video opening is root cause','Views > 5K → thumbnail was the only issue','0:02 cliff confirmed. R8 identified as TikTok-specific. R9 candidate added.','a',NULL),
('ELK-002b','Thumbnail Test&Compare on YouTube','V009','youtube','2026-03-25','in_progress',6000,12000,NULL,NULL,NULL,5,9.5,9.6,'Completion < 5% → same 0:02 cliff on YT','Completion > 15% → R8 is TikTok-specific','0% viewers 18-24. Search: crazy train tubes. Algo misclassified as entertainment.','b',NULL),
('ELK-003','Full formula video — vibecoded app','V015','tiktok','2026-03-25','pending',3000,8000,150,350,NULL,NULL,NULL,9.6,'Views < 1,000 → opening frame issue','Views > 3,000 → Tier 2+Tier 1 hybrid confirmed','First business/AI content. Free consulting CTA. Best storytelling arc yet.',NULL,NULL);

-- ── SEED: VIDEO DATA (21 videos) ─────────────────────────────
INSERT INTO videos (video_code,title,platform,post_date,video_length_s,content_tier,topic_category,hook_type,views,avg_watch_s,completion_pct,new_followers,likes,comments,saves,shares,fyp_pct,thumbnail_score,script_score,dropoff_second,experiment_id,notes,skip_rate,contaminated,vpd) VALUES
('V001','Chip cuántico destroza supercomputadora','youtube','2025-08-01',40,'1_discovery','quantum','scale_contrast',39000,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'Top YT video. 56% of all channel views.',NULL,FALSE,NULL),
('V002','Chip cuántico destroza supercomputadora','tiktok','2025-08-01',40,'1_discovery','quantum','scale_contrast',4318,NULL,NULL,3,83,14,6,NULL,97.8,NULL,NULL,2,NULL,NULL,NULL,FALSE,NULL),
('V002b','Chip cuántico destroza supercomputadora','instagram','2025-08-01',40,'1_discovery','quantum','scale_contrast',2935,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,FALSE,NULL),
('V003','Quantum 200seg vs 10K años','tiktok','2025-08-16',30,'1_discovery','quantum','scale_contrast',3417,19.84,25.1,1,83,14,6,NULL,95.1,NULL,NULL,2,NULL,'Drop-off at 0:02',NULL,FALSE,NULL),
('V003b','Quantum 200seg vs 10K años','instagram','2025-08-16',30,'1_discovery','quantum','scale_contrast',2935,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,FALSE,NULL),
('V004','AlphaFold Proteínas Nobel','tiktok','2025-08-10',171,'1_discovery','biology','scale_contrast',11200,32.84,4.0,119,490,91,114,NULL,95.8,NULL,NULL,2,NULL,'Best TikTok ever. 119 followers. 10.6 F/KV.',NULL,FALSE,373),
('V005','AlphaFold Proteínas Nobel','youtube','2025-08-10',171,'1_discovery','biology','scale_contrast',764,52,30.8,5,31,12,NULL,NULL,90.4,NULL,NULL,NULL,'ELK-001','BAD thumbnail. Manually shared WA. CONTAMINATED traffic.',NULL,TRUE,3.5),
('V005b','AlphaFold Proteínas Nobel','instagram','2025-08-10',171,'1_discovery','biology','scale_contrast',2299,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'Better than YT without optimization.',NULL,FALSE,NULL),
('V005c','AlphaFold Proteínas Nobel YT NEW THUMB','youtube','2026-03-24',171,'1_discovery','biology','scale_contrast',971,55,41.2,23,58,19,NULL,NULL,90.4,8.4,NULL,NULL,'ELK-001','23.7 F/KV. Best YT follower yield.',NULL,FALSE,243),
('V005d','AlphaFold Proteínas Nobel IG NEW THUMB','instagram','2026-03-24',171,'1_discovery','biology','scale_contrast',1313,17,12.7,3,37,8,7,5,84.2,8.4,NULL,NULL,'ELK-001','5.3 saves/1K. Skip rate 36.1% vs 79.3% habitual. 94.1% male.',36.1,FALSE,657),
('V006','La ciencia detrás del chip cuántico','youtube','2025-08-01',60,'1_discovery','quantum','scale_contrast',4600,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'2nd best YT video',NULL,FALSE,NULL),
('V007','Hice una peli en 20 min con Sora','youtube','2025-10-16',42,'2_personal_experiment','ai_tools','time_contrast',1600,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'Tutorial format underperforms',NULL,FALSE,NULL),
('V008','Microsoft Majorana 1','tiktok','2025-09-01',30,'1_discovery','quantum','competition_narrative',2232,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,FALSE,NULL),
('V009','Primer biocomputador con neuronas OLD THUMB','youtube','2025-11-01',215,'1_discovery','biotech','ethics_price_scale',918,15.3,0.13,1,NULL,NULL,NULL,NULL,99.5,9.5,9.6,2,'ELK-002','Best script ever. Bad thumbnail. 0:02 cliff on TT.',NULL,FALSE,6.1),
('V009b','Primer biocomputador con neuronas NEW THUMB','youtube','2026-03-24',215,'1_discovery','biotech','ethics_price_scale',701,60,35.6,5,39,0,NULL,NULL,91,9.5,9.6,NULL,'ELK-002','0% viewers 18-24. Wrong algo category. 0 comments. 60.7% are 35+.',NULL,FALSE,292),
('V009c','Primer biocomputador con neuronas TikTok','tiktok','2026-03-24',215,'1_discovery','biotech','ethics_price_scale',713,15.3,0.17,1,NULL,NULL,NULL,NULL,99.5,9.5,9.6,2,'ELK-002','0:02 cliff. 78% male (lowest). R8 confirmed.',NULL,FALSE,NULL),
('V010','La IA destruyó mi trabajo Alpha School','tiktok','2025-10-15',83,'3_opinion','education','opinion',473,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,23,NULL,'4 topics. Number at 0:23. Pure opinion.',NULL,FALSE,NULL),
('V011','Deje que la IA hiciera mi entrenamiento','tiktok','2025-09-15',122,'2_personal_experiment','fitness','cost_contrast',920,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,2,NULL,'Good script. Bad thumbnail — bending on grass.',NULL,FALSE,NULL),
('V012','Desafié a Gemini con puzzle visual','youtube','2025-10-01',60,'2_personal_experiment','ai_tools','interactive_challenge',972,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'Humor works but no number hook.',NULL,FALSE,NULL),
('V013','Las mujeres y los cachos ChatGPT','tiktok','2025-10-01',30,'3_opinion','lifestyle','opinion',357,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'Wrong lane. Worst performer.',NULL,FALSE,NULL),
('V014','Deje que la IA hiciera mi entrenamiento','instagram','2025-09-15',122,'2_personal_experiment','fitness','cost_contrast',633,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,FALSE,NULL);

-- V015 not inserted yet — pending (TBD post date, no views)

-- ── SEED: AUDIENCE SNAPSHOTS (confirmed data) ────────────────
-- V004 TikTok — AlphaFold Proteínas (best TikTok, Sub-A audience)
INSERT INTO audience_snapshots (video_id, male_pct, female_pct, age_18_24_pct, age_25_34_pct, age_35_44_pct, colombia_pct, mexico_pct, usa_pct, argentina_pct, new_viewers_pct, non_followers_pct)
SELECT id, 86, 14, 15, 40, 28, 66.5, 5.9, 6.3, 2.5, 96, 100
FROM videos WHERE video_code = 'V004' AND platform = 'tiktok';

-- V003 TikTok — Quantum (Sub-B audience: young, international)
INSERT INTO audience_snapshots (video_id, male_pct, female_pct, age_18_24_pct, age_25_34_pct, age_35_44_pct, colombia_pct, mexico_pct, usa_pct, argentina_pct, new_viewers_pct, non_followers_pct)
SELECT id, 93, 7, 42, 42, 11, 38.6, 9.7, 9.1, 4.6, 89, 100
FROM videos WHERE video_code = 'V003' AND platform = 'tiktok';

-- V002 TikTok — Quantum chip (international, high views)
INSERT INTO audience_snapshots (video_id, male_pct, female_pct, age_18_24_pct, age_25_34_pct, age_35_44_pct, colombia_pct, mexico_pct, usa_pct, argentina_pct, venezuela_pct, new_viewers_pct)
SELECT id, 92, 8, 37, 47, 12, 49.9, 6.1, 7.3, 5.5, 4.3, 86
FROM videos WHERE video_code = 'V002' AND platform = 'tiktok';

-- V009c TikTok — Biocomputer (gender shift: 78% male, high colombia, ethics audience)
INSERT INTO audience_snapshots (video_id, male_pct, female_pct, colombia_pct, new_viewers_pct)
SELECT id, 78, 22, 94.3, 99
FROM videos WHERE video_code = 'V009c' AND platform = 'tiktok';

-- V009b YouTube — Biocomputer new thumb (0% age 18-24, wrong algo category, older audience)
INSERT INTO audience_snapshots (video_id, male_pct, female_pct, age_18_24_pct, age_25_34_pct, age_35_44_pct, colombia_pct, new_viewers_pct)
SELECT id, 78, 22, 0, 32.3, 39.0, 94.1, 99
FROM videos WHERE video_code = 'V009b' AND platform = 'youtube';
