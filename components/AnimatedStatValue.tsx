'use client';

import React, { useEffect, useRef, useState } from 'react';

const BN_TO_EN: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const EN_TO_BN = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function toEnDigits(str: string): string {
  return str.replace(/[০-৯]/g, (d) => BN_TO_EN[d] ?? d);
}

function toBnDigitsLocal(str: string): string {
  return str.replace(/[0-9]/g, (d) => EN_TO_BN[parseInt(d, 10)] ?? d);
}

interface ParsedMetric {
  prefix: string;
  target: number;
  decimals: number;
  hasCommas: boolean;
  useBengaliDigits: boolean;
  suffix: string;
}

function parseMetricString(raw: string): ParsedMetric | null {
  const match = raw.match(/^(.*?)(-?[০-৯0-9,]+(?:\.[০-৯0-9]+)?)(.*)$/);
  if (!match) return null;

  const [, prefix, numToken, suffix] = match;
  const useBengaliDigits = /[০-৯]/.test(numToken);
  const hasCommas = numToken.includes(',');
  const enClean = toEnDigits(numToken).replace(/,/g, '');
  const target = parseFloat(enClean);

  if (!Number.isFinite(target)) return null;

  const dotIdx = enClean.indexOf('.');
  const decimals = dotIdx >= 0 ? enClean.length - dotIdx - 1 : 0;

  return {
    prefix,
    target,
    decimals,
    hasCommas,
    useBengaliDigits,
    suffix,
  };
}

function formatAnimatedNumber(val: number, parsed: ParsedMetric): string {
  const rounded = parsed.decimals > 0
    ? Number(val.toFixed(parsed.decimals))
    : Math.round(val);

  let formatted: string;
  if (parsed.hasCommas) {
    formatted = rounded.toLocaleString('en-IN', {
      minimumFractionDigits: parsed.decimals,
      maximumFractionDigits: parsed.decimals,
    });
  } else {
    formatted = parsed.decimals > 0
      ? rounded.toFixed(parsed.decimals)
      : String(rounded);
  }

  if (parsed.useBengaliDigits) {
    formatted = toBnDigitsLocal(formatted);
  }

  return `${parsed.prefix}${formatted}${parsed.suffix}`;
}

export function AnimatedStatValue({
  value,
  duration = 950,
}: {
  value: string | number;
  duration?: number;
}) {
  const raw = String(value ?? '');
  const parsed = parseMetricString(raw);
  const [display, setDisplay] = useState<string>(() =>
    parsed ? formatAnimatedNumber(0, parsed) : raw
  );
  const prevTargetRef = useRef<number>(0);

  useEffect(() => {
    const currentParsed = parseMetricString(raw);
    if (!currentParsed) {
      setDisplay(raw);
      prevTargetRef.current = 0;
      return;
    }

    const startVal = prevTargetRef.current;
    const endVal = currentParsed.target;

    if (startVal === endVal) {
      setDisplay(raw);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Smooth ease-out quartic
      const eased = 1 - Math.pow(1 - progress, 4);
      const current = startVal + (endVal - startVal) * eased;

      setDisplay(formatAnimatedNumber(current, currentParsed));

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevTargetRef.current = endVal;
        setDisplay(raw);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [raw, duration]);

  return <>{display}</>;
}
