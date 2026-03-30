# ELKIN_IA Analytics System — Full Spec v2.3
# Next.js + Supabase + Python + Looker Studio
# Last updated: March 28, 2026 (synced from elkin_ia_brain_v2.xlsx)

# ══════════════════════════════════════════════════════════════
# CHANNEL SNAPSHOT — March 28, 2026
# ══════════════════════════════════════════════════════════════
#
# Platform    Followers  Lifetime Views  Best Video
# YouTube     ~150       ~70K            V001 Chip Cuántico (39K)
# TikTok      ~200       ~30K            V004 Proteínas AlphaFold (11.2K)
# Instagram   ~180       ~10K            V005d Proteínas new thumb (1.3K in 2d)
# LinkedIn    unknown    —               (untested)
#
# Total videos in database: 21 (including new ELK-001/002 re-posts)

# ══════════════════════════════════════════════════════════════
# SECTION 1 — THE 7 STATISTICAL ANALYSES
# ══════════════════════════════════════════════════════════════

# ── ANALYSIS 1: Prediction Regression Model ──────────────────
# Question: "Given my content plan, what will this video get?"
# 
# Input features:
#   - content_tier (1/2/3)
#   - thumbnail_score (0-10)
#   - rules_passed_count (0-8)
#   - video_length_s
#   - platform (encoded)
#   - topic_category (encoded)
#   - post_day_of_week (0-6)
#   - post_hour (0-23)
#
# Output:
#   - predicted_views (point estimate)
#   - confidence_interval_low
#   - confidence_interval_high
#   - prediction_grade (A/B/C/D)
#
# Method:
#   Phase 1 (≤40 videos): RidgeCV(alphas=[0.1, 1.0, 10.0, 100.0]) — auto-selects best alpha
#   Phase 2 (40+ videos): GradientBoostingRegressor (sklearn)
# Minimum data: 15 videos (we have 21 now)
# Retrain: on startup + via POST /admin/retrain (triggered by Supabase webhook on video INSERT)
# WARNING: if video_count < 30, show disclaimer in UI
#
# API route: POST /api/predict
# Payload: { content_tier, thumbnail_score, rules_passed, ... }
# Response: { predicted_views, ci_low, ci_high, grade, confidence_pct }

# ── ANALYSIS 2: Thumbnail Score vs Views Correlation ─────────
# Question: "How much does each thumbnail point matter in views?"
#
# Method: Pearson correlation + linear regression per platform
# Output:
#   - r² per platform
#   - views_per_thumbnail_point (slope)
#   - scatter plot data for Looker
#
# Current data: 7+ thumbnail scores vs view counts
# Key finding expected: r² > 0.7 (thumbnail explains 70%+ of variance)
#
# API route: GET /api/analysis/thumbnail-correlation
# Response: { pearson_r, r_squared, slope, intercept, scatter_data[] }

# ── ANALYSIS 3: Follower Yield Efficiency ────────────────────
# Question: "Which content type builds my audience most efficiently?"
#
# Metric: followers_per_1000_views (F/KV)
# Calculated per: content_tier × platform × topic_category
#
# Confirmed values (updated March 2026):
#   Protein YouTube NEW THUMB: 23   followers / 971    views = 23.7 F/KV  ← BEST (YT best)
#   Protein TikTok:            119  followers / 11,200 views = 10.6 F/KV  ← BEST (TikTok)
#   Biocomputer TikTok:        1    followers / 713    views = 1.4  F/KV
#   Quantum TikTok:            3    followers / 4,318  views = 0.7  F/KV
#   Protein Instagram:         3    followers / 1,313  views = 2.3  F/KV  (saves=5.3/KV)
#
# PLATFORM HIERARCHY (confirmed):
#   YouTube  = 23.7 F/KV → best for follower building
#   TikTok   = 10.6 F/KV → best for reach/views
#   Instagram = 2.3 F/KV → best for saves (5.3 saves/KV) — track saves as primary IG metric
#
# NEW metric for Instagram: saves_per_1000_views (saves/KV)
# Protein IG: 7 saves / 1,313 views = 5.3 saves/KV → self-selects quality audience
#
# Output: ranked table + bar chart + platform hierarchy card
# API route: GET /api/analysis/follower-yield
# Response: { by_tier[], by_topic[], by_platform[], top_performer, saves_by_platform[] }

