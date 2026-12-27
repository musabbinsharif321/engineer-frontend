import type { AppLanguage } from './types';

/**
 * Bidirectional display mapper for standard/fixed ERP domain values
 * (units, categories, customer types, payment methods, roles, statuses, common expenses).
 *
 * User-entered custom text NOT in this map is returned untouched (as-typed).
 */
const DOMAIN_PAIRS: Array<[string, string]> = [
  // Units
  ['পিস', 'Pcs'],
  ['পিচ', 'Pcs'],
  ['বস্তা', 'Bag'],
  ['ব্যাগ', 'Bag'],
  ['কেজি', 'Kg'],
  ['কিলোগ্রাম', 'Kg'],
  ['টন', 'Ton'],
  ['মেট্রিক টন', 'MT'],
  ['ফুট', 'Ft'],
  ['স্কয়ার ফুট', 'Sq Ft'],
  ['সিএফটি', 'CFT'],
  ['বান্ডিল', 'Bundle'],
  ['কয়েল', 'Coil'],
  ['কয়েল', 'Coil'],
  ['ড্রাম', 'Drum'],
  ['লিটার', 'Liter'],
  ['গজ', 'Yard'],
  ['বক্স', 'Box'],
  ['প্যাকেট', 'Packet'],
  ['সেট', 'Set'],
  ['জোড়া', 'Pair'],
  ['জোড়া', 'Pair'],
  ['ট্রিপ', 'Trip'],
  ['গাড়ি', 'Truck'],
  ['গাড়ি', 'Truck'],
  ['গ্রাম', 'Gram'],
  ['মিলি', 'ml'],
  ['ডজন', 'Dozen'],
  ['কার্টন', 'Carton'],
  ['মিটার', 'Meter'],

  // Standard Categories (Rod & Cement ERP)
  ['রড', 'Rod'],
  ['সিমেন্ট', 'Cement'],
  ['রিং', 'Ring'],
  ['বালু', 'Sand'],
  ['বালি', 'Sand'],
  ['পাথর', 'Stone'],
  ['ইট', 'Brick'],
  ['খোয়া', 'Brick Chips'],
  ['খোয়া', 'Brick Chips'],
  ['হার্ডওয়্যার', 'Hardware'],
  ['হার্ডওয়্যার', 'Hardware'],
  ['রঙ', 'Paint'],
  ['সব পণ্য', 'All Products'],
  ['সাধারণ পণ্য', 'General Product'],
  ['সাধারণ', 'General'],
  ['অন্যান্য', 'Others'],

  // Rod Sizes & Ring Gauges
  ['৮ মিলি', '8 mm'],
  ['১০ মিলি', '10 mm'],
  ['১২ মিলি', '12 mm'],
  ['১৬ মিলি', '16 mm'],
  ['২০ মিলি', '20 mm'],
  ['২২ মিলি', '22 mm'],
  ['২৫ মিলি', '25 mm'],
  ['৩২ মিলি', '32 mm'],
  ['৮ মিলি রিং', '8 mm Ring'],
  ['১০ মিলি রিং', '10 mm Ring'],
  ['সাইট মেইড', 'Site Made'],

  // Customer / Supply Types
  ['খুচরা গ্রাহক', 'Retail Customer'],
  ['পাইকারি গ্রাহক', 'Wholesale Customer'],
  ['ডিলার', 'Dealer'],
  ['ঠিকাদার', 'Contractor'],
  ['কর্পোরেট', 'Corporate'],
  ['ব্যক্তিগত', 'Individual'],
  ['সাধারণ গ্রাহক', 'Walk-in Customer'],
  ['নিয়মিত গ্রাহক', 'Regular Customer'],
  ['নিয়মিত গ্রাহক', 'Regular Customer'],

  // Payment Methods
  ['ক্যাশ', 'Cash'],
  ['নগদ', 'Cash'],
  ['ব্যাংক', 'Bank'],
  ['ব্যাংক ট্রান্সফার', 'Bank Transfer'],
  ['চেক', 'Cheque'],
  ['মোবাইল ব্যাংকিং', 'Mobile Banking'],
  ['বিকাশ', 'bKash'],
  ['রকেট', 'Rocket'],
  ['উপায়', 'Upay'],
  ['উপায়', 'Upay'],
  ['বাকি', 'Due'],
  ['আংশিক', 'Partial'],
  ['স্প্লিট', 'Split'],

  // Common Expense Categories
  ['সব খরচ', 'All Expenses'],
  ['সাধারণ খরচ', 'General Expense'],
  ['গাড়ি ভাড়া', 'Transport Cost'],
  ['গাড়ি ভাড়া', 'Transport Cost'],
  ['পরিবহন খরচ', 'Transport Cost'],
  ['লেবার খরচ', 'Labor Cost'],
  ['লোডিং চার্জ', 'Loading Charge'],
  ['দোকান ভাড়া', 'Shop Rent'],
  ['দোকান ভাড়া', 'Shop Rent'],
  ['বিদ্যুৎ বিল', 'Electricity Bill'],
  ['পানি বিল', 'Water Bill'],
  ['স্টাফ বেতন', 'Staff Salary'],
  ['কর্মচারী বেতন', 'Staff Salary'],
  ['আপ্যায়ন', 'Refreshment'],
  ['আপ্যায়ন', 'Refreshment'],
  ['চা/নাস্তা আপ্যায়ন', 'Tea & Snacks'],
  ['চা/নাস্তা আপ্যায়ন', 'Tea & Snacks'],
  ['রক্ষণাবেক্ষণ', 'Maintenance'],
  ['মেরামত খরচ', 'Repair Expense'],
  ['ইন্টারনেট বিল', 'Internet Bill'],
  ['মোবাইল বিল', 'Mobile Bill'],
  ['অন্যান্য খরচ', 'Other Expense'],
  ['পরিচালন ব্যয়', 'Operating Expense'],
  ['পরিচালন ব্যয়', 'Operating Expense'],
  ['পরিবহন ও গাড়ি ভাড়া', 'Transport & Freight'],
  ['পরিবহন ও গাড়ি ভাড়া', 'Transport & Freight'],
  ['লেবার ও আনলোডিং খরচ', 'Labor & Unloading Cost'],

  // Payment / Expense Statuses
  ['পরিশোধিত', 'Paid'],
  ['বকেয়া', 'Due'],
  ['বকেয়া', 'Due'],

  // Country & Common Divisions
  ['বাংলাদেশ', 'Bangladesh'],
  ['ঢাকা', 'Dhaka'],
  ['চট্টগ্রাম', 'Chattogram'],
  ['রাজশাহী', 'Rajshahi'],
  ['খুলনা', 'Khulna'],
  ['বরিশাল', 'Barishal'],
  ['সিলেট', 'Sylhet'],
  ['রংপুর', 'Rangpur'],
  ['ময়মনসিংহ', 'Mymensingh'],
  ['ময়মনসিংহ', 'Mymensingh'],
];

