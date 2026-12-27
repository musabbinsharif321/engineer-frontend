# HTS GHOR ERP — Full Dual-Language (Bangla ↔ English) Implementation Plan

## Core Policy & Scope
1. **User-Typed Inputs Stay As-Typed (Strict Rule):**
   - Customer/Supplier/Engineer names, Product names, Brand names, Shop name, Shop address, Site names, Invoice notes, Expense titles, and custom remarks are **stored and displayed exactly as typed** (no translation, no extra `_en` database columns, no double-entry friction).
   - **Bilingual Search:** `normalizeForSearch()` continues to normalize both Bengali and English digits (`০-৯` ↔ `0-9`) and case-insensitive terms so searching works seamlessly in either language mode.
2. **100% Dual-Language System UI & Fixed Domain Values:**
   - All UI labels, navigation, modals, forms, placeholders, alerts/toasts, table headers, charts, print memo headers/footers, PDFs, Excel/CSV column headers, portals, AI assistant responses, and backend API messages switch instantly between **বাংলা (`bn`)** and **English (`en`)**.
   - **Fixed/Standard Domain Values** (units like `পিস/বস্তা/কেজি/টন`, product categories `রড/সিমেন্ট/রিং`, customer types `খুচরা গ্রাহক/ডিলার`, payment methods `ক্যাশ/ব্যাংক/বিকাশ`, Bangladesh divisions/districts, role badges, cheque/order statuses) are mapped automatically via a centralized `translateDomainValue(value, lang)` helper without altering stored database values.
3. **Zero-Reload Instant Switching & Persistence:**
   - Global `LanguageProvider` (`frontend/lib/languageContext.tsx`) — no URL prefix changes (`/en/...`), keeping bookmarks, PWA, and Portals intact.
   - Saved in `localStorage` (`hts_ghor_lang`, instant load + cross-tab `storage` sync) and synced to backend `UserProfile.preferred_language` (with `ShopSettings.default_language` as fallback for new/unconfigured users).
   - Accessible from **Settings** for **all roles** (Admin, Manager, Staff) plus quick `বাংলা / EN` toggles on **Login** and **Customer/Engineer Portal** headers.
   - Optional **Print/Memo Language** preference in Settings (`follow_ui` | `bn` | `en`) so shops can print receipts in either language independently if desired.
4. **Type-Safe Zero-Miss Architecture:**
   - `frontend/lib/i18n/bn.ts` defines the canonical key schema (`export type TranslationDict = typeof bn`).
   - `frontend/lib/i18n/en.ts` is strictly typed as `TranslationDict` — TypeScript (`npm run build`) fails if any key is missing or mismatched.
   - Dynamic `<html lang={lang}>`, font switching (`Hind Siliguri` for `bn`, `Inter` for `en`), and dynamic `document.title`.

---

## 8-Phase File-by-File Execution Checklist (68 Active FE Files + 7 BE Files)

> **Exempt Utility Files (2 FE files — untouched):** `lib/banglaPhonetic.ts`, `lib/bijoyKeyboard.ts` (keyboard/typing maps only).

### Phase 1: Core i18n Engine, Persistence & Settings UI
- [x] Backend: Add `preferred_language` (`bn`/`en`) to `UserProfile` & `default_language` + `print_language` (`follow_ui`/`bn`/`en`) to `ShopSettings` in `backend/api/models.py`, create migration (`0030_add_language_preferences`), expose in `serializers.py` & `views.py`.
- [x] Frontend: Create `frontend/lib/i18n/types.ts`, `frontend/lib/i18n/bn.ts`, `frontend/lib/i18n/en.ts`, `frontend/lib/i18n/domainMap.ts`, `frontend/lib/i18n/index.ts`.
- [x] Frontend: Create `frontend/lib/languageContext.tsx` (`useLanguage`, `useTranslation`, instant `localStorage` + cross-tab sync + backend sync + `<html lang>` & font class sync).
- [x] `frontend/app/layout.tsx` (wrap with `LanguageProvider`, dynamic font/lang).
- [x] `frontend/lib/api.ts` (send `Accept-Language: bn|en` header automatically on every request; localize client-side error fallbacks).
- [x] `frontend/components/LanguageSettingsCard.tsx` + `frontend/app/settings/page.tsx` (Language Switcher card + all Settings sub-cards — Profile, Shop Info, WAC, Auto-SMS, Partners, Commission/Waive PINs, Gmail Access & User Roles — 100% dual-language with 0 hardcoded Bangla).
- [x] **Phase 1 Gate:** Verified `npx tsc --noEmit` (0 errors) + `python manage.py makemigrations/migrate/check` (0 issues).

