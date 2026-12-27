import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { getStoredLanguage, translate } from '@/lib/i18n';

const HASANAH_PAY_CONFIG = {
  projectId: 'augmented-shard-nb34d',
  appId: '1:997565647770:web:f511046758d81f540b4823',
  apiKey: 'AIzaSyCemrlS2oHZv94I-_UYrET12HcL8QGZxWM',
  authDomain: 'augmented-shard-nb34d.firebaseapp.com',
  storageBucket: 'augmented-shard-nb34d.firebasestorage.app',
  messagingSenderId: '997565647770',
};

const HASANAH_DB_ID = 'ai-studio-d71c673e-6cc2-4923-941e-682f659f0f4a';

const hpApp = getApps().some((a) => a.name === 'hasanahPayApp')
  ? getApp('hasanahPayApp')
  : initializeApp(HASANAH_PAY_CONFIG, 'hasanahPayApp');

export const hpAuth = getAuth(hpApp);

let dbInstance;
try {
  dbInstance = initializeFirestore(
    hpApp,
    { experimentalForceLongPolling: true },
    HASANAH_DB_ID
  );
} catch {
  dbInstance = getFirestore(hpApp, HASANAH_DB_ID);
}
export const hpDb = dbInstance;

export type HpBillingCycle = 'monthly' | 'yearly' | 'lifetime';
export type HpPaymentMethodId = 'bkash' | 'nagad' | 'rocket' | 'upay' | 'bank';

export interface HpErpPlansSetting {
  monthlyPrice: number;
  yearlyPrice: number;
  lifetimePrice: number;
  monthlyEnabled: boolean;
  yearlyEnabled: boolean;
  lifetimeEnabled: boolean;
}

export const DEFAULT_HP_ERP_PLANS: HpErpPlansSetting = {
  monthlyPrice: 1500,
  yearlyPrice: 15000,
  lifetimePrice: 45000,
  monthlyEnabled: true,
  yearlyEnabled: true,
  lifetimeEnabled: true,
};

export interface HpBankAccount {
  id: string;
  bankName: string;
  accountName: string;
  accountType: string;
  accountNumber: string;
  branch: string;
  routingNumber: string;
}

export interface HpPaymentAccounts {
  bkash: string;
  nagad: string;
  rocket: string;
  upay: string;
  bkashLabel: string;
  nagadLabel: string;
  rocketLabel: string;
  upayLabel: string;
  bkashEnabled: boolean;
  nagadEnabled: boolean;
  rocketEnabled: boolean;
  upayEnabled: boolean;
  bankEnabled: boolean;
  banks: HpBankAccount[];
  supportPhone: string;
}

export const DEFAULT_HP_ACCOUNTS: HpPaymentAccounts = {
  bkash: '017XXXXXXXX',
  nagad: '017XXXXXXXX',
  rocket: '017XXXXXXXX',
  upay: '017XXXXXXXX',
  bkashLabel: 'Personal / Send Money',
  nagadLabel: 'Personal / Send Money',
  rocketLabel: 'Personal / Send Money',
  upayLabel: 'Personal / Send Money',
  bkashEnabled: true,
  nagadEnabled: true,
  rocketEnabled: true,
  upayEnabled: true,
  bankEnabled: true,
  banks: [
    {
      id: 'bank_city',
      bankName: 'City Bank PLC',
      accountName: 'MUSAB KHAN',
      accountType: 'STUDENT SB CLG PLAN A/C',
      accountNumber: '2584987851001',
      branch: 'MOUCHAK BRANCH',
      routingNumber: '225274361',
    },
  ],
  supportPhone: '01349345353',
};

export const HP_PAYMENT_METHODS: { id: HpPaymentMethodId; name: string; color: string }[] = [
  { id: 'bkash', name: 'bKash', color: '#E2136E' },
  { id: 'nagad', name: 'Nagad', color: '#F6921E' },
  { id: 'rocket', name: 'Rocket', color: '#8C3494' },
  { id: 'upay', name: 'Upay', color: '#0066B3' },
  { id: 'bank', name: 'Bank Transfer', color: '#0F4C5C' },
];

