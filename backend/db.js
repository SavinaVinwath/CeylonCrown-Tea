// Ceylon Crown Tea – MySQL connection, schema and first-run sample data.
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';

/**
 * Connection settings, in order of preference:
 *  1. DB_URL or MYSQL_URL  e.g. mysql://user:password@host:3306/ceyloncrown  (Railway sets MYSQL_URL)
 *  2. DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME
 *  3. Local default: root with no password on localhost (Homebrew MySQL)
 */
function config() {
  const url = process.env.DB_URL || process.env.MYSQL_URL;
  if (url) {
    const u = new URL(url);
    return {
      host: u.hostname, port: Number(u.port || 3306),
      user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
      database: u.pathname.replace(/^\//, '') || 'ceyloncrown',
      ssl: u.searchParams.get('ssl') === 'true' || u.searchParams.get('ssl-mode') === 'REQUIRED' ? { rejectUnauthorized: false } : undefined
    };
  }
  return {
    host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'ceyloncrown',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined
  };
}

export let pool;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('customer','wholesale','admin') NOT NULL,
    business VARCHAR(160) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS categories (
    name VARCHAR(80) PRIMARY KEY,
    sort_order INT NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS products (
    id VARCHAR(20) PRIMARY KEY,
    name VARCHAR(180) NOT NULL,
    category VARCHAR(80) NOT NULL,
    description TEXT NOT NULL,
    notes VARCHAR(400) NOT NULL DEFAULT '',
    image MEDIUMTEXT NOT NULL,
    badge VARCHAR(40) NULL,
    stock INT NOT NULL DEFAULT 0,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (stock >= 0))`,
  `CREATE TABLE IF NOT EXISTS product_sizes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    product_id VARCHAR(20) NOT NULL,
    label VARCHAR(40) NOT NULL,
    price DECIMAL(12,2) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    UNIQUE KEY uq_product_size (product_id, label),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE)`,
  `CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(24) PRIMARY KEY,
    user_id INT NULL,
    customer_email VARCHAR(190) NOT NULL,
    customer_name VARCHAR(120) NOT NULL,
    role ENUM('customer','wholesale','guest') NOT NULL,
    phone VARCHAR(40) NOT NULL,
    address TEXT NOT NULL,
    city VARCHAR(120) NOT NULL,
    payment VARCHAR(80) NOT NULL,
    subtotal DECIMAL(12,2) NOT NULL,
    discount DECIMAL(12,2) NOT NULL DEFAULT 0,
    delivery_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    total DECIMAL(12,2) NOT NULL,
    status VARCHAR(160) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_orders_email (customer_email),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL)`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_id VARCHAR(24) NOT NULL,
    product_id VARCHAR(20) NOT NULL,
    name VARCHAR(180) NOT NULL,
    size VARCHAR(40) NOT NULL,
    qty INT NOT NULL,
    price DECIMAL(12,2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE)`,
  `CREATE TABLE IF NOT EXISTS enquiries (
    id VARCHAR(20) PRIMARY KEY,
    user_id INT NULL,
    email VARCHAR(190) NOT NULL,
    business VARCHAR(160) NOT NULL,
    business_type VARCHAR(60) NOT NULL,
    contact VARCHAR(120) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    product VARCHAR(180) NOT NULL,
    pack_size VARCHAR(40) NOT NULL,
    monthly_qty VARCHAR(20) NOT NULL,
    area VARCHAR(160) NOT NULL,
    notes TEXT NULL,
    status ENUM('New','Quote sent','Approved','Declined') NOT NULL DEFAULT 'New',
    reply TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL)`,
  `CREATE TABLE IF NOT EXISTS batches (
    id VARCHAR(20) PRIMARY KEY,
    received_on DATE NOT NULL,
    supplier VARCHAR(160) NOT NULL,
    grade VARCHAR(30) NOT NULL,
    quantity_kg DECIMAL(10,2) NOT NULL,
    status ENUM('Received','Quality checked','Blended / packed','Rejected') NOT NULL DEFAULT 'Received',
    notes TEXT NULL)`
];

