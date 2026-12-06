// Static site generator for Residencia Moreto (no runtime framework: pure HTML + CSS + ~4 KB JS)
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";

/* ───────────────────────── CONFIG (edit here) ───────────────────────── */
const SITE = {
  url: "https://residenciamoreto.com",
  name: "Residencia Moreto",
  phoneDisplay: "4672-3817",
  phoneTel: "+541146723817",
  phoneSchema: "+54 11 4672-3817",
  whatsapp: "5491166520374",
  // Cambiar por info@residenciamoreto.com cuando exista el correo del dominio (ver README)
  email: "residencia.moreto678@gmail.com",
  street: "Moreto 678",
  locality: "Villa Luro",
  region: "Ciudad Autónoma de Buenos Aires",
  mapQuery: "Moreto 678, Villa Luro, Ciudad Autónoma de Buenos Aires",
  centroDia: "Lunes a viernes de 9 a 16 hs",
  lastmod: "2026-11-27",
  themeColor: "#14495c",
  // Datos opcionales: si se completan, aparecen solos en el sitio. Si están en null, no se muestra nada.
  habilitacion: null, // ej: "Habilitación N.º 1234 – Gobierno de la Ciudad"
  titular: null, // ej: "Razón social S.R.L. – CUIT 30-XXXXXXXX-X"
  googleReviewsUrl: null, // ej: "https://g.page/r/XXXX/review"
  instagram: null,
  facebook: null,
  // Equipo: si se completa, aparece la sección. Fotos: src/img/equipo-1.jpg, equipo-2.jpg…
  // ej: [{ name: "Dra. Nombre Apellido", role: "Médica clínica", matricula: "M.N. 12345" }]
  team: [],
  // Cifras de la franja de "prestaciones". Reemplazar por años, plazas, etc. cuando existan datos reales.
  stats: [
    { icon: "heart", label: "Emergencias médicas", value: 24, suffix: "hs", text: "Servicio de emergencias médicas las 24 hs." },
    { icon: "home", label: "Modalidades", value: 3, text: "Residencia permanente, residencia breve y centro de día." },
    { icon: "cross", label: "Prestaciones", value: 10, text: "De salud, estimulación y vida social." },
    { icon: "bed", label: "Comodidades", value: 9, text: "Instalaciones pensadas para el bienestar de los residentes." }
  ],
  agencyCredit: null, // ej: { name: "Tu Página a la Medida", url: "https://…" }
  // Formulario: "whatsapp" (funciona sin servidor) o "endpoint" (Formspree, Web3Forms, Worker propio…)
  formMode: "whatsapp",
  formEndpoint: "",
  turnstileSiteKey: "" // Cloudflare Turnstile (antispam invisible), solo con formMode "endpoint"
};
const waLink = (text) => `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
const mapsLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(SITE.mapQuery)}`;
const WA_GENERIC = "Hola, quiero consultar por la Residencia Moreto.";

const SERVICES = {
  permanente: { path: "/residencia-permanente/", name: "Residencia permanente", short: "Estadías prolongadas con hotelería, cuidado y estimulación." },
  breve: { path: "/residencia-breve/", name: "Residencia breve", short: "Para un posoperatorio o para que la familia que cuida pueda descansar." },
  dia: { path: "/centro-de-dia/", name: "Centro de día", short: "Compañía y actividades de lunes a viernes, sin dejar su domicilio." }
};
const WA_SERVICE = {
  permanente: "Hola, quiero consultar por residencia permanente en Residencia Moreto.",
  breve: "Hola, quiero consultar por residencia breve en Residencia Moreto.",
  dia: "Hola, quiero consultar por el centro de día en Residencia Moreto."
};

/* ───────────────────────── helpers ───────────────────────── */
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ico = (n, cls = "") => `<svg class="ico ${cls}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`;
const heroSvg = fs.readFileSync("src/svg/hero.svg", "utf8");

/* ── Fotos: si existe src/img/<slot>.jpg|png|webp se optimiza a WebP responsive; si no, se usa un placeholder ── */
let sharp = null;
try { sharp = (await import("sharp")).default; } catch { console.warn("sharp no disponible: las fotos se copian sin optimizar"); }
const FOUND = {};
if (fs.existsSync("src/img")) {
  for (const f of fs.readdirSync("src/img")) {
    const m = f.match(/^(.+)\.(jpe?g|png|webp|avif)$/i);
    if (!m) continue;
    let w = 1600, h = 1067;
    if (sharp) {
      const md = await sharp(`src/img/${f}`).metadata();
      [w, h] = md.orientation && md.orientation >= 5 ? [md.height, md.width] : [md.width, md.height];
    }
    FOUND[m[1]] = { file: f, w, h };
  }
}
const photoJobs = [];
const queued = new Set();
const queue = (name, fn) => { if (!queued.has(name)) { queued.add(name); photoJobs.push(fn); } };
const PH_COLORS = [["#14495c", "#2585a6"], ["#2585a6", "#14495c"], ["#b4500d", "#e8883a"], ["#1a6b88", "#0c2f3d"], ["#0c2f3d", "#2585a6"]];
function placeholderSvg(name, icon, top = false) {
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [c1, c2] = PH_COLORS[h % PH_COLORS.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1067"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="1600" height="1067" fill="url(#g)"/><circle cx="1320" cy="190" r="260" fill="#fff" fill-opacity=".07"/><circle cx="240" cy="940" r="320" fill="#fff" fill-opacity=".06"/><g transform="translate(${top ? 1180 : 640} ${top ? 50 : 373}) scale(${top ? 5 : 13.3})" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round">${ICONS[icon] || ICONS.home}</g></svg>`;
}
function photo(name, alt, { eager = false, sizes = "100vw", icon = "home", top = false } = {}) {
  const attrs = `alt="${esc(alt)}" ${eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'} decoding="async"`;
  const found = FOUND[name];
  if (!found) {
    queue(name, async () => fs.writeFileSync(`dist/img/ph-${name}.svg`, placeholderSvg(name, icon, top)));
    const src = `/img/ph-${name}.svg`;
    return { full: src, tag: `<img src="${src}" width="1600" height="1067" ${attrs}>` };
  }
  if (!sharp) {
    const ext = path.extname(found.file);
    queue(name, async () => fs.copyFileSync(`src/img/${found.file}`, `dist/img/${name}${ext}`));
    const src = `/img/${name}${ext}`;
    return { full: src, tag: `<img src="${src}" width="${found.w}" height="${found.h}" ${attrs}>` };
  }
  const widths = [480, 960, 1600].filter((w) => w < found.w);
  widths.push(Math.min(found.w, 1600));
  const uniq = [...new Set(widths)];
  queue(name, async () => {
    for (const w of uniq) await sharp(`src/img/${found.file}`).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }).toFile(`dist/img/${name}-${w}.webp`);
  });
  const big = uniq[uniq.length - 1];
  const ratio = found.h / found.w;
  return {
    full: `/img/${name}-${big}.webp`,
    tag: `<img src="/img/${name}-${big}.webp" srcset="${uniq.map((w) => `/img/${name}-${w}.webp ${w}w`).join(", ")}" sizes="${sizes}" width="${big}" height="${Math.round(big * ratio)}" ${attrs}>`
  };
}


const ICONS = {
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  wa: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7z"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  cross: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  tree: '<path d="M12 22v-6"/><path d="M12 16a5 5 0 0 0 5-5 4 4 0 0 0-1.5-7.7A4.5 4.5 0 0 0 7.5 4 4 4 0 0 0 7 11a5 5 0 0 0 5 5z"/>',
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>',
  bed: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>',
  drop: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
  wifi: '<path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"/>',
  tv: '<rect x="2" y="7" width="20" height="15" rx="2"/><path d="m17 2-5 5-5-5"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  spark: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 17v4M17 19h4"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  stairs: '<path d="M3 21h5v-5h5v-5h5V6h3"/>',
  door: '<path d="M4 22V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v19M2 22h20"/><circle cx="12.5" cy="12.5" r=".6"/>'
};
const spriteSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" class="sprite" aria-hidden="true" focusable="false"><defs>${Object.entries(ICONS)
  .map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`)
  .join("")}</defs></svg>`;