### Phase 2: Locale-Aware Formatters, Date Pickers & Shared UI
- [x] `frontend/lib/bengaliUtils.ts` (added locale-aware `formatDigits`, `formatCurrency`, `numberToEnglishWords`, `numberToWords`, `formatCurrencyToWordsLocale` while keeping all existing helpers 100% backward-compatible).
- [x] `frontend/lib/utils.ts`
- [x] `frontend/lib/bangladeshData.ts` (add English display map for Divisions, Districts, Thanas while keeping stored values intact).
- [x] `frontend/components/ui/BengaliDatePicker.tsx`
- [x] `frontend/components/ui/BengaliDateRangePicker.tsx`
- [x] `frontend/components/AnimatedStatValue.tsx` (auto-detects Bengali vs English digits natively — verified).
- [x] `frontend/components/TableRowActionMenu.tsx`
- [x] `frontend/components/CartItemQtyInput.tsx`
- [x] `frontend/components/ProductSearchSelect.tsx`
- [x] `frontend/components/CustomerSearchSelect.tsx`
- [x] `frontend/components/SupplierSearchSelect.tsx`
- [x] `frontend/components/EngineerSearchSelect.tsx`
- [x] `frontend/components/CascadingProductSelector.tsx`
- [x] `frontend/components/DataImportModal.tsx`
- [x] `frontend/components/DeveloperBranding.tsx` (supports `effectivePrintLang` for print footer).
- [x] `frontend/components/PwaManager.tsx`
- [x] **Phase 2 Gate:** Verified `npx tsc --noEmit` (exit 0) + number/currency/date formatting in both `bn` and `en`.

### Phase 3: Navigation Shell, Auth & Contexts
- [x] `frontend/components/Shell.tsx`
- [x] `frontend/components/Sidebar.tsx` (100% dual-language with stable menu IDs so open submenus never collapse on language switch).
- [x] `frontend/components/MobileAppMenuSheet.tsx` (100% dual-language with bilingual menu search).
- [x] `frontend/app/login/page.tsx`
- [x] `frontend/components/MobileLoginView.tsx` (unified local `TRANSLATIONS` with global `LanguageProvider`).
- [x] `frontend/components/ForgotPasswordModal.tsx`
- [x] `frontend/lib/authContext.tsx`
- [x] `frontend/lib/shopSettingsContext.tsx` (dynamic `document.title` per language).
- [x] `frontend/lib/hasanahPayFirebase.ts`
- [x] **Phase 3 Gate:** Verified `npx tsc --noEmit` (exit 0) + Desktop/Mobile nav + Login/Signup/Forgot Password in both languages.

### Phase 4: Core ERP Operational Pages
- [x] `frontend/app/page.tsx` (Dashboard)
- [x] `frontend/app/invoices/page.tsx` (Sales / Invoices)
- [x] `frontend/app/transactions/page.tsx` (Payments / Cash / Bank / Hawlat)
- [x] `frontend/app/purchases/page.tsx`
- [x] `frontend/app/orders/page.tsx`
- [x] `frontend/app/sales/returns/page.tsx`
- [x] `frontend/app/inventory/page.tsx`
- [x] `frontend/app/inventory/low-stock/page.tsx`
- [x] `frontend/app/expenses/page.tsx`
- [x] `frontend/app/loading-charges/page.tsx`
- [x] **Phase 4 Gate:** Verified `tsc --noEmit` (0 errors) + `next build --webpack` (27/27 pages compiled, exit 0) + 0 hardcoded Bangla UI leaks across all 10 Phase 4 files.

