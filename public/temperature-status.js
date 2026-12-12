import { temperatureLevel, temperatureRanges } from './temperature-reference.js';

const faceBase = '<circle cx="32" cy="33" r="22" fill="#ffcf9d" stroke="#864530" stroke-width="2"/><circle cx="10" cy="35" r="4" fill="#ffbb8d" stroke="#864530" stroke-width="2"/><circle cx="54" cy="35" r="4" fill="#ffbb8d" stroke="#864530" stroke-width="2"/><path d="M24 13c1-9 14-8 14-3 0 3-4 4-6 2" fill="none" stroke="#864530" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="19" cy="39" rx="4" ry="2.5" fill="#f2988e"/><ellipse cx="45" cy="39" rx="4" ry="2.5" fill="#f2988e"/>';
const expressions = {
  normal: '<path d="M20 31q3-5 6 0m12 0q3-5 6 0" fill="none" stroke="#623526" stroke-width="2.5" stroke-linecap="round"/><path d="M25 41h14c-2 9-12 9-14 0Z" fill="#914435"/>',
  upset: '<path d="m19 30 7 3m12 0 7-3" fill="none" stroke="#623526" stroke-width="2.5" stroke-linecap="round"/><path d="M20 36c-9 12 9 12 0 0m24 0c-9 12 9 12 0 0" fill="#618fc6"/><ellipse cx="32" cy="44" rx="5" ry="4" fill="#914435"/>',
};

const resultText = {
  normal: '体温正常',
  high: '体温过高，建议尽快联系医生。',
  low: '体温过低，建议尽快联系医生。',
};

export function temperatureStatus(site, value) {
  const level = temperatureLevel(site, value);
  if (!level) return null;

  const text = temperatureRanges.has(site)
    ? resultText[level]
    : '体温读数达到 38.0 °C，建议尽快联系医生。';
  const expression = expressions[level === 'normal' ? 'normal' : 'upset'];
  const face = `<svg width="38" height="38" viewBox="0 0 64 64" focusable="false">${faceBase}${expression}</svg>`;
  return { level, text, face };
}