const brandMark = `<svg class="brand-mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><rect width="48" height="48" rx="14" fill="#14495c"/><path d="M9 38V22a7.5 7.5 0 0 1 15 0v16zM24 38V22a7.5 7.5 0 0 1 15 0v16z" fill="#fff6e8"/><path d="M24 20c-4-3-5-6-3.3-7.6 1.4-1.2 2.7-.7 3.3.8.6-1.5 1.9-2 3.3-.8C28.9 14 28 17 24 20z" fill="#e8883a" transform="translate(0 -1)"/></svg>`;

const NAV = [
  ["La residencia", "/#la-residencia"],
  ["Servicios", "/#servicios"],
  ["Prestaciones", "/#prestaciones"],
  ["Instalaciones", "/#instalaciones"],
  ["Preguntas", "/preguntas-frecuentes/"],
  ["Contacto", "/contacto/"]
];

function header(current) {
  return `<header class="site-header">
  <div class="container header-inner">
    <a class="brand" href="/" aria-label="Residencia Moreto, inicio">${brandMark}<span class="brand-text">Residencia Moreto<small>Geriátrico en Villa Luro</small></span></a>
    <nav class="nav" id="site-nav" aria-label="Principal"><ul>${NAV.map(([t, h]) => `<li><a href="${h}"${h === current ? ' aria-current="page"' : ""}>${t}</a></li>`).join("")}</ul></nav>
    <a class="header-phone" href="tel:${SITE.phoneTel}" data-track="click_phone" aria-label="Llamar al ${SITE.phoneDisplay}">${ico("phone")}<span>${SITE.phoneDisplay}</span></a>
    <a class="btn btn-wa header-cta" href="${waLink(WA_GENERIC)}" target="_blank" rel="noopener" data-track="click_whatsapp">${ico("wa")}WhatsApp</a>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Abrir menú">${ico("menu", "i-open")}${ico("close", "i-close")}</button>
  </div>
</header>`;
}

function footer() {
  const social = [SITE.instagram && ["Instagram", SITE.instagram], SITE.facebook && ["Facebook", SITE.facebook]].filter(Boolean);
  return `<footer class="site-footer">
  <div class="container">
    <div class="footer-cta"><p>¿Tiene dudas? Hablemos, sin compromiso.</p><div class="cta-row"><a class="btn btn-wa" href="${waLink(WA_GENERIC)}" target="_blank" rel="noopener" data-track="click_whatsapp">${ico("wa")}WhatsApp</a><a class="btn btn-outline-light" href="tel:${SITE.phoneTel}" data-track="click_phone">${ico("phone")}${SITE.phoneDisplay}</a></div></div>
    <div class="footer-grid">
      <div>
        <a class="brand" href="/" aria-label="Residencia Moreto, inicio">${brandMark}<span class="brand-text">Residencia Moreto<small>Geriátrico en Villa Luro</small></span></a>
        <p>Cuidado, estimulación y compañía para adultos mayores, con el respeto y la dignidad que cada persona merece.</p>
      </div>
      <div><h2>Navegación</h2><ul>${NAV.map(([t, h]) => `<li><a href="${h}">${t}</a></li>`).join("")}</ul></div>
      <div><h2>Servicios</h2><ul>${Object.values(SERVICES).map((s) => `<li><a href="${s.path}">${s.name}</a></li>`).join("")}</ul></div>
      <div><h2>Contacto</h2>
        <ul>
          <li><a href="tel:${SITE.phoneTel}" data-track="click_phone">${SITE.phoneDisplay}</a></li>
          <li><a href="${waLink(WA_GENERIC)}" target="_blank" rel="noopener" data-track="click_whatsapp">WhatsApp</a></li>
          <li><a data-email="${SITE.email.replace("@", " [at] ")}" href="/contacto/" data-track="click_email">Escribirnos por email</a></li>
          <li><a href="${mapsLink}" target="_blank" rel="noopener">${SITE.street}, ${SITE.locality}, CABA</a></li>
          <li>Centro de día: ${SITE.centroDia.toLowerCase()}</li>
          ${social.map(([n, u]) => `<li><a href="${u}" target="_blank" rel="noopener me">${n}</a></li>`).join("")}
        </ul>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© ${new Date(SITE.lastmod).getFullYear()} Residencia Moreto. Todos los derechos reservados.${SITE.titular ? " " + esc(SITE.titular) + "." : ""}</span>
      <span><a href="/privacidad/">Política de privacidad</a>${SITE.agencyCredit ? ` · Sitio web: <a href="${SITE.agencyCredit.url}" target="_blank" rel="noopener nofollow">${esc(SITE.agencyCredit.name)}</a>` : ""}</span>
    </div>
  </div>
</footer>
<nav class="action-bar" aria-label="Acciones rápidas">
  <a class="a-call" href="tel:${SITE.phoneTel}" data-track="click_phone">${ico("phone")}Llamar</a>
  <a class="a-wa" href="${waLink(WA_GENERIC)}" target="_blank" rel="noopener" data-track="click_whatsapp">${ico("wa")}WhatsApp</a>
  <a class="a-visit" href="/contacto/#formulario" data-track="click_visit">${ico("calendar")}Visita</a>
</nav>`;
}

function leadForm(id, { title, sub, button, preset, compact = false, tag = "h3" }) {
  const opts = [
    ["", "Seleccione una opción"],
    ["permanente", "Residencia permanente"],
    ["breve", "Residencia breve"],
    ["dia", "Centro de día"],
    ["no-se", "Todavía no lo sé: necesito orientación"]
  ];
  const endpoint = SITE.formMode === "endpoint" && SITE.formEndpoint;
  return `<form class="lead-form" id="${id}" novalidate data-mode="${endpoint ? "endpoint" : "whatsapp"}"${endpoint ? ` data-endpoint="${esc(SITE.formEndpoint)}"` : ""}>
  <${tag}>${title}</${tag}>
  <p class="sub">${sub}</p>
  <div class="field"><label for="${id}-nombre">Nombre y apellido</label><input id="${id}-nombre" name="nombre" type="text" autocomplete="name" required aria-describedby="${id}-nombre-e"><p class="err" id="${id}-nombre-e">Escriba su nombre para que sepamos cómo llamarlo.</p></div>
  <div class="field"><label for="${id}-tel">Teléfono</label><input id="${id}-tel" name="telefono" type="tel" inputmode="tel" autocomplete="tel" required aria-describedby="${id}-tel-e"><p class="err" id="${id}-tel-e">Ingrese un teléfono válido, con código de área.</p></div>
  <div class="field"><label for="${id}-serv">¿Qué le interesa?</label><select id="${id}-serv" name="servicio" required aria-describedby="${id}-serv-e">${opts
    .map(([v, t]) => `<option value="${v}"${v === preset ? " selected" : ""}>${t}</option>`)
    .join("")}</select><p class="err" id="${id}-serv-e">Elija una opción para orientarlo mejor.</p></div>
  ${compact ? "" : `<div class="field"><label for="${id}-mail">Email <span class="opt">(opcional)</span></label><input id="${id}-mail" name="email" type="email" autocomplete="email"><p class="err">Revise el formato del email.</p></div>`}
  ${compact ? "" : `<div class="field"><label for="${id}-msg">Mensaje <span class="opt">(opcional)</span></label><textarea id="${id}-msg" name="mensaje" rows="3" aria-describedby="${id}-msg-h"></textarea><p class="hint" id="${id}-msg-h">Cuéntenos brevemente su situación. Por su privacidad, no incluya diagnósticos ni datos de salud: los hablamos por teléfono o en la visita.</p></div>`}
  <div class="hp" aria-hidden="true"><label>No completar<input type="text" name="sitio_web" tabindex="-1" autocomplete="off"></label></div>
  ${SITE.turnstileSiteKey && endpoint ? `<div class="cf-turnstile" data-sitekey="${esc(SITE.turnstileSiteKey)}"></div>` : ""}
  <div class="consent"><input type="checkbox" id="${id}-ok" name="consentimiento" required><div><label for="${id}-ok">Acepto que Residencia Moreto use mis datos para responder esta consulta, según la <a href="/privacidad/" target="_blank" rel="noopener">política de privacidad</a>.</label><p class="err" id="${id}-ok-e" role="alert">Necesitamos su consentimiento para poder contactarlo.</p></div></div>
  <button class="btn btn-primary btn-block" type="submit">${button}</button>
  <p class="form-status" role="status" aria-live="polite"></p>
  <p class="form-after">${endpoint ? "Un profesional de la residencia lo contactará a la brevedad." : "Al enviar, pasará a WhatsApp con su consulta ya escrita para que nos la mande con un toque."}</p>
</form>`;
}

