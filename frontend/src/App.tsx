import { useCallback, useEffect, useMemo, useState, FormEvent, ReactNode } from 'react';
import { Routes, Route, Navigate, Link, NavLink, useNavigate, useParams, useLocation } from 'react-router-dom';
import {
  Leaf, Coffee, FileText, Users, ShoppingBag, UserRound, LogOut, Search, ArrowRight, PackageCheck, ShieldCheck, Menu, X,
  CheckCircle2, Eye, EyeOff, Camera, Mail, Phone, MapPin, Instagram, MessageCircle, Plus, Minus, Trash2, Truck, ClipboardCheck,
  Boxes, Scale, Store, BarChart3, RotateCcw, Building2, Crown
} from 'lucide-react';
import {
  Role, User, Product, CartItem, Order, OrderLine, Enquiry, Batch,
  CONTACT, FREE_DELIVERY_FROM, WHOLESALE_TIERS, img, money, read, write, remove, homeFor
} from './data';
import { store, initStore, priceLines } from './store';
import type { Mode, Account as AccountInfo } from './store';

/* ------------------------------------------------------------------ */
/*  Slideshow content – images change every 5 seconds, with animated   */
/*  HTML text overlays (editable here, not baked into the photos).      */
/* ------------------------------------------------------------------ */
type Slide = { pos?: string; src: string; alt: string; eyebrow: string; title: string; accent: string; text: string; cta: string; href: string };
const heroSlides: Slide[] = [
  { pos: 'center 72%', src: img('hero-packs.jpg'), alt: 'Ceylon Crown Tea packs in four sizes with a cup of tea', eyebrow: 'The true taste of Sri Lanka', title: 'Made for everyday', accent: 'tea moments.', text: 'Carefully checked Ceylon black tea, neatly packed in 100 g, 250 g, 500 g and 1 kg packs for every home.', cta: 'Shop the range', href: '#collection' },
  { src: img('hero-estate-sunset.jpg'), alt: 'Sunrise over a Sri Lankan tea estate', eyebrow: 'Responsibly sourced', title: "From Sri Lanka's tea country", accent: 'to your cup.', text: 'We source made tea from registered suppliers and record every batch, so you always know what is in the pack.', cta: 'How we work', href: '#process' },
  { src: img('hero-tea-cup.jpg'), alt: 'A glass cup of amber Ceylon tea on a saucer', eyebrow: 'Consistent in every cup', title: 'Fresh, rich and', accent: 'dependably good.', text: 'Written quality specifications, documented blends and careful storage keep every cup tasting the way it should.', cta: 'Why Ceylon Crown', href: '#why' },
  { src: img('hero-misty-hills.jpg'), alt: 'Misty green hills of the Sri Lankan highlands', eyebrow: 'For cafés, offices & retailers', title: 'Flexible orders', accent: 'for businesses.', text: 'Bulk packs, wholesale price lists and dependable restocking for shops, cafés, offices and hotels.', cta: 'Wholesale enquiries', href: '#contact' }
];

function useSlide(count: number, ms = 5000) {
  const [i, setI] = useState(0);
  useEffect(() => { const t = window.setInterval(() => setI(v => (v + 1) % count), ms); return () => window.clearInterval(t); }, [count, ms]);
  return i;
}

function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className={light ? 'brand light' : 'brand'}>
      <img src={img('logo.png')} alt="" className="brand-logo" />
      <span><b>Ceylon Crown <i>Tea</i></b><small>The True Taste of Sri Lanka</small></span>
    </Link>
  );
}

function Ornament({ light = false }: { light?: boolean }) {
  return <span className={light ? 'ornament light' : 'ornament'} aria-hidden="true"><i /><Leaf size={14} /><i /></span>;
}

/* ------------------------------------------------------------------ */
/*  Sign-in gate                                                        */
/* ------------------------------------------------------------------ */
function Gate({ onLogin, mode: dataMode }: { onLogin: (u: User) => void; mode: Mode }) {
  const from = (useLocation().state as { from?: string } | null)?.from;
  const slide = useSlide(heroSlides.length);
  const [role, setRole] = useState<Role>('customer');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [business, setBusiness] = useState('');
  const [email, setEmail] = useState<string>(() => read<string>('cct_remembered_email', ''));
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState<boolean>(() => Boolean(read<string>('cct_remembered_email', '')));
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  function finish(u: User) { onLogin(u); nav(from && u.role !== 'admin' ? from : homeFor(u.role)); }

  async function submit(e: FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const clean = email.trim().toLowerCase();
      if (mode === 'login') { if (remember) write('cct_remembered_email', clean); else remove('cct_remembered_email'); }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) { setError('Enter a valid email address.'); return; }
      if (password.length < 8) { setError('Password must contain at least 8 characters.'); return; }
      if (mode === 'register') {
        if (role === 'admin') { setError('Staff accounts cannot register themselves. Ask the administrator to create your staff account.'); return; }
        finish(await store.register({ name: name.trim(), email: clean, password, role, business: business.trim() || undefined }));
      } else {
        finish(await store.login(clean, password, role));
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not complete sign-in. Please try again.'); } finally { setBusy(false); }
  }

  const s = heroSlides[slide];
  const roleLabel: Record<Role, string> = { customer: 'Tea lover', wholesale: 'Business', admin: 'Staff' };
  return (
    <div className="gate">
      <section className="gate-art">
        {heroSlides.map((h, i) => <div key={h.src} className={i === slide ? 'gate-photo active' : 'gate-photo'} style={{ backgroundImage: `url("${h.src}")` }} />)}
        <div className="gate-shade" />
        <div className="gate-overlay">
          <Brand light />
          <div className="gate-copy overlay-text" key={slide}>
            <span className="eyebrow light anim a1">{s.eyebrow}</span>
            <h1><span className="anim a2">{s.title}</span><em className="anim a3">{s.accent}</em></h1>
            <p className="anim a4">{s.text}</p>
            <div className="trust-row anim a5"><span><Leaf size={16} /> Carefully checked</span><span><ShieldCheck size={16} /> Batch traceable</span><span><Truck size={16} /> Island-wide delivery</span></div>
          </div>
          <div className="slide-progress" aria-hidden="true">{heroSlides.map((h, i) => <span key={h.src} className={i === slide ? 'active' : i < slide ? 'done' : ''} />)}</div>
        </div>
      </section>
      <section className="gate-form-wrap">
        <div className="gate-form">
          <div className="mobile-brand"><Brand /></div>
          <span className="eyebrow">Welcome to Ceylon Crown</span>
          <h2>{mode === 'login' ? 'Pour yourself a cup.' : 'Join the Crown family.'}</h2>
          <p className="muted">Sign in to order fresh Ceylon tea for your home or business.</p>
          <div className="role-tabs">
            {(['customer', 'wholesale', 'admin'] as Role[]).map(r => <button key={r} type="button" className={role === r ? 'selected' : ''} onClick={() => { setRole(r); setError(''); if (r === 'admin' && mode === 'register') setMode('login'); }}>{roleLabel[r]}</button>)}
          </div>
          {role === 'wholesale' && <p className="role-hint"><Store size={14} /> Retailers, cafés, offices and hotels – get wholesale prices and request bulk quotes.</p>}
          <form className="form-stack" onSubmit={submit} autoComplete="on">
            {mode === 'register' && <label>Your name<input value={name} onChange={e => setName(e.target.value)} placeholder="How should we call you?" required /></label>}
            {mode === 'register' && role === 'wholesale' && <label>Business name<input value={business} onChange={e => setBusiness(e.target.value)} placeholder="Shop, café, office or hotel" required /></label>}
            <label>Email address<input type="email" name="username" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></label>
            <label>Password
              <div className="password-field">
                <input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" required minLength={8} />
                <button type="button" className="password-toggle" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
              </div>
            </label>
            {mode === 'login' && <label className="remember"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} /> Remember my email</label>}
            {error && <p className="error">{error}</p>}
            <button className="btn primary full" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} <ArrowRight size={17} /></button>
          </form>
          <div className="or"><span /> or continue with <span /></div>
          <div className="sso">
            <button type="button" onClick={() => setError('Google sign-in is coming soon. Please use your email and password for now.')}><b className="google-mark">G</b> Google</button>
            <button type="button" onClick={() => setError('Facebook sign-in is coming soon. Please use your email and password for now.')}><b className="facebook-mark">f</b> Facebook</button>
          </div>
          {role !== 'admin' && <p className="switch-mode">{mode === 'login' ? 'New to Ceylon Crown?' : 'Already have an account?'} <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>{mode === 'login' ? 'Create account' : 'Sign in'}</button></p>}
          <p className="switch-mode guest-link"><Link to="/shop">Continue shopping without an account <ArrowRight size={14} /></Link></p>
          <p className="tiny-note">{dataMode === 'api' ? 'Secure sign-in: passwords are encrypted (bcrypt) and your account is stored in our MySQL database.' : 'Demo mode: the online database is not connected here, so accounts and orders are stored in this browser only.'}</p>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  App + routing                                                       */
