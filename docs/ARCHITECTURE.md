# GeoAgri Pro (Madar) — Phase 1 Audit & Microservices Architecture Plan

> **Branch:** `feat/geoagri-pro-microservices`  
> **Status:** Phase 1 Complete — awaiting review before modifying existing application code  
> **Field Validation Grounding:** Sinai 26-feddan desert reclamation farm (Dec 2026) · NASA Space Apps Global Nominee (2026)

---

## 1. Phase 1 Audit

### 1.1 Existing Workspace Repository (`AgroPulse AI`)

| Area | Current Implementation | Keep / Migrate / Replace |
| :--- | :--- | :--- |
| **Frontend** ([`frontend/`](../frontend/)) | React 18 + Vite 5 + `maplibre-gl` 4.7.1, English-only LTR, plain CSS dark theme (`App.css`). 4 UI components: `MapView.jsx` (Esri World Imagery + polygon drawing), `Panel.jsx` (sidebar plot list & date pickers), `Results.jsx` (NDVI/NDMI/climate/soil/crop bars/treatments), `Trend.jsx` (inline SVG 12-month trend). | **Keep UX simplicity & MapLibre GL.** Evolve to React + Vite + Tailwind CSS, Arabic-first (`dir="rtl"`) with seamless English (`LTR`) toggle, 3-step onboarding wizard, color-coded zones, expandable "Advanced View" drawers, and printable bilingual report. |
| **Backend** ([`backend/`](../backend/)) | Python **FastAPI** + SQLAlchemy + GeoAlchemy2 + ReportLab PDF (`pdf_report.py`). Endpoints: `/plots`, `/plots/{id}/analyses`, `/analyses/{id}`, `/image`, `/report.pdf`, `/health`. | **Replace runtime with mandated stack** (Node.js/Express + Python/Flask). Port PDF/report concept to frontend print-optimized bilingual report + structured JSON export (and server report endpoint). |
| **Pipeline** ([`pipeline/`](../pipeline/)) | Standalone Python polling worker (`worker.py`, `FOR UPDATE SKIP LOCKED`) with real Sentinel-2 L2A STAC (`ndvi.py`, `timeseries.py`, `tsutil.py`), ISRIC SoilGrids 250 m COG (`soil.py`), NASA POWER daily climate & 2015–2024 climatology (`analyze.py`, `climatology.py`), trapezoid crop suitability for 12 crops (`crops.py`/`crops.json`), and rule-based soil treatments (`treatments.py`/`treatments.json`). | **Migrate & upgrade core logic.** Port live STAC/SoilGrids/NASA POWER adapters into `geospatial-service` (Python/Flask) behind plug-and-play adapters with Redis caching + stale fallback. Port crop suitability & treatment rules into `ai-agronomy-service` (Python/Flask) and expand with Target Crop Mode, groundwater EC/pH, weed control, NPK/FAO-56, and Gemini RAG. |
| **Data Layer** | `postgis/postgis:16-3.4` + disk JSON cache (`/data/cache/`). | **Upgrade to lean PostgreSQL 16** (JSONB + GeoJSON storage, avoiding heavy PostGIS image RAM overhead) **+ Redis 7** for API caching, rate limiting, and stale-cache fallback. |
| **DevOps & CI** | `docker-compose.yml`, `docker-compose.prod.yml` (Caddy), pytest suites (`backend/tests/`, `pipeline/tests/`), `.github/workflows/ci.yml`. | **Replace compose with `infra/docker-compose.yml`** using multi-stage, non-root Dockerfiles compatible with Docker & rootless Podman and lean memory limits for 16 GB laptops. Update CI workflow for all 5 services + frontend. |

**Legacy gaps relative to target GeoAgri Pro (Madar) MVP:**
- No Arabic-first RTL UX, no Tailwind CSS, no role-based navigation or B2B2C partner views.
- No API gateway, rate limiting, timeouts, circuit breakers, or fault isolation.
- No auth/RBAC, multi-farm portfolios, or seasonal EGP pricing engine.
- No intra-parcel soil heterogeneity zones (AgroPulse computes single-mean SoilGrids values).
- No groundwater well test compatibility or water-treatment guidance.
- No invasive desert weed identification/control workflow.
- No Target Crop mineral/amendment conditioning mode.
- No Gemini API RAG chat grounded in live satellite + lab uploads + agronomic KB.
- No closed-loop supplier input marketplace or commission tracking.
- No one-click Sinai 26-feddan demo farm preset.