# ── ANALYSIS 4: Retention Cliff Analysis ─────────────────────
# Question: "Where exactly do viewers leave, and why?"
#
# Method: Plot drop-off_second vs video_length_s ratio across all videos
# Group by: content_tier, hook_type, opening_type (face-first vs stock), platform
#
# Confirmed cliffs (updated March 2026):
#   0:02 — biocomputer TikTok (stock footage opening, R8 violation) → 0.17% completion
#   0:02 — quantum TikTok     (normal scroll-off for 30s video)     → different cause
#   0:23 — alpha school TikTok (number arrived late, R1 failure)    → 473 views
#
# KEY FINDING: R8 is TikTok-SPECIFIC
#   Biocomputer YT (same video, same mismatch) → 35.6% completion = R8 does NOT apply to YouTube
#   R8 now scoped to TikTok only in the checklist
#
# This analysis will distinguish "normal TikTok 0:02 scroll" from
# "bait-and-switch 0:02 cliff" and from "R1 failure cliff at 0:10-0:30"
#
# API route: GET /api/analysis/retention-cliffs
# Response: { cliff_data[], average_by_tier, opening_type_comparison, platform_comparison }

# ── ANALYSIS 5: Demographic Drift Detection ──────────────────
# Question: "Am I talking to the same audience across topics?"
#
# Method: Heatmap — topic_category × demographic_variable
# Variables: male_pct, age_25_34_pct, age_18_24_pct, colombia_pct, new_viewers_pct
#
# Confirmed demographic map by topic (March 2026):
#   Quantum:         92–93% male, 18-34 split,   Colombia 38.6–49.9%, 37–42% age 18-24
#   Biology/Nobel:   86%    male, 25-34 (40%),   Colombia 66.5%,       15% age 18-24
#   Biotech/Ethics:  78%    male, 25-44 (71.3%), Colombia 94.1% (YT),   0% age 18-24 (YT)
#   Fitness/Lifestyle: ~85% male, unknown,        ~70% Colombia,         unknown
#
# Alert system:
#   male_pct < 80%   → ethics/opinion content drift
#   colombia > 90%   → hyper-local topic — low international reach
#   18-24 pct > 40%  → Quantum/tech viral reaching wrong cohort (Sub-B, low follow)
#   18-24 pct = 0%   → algo misclassification (Biocomputer YT: search 'crazy train tubes')
#
# API route: GET /api/analysis/demographic-drift
# Response: { heatmap_data[][], drift_alerts[], core_audience_similarity_score }

# ── ANALYSIS 6: Model Accuracy Tracker ───────────────────────
# Question: "Is our prediction model getting better over time?"
#
# Method: For each completed experiment, calculate:
#   accuracy = 100 - |actual - predicted_midpoint| / predicted_midpoint * 100
#
# Track: accuracy by model_version, accuracy trend over time
# Target: > 70% accuracy within predicted range
#
# API route: GET /api/analysis/model-accuracy
# Response: { by_experiment[], avg_accuracy, trend, model_version_comparison }


