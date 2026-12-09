// Ceylon Crown Tea – shared types, seed data and browser-storage helpers.
// All prices are ILLUSTRATIVE academic figures in LKR (see Business Plan §12). Replace with confirmed prices before launch.

export type Role = 'customer' | 'wholesale' | 'admin';
export type User = { name: string; email: string; role: Role; business?: string };
export type StoredAccount = User & { passwordHash: string; business?: string };

export type PackSize = { label: string; price: number };
export type Product = {
  id: string;
  name: string;
  category: string;
  description: string;
  notes: string;
  image: string;
  sizes: PackSize[];
  stock: number;
  badge?: string;
};

export type CartItem = { productId: string; size: string; qty: number };
export type OrderLine = { productId: string; name: string; size: string; qty: number; price: number };
export type Order = {
  id: string;
  date: string;
  customerEmail: string;
  customerName: string;
  role: Role | 'guest';
  address: string;
  city: string;
  phone: string;
  payment: string;
  items: OrderLine[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  status: string;
};

export type Enquiry = {
  id: string;
  date: string;
  email: string;
  business: string;
  businessType: string;
  contact: string;
  phone: string;
  product: string;
  packSize: string;
  monthlyQty: string;
  area: string;
  notes: string;
  status: 'New' | 'Quote sent' | 'Approved' | 'Declined';
  reply?: string;
};

export type Batch = {
  id: string;
  date: string;
  supplier: string;
  grade: string;
  quantityKg: number;
  status: 'Received' | 'Quality checked' | 'Blended / packed' | 'Rejected';
  notes: string;
};

// DEMO ONLY: change these two values to set your local administrator login.
export const DEMO_ADMIN_EMAIL = 'admin@ceyloncrowntea.lk';
export const DEMO_ADMIN_PASSWORD = 'CrownAdmin123!';

export const CONTACT = {
  phone: '011 2 986 789',
  phoneHref: 'tel:0112986789',
  whatsapp: '077 7 989 090',
  whatsappHref: 'https://wa.me/94777989090',
  email: 'info@ceyloncrowntea.lk',
  instagram: '@CeylonCrownTea',
  instagramHref: 'https://instagram.com/CeylonCrownTea'
};

export const DELIVERY_FEE = 450;
export const FREE_DELIVERY_FROM = 7500;

/** Illustrative wholesale volume discounts (Business Plan §8.2: discounts by order volume, not so wide they remove margin). */
export const WHOLESALE_TIERS = [
  { minPacks: 10, discount: 0.05, label: '10–49 packs' },
  { minPacks: 50, discount: 0.1, label: '50–99 packs' },
  { minPacks: 100, discount: 0.15, label: '100+ packs' }
];

export const img = (name: string) => `${import.meta.env.BASE_URL}images/${name}`;

export const seedProducts: Product[] = [
  {
    id: 'CC101', name: 'Crown Everyday Black Tea', category: 'Everyday Black Tea', badge: 'Best seller',
    description: 'Our core Ceylon black tea – selected from registered suppliers, quality-checked on arrival and neatly packed for the family teapot. Bright colour, full body and a familiar, comforting taste.',
    notes: 'Bright amber cup · full body · smooth finish. Ideal with milk or plain.',
    image: img('pack-250g.png'), stock: 140,
    sizes: [{ label: '100 g', price: 420 }, { label: '250 g', price: 980 }, { label: '500 g', price: 1850 }, { label: '1 kg', price: 3500 }]
  },
  {
    id: 'CC102', name: 'Crown Strong Morning Blend', category: 'Everyday Black Tea',
    description: 'A stronger, quick-brewing blend for the first cup of the day and for plain tea lovers. Documented blend recipe so every pack tastes the same.',
    notes: 'Strong · brisk · deep colour. Great as kahata (plain tea) or with milk.',
    image: img('pack-100g.png'), stock: 120,
    sizes: [{ label: '100 g', price: 450 }, { label: '250 g', price: 1050 }, { label: '500 g', price: 1990 }, { label: '1 kg', price: 3750 }]
  },
  {
    id: 'CC103', name: 'Crown Pekoe Leaf Tea', category: 'Premium & Specialty', badge: 'Premium',
    description: 'A larger-leaf grade for a slower, more aromatic brew. Introduced in small batches and refined using customer tasting feedback.',
    notes: 'Aromatic · mellow · lighter body. Best enjoyed without milk.',
    image: img('pack-500g.png'), stock: 45,
    sizes: [{ label: '100 g', price: 690 }, { label: '250 g', price: 1590 }]
  },
  {
    id: 'CC104', name: 'Highland Reserve – Limited Batch', category: 'Premium & Specialty', badge: 'Limited batch',
    description: 'A specialty limited batch selected for its character. Each batch is recorded with its supplier and date for full traceability.',
    notes: 'Fragrant · lively · clean finish. Quantities are limited per batch.',
    image: img('hero-tea-cup.jpg'), stock: 20,
    sizes: [{ label: '100 g', price: 890 }, { label: '250 g', price: 2150 }]
  },
  {
    id: 'CC105', name: 'Café & Office Bulk Pack', category: 'Bulk Supply', badge: 'For businesses',
    description: 'Larger packs for cafés, offices and restaurants that need consistent taste and dependable restocking. Ask about recurring supply arrangements.',
    notes: 'Same everyday blend in economical larger packs.',
    image: img('pack-1kg.png'), stock: 60,
    sizes: [{ label: '1 kg', price: 3300 }, { label: '2 kg', price: 6400 }]
  },
  {
    id: 'CC106', name: 'Hospitality Supply Pack', category: 'Bulk Supply',
    description: 'A 5 kg supply pack for hotels, guest houses and catering. Recorded batch codes and dependable delivery for busy kitchens.',
    notes: 'Designed for high-volume brewing.',
    image: img('loose-leaf.jpg'), stock: 25,
    sizes: [{ label: '5 kg', price: 15500 }]
  },
  {
    id: 'CC107', name: 'Crown Gift Collection', category: 'Gift Packs', badge: 'Seasonal',
    description: 'A gift-ready box of Ceylon Crown teas – a thoughtful present for family, friends and visitors from abroad.',
    notes: 'Everyday Black Tea and Pekoe Leaf Tea in an attractive gift box.',
    image: img('gift-collection.jpg'), stock: 30,
    sizes: [{ label: '2 × 100 g box', price: 1650 }, { label: '4 × 100 g box', price: 2950 }]
  },
  {
    id: 'CC108', name: 'Corporate Gift Pack', category: 'Gift Packs',
    description: 'Ten gift boxes for corporate occasions, staff appreciation and client gifts. Larger quantities available on request.',
    notes: 'Ask us about corporate quantities and delivery dates.',
    image: img('hero-packs.jpg'), stock: 12,
    sizes: [{ label: '10 gift boxes', price: 15900 }]
  }
];

export const defaultCategories = ['All', 'Everyday Black Tea', 'Premium & Specialty', 'Bulk Supply', 'Gift Packs'];

export const seedBatches: Batch[] = [
  { id: 'B-2026-001', date: '2026-11-18', supplier: 'Registered Supplier A (sample)', grade: 'BOPF', quantityKg: 250, status: 'Blended / packed', notes: 'Colour, aroma and moisture checks passed.' },
  { id: 'B-2026-002', date: '2026-11-29', supplier: 'Registered Supplier B (sample)', grade: 'Pekoe', quantityKg: 80, status: 'Quality checked', notes: 'Awaiting packing schedule.' }
];

export const money = (n: number) => new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', maximumFractionDigits: 0 }).format(n);

export function read<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
}
export function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable – demo continues in memory */ }
}
export function remove(key: string) {
  try { localStorage.removeItem(key); } catch { /* ignore */ }
}

export async function passwordHash(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export const homeFor = (role: Role) => (role === 'admin' ? '/admin' : role === 'wholesale' ? '/wholesale' : '/shop');

export function wholesaleDiscount(totalPacks: number) {
  let d = 0;
  for (const t of WHOLESALE_TIERS) if (totalPacks >= t.minPacks) d = t.discount;
  return d;
}
