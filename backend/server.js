// Ceylon Crown Tea – REST API (Express + MySQL). Also serves the built website from ../frontend/dist.
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initDb, pool } from './db.js';

const PORT = Number(process.env.PORT || 8080);
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me-in-production-please-32+';
if (!process.env.JWT_SECRET) console.warn('JWT_SECRET is not set – using a development secret. Set it before deploying.');

// Business rules (illustrative – Business Plan §8.2)
const DELIVERY_FEE = 450;
const FREE_DELIVERY_FROM = 7500;
const WHOLESALE_TIERS = [[10, 0.05], [50, 0.10], [100, 0.15]];
const ORDER_STATUSES = ['Awaiting payment', 'Payment verified', 'Packing', 'Dispatched', 'Delivered', 'Cancelled'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const app = express();
app.use(express.json({ limit: '4mb' }));
const origins = (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
app.use('/api', cors({ origin: origins.length ? origins : true }));

/* ---------------- helpers ---------------- */
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const text = (v, max = 500) => String(v ?? '').trim().slice(0, max);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const sign = u => jwt.sign({ id: u.id, email: u.email, role: u.role, name: u.name }, JWT_SECRET, { expiresIn: '7d' });
const publicUser = u => ({ name: u.name, email: u.email, role: u.role, business: u.business || undefined });

function readUser(req) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  try { return jwt.verify(h.slice(7), JWT_SECRET); } catch { return null; }
}
const optionalAuth = (req, _res, next) => { req.user = readUser(req); next(); };
const auth = (...roles) => (req, _res, next) => {
  const u = readUser(req);
  if (!u) return next(new HttpError(401, 'Please sign in again.'));
  if (roles.length && !roles.includes(u.role)) return next(new HttpError(403, 'You do not have access to this.'));
  req.user = u; next();
};

async function loadProducts(id) {
  const [rows] = await pool.query(`SELECT * FROM products ${id ? 'WHERE id = ?' : ''} ORDER BY sort_order, created_at`, id ? [id] : []);
  const [sizes] = await pool.query('SELECT product_id, label, price FROM product_sizes ORDER BY sort_order, id');
  return rows.map(p => ({
    id: p.id, name: p.name, category: p.category, description: p.description, notes: p.notes, image: p.image,
    badge: p.badge || undefined, stock: p.stock,
    sizes: sizes.filter(s => s.product_id === p.id).map(s => ({ label: s.label, price: Number(s.price) }))
  }));
}

async function loadOrders(where = '', params = []) {
  const [orders] = await pool.query(`SELECT * FROM orders ${where} ORDER BY created_at`, params);
  if (!orders.length) return [];
  const [items] = await pool.query('SELECT * FROM order_items WHERE order_id IN (?) ORDER BY id', [orders.map(o => o.id)]);
  return orders.map(o => ({
    id: o.id, date: String(o.created_at).slice(0, 10), customerEmail: o.customer_email, customerName: o.customer_name, role: o.role,
    address: o.address, city: o.city, phone: o.phone, payment: o.payment,
    subtotal: Number(o.subtotal), discount: Number(o.discount), deliveryFee: Number(o.delivery_fee), total: Number(o.total), status: o.status,
    items: items.filter(i => i.order_id === o.id).map(i => ({ productId: i.product_id, name: i.name, size: i.size, qty: i.qty, price: Number(i.price) }))
  }));
}

const mapEnquiry = e => ({
  id: e.id, date: String(e.created_at).slice(0, 10), email: e.email, business: e.business, businessType: e.business_type, contact: e.contact,
  phone: e.phone, product: e.product, packSize: e.pack_size, monthlyQty: e.monthly_qty, area: e.area, notes: e.notes || '', status: e.status, reply: e.reply || undefined
});
const mapBatch = b => ({ id: b.id, date: String(b.received_on).slice(0, 10), supplier: b.supplier, grade: b.grade, quantityKg: Number(b.quantity_kg), status: b.status, notes: b.notes || '' });

/* ---------------- health ---------------- */
app.get('/api/health', wrap(async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ service: 'Ceylon Crown Tea API', status: 'ok', database: 'mysql' });
}));

