import crypto from 'node:crypto';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createClient } from 'redis';
import { CircuitBreaker, verifyJwt } from './resilience.js';

const PORT = Number(process.env.PORT || 4000);
const JWT_SECRET = process.env.JWT_SECRET || 'dev_jwt_secret_change_in_production_32chars';
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 180);
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60000);

const SERVICES = {
  authFarm: {
    url: process.env.AUTH_FARM_URL || 'http://auth-farm-service:4001',
    timeoutMs: 8000,
    breaker: new CircuitBreaker('auth-farm-service'),
  },
  geospatial: {
    url: process.env.GEOSPATIAL_URL || 'http://geospatial-service:5001',
    timeoutMs: 12000,
    breaker: new CircuitBreaker('geospatial-service'),
  },
  aiAgronomy: {
    url: process.env.AI_AGRONOMY_URL || 'http://ai-agronomy-service:5002',
    timeoutMs: 14000,
    breaker: new CircuitBreaker('ai-agronomy-service'),
  },
  marketplace: {
    url: process.env.MARKETPLACE_URL || 'http://marketplace-service:4002',
    timeoutMs: 8000,
    breaker: new CircuitBreaker('marketplace-service'),
  },
};

let redisClient = null;
async function initRedis() {
  if (!process.env.REDIS_URL) return;
  try {
    redisClient = createClient({ url: process.env.REDIS_URL, socket: { connectTimeout: 2500 } });
    redisClient.on('error', () => {});
    await redisClient.connect();
  } catch {
    redisClient = null;
  }
}

const memoryBuckets = new Map();
async function rateLimit(req, res, next) {
  if (req.path === '/api/health') return next();
  const key = `rl:${req.ip || 'anon'}`;
  const winSec = Math.max(10, Math.ceil(RATE_LIMIT_WINDOW_MS / 1000));
  try {
    if (redisClient?.isOpen) {
      const count = await redisClient.incr(key);
      if (count === 1) await redisClient.expire(key, winSec);
      if (count > RATE_LIMIT_MAX) {
        return res.status(429).json({ error: 'Rate limit exceeded', retry_after_s: winSec });
      }
      return next();
    }
  } catch {
    // Graceful fallback to in-memory limiter
  }
  const now = Date.now();
  const bucket = memoryBuckets.get(key) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + RATE_LIMIT_WINDOW_MS;
  }
  bucket.count += 1;
  memoryBuckets.set(key, bucket);
  if (bucket.count > RATE_LIMIT_MAX) {
    return res.status(429).json({ error: 'Rate limit exceeded', retry_after_s: winSec });
  }
  next();
}

const app = express();
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Request ID + optional JWT extraction
app.use((req, res, next) => {
  req.requestId = req.headers['x-request-id'] || crypto.randomUUID();
  res.setHeader('X-Request-Id', req.requestId);
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  req.user = token ? verifyJwt(token, JWT_SECRET) : null;
  next();
});

app.use(rateLimit);

async function proxyTo(serviceKey, targetPath, req, res) {
  const svc = SERVICES[serviceKey];
  if (!svc.breaker.canAttempt()) {
    return res.status(503).json({
      error: `${svc.breaker.name} temporarily unavailable (circuit open)`,
      error_ar: `الخدمة (${svc.breaker.name}) غير متاحة مؤقتاً — باقي المنصة تعمل بشكل طبيعي`,
      service: svc.breaker.name,
      circuit_state: svc.breaker.state,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), svc.timeoutMs);
  const qs = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
  const url = `${svc.url}${targetPath}${qs}`;

  const headers = {
    'X-Request-Id': req.requestId,
    'Content-Type': req.headers['content-type'] || 'application/json',
  };
  if (req.user) {
    headers['X-User-Id'] = String(req.user.sub || '');
    headers['X-User-Role'] = String(req.user.role || '');
    headers['X-User-Email'] = String(req.user.email || '');
  }
  if (req.headers.authorization) headers.Authorization = req.headers.authorization;

  try {
    const hasBody = !['GET', 'HEAD'].includes(req.method);
    const resp = await fetch(url, {
      method: req.method,
      headers,
      body: hasBody ? JSON.stringify(req.body ?? {}) : undefined,
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (resp.status >= 500) svc.breaker.recordFailure();
    else svc.breaker.recordSuccess();

    const text = await resp.text();
    const ct = resp.headers.get('content-type') || 'application/json';
    res.status(resp.status).setHeader('Content-Type', ct).send(text);
  } catch (err) {
    clearTimeout(timer);
    svc.breaker.recordFailure();
    const isTimeout = err.name === 'AbortError';
    res.status(isTimeout ? 504 : 503).json({
      error: isTimeout ? `${svc.breaker.name} timed out` : `${svc.breaker.name} unreachable`,
      error_ar: isTimeout
        ? `انتهت مهلة الاتصال بالخدمة (${svc.breaker.name})`
        : `تعذّر الوصول للخدمة (${svc.breaker.name}) — باقي الخدمات تعمل طبيعي`,
      service: svc.breaker.name,
      circuit_state: svc.breaker.state,
    });
  }
}

app.get('/api/health', async (_req, res) => {
  const checks = await Promise.all(
    Object.entries(SERVICES).map(async ([key, svc]) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      try {
        const r = await fetch(`${svc.url}/health`, { signal: controller.signal });
        clearTimeout(timer);
        const body = await r.json().catch(() => ({}));
        return [key, { ok: r.ok, status: r.status, details: body, circuit: svc.breaker.status() }];
      } catch (e) {
        clearTimeout(timer);
        return [key, { ok: false, error: e.message, circuit: svc.breaker.status() }];
      }
    }),
  );

  const services = Object.fromEntries(checks);
  const allOk = checks.every(([, v]) => v.ok);
  res.status(200).json({
    status: allOk ? 'ok' : 'degraded',
    service: 'api-gateway',
    redis: redisClient?.isOpen ? 'connected' : 'fallback_memory',
    timestamp: new Date().toISOString(),
    services,
  });
});

// Auth, Farms, Visits, Lab Reports, Partners, Pricing -> auth-farm-service
for (const prefix of ['/auth', '/farms', '/visits', '/lab-reports', '/partners', '/pricing']) {
  app.all(`/api${prefix}*`, (req, res) => proxyTo('authFarm', req.path.replace(/^\/api/, ''), req, res));
}

// Geospatial -> geospatial-service
app.all('/api/geo*', (req, res) => proxyTo('geospatial', req.path.replace(/^\/api/, ''), req, res));

// AI & Agronomy -> ai-agronomy-service
app.all('/api/ai*', (req, res) => proxyTo('aiAgronomy', req.path.replace(/^\/api/, ''), req, res));
app.all('/api/agronomy*', (req, res) => proxyTo('aiAgronomy', req.path.replace(/^\/api/, ''), req, res));

// Marketplace -> marketplace-service
app.all('/api/marketplace*', (req, res) => proxyTo('marketplace', req.path.replace(/^\/api/, ''), req, res));

app.use((_req, res) => res.status(404).json({ error: 'Route not found on api-gateway' }));

initRedis().finally(() => {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`api-gateway listening on :${PORT}`);
  });
});
