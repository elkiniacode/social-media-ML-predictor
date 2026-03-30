# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Before starting any session, read [analytics_spec.py](analytics_spec.py) fully. It is the source of truth.**

## Project Overview

**ELKIN_IA Analytics System** — a cross-platform social media analytics and prediction engine for TikTok, YouTube, Instagram, and LinkedIn content. Combines statistical modeling, experiment tracking, and demographic analysis to predict video performance before posting.

## Two-Repo Architecture

This project is split into two separate repositories deployed independently:

| Repo | Stack | Deploy target |
|------|-------|--------------|
| `elkin-analytics` | Next.js | Vercel |
| `elkin-ml-service` | Python / FastAPI | Railway (Docker container) |

The Next.js app calls the ML service via `fetch()`. Store the ML service base URL as `ML_SERVICE_URL` in Next.js environment variables. **Never put sklearn/pandas/numpy inside the Next.js project.**

## Session Implementation Plan

| Session | Goal |
|---------|------|
| 1 | Supabase setup + seed 21 videos + verify counts |
| 2a | Next.js app — API routes, lib layer, types (backend only) |
| 2b | Next.js app — Frontend UI + components, deploy to Vercel |
| 3 | YouTube Data API automation + daily sync cron |
| 4 | Python ML service (RidgeCV Phase 1) + Audience Profile (manual segments), deploy to Railway |
| 5a | Google Sheets export + CSV download |
| 5b | Looker Studio dashboards D1–D7 (manual UI work) |

Sessions 2b, 3, and 4 can run in parallel after 2a. Session 5a requires all prior sessions. Session 5b requires 5a.

## Critical Architectural Decisions

### 1. ML Model: start simple, grow later
**Phase 1 (now, ≤40 videos):** Rule-based scoring + **Ridge Regression** — not GradientBoostingRegressor, which would overfit badly on 21 videos.
**Phase 2 (40–50+ videos):** Introduce GradientBoostingRegressor.
The code must make swapping models trivial (one config constant). Show a UI disclaimer: *"Model trained on N videos — predictions improve as more data is added."*

### 2. All ML computation lives in `elkin-ml-service`
Next.js is only an intermediary: frontend → Next.js API route → ML service → response back to user. No ML logic on Vercel.

### 3. KMeans clustering: manual labels until 50+ videos
Do not run KMeans automatically. Hardcode the two confirmed segments:
- **Sub-A — "El Profesional"**: 28–44, high F/KV, Colombia-heavy, follows Biology content
- **Sub-B — "El Universitario"**: 18–28, viral reach, low follow rate, watches Quantum/tech

Add config flag `USE_KMEANS = False`. Switch to `True` automatically when video count ≥ 50.

### 4. Seed data verification
Before seeding Session 1, confirm exact video count from master Excel. Print:
`"Seeded N videos. Expected: N. ✓"` before continuing. Current confirmed count: **21 videos**.

### 5. Decision Log table (`prediction_decisions`)
New table — tracks what the user decided to do after each prediction:
```sql
id, created_at, video_working_title,
predicted_views, ci_low, ci_high, grade,
decision ENUM('posted', 'skipped', 'revised'),
skip_reason TEXT nullable,
actual_views INT nullable  -- filled in later
```
After showing a prediction result, show three buttons: **"I'll post it" / "Skipping this one" / "Need to revise"**. If skipping, show optional "Why?" text input. Feeds a future dashboard of decision patterns.

### 6. Consistent API response envelope
Every API route must return:
```json
{ "data": ..., "error": null, "meta": { "model_version": "v2.3", "video_count": 21 } }
```
Keep ML model version as a config constant — increment when retrained. Always warn if video count < 30 before training.

## UX Requirements

- **Prediction result:** visual confidence bar (green/yellow/red by grade), not just numbers
- **TikTok CSV upload:** show diff summary before confirming — *"3 videos updated, 1 new video added, 0 errors"*
- **Experiment Manager:** distinguish "still waiting" (no results yet) from "completed" visually
- **Empty states:** every list/dashboard needs a meaningful empty state, e.g. *"No experiments yet. Create one before your next upload."*
- **Pre-Post checklist:** mobile-first — used right before posting, likely on phone

## Database Schema

Key tables (see [supabase_schema.sql](supabase_schema.sql) for full DDL + seed data):

