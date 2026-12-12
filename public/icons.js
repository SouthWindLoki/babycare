const glyphs = {
  arrow: '<path d="M5 19 19 5M8 5h11v11"/>',
  'arrow-left': '<path d="m15 5-7 7 7 7"/>',
  'arrow-up': '<path d="m5 15 7-7 7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  download: '<path d="M12 4v11m0 0 4-4m-4 4-4-4M5 19h14"/>',
  refresh: '<path d="M19 8a7.5 7.5 0 1 0 1 6M19 4v4h-4"/>'
};

function material(id, top, center, edge) {
  return `<linearGradient id="${id}" x1="12%" y1="0%" x2="86%" y2="100%">
    <stop stop-color="${top}"/>
    <stop offset=".49" stop-color="${center}"/>
    <stop offset="1" stop-color="${edge}"/>
  </linearGradient>`;
}

const porcelain = material('porcelain', '#ffffff', '#f3f9fa', '#a9c9d3');
const glass = material('glass', '#f9fdff', '#d2eef5', '#76b2c2');
const coral = material('coral', '#ffd8c6', '#ee947d', '#ba534c');
const enamel = material('enamel', '#b6efda', '#60b59b', '#267766');
const brass = material('brass', '#fff2be', '#f3c671', '#c78032');
const lilac = material('lilac', '#eee4ff', '#b39de8', '#7659b4');
const steel = material('steel', '#f5fcfd', '#bfd5de', '#648493');
const shadow = '<ellipse cx="20" cy="34.7" rx="13.8" ry="2.3" fill="#263d45" opacity=".17"/>';