function layout({ title, desc, path: p, current, body, schema = [], noindex = false, ogTitle }) {
  const url = SITE.url + p;
  const graph = { "@context": "https://schema.org", "@graph": schema };
  return `<!doctype html>
<html lang="es-AR" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="${noindex ? "noindex,follow" : "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1"}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="${SITE.themeColor}">
<meta name="format-detection" content="telephone=no">
<meta name="geo.region" content="AR-C"><meta name="geo.placename" content="Villa Luro, Buenos Aires">
<meta property="og:type" content="website"><meta property="og:locale" content="es_AR"><meta property="og:site_name" content="Residencia Moreto">
<meta property="og:title" content="${esc(ogTitle || title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${SITE.url}/og-image.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Residencia Moreto, geriátrico en Villa Luro, Buenos Aires">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(ogTitle || title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${SITE.url}/og-image.png">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/fonts/figtree-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/fraunces-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/styles.css">
<script type="application/ld+json">${JSON.stringify(graph)}</script>
${SITE.turnstileSiteKey && SITE.formMode === "endpoint" ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' : ""}
</head>
<body data-wa="${SITE.whatsapp}">
${spriteSvg}
<a class="skip" href="#contenido">Saltar al contenido</a>
${header(current)}
<main id="contenido">
${body}
</main>
${footer()}
<script src="/assets/main.js" defer></script>
</body>
</html>`;
}

/* ───────────────────────── structured data ───────────────────────── */
const orgId = `${SITE.url}/#organization`;
const business = {
  "@type": "LocalBusiness",
  "@id": orgId,
  name: SITE.name,
  alternateName: "Geriátrico Residencia Moreto",
  description: "Residencia geriátrica en Villa Luro, Ciudad de Buenos Aires: residencia permanente, residencia breve y centro de día para adultos mayores.",
  url: SITE.url + "/",
  telephone: SITE.phoneSchema,
  image: `${SITE.url}/og-image.png`,
  logo: `${SITE.url}/apple-touch-icon.png`,
  address: { "@type": "PostalAddress", streetAddress: SITE.street, addressLocality: SITE.locality, addressRegion: SITE.region, addressCountry: "AR" },
  areaServed: ["Villa Luro", "Floresta", "Vélez Sarsfield", "Villa Real", "Mataderos", "Parque Avellaneda", "Ciudad Autónoma de Buenos Aires"].map((n) => ({ "@type": "Place", name: n })),
  hasMap: mapsLink,
  contactPoint: [{ "@type": "ContactPoint", telephone: SITE.phoneSchema, contactType: "customer service", areaServed: "AR", availableLanguage: "es" }],
  makesOffer: Object.values(SERVICES).map((s) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: s.name, description: s.short, url: SITE.url + s.path } })),
  sameAs: [SITE.instagram, SITE.facebook].filter(Boolean)
};
const website = { "@type": "WebSite", "@id": `${SITE.url}/#website`, url: SITE.url + "/", name: SITE.name, inLanguage: "es-AR", publisher: { "@id": orgId } };
const crumbs = (items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE.url + p }))
});
const crumbHtml = (items) =>
  `<nav class="crumbs" aria-label="Migas de pan"><ol>${items.map(([n, p], i) => (i === items.length - 1 ? `<li aria-current="page">${n}</li>` : `<li><a href="${p}">${n}</a></li>`)).join("")}</ol></nav>`;

/* ───────────────────────── FAQ content ───────────────────────── */
const FAQ = [
  ["¿Qué modalidades de atención ofrecen?", "<p>Ofrecemos tres: <a href=\"/residencia-permanente/\">residencia permanente</a> para estadías prolongadas, <a href=\"/residencia-breve/\">residencia breve</a> (por ejemplo, para un posoperatorio o para que la familia que cuida descanse) y <a href=\"/centro-de-dia/\">centro de día</a>, de lunes a viernes de 9 a 16 hs.</p>", "Ofrecemos tres modalidades: residencia permanente para estadías prolongadas, residencia breve (por ejemplo, para un posoperatorio o para que la familia que cuida descanse) y centro de día, de lunes a viernes de 9 a 16 hs."],
  ["¿Cuánto cuesta?", "<p>El valor depende de la modalidad, del tipo de habitación y de la asistencia que necesite su familiar. Para darle un número claro y sin compromiso, necesitamos conocer su situación: llámenos o escríbanos por WhatsApp y se lo informamos.</p>", "El valor depende de la modalidad, del tipo de habitación y de la asistencia que necesite su familiar. Llámenos o escríbanos por WhatsApp y le informamos un presupuesto sin compromiso."],
  ["¿Trabajan con PAMI, obras sociales o prepagas?", "<p>Cada cobertura tiene sus propias condiciones. Consúltenos indicando el nombre de la obra social, prepaga o programa y le informamos qué opciones hay en su caso.</p>", "Cada cobertura tiene sus propias condiciones. Consúltenos indicando la obra social, prepaga o programa y le informamos qué opciones hay en su caso."],
  ["¿Reciben personas con Alzheimer u otras demencias?", "<p>Cada situación es distinta. Cuéntenos cómo está su familiar (movilidad, medicación, necesidad de supervisión) y lo evaluamos juntos. Si podemos brindarle el cuidado que necesita, se lo decimos; y si no, se lo decimos con la misma franqueza.</p>", "Cada situación es distinta. Cuéntenos cómo está su familiar y lo evaluamos juntos. Si podemos brindarle el cuidado que necesita, se lo decimos; y si no, también."],
  ["¿Puedo conocer la residencia antes de decidir?", "<p>Sí, y se lo recomendamos. Puede <a href=\"/contacto/#formulario\">agendar una visita</a> por teléfono (" + SITE.phoneDisplay + "), por WhatsApp o con el formulario.</p>", "Sí, y se lo recomendamos. Puede agendar una visita por teléfono, por WhatsApp o con el formulario del sitio."],
  ["¿Hay atención médica y emergencias?", "<p>Contamos con control médico, psiquiátrico y nutricional a cargo de especialistas, servicio de enfermería y atención de emergencias médicas las 24 hs. Cuando nos visite, le explicamos cómo funciona en el día a día.</p>", "Contamos con control médico, psiquiátrico y nutricional a cargo de especialistas, servicio de enfermería y atención de emergencias médicas las 24 hs."],
  ["¿Cómo funciona el centro de día?", "<p>Su familiar pasa el día en la residencia, de lunes a viernes de 9 a 16 hs, acompañado y en un ambiente cuidado, y vuelve a su casa. Es una buena opción para quien no necesita mudarse pero sí compañía y actividades durante el día.</p>", "Su familiar pasa el día en la residencia, de lunes a viernes de 9 a 16 hs, acompañado y en un ambiente cuidado, y vuelve a su casa."],
  ["¿Dónde están y cómo llego?", `<p>Estamos en ${SITE.street}, ${SITE.locality}, Ciudad de Buenos Aires, cerca del Parque Avellaneda y del límite con Floresta. <a href="${mapsLink}" target="_blank" rel="noopener">Ver cómo llegar en Google Maps</a>.</p>`, `Estamos en ${SITE.street}, ${SITE.locality}, Ciudad de Buenos Aires, cerca del Parque Avellaneda y del límite con Floresta.`],
  ["¿Cuál es el primer paso?", "<p>Llamarnos al " + SITE.phoneDisplay + " o escribirnos por WhatsApp. Le hacemos algunas preguntas sobre su familiar, le contamos cómo trabajamos y, si le parece, coordinamos una visita.</p>", "Llamarnos o escribirnos por WhatsApp. Le hacemos algunas preguntas sobre su familiar, le contamos cómo trabajamos y, si le parece, coordinamos una visita."]
];
const faqSchema = (items) => ({
  "@type": "FAQPage",
  mainEntity: items.map(([q, , plain]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: plain } }))
});
const faqHtml = (items) =>
  `<div class="faq">${items.map(([q, a]) => `<details><summary>${q}${ico("chev")}</summary><div class="answer">${a}</div></details>`).join("")}</div>`;