// Code-keyed lookups (e.g. backend enum values)
const CODE_LABELS: Record<string, { bn: string; en: string }> = {
  // Payment methods
  cash: { bn: 'ক্যাশ', en: 'Cash' },
  bank: { bn: 'ব্যাংক', en: 'Bank' },
  cheque: { bn: 'চেক', en: 'Cheque' },
  mobile_banking: { bn: 'মোবাইল ব্যাংকিং', en: 'Mobile Banking' },
  split: { bn: 'স্প্লিট', en: 'Split' },

  // Transaction types
  opening_stock: { bn: 'প্রারম্ভিক স্টক', en: 'Opening Stock' },
  sale: { bn: 'বিক্রয়', en: 'Sale' },
  purchase: { bn: 'ক্রয়', en: 'Purchase' },
  sale_return: { bn: 'বিক্রয় রিটার্ন', en: 'Sales Return' },
  purchase_return: { bn: 'ক্রয় রিটার্ন', en: 'Purchase Return' },
  payment_in: { bn: 'পেমেন্ট গ্রহণ', en: 'Payment In' },
  payment_out: { bn: 'পেমেন্ট প্রদান', en: 'Payment Out' },
  loan_in: { bn: 'লোন গ্রহণ', en: 'Loan In' },

  // Statuses
  completed: { bn: 'সম্পন্ন', en: 'Completed' },
  pending: { bn: 'পেন্ডিং', en: 'Pending' },
  cleared: { bn: 'ক্লিয়ার্ড', en: 'Cleared' },
  bounced: { bn: 'বাউন্সড', en: 'Bounced' },
  cancelled: { bn: 'বাতিল', en: 'Cancelled' },
  paid: { bn: 'পরিশোধিত', en: 'Paid' },
  partial: { bn: 'আংশিক', en: 'Partial' },
  due: { bn: 'বাকি', en: 'Due' },
  active: { bn: 'সক্রিয়', en: 'Active' },
  inactive: { bn: 'নিষ্ক্রিয়', en: 'Inactive' },

  // Plans
  trial: { bn: 'ফ্রি ট্রায়াল', en: 'Free Trial' },
  monthly: { bn: 'মাসিক', en: 'Monthly' },
  yearly: { bn: 'বাৎসরিক', en: 'Yearly' },
  lifetime: { bn: 'লাইফটাইম', en: 'Lifetime' },

  // Roles
  developer: { bn: 'ডেভেলপার', en: 'Developer' },
  admin: { bn: 'অ্যাডমিন', en: 'Admin' },
  manager: { bn: 'ম্যানেজার', en: 'Manager' },
  staff: { bn: 'স্টাফ', en: 'Staff' },
  viewer: { bn: 'ভিউয়ার', en: 'Viewer' },
  customer: { bn: 'গ্রাহক', en: 'Customer' },
  engineer: { bn: 'ইঞ্জিনিয়ার', en: 'Engineer' },

  // Party types
  supplier: { bn: 'সাপ্লায়ার', en: 'Supplier' },
  partner: { bn: 'পার্টনার', en: 'Partner' },
  both: { bn: 'উভয়', en: 'Both' },
};

