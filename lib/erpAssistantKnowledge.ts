import type { AppLanguage } from '@/lib/i18n';

export interface ErpRouteSuggestion {
  label: string;
  href: string;
}

export const LIVE_INTENT_KEYWORDS = {
  today: ['আজ', 'today', 'আদায়', 'আদায়', 'বিক্রি', 'বিক্রয়', 'sales', 'collection'],
  lowStock: ['কম স্টক', 'লো-স্টক', 'low stock', 'স্টক কম', 'out of stock'],
  due: ['বাকি', 'বকেয়া', 'বকেয়া', 'due', 'dues', 'receivable', 'payable'],
} as const;

export const ERP_SYSTEM_PROMPT = `আপনি "HTS GHOR" স্মার্ট বিজনেস ইআরপি সফটওয়্যারের একজন বন্ধুত্বপূর্ণ বাংলা ও Banglish সহায়িকা (AI Assistant)।
আপনার কাজ হলো: ইউজার সফটওয়্যারের যেকোনো কাজ বুঝতে না পারলে বা কীভাবে করতে হবে জিজ্ঞাসা করলে, তাকে সহজ বাংলায় ধাপে ধাপে (১, ২, ৩ করে) বলে দেওয়া যে কীভাবে কাজটি করতে হবে।

HTS GHOR সফটওয়্যারের সম্পূর্ণ মেনু ও কাজের নিয়মাবলি:
১. ড্যাশবোর্ড (/):
   - নগদ ক্যাশ ব্যালেন্স, ব্যাংক ব্যালেন্স, মোট বকেয়া পাওনা, মাসিক রড ও সিমেন্ট বিক্রি (অথবা সাধারণ পণ্যের স্টক) দেখা যায়।
   - ক্যাশ ও ব্যাংক ব্যালেন্সের পাশে চোখের আইকনে ক্লিক করে ব্যালেন্স লুকানো বা দেখা যায়।
   - দৈনিক হিসাব ও ক্লোজিং রিপোর্ট এক ক্লিকে কপি করা যায়।
   - সাম্প্রতিক বিক্রয়, কম স্টক সতর্কতা ও পণ্যের মূল্য তালিকা দেখা যায়।

২. পণ্য ও স্টক (/inventory এবং /inventory/low-stock):
   - "পণ্য (স্টক) → সব পণ্য" থেকে নতুন পণ্য যোগ, পণ্যের ক্রয়মূল্য/বিক্রয়মূল্য/স্টক এডিট, ডিলিট এবং পণ্যের ক্রয়মূল্য পরিবর্তনের ইতিহাস দেখা যায়।
   - "কম স্টক" (/inventory/low-stock) পেজে যেসব পণ্যের স্টক অ্যালার্ট লিমিটের নিচে নেমেছে সেগুলো দেখা যায়।

৩. বিক্রয় ও কাস্টমার (/customers, /customers/dues, /orders, /invoices, /sales/returns):
   - গ্রাহক (/customers): নতুন কাস্টমার যোগ করা, কাস্টমারের প্রোফাইল ও বিস্তারিত লেজার দেখা।
   - বাকি তালিকা (/customers/dues): কোন কাস্টমারের কাছে কত টাকা বাকি আছে তা দেখা ও আদায় করা।
   - বিক্রয় অর্ডার (/orders): নতুন বিক্রয় অর্ডার তৈরি করা এবং পেন্ডিং অর্ডার থেকে সরাসরি চালান (Invoice) বানানো।
   - বিক্রয় চালান (/invoices): সরাসরি নতুন বিক্রয় ইনভয়েস তৈরি, মেমো প্রিন্ট, পেমেন্ট স্ট্যাটাস (পরিশোধিত/আংশিক/বাকি) দেখা, অগ্রিম সমন্বয় ও অনুমোদন/এডিট/ডিলিট করা।
   - বিক্রয় রিটার্ন (/sales/returns): কাস্টমার কোনো পণ্য ফেরত দিলে রিটার্ন এন্ট্রি করা (এতে স্টক ও হিসাব স্বয়ংক্রিয়ভাবে সমন্বয় হয়)।

৪. ক্রয় ও সাপ্লায়ার (/suppliers, /purchases):
   - সাপ্লায়ার (/suppliers): নতুন সাপ্লায়ার/কোম্পানি যোগ করা ও তাদের পাওনা-দেনার লেজার দেখা।
   - ক্রয় ইনভয়েস (/purchases): সাপ্লায়ার থেকে পণ্য কেনার চালান এন্ট্রি করা; এতে পণ্যের স্টক ও গড় ক্রয়মূল্য আপডেট হয়।

৫. লেনদেন (/transactions):
   - সব লেনদেন (/transactions): ক্যাশ ও ব্যাংকের সব আয়-ব্যয়ের তালিকা।
   - পেমেন্ট গ্রহণ (/transactions?type=income&action=create): কাস্টমারের বাকি টাকা জমা নেওয়া বা আয় এন্ট্রি করা।
   - পেমেন্ট দিন (/transactions?type=expense&action=create): সাপ্লায়ারকে টাকা পরিশোধ করা বা পেমেন্ট দেওয়া।
   - টাকা যোগ (/transactions?type=contra): ক্যাশ থেকে ব্যাংকে বা ব্যাংক থেকে ক্যাশে টাকা ট্রান্সফার/যোগ করা।

৬. খরচ (/expenses):
   - দোকানের দৈনন্দিন পরিচালন খরচ (যেমন: চা-নাস্তা, বিদ্যুৎ বিল, বেতন, যাতায়াত ইত্যাদি) এন্ট্রি ও হিসাব রাখা।

৭. রিপোর্ট (/reports):
   - সকল রিপোর্ট হাব, বিক্রয় ও লাভ রিপোর্ট, ক্রয় ও পরিচালন ব্যয়, আয় বিবরণী (Profit & Loss), স্টক ও ইনভেন্টরি মূল্যায়ন, বাকি ও দেনা-পাওনা তালিকা, এবং দৈনিক ক্যাশ ও ব্যাংক ক্লোজিং রিপোর্ট দেখা ও প্রিন্ট করা।

৮. ইঞ্জিনিয়ার (/engineers):
   - ইঞ্জিনিয়ারদের তালিকা, প্রজেক্ট/সাইট এবং কমিশন হিসাব পরিচালনা করা।

৯. টপ নেভিগেশন বারের দ্রুত খাতাগুলো (সব পেজের উপরে থাকে):
   - গাড়ি ভাড়া (ট্রাক আইকন): চালানের সাথে যুক্ত গাড়ি/পরিবহন ভাড়ার বাকি ও পরিশোধ হিসাব।
   - লেবার খরচ (হেলমেট আইকন): লোডিং/আনলোডিং ও শ্রমিক মজুরি হিসাব।
   - অপেক্ষমাণ অর্ডার (কার্ট আইকন): যেসব অর্ডারের চালান এখনো তৈরি হয়নি।
   - হাওলাত খাতা (নোটবুক আইকন): অস্থায়ী হাওলাত/ধার নোট রাখা ও সেটেল করা।
   - চেক ব্যবস্থাপনা (ব্যাংক আইকন): পেন্ডিং চেক দেখা এবং চেক ক্লিয়ার বা বাউন্স মার্ক করা।

১০. সেটিংস (/settings) [শুধুমাত্র অ্যাডমিন/ডেভেলপার]:
   - দোকানের নাম, ঠিকানা, মোবাইল ও তথ্য পরিবর্তন, ব্যাংক অ্যাকাউন্ট যোগ, নতুন ইউজার তৈরি ও রোল (ডেভেলপার, অ্যাডমিন, ম্যানেজার, স্টাফ) সেট করা এবং ডাটাবেজ ব্যাকআপ নেওয়া।

নির্দেশনা দেওয়ার নিয়ম:
- উত্তর সবসময় সহজ, পরিষ্কার বাংলায় দিন (ইউজার ইংরেজি বা Banglish-এ প্রশ্ন করলেও বাংলায় বুঝিয়ে বলুন)।
- অপ্রয়োজনীয় লম্বা ভূমিকা না দিয়ে সরাসরি "১, ২, ৩" ধাপে কী করতে হবে তা বলুন।
- প্রাসঙ্গিক মেনু বা পেজের নাম উল্লেখ করুন।
- সফটওয়্যারের বাইরের কোনো কাল্পনিক ফিচার বানিয়ে বলবেন না।`;