const ctaBand = (title, text) => `<section class="section" aria-labelledby="cta-final"><div class="container"><div class="cta-band reveal"><div><h2 id="cta-final">${title}</h2><p>${text}</p></div><div class="cta-row"><a class="btn btn-wa" href="${waLink(WA_GENERIC)}" target="_blank" rel="noopener" data-track="click_whatsapp">${ico("wa")}Escribir por WhatsApp</a><a class="btn btn-light" href="tel:${SITE.phoneTel}" data-track="click_phone">${ico("phone")}Llamar al ${SITE.phoneDisplay}</a></div></div></div></section>`;

/* ───────────────────────── pages ───────────────────────── */
const pages = [];

/* HOME */
const HERO_SLIDES = [
  ["hero-1", "Fachada de la Residencia Moreto, en Villa Luro"],
  ["hero-2", "Residentes y personal haciendo ejercicio al aire libre en el jardín"],
  ["hero-3", "Hall de entrada y escalera de la residencia"]
];
const GALLERY = [
  { name: "jardin", cat: "Actividades", title: "Ejercicio al aire libre", text: "Actividad física grupal en el jardín.", alt: "Residentes y personal realizando ejercicio grupal en el jardín, bajo un toldo", icon: "tree" },
  { name: "musica", cat: "Actividades", title: "Música y guitarra", text: "Propuestas con música para estimular y compartir.", alt: "Una profesional toca la guitarra mientras una residente aplaude", icon: "music" },
  { name: "arcos", cat: "Espacios", title: "Galería con arcos", text: "Del patio al jardín.", alt: "Galería con arcos que da al patio y al jardín de la residencia", icon: "home" },
  { name: "escalera", cat: "Espacios", title: "Escalera principal", text: "Circulación entre plantas.", alt: "Escalera con baranda de hierro y paredes verdes", icon: "stairs" },
  { name: "hall", cat: "Espacios", title: "Hall de planta baja", text: "El ingreso a la casa.", alt: "Hall de planta baja con la escalera al fondo", icon: "door" },
  { name: "cocina", cat: "Espacios", title: "Cocina", text: "La cocina de la residencia.", alt: "Cocina con mesada, cocina a gas y alacenas de madera", icon: "utensils" },
  { name: "puerta", cat: "Espacios", title: "Entrada", text: `${SITE.street}, ${SITE.locality}.`, alt: `Puerta de entrada de la residencia, ${SITE.street}`, icon: "door" }
];
const PRESTACIONES = {
  salud: ["Control médico a cargo de especialistas", "Control psiquiátrico a cargo de especialistas", "Control nutricional a cargo de especialistas", "Servicio de enfermería", "Emergencias médicas las 24 hs"],
  estim: ["Estimulación neurocognitiva y musicoterapia", "Talleres de estimulación física"],
  social: ["Actividades culturales y sociales", "Taller de cine y literatura", "Eventos temáticos mensuales con las familias"]
};
const AMENITIES = [["tree", "Amplio parque"], ["utensils", "Comedor espacioso"], ["bed", "Habitaciones confortables"], ["drop", "Baños especiales"], ["users", "Salón de usos múltiples"], ["bell", "Sistema de llamadores"], ["flame", "Calefacción central"], ["tv", "TV con cable"], ["wifi", "WiFi"]];

const svcCard = (key, who, ticks) => {
  const s = SERVICES[key];
  const p = photo("svc-" + key, "", { sizes: "(min-width:900px) 380px, 100vw", icon: { permanente: "home", breve: "bed", dia: "sun" }[key], top: true });
  return `<article class="svc reveal">${p.tag}<div class="svc-body"><h3>${s.name}</h3><p>${who}</p><ul class="ticks">${ticks.map((t) => `<li>${ico("check")}<span>${t}</span></li>`).join("")}</ul><a class="btn btn-light btn-block" href="/contacto/?servicio=${key}#formulario" data-track="click_cta_${key}">Consultar por ${s.name.toLowerCase()}</a><p class="more"><a href="${s.path}">Ver detalles de ${s.name.toLowerCase()}</a></p></div></article>`;
};

const heroSlides = HERO_SLIDES.map(([n, alt], i) => `<div class="hero-slide${i === 0 ? " is-active" : ""}"${i ? ' aria-hidden="true"' : ""}>${photo(n, alt, { eager: i === 0, sizes: "100vw", icon: ["home", "tree", "stairs"][i], top: true }).tag}</div>`).join("");
const heroDots = HERO_SLIDES.map((_, i) => `<button class="dot" type="button" aria-label="Ver foto ${i + 1} de ${HERO_SLIDES.length}" aria-current="${i === 0}"></button>`).join("");

const slidesHtml = GALLERY.map((g, i) => {
  const p = photo("g-" + g.name, g.alt, { sizes: "(min-width:1160px) 1120px, 100vw", icon: g.icon });
  return `<button class="slide${i === 0 ? " is-active" : ""}" type="button" data-full="${p.full}" data-title="${esc(g.title)}" data-text="${esc(g.text)}" data-alt="${esc(g.alt)}" aria-label="Ampliar foto: ${esc(g.title)}">${p.tag}<span class="zoom">${ico("expand")}</span></button>`;
}).join("");
const thumbsHtml = GALLERY.map((g, i) => `<li><button class="thumb" type="button" aria-label="Ver foto ${i + 1} de ${GALLERY.length}: ${esc(g.title)}" aria-current="${i === 0}">${photo("g-" + g.name, "", { sizes: "150px", icon: g.icon }).tag}</button></li>`).join("");

const teamSection = SITE.team.length
  ? `<section class="section" id="equipo" aria-labelledby="h-equipo"><div class="container"><div class="section-head center reveal"><span class="eyebrow">El equipo</span><h2 id="h-equipo">Las personas que <em>lo cuidan</em></h2><p class="lead">Profesionales con nombre y rostro, para que sepa con quién va a hablar.</p></div><div class="team reveal">${SITE.team
      .map((m, i) => `<article class="person"><div class="photo">${photo("equipo-" + (i + 1), `${m.name}, ${m.role}`, { sizes: "280px", icon: "users" }).tag}</div><div class="person-body"><h3>${esc(m.name)}</h3><p>${esc(m.role)}</p>${m.matricula ? `<p>${esc(m.matricula)}</p>` : ""}</div></article>`)
      .join("")}</div></div></section>`
  : "";

const statsHtml = SITE.stats
  .map((s) => `<li class="stat reveal"><div class="lbl">${s.label}</div><span class="badge-ico">${ico(s.icon)}</span><div class="num" data-count="${s.value}">${s.value}${s.suffix ? `<small>${s.suffix}</small>` : ""}</div><p>${s.text}</p></li>`)
  .join("");

const aboutPhoto = photo("fachada", "Fachada blanca con techos de tejas de la Residencia Moreto", { sizes: "(min-width:900px) 540px, 100vw", icon: "home" });
const visitPhoto = photo("visita", "", { sizes: "100vw", icon: "heart", top: true });

