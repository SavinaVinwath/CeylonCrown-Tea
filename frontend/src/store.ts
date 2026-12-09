// Data layer for Ceylon Crown Tea.
// • API mode  – used whenever the backend (Node.js + MySQL) answers at /api/health. Everything is saved in MySQL.
// • Demo mode – fallback when no backend is reachable (e.g. a static preview). Data is kept in this browser only.
import {
  Role, User, StoredAccount, Product, Order, OrderLine, Enquiry, Batch, CartItem,
  DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD, DELIVERY_FEE, FREE_DELIVERY_FROM,
  img, seedProducts, defaultCategories, seedBatches, read, write, remove, passwordHash, wholesaleDiscount
} from './data';

export type Mode = 'api' | 'demo';
export type Account = { name: string; email: string; role: Role; business?: string };
export type NewProduct = { name: string; category: string; description: string; image: string; stock: number; sizes: { label: string; price: number }[] };
export type OrderInput = { items: CartItem[]; customerName: string; customerEmail: string; phone: string; address: string; city: string; payment: string; bank: string };
export type EnquiryInput = Pick<Enquiry, 'business' | 'businessType' | 'phone' | 'product' | 'packSize' | 'monthlyQty' | 'area' | 'notes'>;
export type BatchInput = { supplier: string; grade: string; quantityKg: number; notes: string };

export interface Store {
  mode: Mode;
  restore(): Promise<User | null>;
  login(email: string, password: string, role: Role): Promise<User>;
  register(input: { name: string; email: string; password: string; role: Role; business?: string }): Promise<User>;
  logout(): void;
  changePassword(user: User, current: string, next: string): Promise<void>;
  products(): Promise<Product[]>;
  categories(): Promise<string[]>;
  addProduct(p: NewProduct): Promise<void>;
  setStock(id: string, stock: number): Promise<void>;
  deleteProduct(id: string): Promise<void>;
  addCategory(name: string): Promise<void>;
  deleteCategory(name: string): Promise<void>;
  placeOrder(input: OrderInput, user: User | null): Promise<Order>;
  myOrders(user: User): Promise<Order[]>;
  trackOrder(id: string, email: string): Promise<Order>;
  deleteOrder(id: string, user: User): Promise<void>;
  allOrders(): Promise<Order[]>;
  setOrderStatus(id: string, status: string): Promise<void>;
  createEnquiry(input: EnquiryInput, user: User): Promise<void>;
  myEnquiries(user: User): Promise<Enquiry[]>;
  allEnquiries(): Promise<Enquiry[]>;
  updateEnquiry(id: string, status: Enquiry['status'], reply: string): Promise<void>;
  batches(): Promise<Batch[]>;
  addBatch(b: BatchInput): Promise<void>;
  setBatchStatus(id: string, status: Batch['status']): Promise<void>;
  accounts(): Promise<Account[]>;
  createStaff(name: string, email: string, password: string): Promise<void>;
}