---

### 1.2 Live Reference MVP Audit (`https://yasserelzanaty2-cloud.github.io/geoagri-pro/`)

Inspected directly in browser (HTTP 200 OK). Screenshot archived at [`docs/reference-screenshots/geoagri-pro-atlas.png`](reference-screenshots/geoagri-pro-atlas.png).

**Shell, Branding & Localization:**
- Default Arabic RTL (`dir="rtl"`, `lang="ar"`) with `EN`/`AR` header toggle switching `dir`, `lang`, query param `?lang=ar|en`, and UI labels.
- 6 primary tabs: Full-Screen Atlas (`?tab=atlas`), Spectral Indices (`?tab=indices`), Rain & Climate AI (`?tab=weather`), Best Crops & Rotation (`?tab=crops`), Field Visits (`?tab=visits`), Pricing (`?tab=pricing`).
- Header controls: Google Sign-In button, `EN`/`AR` toggle, Tools dropdown (Farm sync/export, 30-source NASA/Space catalog, BYOK AI keys/models, Help guide, Dark mode toggle).
- Active Farm status bar showing name, feddan/qirat area, current crop, quick switcher, soil default warning (`EC 1.4 · pH 7.4 · organic 2.3%`), inline planting date input.
- Floating draggable `GeoAgri ai` assistant button.

**Cataloged Inputs, Controls, Map Layers & Views:**
- **Atlas & Onboarding:** Dual 2D Leaflet / 3D Globe view; 7 basemaps (Esri/Maxar satellite, hybrid, high-contrast, terrain, dark scientific, dark satellite, street); 25+ overlays (VIIRS NDVI/EVI/LST, RGB-estimated NDWI/SAVI/NDMI, Landsat archives, SMAP L4 0–5 cm & 0–100 cm soil moisture, 3-month drought index, ISRIC SoilGrids EC & pH, 12 weather/atmospheric layers, SRTM/Terrarium 30 m DEM with Horn slope & D8 drainage). 3-step onboarding wizard (Boundaries -> Naming & Soil -> Sync) supporting rectangle/polygon draw, Field GPS corners, quick-paste coordinates, and table entry. 4-tab Map Control Drawer (`Maps`, `Satellites`, `Farms`, `3D`). 4-tab Field Inspector Drawer (`Pixel`, `Sectors A/B/C`, `Soil`, `256-pt DEM Matrix`). Collapsible `Today's Brief` (Water / Health / Weather). 9-tile Farm Tools Hub.
- **Spectral Indices:** `NDVI` (10 m), `NDMI / NDWI-Gao` (20 m), `SAVI` (10 m), `EVI` (10 m), `LST & ESI`, `SM_0_7` & `SM_7_28`, `EC`, `pH`. GDD 5-stage tracker, 35-day trend chart (shows missing gaps instead of interpolating), 9-provider live/baked STAC health list, Sentinel-2 L2A & HLS search, Open-Meteo 12-month archive table, 1–3Y anomaly overlay/side-by-side comparison, Dynamic World 10 m land-cover breakdown, change timeline (`3d / 1w / 2w / 1m / 3m`).
- **Rain & Climate AI:** Live Open-Meteo weather bar, FAO-56 irrigation calculator (Penman-Monteith & Hargreaves ET₀, Kc, system efficiency), 14-day forecast with pesticide spray-safety window, 6-month seasonal table, 3-pillar pest/disease early-warning engine (7 cards, Fungal/Insect filters), 5 climate disaster alert tabs (72–24 h protocols + resistant cultivar toggles), CSV export.
- **Best Crops & Rotation:** 4 sub-tabs:
  1. 34-crop MCDA ranking with season & water-compatibility filters, auto water balance widget & deficit alert.
  2. Interactive Zone A/B/C 4-season rotation planner with legume nitrogen credit (`+14 kg N`) and 3–5 yr strategy.
  3. 4-week `N-P₂O₅-K₂O` fertigation calculator mapped to commercial fertilizers (Ammonium Nitrate 33.5%, Phosphoric Acid, Potassium Sulfate) + GDD curve & lifecycle slider.
  4. Risk & pest radar (5 climate disasters, 6 pest cards, ARC Egypt strategic wheat/maize/cotton pest & weed guide incl. wild oat *الزمير البري*).