- `videos` — one row per video × platform; metrics include views, watch time, followers, thumbnail_score, script_score, rules_passed_count, content_tier, saves, skip_rate, contaminated (bool)
- `rule_checks` — per-video pass/fail for each of the 9 content rules (R1–R9)
- `audience_snapshots` — demographic data (male_pct, colombia_pct, age_25_34_pct, age_18_24_pct, new_viewers_pct)
- `experiments` — A/B experiment registry with sub-labels (ELK-001a, ELK-001b, etc.), predicted vs actual ranges, Tp penalty flag
- `prediction_decisions` — post-prediction decision log (see Decision Log above)
- `thumbnail_tests` — thumbnail variant A/B results
- `model_rules` — evolving evidence for each content rule
- `topic_performance` — aggregated topic × platform performance

**Views for Looker Studio:**
- `v_full_analytics` — master join of video, rule, and demographic data
- `v_experiment_results` — experiment results with accuracy calculations

## API Routes (Next.js → elkin-analytics)

**Data ingestion:**
- `POST /api/videos` — manual video entry
- `POST /api/videos/tiktok-csv` — parse TikTok CSV export (PapaParse); returns diff summary
- `POST /api/videos/youtube-sync` — YouTube Data API pull
- `PATCH /api/videos/:id` — update metrics

**Analysis (proxied to ML service at ML_SERVICE_URL):**
- `POST /api/predict` — pre-post prediction; payload: `{ content_tier, thumbnail_score, rules_passed, video_length_s, platform, topic_category, post_day_of_week, post_hour }`; response: `{ predicted_views, ci_low, ci_high, grade, confidence_pct }`
- `GET /api/analysis/thumbnail-correlation` — Pearson r² + slope per platform
- `GET /api/analysis/follower-yield` — F/KV + saves/KV by tier/topic/platform
- `GET /api/analysis/retention-cliffs` — drop-off second analysis grouped by hook type + platform
- `GET /api/analysis/demographics` — demographic drift detection with alerts
- `GET /api/analysis/model-accuracy` — prediction model validation over time
- `GET /api/analysis/audience-profile` — core persona + manual segments + per-video drift score; response: `{ core_persona, segments[], drift_timeline[], persona_confidence_pct }`

**Prediction decisions:**
- `POST /api/decisions` — save post-prediction decision
- `GET /api/decisions` — list all decisions with outcomes

**Experiments:**
- `POST /api/experiments` — register new experiment
- `PATCH /api/experiments/:id` — update with actual results
- `GET /api/experiments` — list all with status

**Export:**
- `GET /api/export/google-sheets` — sync to Google Sheets (two tabs: `analytics`, `audience_profile`)
- `GET /api/export/csv` — CSV download

## The 9 Content Rules (Model v2.3)

Weighted checklist — max 13 pts (not 8). Tier thresholds: 8–13 = Tier 1, 4–7 = Tier 2, <4 = Tier 3.

| Rule | Wt | Description | Status |
|------|----|-------------|--------|
| R1 | 2 | Contrast number in sentence 1 (before 5s mark) | CONFIRMED — 6 pts |
| R2 | 1 | Single subject only | CONFIRMED — 5 pts |
| R3a | 2 | Thumbnail: large number + shocked face | CONFIRMED — 7 pts |
| R3b | 1 | Thumbnail numbers must be specific/scientific, not generic | CONFIRMED — 3 pts |
| R4 | 1 | Keyword CTA in comments ("escríbeme X") | CONFIRMED — 4 pts |
| R5 | 1 | Stay in science/tech/business-AI lane | CONFIRMED — 5 pts |
| R6 | 1 | Discovery > Experiment > Opinion tier | CONFIRMED — 6 pts |
| R7 | 2 | Thumbnail instantly communicates contrast in 1 second | CONFIRMED STRONGEST — 0 exceptions |
| R8 | 1 | Face in first 2 seconds — **TikTok only** (not YouTube) | MEDIUM — 1 confirm, 1 disconfirm |
| R9 | 1 | Thumbnail emotional tone must match content tone | CANDIDATE — 2 pts |

**R9 evidence:** Biocomputer YT used horror-aesthetic thumbnail on science content → algo classified it as entertainment, search term "crazy train tubes", 0% viewers 18–24, 0 comments.

## Key Metrics

- `followers_per_1k_views` (F/KV) — primary efficiency metric
  - YouTube best: 23.7 F/KV (Protein new thumb) — **YouTube builds followers best**
  - TikTok best: 10.6 F/KV (Protein original)
- `saves_per_1k_views` — **Instagram primary metric** (followers are unreliable on IG)
  - Protein IG: 5.3 saves/KV; skip rate 36.1% vs 79.3% habitual baseline
- `thumbnail_score` — manual 0–10 rating; r² > 0.7 expected vs views
- `rules_passed_count` — 0–9 weighted sum used as ML feature
- `content_tier` — 1=Discovery, 2=Experiment, 3=Opinion
- `contaminated` — bool; marks videos shared to WhatsApp (inflated external traffic)
- Temporal penalty (Tp): videos >3 months old → Tp = 0.15–0.25 (one spike only); recommend re-post as new video instead of re-thumbnail