# ── ANALYSIS 7: Audience Profile Prediction ─────────────────
# Question: "Who exactly is watching me, and what does that person look like?"
#
# Method: Weighted demographic centroid + KMeans clustering (k=2 or 3)
# across all audience_snapshots, weighted by views per video.
# High-view videos have more statistical weight in shaping the profile.
#
# Input data (from audience_snapshots joined to videos):
#   - male_pct, age_18_24_pct, age_25_34_pct, age_35_44_pct
#   - colombia_pct, other_countries distribution
#   - new_viewers_pct vs returning
#   - topic_category of the video that generated those viewers
#   - completion_pct (proxy for content-audience fit)
#
# Output — three layers:
#
# Layer 1: Core Persona (weighted centroid of all snapshots)
#   - gender_profile: { male: 86%, female: 14% }
#   - age_profile: { 18_24: 22%, 25_34: 41%, 35_44: 28%, 45+: 9% }
#   - geography_profile: { colombia: 66.5%, latam_other: 18%, global: 15.5% }
#   - engagement_profile: { avg_completion: 68%, new_vs_returning: 58/42 }
#   - top_topics: ranked by which topics over-index for this audience
#
# Layer 2: Audience Segments (KMeans clusters) — CONFIRMED NAMES
#   Sub-A — "El Profesional" (28–44, 86% male, Colombia 66%, high follow rate)
#     → responds to Biology/Nobel, practical science, Tier 1 Discovery
#     → builds the channel — high F/KV, high saves, real audience
#   Sub-B — "El Universitario" (18–28, 93% male, international, low follow rate)
#     → responds to Quantum/tech battles, competitive framing
#     → drives views but not followers — viral reach without audience building
#   (Segment C hypothetical until 25+ videos confirm it)
#   Each segment shows: size (% of views), best content tier, platform affinity, F/KV
#
# Layer 3: Persona Drift Score (time series)
#   - Compare each new video's audience snapshot to the core persona
#   - Output: similarity_score (0-100) per video over time
#   - Alert: similarity < 70 → "this video reached a different audience"
#   - Useful for detecting when a viral video brought the wrong crowd
#
# Retrains: every time a new audience_snapshot is inserted
#
# API route: GET /api/analysis/audience-profile
# Response: {
#   core_persona: { gender, age_bands, geography, engagement, top_topics[] },
#   segments: [{ label, pct_of_views, best_content_tier, platform_affinity, top_topics[] }],
#   drift_timeline: [{ video_id, post_date, similarity_score, drift_alert: bool }],
#   persona_confidence_pct: float   # higher with more data points
# }
#
# Dashboard: D7 (see below)
# Session: implemented alongside Analysis 5 in Session 4 (same Python microservice)


# ══════════════════════════════════════════════════════════════
# SECTION 1b — THE 9 CONTENT RULES (Model v2.3)
# ══════════════════════════════════════════════════════════════
#
# Rules are empirically derived. Confidence = number of confirming data points.
# Checklist scoring is WEIGHTED (max 13 pts, not 8).
#
# Rule  Weight  Name                              Status
# R1      2     Contrast number in sentence 1     CONFIRMED — 6 data points
# R2      1     Single subject only               CONFIRMED — 5 data points
# R3a     2     Thumbnail: large number + face    CONFIRMED — 7 data points
# R3b     1     Thumbnail: numbers must be        CONFIRMED — 3 data points
#               SPECIFIC not generic
# R4      1     CTA keyword comments              CONFIRMED — 4 data points
# R5      1     Stay in science/tech/business-AI  CONFIRMED — 5 data points
# R6      1     Discovery > Experiment > Opinion  CONFIRMED — 6 data points
# R7      2     Thumbnail failure kills any tier  CONFIRMED STRONGEST — 4pts 0 exceptions
# R8      1     First 2s face match (TikTok ONLY) MEDIUM — 1 confirm, 1 disconfirm (YT)
# R9      1     Thumbnail tone must match content  CANDIDATE — 2 data points
#               tone (horror→horror, curiosity→curiosity)
#
# NOTE: R3 is now split into R3a (visual structure) and R3b (specificity).
# Specificity finding: specific scientific numbers self-select interested audience
#   before algorithm acts. Protein IG skip rate: 36.1% vs 79.3% habitual baseline.
#
# R8 SCOPE CHANGE: TikTok only. YouTube does NOT show 0:02 cliff from same mismatch.
#   Evidence: Biocomputer YT (same video, same thumbnail mismatch) → 35.6% completion.
#
# R9 EVIDENCE:
#   Biocomputer YT: horror thumbnail → science education video → algo classified as
#   entertainment, search term 'crazy train tubes', 0% viewers 18-24, 0 comments.
#   Protein YT: curiosity thumbnail → curiosity content → correct algo bucket, 19 comments.
#
# CHECKLIST TIER THRESHOLDS (weighted score out of 13):
#   8–13 pts → Tier 1 potential
#   4–7  pts → Tier 2
#   <4   pts → Tier 3 (do not post — rework)
#
# TEMPORAL PENALTY (Tp) — for old videos being re-thumbnailed:
#   Videos <3 months old:  Tp = 1.0 (full prediction range applies)
#   Videos >3 months old:  Tp = 0.15–0.25 (one spike only, then plateau)
#   Recommendation: re-post as NEW video rather than re-thumbnail for old content
#
# WHATSAPP CONTAMINATION:
#   Any video manually shared to WhatsApp groups = CONTAMINATED flag in DB.
#   Do NOT use contaminated video's engagement data for model calibration.
#   V005 (Protein YT original) is marked CONTAMINATED.