- **Field Visits:** KPI counters (`Total / Scheduled / Done / Cancelled`), visit logging form with auto NDVI/NDMI snapshot, filterable log.
- **Pricing:** Live currency converter (`open.er-api.com`, default EGP) + 5 acreage tiers (Free 0–1, Pro 1–50, Business 50–200, Max 200–1,000, Ultra Max >1,000 feddans).
- **AI Assistant:** BYOK providers (Gemini default, OpenRouter, OpenAI, Anthropic, Groq, DeepSeek, Custom) with local rule-engine fallback.

**Observed Issues in Reference MVP (to fix in Madar):**
- External Google Fonts stylesheet failed with `ERR_TUNNEL_CONNECTION_FAILED` — Madar will use clean system/bundled Arabic-friendly fonts with graceful CSS fallbacks.
- `NASA CMR STAC` live fetch failed without resilient backend caching — Madar routes external calls through `geospatial-service` with Redis caching and clearly labeled stale/demo fallback.
- Delta preset label (`4.8 فدان`) mismatched its computed polygon area (`8.32 فدان`) — Madar validates polygon area mathematically and seeds accurate Sinai 26-feddan geometry.
- Weak-device 3D globe guard degrades UX — Madar focuses on crisp, fast 2D MapLibre GL satellite maps with zone overlays and optional tilt/pitch control.
- **Capabilities added in Madar beyond reference MVP:** Fault-isolated backend microservices + PostgreSQL/Redis, RBAC & B2B2C multi-farm partner portfolios (15%–25% rev-share), Sinai 26-feddan field-validated demo farm, groundwater well test & water-treatment compatibility engine, Target Crop soil-conditioning mode, dedicated desert weed ID & control workflow, RAG grounded in uploaded lab reports + `docs/agronomy-kb/`, closed-loop input marketplace (3%–8% supplier commission), and exact tiered seasonal EGP pricing (15k–1M+ EGP).

---

## 2. Target Microservices Architecture

Strict tech stack compliance: **React + Vite + Tailwind CSS + MapLibre GL** (frontend), **Node.js (Express)** and **Python (Flask)** ONLY (backend), **PostgreSQL 16 (JSONB/GeoJSON)** + **Redis 7**, multi-stage non-root Dockerfiles for Docker & rootless Podman.

```mermaid
flowchart TD
    User["Farmer / Investor / Partner / Supplier / Admin"] --> Web["frontend (React + Vite + Tailwind + MapLibre GL)\nNginx non-root :8080 (RTL Arabic / LTR English)"]
    Web -->|"/api/*"| GW["api-gateway (Node.js / Express :4000)\nJWT Auth · Rate Limit · Timeouts · Circuit Breaker · /api/health"]

    GW -->|"/api/auth, /api/farms, /api/visits, /api/lab-reports, /api/partners, /api/pricing"| Auth["auth-farm-service (Node.js / Express :4001)\nUsers · RBAC · Parcels · Sinai Demo · Portfolios · EGP Pricing"]
    GW -->|"/api/geo/*"| Geo["geospatial-service (Python / Flask :5001)\nSentinel-2 / SoilGrids / Climate Adapters · Zones · NDVI/EVI · Risks"]
    GW -->|"/api/ai/*, /api/agronomy/*"| AI["ai-agronomy-service (Python / Flask :5002)\nGemini RAG · Target Crop · Groundwater · Weeds · Rule Fallback"]
    GW -->|"/api/marketplace/*"| Mkt["marketplace-service (Node.js / Express :4002)\nSuppliers · Catalog · Prescription Match · Orders · 3–8% Commission"]

    Auth --> PG[("PostgreSQL 16\nJSONB + GeoJSON")]
    Mkt --> PG
    Geo --> Redis[("Redis 7\nCache + Stale Fallback + Rate Limit")]
    GW --> Redis
    AI --> KB["docs/agronomy-kb/\nEgyptian Crops · Salinity · Weeds · Nutrients"]
    AI --> Gemini["Gemini API (optional)\nDeterministic fallback if unset"]
    Geo --> Ext["External Satellite/Weather Adapters\nSentinel-2 STAC · SoilGrids · NASA POWER / Open-Meteo"]
```

