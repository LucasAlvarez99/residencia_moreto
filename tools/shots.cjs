const { chromium } = require(process.env.PW);
const S="/tmp/claude-0/-home-claude/39409201-fb5a-5080-b46c-4042b9b8d6b8/scratchpad/";
(async()=>{const b=await chromium.launch();
for(const [n,w,h] of [["d",1366,820],["m",390,844]]){const p=await (await b.newContext({viewport:{width:w,height:h}})).newPage();
await p.goto("http://localhost:4173/",{waitUntil:"networkidle"});await p.screenshot({path:S+"hero-"+n+".png"});
await p.evaluate(()=>document.querySelector("#servicios").scrollIntoView());await p.waitForTimeout(900);await p.screenshot({path:S+"serv-"+n+".png"});}
// contrast check
const p=await b.newPage();await p.goto("http://localhost:4173/");
const bad=await p.evaluate(()=>{const lum=c=>{const [r,g,b]=c.match(/\d+(\.\d+)?/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const bg=e=>{while(e){const c=getComputedStyle(e).backgroundColor;if(c&&!/rgba\(0, 0, 0, 0\)/.test(c)&&!/, 0\)$/.test(c))return c;e=e.parentElement}return"rgb(251,247,240)"};
const out=[];document.querySelectorAll("p,li,a,h1,h2,h3,span,summary,label,small,strong").forEach(e=>{if(!e.childNodes.length||![...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim()))return;const r=e.getBoundingClientRect();if(!r.width)return;const f=lum(getComputedStyle(e).color),g=lum(bg(e));const cr=(Math.max(f,g)+.05)/(Math.min(f,g)+.05);const fs=parseFloat(getComputedStyle(e).fontSize);if(cr<4.5)out.push(e.textContent.trim().slice(0,30)+" "+cr.toFixed(2)+" "+fs)});return [...new Set(out)]});
console.log("contrast<4.5:",bad);await b.close()})();
