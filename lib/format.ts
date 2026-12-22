// Numbers and gauge colours, as nocap prints them.

/** 950, 3.1k, 32k, 1.2M: a decimal only while one digit sits before the point. */
export function count(n: number): string {
  const short = (v: number) => (Number(v.toFixed(1)) >= 10 ? v.toFixed(0) : v.toFixed(1));
  if (n >= 999_500) return `${short(n / 1e6)}M`;
  if (n >= 1000) return `${short(n / 1000)}k`;
  return String(Math.trunc(n));
}

/** Milliseconds as one token: <1m, 45m, 1.5h, 4d. */
export function left(ms: number): string {
  const secs = Math.max(0, Math.floor(ms / 1000));
  if (secs < 60) return "<1m";
  if (secs < 3600) return `${Math.floor(secs / 60)}m`;
  const [div, unit] = secs >= 86400 ? [86400, "d"] : [3600, "h"];
  return `${(secs / (div as number)).toFixed(1).replace(/\.0$/, "")}${unit}`;
}

// Context: flat at the bottom, steep at the top, where the last points decide whether you finish.
export function ctxRamp(pct: number): string {
  if (pct >= 97) return "red";
  if (pct >= 92) return "rose";
  if (pct >= 85) return "orange";
  if (pct >= 75) return "yellow";
  if (pct >= 60) return "green";
  return "teal";
}

// Cache hits: high is the good end, and a well-cached session lives between 85 and 99.
export function hitRamp(pct: number): string {
  if (pct >= 97) return "teal";
  if (pct >= 93) return "green";
  if (pct >= 89) return "yellow";
  if (pct >= 85) return "orange";
  if (pct >= 81) return "rose";
  return "red";
}
