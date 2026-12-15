export type TickerStyle = { fontSize: number; speed: number };

export const DEFAULT_TICKER_STYLE: TickerStyle = { fontSize: 1.2, speed: 6 };
export const TICKER_LIMITS = {
  fontSize: { min: 0.8, max: 3, step: 0.1 },
  speed: { min: 1, max: 20, step: 0.5 },
};

export function normalizeTickerStyle(v: unknown): TickerStyle {
  const o = (v ?? {}) as Partial<TickerStyle>;
  const clamp = (n: unknown, min: number, max: number, d: number) => {
    const x = Number(n);
    return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : d;
  };
  return {
    fontSize: clamp(o.fontSize, TICKER_LIMITS.fontSize.min, TICKER_LIMITS.fontSize.max, DEFAULT_TICKER_STYLE.fontSize),
    speed: clamp(o.speed, TICKER_LIMITS.speed.min, TICKER_LIMITS.speed.max, DEFAULT_TICKER_STYLE.speed),
  };
}