/* ---------------- auth ---------------- */
app.post('/api/auth/register', wrap(async (req, res) => {
  const name = text(req.body.name, 120), email = text(req.body.email, 190).toLowerCase(), password = String(req.body.password || '');
  const role = req.body.role === 'wholesale' ? 'wholesale' : 'customer';
  const business = text(req.body.business, 160);
  if (!name) throw new HttpError(400, 'Enter your name.');
  if (!EMAIL.test(email)) throw new HttpError(400, 'Enter a valid email address.');
  if (password.length < 8) throw new HttpError(400, 'Password must contain at least 8 characters.');
  if (role === 'wholesale' && !business) throw new HttpError(400, 'Enter your shop, café or business name.');
  const [[existing]] = await pool.query('SELECT role FROM users WHERE email = ?', [email]);
  if (existing) throw new HttpError(409, existing.role === role ? 'An account with this email already exists. Please sign in instead.' : `This email is already registered as a ${existing.role} account. One email can only belong to one role.`);
  const [r] = await pool.query('INSERT INTO users(name,email,password_hash,role,business) VALUES (?,?,?,?,?)', [name, email, await bcrypt.hash(password, 10), role, business || null]);
  const user = { id: r.insertId, name, email, role, business };
  res.status(201).json({ token: sign(user), user: publicUser(user) });
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const email = text(req.body.email, 190).toLowerCase(), password = String(req.body.password || ''), role = req.body.role;
  const [[u]] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
  if (!u) throw new HttpError(401, role === 'admin' ? 'No staff account exists for this email. Ask your administrator.' : 'No account found for this email. Create an account first.');
  if (role && u.role !== role) throw new HttpError(401, `This email belongs to the ${u.role === 'admin' ? 'staff' : u.role} role. Choose the correct tab.`);
  if (!(await bcrypt.compare(password, u.password_hash))) throw new HttpError(401, 'Incorrect email/password combination. Please try again.');
  res.json({ token: sign(u), user: publicUser(u) });
}));

app.get('/api/auth/me', auth(), wrap(async (req, res) => {
  const [[u]] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!u) throw new HttpError(401, 'Account no longer exists.');
  res.json(publicUser(u));
}));

app.post('/api/auth/change-password', auth(), wrap(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const [[u]] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!u || !(await bcrypt.compare(String(currentPassword || ''), u.password_hash))) throw new HttpError(400, 'Current password is incorrect.');
  if (String(newPassword || '').length < 8) throw new HttpError(400, 'New password must contain at least 8 characters.');
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(String(newPassword), 10), u.id]);
  res.json({ ok: true });
}));

/* ---------------- catalogue ---------------- */
app.get('/api/products', wrap(async (_req, res) => res.json(await loadProducts())));
app.get('/api/products/:id', wrap(async (req, res) => {
  const [p] = await loadProducts(req.params.id);
  if (!p) throw new HttpError(404, 'Product not found');
  res.json(p);
}));
app.get('/api/categories', wrap(async (_req, res) => {
  const [rows] = await pool.query('SELECT name FROM categories ORDER BY sort_order, name');
  res.json(rows.map(r => r.name));
}));

