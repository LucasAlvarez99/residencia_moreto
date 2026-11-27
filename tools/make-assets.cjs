const { chromium } = require(process.env.PW || "playwright");
const fs = require("node:fs");
const hero = fs.readFileSync("src/svg/hero.svg", "utf8");
const mark = fs.readFileSync("dist/favicon.svg", "utf8");
const og = `<html><body style="margin:0;width:1200px;height:630px;display:flex;font-family:Georgia,serif;background:#fbf7f0">
<div style="flex:1;padding:64px 56px;display:flex;flex-direction:column;justify-content:center;gap:22px">
<div style="width:84px;height:84px">${mark}</div>
<div style="font:700 22px Arial;letter-spacing:.14em;text-transform:uppercase;color:#a8491f">Geriátrico en Villa Luro</div>
<div style="font-size:68px;line-height:1.05;font-weight:700;color:#082d3b">Residencia Moreto</div>
<div style="font:500 28px/1.4 Arial;color:#44565f">Residencia permanente, residencia breve y centro de día para adultos mayores.</div>
<div style="font:700 30px Arial;color:#0f5a73">Tel. 4672-3817</div></div>
<div style="width:520px;height:630px">${hero.replace('preserveAspectRatio="xMidYMid slice"','preserveAspectRatio="xMidYMid slice" width="520" height="630"')}</div></body></html>`;
(async () => {
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.setContent(og); await p.screenshot({ path: "dist/og-image.png" });
for (const [size, name] of [[32, "favicon-32.png"], [180, "apple-touch-icon.png"], [512, "icon-512.png"]]) {
  const q = await b.newPage({ viewport: { width: size, height: size } });
  await q.setContent(`<body style="margin:0">${mark.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body>`);
  await q.screenshot({ path: `dist/${name}`, omitBackground: true }); await q.close();
}
await b.close();

})();