# ══════════════════════════════════════════════════════════════
# SECTION 2 — THE 7 LOOKER STUDIO DASHBOARDS
# ══════════════════════════════════════════════════════════════

DASHBOARDS = {

  "D1_channel_health": {
    "title": "Channel Health Overview",
    "purpose": "One glance tells you if channel is growing or plateauing",
    "data_source": "v_full_analytics view",
    "charts": [
      {
        "type": "line_chart",
        "title": "Cumulative views by platform over time",
        "x": "post_date",
        "y": "views",
        "breakdown": "platform",
        "why": "Shows which platform is your growth engine"
      },
      {
        "type": "scorecard_row",
        "metrics": ["total_views_all_time", "total_followers_gained", "avg_views_last_5_videos", "videos_posted_this_month"],
        "why": "Quick health check at top of dashboard"
      },
      {
        "type": "bar_chart",
        "title": "Views per video (chronological)",
        "x": "post_date + title",
        "y": "views",
        "color": "content_tier",
        "why": "Instantly shows which content tier wins"
      },
      {
        "type": "line_chart",
        "title": "Rolling 30-day average views",
        "why": "Smooths spikes to show real trend"
      }
    ]
  },

  "D2_content_matrix": {
    "title": "Content Performance Matrix",
    "purpose": "Shows exactly which content type + thumbnail score = most views",
    "charts": [
      {
        "type": "scatter_plot",
        "title": "Thumbnail score vs Views",
        "x": "thumbnail_score",
        "y": "views",
        "size": "new_followers",
        "color": "content_tier",
        "why": "The most important graph. Shows R7 visually — dots cluster under 1K when thumb < 7."
      },
      {
        "type": "bar_chart",
        "title": "Average views by content tier × platform",
        "x": "content_tier",
        "y": "avg_views",
        "breakdown": "platform",
        "why": "Confirms Tier 1 > Tier 2 > Tier 3 across all platforms"
      },
      {
        "type": "bar_chart",
        "title": "Rules passed vs views",
        "x": "rules_passed_count",
        "y": "avg_views",
        "why": "Shows the compound effect of following multiple rules"
      },
      {
        "type": "heatmap",
        "title": "Topic category × Platform performance",
        "rows": "topic_category",
        "cols": "platform",
        "values": "avg_views",
        "why": "Tells you which topic to post on which platform"
      }
    ]
  },

  "D3_thumbnail_roi": {
    "title": "Thumbnail ROI",
    "purpose": "Quantifies the exact view cost of a lazy thumbnail",
    "charts": [
      {
        "type": "bar_chart",
        "title": "Avg views by thumbnail score bucket",
        "x": "score_bucket",  # 0-5, 5-7, 7-8, 8-9, 9-10
        "y": "avg_views",
        "why": "Single most actionable graph. Shows you cost of each point."
      },
      {
        "type": "scatter_plot",
        "title": "Thumbnail score vs Followers gained",
        "x": "thumbnail_score",
        "y": "new_followers",
        "why": "Proves thumbnails affect follower yield, not just views"
      },
      {
        "type": "table",
        "title": "All videos ranked by thumbnail score",
        "cols": ["title", "platform", "thumbnail_score", "views", "new_followers", "followers_per_1k"],
        "sort": "thumbnail_score DESC",
        "why": "See every video and its thumbnail score side by side"
      }
    ]
  },

  "D4_platform_comparison": {
    "title": "Cross-Platform Comparison",
    "purpose": "Same content, different platforms — what changes?",
    "charts": [
      {
        "type": "grouped_bar",
        "title": "Same video across platforms (views)",
        "filter": "videos with video_code appearing on 2+ platforms",
        "x": "title",
        "y": "views",
        "breakdown": "platform",
        "why": "Protein video (764 YT vs 11.2K TT) is the clearest example"
      },
      {
        "type": "grouped_bar",
        "title": "Followers gained per platform",
        "x": "platform",
        "y": "avg_new_followers",
        "why": "Confirms YouTube builds audience, TikTok builds views"
      },
      {
        "type": "radar_chart",
        "title": "Platform performance profile",
        "axes": ["avg_views", "avg_followers", "avg_completion", "follower_yield"],
        "breakdown": "platform",
        "why": "Shows each platform's strength visually"
      }
    ]
  },

  "D5_audience_tracker": {
    "title": "Audience Demographic Tracker",
    "purpose": "Detect drift from core audience BEFORE view numbers show it",
    "charts": [
      {
        "type": "line_chart",
        "title": "Colombia% over time (by video)",
        "x": "post_date",
        "y": "colombia_pct",
        "reference_line": 66.5,  # baseline
        "alert_threshold": 90,   # biotech spike
        "why": "High Colombia% = local content, low international reach"
      },
      {
        "type": "line_chart",
        "title": "Male% over time",
        "x": "post_date",
        "y": "male_pct",
        "reference_line": 86,
        "alert_threshold_low": 80,
        "why": "Drop below 80% signals ethical/opinion content drift"
      },
      {
        "type": "line_chart",
        "title": "Age 25-34% over time",
        "x": "post_date",
        "y": "age_25_34_pct",
        "why": "Your core professional sub-audience. Must stay above 35%."
      },
      {
        "type": "heatmap",
        "title": "Topic × Demographic variable",
        "rows": "topic_category",
        "cols": ["male_pct", "age_25_34_pct", "colombia_pct", "new_viewers_pct"],
        "why": "The full demographic drift map. Most important audience graph."
      }
    ]
  },

  "D6_experiment_tracker": {
    "title": "Experiment Scorecard",
    "purpose": "Scientific record of prediction accuracy over time",
    "charts": [
      {
        "type": "table",
        "title": "All experiments with predictions vs actuals",
        "cols": ["experiment_code", "variable_tested", "platform", "pred_range", "actual_views", "accuracy_pct", "status", "key_learning"],
        "conditional_format": "accuracy > 70% = green, 40-70% = amber, < 40% = red",
        "why": "The core scientific dashboard. Did the model work?"
      },
      {
        "type": "bar_chart",
        "title": "Prediction accuracy by model version",
        "x": "model_version",
        "y": "avg_accuracy_pct",
        "why": "Shows the model getting better over time"
      },
      {
        "type": "scorecard",
        "metric": "overall_model_accuracy_pct",
        "why": "Single number: how good is the prediction model?"
      }
    ]
  },

  "D7_audience_persona": {
    "title": "Audience Persona & Profile",
    "purpose": "Understand exactly who is watching and whether each video reaches the right person",
    "data_source": "GET /api/analysis/audience-profile → synced to Google Sheet tab 'audience_profile'",
    "charts": [
      {
        "type": "scorecard_row",
        "title": "Core Persona Summary",
        "metrics": ["dominant_gender_pct", "top_age_band", "top_country", "avg_completion_pct"],
        "example_values": ["86% male", "25–34 (41%)", "Colombia (66.5%)", "68% completion"],
        "why": "Single-glance answer to: who is my viewer?"
      },
      {
        "type": "donut_chart",
        "title": "Gender split",
        "values": "gender_profile",
        "why": "Quick visual of male/female ratio across all videos"
      },
      {
        "type": "bar_chart",
        "title": "Age band distribution",
        "x": "age_band",
        "y": "weighted_pct",
        "why": "Shows whether audience skews young (18-24) or professional (25-34/35-44)"
      },
      {
        "type": "geo_map",
        "title": "Viewer geography (weighted by views)",
        "values": "geography_profile",
        "why": "Visualizes Colombia concentration vs international reach"
      },
      {
        "type": "bar_chart",
        "title": "Audience segments — size and content affinity",
        "x": "segment_label",
        "y": "pct_of_views",
        "color": "top_content_tier",
        "why": "Shows the 2-3 distinct audience sub-groups and what content each prefers"
      },
      {
        "type": "heatmap",
        "title": "Topic × Audience segment affinity",
        "rows": "topic_category",
        "cols": "segment_label",
        "values": "affinity_score",  # 0-100, how strongly that segment responds
        "why": "Tells you which topics to use to grow each audience segment"
      },
      {
        "type": "line_chart",
        "title": "Persona similarity score over time (per video)",
        "x": "post_date",
        "y": "similarity_score",
        "reference_line": 70,  # alert threshold
        "color_below_threshold": "red",
        "why": "Detects when a viral video brought the wrong audience — before it pollutes future recommendations"
      },
      {
        "type": "table",
        "title": "Per-video audience fingerprint",
        "cols": ["title", "platform", "male_pct", "age_25_34_pct", "colombia_pct", "new_viewers_pct", "similarity_score", "drift_alert"],
        "conditional_format": "drift_alert = true → row highlight red",
        "why": "Video-level detail: which specific videos drifted from core persona"
      }
    ]
  }
}