app.post('/api/admin/products', auth('admin'), wrap(async (req, res) => {
  const b = req.body, name = text(b.name, 180);
  const sizes = Array.isArray(b.sizes) ? b.sizes.filter(s => text(s.label, 40) && Number(s.price) > 0) : [];
  if (!name || !sizes.length) throw new HttpError(400, 'Enter a name and at least one pack size with a price.');
  const [[dup]] = await pool.query('SELECT id FROM products WHERE LOWER(name) = LOWER(?)', [name]);
  if (dup) throw new HttpError(409, 'A product with this name already exists.');
  const id = `CC${Date.now().toString().slice(-6)}`;
  const [[{ m }]] = await pool.query('SELECT COALESCE(MAX(sort_order),0)+1 AS m FROM products');
  await pool.query('INSERT INTO products(id,name,category,description,notes,image,badge,stock,sort_order) VALUES (?,?,?,?,?,?,?,?,?)',
    [id, name, text(b.category, 80), text(b.description, 4000), text(b.notes, 400), String(b.image || 'images/pack-250g.png'), 'New', Math.max(0, Number(b.stock) || 0), m]);
  for (const [j, s] of sizes.entries()) await pool.query('INSERT INTO product_sizes(product_id,label,price,sort_order) VALUES (?,?,?,?)', [id, text(s.label, 40), Number(s.price), j]);
  res.status(201).json((await loadProducts(id))[0]);
}));
app.patch('/api/admin/products/:id', auth('admin'), wrap(async (req, res) => {
  if (req.body.stock !== undefined) await pool.query('UPDATE products SET stock = ? WHERE id = ?', [Math.max(0, Math.floor(Number(req.body.stock) || 0)), req.params.id]);
  res.json((await loadProducts(req.params.id))[0] || null);
}));
app.delete('/api/admin/products/:id', auth('admin'), wrap(async (req, res) => {
  await pool.query('DELETE FROM products WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
}));
app.post('/api/admin/categories', auth('admin'), wrap(async (req, res) => {
  const name = text(req.body.name, 80);
  if (!name || name === 'All') throw new HttpError(400, 'Enter a valid category name.');
  const [[dup]] = await pool.query('SELECT name FROM categories WHERE LOWER(name) = LOWER(?)', [name]);
  if (dup) throw new HttpError(409, 'That category already exists.');
  const [[{ m }]] = await pool.query('SELECT COALESCE(MAX(sort_order),0)+1 AS m FROM categories');
  await pool.query('INSERT INTO categories(name, sort_order) VALUES (?, ?)', [name, m]);
  res.status(201).json({ ok: true });
}));
app.delete('/api/admin/categories/:name', auth('admin'), wrap(async (req, res) => {
  await pool.query('DELETE FROM products WHERE category = ?', [req.params.name]);
  await pool.query('DELETE FROM categories WHERE name = ?', [req.params.name]);
  res.json({ ok: true });
}));

/* ---------------- orders ---------------- */
// Guests and signed-in buyers can order. Prices, discounts and delivery are always calculated here, never trusted from the browser.
app.post('/api/orders', optionalAuth, wrap(async (req, res) => {
  if (req.user?.role === 'admin') throw new HttpError(403, 'Staff accounts cannot place orders.');
  const b = req.body;
  const customerName = text(b.customerName, 120), customerEmail = text(b.customerEmail, 190).toLowerCase();
  const phone = text(b.phone, 40), address = text(b.address, 500), city = text(b.city, 120);
  if (!customerName || !phone || !address || !city) throw new HttpError(400, 'Please complete all delivery details.');
  const email = req.user ? req.user.email : customerEmail;
  if (!EMAIL.test(email)) throw new HttpError(400, 'Enter a valid email address.');
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length) throw new HttpError(400, 'Your cart is empty.');
  const payment = ['Bank transfer (simulated)', 'Cash on delivery (demo)', 'Online payment (simulated)'].includes(b.payment) ? b.payment : 'Cash on delivery (demo)';
  const role = req.user ? req.user.role : 'guest';

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const lines = [];
    for (const it of items) {
      const qty = Math.floor(Number(it.qty));
      if (!(qty > 0)) throw new HttpError(400, 'Invalid quantity.');
      const [[p]] = await conn.query('SELECT id, name, stock FROM products WHERE id = ? FOR UPDATE', [it.productId]);
      const [[s]] = p ? await conn.query('SELECT label, price FROM product_sizes WHERE product_id = ? AND label = ?', [p.id, it.size]) : [[]];
      if (!p || !s) throw new HttpError(400, 'A product in your cart is no longer available.');
      lines.push({ productId: p.id, name: p.name, size: s.label, qty, price: Number(s.price), stock: p.stock });
    }
    // stock check per product (several sizes of one product share its stock)
    const need = {};
    for (const l of lines) need[l.productId] = (need[l.productId] || 0) + l.qty;
    for (const l of lines) if (need[l.productId] > l.stock) throw new HttpError(409, `Only ${l.stock} packs of ${l.name} are in stock.`);

    const subtotal = lines.reduce((n, l) => n + l.price * l.qty, 0);
    const packs = lines.reduce((n, l) => n + l.qty, 0);
    let rate = 0; if (role === 'wholesale') for (const [min, d] of WHOLESALE_TIERS) if (packs >= min) rate = d;
    const discount = Math.round(subtotal * rate);
    const deliveryFee = subtotal - discount >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE;
    const total = subtotal - discount + deliveryFee;
    const status = payment.startsWith('Bank') ? `Awaiting bank transfer verification (${text(b.bank, 60) || 'bank'})` : payment.startsWith('Cash') ? 'Cash on delivery · pending dispatch' : 'Simulated online payment · no money charged';
    const id = `CCT-${Date.now().toString().slice(-8)}`;

    await conn.query('INSERT INTO orders(id,user_id,customer_email,customer_name,role,phone,address,city,payment,subtotal,discount,delivery_fee,total,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      [id, req.user?.id || null, email, customerName, role, phone, address, city, payment, subtotal, discount, deliveryFee, total, status]);
    for (const l of lines) {
      await conn.query('INSERT INTO order_items(order_id,product_id,name,size,qty,price) VALUES (?,?,?,?,?,?)', [id, l.productId, l.name, l.size, l.qty, l.price]);
    }
    for (const [pid, n] of Object.entries(need)) await conn.query('UPDATE products SET stock = stock - ? WHERE id = ?', [n, pid]);
    await conn.commit();
    res.status(201).json((await loadOrders('WHERE id = ?', [id]))[0]);
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}));

app.get('/api/orders/mine', auth('customer', 'wholesale'), wrap(async (req, res) => {
  res.json(await loadOrders('WHERE customer_email = ?', [req.user.email]));
}));
app.get('/api/orders/track', wrap(async (req, res) => {
  const [o] = await loadOrders('WHERE id = ? AND customer_email = ?', [text(req.query.id, 24).toUpperCase(), text(req.query.email, 190).toLowerCase()]);
  if (!o) throw new HttpError(404, 'No order matches that number and email. Please check and try again.');
  res.json(o);
}));
app.delete('/api/orders/:id', auth(), wrap(async (req, res) => {
  if (req.user.role === 'admin') await pool.query('DELETE FROM orders WHERE id = ?', [req.params.id]);
  else await pool.query('DELETE FROM orders WHERE id = ? AND customer_email = ?', [req.params.id, req.user.email]);
  res.json({ ok: true });
}));
app.get('/api/admin/orders', auth('admin'), wrap(async (_req, res) => res.json(await loadOrders())));
app.patch('/api/admin/orders/:id', auth('admin'), wrap(async (req, res) => {
  if (!ORDER_STATUSES.includes(req.body.status)) throw new HttpError(400, 'Unknown status.');
  await pool.query('UPDATE orders SET status = ? WHERE id = ?', [req.body.status, req.params.id]);
  res.json((await loadOrders('WHERE id = ?', [req.params.id]))[0] || null);
}));

/* ---------------- wholesale enquiries ---------------- */
app.post('/api/enquiries', auth('wholesale'), wrap(async (req, res) => {
  const b = req.body;
  const row = [`WQ-${Date.now().toString().slice(-6)}`, req.user.id, req.user.email, text(b.business, 160), text(b.businessType, 60), req.user.name,
    text(b.phone, 40), text(b.product, 180), text(b.packSize, 40), text(b.monthlyQty, 20), text(b.area, 160), text(b.notes, 2000)];
  if (!row[3] || !row[6] || !row[7] || !row[9] || !row[10]) throw new HttpError(400, 'Please complete all required fields.');
  await pool.query('INSERT INTO enquiries(id,user_id,email,business,business_type,contact,phone,product,pack_size,monthly_qty,area,notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', row);
  const [[e]] = await pool.query('SELECT * FROM enquiries WHERE id = ?', [row[0]]);
  res.status(201).json(mapEnquiry(e));
}));
app.get('/api/enquiries/mine', auth('wholesale'), wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM enquiries WHERE email = ? ORDER BY created_at', [req.user.email]);
  res.json(rows.map(mapEnquiry));
}));
app.get('/api/admin/enquiries', auth('admin'), wrap(async (_req, res) => {
  const [rows] = await pool.query('SELECT * FROM enquiries ORDER BY created_at');
  res.json(rows.map(mapEnquiry));
}));
app.patch('/api/admin/enquiries/:id', auth('admin'), wrap(async (req, res) => {
  const status = ['New', 'Quote sent', 'Approved', 'Declined'].includes(req.body.status) ? req.body.status : null;
  if (!status) throw new HttpError(400, 'Unknown status.');
  const reply = text(req.body.reply, 2000);
  await pool.query('UPDATE enquiries SET status = ?, reply = COALESCE(NULLIF(?, \'\'), reply) WHERE id = ?', [status, reply, req.params.id]);
  const [[e]] = await pool.query('SELECT * FROM enquiries WHERE id = ?', [req.params.id]);
  res.json(e ? mapEnquiry(e) : null);
}));