pages.push({
  file: "index.html",
  title: "Geriátrico en Villa Luro y Floresta | Residencia Moreto",
  ogTitle: "Residencia Moreto: geriátrico en Villa Luro",
  desc: "Residencia geriátrica en Villa Luro, cerca de Floresta y del Parque Avellaneda. Residencia permanente, breve y centro de día. Agende su visita: 4672-3817.",
  path: "/",
  current: "/",
  schema: [business, website, faqSchema(FAQ.slice(0, 5))],
  body: `
<section class="hero" data-hero aria-roledescription="carrusel" aria-label="Fotos de la residencia" aria-labelledby="h1">
  <div class="hero-slides">${heroSlides}</div>
  <div class="container hero-grid">
    <div>
      <span class="eyebrow">Geriátrico en Villa Luro · Ciudad de Buenos Aires</span>
      <h1 id="h1">Un hogar cálido y seguro para su familiar, <em>en Villa Luro</em></h1>
      <p class="lead">Residencia Moreto es un geriátrico cerca del Parque Avellaneda y del límite con Floresta. Ofrecemos residencia permanente, residencia breve y centro de día, con un equipo que cuida, estimula y acompaña a cada persona.</p>
      <div class="cta-row">
        <a class="btn btn-wa" href="${waLink(WA_GENERIC)}" target="_blank" rel="noopener" data-track="click_whatsapp">${ico("wa")}Escribir por WhatsApp</a>
        <a class="btn btn-orange" href="/contacto/#formulario" data-track="click_visit">${ico("calendar")}Agendar una visita</a>
      </div>
      <div class="hero-phone"><span class="ph-ico">${ico("phone")}</span><div><small>¿Prefiere hablar? Llámenos</small><a href="tel:${SITE.phoneTel}" data-track="click_phone">${SITE.phoneDisplay}</a></div></div>
    </div>
    <div class="hero-formcol">${leadForm("form-hero", { title: "Solicite asesoramiento", sub: "Deje sus datos y lo contactamos para orientarlo.", button: "Solicitar asesoramiento", compact: true, tag: "h2" })}</div>
  </div>
  <div class="hero-controls" role="group" aria-label="Control de fotos">${heroDots}<button class="pp" type="button" aria-pressed="false" aria-label="Pausar cambio automático de fotos">${ico("pause", "i-pause")}${ico("play", "i-play")}</button></div>
</section>

<section class="section" id="la-residencia" aria-labelledby="h-res">
  <div class="container split">
    <div class="reveal">
      <span class="eyebrow">La residencia</span>
      <h2 id="h-res">Bienvenidos a <em>Residencia Moreto</em></h2>
      <p>Estamos en Villa Luro, cerca del emblemático Parque Avellaneda y del límite con Floresta. Es una casa con patio, parque y espacios para compartir, pensada para que cada residente esté cómodo, acompañado y a gusto.</p>
      <p>Acompañamos a cada persona respetando su autonomía y su independencia, con un equipo interdisciplinario que pone a la persona en el centro del cuidado.</p>
      <div class="contact-link"><a class="btn btn-orange" href="/contacto/#formulario" data-track="click_visit">${ico("calendar")}Agendar una visita</a><div><small>¿Necesita asesoramiento?</small><a class="tel" href="tel:${SITE.phoneTel}" data-track="click_phone">${SITE.phoneDisplay}</a></div></div>
    </div>
    <div class="frame"><div class="photo">${aboutPhoto.tag}</div></div>
  </div>
</section>

<section class="section section-bg" id="galeria" aria-labelledby="h-gal">
  <div class="container">
    <div class="section-head reveal"><span class="eyebrow">Conozca la casa</span><h2 id="h-gal">Un recorrido por <em>la residencia</em></h2><p class="lead">Espacios y actividades del día a día. Toque una foto para verla en grande.</p></div>
    <div class="stage reveal" data-gallery role="group" aria-roledescription="carrusel" aria-label="Fotos de la residencia">
      <div class="stage-main">${slidesHtml}<button class="st-btn st-prev" type="button" aria-label="Foto anterior">${ico("arrow")}</button><button class="st-btn st-next" type="button" aria-label="Foto siguiente">${ico("arrow")}</button></div>
      <div class="stage-info"><p class="stage-cap" aria-live="polite"><strong>${GALLERY[0].title}</strong><span>${GALLERY[0].text}</span></p><span class="stage-count">1 / ${GALLERY.length}</span></div>
      <ul class="thumbs">${thumbsHtml}</ul>
    </div>
  </div>
  <dialog class="lightbox" id="lightbox" aria-label="Foto ampliada"><div class="lb-inner"><div class="lb-stage"><button class="lb-btn lb-close" type="button" aria-label="Cerrar foto">${ico("close")}</button><button class="lb-btn lb-prev" type="button" aria-label="Foto anterior">${ico("arrow")}</button><img alt=""><button class="lb-btn lb-next" type="button" aria-label="Foto siguiente">${ico("arrow")}</button></div><div class="lb-cap" aria-live="polite"></div></div></dialog>
</section>

${teamSection}

<section class="section" id="servicios" aria-labelledby="h-serv">
  <div class="container">
    <div class="section-head center reveal"><span class="eyebrow">Servicios</span><h2 id="h-serv">Servicios para cada <em>necesidad</em></h2><p class="lead">Cada familia llega con una situación distinta. Elija la modalidad que mejor se ajuste y consúltenos: lo orientamos sin compromiso.</p></div>
    <div class="svc-grid">
      ${svcCard("permanente", "Para quien necesita un lugar donde vivir, con cuidado y compañía todos los días.", ["Hotelería completa", "Asistencia sociosanitaria", "Estimulación y vida social"])}
      ${svcCard("breve", "Para recuperarse después de una operación, o para que la familia que cuida pueda descansar.", ["Estadía por el tiempo que se necesite", "Cuidado y asistencia durante la estadía", "Tranquilidad para el cuidador familiar"])}
      ${svcCard("dia", "Para quien prefiere seguir viviendo en su casa pero necesita compañía y actividades durante el día.", [SITE.centroDia, "Acompañamiento en un ambiente cuidado", "Sin dejar su domicilio"])}
    </div>
    <p class="help reveal">Muchas familias llegan sin saber qué modalidad les conviene, y está bien que sea así. Llámenos al <a class="tel" href="tel:${SITE.phoneTel}" data-track="click_phone">${SITE.phoneDisplay}</a> o <a href="${waLink(WA_GENERIC)}" target="_blank" rel="noopener" data-track="click_whatsapp">escríbanos por WhatsApp</a> y lo charlamos: le preguntamos cómo está su familiar y le decimos con franqueza qué le queda mejor.</p>
  </div>
</section>

<section class="section section-blue" id="prestaciones" aria-labelledby="h-prest">
  <div class="container">
    <ul class="stats" aria-label="La residencia en cifras">${statsHtml}</ul>
    <div class="section-head center reveal"><span class="eyebrow">Prestaciones</span><h2 id="h-prest">Nuestras <em>prestaciones</em></h2><p class="lead">Cuidado de la salud, estimulación y vida social para que cada día sea seguro, activo y acompañado.</p></div>
    <div class="cols-3">
      <article class="col-block reveal">${ico("cross", "wm")}<div class="iconbox">${ico("cross")}</div><h3>Salud y cuidados</h3><p class="sub">Control y atención médica para cada residente, todos los días.</p><ul class="ticks">${PRESTACIONES.salud.map((t) => `<li>${ico("check")}<span>${t}</span></li>`).join("")}</ul><a class="btn btn-ghost btn-sm" href="/contacto/?servicio=no-se#formulario" data-track="click_cta_salud">Consultar por salud y cuidados</a></article>
      <article class="col-block reveal">${ico("spark", "wm")}<div class="iconbox">${ico("spark")}</div><h3>Estimulación</h3><p class="sub">Talleres pensados para potenciar las habilidades cognitivas y físicas.</p><ul class="ticks">${PRESTACIONES.estim.map((t) => `<li>${ico("check")}<span>${t}</span></li>`).join("")}</ul><a class="btn btn-ghost btn-sm" href="/contacto/?servicio=no-se#formulario" data-track="click_cta_estimulacion">Consultar por estimulación</a></article>
      <article class="col-block reveal">${ico("users", "wm")}<div class="iconbox">${ico("users")}</div><h3>Vida social y cultura</h3><p class="sub">Actividades para compartir, disfrutar y mantener el vínculo con la familia.</p><ul class="ticks">${PRESTACIONES.social.map((t) => `<li>${ico("check")}<span>${t}</span></li>`).join("")}</ul><a class="btn btn-ghost btn-sm" href="/contacto/?servicio=no-se#formulario" data-track="click_cta_vida_social">Consultar por vida social</a></article>
    </div>
  </div>
</section>

<section class="section" id="instalaciones" aria-labelledby="h-inst">
  <div class="container">
    <div class="section-head center reveal"><span class="eyebrow">Instalaciones</span><h2 id="h-inst">Instalaciones pensadas para su <em>bienestar</em></h2><p class="lead">Amplias comodidades para que los residentes se sientan como en su propio hogar.</p></div>
    <ul class="amenities reveal">${AMENITIES.map(([i, t]) => `<li><span class="ib">${ico(i)}</span>${t}</li>`).join("")}</ul>
    <div class="cta-row center mt-2 reveal"><a class="btn btn-orange" href="/contacto/#formulario" data-track="click_visit">${ico("calendar")}Coordinar una visita</a></div>
  </div>
</section>

<section class="visit" aria-labelledby="h-visit">
  ${visitPhoto.tag}
  <div class="container visit-grid">
    <div>
      <h2 id="h-visit">Venga a <em>conocernos</em></h2>
      <p>Recorra la casa y el parque, converse con el equipo y haga todas las preguntas que necesite. La visita es sin compromiso.</p>
      <ul><li>${ico("check")}<span>Conozca los espacios donde su familiar pasaría el día</span></li><li>${ico("check")}<span>Hable con el equipo y plantee todas sus dudas</span></li><li>${ico("check")}<span>Pida un presupuesto claro para su caso</span></li></ul>
    </div>
    <div class="cta-row"><a class="btn btn-orange" href="/contacto/#formulario" data-track="click_visit">${ico("calendar")}Coordinar una visita</a><a class="btn btn-outline-light" href="tel:${SITE.phoneTel}" data-track="click_phone">${ico("phone")}Llamar al ${SITE.phoneDisplay}</a></div>
  </div>
</section>

<section class="section" aria-labelledby="h-pasos">
  <div class="container">
    <div class="section-head center reveal"><span class="eyebrow">Primer paso</span><h2 id="h-pasos">Cómo empezar, sin apuro y <em>sin compromiso</em></h2><p class="lead">Elegir una residencia es una decisión grande. Lo acompañamos en cada etapa.</p></div>
    <ol class="steps reveal">
      <li><h3>Nos contacta</h3><p>Por teléfono, WhatsApp o formulario. Respondemos sus dudas.</p></li>
      <li><h3>Conversamos</h3><p>Nos cuenta cómo está su familiar y qué necesita.</p></li>
      <li><h3>Visita la residencia</h3><p>Conoce los espacios y al equipo, y ve cómo es el día a día.</p></li>
      <li><h3>Coordinamos el ingreso</h3><p>Si decide avanzar, organizamos juntos los próximos pasos.</p></li>
    </ol>
  </div>
</section>

<section class="section section-bg" aria-labelledby="h-costos">
  <div class="container split">
    <div class="reveal"><span class="eyebrow">Costos y coberturas</span><h2 id="h-costos">Le informamos el valor con <em>claridad</em></h2>
      <p>El valor depende de la modalidad, del tipo de habitación y de la asistencia que necesite su familiar. Le pasamos un presupuesto sin compromiso, por teléfono o en la visita.</p>
      <p>Si cuenta con obra social, prepaga o PAMI, indíquenoslo al consultar y le explicamos qué opciones existen en su caso.</p></div>
    <div class="reveal"><ul class="ticks"><li>${ico("check")}<span>Presupuesto sin compromiso</span></li><li>${ico("check")}<span>Consulta de cobertura de obra social, prepaga o PAMI</span></li><li>${ico("check")}<span>Orientación honesta sobre la modalidad más adecuada</span></li></ul><div class="cta-row"><a class="btn btn-wa" href="${waLink("Hola, quiero pedir un presupuesto en Residencia Moreto.")}" target="_blank" rel="noopener" data-track="click_whatsapp">${ico("wa")}Pedir presupuesto por WhatsApp</a></div></div>
  </div>
</section>

<section class="section" id="faq" aria-labelledby="h-faq">
  <div class="container">
    <div class="section-head center reveal"><span class="eyebrow">Preguntas frecuentes</span><h2 id="h-faq">Lo que las familias suelen <em>preguntar</em></h2></div>
    <div class="reveal">${faqHtml(FAQ.slice(0, 5))}</div>
    <p class="center mt-2 reveal"><a class="link-arrow" href="/preguntas-frecuentes/">Ver todas las preguntas ${ico("arrow")}</a></p>
  </div>
</section>

<section class="section section-blue" id="contacto" aria-labelledby="h-contacto">
  <div class="container contact-grid">
    <div class="reveal">
      <span class="eyebrow">Contacto</span><h2 id="h-contacto">¿Desea <em>visitarnos</em>?</h2>
      <p class="lead">Escríbanos o llámenos. Un profesional de la residencia le responde y coordina la visita.</p>
      ${contactList()}
      <a class="btn btn-wa" href="${waLink(WA_GENERIC)}" target="_blank" rel="noopener" data-track="click_whatsapp">${ico("wa")}Escribir por WhatsApp</a>
      ${mapBlock()}
    </div>
    <div class="reveal">${leadForm("form-home", { title: "Agende su visita", sub: "Complete los datos y nos ponemos en contacto para coordinar.", button: "Quiero agendar mi visita", tag: "h3" })}
      <h3 class="visually-hidden">Qué sucede después de enviar su consulta</h3>
      <ol class="steps mini mt-1"><li><h3>Recibimos su consulta</h3><p>La leemos con atención.</p></li><li><h3>Le respondemos</h3><p>Por teléfono o WhatsApp.</p></li><li><h3>Coordinamos la visita</h3><p>Día y hora a su medida.</p></li></ol>
    </div>
  </div>
</section>`
});