# ══════════════════════════════════════════════════════════════
# SECTION 3 — API ROUTES
# ══════════════════════════════════════════════════════════════
#
# Two repos:
#   elkin-analytics  (Next.js on Vercel)  — all routes below
#   elkin-ml-service (FastAPI on Railway) — ML computation endpoints
#
# All routes must return:
#   { data: ..., error: null, meta: { model_version, video_count } }
#
# ML routes in Next.js are thin proxies: receive → fetch(ML_SERVICE_URL/...) → return

API_ROUTES = {
  # Data input (elkin-analytics)
  "POST /api/videos":                 "Add new video manually",
  "POST /api/videos/tiktok-csv":      "Upload TikTok CSV → parse → show diff summary → insert on confirm",
  "POST /api/videos/youtube-sync":    "Trigger YouTube Data API sync",
  "PATCH /api/videos/:id":            "Update video with new metrics",

  # Analysis (proxied to elkin-ml-service)
  "POST /api/predict":                    "Pre-post prediction → Phase 1: Ridge Regression; Phase 2: GradientBoostingRegressor",
  "GET /api/analysis/thumbnail":          "Thumbnail score vs views correlation (Pearson r² + slope per platform)",
  "GET /api/analysis/follower-yield":     "F/KV + saves/KV by tier/topic/platform",
  "GET /api/analysis/retention":          "Retention cliff analysis (grouped by hook type + platform)",
  "GET /api/analysis/demographics":       "Demographic drift detection with alerts",
  "GET /api/analysis/model-accuracy":     "Prediction accuracy over time (per experiment)",
  "GET /api/analysis/audience-profile":   "Core persona + manual segments (Sub-A/Sub-B) + per-video drift score",

  # Prediction decisions (elkin-analytics)
  "POST /api/decisions":              "Save post-prediction decision (posted/skipped/revised + optional reason)",
  "GET /api/decisions":               "List all decisions with outcomes (actual_views filled later)",

  # Experiments (elkin-analytics)
  "POST /api/experiments":            "Register new experiment",
  "PATCH /api/experiments/:id":       "Update with actual results",
  "GET /api/experiments":             "List all with status (pending/in_progress/complete)",

  # Export (elkin-analytics)
  "GET /api/export/google-sheets":    "Sync to Google Sheets (tab: analytics + tab: audience_profile)",
  "GET /api/export/csv":              "Download full database as CSV",
}


