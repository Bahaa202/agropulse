import crypto from 'node:crypto';
import cors from 'cors';
import express from 'express';
import pg from 'pg';
import { calculateSeasonalPricing } from './pricing.js';

const PORT = Number(process.env.PORT || 4001);
const JWT_SECRET = process.env.JWT_SECRET || 'dev_jwt_secret_change_in_production_32chars';
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 8,
  idleTimeoutMillis: 30000,
});

function signJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({ ...payload, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 86400 * 7 }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.startsWith('scrypt:')) return false;
  const [, salt, hashHex] = stored.split(':');
  const actual = crypto.scryptSync(password, salt, 32);
  const expected = Buffer.from(hashHex, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'auth-farm-service', db: 'connected' });
  } catch (err) {
    res.status(503).json({ status: 'error', service: 'auth-farm-service', db: err.message });
  }
});

// Auth routes
app.post('/auth/register', async (req, res) => {
  try {
    const { email, password, name, role = 'farmer', org_name = '', locale = 'ar' } = req.body || {};
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'email, password, and name are required' });
    }
    const allowedRole = ['farmer', 'partner', 'supplier'].includes(role) ? role : 'farmer';
    const { rows } = await pool.query(
      `INSERT INTO users (email, name, password_hash, role, org_name, locale)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, email, name, role, org_name, locale, created_at`,
      [email.toLowerCase().trim(), name.trim(), hashPassword(password), allowedRole, org_name, locale === 'en' ? 'en' : 'ar'],
    );
    const user = rows[0];
    res.status(201).json({ user, token: signJwt({ sub: user.id, role: user.role, email: user.email }) });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Email already registered' });
    res.status(500).json({ error: err.message });
  }
});

