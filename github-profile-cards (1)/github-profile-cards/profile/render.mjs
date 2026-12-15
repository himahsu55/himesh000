import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sharp = require('sharp');
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const config = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));
const dataPath = join(here, 'data/github.json');
let data = null;
try { data = JSON.parse(await readFile(dataPath, 'utf8')); } catch {}
const outDir = join(here, 'cards');
await mkdir(outDir, { recursive: true });
const palettes = {
  light: { bg:'#FBF3EC', border:'#EAD3CC', text:'#1E0B0C', muted:'#7A5E5A', shades:['#F1E2DD','#F7C6BF','#F08A80','#E1141A','#9A0B10'], faceShades:['#F7C6BF','#F3A9A1','#F08A80','#E85A55','#E1141A','#BD1018','#9A0B10'], accent:'#E1141A', panel:'#fffaf6' },
  dark: { bg:'#140A0B', border:'#2E1A1C', text:'#FBF3EC', muted:'#A98F8B', shades:['#24100F','#5A0D12','#9A1218','#E1141A','#FF5A5E'], faceShades:['#5A0D12','#751016','#9A1218','#C8141B','#E1141A','#F33A40','#FF5A5E'], accent:'#FF5A5E', panel:'#1b1011' }
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const hash = s => createHash('sha1').update(String(s)).digest('hex').slice(0,7);
const sample = !data;
let simpleIcons = null;
try { simpleIcons = await import('simple-icons'); } catch {}
let subsetFont = null;
try { const m = await import('subset-font'); subsetFont = m.default || m; } catch {}
const fontCandidates = [join(root,'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'), '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Regular.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf','/usr/share/fonts/truetype/liberation2/LiberationMono-Regular.ttf'];
let fontBytes = null;
let fontSource = null;
for (const p of fontCandidates) { try { fontBytes = await readFile(p); fontSource = p; break; } catch {} }
if (!fontBytes) fontBytes = Buffer.from('');
const baseFontChars = `0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz <>->|[]()_./:@#$+={},'→`;
const fontCache = new Map();
const fontCSSFor = async inner => {
  const chars=[...new Set(baseFontChars+inner.replace(/<[^>]+>/g,''))].join('');
  if(fontCache.has(chars)) return fontCache.get(chars);
  let bytes=fontBytes, woff2=Boolean(fontSource?.endsWith('.woff2'));
  if(subsetFont&&fontBytes.length){try{bytes=Buffer.from(await subsetFont(fontBytes,chars,{targetFormat:'woff2'}));woff2=true;}catch{}}
  const b64=bytes.toString('base64');
  const css=b64?`@font-face{font-family:JetBrainsMono;src:url(data:${woff2?'font/woff2':'font/ttf'};base64,${b64}) format('${woff2?'woff2':'truetype'}');font-weight:400}`:'';
  fontCache.set(chars,css);return css;
};
const common = async (p, w, h, inner, opts={}) => { const fontCSS=await fontCSSFor(inner); return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(opts.alt || 'Animated developer profile card')}"><defs><linearGradient id="sweepGlow" x1="0" x2="1"><stop offset="0" stop-color="${p.accent}" stop-opacity="0"/><stop offset=".5" stop-color="${p.accent}" stop-opacity=".32"/><stop offset="1" stop-color="${p.accent}" stop-opacity="0"/></linearGradient><style>${fontCSS}*{box-sizing:border-box}.mono{font-family:JetBrainsMono,'DejaVu Sans Mono',monospace}.sans{font-family:Inter,Arial,sans-serif}.card{fill:${p.bg};stroke:${p.border};stroke-width:2}.muted{fill:${p.muted}}.text{fill:${p.text}}.accent{fill:${p.accent}}.tile{stroke:${p.border};stroke-width:1}.pop{transform-box:fill-box;transform-origin:center;animation:pop 12s steps(1,end) infinite;animation-delay:var(--delay,0s)}@keyframes pop{0%,8%{opacity:0;transform:scale(.15)}16%,83%{opacity:1;transform:scale(1)}91%,100%{opacity:0;transform:scale(.15)}}.sweep{animation:sweep 12s ease-in-out infinite}@keyframes sweep{0%,16%{transform:translateX(-160px);opacity:0}25%,68%{opacity:.45}82%,100%{transform:translateX(1450px);opacity:0}}.flip{transform-box:fill-box;transform-origin:center;animation:flip 12s ease-in-out infinite;animation-delay:var(--delay,0s)}@keyframes flip{0%,8%{transform:rotateY(90deg);opacity:.15}18%,84%{transform:rotateY(0);opacity:1}94%,100%{transform:rotateY(90deg);opacity:.15}}.drop{animation:drop 12s cubic-bezier(.2,.8,.2,1) infinite;animation-delay:var(--delay,0s)}@keyframes drop{0%,8%{transform:translateY(-40px);opacity:0}18%,84%{transform:translateY(0);opacity:1}94%,100%{transform:translateY(-40px);opacity:0}}.bar{animation:fill 12s ease-in-out infinite}@keyframes fill{0%,12%{width:0}35%,80%{width:100%}95%,100%{width:0}}@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;opacity:1!important;transform:none!important}}</style></defs><rect class="card" x="1" y="1" width="${w-2}" height="${h-2}" rx="18"/>${inner}</svg>`; };
const rect = (x,y,w,h,fill,rx=3,cls='') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" class="${cls}"/>`;
const text = (x,y,t,size=18,cls='text',weight=400) => `<text x="${x}" y="${y}" class="${cls}" font-size="${size}" font-weight="${weight}">${esc(t)}</text>`;
const save = async (name, svg) => { for (const mode of ['light','dark']) await writeFile(join(outDir, `${name}-${mode}.svg`), await svg(palettes[mode])); };

// Face mosaic: luminance mapped to five accent shades; background pixels stay empty.
let faceGrid = [];
try {
  const photo = join(root, config.photo);
  const meta = await sharp(photo).metadata();
  const side = Math.min(meta.width, meta.height);
  const cropSide = Math.min(760, meta.width, meta.height);
  const left = Math.min(meta.width-cropSide, Math.max(0, Math.round(meta.width*0.25)));
  const top = Math.min(meta.height-cropSide, Math.max(0, Math.round(meta.height*0.05)));
  const { data: px } = await sharp(photo).extract({left,top,width:cropSide,height:cropSide}).resize(40,40,{fit:'fill'}).greyscale().raw().toBuffer({resolveWithObject:true});
  faceGrid = Array.from(px, v => v);
} catch { faceGrid = Array(1600).fill(0); }
const header = async p => {
  const cells = faceGrid.map((v,i)=>{ const x=48+(i%40)*7.2, y=62+Math.floor(i/40)*7.2; const isBackground = v>208; const faceShades=p.faceShades; const shade = faceShades[Math.max(0,Math.min(6,Math.floor((220-v)/32)))]; return rect(x,y,6.2,6.2,isBackground?p.bg:shade,1.6,`pop` .replace('pop','pop')) .replace('<rect ',`<rect style="--delay:${(i*.0015).toFixed(3)}s" `); }).join('');
  const glyphs = {H:['10001','10001','10001','11111','10001','10001','10001'],I:['11111','00100','00100','00100','00100','00100','11111'],M:['10001','11011','10101','10101','10001','10001','10001'],E:['11111','10000','10000','11110','10000','10000','11111'],S:['01111','10000','10000','01110','00001','00001','11110'],A:['01110','10001','10001','11111','10001','10001','10001'],N:['10001','11001','10101','10011','10001','10001','10001'],R:['11110','10001','10001','11110','10100','10010','10001'],O:['01110','10001','10001','10001','10001','10001','01110'],D:['11110','10001','10001','10001','10001','10001','11110'],V:['10001','10001','10001','10001','10001','01010','00100'],L:['10000','10000','10000','10000','10000','10000','11111'],K:['10001','10010','10100','11000','10100','10010','10001'],T:['11111','00100','00100','00100','00100','00100','00100'],P:['11110','10001','10001','11110','10000','10000','10000'],U:['10001','10001','10001','10001','10001','10001','01110']};
  let nameCells=''; const name=config.shortName.toUpperCase().slice(0,8); const startX=650, startY=128, cell=Math.min(13,Math.max(7,550/(name.length*6)-3)), gap=3;
  // Contribution-grid noise behind the pixel lettering.
  for(let r=0;r<7;r++) for(let c=0;c<name.length*6;c++){ const active=((r*17+c*13+hash(name).charCodeAt((r+c)%7))%11)<3; nameCells+=rect(startX+c*(cell+gap),startY+r*(cell+gap),cell,cell,active?p.shades[0]:p.panel,3,`pop`).replace('<rect ',`<rect style="--delay:${((r*name.length*6+c)*.0015).toFixed(3)}s" `); }
  for(let k=0;k<name.length;k++){ const g=glyphs[name[k]]||glyphs.H; for(let r=0;r<7;r++) for(let c=0;c<5;c++) if(g[r][c]==='1') nameCells+=rect(startX+(k*6+c)*(cell+gap),startY+r*(cell+gap),cell,cell,p.accent,3,'pop').replace('<rect ',`<rect style="--delay:${((k*35+r*5+c+40)*.0015).toFixed(3)}s" `); }
  return common(p,1280,420,`${text(48,38,'@'+config.githubUsername,14,'muted mono')}${cells}${nameCells}<rect class="sweep" x="640" y="100" width="110" height="190" fill="url(#sweepGlow)" opacity=".2"/>${text(650,300,config.name,28,'text sans',700)}${text(650,340,config.role,17,'muted sans')}${text(650,372,config.location,15,'muted mono')}${text(48,385,'FULL STACK / BUILDING IN PUBLIC',12,'muted mono')}`,{alt:`${config.name} developer profile header`});
};
const about = async p => {
  const rows = config.about.map((item,i)=>{ const h=hash(item.message); const y=78+i*55; const branch=`<path d="M42 ${y-19} v${i===0?40:55}" stroke="${p.accent}" stroke-width="3" fill="none"/>`; return `${branch}${rect(34,y-10,16,16,p.shades[Math.min(4,i+1)],3,'pop').replace('<rect ',`<rect style="--delay:${(i*.12).toFixed(3)}s" `)}${text(72,y+2,h,15,'accent mono')}${text(158,y+2,item.message+(i===0?' (HEAD -> main)':''),17,'text mono')}${text(1110,y+2,item.date,14,'muted mono')}`; }).join('');
  return common(p,1280,310,`${text(36,42,'01 / ABOUT — git log --graph',16,'muted mono')}${rows}${sample?text(1090,285,'SAMPLE DATA',11,'accent mono'):''}`,{alt:'About me commit log card'});
};
const logoSvg = (name,p) => { const key='si'+name.replace(/[^a-z0-9]/gi,'').toLowerCase(); const aliases={ 'nodejs':'siNodedotjs','javascript':'siJavascript','react':'siReact','git':'siGit','github':'siGithub','instagram':'siInstagram','linkedin':'siLinkedin' }; const item=simpleIcons?.[aliases[name.toLowerCase().replace(/[^a-z0-9]/g,'')]||key]; if(item?.path) return `<svg x="0" y="0" width="24" height="24" viewBox="0 0 ${item.icon.viewBox.join(' ')}"><path fill="${p.text}" d="${item.path}"/></svg>`; const n=name.toLowerCase(); if(n.includes('javascript')) return `<rect x="2" y="2" width="20" height="20" rx="3" fill="none" stroke="${p.text}" stroke-width="1.6"/><text x="5" y="18" fill="${p.text}" font-size="11" font-weight="700">JS</text>`; if(n.includes('node')) return `<path d="M12 1.8 21 7v10l-9 5.2L3 17V7z" fill="none" stroke="${p.text}" stroke-width="1.7"/><circle cx="12" cy="12" r="2.2" fill="${p.text}"/>`; if(n==='react') return `<g fill="none" stroke="${p.text}" stroke-width="1.5"><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/></g><circle cx="12" cy="12" r="2" fill="${p.text}"/>`; if(n==='git') return `<path d="M12 3v18M12 8h6a3 3 0 0 1 3 3v1M12 15H7a3 3 0 0 0-3 3" fill="none" stroke="${p.text}" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="4" r="2" fill="${p.text}"/><circle cx="21" cy="12" r="2" fill="${p.text}"/><circle cx="4" cy="19" r="2" fill="${p.text}"/>`; if(n==='github') return `<path d="M6 8 5 3l5 3h4l5-3-1 5c2 2 3 4 2 7-1 4-4 6-8 6s-7-2-8-6c-1-3 0-5 2-7z" fill="none" stroke="${p.text}" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 19v-3m6 3v-3" stroke="${p.text}" stroke-width="1.6"/>`; if(n==='instagram') return `<rect x="2" y="2" width="20" height="20" rx="5" fill="none" stroke="${p.text}" stroke-width="1.7"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="${p.text}" stroke-width="1.7"/><circle cx="18" cy="6" r="1.2" fill="${p.text}"/>`; if(n==='linkedin') return `<rect x="2" y="2" width="20" height="20" rx="3" fill="none" stroke="${p.text}" stroke-width="1.6"/><text x="5" y="17" fill="${p.text}" font-size="12" font-weight="700">in</text>`; return `<path d="M3 5h18v14H3z M3 6l9 7 9-7" fill="none" stroke="${p.text}" stroke-width="1.7" stroke-linejoin="round"/>`; };
const stack = async p => { const tiles=config.stack.slice(0,16).map((name,i)=>{ const x=34+(i%8)*151,y=72+Math.floor(i/8)*108; return `<g class="flip" style="--delay:${(i*.08).toFixed(3)}s">${rect(x,y,132,82,p.panel,12)}<g transform="translate(${x+54} ${y+15})">${logoSvg(name,p)}</g>${text(x+66,y+68,name,12,'text mono').replace('text-anchor="start"','text-anchor="middle"')}</g>`; }).join(''); return common(p,1280,300,`${text(36,42,'02 / STACK',16,'muted mono')}${tiles}`,{alt:'Technology stack tiles'}); };
const stats = async p => { const vals=[['COMMITS',data?.commits??42],['PULL REQUESTS',data?.pullRequests??8],['ISSUES',data?.issues??12],['STARS',data?.stars??36],['REPOS',data?.repos??9]]; const max=Math.max(...vals.map(v=>v[1]),1); const towers=vals.map(([label,n],i)=>{const x=35+i*119, blocks=Math.max(1,Math.round(Math.log1p(n)/Math.log1p(max)*8)); let b=''; for(let j=0;j<blocks;j++) b+=rect(x,210-j*17,72,13,p.shades[Math.min(4,Math.floor(j/2))],3,'drop').replace('<rect ',`<rect style="--delay:${((i*8+j)*.06).toFixed(3)}s" `); return `${b}${text(x+36,75,String(n),22,'text mono',700).replace('<text ','<text text-anchor="middle" ')}${text(x+36,238,label,10,'muted mono').replace('<text ','<text text-anchor="middle" ')}`; }).join(''); return common(p,630,270,`${text(26,38,'03 / GITHUB STATS',14,'muted mono')}${towers}${sample?text(468,252,'SAMPLE DATA',10,'accent mono'):''}`,{alt:'GitHub statistics sample card'}); };
const languages = async p => { const lang=data?.languages?.slice(0,5)||[{name:'JavaScript',bytes:55},{name:'TypeScript',bytes:22},{name:'HTML',bytes:13},{name:'CSS',bytes:10}]; const total=lang.reduce((s,x)=>s+x.bytes,0)||1; let cells=''; for(let i=0;i<100;i++){const pct=i+1; let cum=0, color=p.shades[0]; for(let j=0;j<lang.length;j++){cum+=Math.round(lang[j].bytes/total*100); if(pct<=cum){color=p.shades[Math.min(4,j+1)];break;}} cells+=rect(28+(i%10)*25,62+Math.floor(i/10)*25,19,19,color,4,'pop').replace('<rect ',`<rect style="--delay:${(i*.009).toFixed(3)}s" `); } const legend=lang.map((l,i)=>`${rect(320,76+i*34,12,12,p.shades[Math.min(4,i+1)],3)}${text(342,87+i*34,l.name,13,'text mono')}${text(570,87+i*34,`${Math.round(l.bytes/total*100)}%`,12,'muted mono')}`).join(''); return common(p,630,350,`${text(26,38,'04 / LANGUAGES',14,'muted mono')}${cells}${legend}${sample?text(475,330,'SAMPLE DATA',10,'accent mono'):''}`,{alt:'Programming language percentage grid'}); };
const streak = async p => {
  const sampleDays = Array.from({length:364},(_,i)=>{
    const today=new Date();today.setUTCHours(0,0,0,0);const date=new Date(today.getTime()-(363-i)*86400000).toISOString().slice(0,10);
    const count=(i>=30&&i<=50)||(i>=357)?Math.max(1,(i*7)%5):((i*7)%9===0?1:0);
    return {date,contributionCount:count};
  });
  const days=data?.contributionWeeks?.flatMap(w=>w.contributionDays)||sampleDays;
  const active=days.filter(d=>d.contributionCount>0).map(d=>d.date).sort();
  let longest=0,run=0,previous=null,longestStart='',longestEnd='';
  for(const date of active){
    const delta=previous?(Date.parse(date)-Date.parse(previous))/86400000:1;
    run=delta===1?run+1:1;
    if(run>longest){longest=run;longestEnd=date;longestStart=new Date(Date.parse(date)-(run-1)*86400000).toISOString().slice(0,10);}
    previous=date;
  }
  let current=0,currentStart='',currentEnd='';
  if(active.length){
    const cursor=new Date(active.at(-1)+'T00:00:00Z');const today=new Date();today.setUTCHours(0,0,0,0);
    if((today-cursor)/86400000<=1){current=1;currentStart=active.at(-1);currentEnd=active.at(-1);for(let i=active.length-2;i>=0;i--){if((Date.parse(active[i+1])-Date.parse(active[i]))/86400000===1){current++;currentStart=active[i];}else break;}}
  }
  if(!data){current=7;currentStart=active.at(-7);currentEnd=active.at(-1);}
  const max=Math.max(1,...days.map(d=>d.contributionCount));
  const grid=days.slice(-364).map((d,i)=>{
    const level=d.contributionCount===0?0:Math.min(4,Math.ceil(d.contributionCount/max*4));
    const isLongest=Boolean(longestStart&&d.date>=longestStart&&d.date<=longestEnd);
    const color=isLongest?p.shades[4]:p.shades[level];
    return rect(36+(i%52)*15,78+Math.floor(i/52)*15,11,11,color,2,'pop').replace('<rect ',`<rect style="--delay:${(i*.009).toFixed(3)}s" `);
  }).join('');
  const total=data?.totalContributions??365;
  return common(p,1280,250,`${text(36,40,'05 / CONTRIBUTION YEAR',15,'muted mono')}${grid}${text(870,96,'TOTAL CONTRIBUTIONS',12,'muted mono')}${text(870,132,String(total),29,'text mono',700)}${text(870,170,'CURRENT STREAK',12,'muted mono')}${text(870,202,`${current} days`,20,'text mono')}${text(1050,170,'LONGEST STREAK',12,'muted mono')}${text(1050,202,`${longest} days`,20,'text mono')}${text(870,224,currentStart?`${currentStart} → ${currentEnd}`:'dates unavailable',10,'muted mono')}${text(1050,224,longestStart?`${longestStart} → ${longestEnd}`:'dates unavailable',10,'muted mono')}${sample?text(1100,240,'SAMPLE DATA',10,'accent mono'):''}`,{alt:'Contribution calendar and streak stats'});
};
const projectHeading = async p => common(p,1280,92,`${text(36,56,'06 / SELECTED PROJECTS',20,'text mono',700)}${text(1000,56,'FOUR REPOSITORIES',12,'muted mono')}`,{alt:'Selected projects heading'});
const projectCard = async (p, project, i) => { const x=28,y=28; return common(p,630,190,`${text(x,y+22,project.name,20,'text mono',700)}${text(x,y+52,project.description.slice(0,62),12,'muted sans')}${text(x,y+72,project.description.slice(62,120),12,'muted sans')}${rect(x,y+98,9,9,p.accent,5)}${text(x+18,y+108,project.language,11,'text mono')}${project.tags.map((t,j)=>`${rect(x+150+j*90,y+92,82,25,p.panel,7)}${text(x+191+j*90,y+109,'#'+t,10,'muted mono').replace('<text ','<text text-anchor="middle" ')}`).join('')}${project.sample?text(500,176,'SAMPLE',9,'accent mono'):''}`,{alt:`Project ${project.name}: ${project.description}`}); };
const linkCard = async (p,link,i) => { const icon=link.icon==='mail'?`<path d="M3 5h18v14H3z M3 6l9 7 9-7" fill="none" stroke="${p.text}" stroke-width="1.8"/>`:logoSvg(link.icon,p); return common(p,290,84,`${rect(14,13,264,58,p.panel,12)}<g transform="translate(30 30)">${icon}</g>${text(76,50,link.label,15,'text mono',700)}${link.placeholder?text(180,69,'ADD URL',8,'accent mono'):''}`,{alt:`${link.label} link button`}); };
const footer = async p => common(p,1280,110,`${text(36,43,'$ git push origin main',17,'text mono')}${rect(36,61,1208,13,p.panel,6)}<rect class="bar" x="36" y="61" width="1208" height="13" rx="6" fill="${p.accent}"/>${text(36,94,'Everything up-to-date',13,'muted mono')}`,{alt:'Git push terminal footer'});
await save('01-header',header); await save('02-about',about); await save('03-stack',stack); await save('04-stats',stats); await save('05-languages',languages); await save('06-streak',streak); await save('07-projects-heading',projectHeading);
for(let i=0;i<4;i++) await save(`08-project-${i+1}`,p=>projectCard(p,config.projects[i],i));
for(let i=0;i<4;i++) await save(`09-link-${i+1}`,p=>linkCard(p,config.links[i],i));
await save('10-footer',footer);
const pic = (file,alt,width='100%') => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${file}-dark.svg"><img src="profile/cards/${file}-light.svg" width="${width}" alt="${esc(alt)}" style="max-width:100%;height:auto"></picture>`;
const link = (i) => `<a href="${esc(config.projects[i].url || `https://github.com/${config.githubUsername}?tab=repositories`)}">${pic(`08-project-${i+1}`,`Project: ${config.projects[i].name}`,'49%')}</a>`;
const linkBtn = (i) => `<a href="${esc(config.links[i].url || '#')}">${pic(`09-link-${i+1}`,`${config.links[i].label} profile link`,'23%')}</a>`;
const readme = `<!-- Generated by profile/render.mjs. Edit only profile/config.json. -->\n# ${config.name}\n\n${pic('01-header',`${config.name} — ${config.role}`)}\n\n${pic('02-about','About me, git commit log')}\n\n${pic('03-stack','Technology stack')}\n\n<div align="center">\n<a href="https://github.com/${config.githubUsername}">${pic('04-stats','GitHub statistics','49%')}</a> <a href="https://github.com/${config.githubUsername}">${pic('05-languages','Programming languages','49%')}</a>\n</div>\n\n${pic('06-streak','Contribution calendar and streak')}\n\n${pic('07-projects-heading','Selected projects')}\n\n<div align="center">\n${link(0)} ${link(1)}\n${link(2)} ${link(3)}\n</div>\n\n<div align="center">\n${linkBtn(0)} ${linkBtn(1)} ${linkBtn(2)} ${linkBtn(3)}\n</div>\n\n${pic('10-footer','Git push terminal footer')}\n`;
await writeFile(join(root,'README.md'),readme);
console.log(`Rendered ${14*2} SVG variants and README.md${data?' with live GitHub data':' using visibly labelled sample data'}.`);