const illustrations = {
  feeding: `
    <defs>
      ${glass}${coral}${brass}
      ${material('milk', '#fffdf2', '#fff5d9', '#ddc092')}
    </defs>
    ${shadow}
    <g transform="rotate(20 20 20)">
      <path d="M15.1 12c.1-2.9 1.2-4 2.7-5.4V4.4a2.2 2.2 0 0 1 4.4 0v2.2c1.6 1.4 2.6 2.5 2.7 5.4z"
        fill="url(#brass)" stroke="#a66b33" stroke-width=".9"/>
      <path d="M19 5.1c0-.7.4-1.1 1.1-1.1" fill="none" stroke="#fff6cf" opacity=".9"/>
      <path d="M14.3 14h11.4v4l2.3 2.5V31a4.4 4.4 0 0 1-4.4 4.4h-7.2A4.4 4.4 0 0 1 12 31V20.5l2.3-2.5z"
        fill="url(#glass)" stroke="#598e9c" stroke-width=".9"/>
      <path d="M13.4 23.4c2-.9 4.4-.9 6.7 0s4.4 1.2 6.5.6v6.9a3 3 0 0 1-3 3h-7.2a3 3 0 0 1-3-3z"
        fill="url(#milk)"/>
      <path d="M15.6 20.8v8.7c0 1.1.5 1.9 1.3 2.1" fill="none" stroke="#fff" stroke-width="1.5" opacity=".87"/>
      <path d="M25.4 21.8h-3.5m3.5 3.4h-2.3m2.3 3.4h-3.5" fill="none" stroke="#477785" stroke-width="1.15"/>
      <rect x="13.3" y="11.5" width="13.4" height="5.4" rx="1.7"
        fill="url(#coral)" stroke="#a45347" stroke-width=".85"/>
      <path d="M15.2 13h9.6" fill="none" stroke="#ffebe0" opacity=".9"/>
    </g>`,
  weight: `
    <defs>${enamel}${porcelain}</defs>
    ${shadow}
    <rect x="6" y="8.5" width="28" height="25.6" rx="6.1" fill="#216457"/>
    <rect x="6" y="6.4" width="28" height="24.8" rx="6.1" fill="url(#enamel)" stroke="#387f6d"/>
    <path d="M10.2 12.6a3.8 3.8 0 0 1 3.8-3.8h12" fill="none" stroke="#ecfff8" stroke-width="1.25" opacity=".8"/>
    <path d="M12.2 16.8a7.8 7.8 0 0 1 15.6 0v5H12.2z" fill="#2a685d"/>
    <path d="M13.5 16.8a6.5 6.5 0 0 1 13 0v3.6h-13z" fill="url(#porcelain)"/>
    <path d="m16.1 14.6 1.4 1.2m2.5-2.5v1.7m3.9-.4-1.4 1.2" fill="none" stroke="#5e7e82"/>
    <path d="m20 18.8 2.1-3.2" fill="none" stroke="#b04b43" stroke-width="1.6"/>
    <circle cx="20" cy="18.8" r="1.1" fill="#ad4c42"/>
    <path d="M12 26.5h16" fill="none" stroke="#d7f7e7" stroke-dasharray="1 2" opacity=".78"/>`,
  stool: `
    <defs>
      ${material('clay', '#ecc296', '#bf885b', '#794323')}
      ${material('clayTop', '#f6d7b0', '#cb9363', '#925634')}
    </defs>
    ${shadow}
    <path d="M9.1 23.4c3.8-.7 17.6-.7 21.6 0 3.5.7 5.2 3.3 4.7 5.7-.5 3-3.6 4.5-7 4.5H11.5c-4.5 0-7-1.9-7.1-4.8-.1-2.5 1.7-4.8 4.7-5.4z"
      fill="url(#clay)" stroke="#7c4729"/>
    <path d="M13.8 15.8c3-1.2 9.7-.7 13.4.2 3.6.8 5.5 3.6 4.8 6.2-.5 2.4-2.7 4-7.1 4H13.8c-3.6 0-5.7-1.9-5.7-4.4 0-2.8 2.1-4.7 5.7-6z"
      fill="url(#clay)" stroke="#88502f"/>
    <path d="M13.5 14.7c.4-3.8 5.2-3.9 6.9-6.2.8-1 .5-2.3 0-3.5 4.2 1.2 7.7 4.5 7.5 8.4-.2 3.8-3.1 5.4-7.4 5.5-4.6.1-7.4-1.3-7-4.2z"
      fill="url(#clayTop)" stroke="#8c5330"/>
    <path d="M9 28.1c.8-.8 2.3-1 3.8-1m0-6.2c.9-1.2 2.2-1.5 3.8-1.7m1.6-5.2c1.7-.5 3.8-1.6 4.3-2.8"
      fill="none" stroke="#ffe2c1" stroke-width="1.2" opacity=".8"/>`,
  diaper: `
    <defs>${porcelain}${glass}</defs>
    ${shadow}
    <path d="M5.4 9.3 9 8h22l3.8 1.3 1.1 9.1c.5 7.7-6.3 15.1-15.9 15.1S3.6 26.1 4.1 18.4z"
      fill="url(#porcelain)" stroke="#7699ac" stroke-width="1"/>
    <path d="M5.4 9.3h29.4l.6 4.5c-3.9 1.1-8.9.3-15.4.3s-11.6.8-15.1-.3z"
      fill="url(#glass)" stroke="#87aebb" stroke-width=".65"/>
    <path d="M6.9 20.2c4.8.7 6.9 4.6 7.5 10.3m18.7-10.3c-4.8.7-6.9 4.6-7.5 10.3"
      fill="none" stroke="#679dab" stroke-width="1.45" stroke-dasharray="1.2 1.25"/>
    <rect x="7.3" y="13.4" width="7.7" height="4.5" rx="1.2" transform="rotate(10 7.3 13.4)"
      fill="#f9fcfc" stroke="#8dbac6" stroke-width=".65"/>
    <rect x="25" y="14.7" width="7.7" height="4.5" rx="1.2" transform="rotate(-10 25 14.7)"
      fill="#f9fcfc" stroke="#8dbac6" stroke-width=".65"/>
    <path d="M20 18c-2.7 3.4-3.3 4.3-3.3 5.8a3.3 3.3 0 0 0 6.6 0c0-1.5-.6-2.4-3.3-5.8z"
      fill="#8bbccc" stroke="#56899c" stroke-width=".8"/>
    <path d="M20 22.4c-1 1.3-1.3 2.2-.3 2.8" fill="none" stroke="#edfcff" opacity=".9"/>`,
  length: `
    <defs>${lilac}</defs>
    ${shadow}
    <g transform="rotate(-43 20 20)">
      <rect x="4" y="14.6" width="32" height="13.8" rx="2.5" fill="#614696"/>
      <rect x="4" y="12.9" width="32" height="13.5" rx="2.5" fill="url(#lilac)" stroke="#795ca8" stroke-width=".9"/>
      <path d="M6.4 14.2h27.2" fill="none" stroke="#faf3ff" stroke-width="1.3" opacity=".9"/>
      <path d="M9 16.4v5.4m4.4-5.4v3.2m4.4-3.2v5.4m4.4-5.4v3.2m4.4-3.2v5.4m4.4-5.4v3.2"
        fill="none" stroke="#4f387a" stroke-width="1.2"/>
      <circle cx="31.1" cy="23" r="1.25" fill="#62438a" stroke="#decdf8" stroke-width=".65"/>
    </g>`,
  temperature: `
    <defs>${porcelain}${coral}${steel}</defs>
    ${shadow}
    <g transform="rotate(33 20 20)">
      <path d="M18 24h4v7.7a2 2 0 0 1-4 0z" fill="url(#steel)" stroke="#6c8b96" stroke-width=".8"/>
      <path d="M16.2 31a4.1 4.1 0 0 0 7.6 0l.6-4 2.4-6.1V9.6a6.8 6.8 0 1 0-13.6 0v11.3l2.4 6.1z"
        fill="url(#porcelain)" stroke="#7797a3" stroke-width=".95"/>
      <path d="M16.4 27.4h7.2l-.6 3.6a3 3 0 0 1-6 0z" fill="url(#coral)" stroke="#ab5b48" stroke-width=".7"/>
      <rect x="15.4" y="8" width="9.2" height="7.7" rx="1.5" fill="#426c65"/>
      <rect x="16.4" y="9.1" width="7.2" height="5.5" rx=".7" fill="#d0e4c2"/>
      <path d="M17.7 10.4h1.6v2.9h-1.6m.3-1.5h1.3m1.4-1.4h1.5m-1.5 0v2.9h1.5v-1.5h-1.5"
        fill="none" stroke="#3d5a4e" stroke-width=".62" stroke-linejoin="round"/>
      <circle cx="20" cy="20" r="2" fill="url(#coral)" stroke="#aa5b4a" stroke-width=".85"/>
      <path d="M15.1 7.5c.5-1.6 2-2.8 3.4-3.1" fill="none" stroke="#fff" stroke-width="1.15"/>
    </g>`,
  abnormal: `
    <defs>${coral}${porcelain}</defs>
    ${shadow}
    <path d="M14.5 13V8.8c0-1.5.9-2.6 2.4-2.6h6.2c1.5 0 2.4 1.1 2.4 2.6V13"
      fill="none" stroke="#9f4d46" stroke-width="2.6"/>
    <path d="M16.1 8.4h7.8" fill="none" stroke="#ffd1c0" stroke-width="1.2"/>
    <rect x="5.7" y="13.2" width="28.6" height="19.7" rx="5.1" fill="#a54e49"/>
    <rect x="5.7" y="11.6" width="28.6" height="19.2" rx="5.1" fill="url(#coral)" stroke="#aa5850"/>
    <path d="M8.1 16.4a3.1 3.1 0 0 1 3.1-2.5h17.6" fill="none" stroke="#fff1e8" stroke-width="1.25" opacity=".9"/>
    <path d="M18 16.2h4v3.7h3.7v4H22v3.7h-4v-3.7h-3.7v-4H18z"
      fill="url(#porcelain)" stroke="#a75249" stroke-width=".7"/>`,
  medication: `
    <defs>${lilac}${porcelain}</defs>
    ${shadow}
    <ellipse cx="29.1" cy="28.2" rx="6.2" ry="5.4" fill="#91617c"/>
    <ellipse cx="29.1" cy="26.8" rx="6.2" ry="5.1" fill="#f4c8d7" stroke="#ac758c" stroke-width=".85"/>
    <path d="m26.7 23.7 4.8 6.3" fill="none" stroke="#ab758c" stroke-width=".9"/>
    <g transform="rotate(37 16.5 19)">
      <rect x="9.6" y="4.2" width="13.8" height="29.4" rx="6.9" fill="url(#porcelain)" stroke="#796c9c"/>
      <path d="M9.6 11.1a6.9 6.9 0 0 1 13.8 0v7.8H9.6z" fill="url(#lilac)" stroke="#775aa6" stroke-width=".8"/>
      <path d="M12 12.4a5 5 0 0 1 3.3-5.2m-3.1 13.5v4.4" fill="none" stroke="#fff" stroke-width="1.6" opacity=".86"/>
    </g>`,
  breastfeeding: `
    <defs>${enamel}${brass}${coral}</defs>
    ${shadow}
    <path d="M12.2 18.2c-3.9-2-5.1-5.5-3.9-9 1.6-4.8 5.5-6.9 9.2-5.7 3.3 1 4.9 3.5 4.1 7.1l-4.1 7.7z"
      fill="#815546"/>
    <path d="M12.1 13.2c-1.4-2.7.3-6.5 3.2-7.1.1 1.9 1.5 3.2 4.7 3.5l-.2 2.6c-.2 2.9-2 4.6-4.2 4.2-1.4-.2-2.6-1.3-3.5-3.2z"
      fill="url(#brass)" stroke="#ab713e" stroke-width=".6"/>
    <path d="M7.5 29c0-6.4 3.4-11.5 7.9-11.5 3.4 0 7.8 3.3 11.4 6.4l4.8 2.7v5.6H9.2a1.7 1.7 0 0 1-1.7-1.7z"
      fill="url(#enamel)" stroke="#458476" stroke-width=".9"/>
    <ellipse cx="25" cy="18" rx="4.9" ry="4.1" transform="rotate(26 25 18)"
      fill="url(#brass)" stroke="#ab713e" stroke-width=".8"/>
    <path d="M26.1 21.7c3-1 6.4.5 7.4 3.2 1.2 3.3-1 6.5-4.5 6.6-3.4 0-7.9-5-12.3-6.9.5-1.9 2.3-2.9 4.3-2 2 1 3.2 2 4.2 2.4z"
      fill="url(#coral)" stroke="#aa6250" stroke-width=".85"/>
    <path d="M11.4 25.7c1.5-1.1 4.1-.9 6.3.5l4.1 2.7a1.4 1.4 0 0 1-1 2.5c-3.1-.6-6.9-1.9-9.4-3"
      fill="url(#brass)" stroke="#ac794b" stroke-width=".8"/>`,
  settings: `
    <defs>${steel}</defs>
    ${shadow}
    <path d="m16.8 4.6 6.4 0 .9 4.2a12 12 0 0 1 2.9 1.7l4.2-1.3 3.2 5.6-3.2 3a12 12 0 0 1 0 3.4l3.2 3-3.2 5.6-4.2-1.3a12 12 0 0 1-2.9 1.7l-.9 4.2h-6.4l-.9-4.2a12 12 0 0 1-2.9-1.7l-4.2 1.3-3.2-5.6 3.2-3a12 12 0 0 1 0-3.4l-3.2-3 3.2-5.6 4.2 1.3a12 12 0 0 1 2.9-1.7z"
      fill="url(#steel)" stroke="#506e7b" stroke-width="1.25"/>
    <circle cx="20" cy="19.5" r="8" fill="#5f808c" stroke="#edfaff" stroke-width="1.15"/>
    <circle cx="20" cy="19.5" r="5.2" fill="#e7f3f4" stroke="#4c6470"/>
    <path d="M10.1 13.1 13.7 14m4-5.2.6-2h3.5" fill="none" stroke="#fcffff" stroke-width="1.3"/>`,
  trend: `
    <defs>${porcelain}${enamel}</defs>
    ${shadow}
    <rect x="5" y="6" width="30" height="27" rx="5.5" fill="url(#porcelain)" stroke="#7899a6" stroke-width="1.1"/>
    <path d="M10.5 12.5v14h19m-19-6h19m-13-8v14m7-14v14"
      fill="none" stroke="#a1bac3" stroke-width=".95"/>
    <path d="m11 24 6-6 4 2 8-8v14.5H11z" fill="url(#enamel)" opacity=".42"/>
    <path d="m11 24 6-6 4 2 8-8m-4 .3h4v4"
      fill="none" stroke="#246c5b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  vaccine: `
    <defs>${glass}${steel}${enamel}</defs>
    <g transform="rotate(42 20 20)">
      <path d="M20 30.4v7" stroke="#426877" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M18.1 9V4.5h3.8V9m-6.1-4.6h8.4" fill="none" stroke="#487783" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M14.9 11h10.2v15.7l-3.3 3.8h-3.6l-3.3-3.8z" fill="url(#glass)" stroke="#517a86"/>
      <path d="M16.1 19.4h7.8v6.8l-2.5 3h-2.8l-2.5-3z" fill="url(#enamel)"/>
      <path d="M16.9 13.2v10.3m6.6-8.7h-3m3 3.8h-2.2m2.2 3.8h-3"
        fill="none" stroke="#477582" stroke-width="1.15"/>
      <path d="M13.3 10.7h13.4" stroke="url(#steel)" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M13.3 10h13.4" stroke="#5c7e8a" stroke-width=".75" stroke-linecap="round"/>
    </g>`,
  warning: `
    <defs>${brass}</defs>
    ${shadow}
    <path d="M17.8 7.5a2.5 2.5 0 0 1 4.4 0l12.6 22A2.6 2.6 0 0 1 32.5 33h-25a2.6 2.6 0 0 1-2.3-3.5z"
      fill="url(#brass)" stroke="#98642e" stroke-width="1.1"/>
    <path d="m8.9 28.5 10.4-18.1c.3-.5.6-.9 1-.8" fill="none" stroke="#fff8df" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M20 15.3v8" fill="none" stroke="#795022" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="20" cy="27.7" r="1.45" fill="#795022"/>`,
  sparkle: `
    <defs>${brass}</defs>
    ${shadow}
    <path d="M19.8 5.5c1.3 7.6 4 10.2 11.2 12.2-7.3 1.5-10 4.7-11.2 12.3-1.5-7.5-4.2-10.8-11.4-12.3 7.2-2 9.9-4.6 11.4-12.2z"
      fill="url(#brass)" stroke="#b17b34" stroke-width=".9"/>
    <path d="M13.5 17.6c3.1-1.3 5.2-3.3 6-6.1" fill="none" stroke="#fff6d3" stroke-width="1.2" stroke-linecap="round"/>
    <circle cx="30.8" cy="9.5" r="1.55" fill="#edbe68"/>
    <circle cx="30.8" cy="26.4" r="1.15" fill="#d99a42"/>`,
  notes: `
    <defs>${porcelain}${lilac}</defs>
    ${shadow}
    <rect x="9" y="6" width="23" height="28" rx="3.5" fill="url(#lilac)" stroke="#7055a4"/>
    <rect x="11" y="7.8" width="18.5" height="23.9" rx="2" fill="url(#porcelain)" stroke="#9f8db4" stroke-width=".65"/>
    <path d="M7.5 12.3h6m-6 5.1h6m-6 5.1h6m-6 5.1h6" fill="none" stroke="#705a89" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M17 14.5h8.4m-8.4 4.8h8.4M17 24h5.6" fill="none" stroke="#746785" stroke-width="1.1" stroke-linecap="round"/>`
};

let nextIconId = 0;

export function icon(name, className = 'app-icon') {
  if (Object.hasOwn(glyphs, name)) {
    return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"
      fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`;
  }

  // The same illustration can appear repeatedly in shortcuts and log entries.
  const prefix = `care-icon-${++nextIconId}-`;
  const drawing = Object.hasOwn(illustrations, name) ? illustrations[name] : illustrations.warning;
  const scopedDrawing = drawing.replace(/id="|url\(#/g, match => match + prefix);
  return `<svg class="${className} app-icon-illustrated" viewBox="0 0 40 40" aria-hidden="true" focusable="false">${scopedDrawing}</svg>`;
}

export const iconNames = Object.freeze([...Object.keys(illustrations), ...Object.keys(glyphs)]);

export function mountIcons(root) {
  for (const node of root.querySelectorAll('[data-icon]:empty')) {
    node.innerHTML = icon(node.dataset.icon);
  }
}