/** Resolve a stored image path ("images/x.png", "./images/x.png", data: URL, http URL) to something <img> can load. */
export const asset = (s: string) => (/^(data:|https?:|\.?\/)/.test(s) ? s : img(s.replace(/^images\//, '')));
const fail = (message: string): never => { throw new Error(message); };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Shared pricing rules – the backend applies the same rules to the real order. */
export function priceLines(lines: OrderLine[], role: Role | 'guest') {
  const subtotal = lines.reduce((n, l) => n + l.price * l.qty, 0);
  const packs = lines.reduce((n, l) => n + l.qty, 0);
  const rate = role === 'wholesale' ? wholesaleDiscount(packs) : 0;
  const discount = Math.round(subtotal * rate);
  const deliveryFee = subtotal === 0 || subtotal - discount >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE;
  return { subtotal, packs, rate, discount, deliveryFee, total: subtotal - discount + deliveryFee };
}
const statusFor = (payment: string, bank: string) => payment.startsWith('Bank') ? `Awaiting bank transfer verification (${bank})` : payment.startsWith('Cash') ? 'Cash on delivery · pending dispatch' : 'Simulated online payment · no money charged';

/* ======================= API (Node.js + MySQL) ======================= */
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = read<string>('cct_token', '');
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch { throw new Error('Cannot reach the server. Check your connection and try again.'); }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status}).`);
  return data as T;
}

const apiStore: Store = {
  mode: 'api',
  async restore() {
    if (!read<string>('cct_token', '')) return null;
    try { const u = await call<User>('GET', '/auth/me'); write('cct_user', u); return u; }
    catch { remove('cct_token'); remove('cct_user'); return null; }
  },
  async login(email, password, role) {
    const r = await call<{ token: string; user: User }>('POST', '/auth/login', { email, password, role });
    write('cct_token', r.token); write('cct_user', r.user); return r.user;
  },
  async register(input) {
    const r = await call<{ token: string; user: User }>('POST', '/auth/register', input);
    write('cct_token', r.token); write('cct_user', r.user); return r.user;
  },
  logout() { remove('cct_token'); remove('cct_user'); },
  async changePassword(_u, currentPassword, newPassword) { await call('POST', '/auth/change-password', { currentPassword, newPassword }); },
  async products() { return (await call<Product[]>('GET', '/products')).map(p => ({ ...p, image: asset(p.image) })); },
  categories: () => call<string[]>('GET', '/categories'),
  async addProduct(p) { await call('POST', '/admin/products', p); },
  async setStock(id, stock) { await call('PATCH', `/admin/products/${encodeURIComponent(id)}`, { stock }); },
  async deleteProduct(id) { await call('DELETE', `/admin/products/${encodeURIComponent(id)}`); },
  async addCategory(name) { await call('POST', '/admin/categories', { name }); },
  async deleteCategory(name) { await call('DELETE', `/admin/categories/${encodeURIComponent(name)}`); },
  placeOrder: input => call<Order>('POST', '/orders', input),
  myOrders: () => call<Order[]>('GET', '/orders/mine'),
  trackOrder: (id, email) => call<Order>('GET', `/orders/track?id=${encodeURIComponent(id.trim())}&email=${encodeURIComponent(email.trim())}`),
  async deleteOrder(id) { await call('DELETE', `/orders/${encodeURIComponent(id)}`); },
  allOrders: () => call<Order[]>('GET', '/admin/orders'),
  async setOrderStatus(id, status) { await call('PATCH', `/admin/orders/${encodeURIComponent(id)}`, { status }); },
  async createEnquiry(input) { await call('POST', '/enquiries', input); },
  myEnquiries: () => call<Enquiry[]>('GET', '/enquiries/mine'),
  allEnquiries: () => call<Enquiry[]>('GET', '/admin/enquiries'),
  async updateEnquiry(id, status, reply) { await call('PATCH', `/admin/enquiries/${encodeURIComponent(id)}`, { status, reply }); },
  batches: () => call<Batch[]>('GET', '/admin/batches'),
  async addBatch(b) { await call('POST', '/admin/batches', b); },
  async setBatchStatus(id, status) { await call('PATCH', `/admin/batches/${encodeURIComponent(id)}`, { status }); },
  accounts: () => call<Account[]>('GET', '/admin/accounts'),
  async createStaff(name, email, password) { await call('POST', '/admin/staff', { name, email, password }); }
};

/* ======================= Demo mode (browser storage) ======================= */
const L = {
  accounts: () => read<StoredAccount[]>('cct_accounts', []),
  products: () => read<Product[]>('cct_products', seedProducts),
  categories: () => read<string[]>('cct_categories', defaultCategories).filter(c => c !== 'All'),
  orders: () => read<Order[]>('cct_orders', []),
  enquiries: () => read<Enquiry[]>('cct_enquiries', []),
  batches: () => read<Batch[]>('cct_batches', seedBatches)
};

const demoStore: Store = {
  mode: 'demo',
  async restore() {
    const saved = read<User | null>('cct_user', null);
    if (saved && (saved.role === 'admin' || L.accounts().some(a => a.email === saved.email && a.role === saved.role))) return saved;
    remove('cct_user'); return null;
  },
  async login(email, password, role) {
    const clean = email.trim().toLowerCase();
    if (role === 'admin' && clean === DEMO_ADMIN_EMAIL && password === DEMO_ADMIN_PASSWORD && !L.accounts().some(a => a.email === clean)) {
      const u: User = { name: 'Administrator', email: clean, role: 'admin' }; write('cct_user', u); return u;
    }
    const forEmail = L.accounts().find(a => a.email === clean);
    if (!forEmail) fail(role === 'admin' ? 'No staff account exists for this email. Ask your administrator.' : 'No account found for this email. Create an account first.');
    if (forEmail!.role !== role) fail(`This email belongs to the ${forEmail!.role === 'admin' ? 'staff' : forEmail!.role} role. Choose the correct tab.`);
    if (forEmail!.passwordHash !== await passwordHash(password)) fail('Incorrect email/password combination. Please try again.');
    const u: User = { name: forEmail!.name, email: forEmail!.email, role: forEmail!.role }; write('cct_user', u); return u;
  },
  async register({ name, email, password, role, business }) {
    const clean = email.trim().toLowerCase();
    if (!name.trim()) fail('Enter your name.');
    if (!EMAIL.test(clean)) fail('Enter a valid email address.');
    if (password.length < 8) fail('Password must contain at least 8 characters.');
    if (role === 'wholesale' && !business?.trim()) fail('Enter your shop, café or business name.');
    const ex = L.accounts().find(a => a.email === clean) || (clean === DEMO_ADMIN_EMAIL ? { role: 'admin' } : null);
    if (ex) fail(ex.role === role ? 'An account with this email already exists. Please sign in instead.' : `This email is already registered as a ${ex.role} account. One email can only belong to one role.`);
    write('cct_accounts', [...L.accounts(), { name: name.trim(), email: clean, role, business: business?.trim() || undefined, passwordHash: await passwordHash(password) }]);
    const u: User = { name: name.trim(), email: clean, role }; write('cct_user', u); return u;
  },
  logout() { remove('cct_user'); },
  async changePassword(user, current, next) {
    const accounts = L.accounts(); const i = accounts.findIndex(a => a.email === user.email);
    if (i < 0) fail(user.role === 'admin' ? 'The built-in demo administrator password cannot be changed in demo mode.' : 'Account not found. Please sign in again.');
    if (accounts[i].passwordHash !== await passwordHash(current)) fail('Current password is incorrect.');
    if (next.length < 8) fail('New password must contain at least 8 characters.');
    accounts[i] = { ...accounts[i], passwordHash: await passwordHash(next) }; write('cct_accounts', accounts);
  },
  async products() { return L.products(); },
  async categories() { return L.categories(); },
  async addProduct(p) {
    if (L.products().some(x => x.name.toLowerCase() === p.name.toLowerCase())) fail('A product with this name already exists.');
    write('cct_products', [...L.products(), { ...p, id: `CC${Date.now().toString().slice(-6)}`, notes: '', badge: 'New' }]);
  },
  async setStock(id, stock) { write('cct_products', L.products().map(p => p.id === id ? { ...p, stock: Math.max(0, stock) } : p)); },
  async deleteProduct(id) { write('cct_products', L.products().filter(p => p.id !== id)); },
  async addCategory(name) {
    if (!name || name === 'All') fail('Enter a valid category name.');
    if (L.categories().some(c => c.toLowerCase() === name.toLowerCase())) fail('That category already exists.');
    write('cct_categories', ['All', ...L.categories(), name]);
  },
  async deleteCategory(name) {
    write('cct_categories', ['All', ...L.categories().filter(c => c !== name)]);
    write('cct_products', L.products().filter(p => p.category !== name));
  },
  async placeOrder(input, user) {
    const products = L.products();
    const lines: OrderLine[] = input.items.flatMap(c => {
      const p = products.find(x => x.id === c.productId); const s = p?.sizes.find(z => z.label === c.size);
      return p && s ? [{ productId: p.id, name: p.name, size: s.label, qty: c.qty, price: s.price }] : [];
    });
    if (!lines.length) fail('Your cart is empty.');
    const need: Record<string, number> = {};
    lines.forEach(l => { need[l.productId] = (need[l.productId] || 0) + l.qty; });
    for (const p of products) if (need[p.id] > p.stock) fail(`Only ${p.stock} packs of ${p.name} are in stock.`);
    const role = user?.role === 'wholesale' ? 'wholesale' : user ? 'customer' : 'guest';
    const t = priceLines(lines, role);
    const order: Order = {
      id: `CCT-${Date.now().toString().slice(-8)}`, date: localDate(), customerEmail: (user?.email || input.customerEmail).trim().toLowerCase(),
      customerName: input.customerName, role, address: input.address, city: input.city, phone: input.phone, payment: input.payment, items: lines,
      subtotal: t.subtotal, discount: t.discount, deliveryFee: t.deliveryFee, total: t.total, status: statusFor(input.payment, input.bank)
    };
    write('cct_orders', [...L.orders(), order]);
    write('cct_products', products.map(p => need[p.id] ? { ...p, stock: p.stock - need[p.id] } : p));
    return order;
  },
  async myOrders(user) { return L.orders().filter(o => o.customerEmail === user.email); },
  async trackOrder(id, email) {
    return L.orders().find(o => o.id.toLowerCase() === id.trim().toLowerCase() && o.customerEmail === email.trim().toLowerCase())
      || fail('No order matches that number and email. Please check and try again.');
  },
  async deleteOrder(id, user) { write('cct_orders', L.orders().filter(o => !(o.id === id && (user.role === 'admin' || o.customerEmail === user.email)))); },
  async allOrders() { return L.orders(); },
  async setOrderStatus(id, status) { write('cct_orders', L.orders().map(o => o.id === id ? { ...o, status } : o)); },
  async createEnquiry(input, user) {
    write('cct_enquiries', [...L.enquiries(), { ...input, id: `WQ-${Date.now().toString().slice(-6)}`, date: localDate(), email: user.email, contact: user.name, status: 'New' }]);
  },
  async myEnquiries(user) { return L.enquiries().filter(e => e.email === user.email); },
  async allEnquiries() { return L.enquiries(); },
  async updateEnquiry(id, status, reply) { write('cct_enquiries', L.enquiries().map(e => e.id === id ? { ...e, status, reply: reply || e.reply } : e)); },
  async batches() { return L.batches(); },
  async addBatch(b) {
    const year = new Date().getFullYear(); const n = L.batches().filter(x => x.id.startsWith(`B-${year}-`)).length + 1;
    write('cct_batches', [...L.batches(), { ...b, id: `B-${year}-${String(n).padStart(3, '0')}`, date: localDate(), status: 'Received' }]);
  },
  async setBatchStatus(id, status) { write('cct_batches', L.batches().map(b => b.id === id ? { ...b, status } : b)); },
  async accounts() {
    const list: Account[] = L.accounts().map(({ name, email, role, business }) => ({ name, email, role, business }));
    return list.some(a => a.email === DEMO_ADMIN_EMAIL) ? list : [{ name: 'Administrator', email: DEMO_ADMIN_EMAIL, role: 'admin' }, ...list];
  },
  async createStaff(name, email, password) {
    const clean = email.trim().toLowerCase();
    if (!name.trim() || !EMAIL.test(clean)) fail('Enter a name and a valid email address.');
    if (password.length < 8) fail('Use at least 8 characters for the temporary password.');
    if (clean === DEMO_ADMIN_EMAIL || L.accounts().some(a => a.email === clean)) fail('That email already belongs to an account.');
    write('cct_accounts', [...L.accounts(), { name: name.trim(), email: clean, role: 'admin', passwordHash: await passwordHash(password) }]);
  }
};

/** The active store. Starts in demo mode and switches to the API as soon as the backend answers. */
export let store: Store = demoStore;

export async function initStore(): Promise<Store> {
  try {
    const ctl = new AbortController();
    const timer = window.setTimeout(() => ctl.abort(), 3500);
    const res = await fetch(`${API_BASE}/api/health`, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    window.clearTimeout(timer);
    const data = await res.json();
    if (res.ok && data?.status === 'ok') store = apiStore;
  } catch { /* no backend reachable → stay in demo mode */ }
  return store;
}
