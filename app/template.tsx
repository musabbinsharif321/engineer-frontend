'use client';

import React from 'react';

export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="erp-page-enter min-h-full">{children}</div>;
}
