const { chromium } = require(process.env.PW);
const S = "/tmp/claude-0/-home-claude/39409201-fb5a-5080-b46c-4042b9b8d6b8/scratchpad/";
(async () => {
  const b = await chromium.launch(); const out = [];
  const ctx = await b.newContext({ viewport: { width: 1366, height: 820 } });
  const p = await ctx.newPage();
  p.on("console", m => { if (m.type() === "error") out.push("console: " + m.text()); });
  p.on("pageerror", e => out.push("pageerror: " + e.message));
  await p.goto("http://localhost:4173/", { waitUntil: "networkidle" });
  await p.screenshot({ path: S + "n-hero.png" });
  // slider
  await p.click('.dot[aria-label="Ver foto 2 de 3"]');
  out.push("slide2 active: " + await p.evaluate(() => document.querySelectorAll(".hero-slide")[1].classList.contains("is-active")));
  await p.click(".pp"); out.push("paused: " + await p.getAttribute(".pp", "aria-pressed"));
  // header hide on scroll down / show on up
  await p.mouse.wheel(0, 1500); await p.waitForTimeout(500);
  out.push("header hidden after scroll down: " + await p.evaluate(() => document.querySelector(".site-header").classList.contains("is-hidden")));
  await p.mouse.wheel(0, -200); await p.waitForTimeout(500);
  out.push("header visible after scroll up: " + await p.evaluate(() => !document.querySelector(".site-header").classList.contains("is-hidden")));
  // gallery + lightbox
  await p.evaluate(() => document.querySelector("#galeria").scrollIntoView()); await p.waitForTimeout(900);
  await p.screenshot({ path: S + "n-gal.png" });
  await p.click(".thumb >> nth=2"); await p.waitForTimeout(700);
  out.push("caption after thumb: " + (await p.textContent(".stage-cap strong")) + " | count " + (await p.textContent(".stage-count")));
  await p.click(".st-next"); await p.waitForTimeout(700);
  out.push("caption after next: " + (await p.textContent(".stage-cap strong")));
  await p.screenshot({ path: S + "n-stage.png" });
  await p.click(".slide.is-active"); await p.waitForTimeout(300);
  out.push("lightbox open: " + await p.evaluate(() => document.getElementById("lightbox").open));
  out.push("lb caption: " + (await p.textContent(".lb-cap")).trim());
  await p.screenshot({ path: S + "n-lb.png" });
  await p.keyboard.press("ArrowRight"); out.push("after → : " + (await p.textContent(".lb-cap strong")));
  await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  out.push("closed: " + await p.evaluate(() => !document.getElementById("lightbox").open) + ", focus returned: " + await p.evaluate(() => document.activeElement.className));
  // services, prestaciones, visit, contact
  for (const id of ["servicios", "prestaciones", "instalaciones", "contacto"]) {
    await p.evaluate(i => document.getElementById(i).scrollIntoView(), id); await p.waitForTimeout(1500);
    await p.screenshot({ path: S + "n-" + id + ".png" });
  }
  // map facade
  await p.click(".map-facade >> nth=0"); await p.waitForTimeout(300);
  out.push("map iframe loaded: " + await p.evaluate(() => !!document.querySelector(".map iframe")));
  // hero form validation + submit to /gracias
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(400);
  await p.click("#form-hero button[type=submit]");
  out.push("errors shown: " + await p.evaluate(() => document.querySelectorAll("#form-hero .field.invalid").length));
  await p.fill("#form-hero-nombre", "Ana Pérez"); await p.fill("#form-hero-tel", "11 5555 1234"); await p.selectOption("#form-hero-serv", "breve"); await p.check("#form-hero-ok");
  await Promise.all([p.waitForURL("**/gracias/"), p.click("#form-hero button[type=submit]")]);
  out.push("wa link: " + decodeURIComponent((await p.getAttribute("#thanks-wa", "href")).split("text=")[1]));
  // mobile
  const m = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
  await m.goto("http://localhost:4173/", { waitUntil: "networkidle" });
  await m.screenshot({ path: S + "m-hero.png" });
  await m.evaluate(() => document.getElementById("galeria").scrollIntoView()); await m.waitForTimeout(800);
  await m.screenshot({ path: S + "m-gal.png" });
  await m.evaluate(() => document.getElementById("servicios").scrollIntoView()); await m.waitForTimeout(1200);
  await m.screenshot({ path: S + "m-serv.png" });
  console.log(out.join("\n")); await b.close();
})();
