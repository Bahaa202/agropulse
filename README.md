# مدار | MADAR — GIS & Remote Sensing

> **نرصد .. نحلل .. نحمي محاصيلنا** — منصة ذكاء فضائي وزراعي شاملة لتقليل مخاطر استصلاح الأراضي الصحراوية وإدارة المزارع في مصر.  
> **NASA Space Apps Global Nominee (2026)** · **تحقق ميداني: مزرعة سيناء 26 فدان (ديسمبر 2026)** · **الموقع المباشر:** https://bahaa202.github.io/agropulse/

---

## نظرة سريعة (Quick Highlights)
- **استبدال 5–10 سنوات** من التجربة والخطأ بوضوح علمي منذ **السنة الأولى**.
- **تحويل شهور** من عمل GIS وتحاليل التربة والستالايت إلى **أقل من ساعة** من شاشة واحدة.
- **بدون أجهزة IoT أو تكلفة رأسمالية (Zero CapEx)** — واجهة عربية سهلة أولاً (`dir="rtl"`) مع زر تحويل فوري للإنجليزية (`LTR`).
- **معمارية Microservices خفيفة ومعزولة** مبنية بـ **Node.js (Express)** و **Python (Flask)** فقط، مع **PostgreSQL 16 (JSONB/GeoJSON)** و **Redis 7** (سقف الذاكرة ~1.85GB للعمل بسلاسة على لابتوب 16GB RAM).
- **جاهزية العرض الثابت (GitHub Pages):** تدعم الواجهة العمل مباشرة عبر المحرك المحلي (`VITE_STATIC_DEMO=true`) عند غياب الباك إند، وتتصل تلقائياً بجميع الخدمات الـ 5 عند تشغيل `infra/docker-compose.yml`.

## المعمارية والخدمات

```text
/
├── frontend/                   # React + Vite + Tailwind CSS + MapLibre GL (RTL-first, Nginx non-root :8080)
├── services/
│   ├── api-gateway/            # Node.js (Express) :4000 — Routing, Auth JWT, Rate limit, Timeouts, Circuit Breaker, /api/health
│   ├── auth-farm-service/      # Node.js (Express) + PG :4001 — RBAC, Farms, Sinai 26 Demo, Visits, Lab Uploads, B2B2C, EGP Pricing
│   ├── geospatial-service/     # Python (Flask) + Redis :5001 — Live/Cached Adapters, Soil Heterogeneity Zones, NDVI/EVI, Climate Risks
│   ├── ai-agronomy-service/    # Python (Flask) :5002 — Gemini RAG, Target Crop Mode, Groundwater Treatment, Weeds, Deterministic Fallback
│   └── marketplace-service/    # Node.js (Express) + PG :4002 — Suppliers, Catalog, Prescription Bundles, Orders, 3–8% Commission
├── infra/
│   ├── postgres/init/          # 001_schema.sql + 002_seed.sql (Sinai 26-feddan parcel & 4 heterogeneous zones)
│   └── docker-compose.yml      # Docker Compose v2 & rootless Podman compatible
├── docs/
│   ├── ARCHITECTURE.md         # Audit, service diagram, API contracts & failure-mode matrix
│   ├── agronomy-kb/            # Grounded JSON KB (crops, water_salinity, desert_weeds, nutrients)
│   └── reference-screenshots/  # Visual reference from GeoAgri Pro live MVP
└── legacy/                     # Original AgroPulse AI FastAPI backend & worker (archived safely)
```

## التشغيل المحلي (Docker أو rootless Podman)

```bash
cp .env.example .env

# Docker Compose
docker compose -f infra/docker-compose.yml up --build

# أو عبر rootless Podman
podman compose -f infra/docker-compose.yml up --build
```

- الواجهة الأمامية: `http://localhost:8080`
- بوابة الـ API والصحة المجمّعة: `http://localhost:4000/api/health`

## التشغيل في وضع التطوير (Frontend فقط / وضع GitHub Pages)

```bash
cd frontend
npm install
VITE_STATIC_DEMO=true npm run dev
```

## الاختبارات

```bash
# Node.js microservices unit tests
node --test services/api-gateway/tests/*.test.js services/auth-farm-service/tests/*.test.js

# Python Flask services (inside venv or container)
pytest services/geospatial-service/tests
pytest services/ai-agronomy-service/tests
```

## التفاصيل المعمارية
راجع [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) لرؤية فحص المرحلة الأولى ومخطط الأعطال وعقود الـ APIs.