/* ------------------------------------------------------------------ */
export default function App() {
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<Mode>('demo');
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>(['All']);
  const [orders, setOrders] = useState<Order[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [cart, setCart] = useState<CartItem[]>(() => read('cct_cart', []));
  useEffect(() => write('cct_cart', cart), [cart]);

  // Find out whether the backend is reachable (API mode) or not (demo mode), then restore any saved sign-in.
  useEffect(() => { initStore().then(async s => { setMode(s.mode); setUser(await s.restore()); setReady(true); }); }, []);

  const reload = useCallback(async () => {
    const [p, c] = await Promise.all([store.products(), store.categories()]);
    setProducts(p); setCategories(['All', ...c]);
    if (user?.role === 'admin') {
      const [o, e, b] = await Promise.all([store.allOrders(), store.allEnquiries(), store.batches()]);
      setOrders(o); setEnquiries(e); setBatches(b);
    } else if (user) {
      const [o, e] = await Promise.all([store.myOrders(user), user.role === 'wholesale' ? store.myEnquiries(user) : Promise.resolve([])]);
      setOrders(o); setEnquiries(e); setBatches([]);
    } else { setOrders([]); setEnquiries([]); setBatches([]); }
  }, [user]);
  useEffect(() => { if (ready) reload().catch(err => console.error(err)); }, [ready, reload]);

  function logout() { store.logout(); setCart([]); setUser(null); }
  function addToCart(productId: string, size: string, qty: number) {
    setCart(c => { const ex = c.find(x => x.productId === productId && x.size === size); return ex ? c.map(x => x === ex ? { ...x, qty: x.qty + qty } : x) : [...c, { productId, size, qty }]; });
  }

  if (!ready) return <div className="splash"><img src={img('logo.png')} alt="Ceylon Crown Tea" /><p>Brewing your tea…</p></div>;

  const buyer: Role[] = ['customer', 'wholesale'];
  const cartCount = cart.reduce((n, x) => n + x.qty, 0);
  const shell = (roles: Role[], node: ReactNode) => <Protected user={user} roles={roles}><Shell user={user!} logout={logout} cartCount={cartCount} mode={mode}>{node}</Shell></Protected>;
  // Public pages: open to guests and signed-in buyers; staff are sent to their workspace.
  const open = (node: ReactNode) => user?.role === 'admin' ? <Navigate to="/admin" replace /> : <Shell user={user} logout={logout} cartCount={cartCount} mode={mode}>{node}</Shell>;
  const home = user ? homeFor(user.role) : '/shop';
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={home} /> : <Gate onLogin={setUser} mode={mode} />} />
      <Route path="/" element={<Navigate to={home} />} />
      <Route path="/shop" element={open(<Shop products={products} categories={categories} />)} />
      <Route path="/product/:id" element={open(<ProductPage products={products} user={user} addToCart={addToCart} />)} />
      <Route path="/cart" element={open(<CartPage cart={cart} setCart={setCart} products={products} user={user} />)} />
      <Route path="/checkout" element={open(<Checkout cart={cart} setCart={setCart} products={products} user={user} reload={reload} />)} />
      <Route path="/track" element={open(<TrackOrder />)} />
      <Route path="/account" element={shell(buyer, <Account user={user!} orders={orders} reload={reload} addToCart={addToCart} products={products} />)} />
      <Route path="/wholesale" element={shell(['wholesale'], <WholesalePortal user={user!} enquiries={enquiries} reload={reload} products={products} orders={orders} />)} />
      <Route path="/admin" element={shell(['admin'], <Admin products={products} orders={orders} enquiries={enquiries} batches={batches} categories={categories} user={user!} reload={reload} mode={mode} />)} />
      <Route path="/security" element={shell(['customer', 'wholesale', 'admin'], <SecurityPage user={user!} />)} />
      <Route path="*" element={<Navigate to={home} />} />
    </Routes>
  );
}

/** Two-step delete button – works everywhere (browser confirm() pop-ups are blocked in some previews). */
function ConfirmButton({ label = 'Delete', confirmLabel = 'Confirm delete', onConfirm, className = 'btn tiny danger', icon }: { label?: string; confirmLabel?: string; onConfirm: () => void | Promise<void>; className?: string; icon?: ReactNode }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = window.setTimeout(() => setArmed(false), 4000); return () => window.clearTimeout(t); }, [armed]);
  return <button type="button" className={armed ? `${className} armed` : className} aria-label={armed ? confirmLabel : label} onClick={() => { if (armed) { setArmed(false); onConfirm(); } else setArmed(true); }}>{armed ? confirmLabel : (icon || label)}</button>;
}

/** Runs an async action and shows its error message. */
function useAction() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<unknown>, ok?: () => void) {
    setError(''); setBusy(true);
    try { await fn(); ok?.(); } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.'); } finally { setBusy(false); }
  }
  return { error, setError, busy, run };
}