/* ---------------- batches (traceability) ---------------- */
app.get('/api/admin/batches', auth('admin'), wrap(async (_req, res) => {
  const [rows] = await pool.query('SELECT * FROM batches ORDER BY received_on, id');
  res.json(rows.map(mapBatch));
}));
app.post('/api/admin/batches', auth('admin'), wrap(async (req, res) => {
  const supplier = text(req.body.supplier, 160), grade = text(req.body.grade, 30), qty = Number(req.body.quantityKg);
  if (!supplier || !(qty > 0)) throw new HttpError(400, 'Enter a supplier and a quantity.');
  const year = new Date().getFullYear();
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM batches WHERE id LIKE ?', [`B-${year}-%`]);
  const id = `B-${year}-${String(n + 1).padStart(3, '0')}`;
  await pool.query('INSERT INTO batches(id,received_on,supplier,grade,quantity_kg,status,notes) VALUES (?,?,?,?,?,?,?)', [id, today(), supplier, grade, qty, 'Received', text(req.body.notes, 2000)]);
  const [[b]] = await pool.query('SELECT * FROM batches WHERE id = ?', [id]);
  res.status(201).json(mapBatch(b));
}));
app.patch('/api/admin/batches/:id', auth('admin'), wrap(async (req, res) => {
  if (!['Received', 'Quality checked', 'Blended / packed', 'Rejected'].includes(req.body.status)) throw new HttpError(400, 'Unknown status.');
  await pool.query('UPDATE batches SET status = ? WHERE id = ?', [req.body.status, req.params.id]);
  res.json({ ok: true });
}));

