'use client';

import { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Shell, PersistentShellContext } from './Shell';

export function PersistentShellProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAuthPage = pathname === '/login';

  if (isAuthPage) {
    return <>{children}</>;
  }

  return (
    <PersistentShellContext.Provider value={true}>
      <Shell forceMount>{children}</Shell>
    </PersistentShellContext.Provider>
  );
}
