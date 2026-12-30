import crypto from 'node:crypto';
import cors from 'cors';
import express from 'express';
import pg from 'pg';

const PORT = Number(process.env.PORT || 4002);
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 6,
  idleTimeoutMillis: 30000,
});

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'marketplace-service', db: 'connected' });
  } catch (err) {
    res.status(503).json({ status: 'error', service: 'marketplace-service', db: err.message });
  }
});

app.get('/marketplace/suppliers', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM suppliers ORDER BY verified DESC, name ASC');
    res.json({ suppliers: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/marketplace/catalog', async (req, res) => {
  try {
    const category = req.query.category ? String(req.query.category) : null;
    const params = [];
    let sql = `
      SELECT p.*, s.name AS supplier_name, s.name_ar AS supplier_name_ar,
             s.region AS supplier_region, s.commission_rate,
             ROUND(((p.market_price_egp - p.partner_price_egp) / NULLIF(p.market_price_egp, 0)) * 100, 1) AS discount_pct
      FROM products p
      JOIN suppliers s ON s.id = p.supplier_id
    `;
    if (category && category !== 'all') {
      params.push(category);
      sql += ' WHERE p.category = $1';
    }
    sql += ' ORDER BY p.category, p.partner_price_egp ASC';
    const { rows } = await pool.query(sql, params);
    res.json({ products: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/marketplace/match-prescription', async (req, res) => {
  try {
    const { tags = [], area_feddans = 26 } = req.body || {};
    const wantedTags = Array.isArray(tags) && tags.length
      ? tags.map((t) => String(t).toLowerCase())
      : ['salinity', 'ph_high', 'calcareous', 'sand', 'iron', 'weed_control'];

    const { rows } = await pool.query(`
      SELECT p.*, s.name AS supplier_name, s.name_ar AS supplier_name_ar, s.commission_rate
      FROM products p
      JOIN suppliers s ON s.id = p.supplier_id
    `);

    const scale = Math.max(1, Number(area_feddans) / 10);
    const matched = rows
      .map((p) => {
        const pTags = Array.isArray(p.tags) ? p.tags.map((t) => String(t).toLowerCase()) : [];
        const score = pTags.filter((t) => wantedTags.includes(t)).length;
        return { product: p, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map(({ product: p }) => {
        const qty = p.unit === 'ton' ? Math.max(1, Math.round(scale * 2)) : Math.max(2, Math.round(scale * 4));
        const linePartner = Math.round(Number(p.partner_price_egp) * qty);
        const lineMarket = Math.round(Number(p.market_price_egp) * qty);
        const commissionRate = Number(p.commission_rate);
        return {
          product_id: p.id,
          sku: p.sku,
          name: p.name,
          name_ar: p.name_ar,
          supplier_id: p.supplier_id,
          supplier_name_ar: p.supplier_name_ar,
          unit: p.unit,
          qty,
          unit_price_egp: Number(p.partner_price_egp),
          market_price_egp: Number(p.market_price_egp),
          line_total_egp: linePartner,
          market_total_egp: lineMarket,
          savings_egp: lineMarket - linePartner,
          commission_rate: commissionRate,
          commission_egp: Math.round(linePartner * commissionRate * 100) / 100,
        };
      });

    const subtotal = matched.reduce((s, i) => s + i.line_total_egp, 0);
    const marketTotal = matched.reduce((s, i) => s + i.market_total_egp, 0);
    const commissionTotal = matched.reduce((s, i) => s + i.commission_egp, 0);

    res.json({
      items: matched,
      subtotal_egp: subtotal,
      market_total_egp: marketTotal,
      savings_egp: marketTotal - subtotal,
      discount_pct: marketTotal ? Math.round(((marketTotal - subtotal) / marketTotal) * 100) : 0,
      commission_egp: Math.round(commissionTotal * 100) / 100,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/marketplace/orders', async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT o.*, s.name_ar AS supplier_name_ar, f.name_ar AS farm_name_ar
      FROM marketplace_orders o
      LEFT JOIN suppliers s ON s.id = o.supplier_id
      LEFT JOIN farms f ON f.id = o.farm_id
      ORDER BY o.created_at DESC
    `);
    res.json({ orders: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/marketplace/orders', async (req, res) => {
  try {
    const { farm_id = null, supplier_id = null, items = [], delivery_address, delivery_notes = '' } = req.body || {};
    if (!delivery_address || !Array.isArray(items) || !items.length) {
      return res.status(400).json({ error: 'delivery_address and non-empty items are required' });
    }
    const subtotal = items.reduce((s, i) => s + Number(i.line_total_egp || i.unit_price_egp * i.qty || 0), 0);
    const marketTotal = items.reduce((s, i) => s + Number(i.market_total_egp || i.market_price_egp * i.qty || subtotal * 1.15), 0);
    const savings = Math.max(0, marketTotal - subtotal);
    const avgRate = items[0]?.commission_rate ? Math.min(0.08, Math.max(0.03, Number(items[0].commission_rate))) : 0.06;
    const commissionEgp = Math.round(subtotal * avgRate * 100) / 100;
    const orderCode = `MADR-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;

    const { rows } = await pool.query(
      `INSERT INTO marketplace_orders (
         order_code, farm_id, user_id, supplier_id, items_json, subtotal_egp,
         market_total_egp, savings_egp, commission_rate, commission_egp, delivery_address, delivery_notes, status
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'requested') RETURNING *`,
      [
        orderCode, farm_id, req.headers['x-user-id'] || null, supplier_id,
        JSON.stringify(items), subtotal, marketTotal, savings, avgRate, commissionEgp, delivery_address, delivery_notes,
      ],
    );
    res.status(201).json({ order: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/marketplace/orders/:id/status', async (req, res) => {
  const allowed = ['requested', 'confirmed', 'dispatched', 'delivered', 'cancelled'];
  const status = allowed.includes(req.body?.status) ? req.body.status : null;
  if (!status) return res.status(400).json({ error: 'Invalid status' });
  const { rows } = await pool.query(
    'UPDATE marketplace_orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
    [status, req.params.id],
  );
  if (!rows[0]) return res.status(404).json({ error: 'Order not found' });
  res.json({ order: rows[0] });
});

app.get('/marketplace/commissions', async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT s.name_ar AS supplier_name_ar, s.commission_rate,
             COUNT(o.id)::int AS orders_count,
             COALESCE(SUM(o.subtotal_egp), 0)::numeric(12,2) AS gross_egp,
             COALESCE(SUM(o.savings_egp), 0)::numeric(12,2) AS farmer_savings_egp,
             COALESCE(SUM(o.commission_egp), 0)::numeric(12,2) AS commission_egp
      FROM suppliers s
      LEFT JOIN marketplace_orders o ON o.supplier_id = s.id AND o.status != 'cancelled'
      GROUP BY s.id, s.name_ar, s.commission_rate
      ORDER BY commission_egp DESC
    `);
    const totalCommission = rows.reduce((s, r) => s + Number(r.commission_egp), 0);
    const totalSavings = rows.reduce((s, r) => s + Number(r.farmer_savings_egp), 0);
    res.json({
      ledger: rows,
      summary: { total_commission_egp: Math.round(totalCommission * 100) / 100, total_farmer_savings_egp: Math.round(totalSavings * 100) / 100 },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`marketplace-service listening on :${PORT}`);
});