app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'email and password required' });
    const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase().trim()]);
    const user = rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const safeUser = { id: user.id, email: user.email, name: user.name, role: user.role, org_name: user.org_name, locale: user.locale };
    res.json({ user: safeUser, token: signJwt({ sub: user.id, role: user.role, email: user.email }) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/auth/demo-login', async (req, res) => {
  try {
    const role = ['farmer', 'partner', 'supplier', 'admin'].includes(req.body?.role) ? req.body.role : 'farmer';
    const { rows } = await pool.query(
      'SELECT id, email, name, role, org_name, locale FROM users WHERE role = $1 ORDER BY created_at ASC LIMIT 1',
      [role],
    );
    if (!rows[0]) return res.status(404).json({ error: 'Demo user not found' });
    const user = rows[0];
    res.json({ user, token: signJwt({ sub: user.id, role: user.role, email: user.email }) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/auth/me', async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });
  const { rows } = await pool.query(
    'SELECT id, email, name, role, org_name, locale, created_at FROM users WHERE id = $1',
    [userId],
  );
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  res.json({ user: rows[0] });
});

// Farms & Parcels
app.get('/farms/demo/sinai-26', async (_req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM farms WHERE slug = 'sinai-26-feddan' LIMIT 1");
    if (!rows[0]) return res.status(404).json({ error: 'Sinai 26 demo farm not seeded' });
    const farm = rows[0];
    const [zones, visits, labs] = await Promise.all([
      pool.query('SELECT * FROM farm_zones WHERE farm_id = $1 ORDER BY code ASC', [farm.id]),
      pool.query('SELECT * FROM field_visits WHERE farm_id = $1 ORDER BY visit_date DESC', [farm.id]),
      pool.query('SELECT * FROM lab_reports WHERE farm_id = $1 ORDER BY uploaded_at DESC', [farm.id]),
    ]);
    res.json({ farm, zones: zones.rows, visits: visits.rows, lab_reports: labs.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/farms', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM farms ORDER BY is_demo DESC, created_at DESC');
    res.json({ farms: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/farms/:id', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM farms WHERE id = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Farm not found' });
    const [zones, visits, labs] = await Promise.all([
      pool.query('SELECT * FROM farm_zones WHERE farm_id = $1 ORDER BY code ASC', [req.params.id]),
      pool.query('SELECT * FROM field_visits WHERE farm_id = $1 ORDER BY visit_date DESC', [req.params.id]),
      pool.query('SELECT * FROM lab_reports WHERE farm_id = $1 ORDER BY uploaded_at DESC', [req.params.id]),
    ]);
    res.json({ farm: rows[0], zones: zones.rows, visits: visits.rows, lab_reports: labs.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/farms', async (req, res) => {
  try {
    const {
      name, name_ar, region = 'Sinai', status = 'virgin_reclamation',
      area_feddans = 10, geometry_geojson, center_lat = 30.8015, center_lng = 32.5117,
      planting_date = null, crop_history = [], target_crop = 'olive',
      irrigation_system = 'drip', well_info = {},
    } = req.body || {};
    if (!name && !name_ar) return res.status(400).json({ error: 'Farm name is required' });
    const safeGeom = geometry_geojson || {
      type: 'Polygon',
      coordinates: [[
        [center_lng - 0.002, center_lat - 0.002],
        [center_lng + 0.002, center_lat - 0.002],
        [center_lng + 0.002, center_lat + 0.002],
        [center_lng - 0.002, center_lat + 0.002],
        [center_lng - 0.002, center_lat - 0.002],
      ]],
    };
    const ownerId = req.headers['x-user-id'] || null;
    const { rows } = await pool.query(
      `INSERT INTO farms (
         owner_id, name, name_ar, region, status, area_feddans, geometry_geojson,
         center_lat, center_lng, planting_date, crop_history, target_crop, irrigation_system, well_info
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING *`,
      [
        ownerId, name || name_ar, name_ar || name, region,
        status === 'active_farm' ? 'active_farm' : 'virgin_reclamation',
        Math.max(0.5, Number(area_feddans) || 10), JSON.stringify(safeGeom),
        Number(center_lat), Number(center_lng), planting_date || null,
        JSON.stringify(crop_history), target_crop, irrigation_system, JSON.stringify(well_info),
      ],
    );
    res.status(201).json({ farm: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/farms/:id', async (req, res) => {
  try {
    const allowed = ['name', 'name_ar', 'status', 'target_crop', 'planting_date', 'irrigation_system', 'well_info', 'latest_telemetry'];
    const sets = [];
    const vals = [];
    for (const key of allowed) {
      if (req.body?.[key] !== undefined) {
        vals.push(['well_info', 'latest_telemetry'].includes(key) ? JSON.stringify(req.body[key]) : req.body[key]);
        sets.push(`${key} = $${vals.length}`);
      }
    }
    if (!sets.length) return res.status(400).json({ error: 'No updatable fields provided' });
    vals.push(req.params.id);
    const { rows } = await pool.query(
      `UPDATE farms SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${vals.length} RETURNING *`,
      vals,
    );
    if (!rows[0]) return res.status(404).json({ error: 'Farm not found' });
    res.json({ farm: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/farms/:id', async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM farms WHERE id = $1 AND is_demo = FALSE', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Farm not found or protected demo parcel' });
    res.status(204).end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Field Visits
app.get('/farms/:id/visits', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM field_visits WHERE farm_id = $1 ORDER BY visit_date DESC', [req.params.id]);
  res.json({ visits: rows });
});

app.post('/farms/:id/visits', async (req, res) => {
  try {
    const { agronomist_name, client_name = '', visit_date, purpose, notes = '', recommendations = '', ndvi_snapshot = null, ndmi_snapshot = null, status = 'scheduled' } = req.body || {};
    if (!agronomist_name || !purpose) return res.status(400).json({ error: 'agronomist_name and purpose are required' });
    const { rows } = await pool.query(
      `INSERT INTO field_visits (farm_id, agronomist_name, client_name, visit_date, purpose, notes, recommendations, ndvi_snapshot, ndmi_snapshot, status)
       VALUES ($1,$2,$3,COALESCE($4, NOW()),$5,$6,$7,$8,$9,$10) RETURNING *`,
      [req.params.id, agronomist_name, client_name, visit_date || null, purpose, notes, recommendations, ndvi_snapshot, ndmi_snapshot, status],
    );
    res.status(201).json({ visit: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/visits/:id', async (req, res) => {
  const status = ['scheduled', 'done', 'cancelled'].includes(req.body?.status) ? req.body.status : 'done';
  const { rows } = await pool.query('UPDATE field_visits SET status = $1 WHERE id = $2 RETURNING *', [status, req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Visit not found' });
  res.json({ visit: rows[0] });
});

// Lab Reports (soil / water metadata + parsed metrics)
app.get('/farms/:id/lab-reports', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM lab_reports WHERE farm_id = $1 ORDER BY uploaded_at DESC', [req.params.id]);
  res.json({ lab_reports: rows });
});

app.post('/farms/:id/lab-reports', async (req, res) => {
  try {
    const { report_type = 'water', file_name, mime_type = 'application/json', file_size_bytes = 0, lab_name = '', parsed_metrics = {}, notes = '' } = req.body || {};
    if (!file_name) return res.status(400).json({ error: 'file_name is required' });
    const type = report_type === 'soil' ? 'soil' : 'water';
    const { rows } = await pool.query(
      `INSERT INTO lab_reports (farm_id, report_type, file_name, mime_type, file_size_bytes, lab_name, parsed_metrics, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [req.params.id, type, file_name, mime_type, Number(file_size_bytes) || 0, lab_name, JSON.stringify(parsed_metrics), notes],
    );
    if (type === 'water' && parsed_metrics && Object.keys(parsed_metrics).length > 0) {
      await pool.query(
        `UPDATE farms SET well_info = well_info || $1::jsonb || '{"lab_tested": true}'::jsonb, updated_at = NOW() WHERE id = $2`,
        [JSON.stringify(parsed_metrics), req.params.id],
      );
    }
    res.status(201).json({ lab_report: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// B2B2C Partner Portfolio & Revenue-Share (15–25%)
app.get('/partners/portfolio', async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT ps.*, f.name AS farm_name, f.name_ar AS farm_name_ar, f.area_feddans, f.region, f.target_crop, f.status AS farm_status
       FROM partner_subscriptions ps
       JOIN farms f ON f.id = ps.farm_id
       ORDER BY ps.annual_price_egp DESC`,
    );
    const totalRevenue = rows.reduce((s, r) => s + Number(r.annual_price_egp), 0);
    const totalCommission = rows.reduce((s, r) => s + Number(r.commission_egp), 0);
    const totalFeddans = rows.reduce((s, r) => s + Number(r.area_feddans), 0);
    res.json({
      portfolio: rows,
      summary: {
        managed_farms: rows.length,
        total_feddans: totalFeddans,
        gross_subscription_egp: totalRevenue,
        partner_commission_egp: totalCommission,
        avg_share_pct: rows.length ? Math.round((totalCommission / Math.max(1, totalRevenue)) * 100) : 20,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Seasonal Pricing Engine
app.post('/pricing/calculate', (req, res) => {
  const { feddans = 26, crop_id = 'olive', reseller_share_pct = 0.2 } = req.body || {};
  res.json(calculateSeasonalPricing(feddans, crop_id, reseller_share_pct));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`auth-farm-service listening on :${PORT}`);
});