### 2.1 Container & Memory Budget (16 GB RAM Dev Laptop)

| Service | Runtime | Port (internal / host) | Memory Limit | Restart Policy |
| :--- | :--- | :--- | :--- | :--- |
| `frontend` | Nginx (unprivileged) static build | `8080 / 8080` | `128 MB` | `unless-stopped` |
| `api-gateway` | Node.js 22 Alpine (Express) | `4000 / 4000` | `192 MB` | `unless-stopped` |
| `auth-farm-service` | Node.js 22 Alpine (Express) | `4001 / —` | `192 MB` | `unless-stopped` |
| `marketplace-service` | Node.js 22 Alpine (Express) | `4002 / —` | `192 MB` | `unless-stopped` |
| `geospatial-service` | Python 3.12 Slim (Flask + Gunicorn) | `5001 / —` | `384 MB` | `unless-stopped` |
| `ai-agronomy-service` | Python 3.12 Slim (Flask + Gunicorn) | `5002 / —` | `256 MB` | `unless-stopped` |
| `postgres` | `postgres:16-alpine` (JSONB/GeoJSON) | `5432 / 5432` | `384 MB` | `unless-stopped` |
| `redis` | `redis:7-alpine` | `6379 / —` | `128 MB` | `unless-stopped` |
| **Total Ceiling** | | | **~1.85 GB** | Lean for 16 GB host |

> **Rootless Podman compatibility:** All app Dockerfiles run as non-root UID `10001` (Nginx unprivileged on `8080`), no privileged ports, no `CAP_NET_ADMIN`, explicit `:z`/named volumes, and healthchecks using lightweight Node/Python stdlib probes.

---

## 3. API Contracts (via `api-gateway` `/api/*`)

### 3.1 Gateway (`:4000`)
- `GET /api/health` — Aggregates liveness/readiness and circuit-breaker status of all 4 downstream services + Redis.
- Global middleware: correlation ID (`X-Request-Id`), Redis/in-memory rate limit, JWT verification (attaches `X-User-Id`, `X-User-Role`), per-service request timeout (`5s–12s`), circuit breaker (opens after 5 consecutive failures, half-open probe after `20s`).

### 3.2 `auth-farm-service` (`:4001`)
- `POST /auth/register`, `POST /auth/login`, `GET /auth/me` — Salted `scrypt` password hashing + HS256 JWT. Roles: `farmer`, `partner`, `supplier`, `admin`.
- `POST /auth/demo-login` — One-click demo token switcher for reviewing any of the 4 roles.
- `GET /farms`, `POST /farms`, `GET /farms/:id`, `PATCH /farms/:id`, `DELETE /farms/:id` — GeoJSON parcel polygons, area in feddans (`1 feddan = 4200.83 m²`), land status (`virgin_reclamation` | `active_farm`), crop history, well metadata.
- `GET /farms/demo/sinai-26` — Preloaded **Sinai 26-feddan reclamation farm** with 4 heterogeneous management zones (patchy olive survival, failed peanut zone, invasive desert weeds, calcareous ridge) + unanalyzed well water flag.
- `GET /farms/:id/visits`, `POST /farms/:id/visits`, `PATCH /visits/:id` — Field visits log with NDVI/NDMI snapshot.
- `GET /farms/:id/lab-reports`, `POST /farms/:id/lab-reports` — Soil/water lab report upload (multipart PDF/CSV/image metadata + structured EC/pH/NPK/micronutrient values).
- `GET /partners/portfolio`, `POST /partners/farms`, `GET /partners/revenue` — B2B2C partner portfolio (15–500 farms) & **15%–25% reseller revenue-share** tracker.
- `POST /pricing/calculate` — Auto crop-cycle detection (`4m` / `6m` / `annual`) + exact EGP tiered seasonal calculator:
  - Starter (10–50 feddans): `15,000 – 35,000 EGP`
  - Mid-Size (50–100 feddans): `50,000 – 75,000 EGP`
  - Commercial (100–500 feddans): `100,000 – 150,000 EGP`
  - Large (500–1,000 feddans): `200,000 – 350,000 EGP`
  - Mega Enterprise (+1,000 feddans): `Custom (500,000 – 1,000,000+ EGP/yr)`

