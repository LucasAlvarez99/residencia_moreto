const { chromium } = require(process.env.PW || "playwright");
const fs = require("fs");
const BASE = "http://localhost:4173";
const pages = ["/", "/residencia-permanente/", "/residencia-breve/", "/centro-de-dia/", "/preguntas-frecuentes/", "/contacto/", "/gracias/", "/privacidad/", "/404.html"];
(async () => {
  const b = await chromium.launch();
  const problems = [];
  const seen = new Set();
  for (const vp of [{ n: "desktop", w: 1366, h: 900 }, { n: "mobile", w: 390, h: 844 }]) {
    const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1 });
    for (const path of pages) {
      const p = await ctx.newPage();
      p.on("console", m => { if (m.type() === "error") problems.push(`[${vp.n}] console error ${path}: ${m.text()}`); });
      p.on("pageerror", e => problems.push(`[${vp.n}] pageerror ${path}: ${e.message}`));
      p.on("requestfailed", r => { if (!r.url().includes("google.com")) problems.push(`[${vp.n}] request failed ${path}: ${r.url()}`); });
      await p.goto(BASE + path, { waitUntil: "networkidle" });
      await p.evaluate(() => document.querySelectorAll(".reveal").forEach(e => e.classList.add("in")));
      const m = await p.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
        h1: document.querySelectorAll("h1").length,
        noAlt: [...document.images].filter(i => !i.hasAttribute("alt")).length,
        title: document.title.length, desc: (document.querySelector('meta[name=description]') || {}).content?.length || 0,
        links: [...document.querySelectorAll("a[href]")].map(a => a.getAttribute("href")),
        ids: [...document.querySelectorAll("[id]")].map(e => e.id),
        dupIds: (() => { const a = [...document.querySelectorAll("[id]")].map(e => e.id); return a.filter((x, i) => a.indexOf(x) !== i); })(),
        small: [...document.querySelectorAll("a,button")].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 40) && getComputedStyle(e).display !== "inline" && !e.closest(".skip"); }).map(e => e.textContent.trim().slice(0, 30))
      }));
      if (m.overflow) problems.push(`[${vp.n}] horizontal overflow ${path}`);
      if (m.h1 !== 1) problems.push(`[${vp.n}] h1 count ${m.h1} ${path}`);
      if (m.noAlt) problems.push(`[${vp.n}] img without alt ${path}`);
      if (m.dupIds.length) problems.push(`[${vp.n}] duplicate ids ${path}: ${m.dupIds}`);
      if (vp.n === "desktop") {
        console.log(path.padEnd(28), "title", m.title, "desc", m.desc);
        m.links.forEach(l => seen.add(JSON.stringify([path, l])));
        if (m.small.length) console.log("  small targets:", m.small.join(" | "));
      }
      const name = path === "/" ? "home" : path.replace(/\//g, "_");
      if (path === "/" || path === "/contacto/" || path === "/centro-de-dia/") await p.screenshot({ path: `/tmp/claude-0/-home-claude/39409201-fb5a-5080-b46c-4042b9b8d6b8/scratchpad/${name}-${vp.n}.png`, fullPage: true });
      await p.close();
    }
    await ctx.close();
  }
  // internal link check
  const exist = p => { const f = "dist" + p.split("#")[0].split("?")[0]; return fs.existsSync(f.endsWith("/") ? f + "index.html" : f); };
  for (const s of seen) {
    const [from, l] = JSON.parse(s);
    if (/^(https?:|tel:|mailto:)/.test(l)) continue;
    if (l.startsWith("#")) continue;
    if (!exist(l)) problems.push(`broken link ${from} -> ${l}`);
    const [pth, hash] = l.split("#");
    if (hash && pth.startsWith("/") && exist(pth)) {
      const f = "dist" + pth.split("?")[0]; const html = fs.readFileSync(f.endsWith("/") ? f + "index.html" : f, "utf8");
      if (!html.includes(`id="${hash}"`)) problems.push(`missing anchor ${l} (from ${from})`);
    }
  }
  console.log(problems.length ? "PROBLEMS:\n" + problems.join("\n") : "NO PROBLEMS");
  await b.close();
})();
