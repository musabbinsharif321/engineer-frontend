# HTS GHOR — 100% Mobile-Friendly Redesign & Upgrade Plan (Zero PC Design Change)

> **Golden Rule:** PC / Desktop (`md:` >= 768px, `lg:` >= 1024px, `xl:` >= 1280px) design, table columns, spacing, sidebar, and `@media print` layouts MUST remain **100% unchanged**.  
> Mobile (`< 768px`) will get a **dedicated modern mobile-app visual design** (strictly scoped via `md:hidden` / `max-sm:` / base classes while preserving every existing `sm:`/`md:`/`lg:` PC class untouched).

---

## Mobile Visual & UX Redesign Standards (Applied Across Every Page)

1. **Compact App-Style KPI Strips (No Giant Clunky Top Cards):**
   - Replace tall, bulky mobile stat cards that eat the entire first viewport with a sleek **2×2 compact KPI grid** (or horizontal swipeable KPI strip) using `p-3 rounded-2xl`, subtle color-tinted icon badges, and crisp `text-base`–`text-lg font-black` `৳` values that never clip on `360px` screens.
2. **Clean Mobile Page Header & Action Bar:**
   - No ragged 2–3 row button wrapping. Show clean Title + prominent Primary CTA button, with secondary actions neatly grouped in a compact icon-chip row or overflow sheet.
3. **Smart Search + Quick Status Pills + Collapsible Filter Drawer:**
   - Show **Search Input + Filter toggle button (with active count badge)** + horizontal scrollable **Quick Status / Category Pills** (`no-scrollbar`) right at the top. Extra filters (Date Range, Party, Payment Method) expand smoothly on tap.
4. **Elevated Mobile App Cards (Replacing Wide Tables & Plain Flat Rows on `< md`):**
   - Separate elevated cards (`rounded-2xl bg-white border border-[#e8dfd0] shadow-2xs p-3.5`) with subtle status accent:
     - **Top Row:** `#ID` badge + Date on left, Status Pill + Bottom-Sheet Action trigger on right
     - **Middle Row:** Bold Party/Product Name + Phone/Site/Brand/Category mini-badges
     - **Bottom Tinted Summary Strip (`bg-[#faf8f5] rounded-xl px-3 py-2`):** Total / Paid / Due (or Stock / Buy / Sell) cleanly aligned + 1-tap Call / WhatsApp / Print / View actions
5. **Native Bottom-Sheet Modals, Action Menus & Date Pickers:**
   - Modals, 3-dot menus, and Bengali Date Pickers open as thumb-friendly **Bottom Sheets** (`rounded-t-3xl`, `>= 44px` touch targets, sticky header & footer, safe-area bottom padding) on mobile, while staying centered modals/popovers on PC.
6. **Sticky Mobile POS / Entry Checkout Bar:**
   - On Create/Edit Invoice, Purchase, Order, and Sales Return screens, pin a sleek **Sticky Bottom Summary & Save Bar** (`md:hidden`) above the bottom nav showing live Item Count, Grand Total, and Save CTA.
7. **Auto-Fit Mobile Print Memo Preview:**
   - Wrap all 5 A4 Print Memos + Stock Sheet preview in a `MobileMemoPreviewScaler` so mobile users see the full memo cleanly fitted to screen width (with 1-tap Zoom 100% / Fit toggle) without horizontal panning, leaving `@media print` and PC 100% untouched.

---

## 6-Phase Implementation Roadmap

### Phase 1 — Global & Shared Mobile UI Foundations
- `components/ui/dialog.tsx`: Mobile bottom-sheet layout (`max-sm:`) with safe-area bottom padding; PC centered dialog untouched.
- `components/TableRowActionMenu.tsx`: Mobile (`< 768px`) native Bottom Action Sheet with 48px touch rows + Cancel; PC floating portal dropdown untouched.
- `components/ui/BengaliDateRangePicker.tsx` & `BengaliDatePicker.tsx`: Mobile overlay sheet with `min-h-[40px]` day cells & `no-scrollbar` preset chips; PC popover untouched.
- `components/Shell.tsx`: Mobile cards for Hawlat drawer table (`L2091`), modal padding `p-4 sm:p-6`, `ErpAssistantWidget` clearance above sticky bars.
- `components/CascadingProductSelector.tsx`: Touch-friendly `>= 40px` chips/selects & clean wrapping on `360px`.
- Reusable `MobileMemoPreviewScaler` applied to `InvoiceMemo.tsx`, `PurchaseInvoiceMemo.tsx`, `PaymentVoucherMemo.tsx`, `PartyLedgerPrintMemo.tsx`, `ReturnInvoiceMemo.tsx`.