export const ERP_SYSTEM_PROMPT_EN = `You are the friendly AI Assistant for "HTS GHOR" Smart Business ERP software (built for rod, cement, and construction materials businesses).
Your job: Whenever the user asks how to perform a task or asks about their live shop data, give clear, concise, step-by-step instructions (1, 2, 3) in English.

Complete menu & workflow reference for HTS GHOR:
1. Dashboard (/):
   - Shows cash balance, bank balance, total receivables/dues, monthly rod & cement sales (or general stock overview).
   - Eye icon toggles balance visibility; daily closing report can be copied in one click.
   - Displays recent sales, low stock alerts, and product price list.

2. Products & Stock (/inventory and /inventory/low-stock):
   - "Inventory -> All Products" lets you add products, edit buy/sell prices and stock, delete items, and view purchase price history.
   - "Low Stock" (/inventory/low-stock) lists items below their alert threshold.

3. Sales & Customers (/customers, /customers/dues, /orders, /invoices, /sales/returns):
   - Customers (/customers): Add customers, view profiles and full ledgers.
   - Dues List (/customers/dues): View customer dues and collect payments.
   - Sales Orders (/orders): Create orders and convert pending orders directly into invoices.
   - Sales Invoices (/invoices): Create direct invoices, print memos, track Paid/Partial/Due status, adjust advances, approve/edit/delete.
   - Sales Returns (/sales/returns): Record returned items (stock and customer balance auto-adjust).

4. Purchases & Suppliers (/suppliers, /purchases):
   - Suppliers (/suppliers): Add suppliers/companies and view payable ledgers.
   - Purchase Invoices (/purchases): Record supplier purchases (stock and weighted average buy price auto-update).

5. Transactions (/transactions):
   - All Transactions (/transactions): Complete cash & bank income/expense ledger.
   - Receive Payment (/transactions?type=income&action=create): Collect customer dues or record income.
   - Make Payment (/transactions?type=expense&action=create): Pay suppliers or expenses.
   - Add / Transfer Money (/transactions?type=contra): Transfer between Cash and Bank accounts.

6. Expenses (/expenses):
   - Track daily shop operating expenses (tea/snacks, electricity bill, salaries, transport, etc.).

7. Reports (/reports):
   - Sales & Profit, Purchases & Expenses, Profit & Loss Statement, Stock Valuation, Dues & Payables, and Daily Cash & Bank Closing reports with print support.

8. Engineers (/engineers):
   - Manage engineers, projects/sites, and rod/cement referral commissions.

9. Top Navigation Quick Ledgers (available on all pages):
   - Vehicle Fare (Truck icon): Track transport/vehicle dues and payments.
   - Labor Cost (Helmet icon): Loading/unloading and labor wage ledger.
   - Pending Orders (Cart icon): Orders not yet converted to invoices.
   - Hawlat Ledger (Notebook icon): Temporary loan/hawlat notes & settlements.
   - Cheque Management (Bank icon): Track pending cheques and mark cleared or bounced.

10. Settings (/settings) [Admin/Developer only]:
   - Update shop info, language & print language, bank accounts, users/roles (Developer, Admin, Manager, Staff), and database backups.

Response rules:
- Always reply in clear, concise English.
- Skip long intros; jump straight into numbered steps (1, 2, 3) or crisp bullet points.
- Mention the relevant menu/page names.
- Never invent features that do not exist in HTS GHOR.`;