### 3.3 `geospatial-service` (`:5001`)
- `GET /health`
- `POST /geo/analyze` — Unified parcel diagnostic returning:
  - `telemetry_mode`: `"live"` | `"stale_cache"` | `"demo_cached"` (explicitly labeled)
  - `soil_moisture`: trend series + zone heatmap values (`0–7 cm`, `7–28 cm`, NDMI proxy)
  - `soil_zones`: GeoJSON `FeatureCollection` partitioning the parcel into heterogeneous zones with sand/silt/clay %, pH, EC estimate, survival status, and plain-language Arabic/English labels
  - `vegetation`: NDVI, EVI, SAVI, NDMI, crop classification breakdown (Dynamic World-style classes), 12-month time series
  - `climate_risk`: temperature/rain/ET₀ profile, heat/frost/wind/salinity/drought risk scores, 14-day spray-safety forecast
- `POST /geo/providers/status` — Adapter health (`sentinel2_stac`, `soilgrids`, `nasa_power`, `open_meteo`) and Redis cache stats.
- Supports env-driven plug-and-play keys (`SENTINEL_HUB_CLIENT_ID`, `COPERNICUS_CLIENT_ID`, `OPENWEATHER_API_KEY`, `TELEMETRY_MODE=auto|live|demo`).

### 3.4 `ai-agronomy-service` (`:5002`)
- `GET /health`
- `POST /agronomy/crops/rank` — Zone-by-zone Year-1 crop ranking (Arabic/English) fusing soil texture, pH, EC, climate, and water salinity.
- `POST /agronomy/target-crop` — **Target Crop Mode**: accepts any investor-chosen crop (even low/moderate suitability) and outputs exact missing minerals/elements, amendment ratios (gypsum, sulfur, compost, humic, chelated Fe/Zn/Mn), zone-targeted NPK schedule, and FAO-56 drip irrigation schedule.
- `POST /agronomy/water/evaluate` — Groundwater well test scoring (EC dS/m, pH, Na⁺, Cl⁻, HCO₃⁻, B, TDS ppm) against target crop tolerances + actionable water-treatment steps (acid injection, RO blending, magnetic/scale conditioning, leaching fraction).
- `POST /agronomy/weeds/guide` — Desert reclamation invasive weed identification & control workflow (mechanical, cultural/rotation, targeted herbicide classes, safety notes) grounded in `docs/agronomy-kb/weeds.json`.
- `POST /ai/chat` — **Grounded RAG assistant**: fuses live telemetry + lab uploads + retrieved chunks from `docs/agronomy-kb/`. Calls Gemini API when `GEMINI_API_KEY` is configured; deterministic rule-based Arabic/English fallback otherwise. Returns `confidence_badge` (`"Lab-Calibrated"` vs `"Satellite Estimate"`), `sources[]`, `mode` (`"gemini_rag"` | `"rule_fallback"`), and anti-hallucination citations.
- `POST /ai/report-summary` — Structured narrative summary for the printable/exportable Farm Intelligence Report.

### 3.5 `marketplace-service` (`:4002`)
- `GET /health`
- `GET /marketplace/suppliers` — Partnered Egyptian manufacturers & distributors.
- `GET /marketplace/catalog` — Amendments, NPK/micronutrients, water-treatment acids, approved herbicides, organic compost; includes `market_price_egp`, `partner_price_egp`, `discount_pct`, and `commission_rate` (`0.03–0.08`).
- `POST /marketplace/match-prescription` — Converts an `ai-agronomy-service` prescription into a discounted farm-gate bundle with savings & commission preview.
- `GET /marketplace/orders`, `POST /marketplace/orders`, `PATCH /marketplace/orders/:id/status` — Direct delivery request flow & lifecycle (`requested -> confirmed -> dispatched -> delivered`).
- `GET /marketplace/commissions` — Supplier/Admin ledger tracking **3%–8% commission** totals.

