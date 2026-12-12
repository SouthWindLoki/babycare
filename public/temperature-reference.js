export const temperatureRanges = new Map([
  ['腋下', [36.5, 37.5]],
  ['肛门', [36.6, 37.9]],
  ['耳内', [35.8, 37.9]],
  ['口腔', [35.5, 37.5]],
]);

export function temperatureLevel(site, value) {
  if (!Number.isFinite(value)) return null;
  const range = temperatureRanges.get(site);
  if (!range) return value >= 38 ? 'high' : null;
  const [min, max] = range;
  if (value < min) return 'low';
  if (value > max) return 'high';
  return 'normal';
}