## Platform Hierarchy (confirmed March 2026)

| Platform | Primary value | Best metric | Key tactic |
|----------|--------------|-------------|------------|
| YouTube | Follower building (23.7 F/KV) | Subscribers + completion | Horizontal thumb; title = hook formula |
| TikTok | Reach + viral volume (10.6 F/KV) | Views + comments | Face in first 2s; keyword CTA; max 90s |
| Instagram | Quality filtering + saves (5.3 saves/KV) | Saves per 1K views | Specific numbers drop skip rate |
| LinkedIn | Business conversion (untested) | DMs + profile visits | Text-first; URL in first comment |

## Cross-Cutting Concerns

- **Dev/Staging**: Two Supabase projects (`elkin-analytics` prod, `elkin-analytics-dev` dev). Use `SUPABASE_ENV=dev|prod` to switch. Never seed/test against production.
- **Authentication**: All API routes check `x-api-key` header against `INTERNAL_API_KEY`. Cron routes check `CRON_SECRET` instead. Without this, anyone with the Vercel/Railway URL can call endpoints.
- **Error monitoring**: Sentry (free tier) on ML service via `sentry-sdk[fastapi]`.
- **CORS**: ML service `CORSMiddleware` must allow the Vercel origin.
- **Health check**: ML service `GET /health` → `{ status: "ok", model_version, video_count }`. Railway uses this to confirm container is alive.
- **Pagination**: All list endpoints accept `?page=1&limit=50`.
- **Log-transformed predictions**: Train on `log1p(views)`, back-transform with `expm1()`. Views follow a power-law distribution — raw training lets outliers dominate. Pipeline: `VarianceThreshold(0.0) → StandardScaler() → RidgeCV()`.
- **Feature budget (Phase 1)**: Max ~9 features for 21 rows. Binary `is_science_topic` instead of one-hot on all 9 topics. Expand at Phase 2 (40+ videos).
- **Target leakage prevention**: `thumbnail_score`, `script_score`, `rules_passed_count` must be scored BEFORE posting. PATCH route locks these fields once `views > 0`.
- **Naive baseline deploy gate**: Ridge must beat `DummyRegressor(strategy='median')` per platform×tier. If not, model is worse than guessing — do not deploy.
- **Structured logging**: ML service logs every prediction with `videos_used`, `grade`, `alpha`, `log_pred`, `confidence`.
- **Railway cold start**: Free tier freezes after 30min. `ml-client.ts` sets `AbortSignal.timeout(45000)`, UI shows "Warming up model..." spinner if response > 3s.
- **Rate limiting**: slowapi on ML service (30 req/min on /predict).
- **Human-in-the-loop retraining**: Supabase webhook on video INSERT sets `needs_retraining` flag (NOT auto-retrain). User reviews new video data in dashboard, clicks "Approve Retrain". Prevents anomalous data from silently breaking the model.
- **LOO-CV deploy gate**: If LOO-CV < 40%, do NOT deploy — retrain with feature adjustments first.

## Environment Variables

| Variable | Repo | Description |
|----------|------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | elkin-analytics | Supabase prod project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | elkin-analytics | Supabase prod anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | both | Supabase prod service role key |
| `SUPABASE_URL_DEV` | both (local) | Supabase dev project URL |
| `SUPABASE_ANON_KEY_DEV` | both (local) | Supabase dev anon key |
| `SUPABASE_ENV` | both | `dev` or `prod` — switches Supabase project |
| `ML_SERVICE_URL` | elkin-analytics | Railway public URL |
| `INTERNAL_API_KEY` | both | Shared secret for inter-service auth (x-api-key header) |
| `CRON_SECRET` | elkin-analytics | Protects Vercel cron routes |
| `YOUTUBE_API_KEY` | elkin-analytics | Google Cloud YouTube Data API v3 key |
| `GOOGLE_SHEETS_CREDENTIALS_BASE64` | elkin-analytics | Service account JSON as Base64 (decode at runtime) |
| `SENTRY_DSN` | elkin-ml-service | Sentry project DSN for error tracking |
| `SUPABASE_URL` | elkin-ml-service | Supabase URL (Railway reads this) |

## Reference Files

- [analytics_spec.py](analytics_spec.py) — complete system specification (v2.3): 7 analyses, 7 Looker dashboards, 9 rules, API routes, session plan
- [supabase_schema.sql](supabase_schema.sql) — full DDL + seed data for all 21 videos, experiments, demographic snapshots