# ══════════════════════════════════════════════════════════════
# SECTION 4 — CLAUDE CODE SESSION PLAN
# ══════════════════════════════════════════════════════════════

SESSION_PLAN = [
  {
    "session": 1,
    "goal": "Supabase + seed data",
    "repos": ["elkin-analytics (schema only)"],
    "tasks": [
      "Create Supabase project",
      "Run updated schema SQL (includes: saves, skip_rate, contaminated, script_score columns)",
      "Confirm exact video count from master Excel BEFORE seeding",
      "Print: 'Seeded N videos. Expected: N. ✓' — fail loudly if mismatch",
      "Seed all 21 videos (includes V002b, V005c, V005d, V009b, V009c)",
      "Seed prediction_decisions table (empty — just schema)",
      "Verify data with SELECT queries",
      "Set up .env with Supabase URL + anon key"
    ],
    "deliverable": "Working database with all 21 videos + updated schema"
  },
  {
    "session": 2,
    "goal": "Next.js app (elkin-analytics) + TikTok CSV processor",
    "repos": ["elkin-analytics"],
    "tasks": [
      "npx create-next-app@latest elkin-analytics",
      "Install: @supabase/supabase-js, papaparse",
      "Build POST /api/videos/tiktok-csv (returns diff summary before insert)",
      "Build POST /api/decisions (prediction decision log)",
      "Build Experiment Manager UI with 'still waiting' status",
      "All forms mobile-first (pre-post checklist especially)",
      "Test with real TikTok CSV export"
    ],
    "deliverable": "CSV upload → diff summary → confirm → DB updated. Experiment tracker live."
  },
  {
    "session": 3,
    "goal": "YouTube Data API automation",
    "repos": ["elkin-analytics"],
    "tasks": [
      "Google Cloud Console: enable YouTube Analytics API",
      "OAuth 2.0 setup for your account",
      "Build POST /api/videos/youtube-sync",
      "Pull: video list, view counts, watch time, subscriber changes",
      "Schedule: daily cron via Vercel cron jobs",
      "Test: compare API numbers vs YouTube Studio manually"
    ],
    "deliverable": "YouTube data updates daily without any manual work"
  },
  {
    "session": 4,
    "goal": "Python ML service (elkin-ml-service) + Audience Profile",
    "repos": ["elkin-ml-service"],
    "tasks": [
      "Init FastAPI project with Docker + Railway config",
      "Phase 1 ML: Ridge Regression (NOT GradientBoosting — too few videos)",
      "Config constant MODEL_VERSION = 'v2.3'; USE_KMEANS = False",
      "Warn if video_count < 30 before training",
      "POST /predict endpoint with confidence bar data in response",
      "Build GET /analysis/audience-profile",
      "Weighted centroid for core persona",
      "Manual segment assignment: Sub-A and Sub-B (USE_KMEANS=False path)",
      "Per-video similarity_score vs core persona, flag drift < 70",
      "All responses: { data, error, meta: { model_version, video_count } }",
      "Wire Next.js ML_SERVICE_URL proxy routes to this service"
    ],
    "deliverable": "Prediction API live on Railway. Pre-post checklist UI shows grade + confidence bar. Audience persona card."
  },
  {
    "session": 5,
    "goal": "Google Sheets sync → Looker Studio 7 dashboards",
    "repos": ["elkin-analytics"],
    "tasks": [
      "Google Sheets API: create dedicated analytics sheet",
      "Build GET /api/export/google-sheets (two tabs: analytics + audience_profile)",
      "Schedule sync daily",
      "Looker Studio: connect to Sheet, build D1–D7",
      "(10 min manual work for Looker once Sheet is live)"
    ],
    "deliverable": "Live dashboards D1–D7 updating daily, zero manual work"
  }
]