export async function resolveHasanahPayEmail(identifier: string): Promise<string> {
  const trimmed = identifier.trim();
  const upper = trimmed.toUpperCase();
  if (/^HP-[0-9]{6}$/.test(upper)) {
    const snap = await getDoc(doc(hpDb, 'clientIds', upper));
    if (snap.exists()) {
      const email = snap.data()?.email;
      if (typeof email === 'string' && email.includes('@')) {
        return email;
      }
    }
    throw new Error(translate(getStoredLanguage(), 'auth.clientIdNotFound'));
  }
  return trimmed;
}

/**
 * Automatically sign in or register the logged-in ERP user in Hasanah Pay
 * so the client never has to log in to Hasanah Pay separately.
 */
export async function ensureHasanahPaySession(erpUser: {
  id: number;
  username?: string;
  email?: string;
  full_name?: string;
  phone?: string;
  shop?: { id: number; name: string } | null;
}): Promise<{ uid: string; clientCode: string } | null> {
  try {
    const shopId = erpUser.shop?.id || erpUser.id || 1;
    const clientCode = `HP-${String(shopId).padStart(6, '0')}`;
    const cleanEmail =
      erpUser.email && erpUser.email.includes('@')
        ? erpUser.email.trim().toLowerCase()
        : `shop${shopId}@htsghor.app`;
    const hpPass = `HtsPayShop#${shopId}#2026`;
    const cleanName = (erpUser.full_name || erpUser.username || 'ERP Client').trim().slice(0, 100);
    const cleanCompany = (erpUser.shop?.name || 'HTS GHOR').trim().slice(0, 120);
    const rawPhone = (erpUser.phone || '01700000000').trim();
    const cleanPhone = rawPhone.length >= 6 ? rawPhone.slice(0, 30) : '01700000000';

    let fbUser = hpAuth.currentUser;
    if (fbUser) {
      try {
        const curSnap = await getDoc(doc(hpDb, 'users', fbUser.uid));
        if (!curSnap.exists() || curSnap.data()?.clientCode !== clientCode) {
          await signOut(hpAuth);
          fbUser = null;
        }
      } catch {
        await signOut(hpAuth).catch(() => {});
        fbUser = null;
      }
    }

    if (!fbUser) {
      try {
        const cred = await signInWithEmailAndPassword(hpAuth, cleanEmail, hpPass);
        fbUser = cred.user;
      } catch {
        try {
          const cred = await createUserWithEmailAndPassword(hpAuth, cleanEmail, hpPass);
          fbUser = cred.user;
        } catch {
          // If email already exists in Hasanah Pay with a user-chosen password, use deterministic shop email
          const fallbackEmail = `erp_shop_${shopId}@htsghor.app`;
          try {
            const cred = await signInWithEmailAndPassword(hpAuth, fallbackEmail, hpPass);
            fbUser = cred.user;
          } catch {
            const cred = await createUserWithEmailAndPassword(hpAuth, fallbackEmail, hpPass);
            fbUser = cred.user;
          }
        }
      }
    }

    if (!fbUser) return null;

    // Ensure Firestore user profile + clientCode mapping exist
    const userSnap = await getDoc(doc(hpDb, 'users', fbUser.uid));
    if (!userSnap.exists()) {
      const batch = writeBatch(hpDb);
      batch.set(doc(hpDb, 'users', fbUser.uid), {
        uid: fbUser.uid,
        clientCode,
        name: cleanName,
        email: fbUser.email || cleanEmail,
        phone: cleanPhone,
        companyName: cleanCompany,
        role: 'client',
        selfRegistered: true,
        createdAt: serverTimestamp(),
      });
      const codeSnap = await getDoc(doc(hpDb, 'clientIds', clientCode));
      if (!codeSnap.exists()) {
        batch.set(doc(hpDb, 'clientIds', clientCode), {
          clientCode,
          email: fbUser.email || cleanEmail,
          uid: fbUser.uid,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    return { uid: fbUser.uid, clientCode };
  } catch (err) {
    console.warn('Hasanah Pay auto-sync warning:', err);
    return null;
  }
}