const BN_TO_EN = new Map<string, string>();
const EN_TO_BN = new Map<string, string>();

for (const [bnVal, enVal] of DOMAIN_PAIRS) {
  BN_TO_EN.set(bnVal.trim().toLowerCase(), enVal);
  if (!EN_TO_BN.has(enVal.trim().toLowerCase())) {
    EN_TO_BN.set(enVal.trim().toLowerCase(), bnVal);
  }
}

/**
 * Translates a known ERP domain value (unit, category, status, payment method, role, etc.)
 * into the target language. Returns unknown/user-typed values unchanged.
 */
export function translateDomainValue(
  value: string | null | undefined,
  lang: AppLanguage
): string {
  if (!value) return '';
  const trimmed = String(value).trim();
  if (!trimmed) return '';

  const lower = trimmed.toLowerCase();

  // 1. Check backend enum codes first
  if (CODE_LABELS[lower]) {
    return CODE_LABELS[lower][lang];
  }

  // 2. Check standard domain pairs
  if (lang === 'en') {
    return BN_TO_EN.get(lower) || trimmed;
  }
  return EN_TO_BN.get(lower) || trimmed;
}

export function getRoleBadgeLabel(role: string | null | undefined, lang: AppLanguage): string {
  const r = (role || 'staff').toLowerCase();
  const badges: Record<string, { bn: string; en: string }> = {
    developer: {
      bn: '🛠️ ডেভেলপার (সর্বোচ্চ ক্ষমতা)',
      en: '🛠️ Developer (Full Access)',
    },
    admin: {
      bn: '👑 অ্যাডমিন (সকল ক্ষমতা)',
      en: '👑 Admin (Full Shop Access)',
    },
    manager: {
      bn: '💼 ম্যানেজার (বিক্রয় ও লেনদেন এন্ট্রি)',
      en: '💼 Manager (Sales & Transactions)',
    },
    staff: {
      bn: '👔 স্টাফ (শুধুমাত্র দেখার অনুমতি)',
      en: '👔 Staff (View Only)',
    },
    viewer: {
      bn: '👁️ ভিউয়ার (শুধুমাত্র দেখার অনুমতি)',
      en: '👁️ Viewer (Read Only)',
    },
    customer: {
      bn: '👤 গ্রাহক (কাস্টমার পোর্টাল)',
      en: '👤 Customer (Customer Portal)',
    },
    engineer: {
      bn: '👷 ইঞ্জিনিয়ার (ইঞ্জিনিয়ার পোর্টাল)',
      en: '👷 Engineer (Engineer Portal)',
    },
  };
  return badges[r]?.[lang] || translateDomainValue(r, lang);
}

export const DEFAULT_EXPENSE_CATEGORY = 'সাধারণ খরচ';
export const DEFAULT_FIRST_EXPENSE_CATEGORY = 'বিদ্যুৎ বিল';

export const STANDARD_EXPENSE_CATEGORY_KEYS = {
  all: 'সব খরচ',
  electricity: 'বিদ্যুৎ বিল',
  water: 'পানি বিল',
  internet: 'ইন্টারনেট বিল',
  mobile: 'মোবাইল বিল',
  shopRent: 'দোকান ভাড়া',
  staffSalary: 'কর্মচারী বেতন',
  transport: 'পরিবহন খরচ',
  repair: 'মেরামত খরচ',
  refreshment: 'চা/নাস্তা আপ্যায়ন',
  general: 'সাধারণ খরচ',
  other: 'অন্যান্য খরচ',
} as const;
