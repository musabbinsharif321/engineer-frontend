'use client';

import { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Shell, PersistentShellContext } from './Shell';
import { useAuth } from '@/lib/authContext';

export function PersistentShellProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { isPortalUser } = useAuth();

  const isStandalonePage =
    pathname === '/login' ||
    pathname === '/privacy-policy' ||
    Boolean(pathname?.startsWith('/privacy-policy/')) ||
    pathname === '/support' ||
    Boolean(pathname?.startsWith('/support/')) ||
    pathname === '/install' ||
    Boolean(pathname?.startsWith('/install/')) ||
    Boolean(pathname?.startsWith('/portal')) ||
    isPortalUser;

  if (isStandalonePage) {
    return <>{children}</>;
  }

  return (
    <PersistentShellContext.Provider value={true}>
      <Shell forceMount>{children}</Shell>
    </PersistentShellContext.Provider>
  );
}