---

## 4. Database Schema (`infra/postgres/init/`)

Stored in PostgreSQL 16 using `JSONB` for flexible GeoJSON polygons, lab readings, zone diagnostics, and prescription payloads (lightweight, zero PostGIS RAM footprint).

- `users` (`id`, `email`, `name`, `password_hash`, `role`, `org_name`, `locale`, `created_at`)
- `farms` (`id`, `owner_id`, `partner_id`, `name`, `name_ar`, `status`, `area_feddans`, `geometry_geojson`, `crop_history`, `target_crop`, `well_info`, `latest_telemetry`, `is_demo`, `created_at`)
- `farm_zones` (`id`, `farm_id`, `code`, `label`, `label_ar`, `zone_type`, `geometry_geojson`, `soil_profile`, `health_metrics`)
- `field_visits` (`id`, `farm_id`, `agronomist_name`, `visit_date`, `purpose`, `notes`, `recommendations`, `ndvi_snapshot`, `ndmi_snapshot`, `status`)
- `lab_reports` (`id`, `farm_id`, `report_type` [`soil`|`water`], `file_name`, `mime_type`, `parsed_metrics`, `uploaded_at`)
- `partner_subscriptions` (`id`, `partner_id`, `farm_id`, `tier`, `cycle_months`, `annual_price_egp`, `reseller_share_pct`, `commission_egp`, `status`)
- `suppliers` (`id`, `name`, `name_ar`, `region`, `verified`, `commission_rate`, `contact_json`)
- `products` (`id`, `supplier_id`, `sku`, `category`, `name`, `name_ar`, `active_ingredient`, `unit`, `market_price_egp`, `partner_price_egp`, `stock_qty`, `tags`)
- `marketplace_orders` (`id`, `farm_id`, `user_id`, `supplier_id`, `items_json`, `subtotal_egp`, `market_total_egp`, `savings_egp`, `commission_egp`, `commission_rate`, `delivery_address`, `status`, `created_at`)
- `ai_chat_logs` (`id`, `farm_id`, `user_id`, `question`, `answer`, `mode`, `confidence_badge`, `sources_json`, `created_at`)

---

## 5. Failure-Mode & Graceful Degradation Matrix

| Failure Scenario | Blast Radius | Behavior & Recovery | Farmer-Facing Badge / UX |
| :--- | :--- | :--- | :--- |
| External Satellite / Climate API down or rate-limited | `geospatial-service` only | Serve Redis stale cache; if cold cache, serve deterministic modeled Sinai/regional profile | Amber banner: `وضع البيانات التجريبية / المخزّنة مؤقتاً` (`Demo / Cached Telemetry Mode`) |
| `GEMINI_API_KEY` missing or Gemini API timeout | `ai-agronomy-service` only | Return grounded rule-based Arabic/English synthesis from `docs/agronomy-kb/` + parcel/lab values | Badge: `محرك القواعد الزراعية المحلي (بدون Gemini)` (`Deterministic Fallback`) |
| `marketplace-service` stopped or crashing | Marketplace tab only | Gateway circuit breaker opens after 5 fails (`503` w/ retry); Onboarding, Map, AI, Pricing stay 100% online | Non-blocking card: `سوق المدخلات غير متاح مؤقتاً — باقي المنصة تعمل بشكل طبيعي` |
| `ai-agronomy-service` stopped | AI Chat / Target Crop panel | Gateway returns structured fallback notice; Map, Telemetry, Farm CRUD, Marketplace keep running | Localized retry banner in AI panel |
| `geospatial-service` stopped | Live telemetry refresh | Gateway serves cached `farms.latest_telemetry` from PostgreSQL | Badge: `آخر قراءة محفوظة` (`Last Saved Reading`) |
| `redis` unavailable | Cache layer only | Services fall through gracefully to direct adapter / in-memory cache + in-memory rate limit | No user outage; logged in `/api/health` as `degraded` |