### Phase 5: Parties, Dues & Reports
- [x] `frontend/app/customers/page.tsx`
- [x] `frontend/app/suppliers/page.tsx`
- [x] `frontend/app/engineers/page.tsx`
- [x] `frontend/app/customers/dues/page.tsx`
- [x] `frontend/components/PartyManagementPage.tsx`
- [x] `frontend/components/PartyProfilePage.tsx`
- [x] `frontend/app/reports/page.tsx`
- [x] `frontend/app/reports/stock-sheet/page.tsx`
- [x] `frontend/lib/ledgerUtils.ts`
- [x] **Phase 5 Gate:** Verified `tsc --noEmit` (0 errors) + `next build --webpack` (27/27 pages compiled, exit 0) + 0 hardcoded Bangla UI leaks across all 9 Phase 5 files.

### Phase 6: Print Memos, Details Views & WhatsApp/PDF
- [x] `frontend/components/InvoiceMemo.tsx`
- [x] `frontend/components/PurchaseInvoiceMemo.tsx`
- [x] `frontend/components/PaymentVoucherMemo.tsx`
- [x] `frontend/components/ReturnInvoiceMemo.tsx`
- [x] `frontend/components/PartyLedgerPrintMemo.tsx`
- [x] `frontend/components/SalesInvoiceDetailsView.tsx`
- [x] `frontend/components/PurchaseInvoiceDetailsView.tsx`
- [x] `frontend/components/PaymentVoucherDetailsView.tsx`
- [x] `frontend/components/SalesReturnDetailsView.tsx`
- [x] `frontend/lib/printUtils.ts`
- [x] `frontend/lib/whatsappUtils.ts`
- [x] **Phase 6 Gate:** Verify `npm run build` + Print Preview (A4 & thermal layout overflow check) + WhatsApp share messages in both languages.

### Phase 7: Portals, Subscription, Super Admin & AI Assistant
- [x] `frontend/app/portal/page.tsx`
- [x] `frontend/components/portal/CustomerPortalView.tsx`
- [x] `frontend/components/portal/EngineerPortalView.tsx`
- [x] `frontend/components/portal/InvoiceReceiptModal.tsx`
- [x] `frontend/components/portal/portalUtils.ts`
- [x] `frontend/app/subscription/page.tsx`
- [x] `frontend/app/super-admin/page.tsx`
- [x] `frontend/components/ErpAssistantWidget.tsx`
- [x] `frontend/app/api/erp-assistant/route.ts` (pass active `lang` to prompt so AI replies in active language).
- [x] `frontend/lib/erpAssistantKnowledge.ts`
- [x] **Phase 7 Gate:** Verify `npm run build` + Portal login/switch + AI assistant replies in both `bn` and `en`.

### Phase 8: Backend Localization (Django API)
- [x] Create `backend/api/i18n.py` helper (`get_request_lang(request)` reading `Accept-Language` header + `msg(lang, bn, en)`).
- [x] `backend/api/views.py`
- [x] `backend/api/serializers.py`
- [x] `backend/api/permissions.py`
- [x] `backend/api/services.py`
- [x] `backend/api/models.py` (keep DB choices stable; localize `role_display_badge` in serializer based on request language).
- [x] `backend/api/sms_utils.py` (support English/Bangla SMS templates cleanly).
- [x] `backend/api/tests.py` (add tests verifying `Accept-Language: en` and `Accept-Language: bn` responses).
- [x] **Phase 8 Gate:** Run `python manage.py test` and verify all existing + new tests pass.

---

## Final Zero-Miss Verification Audit
1. **Automated Bangla-Leak Scan:** Run PowerShell regex scan (`[\u0980-\u09FF]`) across `frontend/app`, `components`, `lib` (excluding `lib/i18n/bn.ts`, `lib/i18n/domainMap.ts`, `lib/banglaPhonetic.ts`, `lib/bijoyKeyboard.ts`, `lib/bangladeshData.ts`) — **must return 0 hardcoded Bengali tokens**.
2. **TypeScript Build:** `npm run build` passes with zero errors and 100% key parity between `bn.ts` and `en.ts`.
3. **Backend Tests:** `python manage.py test` passes with zero regressions.
4. **UI/Print Visual Check:** Verify desktop, mobile, and print previews in both `bn` and `en` for text clipping or table overflow.
