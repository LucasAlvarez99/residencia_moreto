# Residencia Moreto – sitio web (estático, HTML + CSS + JS mínimo)

Comandos: `npm install` · `npm run build` (genera `dist/`) · publicar `dist/` en Cloudflare Pages / Netlify (usa `_headers` y `_redirects`).
Configuración (teléfono, WhatsApp, formulario, datos opcionales): bloque CONFIG al inicio de `build.mjs`.

## Antes de publicar (datos que NO se inventaron)
1. Fotos reales y autorizadas (hoy hay una ilustración): reemplazar `src/svg/hero.svg` / agregar galería en WebP con alt descriptivo.
2. `habilitacion`, `titular` (razón social/CUIT): completar en CONFIG; aparecen solos en barra de confianza, footer y privacidad.
3. Confirmar con la residencia: emergencias 24 hs (nombre del servicio), especialidades/frecuencia, horarios de visita, PAMI/obras sociales, Alzheimer, dirección exacta (¿678/84?), proceso de ingreso.
4. Testimonios, equipo con matrículas y reseñas de Google: agregar solo con autorización (`googleReviewsUrl`).
5. Formulario: hoy `formMode:"whatsapp"` (prearma el mensaje y lleva a /gracias/). Para recibir por mail: `formMode:"endpoint"` + `formEndpoint` (Formspree, Web3Forms, Worker) + `turnstileSiteKey`.
6. Email: crear info@residenciamoreto.com con SPF/DKIM/DMARC y cambiar `email`.
7. Analítica: los clics y envíos ya empujan eventos a `dataLayer` (click_phone, click_whatsapp, click_email, click_visit, generate_lead). Falta instalar GTM/GA4 (con consentimiento) y Search Console.
8. Google Business Profile con el mismo nombre/dirección/teléfono; revisar la política de privacidad con un abogado.
9. Agregar `geo` al JSON-LD solo con coordenadas verificadas.

## Fotos (carpeta `src/img/`)
Copiá tus fotos con estos nombres (jpg, png o webp, de 1600 px de ancho o más). El build las convierte solo a WebP en 3 tamaños; si falta una, se usa un fondo provisorio de color.

- Inicio (fondo del slider): `hero-1`, `hero-2`, `hero-3`
- "Bienvenidos": `fachada`
- Galería: `g-jardin`, `g-musica`, `g-arcos`, `g-escalera`, `g-hall`, `g-cocina`, `g-puerta`
- Tarjetas de servicios: `svc-permanente`, `svc-breve`, `svc-dia`
- Banda "Venga a conocernos": `visita`
- Equipo (si se completa `team` en CONFIG): `equipo-1`, `equipo-2`…

Los textos alternativos y epígrafes de la galería están en `build.mjs` (`GALLERY`, `HERO_SLIDES`): ajustarlos si cambia la foto.
Franja de cifras: editar `stats` en CONFIG (la auditoría recomienda años de trayectoria, plazas, etc. en lugar de contar prestaciones).