---

## 6. Repository Structure

```text
/
├── frontend/                   # React + Vite + Tailwind CSS + MapLibre GL (RTL-first, Nginx non-root)
├── services/
│   ├── api-gateway/            # Node.js (Express) — Routing, Auth, Rate limit, Timeout, Circuit Breaker
│   ├── auth-farm-service/      # Node.js (Express) + PG — Auth, Roles, Farms, Visits, Lab Uploads, B2B2C, Pricing
│   ├── geospatial-service/     # Python (Flask) + Redis — Live adapters, Soil/Moisture Zones, NDVI/EVI, Climate Risks
│   ├── ai-agronomy-service/    # Python (Flask) — Gemini RAG, Target Crop, Water, Weeds, Rule Fallback
│   └── marketplace-service/    # Node.js (Express) + PG — Suppliers, Catalog, Bundle Matching, Orders, 3–8% Commission
├── infra/
│   ├── postgres/init/          # 001_schema.sql + 002_seed.sql (Sinai 26-feddan demo + roles + suppliers)
│   └── docker-compose.yml      # Lean RAM limits, shared network, volumes, non-root, Podman-compatible
├── docs/
│   ├── ARCHITECTURE.md         # This document
│   ├── agronomy-kb/            # Grounded JSON KB (crops, water_salinity, desert_weeds, nutrients)
│   └── reference-screenshots/  # Visual reference from GeoAgri Pro live MVP
├── .env.example
└── README.md
```

---

## 7. Implementation Task List (Next Phases)

- [ ] **Phase 2 — Data, KB & Infrastructure:** Create `infra/postgres/init/` SQL schema + rich Sinai 26-feddan seed data, `docs/agronomy-kb/` JSON files (crops, groundwater salinity, desert weeds, nutrient amendments), `.env.example`, and `infra/docker-compose.yml` (Docker + rootless Podman compatible).
- [ ] **Phase 3 — Backend Microservices (Parallel):**
  - [ ] `services/api-gateway` (Express routing, auth middleware, rate limiting, timeouts, circuit breaker, `/api/health`).
  - [ ] `services/auth-farm-service` (Express + PG: users/RBAC, farms/parcels, Sinai demo, visits, lab uploads, B2B2C portfolio & rev-share, seasonal EGP pricing).
  - [ ] `services/geospatial-service` (Flask + Redis: plug-and-play adapters porting AgroPulse STAC/SoilGrids/NASA POWER logic, soil heterogeneity zones, moisture/NDVI/EVI, climate risk, demo/stale fallback).
  - [ ] `services/ai-agronomy-service` (Flask: Gemini RAG over `docs/agronomy-kb/`, Year-1 crop ranking, Target Crop conditioning, groundwater evaluation/treatment, desert weed control, deterministic fallback).
  - [ ] `services/marketplace-service` (Express + PG: suppliers, catalog, prescription matcher, discounted farm-gate orders, 3%–8% commission ledger).
- [ ] **Phase 4 — Frontend (Arabic-first RTL + English LTR):** Rebuild `frontend/` with Tailwind CSS + MapLibre GL preserving AgroPulse AI's clean map-first UX:
  - [ ] One-click **"جرب المزرعة التجريبية — سيناء 26 فدان"** button & 3-step parcel onboarding wizard.
  - [ ] Color-coded heterogeneity zone map + plain-language Arabic cards + expandable "Advanced View" GIS/spectral drawers.
  - [ ] Target Crop Mode, Groundwater & Treatment, Invasive Weed Control, Gemini RAG Chat w/ confidence badges.
  - [ ] Closed-loop Marketplace, B2B2C Multi-Farm Partner Dashboard, Supplier & Admin views, Seasonal EGP Pricing Calculator.
  - [ ] Printable/exportable bilingual Farm Intelligence Report + Field Visits log.
- [ ] **Phase 5 — Verification, Docs & Cleanup:** Write unit/integration tests for each microservice, verify `frontend` build (`npm run build`), validate container builds / compose health (Docker/Podman syntax), update `README.md` & CI workflow, and report verification results.
