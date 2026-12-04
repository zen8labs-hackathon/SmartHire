export function fmtPct(part: number, total: number, digits = 0): string {
  if (!total) return "0%";
  const factor = Math.pow(10, digits);
  return Math.round((part / total) * 100 * factor) / factor + "%";
}

export function formatPipelineDetail(count: number, unit = "applications") {
  const label = count === 1 ? unit.slice(0, -1) : unit;
  return `${count.toLocaleString("en-US")} ${label}`;
}
