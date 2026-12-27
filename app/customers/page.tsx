'use client';

import { Suspense } from 'react';
import PartyManagementPage from '@/components/PartyManagementPage';
import { useLanguage } from '@/lib/languageContext';

function LoadingFallback() {
  const { t } = useLanguage();
  return <div className="p-8 text-center text-slate-500 font-bold font-bengali">{t('parties.loading')}</div>;
}

export default function CustomersPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <PartyManagementPage type="customer" />
    </Suspense>
  );
}