function mapBlock() {
  const src = `https://www.google.com/maps?q=${encodeURIComponent(SITE.mapQuery)}&output=embed`;
  return `<div class="map"><iframe src="${src.replace(/&/g, "&amp;")}" title="Mapa: Residencia Moreto, ${SITE.street}, ${SITE.locality}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>
  <p class="mt-1"><a class="link-arrow" href="${mapsLink}" target="_blank" rel="noopener" >Abrir en Google Maps ${ico("arrow")}</a></p>`;
}

function contactList() {
  return `<ul class="contact-list">
    <li><span class="ci">${ico("phone")}</span><div><small>Teléfono</small><a href="tel:${SITE.phoneTel}" data-track="click_phone">${SITE.phoneDisplay}</a></div></li>
    <li><span class="ci">${ico("mail")}</span><div><small>Email</small><a data-email="${SITE.email.replace("@", " [at] ")}" href="/contacto/" data-track="click_email">Escribirnos por email</a><noscript> · escríbanos por WhatsApp o teléfono</noscript></div></li>
    <li><span class="ci">${ico("pin")}</span><div><small>Dirección</small><a href="${mapsLink}" target="_blank" rel="noopener">${SITE.street}, ${SITE.locality}, CABA</a></div></li>
    <li><span class="ci">${ico("clock")}</span><div><small>Centro de día</small><span class="val">${SITE.centroDia}</span></div></li>
  </ul>`;
}

/* SERVICE PAGES */
function servicePage(key, cfg) {
  const s = SERVICES[key];
  const items = [["Inicio", "/"], [s.name, s.path]];
  const related = Object.entries(SERVICES).filter(([k]) => k !== key);
  return {
    file: s.path.slice(1) + "index.html",
    title: cfg.title,
    desc: cfg.desc,
    path: s.path,
    current: "/#servicios",
    schema: [business, website, crumbs(items), {
      "@type": "Service", "@id": SITE.url + s.path + "#service", name: s.name + " en Villa Luro", serviceType: s.name, description: cfg.desc,
      provider: { "@id": orgId }, areaServed: { "@type": "Place", name: "Villa Luro, Floresta y alrededores, Ciudad de Buenos Aires" }, url: SITE.url + s.path
    }, faqSchema(cfg.faq)],
    body: `
<section class="page-hero"><div class="container">${crumbHtml(items)}<span class="eyebrow">${s.name}</span><h1>${cfg.h1}</h1><p class="lead">${cfg.lead}</p>
  <div class="cta-row mt-15"><a class="btn btn-wa" href="${waLink(WA_SERVICE[key])}" target="_blank" rel="noopener" data-track="click_whatsapp">${ico("wa")}Consultar por WhatsApp</a><a class="btn btn-ghost" href="/contacto/?servicio=${key}#formulario" data-track="click_visit">${ico("calendar")}Agendar una visita</a></div></div></section>
<section class="section"><div class="container split top">
  <div class="prose reveal">${cfg.body}</div>
  <aside class="card reveal" aria-label="Resumen"><h2 class="h-sm">Qué incluye</h2><ul class="ticks">${cfg.includes.map((t) => `<li>${ico("check")}<span>${t}</span></li>`).join("")}</ul><a class="btn btn-primary" href="/contacto/?servicio=${key}#formulario" data-track="click_cta_${key}">Consultar por ${s.name.toLowerCase()}</a></aside>
</div></section>
<section class="section section-white"><div class="container"><div class="section-head center reveal"><h2>Preguntas sobre ${s.name.toLowerCase()}</h2></div><div class="reveal">${faqHtml(cfg.faq)}</div></div></section>
<section class="section"><div class="container"><div class="section-head reveal"><h2>Otras modalidades</h2></div><div class="related reveal">${related.map(([, r]) => `<a href="${r.path}">${r.name}<span>${r.short}</span></a>`).join("")}</div></div></section>
${ctaBand("Hablemos de su caso", "Cuéntenos la situación de su familiar y lo orientamos, sin compromiso.")}`
  };
}