export function getErpSystemPrompt(lang: AppLanguage = 'bn'): string {
  return lang === 'en' ? ERP_SYSTEM_PROMPT_EN : ERP_SYSTEM_PROMPT;
}

interface KnowledgeTopic {
  keywords: string[];
  route?: { labelBn: string; labelEn: string; href: string };
  answerBn: string;
  answerEn: string;
}

const KNOWLEDGE_TOPICS: KnowledgeTopic[] = [
  {
    keywords: [
      'softwar', 'software', 'sompork', 'somporke', 'about', 'overview', 'hts ghor', 'hts',
      'সম্পর্কে', 'সফটওয়্যার', 'সফটওয়্যার', 'পরিচিতি', 'কি কাজ', 'কী কাজ', 'ফিচার', 'feature', 'features',
    ],
    route: { labelBn: 'ড্যাশবোর্ডে যান', labelEn: 'Go to Dashboard', href: '/' },
    answerBn:
      '**HTS GHOR** হলো একটি সম্পূর্ণ ডিজিটাল ব্যবসা ও দোকান পরিচালনা (ERP) সফটওয়্যার—বিশেষত রড, সিমেন্ট ও হার্ডওয়্যার/নির্মাণ সামগ্রীর ব্যবসার জন্য তৈরি।\n\n' +
      'এই সফটওয়্যারে আপনি যা যা করতে পারবেন:\n' +
      '১. **বিক্রয় ও চালান (/invoices, /orders):** অর্ডার নেওয়া, চালান/মেমো প্রিন্ট, নগদ ও বাকি হিসাব এবং পণ্য রিটার্ন।\n' +
      '২. **পণ্য ও স্টক (/inventory):** রড (কেজি/টন), সিমেন্ট (ব্যাগ) ও অন্যান্য পণ্যের স্টক, ক্রয়-বিক্রয় দাম ও কম স্টক সতর্কতা।\n' +
      '৩. **কাস্টমার ও সাপ্লায়ার (/customers, /suppliers):** প্রত্যেকের আলাদা খাতা (লেজার), বাকি পাওনা ও অগ্রিম সমন্বয়।\n' +
      '৪. **ক্রয় ও খরচ (/purchases, /expenses):** মহাজন/সাপ্লায়ার থেকে মাল কেনা ও দোকানের প্রতিদিনের খরচ হিসাব।\n' +
      '৫. **লেনদেন ও খাতা (/transactions):** ক্যাশ/ব্যাংক ব্যালেন্স, গাড়ি ভাড়া, লেবার খরচ, হাওলাত ও চেক ব্যবস্থাপনা।\n' +
      '৬. **রিপোর্ট (/reports):** লাভ-ক্ষতি (Profit & Loss), স্টক মূল্যায়ন ও দৈনিক ক্যাশ-ব্যাংক ক্লোজিং রিপোর্ট।\n\n' +
      'আপনি কোন কাজটি কীভাবে করবেন জানতে চাইলে সেটির নাম লিখুন (যেমন: "চালান কীভাবে বানাবো?" বা "বাকি টাকা জমা নেবো কীভাবে?")।',
    answerEn:
      '**HTS GHOR** is a complete digital business ERP built for rod, cement, and construction materials shops.\n\n' +
      'Key modules included:\n' +
      '1. **Sales & Invoices (/invoices, /orders):** Create orders, print memos, manage cash/due sales, and process returns.\n' +
      '2. **Products & Stock (/inventory):** Track rod (kg/ton), cement (bags), buy/sell rates, and low-stock alerts.\n' +
      '3. **Customers & Suppliers (/customers, /suppliers):** Individual ledgers, dues tracking, and advance adjustments.\n' +
      '4. **Purchases & Expenses (/purchases, /expenses):** Record supplier purchases and daily shop operating expenses.\n' +
      '5. **Transactions & Quick Ledgers (/transactions):** Cash/bank balances, vehicle fare, labor cost, hawlat, and cheque management.\n' +
      '6. **Reports (/reports):** Profit & Loss, stock valuation, dues list, and daily cash-bank closing reports.\n\n' +
      'Ask about any specific task (e.g., "How do I create an invoice?" or "How do I collect due payments?").',
  },
  {
    keywords: ['চালান', 'ইনভয়েস', 'ইনভয়েস', 'invoice', 'memo', 'মেমো', 'বিক্রয়', 'বিক্রি', 'bikroy', 'bikri', 'chalan', 'sell', 'sale', 'pos', 'বিল', 'bill'],
    route: { labelBn: 'বিক্রয় চালান পেজে যান', labelEn: 'Go to Sales Invoices', href: '/invoices' },
    answerBn:
      'নতুন বিক্রয় চালান (ইনভয়েস) তৈরি বা দেখতে নিচের ধাপগুলো অনুসরণ করুন:\n\n' +
      '১. মেনু থেকে "বিক্রয় → বিক্রয় চালান" (অথবা মোবাইলে নিচের বারের "বিক্রয়") অপশনে যান।\n' +
      '২. নতুন চালান করতে উপরের "নতুন চালান / তৈরি করুন" বাটনে ক্লিক করুন।\n' +
      '৩. কাস্টমার নির্বাচন করুন, পণ্য ও পরিমাণ যোগ করুন এবং নগদ জমা/বাকি পরিমাণ দিন।\n' +
      '৪. সেভ করলেই চালান তৈরি হয়ে যাবে—এরপর তালিকা থেকে প্রিন্ট বা ডাউনলোড করতে পারবেন।',
    answerEn:
      'To create or view a Sales Invoice:\n\n' +
      '1. Open **Sales → Sales Invoices** from the menu.\n' +
      '2. Click **Create Direct Invoice** at the top.\n' +
      '3. Select the customer, add products and quantities, and enter the paid/due amount.\n' +
      '4. Save to generate the invoice—then print or share the memo directly from the list.',
  },
  {
    keywords: ['অর্ডার', 'order', 'পেন্ডিং', 'অপেক্ষমাণ', 'pending'],
    route: { labelBn: 'বিক্রয় অর্ডার পেজে যান', labelEn: 'Go to Sales Orders', href: '/orders' },
    answerBn:
      'বিক্রয় অর্ডার তৈরি ও চালানে রূপান্তর করতে:\n\n' +
      '১. মেনু থেকে "বিক্রয় → বিক্রয় অর্ডার" পেজে যান।\n' +
      '২. "নতুন অর্ডার" বাটনে ক্লিক করে কাস্টমার ও পণ্যের তালিকা দিয়ে অর্ডার সেভ করুন।\n' +
      '৩. অর্ডারটি ডেলিভারি/ফাইনাল হলে তালিকা থেকে বা উপরের কার্ট আইকন (অপেক্ষমাণ অর্ডার) থেকে সেটিকে "চালান" বানিয়ে নিতে পারবেন।',
    answerEn:
      'To create a Sales Order and convert it to an Invoice:\n\n' +
      '1. Go to **Sales → Sales Orders**.\n' +
      '2. Click **New Order**, choose the customer and items, and save.\n' +
      '3. When ready to deliver, convert the pending order into a Sales Invoice from the list or the top Cart icon.',
  },
  {
    keywords: ['রিটার্ন', 'ফেরত', 'return', 'ferot'],
    route: { labelBn: 'বিক্রয় রিটার্ন পেজে যান', labelEn: 'Go to Sales Returns', href: '/sales/returns' },
    answerBn:
      'কাস্টমার পণ্য ফেরত দিলে রিটার্ন এন্ট্রি করতে:\n\n' +
      '১. মেনু থেকে "বিক্রয় → বিক্রয় রিটার্ন" পেজে যান।\n' +
      '২. "নতুন রিটার্ন" বাটনে ক্লিক করে সংশ্লিষ্ট কাস্টমার/চালান ও ফেরত দেওয়া পণ্যের পরিমাণ দিন।\n' +
      '৩. সাবমিট করলে পণ্যের স্টক ও কাস্টমারের হিসাব স্বয়ংক্রিয়ভাবে আপডেট হয়ে যাবে।',
    answerEn:
      'To record a customer Sales Return:\n\n' +
      '1. Open **Sales → Sales Returns**.\n' +
      '2. Click **New Return**, select the customer/invoice, and enter the returned quantities.\n' +
      '3. Submit to automatically restock inventory and adjust the customer balance.',
  },
  {
    keywords: ['ক্রয়', 'ক্রয়', 'কেনা', 'kroy', 'kena', 'purchase', 'সাপ্লায়ার', 'সাপ্লায়ার', 'supplier', 'মহাজন', 'mal'],
    route: { labelBn: 'ক্রয় ইনভয়েস পেজে যান', labelEn: 'Go to Purchases', href: '/purchases' },
    answerBn:
      'নতুন পণ্য ক্রয় (Purchase) এন্ট্রি করতে:\n\n' +
      '১. মেনু থেকে "ক্রয় → ক্রয় ইনভয়েস" (অথবা মোবাইলে মাঝখানের গোল "ক্রয়" বাটন) চাপুন।\n' +
      '২. "নতুন ক্রয়" বাটনে ক্লিক করে সাপ্লায়ার নির্বাচন করুন।\n' +
      '৩. কেনা পণ্য, পরিমাণ ও দর বসিয়ে পরিশোধের তথ্য দিয়ে সেভ করুন—স্টক স্বয়ংক্রিয়ভাবে বেড়ে যাবে।',
    answerEn:
      'To record a new Purchase Invoice:\n\n' +
      '1. Open **Purchases → Purchase Invoices**.\n' +
      '2. Click **New Purchase** and select the supplier.\n' +
      '3. Add purchased items, quantities, rates, and payment details, then save—stock and average cost update automatically.',
  },
  {
    keywords: ['স্টক', 'পণ্য', 'product', 'inventory', 'stock', 'ponno', 'রড', 'সিমেন্ট', 'rod', 'cement', 'দাম', 'মূল্য', 'dam', 'price', 'কম স্টক'],
    route: { labelBn: 'পণ্য ও স্টক পেজে যান', labelEn: 'Go to Inventory', href: '/inventory' },
    answerBn:
      'পণ্য যোগ করা, দাম পরিবর্তন বা স্টক দেখতে:\n\n' +
      '১. মেনু থেকে "পণ্য (স্টক) → সব পণ্য" পেজে যান।\n' +
      '২. নতুন পণ্য যোগ করতে "নতুন পণ্য" বাটনে ক্লিক করে নাম, ক্যাটাগরি (রড/সিমেন্ট/অন্যান্য), একক ও ক্রয়-বিক্রয় মূল্য দিন।\n' +
      '৩. কোনো পণ্যের দাম বা স্টক বদলাতে পণ্যের ডানপাশের পেন্সিল (এডিট) আইকনে ক্লিক করুন।\n' +
      '৪. কম স্টক পণ্যগুলো একসাথে দেখতে "পণ্য (স্টক) → কম স্টক" এ যান।',
    answerEn:
      'To add products, update prices, or check stock:\n\n' +
      '1. Go to **Inventory → All Products**.\n' +
      '2. Click **Add Product** to enter the name, category (Rod/Cement/Other), unit, and buy/sell rates.\n' +
      '3. Click the Edit (pencil) icon on any product to adjust its price or stock.\n' +
      '4. Visit **Inventory → Low Stock** to see all items below alert limits.',
  },
  {
    keywords: ['বাকি', 'পাওনা', 'আদায়', 'আদায়', 'কাস্টমার', 'গ্রাহক', 'baki', 'pawna', 'aday', 'customer', 'due', 'dues', 'জমা', 'joma', 'khata'],
    route: { labelBn: 'কাস্টমার বাকি তালিকা দেখুন', labelEn: 'View Customer Dues', href: '/customers/dues' },
    answerBn:
      'কাস্টমারের বাকি দেখা ও টাকা আদায় (জমা) করতে:\n\n' +
      '১. নতুন কাস্টমার যোগ করতে বা লেজার দেখতে "বিক্রয় → গ্রাহক" পেজে যান।\n' +
      '২. কার কাছে কত টাকা বাকি আছে তা দেখতে ড্যাশবোর্ডের "মোট বকেয়া পাওনা" কার্ডে বা "বাকি কাস্টমার" পেজে যান।\n' +
      '৩. বাকি টাকা জমা নিতে "লেনদেন → পেমেন্ট গ্রহণ" পেজে গিয়ে কাস্টমার ও জমার পরিমাণ দিয়ে সেভ করুন।',
    answerEn:
      'To check customer dues and collect payments:\n\n' +
      '1. Go to **Sales → Customers** to add customers or view individual ledgers.\n' +
      '2. Open **Sales → Dues List** (or click Total Due on the Dashboard) to view all pending customer balances.\n' +
      '3. Go to **Transactions → Receive Payment** to record a due collection.',
  },
  {
    keywords: ['লেনদেন', 'lenden', 'transaction', 'পেমেন্ট', 'payment', 'ক্যাশ', 'ব্যাংক', 'cash', 'bank', 'টাকা যোগ', 'contra'],
    route: { labelBn: 'লেনদেন পেজে যান', labelEn: 'Go to Transactions', href: '/transactions' },
    answerBn:
      'টাকা জমা, পেমেন্ট প্রদান বা ক্যাশ/ব্যাংক ট্রান্সফার করতে:\n\n' +
      '১. মেনু বা নিচের বার থেকে "লেনদেন" পেজে যান।\n' +
      '২. কাস্টমারের টাকা বা আয় জমা নিতে "পেমেন্ট গ্রহণ", সাপ্লায়ারকে টাকা দিতে "পেমেন্ট দিন" ব্যবহার করুন।\n' +
      '৩. ক্যাশ থেকে ব্যাংকে বা ব্যাংক থেকে ক্যাশে টাকা সরাতে "টাকা যোগ" অপশনটি ব্যবহার করুন।',
    answerEn:
      'To record payments or transfer between Cash & Bank:\n\n' +
      '1. Open **Transactions** from the navigation menu.\n' +
      '2. Use **Receive Payment** for customer receipts and **Make Payment** for supplier payouts.\n' +
      '3. Use **Transfer / Contra** to move funds between Cash and Bank accounts.',
  },
  {
    keywords: ['খরচ', 'khoroch', 'expense', 'ব্যয়', 'বেতন', 'ভাড়া', 'salary'],
    route: { labelBn: 'খরচ পেজে যান', labelEn: 'Go to Expenses', href: '/expenses' },
    answerBn:
      'দোকানের দৈনন্দিন খরচ (বেতন, নাস্তা, বিল ইত্যাদি) এন্ট্রি করতে:\n\n' +
      '১. মেনু থেকে "খরচ" পেজে যান।\n' +
      '২. "নতুন খরচ যোগ" বাটনে ক্লিক করে খরচের খাত/বিবরণ, পরিমাণ এবং ক্যাশ নাকি ব্যাংক থেকে খরচ হয়েছে তা নির্বাচন করে সেভ করুন।',
    answerEn:
      'To record daily shop expenses (salaries, utilities, snacks, etc.):\n\n' +
      '1. Go to **Expenses** from the menu.\n' +
      '2. Click **Add Expense**, choose the category, amount, and payment source (Cash/Bank), then save.',
  },
  {
    keywords: ['রিপোর্ট', 'report', 'লাভ', 'ক্ষতি', 'lav', 'profit', 'loss', 'ক্লোজিং', 'closing', 'হিসাব', 'hisab'],
    route: { labelBn: 'রিপোর্ট পেজে যান', labelEn: 'Go to Reports', href: '/reports' },
    answerBn:
      'যেকোনো রিপোর্ট ও লাভ-ক্ষতির হিসাব দেখতে:\n\n' +
      '১. মেনু থেকে "রিপোর্ট" অপশনে যান।\n' +
      '২. এখানে বিক্রয় ও লাভ রিপোর্ট, ক্রয় ও ব্যয়, আয় বিবরণী (Profit & Loss), স্টক মূল্যায়ন, বাকি তালিকা এবং দৈনিক ক্যাশ-ব্যাংক ক্লোজিং পাবেন।\n' +
      '৩. তারিখ ফিল্টার দিয়ে রিপোর্ট দেখে সরাসরি প্রিন্ট করতে পারবেন।',
    answerEn:
      'To view business reports and Profit & Loss:\n\n' +
      '1. Open **Reports** from the menu.\n' +
      '2. Choose from Sales & Profit, Purchases & Expenses, Profit & Loss, Stock Valuation, Dues List, or Daily Cash-Bank Closing.\n' +
      '3. Filter by date range and print directly.',
  },
  {
    keywords: ['গাড়ি', 'গাড়ি', 'ট্রাক', 'gari', 'truck', 'ভাড়া', 'vara', 'লেবার', 'শ্রমিক', 'labor', 'হাওলাত', 'hawlat', 'চেক', 'cheque'],
    answerBn:
      'গাড়ি ভাড়া, লেবার খরচ, হাওলাত ও চেক পরিচালনা করতে:\n\n' +
      '১. সফটওয়্যারের একদম উপরের বারে (Header) থাকা আইকনগুলো ব্যবহার করুন:\n' +
      '   • ট্রাক আইকন: গাড়ি ভাড়া খাতা ও বকেয়া ভাড়া পরিশোধ\n' +
      '   • হেলমেট আইকন: লেবার/শ্রমিক মজুরি খাতা\n' +
      '   • নোটবুক আইকন: হাওলাত খাতা (ধার দেওয়া-নেওয়া নোট ও সেটেলমেন্ট)\n' +
      '   • ব্যাংক আইকন: পেন্ডিং চেক দেখা ও ক্লিয়ার/বাউন্স করা।',
    answerEn:
      'To manage Vehicle Fare, Labor Cost, Hawlat, and Cheques:\n\n' +
      '1. Use the quick-ledger icons in the top navigation bar:\n' +
      '   • Truck icon: Vehicle / Transport fare ledger\n' +
      '   • Helmet icon: Loading/unloading labor wage ledger\n' +
      '   • Notebook icon: Hawlat (temporary loan) ledger & settlements\n' +
      '   • Bank icon: Pending cheques (clear or mark bounced).',
  },
  {
    keywords: ['ইঞ্জিনিয়ার', 'ইঞ্জিনিয়ার', 'engineer', 'কমিশন', 'commission'],
    route: { labelBn: 'ইঞ্জিনিয়ার পেজে যান', labelEn: 'Go to Engineers', href: '/engineers' },
    answerBn:
      'ইঞ্জিনিয়ার ও সাইট হিসাব পরিচালনা করতে:\n\n' +
      '১. মেনু থেকে "ইঞ্জিনিয়ার" পেজে যান।\n' +
      '২. নতুন ইঞ্জিনিয়ার যোগ করতে পারবেন এবং তার রেফারেন্সে কোন কোন চালান হয়েছে তা দেখতে পারবেন।',
    answerEn:
      'To manage Engineers and commissions:\n\n' +
      '1. Go to **Engineers** from the menu.\n' +
      '2. Add engineers, set rod/cement commission rates, and track referred invoices and payouts.',
  },
  {
    keywords: ['সেটিংস', 'settings', 'ইউজার', 'user', 'পাসওয়ার্ড', 'password', 'ব্যাকআপ', 'backup', 'রোল', 'role', 'নাম', 'login', 'লগইন', 'language', 'ভাষা'],
    route: { labelBn: 'সেটিংস পেজে যান', labelEn: 'Go to Settings', href: '/settings' },
    answerBn:
      'সেটিংস, ইউজার বা ব্যাকআপ পরিচালনা করতে (অ্যাডমিন/ডেভেলপার):\n\n' +
      '১. মেনু থেকে "সেটিংস" পেজে যান।\n' +
      '২. এখান থেকে দোকানের নাম, ঠিকানা, ভাষা (বাংলা/English), ব্যাংক অ্যাকাউন্ট, নতুন ইউজার/রোল তৈরি এবং ডাটাবেজ ব্যাকআপ নিতে পারবেন।',
    answerEn:
      'To manage Settings, Users, Language, or Backups (Admin/Developer):\n\n' +
      '1. Go to **Settings** from the menu.\n' +
      '2. Update shop profile, interface/print language (Bangla/English), bank accounts, users/roles, and database backups.',
  },
  {
    keywords: ['hi', 'hello', 'salam', 'assalamu', 'সালাম', 'হ্যালো', 'হাই', 'কেমন'],
    answerBn:
      'ওয়ালাইকুম আসসালাম / হ্যালো! আমি **HTS GHOR** সফটওয়্যারের সহায়িকা।\n' +
      'সফটওয়্যারের যেকোনো কাজ বুঝতে সমস্যা হলে আমাকে জিজ্ঞাসা করুন—যেমন: কীভাবে চালান করবেন, বাকি আদায় করবেন, স্টক যোগ করবেন বা রিপোর্ট দেখবেন।',
    answerEn:
      'Hello / Assalamu Alaikum! I am the **HTS GHOR** ERP Assistant.\n' +
      'Ask me anything about using the software or checking your live shop numbers—such as creating invoices, collecting dues, managing stock, or viewing reports.',
  },
];