// Sample catalogue – ILLUSTRATIVE prices from the Business Plan (§12). Edit freely in the admin dashboard.
const PRODUCTS = [
  ['CC101', 'Crown Everyday Black Tea', 'Everyday Black Tea', 'Best seller', 'images/pack-250g.png', 140,
    'Our core Ceylon black tea – selected from registered suppliers, quality-checked on arrival and neatly packed for the family teapot. Bright colour, full body and a familiar, comforting taste.',
    'Bright amber cup · full body · smooth finish. Ideal with milk or plain.', [['100 g', 420], ['250 g', 980], ['500 g', 1850], ['1 kg', 3500]]],
  ['CC102', 'Crown Strong Morning Blend', 'Everyday Black Tea', null, 'images/pack-100g.png', 120,
    'A stronger, quick-brewing blend for the first cup of the day and for plain tea lovers. Documented blend recipe so every pack tastes the same.',
    'Strong · brisk · deep colour. Great as kahata (plain tea) or with milk.', [['100 g', 450], ['250 g', 1050], ['500 g', 1990], ['1 kg', 3750]]],
  ['CC103', 'Crown Pekoe Leaf Tea', 'Premium & Specialty', 'Premium', 'images/pack-500g.png', 45,
    'A larger-leaf grade for a slower, more aromatic brew. Introduced in small batches and refined using customer tasting feedback.',
    'Aromatic · mellow · lighter body. Best enjoyed without milk.', [['100 g', 690], ['250 g', 1590]]],
  ['CC104', 'Highland Reserve – Limited Batch', 'Premium & Specialty', 'Limited batch', 'images/hero-tea-cup.jpg', 20,
    'A specialty limited batch selected for its character. Each batch is recorded with its supplier and date for full traceability.',
    'Fragrant · lively · clean finish. Quantities are limited per batch.', [['100 g', 890], ['250 g', 2150]]],
  ['CC105', 'Café & Office Bulk Pack', 'Bulk Supply', 'For businesses', 'images/pack-1kg.png', 60,
    'Larger packs for cafés, offices and restaurants that need consistent taste and dependable restocking. Ask about recurring supply arrangements.',
    'Same everyday blend in economical larger packs.', [['1 kg', 3300], ['2 kg', 6400]]],
  ['CC106', 'Hospitality Supply Pack', 'Bulk Supply', null, 'images/loose-leaf.jpg', 25,
    'A 5 kg supply pack for hotels, guest houses and catering. Recorded batch codes and dependable delivery for busy kitchens.',
    'Designed for high-volume brewing.', [['5 kg', 15500]]],
  ['CC107', 'Crown Gift Collection', 'Gift Packs', 'Seasonal', 'images/gift-collection.jpg', 30,
    'A gift-ready box of Ceylon Crown teas – a thoughtful present for family, friends and visitors from abroad.',
    'Everyday Black Tea and Pekoe Leaf Tea in an attractive gift box.', [['2 × 100 g box', 1650], ['4 × 100 g box', 2950]]],
  ['CC108', 'Corporate Gift Pack', 'Gift Packs', null, 'images/hero-packs.jpg', 12,
    'Ten gift boxes for corporate occasions, staff appreciation and client gifts. Larger quantities available on request.',
    'Ask us about corporate quantities and delivery dates.', [['10 gift boxes', 15900]]]
];
const CATEGORIES = ['Everyday Black Tea', 'Premium & Specialty', 'Bulk Supply', 'Gift Packs'];
const BATCHES = [
  ['B-2026-001', '2026-11-18', 'Registered Supplier A (sample)', 'BOPF', 250, 'Blended / packed', 'Colour, aroma and moisture checks passed.'],
  ['B-2026-002', '2026-11-29', 'Registered Supplier B (sample)', 'Pekoe', 80, 'Quality checked', 'Awaiting packing schedule.']
];

export async function initDb() {
  const cfg = config();
  // Create the database itself if it does not exist yet (local MySQL). Hosted databases already exist.
  try {
    const c = await mysql.createConnection({ ...cfg, database: undefined });
    await c.query(`CREATE DATABASE IF NOT EXISTS \`${cfg.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await c.end();
  } catch (e) { console.warn('Could not check/create database (continuing):', e.message); }

  pool = mysql.createPool({ ...cfg, waitForConnections: true, connectionLimit: 10, charset: 'utf8mb4', decimalNumbers: true, dateStrings: true });
  for (const sql of SCHEMA) await pool.query(sql);

  const [[{ n: categoryCount }]] = await pool.query('SELECT COUNT(*) AS n FROM categories');
  if (!categoryCount) {
    for (const [i, c] of CATEGORIES.entries()) await pool.query('INSERT INTO categories(name, sort_order) VALUES (?, ?)', [c, i]);
  }
  const [[{ n: productCount }]] = await pool.query('SELECT COUNT(*) AS n FROM products');
  if (!productCount) {
    for (const [i, [id, name, category, badge, image, stock, description, notes, sizes]] of PRODUCTS.entries()) {
      await pool.query('INSERT INTO products(id,name,category,badge,image,stock,description,notes,sort_order) VALUES (?,?,?,?,?,?,?,?,?)',
        [id, name, category, badge, image, stock, description, notes, i]);
      for (const [j, [label, price]] of sizes.entries()) await pool.query('INSERT INTO product_sizes(product_id,label,price,sort_order) VALUES (?,?,?,?)', [id, label, price, j]);
    }
    console.log('Seeded 8 sample products.');
  }
  const [[{ n: batchCount }]] = await pool.query('SELECT COUNT(*) AS n FROM batches');
  if (!batchCount) for (const b of BATCHES) await pool.query('INSERT INTO batches(id,received_on,supplier,grade,quantity_kg,status,notes) VALUES (?,?,?,?,?,?,?)', b);

  // Administrator account (change ADMIN_EMAIL / ADMIN_PASSWORD in your environment).
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@ceyloncrowntea.lk').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'CrownAdmin123!';
  const [[admin]] = await pool.query('SELECT id FROM users WHERE email = ?', [adminEmail]);
  if (!admin) {
    await pool.query('INSERT INTO users(name,email,password_hash,role) VALUES (?,?,?,?)', ['Administrator', adminEmail, await bcrypt.hash(adminPassword, 10), 'admin']);
    console.log(`Created administrator ${adminEmail}`);
  }
  console.log(`Connected to MySQL ${cfg.host}:${cfg.port}/${cfg.database}`);
}