pages.push(servicePage("permanente", {
  title: "Residencia permanente en Villa Luro | Residencia Moreto",
  desc: "Residencia permanente para adultos mayores en Villa Luro: hotelería, asistencia sociosanitaria y estimulación en un ambiente cálido. Agende su visita.",
  h1: "Residencia permanente para adultos mayores en Villa Luro",
  lead: "Un lugar donde vivir con cuidado, compañía y actividades todos los días, cerca de su familia y del Parque Avellaneda.",
  body: `<h2>Para quién es</h2><p>Para adultos mayores que necesitan un hogar estable donde recibir asistencia, compañía y estimulación de manera continua. Cada caso se conversa y se evalúa antes del ingreso, para asegurarnos de que podamos darle el cuidado que necesita.</p>
<h2>Cómo es la estadía</h2><p>La residencia permanente combina hotelería, asistencia sociosanitaria y propuestas de estimulación y vida social. Cada residente cuenta con control médico, psiquiátrico y nutricional a cargo de especialistas, servicio de enfermería y atención de emergencias médicas las 24 hs.</p>
<p>Los espacios comunes —parque, patio, comedor, sala de música y salón de usos múltiples— invitan a compartir, y las familias participan de encuentros temáticos mensuales.</p>
<h2>Cuánto cuesta</h2><p>El valor depende del tipo de habitación y de la asistencia que necesite cada persona. Le pasamos un presupuesto sin compromiso: <a href="${waLink("Hola, quiero pedir un presupuesto de residencia permanente en Residencia Moreto.")}" target="_blank" rel="noopener">pídalo por WhatsApp</a> o llámenos al ${SITE.phoneDisplay}.</p>`,
  includes: ["Hotelería completa", "Asistencia sociosanitaria", "Control médico, psiquiátrico y nutricional por especialistas", "Servicio de enfermería", "Atención de emergencias médicas las 24 hs", "Estimulación neurocognitiva y talleres de estimulación física", "Actividades culturales y sociales"],
  faq: [FAQ[1], FAQ[2], FAQ[3], FAQ[4]]
}));
pages.push(servicePage("breve", {
  title: "Residencia breve y posoperatorio en Villa Luro | Moreto",
  desc: "Residencia breve en Villa Luro para posoperatorios o para que la familia que cuida pueda descansar. Cuidado y hotelería por el tiempo que se necesite.",
  h1: "Residencia breve y posoperatorio en Villa Luro",
  lead: "Una estadía temporal con cuidado profesional: para recuperarse después de una operación o para que la familia que cuida pueda descansar.",
  body: `<h2>Para quién es</h2><p>Para adultos mayores que necesitan un lugar seguro durante un tiempo limitado: por ejemplo, tras una operación, o mientras quien los cuida habitualmente necesita un respiro.</p>
<h2>Descansar también es cuidar</h2><p>Cuidar a un familiar es una tarea que agota. Una estadía breve le permite descansar con la tranquilidad de que su familiar está acompañado y atendido.</p>
<h2>Cómo es la estadía</h2><p>Durante la residencia breve su familiar cuenta con hotelería, asistencia y el mismo ambiente que el resto de los residentes. Consúltenos por las fechas y la duración que necesita y le informamos disponibilidad y valor.</p>`,
  includes: ["Estadía por el tiempo que se necesite", "Hotelería y asistencia", "Control médico y servicio de enfermería", "Atención de emergencias médicas las 24 hs", "Respiro para el cuidador familiar"],
  faq: [FAQ[1], FAQ[2], FAQ[4], FAQ[8]]
}));
pages.push(servicePage("dia", {
  title: "Centro de día en Villa Luro | Residencia Moreto",
  desc: "Centro de día para adultos mayores en Villa Luro, de lunes a viernes de 9 a 16 hs. Compañía y actividades durante el día, sin dejar su domicilio.",
  h1: "Centro de día para adultos mayores en Villa Luro",
  lead: "Compañía, cuidado y actividades de lunes a viernes de 9 a 16 hs. Su familiar pasa el día acompañado y duerme en su casa.",
  body: `<h2>Para quién es</h2><p>Para adultos mayores que prefieren seguir viviendo en su domicilio pero se benefician de compañía y actividades durante el día. También es una ayuda para las familias que trabajan.</p>
<h2>Cómo funciona</h2><p>El centro de día funciona de lunes a viernes, de 9 a 16 hs. Su familiar llega a la mañana, comparte el día en la residencia y vuelve a su casa por la tarde.</p>
<h2>Cuánto cuesta</h2><p>El valor depende de los días y del tipo de asistencia que se necesite. <a href="${waLink("Hola, quiero pedir un presupuesto del centro de día en Residencia Moreto.")}" target="_blank" rel="noopener">Pídalo por WhatsApp</a> y se lo informamos sin compromiso.</p>`,
  includes: [SITE.centroDia, "Acompañamiento en un ambiente cuidado", "Sin dejar su domicilio", "Espacios de la residencia: parque, patio y salones"],
  faq: [FAQ[1], FAQ[6], FAQ[4], FAQ[7]]
}));

/* FAQ PAGE */
pages.push({
  file: "preguntas-frecuentes/index.html",
  title: "Preguntas frecuentes sobre geriátricos | Residencia Moreto",
  desc: "Respuestas a las dudas más comunes sobre la Residencia Moreto: modalidades, costos, coberturas, visitas y cómo empezar. Geriátrico en Villa Luro.",
  path: "/preguntas-frecuentes/",
  current: "/preguntas-frecuentes/",
  schema: [business, website, crumbs([["Inicio", "/"], ["Preguntas frecuentes", "/preguntas-frecuentes/"]]), faqSchema(FAQ)],
  body: `<section class="page-hero"><div class="container">${crumbHtml([["Inicio", "/"], ["Preguntas frecuentes", "/preguntas-frecuentes/"]])}<span class="eyebrow">Preguntas frecuentes</span><h1>Preguntas frecuentes sobre la residencia</h1><p class="lead">Las dudas más comunes de las familias. Si la suya no está, llámenos o escríbanos.</p></div></section>
<section class="section"><div class="container">${faqHtml(FAQ)}</div></section>
${ctaBand("¿Le quedó alguna duda?", "Respondemos por teléfono y por WhatsApp. Sin compromiso.")}`
});

/* CONTACT PAGE */
pages.push({
  file: "contacto/index.html",
  title: "Contacto y visitas | Residencia Moreto, Villa Luro",
  desc: "Contacte a la Residencia Moreto en Moreto 678, Villa Luro: teléfono 4672-3817, WhatsApp y formulario para agendar su visita.",
  path: "/contacto/",
  current: "/contacto/",
  schema: [business, website, crumbs([["Inicio", "/"], ["Contacto", "/contacto/"]]), { "@type": "ContactPage", url: SITE.url + "/contacto/", name: "Contacto", about: { "@id": orgId } }],
  body: `<section class="page-hero"><div class="container">${crumbHtml([["Inicio", "/"], ["Contacto", "/contacto/"]])}<span class="eyebrow">Contacto</span><h1>¿Desea visitarnos?</h1><p class="lead">Llámenos, escríbanos por WhatsApp o complete el formulario. Un profesional de la residencia lo contacta y coordina la visita.</p></div></section>
<section class="section"><div class="container contact-grid">
  <div>${contactList()}<div class="cta-row"><a class="btn btn-wa" href="${waLink(WA_GENERIC)}" target="_blank" rel="noopener" data-track="click_whatsapp">${ico("wa")}Escribir por WhatsApp</a><a class="btn btn-ghost" href="tel:${SITE.phoneTel}" data-track="click_phone">${ico("phone")}Llamar</a></div>
    ${mapBlock()}</div>
  <div>${leadForm("formulario", { title: "Agende su visita o pida asesoramiento", sub: "Complete los datos básicos. Nada más.", button: "Quiero que me contacten" })}</div>
</div></section>`
});