function Protected({ user, roles, children }: { user: User | null; roles: Role[]; children: ReactNode }) {
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <>{children}</>;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function Shell({ user, logout, cartCount, mode, children }: { user: User | null; logout: () => void; cartCount: number; mode: Mode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  return (
    <div className="app-shell">
      <ScrollToTop />
      <div className="announce"><Truck size={14} /> Free island-wide delivery on orders over {money(FREE_DELIVERY_FROM)} · Wholesale prices for retailers, cafés & offices</div>
      <header className="topbar">
        <Brand />
        <button className="mobile-menu" onClick={() => setOpen(!open)} aria-label="Toggle navigation">{open ? <X /> : <Menu />}</button>
        <nav className={open ? 'nav open' : 'nav'}>
          {user?.role !== 'admin' && <><NavLink to="/shop" end>Shop</NavLink><a href="#/shop" onClick={() => setTimeout(() => document.getElementById('why')?.scrollIntoView({ behavior: 'smooth' }), 60)}>Why Ceylon Crown</a></>}
          {user ? <>
            {user.role !== 'admin' && <NavLink to="/account">My orders</NavLink>}
            {user.role === 'wholesale' && <NavLink to="/wholesale">Wholesale desk</NavLink>}
            {user.role === 'admin' && <NavLink to="/admin">Admin workspace</NavLink>}
            <NavLink to="/security">Security</NavLink>
            <span className="welcome">Hello, {user.name.split(' ')[0]}</span>
          </> : <NavLink to="/track">Track order</NavLink>}
          {user?.role !== 'admin' && <Link to="/cart" className="cart-link" aria-label="Cart"><ShoppingBag size={18} />{cartCount > 0 && <b>{cartCount}</b>}</Link>}
          {user ? <button className="logout" onClick={logout}><LogOut size={15} /> Sign out</button>
            : <Link className="logout signin" to="/login" state={{ from: loc.pathname }}><UserRound size={15} /> Sign in</Link>}
        </nav>
      </header>
      <main>{children}</main>
      <footer className="footer">
        <div className="footer-brand">
          <Brand light />
          <p>Dependable Ceylon tea, carefully checked and neatly packed, with flexible ordering and responsive local service.</p>
          <span>© 2026 Ceylon Crown Tea Factory · Group 07 · IS3109 Digital Innovation</span>
          <span className={mode === 'api' ? 'mode-badge live' : 'mode-badge'}><i />{mode === 'api' ? 'Live – connected to MySQL database' : 'Demo mode – data saved in this browser'}</span>
        </div>
        <div className="footer-col">
          <h3>Shop</h3>
          <Link to="/shop">Everyday Black Tea</Link><Link to="/shop">Premium & Specialty</Link><Link to="/shop">Bulk Supply</Link><Link to="/shop">Gift Packs</Link>
        </div>
        <div className="footer-col">
          <h3>Contact us</h3>
          <a href={CONTACT.phoneHref}><Phone size={14} /> {CONTACT.phone}</a>
          <a href={CONTACT.whatsappHref} target="_blank" rel="noreferrer"><MessageCircle size={14} /> WhatsApp {CONTACT.whatsapp}</a>
          <a href={`mailto:${CONTACT.email}`}><Mail size={14} /> {CONTACT.email}</a>
          <a href={CONTACT.instagramHref} target="_blank" rel="noreferrer"><Instagram size={14} /> {CONTACT.instagram}</a>
          <span><MapPin size={14} /> Sri Lanka · Island-wide delivery</span>
        </div>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Shop / home                                                         */
/* ------------------------------------------------------------------ */
function HeroSlider() {
  const slide = useSlide(heroSlides.length);
  const s = heroSlides[slide];
  function go(href: string) { document.getElementById(href.slice(1))?.scrollIntoView({ behavior: 'smooth' }); }
  return (
    <section className="hero" aria-label="Ceylon Crown Tea highlights">
      {heroSlides.map((h, i) => <img key={h.src} src={h.src} alt={i === slide ? h.alt : ''} className={i === slide ? 'hero-img active' : 'hero-img'} style={{ objectPosition: h.pos || 'center' }} />)}
      <div className="hero-shade" />
      <div className="hero-text overlay-text" key={slide}>
        <span className="eyebrow light anim a1"><Crown size={13} /> {s.eyebrow}</span>
        <h1><span className="anim a2">{s.title}</span><em className="anim a3">{s.accent}</em></h1>
        <p className="anim a4">{s.text}</p>
        <button className="btn gold-btn anim a5" onClick={() => go(s.href)}>{s.cta} <ArrowRight size={17} /></button>
      </div>
      <div className="hero-progress" aria-hidden="true">{heroSlides.map((h, i) => <span key={h.src} className={i === slide ? 'active' : ''} />)}</div>
    </section>
  );
}

const features = [
  { icon: <Leaf size={22} />, title: 'Carefully checked tea', text: 'Selected and quality-checked for a fresh and rich taste.' },
  { icon: <Coffee size={22} />, title: 'Consistent taste & dependable supply', text: 'Reliable quality for every cup, with a steady supply.' },
  { icon: <FileText size={22} />, title: 'Clear product information', text: 'Transparent details on origin, blend and packaging.' },
  { icon: <Users size={22} />, title: 'Flexible orders for homes & businesses', text: 'Pack sizes for tea lovers, offices, cafés and retailers.' }
];

const process = [
  { icon: <ClipboardCheck size={20} />, title: 'Select suppliers', text: 'Verified, registered suppliers with agreed quality specifications.' },
  { icon: <Search size={20} />, title: 'Check every batch', text: 'Documentation, appearance and quality indicators checked on arrival.' },
  { icon: <Boxes size={20} />, title: 'Blend with care', text: 'Documented recipes and controlled procedures for consistent taste.' },
  { icon: <Scale size={20} />, title: 'Weigh, seal & label', text: 'Accurate weights, batch codes and dates on every pack.' },
  { icon: <Truck size={20} />, title: 'Store & dispatch', text: 'Clean, dry storage and dependable delivery to your door.' }
];

function Shop({ products, categories }: { products: Product[]; categories: string[] }) {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('featured');
  const list = useMemo(() => products
    .filter(p => (category === 'All' || p.category === category) && (p.name + p.description).toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => sort === 'low' ? a.sizes[0].price - b.sizes[0].price : sort === 'high' ? b.sizes[0].price - a.sizes[0].price : 0), [products, category, query, sort]);
  const catIcons: Record<string, string> = { 'Everyday Black Tea': img('pack-250g.png'), 'Premium & Specialty': img('pack-500g.png'), 'Bulk Supply': img('pack-1kg.png'), 'Gift Packs': img('pack-100g.png') };
  return (
    <>
      <HeroSlider />
      <section id="why" className="feature-strip">
        {features.map(f => <div key={f.title} className="feature"><span className="feature-icon">{f.icon}</span><div><b>{f.title}</b><small>{f.text}</small></div></div>)}
      </section>

      <section className="section" id="categories">
        <div className="section-head center"><span className="eyebrow">Find your favourite</span><h2>Shop by category</h2><Ornament /></div>
        <div className="category-grid">
          {categories.filter(c => c !== 'All').map(c => (
            <button key={c} className={category === c ? 'category-card active' : 'category-card'} onClick={() => { setCategory(c); document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' }); }}>
              <img src={catIcons[c] || img('pack-250g.png')} alt="" /><span>{c}</span><small>{products.filter(p => p.category === c).length} products <ArrowRight size={13} /></small>
            </button>
          ))}
        </div>
      </section>

      <section id="collection" className="section collection">
        <div className="section-head"><div><span className="eyebrow">The Ceylon Crown range</span><h2>Made for everyday tea moments</h2></div><span className="muted">{list.length} teas to discover</span></div>
        <div className="shop-tools">
          <div className="searchbox"><Search size={17} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search our teas…" /></div>
          <select value={category} onChange={e => setCategory(e.target.value)} aria-label="Filter category">{categories.map(c => <option key={c}>{c}</option>)}</select>
          <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort products"><option value="featured">Sort: Featured</option><option value="low">Price: Low to high</option><option value="high">Price: High to low</option></select>
        </div>
        <div className="product-grid">{list.map(p => <ProductCard key={p.id} p={p} />)}</div>
        {!list.length && <div className="empty"><ShoppingBag size={28} /><h3>No teas found</h3><p>Try another search or category.</p></div>}
      </section>

      <section id="process" className="process-band">
        <div className="section-head center"><span className="eyebrow light">From supplier to your cup</span><h2>How we look after your tea</h2><Ornament light /></div>
        <div className="process-grid">
          {process.map((s, i) => <div key={s.title} className="process-step"><span className="step-no">{String(i + 1).padStart(2, '0')}</span><span className="step-icon">{s.icon}</span><b>{s.title}</b><small>{s.text}</small></div>)}
        </div>
      </section>

      <section className="section split-story">
        <img src={img('hero-estate-sunset.jpg')} alt="Sunrise over a tea estate" />
        <div>
          <span className="eyebrow">Our promise</span>
          <h2>Dependable Ceylon tea, <em>carefully checked</em> and neatly packed.</h2>
          <p className="muted">Ceylon Crown is a small Sri Lankan tea processing, blending and packaging business. We buy made tea from registered suppliers, check every batch, blend where suitable and pack it under our own brand – with honest labelling and no unsupported claims.</p>
          <ul className="check-list">
            <li><CheckCircle2 size={17} /> Supplier, batch and date recorded for every pack</li>
            <li><CheckCircle2 size={17} /> Food-grade packaging with net weight and batch codes</li>
            <li><CheckCircle2 size={17} /> Flexible quantities for small shops and cafés</li>
          </ul>
        </div>
      </section>

      <ContactBand />
    </>
  );
}

function ContactBand() {
  return (
    <section id="contact" className="contact-band" style={{ backgroundImage: `linear-gradient(90deg, #0b1f14f5, #163521e0), url("${img('hero-misty-hills.jpg')}")`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
      <div className="contact-copy">
        <Ornament light />
        <h2>Let's stay <em>in touch</em></h2>
        <p>Retailer, café, office or tea lover? Talk to us about your tea requirements, product details and wholesale enquiries.</p>
        <a className="btn gold-btn" href={CONTACT.whatsappHref} target="_blank" rel="noreferrer"><MessageCircle size={17} /> Message us on WhatsApp</a>
      </div>
      <div className="contact-list">
        <a href={CONTACT.phoneHref}><span><Phone size={18} /></span><div><small>Phone</small><b>{CONTACT.phone}</b></div></a>
        <a href={CONTACT.whatsappHref} target="_blank" rel="noreferrer"><span><MessageCircle size={18} /></span><div><small>WhatsApp</small><b>{CONTACT.whatsapp}</b></div></a>
        <a href={`mailto:${CONTACT.email}`}><span><Mail size={18} /></span><div><small>Email</small><b>{CONTACT.email}</b></div></a>
        <a href={CONTACT.instagramHref} target="_blank" rel="noreferrer"><span><Instagram size={18} /></span><div><small>Instagram</small><b>{CONTACT.instagram}</b></div></a>
      </div>
    </section>
  );
}

function ProductCard({ p }: { p: Product }) {
  const from = Math.min(...p.sizes.map(s => s.price));
  return (
    <article className="product-card">
      <Link to={`/product/${p.id}`} className="product-image">
        <img src={p.image} alt={p.name} loading="lazy" className={p.image.endsWith('.png') ? 'contain' : ''} />
        {p.badge && <span className="image-tag">{p.badge}</span>}
        {p.stock <= 0 && <span className="image-tag sold">Out of stock</span>}
      </Link>
      <div className="product-info">
        <span className="product-category">{p.category}</span>
        <Link to={`/product/${p.id}`} className="product-title">{p.name}</Link>
        <div className="size-chips">{p.sizes.map(s => <span key={s.label}>{s.label}</span>)}</div>
        <div className="product-bottom"><span><small>from</small> <b>{money(from)}</b></span><Link to={`/product/${p.id}`} className="round-arrow" aria-label={`View ${p.name}`}><ArrowRight size={17} /></Link></div>
      </div>
    </article>
  );
}

function ProductPage({ products, user, addToCart }: { products: Product[]; user: User | null; addToCart: (id: string, size: string, qty: number) => void }) {
  const { id } = useParams();
  const p = products.find(x => x.id === id);
  const [size, setSize] = useState(p?.sizes[0]?.label || '');
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const nav = useNavigate();
  if (!p) return <div className="section"><h2>Product not found</h2><Link to="/shop">Back to shop</Link></div>;
  const chosen = p.sizes.find(s => s.label === size) || p.sizes[0];
  const related = products.filter(x => x.category === p.category && x.id !== p.id).slice(0, 3);
  return (
    <>
      <section className="detail-layout section">
        <div className="detail-image"><img src={p.image} alt={p.name} className={p.image.endsWith('.png') ? 'contain' : ''} /></div>
        <div className="detail-copy">
          <Link className="back-link" to="/shop">← Back to the range</Link>
          <span className="eyebrow">{p.category}{p.badge ? ` · ${p.badge}` : ''}</span>
          <h1>{p.name}</h1>
          <p className="detail-price">{money(chosen.price)} <small>/ {chosen.label}</small></p>
          <p>{p.description}</p>
          <p className="tasting"><Coffee size={16} /> {p.notes}</p>
          <div className="picker"><span>Pack size</span><div className="size-picker">{p.sizes.map(s => <button key={s.label} className={s.label === chosen.label ? 'selected' : ''} onClick={() => setSize(s.label)}>{s.label}<small>{money(s.price)}</small></button>)}</div></div>
          <div className="picker"><span>Quantity</span><div className="qty"><button onClick={() => setQty(q => Math.max(1, q - 1))} aria-label="Decrease"><Minus size={15} /></button><b>{qty}</b><button onClick={() => setQty(q => q + 1)} aria-label="Increase"><Plus size={15} /></button></div></div>
          <p className="stock"><CheckCircle2 size={16} /> {p.stock > 0 ? `${p.stock} packs in stock` : 'Currently unavailable'}</p>
          <div className="button-row">
            <button className="btn primary" disabled={p.stock <= 0} onClick={() => { addToCart(p.id, chosen.label, qty); setAdded(true); }}>Add to cart <ShoppingBag size={16} /></button>
            <button className="btn secondary" disabled={p.stock <= 0} onClick={() => { addToCart(p.id, chosen.label, qty); nav('/cart'); }}>Buy now</button>
          </div>
          {added && <p className="notice">Added {qty} × {chosen.label} to your cart. <Link to="/cart">View cart →</Link></p>}
          {user?.role === 'wholesale' && <p className="notice soft"><Building2 size={15} /> Wholesale volume discounts are applied automatically at checkout ({WHOLESALE_TIERS.map(t => `${t.label}: ${t.discount * 100}% off`).join(' · ')}).</p>}
          <div className="detail-facts">
            <span><ShieldCheck size={15} /> Batch coded & dated</span><span><Leaf size={15} /> 100% Ceylon black tea</span><span><Truck size={15} /> Island-wide delivery</span>
          </div>
        </div>
      </section>
      {related.length > 0 && <section className="section"><div className="section-head"><div><span className="eyebrow">You may also like</span><h2>More from {p.category}</h2></div></div><div className="product-grid">{related.map(r => <ProductCard key={r.id} p={r} />)}</div></section>}
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Cart & checkout                                                     */
/* ------------------------------------------------------------------ */
function priceCart(cart: CartItem[], products: Product[], role: Role | 'guest') {
  const lines: OrderLine[] = cart.flatMap(c => {
    const p = products.find(x => x.id === c.productId); const s = p?.sizes.find(z => z.label === c.size);
    return p && s ? [{ productId: p.id, name: p.name, size: s.label, qty: c.qty, price: s.price }] : [];
  });
  return { lines, ...priceLines(lines, role) };
}

function Summary({ t }: { t: ReturnType<typeof priceCart> }) {
  return (
    <>
      <div className="summary-line"><span>Subtotal ({t.packs} packs)</span><b>{money(t.subtotal)}</b></div>
      {t.discount > 0 && <div className="summary-line discount"><span>Wholesale discount ({t.rate * 100}%)</span><b>−{money(t.discount)}</b></div>}
      <div className="summary-line"><span>Island-wide delivery</span><b>{t.deliveryFee ? money(t.deliveryFee) : 'Free'}</b></div>
      <div className="summary-total"><span>Total</span><b>{money(t.total)}</b></div>
      {t.deliveryFee > 0 && <p className="tiny-note">Add {money(FREE_DELIVERY_FROM - (t.subtotal - t.discount))} more for free delivery.</p>}
    </>
  );
}

function CartPage({ cart, setCart, products, user }: { cart: CartItem[]; setCart: (c: CartItem[]) => void; products: Product[]; user: User | null }) {
  const t = priceCart(cart, products, user?.role ?? 'guest');
  const setQty = (i: number, q: number) => setCart(q <= 0 ? cart.filter((_, j) => j !== i) : cart.map((c, j) => j === i ? { ...c, qty: q } : c));
  return (
    <section className="section checkout-wrap">
      <span className="eyebrow">Your selection</span><h1>Cart</h1>
      {!t.lines.length ? <div className="empty"><ShoppingBag size={30} /><h3>Your cart is empty</h3><p>Find your favourite Ceylon tea in the range.</p><Link className="btn primary" to="/shop">Browse teas <ArrowRight size={16} /></Link></div> :
        <div className="checkout-grid">
          <div className="panel cart-list">
            {cart.map((c, i) => {
              const p = products.find(x => x.id === c.productId); const s = p?.sizes.find(z => z.label === c.size); if (!p || !s) return null;
              return (
                <div className="cart-row" key={`${c.productId}-${c.size}`}>
                  <img src={p.image} alt="" className={p.image.endsWith('.png') ? 'contain' : ''} />
                  <div><b>{p.name}</b><small>{s.label} · {money(s.price)} each</small></div>
                  <div className="qty small"><button onClick={() => setQty(i, c.qty - 1)} aria-label="Decrease"><Minus size={13} /></button><b>{c.qty}</b><button onClick={() => setQty(i, c.qty + 1)} aria-label="Increase"><Plus size={13} /></button></div>
                  <strong>{money(s.price * c.qty)}</strong>
                  <button className="icon-btn" onClick={() => setQty(i, 0)} aria-label="Remove"><Trash2 size={16} /></button>
                </div>
              );
            })}
          </div>
          <aside className="order-summary"><h3>Order summary</h3><Summary t={t} /><Link className="btn primary full" to="/checkout">{user ? 'Proceed to checkout' : 'Checkout as guest'} <ArrowRight size={16} /></Link>{!user && <Link className="back-link" to="/login" state={{ from: '/checkout' }}>Have an account? Sign in for faster checkout</Link>}<Link className="back-link" to="/shop">← Continue shopping</Link></aside>
        </div>}
    </section>
  );
}

function Checkout({ cart, setCart, products, user, reload }: { cart: CartItem[]; setCart: (c: CartItem[]) => void; products: Product[]; user: User | null; reload: () => Promise<void> }) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [method, setMethod] = useState('Bank transfer (simulated)');
  const [bank, setBank] = useState('Bank of Ceylon');
  const [done, setDone] = useState<Order | null>(null);
  const { error, busy, run } = useAction();
  const role = user?.role ?? 'guest';
  const t = priceCart(cart, products, role);
  if (!done && !t.lines.length) return <section className="section checkout-wrap"><div className="empty"><ShoppingBag size={30} /><h3>Nothing to check out</h3><Link className="btn primary" to="/shop">Browse teas</Link></div></section>;
  function pay(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      const order = await store.placeOrder({ items: cart, customerName: name, customerEmail: email, phone, address, city, payment: method, bank }, user);
      setCart([]); setDone(order); setStep(3); window.scrollTo(0, 0);
      await reload();
    });
  }
  const ref = `CC-${(email || 'guest').split('@')[0].replace(/[^a-z0-9]/gi, '').slice(0, 8).toUpperCase()}`;
  return (
    <section className="section checkout-wrap">
      <span className="eyebrow">Almost time for tea</span><h1>Checkout</h1>
      <div className="steps"><span className={step >= 1 ? 'active' : ''}>1. Delivery</span><span className={step >= 2 ? 'active' : ''}>2. Payment</span><span className={step >= 3 ? 'active' : ''}>3. Confirmation</span></div>
      {done ? (
        <div className="confirmation">
          <div className="success-icon"><CheckCircle2 size={35} /></div>
          <h2>Thank you for your order!</h2>
          <p>Your order has been created. This is a simulated payment – no money was transferred.</p>
          <div className="order-number"><span>Order number</span><b>{done.id}</b><button onClick={() => navigator.clipboard?.writeText(done.id)}>Copy</button></div>
          <p className="muted">Status: {done.status}</p>
          {user ? <Link className="btn primary" to="/account">View my orders</Link> : <>
            <p className="muted">We've noted <b>{done.customerEmail}</b>. Use your order number and email on <Link to="/track"><b>Track order</b></Link> at any time.</p>
            <div className="button-row"><Link className="btn primary" to="/track">Track this order</Link><Link className="btn secondary" to="/login" state={{ from: '/account' }}>Create an account to save your orders</Link></div>
          </>}
        </div>
      ) : (
        <div className="checkout-grid">
          <form className="checkout-form panel" onSubmit={e => { if (step === 1) { e.preventDefault(); setStep(2); } else pay(e); }}>
            {step === 1 ? <>
              <h2>Delivery details</h2>
              {!user && <p className="notice soft"><UserRound size={15} /> Checking out as a guest – no account needed. <Link to="/login" state={{ from: '/checkout' }}>Sign in instead</Link></p>}
              <label>Full name / contact person<input value={name} onChange={e => setName(e.target.value)} required /></label>
              <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required readOnly={!!user} placeholder="For your order confirmation" /></label>
              <label>Mobile number<input value={phone} onChange={e => setPhone(e.target.value)} required placeholder="07X XXX XXXX" /></label>
              <label>Delivery address<textarea value={address} onChange={e => setAddress(e.target.value)} required rows={3} placeholder="House / shop number, street" /></label>
              <label>City / town<input value={city} onChange={e => setCity(e.target.value)} required /></label>
              <button className="btn primary" type="submit">Continue to payment <ArrowRight size={16} /></button>
            </> : <>
              <h2>Choose a payment method</h2>
              <p className="muted">Demo payment only. Never enter real banking passwords, PINs or card details here.</p>
              {['Bank transfer (simulated)', 'Cash on delivery (demo)', 'Online payment (simulated)'].map(m => (
                <label className="payment-choice" key={m}><input type="radio" name="payment" checked={method === m} onChange={() => setMethod(m)} /><span><b>{m}</b><small>{m.startsWith('Bank') ? 'Use the demo reference details shown below.' : m.startsWith('Cash') ? 'Pay when your tea is delivered.' : 'Simulated checkout only; no card details or real charge.'}</small></span></label>
              ))}
              {method.startsWith('Bank') && <div className="bank-details">
                <h3>Bank transfer details (DEMO ONLY)</h3>
                <label>Select bank<select value={bank} onChange={e => setBank(e.target.value)}><option>Bank of Ceylon</option><option>People's Bank</option><option>Commercial Bank</option><option>Hatton National Bank</option><option>Sampath Bank</option></select></label>
                <p><b>Account name:</b> Ceylon Crown Tea Factory (Demo)</p><p><b>Account number:</b> 000123456789</p><p><b>Total payable:</b> {money(t.total)}</p><p><b>Payment reference:</b> {ref}</p>
                <small>Placeholder details for testing only. Do not transfer real money.</small>
              </div>}
              {error && <p className="error">{error}</p>}
              <div className="button-row"><button type="button" className="btn secondary" onClick={() => setStep(1)}>Back</button><button className="btn primary" type="submit" disabled={busy}>{busy ? 'Placing order…' : 'Confirm order'} <CheckCircle2 size={16} /></button></div>
            </>}
          </form>
          <aside className="order-summary">
            <h3>Order summary</h3>
            {t.lines.map(l => <div className="summary-item" key={l.productId + l.size}><span>{l.qty} × {l.name}<small>{l.size}</small></span><b>{money(l.qty * l.price)}</b></div>)}
            <Summary t={t} />
          </aside>
        </div>
      )}
    </section>
  );
}

function TrackOrder() {
  const [id, setId] = useState('');
  const [email, setEmail] = useState('');
  const [found, setFound] = useState<Order | null>(null);
  const { error, busy, run } = useAction();
  function find(e: FormEvent) {
    e.preventDefault(); setFound(null);
    run(async () => setFound(await store.trackOrder(id, email)));
  }
  return (
    <section className="section checkout-wrap">
      <span className="eyebrow">Where is my tea?</span><h1>Track your order</h1>
      <p className="muted">Enter the order number from your confirmation and the email you used at checkout. No account needed.</p>
      <div className="checkout-grid">
        <form className="panel form-stack" onSubmit={find}>
          <label>Order number<input value={id} onChange={e => setId(e.target.value)} placeholder="CCT-12345678" required /></label>
          <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
          <button className="btn primary" type="submit" disabled={busy}>{busy ? 'Searching…' : 'Find my order'} <Search size={16} /></button>
          {error && <p className="error">{error}</p>}
        </form>
        {found && <aside className="order-summary">
          <h3>{found.id}</h3>
          <p className="tiny-note">Placed {found.date} · {found.customerName} · {found.city}</p>
          {found.items.map(l => <div className="summary-item" key={l.productId + l.size}><span>{l.qty} × {l.name}<small>{l.size}</small></span><b>{money(l.qty * l.price)}</b></div>)}
          <div className="summary-total"><span>Total</span><b>{money(found.total)}</b></div>
          <p className="track-status"><Truck size={16} /> {found.status}</p>
        </aside>}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Customer account                                                    */
/* ------------------------------------------------------------------ */
function Account({ user, orders, reload, addToCart, products }: { user: User; orders: Order[]; reload: () => Promise<void>; addToCart: (id: string, size: string, qty: number) => void; products: Product[] }) {
  const mine = orders.filter(o => o.customerEmail === user.email);
  const nav = useNavigate();
  function reorder(o: Order) { o.items.forEach(l => { if (products.some(p => p.id === l.productId)) addToCart(l.productId, l.size, l.qty); }); nav('/cart'); }
  const { error, run } = useAction();
  function removeOrder(id: string) { run(async () => { await store.deleteOrder(id, user); await reload(); }); }
  return (
    <section className="section portal">
      <span className="eyebrow">Your Ceylon Crown</span><h1>My account</h1>
      <div className="account-grid">
        <div className="panel"><UserRound size={23} /><h2>Profile</h2><p><b>{user.name}</b></p><p className="muted">{user.email}</p><span className="role-pill">{user.role === 'wholesale' ? 'Business account' : 'Customer account'}</span><ProfileEditor user={user} /></div>
        <div className="panel orders-panel">
          <PackageCheck size={23} /><h2>Order history</h2>
          {error && <p className="error">{error}</p>}
          {mine.length ? mine.slice().reverse().map(o => (
            <div className="order-row" key={o.id}>
              <div><b>{o.id}</b><small>{o.date} · {o.items.map(l => `${l.qty}× ${l.name} (${l.size})`).join(', ')}</small><small className="status-text">{o.status}</small></div>
              <strong>{money(o.total)}</strong>
              <div className="row-actions"><button className="btn tiny secondary" onClick={() => reorder(o)}><RotateCcw size={13} /> Order again</button><ConfirmButton onConfirm={() => removeOrder(o.id)} /></div>
            </div>
          )) : <p className="muted">No orders yet. Your first cup is waiting – <Link to="/shop">browse the range</Link>.</p>}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Wholesale desk (retailers, cafés, offices, hotels)                  */
/* ------------------------------------------------------------------ */
function WholesalePortal({ user, enquiries, reload, products, orders }: { user: User; enquiries: Enquiry[]; reload: () => Promise<void>; products: Product[]; orders: Order[] }) {
  const [business, setBusiness] = useState(user.business || read<{ email: string; business?: string }[]>('cct_accounts', []).find(a => a.email === user.email)?.business || '');
  const [businessType, setBusinessType] = useState('Grocery / mini market');
  const [phone, setPhone] = useState('');
  const [product, setProduct] = useState(products[0]?.name || '');
  const [packSize, setPackSize] = useState(products[0]?.sizes[0]?.label || '');
  const [monthlyQty, setMonthlyQty] = useState('');
  const [area, setArea] = useState('');
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState('');
  const mine = enquiries.filter(e => e.email === user.email);
  const myOrders = orders.filter(o => o.customerEmail === user.email);
  const sizesFor = products.find(p => p.name === product)?.sizes || [];
  const { error, busy, run } = useAction();
  useEffect(() => { if (!product && products[0]) { setProduct(products[0].name); setPackSize(products[0].sizes[0]?.label || ''); } }, [products, product]);
  function submit(e: FormEvent) {
    e.preventDefault(); setMsg('');
    run(async () => {
      await store.createEnquiry({ business, businessType, phone, product, packSize, monthlyQty, area, notes }, user);
      setMonthlyQty(''); setNotes(''); setMsg('Thank you! Your quote request has been sent. Our sales team will reply here and by phone.');
      await reload();
    });
  }
  return (
    <section className="section portal">
      <span className="eyebrow">For retailers, cafés, offices & hotels</span><h1>Wholesale desk</h1>
      <p className="muted">Request bulk quotes and recurring supply, see wholesale volume pricing and track your requests.</p>
      <div className="dashboard-stats">
        <div><span>Quote requests</span><b>{mine.length}</b></div>
        <div><span>Awaiting reply</span><b>{mine.filter(q => q.status === 'New').length}</b></div>
        <div><span>Approved supply</span><b>{mine.filter(q => q.status === 'Approved').length}</b></div>
        <div><span>Orders placed</span><b>{myOrders.length}</b></div>
      </div>
      <div className="portal-grid">
        <form className="panel form-stack" onSubmit={submit}>
          <h2>Request a bulk quote</h2>
          <div className="two-col">
            <label>Business name<input value={business} onChange={e => setBusiness(e.target.value)} required /></label>
            <label>Business type<select value={businessType} onChange={e => setBusinessType(e.target.value)}><option>Grocery / mini market</option><option>Supermarket</option><option>Café / restaurant</option><option>Office</option><option>Hotel / guest house</option><option>Distributor</option><option>Other</option></select></label>
          </div>
          <div className="two-col">
            <label>Product<select value={product} onChange={e => { setProduct(e.target.value); setPackSize(products.find(p => p.name === e.target.value)?.sizes[0]?.label || ''); }}>{products.map(p => <option key={p.id}>{p.name}</option>)}</select></label>
            <label>Pack size<select value={packSize} onChange={e => setPackSize(e.target.value)}>{sizesFor.map(s => <option key={s.label}>{s.label}</option>)}</select></label>
          </div>
          <div className="two-col">
            <label>Expected packs per month<input type="number" min="1" value={monthlyQty} onChange={e => setMonthlyQty(e.target.value)} required /></label>
            <label>Phone<input value={phone} onChange={e => setPhone(e.target.value)} required placeholder="07X XXX XXXX" /></label>
          </div>
          <label>Delivery area<input value={area} onChange={e => setArea(e.target.value)} required placeholder="e.g. Ratnapura town" /></label>
          <label>Notes (delivery days, credit terms, samples…)<textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} /></label>
          {error && <p className="error">{error}</p>}
          <button className="btn primary" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send quote request'} <ArrowRight size={16} /></button>
          {msg && <p className="notice">{msg}</p>}
        </form>
        <div className="stack">
          <div className="panel">
            <h2>Wholesale volume pricing</h2>
            <p className="muted">Discounts are applied automatically at checkout on the total number of packs. Illustrative rates – confirmed price lists are issued with your quote.</p>
            <table className="mini-table"><thead><tr><th>Order size</th><th>Discount</th></tr></thead><tbody>{WHOLESALE_TIERS.map(t => <tr key={t.label}><td>{t.label}</td><td><b>{t.discount * 100}% off</b></td></tr>)}</tbody></table>
            <Link className="btn secondary" to="/shop">Order from the range <ArrowRight size={15} /></Link>
          </div>
          <div className="panel">
            <h2>My quote requests</h2>
            {mine.length ? mine.slice().reverse().map(q => (
              <div className="submission-row" key={q.id}>
                <div><b>{q.product} · {q.packSize}</b><small>{q.id} · {q.date} · {q.monthlyQty} packs/month · {q.area}</small>{q.reply && <small className="reply">Ceylon Crown: {q.reply}</small>}</div>
                <span className={`status ${q.status.replace(' ', '-').toLowerCase()}`}>{q.status}</span>
              </div>
            )) : <p className="muted">No requests yet.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Admin workspace                                                     */
/* ------------------------------------------------------------------ */
type AdminProps = {
  products: Product[]; orders: Order[]; enquiries: Enquiry[]; batches: Batch[]; categories: string[];
  user: User; reload: () => Promise<void>; mode: Mode;
};
const ORDER_STATUSES = ['Awaiting payment', 'Payment verified', 'Packing', 'Dispatched', 'Delivered', 'Cancelled'];

function Admin(props: AdminProps) {
  const { products, orders, enquiries, user } = props;
  const [tab, setTab] = useState<'overview' | 'orders' | 'wholesale' | 'products' | 'batches' | 'staff'>('overview');
  const revenue = orders.filter(o => !o.status.startsWith('Cancelled')).reduce((n, o) => n + o.total, 0);
  const low = products.filter(p => p.stock < 15);
  const tabs: [typeof tab, string][] = [['overview', 'Overview'], ['orders', `Orders (${orders.length})`], ['wholesale', `Wholesale (${enquiries.filter(e => e.status === 'New').length} new)`], ['products', 'Products & stock'], ['batches', 'Batches & quality'], ['staff', 'Staff']];
  return (
    <section className="section portal">
      <span className="eyebrow">Internal workspace</span><h1>Admin dashboard</h1>
      <ProfileEditor user={user} />
      <div className="dashboard-stats">
        <div><span>Sales (excl. cancelled)</span><b>{money(revenue)}</b></div>
        <div><span>Orders</span><b>{orders.length}</b></div>
        <div><span>New wholesale enquiries</span><b>{enquiries.filter(e => e.status === 'New').length}</b></div>
        <div><span>Low-stock products</span><b>{low.length}</b></div>
      </div>
      <div className="admin-tabs">{tabs.map(([k, l]) => <button key={k} className={tab === k ? 'selected' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'overview' && <AdminOverview {...props} low={low} />}
      {tab === 'orders' && <AdminOrders {...props} />}
      {tab === 'wholesale' && <AdminWholesale {...props} />}
      {tab === 'products' && <AdminProducts {...props} />}
      {tab === 'batches' && <AdminBatches {...props} />}
      {tab === 'staff' && <StaffAccountManager mode={props.mode} />}
    </section>
  );
}

function AdminOverview({ orders, products, low }: AdminProps & { low: Product[] }) {
  const bySize = new Map<string, number>();
  const byProduct = new Map<string, number>();
  orders.forEach(o => o.items.forEach(l => { bySize.set(l.size, (bySize.get(l.size) || 0) + l.qty); byProduct.set(l.name, (byProduct.get(l.name) || 0) + l.qty * l.price); }));
  const sizes = [...bySize.entries()].sort((a, b) => b[1] - a[1]);
  const prods = [...byProduct.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxS = Math.max(1, ...sizes.map(s => s[1])); const maxP = Math.max(1, ...prods.map(p => p[1]));
  const avg = orders.length ? orders.reduce((n, o) => n + o.total, 0) / orders.length : 0;
  return (
    <div className="portal-grid">
      <div className="panel">
        <h2><BarChart3 size={18} /> Sales analytics</h2>
        <p className="muted">Bestselling pack sizes and products from all orders. Average order value: <b>{money(avg)}</b>.</p>
        {sizes.length ? <>
          <h3>Packs sold by size</h3>
          {sizes.map(([k, v]) => <div className="bar-row" key={k}><span>{k}</span><div><i style={{ width: `${(v / maxS) * 100}%` }} /></div><b>{v}</b></div>)}
          <h3>Revenue by product</h3>
          {prods.map(([k, v]) => <div className="bar-row" key={k}><span>{k}</span><div><i className="gold" style={{ width: `${(v / maxP) * 100}%` }} /></div><b>{money(v)}</b></div>)}
        </> : <p className="muted">No orders yet – analytics appear here as soon as customers start ordering.</p>}
      </div>
      <div className="panel">
        <h2><Boxes size={18} /> Stock watch</h2>
        <p className="muted">Products below 15 packs. Reorder points should reflect sales rate, supplier lead time and safety stock.</p>
        {low.length ? low.map(p => <div className="submission-row" key={p.id}><div><b>{p.name}</b><small>{p.category}</small></div><span className="status declined">{p.stock} left</span></div>) : <p className="notice">All products are above the minimum stock level.</p>}
        <p className="muted">Catalogue: {products.length} products · {products.reduce((n, p) => n + p.stock, 0)} packs on hand.</p>
      </div>
    </div>
  );
}

function AdminOrders({ orders, reload, user }: AdminProps) {
  const { error, run } = useAction();
  return (
    <div className="panel">
      <h2>Customer & business orders</h2>
      {error && <p className="error">{error}</p>}
      {orders.length ? orders.slice().reverse().map(o => (
        <div className="order-row admin" key={o.id}>
          <div><b>{o.id} · {o.customerName}</b><small>{o.date} · {o.customerEmail} · {o.role === 'wholesale' ? 'Business' : o.role === 'guest' ? 'Guest' : 'Customer'} · {o.phone} · {o.city}</small><small>{o.items.map(l => `${l.qty}× ${l.name} (${l.size})`).join(', ')}</small><small className="status-text">{o.payment} · {o.status}</small></div>
          <strong>{money(o.total)}</strong>
          <div className="row-actions">
            <select value={ORDER_STATUSES.includes(o.status) ? o.status : ''} onChange={e => { const v = e.target.value; run(async () => { await store.setOrderStatus(o.id, v); await reload(); }); }} aria-label="Update status"><option value="" disabled>Update status…</option>{ORDER_STATUSES.map(s => <option key={s}>{s}</option>)}</select>
            <ConfirmButton onConfirm={() => run(async () => { await store.deleteOrder(o.id, user); await reload(); })} />
          </div>
        </div>
      )) : <p className="muted">No orders yet.</p>}
    </div>
  );
}

function AdminWholesale({ enquiries, reload }: AdminProps) {
  const [replies, setReplies] = useState<Record<string, string>>({});
  const { error, run } = useAction();
  function update(q: Enquiry, status: Enquiry['status']) {
    run(async () => { await store.updateEnquiry(q.id, status, replies[q.id] || ''); setReplies(r => ({ ...r, [q.id]: '' })); await reload(); });
  }
  return (
    <div className="panel">
      <h2>Wholesale quote requests</h2>
      <p className="muted">Reply with pricing, delivery days and credit terms. Approved accounts count towards the target of 30 recurring retail/wholesale accounts in year one.</p>
      {error && <p className="error">{error}</p>}
      <p className="muted">Approved recurring accounts: <b>{new Set(enquiries.filter(e => e.status === 'Approved').map(e => e.email)).size} / 30</b></p>
      {enquiries.length ? enquiries.slice().reverse().map(q => (
        <div className="enquiry" key={q.id}>
          <div className="enquiry-head"><div><b>{q.business}</b> <small>({q.businessType})</small><small>{q.id} · {q.date} · {q.contact} · {q.phone} · {q.email}</small></div><span className={`status ${q.status.replace(' ', '-').toLowerCase()}`}>{q.status}</span></div>
          <p><b>{q.product}</b> · {q.packSize} · {q.monthlyQty} packs/month · {q.area}</p>
          {q.notes && <p className="muted">“{q.notes}”</p>}
          <div className="reply-row">
            <input placeholder={q.reply || 'Reply to customer (price, delivery days, terms)…'} value={replies[q.id] || ''} onChange={e => setReplies({ ...replies, [q.id]: e.target.value })} />
            <button className="btn tiny secondary" onClick={() => update(q, 'Quote sent')}>Send quote</button>
            <button className="btn tiny primary" onClick={() => update(q, 'Approved')}>Approve</button>
            <button className="btn tiny danger" onClick={() => update(q, 'Declined')}>Decline</button>
          </div>
        </div>
      )) : <p className="muted">No wholesale enquiries yet.</p>}
    </div>
  );
}

function AdminProducts({ products, categories, orders, reload }: AdminProps) {
  const [notice, setNotice] = useState('');
  const { error, busy, run } = useAction();
  const [stockDraft, setStockDraft] = useState<Record<string, string>>({});
  const [name, setName] = useState('');
  const [category, setCategory] = useState(categories[1] || '');
  const [sizes, setSizes] = useState('100 g:450, 250 g:1050');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState(img('pack-250g.png'));
  const [stock, setStock] = useState('50');
  const [newCategory, setNewCategory] = useState('');
  const builtIn = ['pack-100g.png', 'pack-250g.png', 'pack-500g.png', 'pack-1kg.png', 'gift-collection.jpg', 'loose-leaf.jpg', 'hero-tea-cup.jpg'];
  function add(e: FormEvent) {
    e.preventDefault();
    const parsed = sizes.split(',').map(s => s.split(':')).filter(x => x.length === 2 && x[0].trim() && Number(x[1]) > 0).map(([l, p]) => ({ label: l.trim(), price: Number(p) }));
    if (!parsed.length) { setNotice('Enter pack sizes as "label:price", separated by commas – e.g. 100 g:450, 250 g:1050'); return; }
    const added = name.trim();
    run(async () => {
      await store.addProduct({ name: added, category: category || categories[1], description, image, sizes: parsed, stock: Number(stock) || 0 });
      setName(''); setDescription(''); setNotice(`${added} added to the shop.`); await reload();
    });
  }
  function upload(file?: File) {
    if (!file) return; if (file.size > 1500000) { setNotice('Please choose an image smaller than 1.5 MB.'); return; }
    const r = new FileReader(); r.onload = () => setImage(String(r.result || '')); r.readAsDataURL(file);
  }
  function addCategory() {
    const v = newCategory.trim(); if (!v) return;
    run(async () => { await store.addCategory(v); setNewCategory(''); setNotice(`Category '${v}' added.`); await reload(); });
  }
  function deleteCategory(c: string) {
    run(async () => { await store.deleteCategory(c); setNotice(`Category '${c}' and its products were deleted.`); await reload(); });
  }
  function saveStock(p: Product) {
    const v = stockDraft[p.id]; if (v === undefined) return;
    run(async () => { await store.setStock(p.id, Math.max(0, Math.floor(Number(v) || 0))); setStockDraft(d => { const n = { ...d }; delete n[p.id]; return n; }); await reload(); });
  }
  const sold = (id: string) => orders.reduce((n, o) => n + o.items.filter(l => l.productId === id).reduce((a, l) => a + l.qty, 0), 0);
  return (
    <div className="stack">
      {notice && <p className="notice">{notice}</p>}
      {error && <p className="error">{error}</p>}
      <div className="panel">
        <h2>Catalogue & stock</h2>
        <p className="muted">Type a new stock level and press Enter (or click away) to save it.</p>
        <div className="table-wrap"><table className="admin-table">
          <thead><tr><th>Product</th><th>Category</th><th>Pack sizes & prices</th><th>Sold</th><th>Stock (packs)</th><th /></tr></thead>
          <tbody>{products.map(p => (
            <tr key={p.id}>
              <td><div className="t-product"><img src={p.image} alt="" className={p.image.endsWith('.png') || p.image.startsWith('data:') ? 'contain' : ''} /><b>{p.name}</b></div></td>
              <td>{p.category}</td>
              <td>{p.sizes.map(s => `${s.label} ${money(s.price)}`).join(' · ')}</td>
              <td>{sold(p.id)}</td>
              <td><input type="number" min="0" aria-label={`Stock for ${p.name}`} className={p.stock < 15 ? 'stock-input low' : 'stock-input'} value={stockDraft[p.id] ?? String(p.stock)} onChange={e => setStockDraft(d => ({ ...d, [p.id]: e.target.value }))} onBlur={() => saveStock(p)} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} /></td>
              <td><ConfirmButton className="icon-btn" icon={<Trash2 size={16} />} label={`Delete ${p.name}`} confirmLabel="Delete?" onConfirm={() => run(async () => { await store.deleteProduct(p.id); await reload(); })} /></td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>
      <div className="portal-grid">
        <form className="panel form-stack" onSubmit={add}>
          <h2>Add a product</h2>
          <label>Product name<input value={name} onChange={e => setName(e.target.value)} required /></label>
          <div className="two-col">
            <label>Category<select value={category} onChange={e => setCategory(e.target.value)}>{categories.filter(c => c !== 'All').map(c => <option key={c}>{c}</option>)}</select></label>
            <label>Opening stock (packs)<input type="number" min="0" value={stock} onChange={e => setStock(e.target.value)} /></label>
          </div>
          <label>Pack sizes & prices (label:LKR, …)<input value={sizes} onChange={e => setSizes(e.target.value)} required /></label>
          <label>Description<textarea rows={3} value={description} onChange={e => setDescription(e.target.value)} required /></label>
          <label>Image<div className="image-pick">{builtIn.map(b => <button type="button" key={b} className={image === img(b) ? 'selected' : ''} onClick={() => setImage(img(b))}><img src={img(b)} alt={b} /></button>)}</div></label>
          <label className="file-label">…or upload your own photo<input type="file" accept="image/*" onChange={e => upload(e.target.files?.[0])} /></label>
          <button className="btn primary" type="submit" disabled={busy}>Add to shop <Plus size={16} /></button>
        </form>
        <div className="panel">
          <h2>Categories</h2>
          <p className="muted">Deleting a category also removes its products.</p>
          <div className="category-admin">{categories.filter(c => c !== 'All').map(c => <span key={c}>{c}<ConfirmButton className="cat-del" icon={<X size={13} />} label={`Delete ${c}`} confirmLabel="Delete all?" onConfirm={() => deleteCategory(c)} /></span>)}</div>
          <div className="reply-row"><input value={newCategory} onChange={e => setNewCategory(e.target.value)} placeholder="New category name" /><button className="btn tiny primary" onClick={addCategory}>Add</button></div>
        </div>
      </div>
    </div>
  );
}

function AdminBatches({ batches, reload }: AdminProps) {
  const { error, busy, run } = useAction();
  const [supplier, setSupplier] = useState('');
  const [grade, setGrade] = useState('BOPF');
  const [qty, setQty] = useState('');
  const [notes, setNotes] = useState('');
  function add(e: FormEvent) {
    e.preventDefault();
    run(async () => { await store.addBatch({ supplier, grade, quantityKg: Number(qty), notes }); setSupplier(''); setQty(''); setNotes(''); await reload(); });
  }
  const statuses: Batch['status'][] = ['Received', 'Quality checked', 'Blended / packed', 'Rejected'];
  return (
    <div className="portal-grid">
      <div className="panel">
        <h2><ClipboardCheck size={18} /> Batch & quality register</h2>
        <p className="muted">Record supplier, batch, quantity and date for every delivery of made tea – the basis for traceability, stock rotation (first-expiry/first-out) and recalls.</p>
        <div className="table-wrap"><table className="admin-table">
          <thead><tr><th>Batch</th><th>Received</th><th>Supplier</th><th>Grade</th><th>Kg</th><th>Status</th></tr></thead>
          <tbody>{batches.slice().reverse().map(b => (
            <tr key={b.id}><td><b>{b.id}</b>{b.notes && <small className="block">{b.notes}</small>}</td><td>{b.date}</td><td>{b.supplier}</td><td>{b.grade}</td><td>{b.quantityKg}</td>
              <td><select value={b.status} onChange={e => { const v = e.target.value as Batch['status']; run(async () => { await store.setBatchStatus(b.id, v); await reload(); }); }}>{statuses.map(s => <option key={s}>{s}</option>)}</select></td></tr>
          ))}</tbody>
        </table></div>
      </div>
      <form className="panel form-stack" onSubmit={add}>
        <h2>Receive a new batch</h2>
        <label>Supplier<input value={supplier} onChange={e => setSupplier(e.target.value)} required placeholder="Registered supplier name" /></label>
        <div className="two-col">
          <label>Grade<select value={grade} onChange={e => setGrade(e.target.value)}><option>BOPF</option><option>BOP</option><option>Pekoe</option><option>OP</option><option>Dust</option><option>Other</option></select></label>
          <label>Quantity (kg)<input type="number" min="1" value={qty} onChange={e => setQty(e.target.value)} required /></label>
        </div>
        <label>Receiving check notes<textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Documentation, packaging integrity, appearance, aroma…" /></label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary" type="submit" disabled={busy}>Record batch <Plus size={16} /></button>
      </form>
    </div>
  );
}

function StaffAccountManager({ mode }: { mode: Mode }) {
  const [accounts, setAccounts] = useState<AccountInfo[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState('');
  const { error, busy, run } = useAction();
  useEffect(() => { store.accounts().then(setAccounts).catch(() => setAccounts([])); }, []);
  function create(e: FormEvent) {
    e.preventDefault(); setMessage('');
    run(async () => {
      await store.createStaff(name, email, password);
      setAccounts(await store.accounts()); setName(''); setEmail(''); setPassword('');
      setMessage('Staff account created. Share the temporary password securely and ask them to change it after signing in.');
    });
  }
  return (
    <div className="portal-grid">
      <form className="panel form-stack" onSubmit={create}>
        <h2>Create staff account</h2>
        <p className="muted">Production & quality supervisor, packing assistants, sales & digital marketing officer…</p>
        <label>Staff member name<input value={name} onChange={e => setName(e.target.value)} required /></label>
        <label>Staff email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
        <label>Temporary password<div className="password-field"><input type={show ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} minLength={8} required autoComplete="new-password" /><button type="button" className="password-toggle" onClick={() => setShow(v => !v)} aria-label="Show or hide password">{show ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary" type="submit" disabled={busy}>Create staff account</button>
        {message && <p className="notice">{message}</p>}
      </form>
      <div className="panel">
        <h2>{mode === 'api' ? 'All accounts' : 'Accounts in this browser'}</h2>
        {accounts.map(a => <div className="submission-row" key={a.email}><div><b>{a.name}</b><small>{a.email}{a.business ? ` · ${a.business}` : ''}</small></div><span className="status">{a.role === 'admin' ? 'Staff' : a.role === 'wholesale' ? 'Business' : 'Customer'}</span></div>)}
        <p className="tiny-note">{mode === 'api' ? 'Accounts are stored in the MySQL database with bcrypt-hashed passwords.' : 'Demo mode: accounts are stored in this browser only.'}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Shared: profile picture + security                                  */
/* ------------------------------------------------------------------ */
function ProfileEditor({ user }: { user: User }) {
  const [image, setImage] = useState<string>(() => read<Record<string, string>>('cct_profile_images', {})[user.email] || '');
  const [message, setMessage] = useState('');
  function upload(file?: File) {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setMessage('Please choose an image file.'); return; }
    if (file.size > 1200000) { setMessage('Please choose a photo smaller than 1.2 MB.'); return; }
    const r = new FileReader();
    r.onload = () => { const v = String(r.result || ''); const all = read<Record<string, string>>('cct_profile_images', {}); all[user.email] = v; write('cct_profile_images', all); setImage(v); setMessage('Profile picture saved in this browser.'); };
    r.readAsDataURL(file);
  }
  return (
    <div className="profile-editor">
      <div className="profile-avatar">{image ? <img src={image} alt="Profile" /> : <UserRound size={25} />}</div>
      <label className="profile-upload"><Camera size={15} /> {image ? 'Change profile picture' : 'Upload profile picture'}<input type="file" accept="image/*" onChange={e => upload(e.target.files?.[0])} /></label>
      {message && <small className="profile-message">{message}</small>}
    </div>
  );
}

function SecurityPage({ user }: { user: User }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState('');
  const { error, busy, run } = useAction();
  function change(e: FormEvent) {
    e.preventDefault(); setMessage('');
    if (next !== confirm) { setMessage('New password and confirmation do not match.'); return; }
    run(async () => { await store.changePassword(user, current, next); setCurrent(''); setNext(''); setConfirm(''); setMessage('Your password has been changed.'); });
  }
  return (
    <section className="section portal">
      <span className="eyebrow">Account settings</span><h1>Password & security</h1>
      <p className="muted">Signed in as {user.email} ({user.role === 'admin' ? 'staff' : user.role}).</p>
      <div className="panel security-panel">
        <h2>Change your password</h2>
        <form className="form-stack" onSubmit={change}>
          <label>Current password<input type={show ? 'text' : 'password'} value={current} onChange={e => setCurrent(e.target.value)} required autoComplete="current-password" /></label>
          <label>New password<input type={show ? 'text' : 'password'} value={next} onChange={e => setNext(e.target.value)} required minLength={8} autoComplete="new-password" /></label>
          <label>Confirm new password<input type={show ? 'text' : 'password'} value={confirm} onChange={e => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password" /></label>
          <label className="remember"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /> Show passwords</label>
          {error && <p className="error">{error}</p>}
          <button className="btn primary" type="submit" disabled={busy}>Update password</button>
          {message && <p className={message.startsWith('Your') ? 'notice' : 'error'}>{message}</p>}
        </form>
        <p className="tiny-note">Passwords are never stored in plain text: the server keeps only a bcrypt hash.</p>
      </div>
    </section>
  );
}