/* ---------------- staff & accounts ---------------- */
app.get('/api/admin/accounts', auth('admin'), wrap(async (_req, res) => {
  const [rows] = await pool.query('SELECT name, email, role, business FROM users ORDER BY created_at');
  res.json(rows.map(publicUser));
}));
app.post('/api/admin/staff', auth('admin'), wrap(async (req, res) => {
  const name = text(req.body.name, 120), email = text(req.body.email, 190).toLowerCase(), password = String(req.body.password || '');
  if (!name || !EMAIL.test(email)) throw new HttpError(400, 'Enter a name and a valid email address.');
  if (password.length < 8) throw new HttpError(400, 'Use at least 8 characters for the temporary password.');
  const [[dup]] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
  if (dup) throw new HttpError(409, 'That email already belongs to an account.');
  await pool.query('INSERT INTO users(name,email,password_hash,role) VALUES (?,?,?,?)', [name, email, await bcrypt.hash(password, 10), 'admin']);
  res.status(201).json({ ok: true });
}));

/* ---------------- errors + website ---------------- */
app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Not found')));
app.use((err, _req, res, _next) => {
  const status = err.status || (err.type === 'entity.too.large' ? 413 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server. Please try again.' : err.message });
});

// Serve the built React website (frontend/dist) so one deployment hosts both the site and the API.
const dist = process.env.FRONTEND_DIST || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../frontend/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: 'index.html', maxAge: '1h' }));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
} else {
  app.get('/', (_req, res) => res.json({ service: 'Ceylon Crown Tea API', status: 'ok', note: 'Build the website with: cd frontend && npm run build' }));
}

initDb()
  .then(() => app.listen(PORT, () => console.log(`Ceylon Crown Tea running on http://localhost:${PORT}`)))
  .catch(e => { console.error('Could not start – database error:', e.message); process.exit(1); });