# ══════════════════════════════════════════════════════════════
# SECTION 5 — DATABASE: NEW TABLES + UPDATED COLUMNS
# ══════════════════════════════════════════════════════════════
#
# Changes vs original schema (add to supabase_schema.sql):
#
# TABLE: videos — add columns
#   saves              INT           (Instagram saves count)
#   skip_rate          FLOAT         (Instagram skip rate %; compare vs habitual 79.3%)
#   vpd                FLOAT         (views per day — calculated field)
#   script_score       FLOAT         (manual 0–10 script quality rating)
#   contaminated       BOOLEAN DEFAULT FALSE  (WhatsApp-shared = true, exclude from ML)
#
# TABLE: rule_checks — now tracks R1–R9 (add R9 column)
#
# TABLE: experiments — add columns
#   sub_label          TEXT          (e.g. 'a', 'b' for ELK-001a, ELK-001b)
#   tp_penalty         FLOAT         (temporal penalty applied: 1.0 or 0.15–0.25)
#
# TABLE: prediction_decisions — NEW
#   id                 UUID PRIMARY KEY DEFAULT gen_random_uuid()
#   created_at         TIMESTAMPTZ DEFAULT now()
#   video_working_title TEXT NOT NULL
#   predicted_views    INT
#   ci_low             INT
#   ci_high            INT
#   grade              TEXT  -- 'A', 'B', 'C', 'D'
#   decision           TEXT CHECK (decision IN ('posted', 'skipped', 'revised'))
#   skip_reason        TEXT  -- nullable
#   actual_views       INT   -- nullable, filled later
#
# NEW SEED DATA (21 videos vs original 17):
#   V002b  Quantum chip Instagram
#   V005c  Protein YT new thumbnail (ELK-001 result: 971 views, 23.7 F/KV)
#   V005d  Protein IG new thumbnail (ELK-001 result: 1313 views, 5.3 saves/KV)
#   V009b  Biocomputer YT new thumbnail (ELK-002 result: 701 views, wrong algo)
#   V009c  Biocomputer TikTok (ELK-002 result: 713 views, 0:02 cliff)
#
# CONTAMINATED flag:
#   V005 (original Protein YT) → contaminated = TRUE (WhatsApp shared)