### Phase 2 — Detail View Modals & Import Modal (Currently 0 Mobile Cards)
- `components/SalesInvoiceDetailsView.tsx`
- `components/PurchaseInvoiceDetailsView.tsx`
- `components/SalesReturnDetailsView.tsx` (2 tables)
- `components/PaymentVoucherDetailsView.tsx`
- `components/DataImportModal.tsx`
- `components/portal/InvoiceReceiptModal.tsx`
- Add elevated `md:hidden` line-item cards, clean mobile summary strips, and thumb-friendly Print / WhatsApp / Edit / Close bars.

### Phase 3 — Core Sales, Purchases, Orders & Returns (POS & Transaction Flows)
- `app/invoices/page.tsx`: Compact mobile KPI strip, clean header, collapsible filter + quick status pills, elevated invoice cards, mobile card for 3rd table (`L4491`), POS sticky bottom checkout bar, modal padding `p-4 sm:p-6`.
- `app/purchases/page.tsx`: Compact KPI strip, collapsible filter, elevated purchase cards, mobile purchase entry + sticky bottom save bar.
- `app/orders/page.tsx`: Missing 4th table mobile cards, fix `w-[500px]` & bare `grid-cols-5`, collapsible filter, elevated order cards with quick convert/status actions, sticky total bar.
- `app/sales/returns/page.tsx`: Missing 3rd table mobile cards, fix unwrapped flex headers & bare `grid-cols-3`, elevated return cards, sticky save bar.

### Phase 4 — Inventory, Transactions, Expenses & Loading Charges
- `app/inventory/page.tsx` & `app/inventory/low-stock/page.tsx`: Missing stock-history table (`L1814`) mobile cards, compact KPI strip, collapsible filter + horizontal category pills, elevated product cards with quick stock adjust, 6 modals `p-4 sm:p-6`.
- `app/transactions/page.tsx`: Mobile-scaled Cash/Bank balance cards (`text-xl sm:text-3xl`), collapsible filter, elevated transaction cards for both tables, clean Payment In / Out / Bank Transfer mobile sheets.
- `app/expenses/page.tsx`: Add `lg:hidden` horizontal scrollable Category Pill Strip at top + hide tall vertical sidebar on mobile (`hidden lg:block`), clean header button layout, elevated expense cards, 4 modals upgraded.
- `app/loading-charges/page.tsx`: Compact header, filter, elevated mobile cards, 2 modals polished.

### Phase 5 — Parties (Customers, Suppliers, Engineers), Dues & Portals
- `components/PartyManagementPage.tsx` (`/customers`, `/suppliers`, `/engineers`): Collapsible filter, fix `grid-cols-3` & `min-w-[240px]`, elevated party cards with Due/Advance pill + 1-tap Call / WhatsApp / Payment / Profile buttons.
- `components/PartyProfilePage.tsx` (`/customers/[id]`, `/suppliers/[id]`, `/engineers/[id]`): Compact mobile profile hero card, horizontal scrollable tab strip (`no-scrollbar`), elevated mobile cards for all 3 tables, modal polish.
- `app/customers/dues/page.tsx`: Missing 3rd table mobile cards + 1-tap Collect Due & WhatsApp Reminder buttons on cards.
- `components/portal/CustomerPortalView.tsx`, `EngineerPortalView.tsx`, `app/portal/page.tsx`: Missing 2nd table mobile cards in `CustomerPortalView`, fix bare `grid-cols-3`/`grid-cols-4`.

### Phase 6 — Reports, Stock Sheet, Settings, Subscription & Super Admin
- `app/reports/page.tsx`: Fix bare `w-64`, horizontal scrollable report tabs (`no-scrollbar`), responsive Recharts heights/margins on mobile, polished mobile cards & KPI grids across all 6 tables.
- `app/reports/stock-sheet/page.tsx`: New elevated `md:hidden` stock cards + `MobileMemoPreviewScaler` on live print preview.
- `app/settings/page.tsx`: Horizontal scrollable settings tabs, missing 1st table (`L1178`) mobile cards, replace 25 bare `p-6/8` with `p-4 sm:p-6`, full-width mobile Save buttons.
- `app/subscription/page.tsx`: New `md:hidden` billing history cards, responsive plan cards, scaled headings (`text-xl sm:text-3xl`).
- `app/super-admin/page.tsx`: Elevated tenant/shop mobile cards, clean header, 3 modals upgraded.

---

## Verification Gate (After Every Phase)
1. `npm run build` in `frontend/` passes with **0 errors**.
2. `git diff` confirms **zero PC (`md:` / `lg:` / `xl:`) or `@media print` regressions**.
3. Check `360px`, `390px`, `430px` (mobile) and `1280px+` (PC) viewports for zero horizontal overflow, clean visual hierarchy, and `>= 40px` touch targets.