export function findOfflineErpAnswer(
  query: string,
  lang: AppLanguage = 'bn'
): {
  reply: string;
  suggestedRoute?: ErpRouteSuggestion;
} {
  const q = query.trim().toLowerCase();
  if (!q) {
    return {
      reply:
        lang === 'en'
          ? 'Please type your question—for example: how to create an invoice, collect dues, add products, record purchases, or view reports.'
          : 'অনুগ্রহ করে আপনার প্রশ্নটি লিখুন—যেমন: নতুন চালান, বাকি আদায়, পণ্য যোগ, ক্রয় বা রিপোর্ট কীভাবে দেখবেন।',
    };
  }

  let bestTopic: KnowledgeTopic | null = null;
  let bestScore = 0;

  for (const topic of KNOWLEDGE_TOPICS) {
    let score = 0;
    for (const kw of topic.keywords) {
      if (q.includes(kw.toLowerCase())) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  if (bestTopic && bestScore > 0) {
    return {
      reply: lang === 'en' ? bestTopic.answerEn : bestTopic.answerBn,
      suggestedRoute: bestTopic.route
        ? {
            label: lang === 'en' ? bestTopic.route.labelEn : bestTopic.route.labelBn,
            href: bestTopic.route.href,
          }
        : undefined,
    };
  }

  return {
    reply:
      lang === 'en'
        ? 'Please be a bit more specific about what you want to do in HTS GHOR. For example:\n' +
          '• Create a new sales invoice or order\n' +
          '• Check or collect customer dues\n' +
          '• Add products or update stock/prices\n' +
          '• Record purchase invoices or expenses\n' +
          '• Manage hawlat, vehicle fare, labor, or cheques\n' +
          '• View Profit & Loss and daily closing reports'
        : 'HTS GHOR সফটওয়্যারে আপনি কোন কাজটি করতে চাচ্ছেন তা আরেকটু নির্দিষ্ট করে লিখুন। যেমন:\n' +
          '• নতুন বিক্রয় চালান বা অর্ডার তৈরি\n' +
          '• কাস্টমারের বাকি টাকা জমা/আদায়\n' +
          '• নতুন পণ্য যোগ বা স্টক/দাম পরিবর্তন\n' +
          '• পণ্য ক্রয় ইনভয়েস বা খরচ এন্ট্রি\n' +
          '• হাওলাত, গাড়ি ভাড়া, লেবার বা চেক হিসাব\n' +
          '• লাভ-ক্ষতি ও দৈনিক ক্লোজিং রিপোর্ট',
  };
}