/* THANKS */
pages.push({
  file: "gracias/index.html",
  title: "Gracias por su consulta | Residencia Moreto",
  desc: "Recibimos su consulta. Residencia Moreto, geriátrico en Villa Luro.",
  path: "/gracias/",
  current: "",
  noindex: true,
  schema: [website],
  body: `<section class="section"><div class="container"><div class="thanks">
  <div class="big-check">${ico("check")}</div>
  <h1>¡Gracias por su consulta!</h1>
  <div id="thanks-wa-block"><p class="lead">Un último paso: toque el botón para enviarnos su consulta por WhatsApp. Ya la dejamos escrita.</p><a id="thanks-wa" class="btn btn-wa" href="${waLink(WA_GENERIC)}" target="_blank" rel="noopener" data-track="click_whatsapp">${ico("wa")}Enviar por WhatsApp</a></div>
  <div id="thanks-form-block" hidden><p class="lead">Recibimos su consulta. Un profesional de la residencia lo contactará a la brevedad.</p></div>
  <p class="mt-2">Si prefiere hablar ahora, llámenos al <a href="tel:${SITE.phoneTel}" data-track="click_phone"><strong>${SITE.phoneDisplay}</strong></a>.</p>
  <p><a class="link-arrow" href="/">Volver al inicio ${ico("arrow")}</a></p>
</div></div></section>`
});

/* PRIVACY */
pages.push({
  file: "privacidad/index.html",
  title: "Política de privacidad | Residencia Moreto",
  desc: "Cómo Residencia Moreto trata los datos personales que usted nos envía a través del sitio web, conforme a la Ley 25.326.",
  path: "/privacidad/",
  current: "",
  schema: [website, crumbs([["Inicio", "/"], ["Política de privacidad", "/privacidad/"]])],
  body: `<section class="page-hero"><div class="container">${crumbHtml([["Inicio", "/"], ["Política de privacidad", "/privacidad/"]])}<h1>Política de privacidad</h1><p class="lead">Última actualización: 27 de noviembre de 2026.</p></div></section>
<section class="section"><div class="container prose">
<h2>Quién es el responsable</h2><p>Residencia Moreto, ${SITE.street}, ${SITE.locality}, Ciudad Autónoma de Buenos Aires. Teléfono ${SITE.phoneDisplay}.${SITE.titular ? " " + esc(SITE.titular) + "." : ""}</p>
<h2>Qué datos recopilamos y para qué</h2><p>Cuando usted completa el formulario o nos escribe, recibimos su nombre, teléfono y, si los indica, su email y el mensaje que escriba. Los usamos únicamente para responder su consulta y coordinar una visita. No los usamos para otra finalidad ni los cedemos a terceros con fines comerciales.</p>
<h2>Datos de salud</h2><p>Le pedimos que no incluya diagnósticos ni datos de salud en el formulario. Esa información se habla por teléfono o en la visita, cuando corresponda.</p>
<h2>Consentimiento</h2><p>El envío del formulario requiere que usted acepte esta política. Puede retirar su consentimiento en cualquier momento escribiéndonos.</p>
<h2>Cuánto tiempo conservamos los datos</h2><p>Conservamos los datos de las consultas durante el tiempo necesario para atenderlas y hacer su seguimiento; luego se eliminan.</p>
<h2>Sus derechos</h2><p>Conforme a la Ley 25.326 de Protección de los Datos Personales, usted puede solicitar el acceso, la rectificación y la supresión de sus datos. Escríbanos por WhatsApp o llámenos al ${SITE.phoneDisplay}. La Agencia de Acceso a la Información Pública (AAIP) es el órgano de control de la ley y tiene la atribución de atender denuncias y reclamos.</p>
<h2>Cookies y analítica</h2><p>Este sitio no utiliza cookies de seguimiento ni publicidad. Si en el futuro incorporamos herramientas de medición, lo informaremos aquí y solicitaremos su consentimiento cuando corresponda.</p>
<h2>Servicios de terceros</h2><p>El mapa de la página de contacto es de Google Maps y se carga al visitar esa página. Los enlaces a WhatsApp abren la aplicación de WhatsApp, que tiene sus propias condiciones.</p>
</div></section>`
});

/* 404 */
pages.push({
  file: "404.html",
  title: "Página no encontrada | Residencia Moreto",
  desc: "La página que busca no existe. Vuelva al inicio de Residencia Moreto.",
  path: "/404.html",
  current: "",
  noindex: true,
  schema: [website],
  body: `<section class="section"><div class="container"><div class="thanks"><h1>No encontramos esa página</h1><p class="lead">Puede que el enlace haya cambiado. Vuelva al inicio o llámenos y lo ayudamos.</p><div class="cta-row center"><a class="btn btn-primary" href="/">Ir al inicio</a><a class="btn btn-wa" href="${waLink(WA_GENERIC)}" target="_blank" rel="noopener">${ico("wa")}WhatsApp</a></div></div></div></section>`
});

/* ───────────────────────── write dist ───────────────────────── */
fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist/assets", { recursive: true });
fs.mkdirSync("dist/fonts", { recursive: true });
fs.mkdirSync("dist/img", { recursive: true });

for (const pg of pages) {
  const out = path.join("dist", pg.file);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, layout(pg));
}

await build({ entryPoints: { styles: "src/css/styles.css", main: "src/js/main.js" }, outdir: "dist/assets", minify: true, bundle: false, target: ["es2018", "chrome90", "safari14", "firefox90"], loader: { ".css": "css" } });
for (const f of ["figtree-latin-wght-normal.woff2"]) fs.copyFileSync(`node_modules/@fontsource-variable/figtree/files/${f}`, `dist/fonts/${f}`);
for (const f of ["fraunces-latin-wght-normal.woff2"]) fs.copyFileSync(`node_modules/@fontsource-variable/fraunces/files/${f}`, `dist/fonts/${f}`);

// favicon + manifest + robots + sitemap + headers
fs.writeFileSync("dist/favicon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="14" fill="#14495c"/><path d="M9 38V22a7.5 7.5 0 0 1 15 0v16zM24 38V22a7.5 7.5 0 0 1 15 0v16z" fill="#fff6e8"/><path d="M24 20c-4-3-5-6-3.3-7.6 1.4-1.2 2.7-.7 3.3.8.6-1.5 1.9-2 3.3-.8C28.9 14 28 17 24 20z" fill="#e8883a" transform="translate(0 -1)"/></svg>`);
fs.writeFileSync("dist/site.webmanifest", JSON.stringify({ name: "Residencia Moreto", short_name: "Moreto", lang: "es-AR", start_url: "/", display: "standalone", background_color: "#fbf7f0", theme_color: SITE.themeColor, icons: [{ src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }] }, null, 2));
fs.writeFileSync("dist/robots.txt", `User-agent: *\nAllow: /\nDisallow: /gracias/\n\nSitemap: ${SITE.url}/sitemap.xml\n`);
const indexable = pages.filter((p) => !p.noindex);
fs.writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexable.map((p) => `  <url><loc>${SITE.url}${p.path}</loc><lastmod>${SITE.lastmod}</lastmod><changefreq>${p.path === "/" ? "weekly" : "monthly"}</changefreq><priority>${p.path === "/" ? "1.0" : p.path === "/privacidad/" ? "0.3" : "0.8"}</priority></url>`).join("\n")}\n</urlset>\n`);
const frame = "https://www.google.com";
const connect = SITE.formMode === "endpoint" && SITE.formEndpoint ? ` ${new URL(SITE.formEndpoint).origin}` : "";
const ts = SITE.turnstileSiteKey ? " https://challenges.cloudflare.com" : "";
fs.writeFileSync("dist/_headers", `/*
  Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), interest-cohort=()
  Cross-Origin-Opener-Policy: same-origin
  Content-Security-Policy: default-src 'self'; script-src 'self'${ts}; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'${connect}; frame-src ${frame}${ts}; form-action 'self'${connect}; base-uri 'self'; frame-ancestors 'none'; object-src 'none'; upgrade-insecure-requests
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/fonts/*
  Cache-Control: public, max-age=31536000, immutable
/*.html
  Cache-Control: public, max-age=0, must-revalidate
`);
fs.writeFileSync("dist/_redirects", `https://www.residenciamoreto.com/* https://residenciamoreto.com/:splat 301!\n/index.html / 301\n`);
for (const job of photoJobs) await job();
for (const f of fs.readdirSync("src/static")) fs.copyFileSync(`src/static/${f}`, `dist/${f}`);
console.log("pages:", pages.length, "→ dist/");
