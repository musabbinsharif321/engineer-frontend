'use client';

import React, { createContext, useContext } from 'react';

export type BanglaTypingMode = 'bijoy' | 'avro';

interface BanglaInputContextType {
  isBanglaEnabled: boolean;
  typingMode: BanglaTypingMode;
  setTypingMode: (mode: BanglaTypingMode) => void;
  toggleTypingMode: () => void;
}

const BanglaInputContext = createContext<BanglaInputContextType>({
  isBanglaEnabled: false,
  typingMode: 'bijoy',
  setTypingMode: () => {},
  toggleTypingMode: () => {},
});

export const useBanglaInput = () => useContext(BanglaInputContext);

/**
 * Pass-through provider: allows native typing in any language and with any
 * system/software keyboard without intercepting input or paste events.
 */
export function BanglaInputProvider({ children }: { children: React.ReactNode }) {
  return (
    <BanglaInputContext.Provider
      value={{
        isBanglaEnabled: false,
        typingMode: 'bijoy',
        setTypingMode: () => {},
        toggleTypingMode: () => {},
      }}
    >
      {children}
    </BanglaInputContext.Provider>
  );
}

/**
 * Empty stub for backward compatibility so existing imports don't break.
 */
export function BanglaKeyboardToggle(_props: { className?: string }) {
  return null;
}
