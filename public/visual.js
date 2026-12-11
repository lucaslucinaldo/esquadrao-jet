// ---------- visual realista (gerado uma vez, desenhado barato a cada quadro) ----------
// Tudo procedural e original: pedra, terra, grama, madeira, fundo com névoa.
function rng(seed){ return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function mk(w,h){ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; }

// Pedra: células (voronoi) com rejunte escuro, variação de cor e granulado
function stoneTile(size, seed, base){
  const c=mk(size,size), x=c.getContext('2d'), img=x.createImageData(size,size), d=img.data, R=rng(seed);
  const pts=[]; for(let i=0;i<26;i++) pts.push([R()*size,R()*size,(R()-.5)*34, R()]);
  for(let py=0;py<size;py++) for(let px=0;px<size;px++){
    let d1=1e9,d2=1e9,ci=0;
    for(let i=0;i<pts.length;i++){ for(let ox=-1;ox<=1;ox++) for(let oy=-1;oy<=1;oy++){
      const dx=px-(pts[i][0]+ox*size), dy=py-(pts[i][1]+oy*size), dd=dx*dx+dy*dy;
      if(dd<d1){d2=d1;d1=dd;ci=i;} else if(dd<d2) d2=dd; } }
    const edge=Math.sqrt(d2)-Math.sqrt(d1);
    const n=(R()-.5)*18, v=pts[ci][2];
    let m = edge<2.2 ? .45 : edge<4 ? .75 : 1;               // rejunte
    const hl = Math.min(1, edge/14)*10;                        // borda arredondada clara
    const k=(py*size+px)*4;
    d[k]  =(base[0]+v+n+hl)*m; d[k+1]=(base[1]+v+n+hl)*m; d[k+2]=(base[2]+v*.8+n+hl)*m; d[k+3]=255;
  }
  x.putImageData(img,0,0); return c;
}
// Terra com pedrinhas
function dirtTile(size, seed){
  const c=mk(size,size), x=c.getContext('2d'), R=rng(seed);
  x.fillStyle='#5a4330'; x.fillRect(0,0,size,size);
  const img=x.getImageData(0,0,size,size), d=img.data;
  for(let i=0;i<d.length;i+=4){ const n=(R()-.5)*26; d[i]+=n; d[i+1]+=n*.8; d[i+2]+=n*.6; }
  x.putImageData(img,0,0);
  for(let i=0;i<70;i++){ const px=R()*size, py=R()*size, r=1+R()*4, g=90+R()*50;
    x.fillStyle=`rgb(${g},${g*.9|0},${g*.8|0})`; x.beginPath(); x.ellipse(px,py,r,r*.7,R()*3,0,6.28); x.fill();
    x.fillStyle='rgba(0,0,0,.25)'; x.beginPath(); x.ellipse(px+1,py+1.5,r,r*.5,0,0,3.14); x.fill(); }
  return c;
}
// Madeira em tábuas
function woodTile(size, seed){
  const c=mk(size,size), x=c.getContext('2d'), R=rng(seed), plank=size/4;
  for(let i=0;i<4;i++){
    const b=110+R()*25; x.fillStyle=`rgb(${b},${b*.68|0},${b*.4|0})`; x.fillRect(0,i*plank,size,plank);
    for(let l=0;l<14;l++){ x.strokeStyle=`rgba(60,35,15,${.15+R()*.2})`; x.lineWidth=1; x.beginPath();
      const y0=i*plank+R()*plank; x.moveTo(0,y0); for(let px=0;px<=size;px+=16) x.lineTo(px,y0+Math.sin(px*.05+l)*2); x.stroke(); }
    x.fillStyle='rgba(30,18,8,.7)'; x.fillRect(0,i*plank,size,2);
    x.fillStyle='rgba(255,220,170,.12)'; x.fillRect(0,i*plank+2,size,2);
  }
  return c;
}

// ---------- materiais extras ----------
function concreteTile(size, seed, base=[128,126,120]){
  const c=mk(size,size), x=c.getContext('2d'), R=rng(seed), img=x.createImageData(size,size), d=img.data;
  for(let i=0;i<d.length;i+=4){ const n=(R()-.5)*22; d[i]=base[0]+n; d[i+1]=base[1]+n; d[i+2]=base[2]+n; d[i+3]=255; }
  x.putImageData(img,0,0);
  for(let i=0;i<14;i++){ x.fillStyle=`rgba(0,0,0,${R()*.12})`; x.beginPath(); x.ellipse(R()*size,R()*size,10+R()*40,6+R()*20,R()*3,0,6.28); x.fill(); }
  x.strokeStyle='rgba(0,0,0,.35)'; x.lineWidth=1;
  for(let i=0;i<3;i++){ let px=R()*size, py=R()*size; x.beginPath(); x.moveTo(px,py); for(let k=0;k<6;k++){ px+=(R()-.5)*30; py+=R()*20; x.lineTo(px,py);} x.stroke(); }
  x.fillStyle='rgba(0,0,0,.25)'; x.fillRect(0,0,size,2); x.fillRect(0,0,2,size);   // juntas
  return c;
}
function brickTile(seed, base=[150,72,52]){
  const bw=40, bh=18, c=mk(bw*4,bh*8), x=c.getContext('2d'), R=rng(seed);
  x.fillStyle='#8a8278'; x.fillRect(0,0,c.width,c.height);
  for(let r=0;r<8;r++) for(let k=-1;k<5;k++){
    const ox=k*bw+(r%2?bw/2:0), v=(R()-.5)*30;
    const g=x.createLinearGradient(0,r*bh,0,r*bh+bh); g.addColorStop(0,`rgb(${base[0]+v+15},${base[1]+v*.6+8},${base[2]+v*.4+6})`); g.addColorStop(1,`rgb(${base[0]+v-25},${base[1]+v*.6-12},${base[2]+v*.4-8})`);
    x.fillStyle=g; x.fillRect(ox+2,r*bh+2,bw-4,bh-4);
  }
  return c;
}

// ---------- temas das arenas ----------
const THEMES = {
  mata:     { floor:'dirt',    plat:'rock',     wall:'stonecol', box:'crate',     grass:true,  bg:'forest',  fog:'214,196,160' },
  galpao:   { floor:'concrete',plat:'mezz',     wall:'pillar',   box:'pallet',    grass:false, bg:'indoor',  fog:'40,40,38' },
  porto:    { floor:'asphalt', plat:'catwalk',  wall:'ibeam',    box:'container', grass:false, bg:'port',    fog:'240,170,110' },
  vila:     { floor:'cobble',  plat:'slab',     wall:'brick',    box:'sandbag',   grass:false, bg:'ruins',   fog:'170,175,178' },
  pedreira: { floor:'sand',    plat:'sandrock', wall:'sandrock', box:'boulder',   grass:false, bg:'desert',  fog:'240,210,160' },
};

let MAPCANVAS=null, BG=null, VIGNETTE=null, THEME_ID='mata';
function buildMap(){
  THEME_ID = (MAP && MAP.id) || 'mata'; BG=null;
  const T=THEMES[THEME_ID]||THEMES.mata;
  const c=mk(MAP.w,MAP.h), x=c.getContext('2d'), R=rng(42+THEME_ID.length*7);
  const P = {
    stone: x.createPattern(stoneTile(256,7,[112,106,96]),'repeat'),
    stoneDark: x.createPattern(stoneTile(192,19,[84,82,78]),'repeat'),
    sand: x.createPattern(stoneTile(256,23,[176,142,98]),'repeat'),
    cobble: x.createPattern(stoneTile(128,31,[96,94,92]),'repeat'),
    dirt: x.createPattern(dirtTile(256,3),'repeat'),
    wood: x.createPattern(woodTile(128,5),'repeat'),
    concrete: x.createPattern(concreteTile(256,9),'repeat'),
    asphalt: x.createPattern(concreteTile(256,13,[62,62,64]),'repeat'),
    brick: x.createPattern(brickTile(17),'repeat'),
  };
  function rockPath(rx,ry,w,h,j,hang){
    x.beginPath(); x.moveTo(rx, ry+2);
    for(let px=rx;px<=rx+w;px+=14) x.lineTo(px, ry+(R()-.5)*j*.5);
    x.lineTo(rx+w+2, ry+h*.5);
    for(let px=rx+w;px>=rx;px-=12) x.lineTo(px, ry+h+R()*hang);
    x.lineTo(rx-2, ry+h*.5); x.closePath();
  }
  function grass(rx,ry,w){
    x.fillStyle='#3f5a24'; x.fillRect(rx,ry-1,w,6);
    for(let px=rx;px<rx+w;px+=2){ const hgt=3+R()*8, g=60+R()*60;
      x.strokeStyle=`rgb(${g*.6|0},${g+40|0},${g*.35|0})`; x.lineWidth=1.2; x.beginPath();
      x.moveTo(px,ry+3); x.quadraticCurveTo(px+(R()-.5)*4,ry-hgt*.5,px+(R()-.5)*5,ry-hgt); x.stroke(); }
    for(let px=rx+6;px<rx+w-6;px+=8+R()*20){ x.fillStyle=`rgba(70,105,40,${.5+R()*.4})`;
      x.beginPath(); x.ellipse(px,ry+6,3+R()*5,2+R()*5,0,0,6.28); x.fill(); }
  }
  function shade(rx,ry,w,h,top=.18,bot=.55){
    const g=x.createLinearGradient(0,ry,0,ry+h); g.addColorStop(0,`rgba(255,240,210,${top})`); g.addColorStop(.35,'rgba(0,0,0,0)'); g.addColorStop(1,`rgba(10,8,5,${bot})`);
    x.fillStyle=g; x.fillRect(rx,ry,w,h);
  }
  function drop(blur=20,oy=8){ x.shadowColor='rgba(0,0,0,.5)'; x.shadowBlur=blur; x.shadowOffsetY=oy; }
  function nodrop(){ x.shadowColor='transparent'; x.shadowBlur=0; x.shadowOffsetY=0; x.shadowOffsetX=0; }
  function hazard(rx,ry,w,h){ x.save(); x.beginPath(); x.rect(rx,ry,w,h); x.clip(); x.fillStyle='#e0b81c'; x.fillRect(rx,ry,w,h);
    x.fillStyle='#1b1b1b'; for(let i=-h;i<w;i+=16){ x.beginPath(); x.moveTo(rx+i,ry+h); x.lineTo(rx+i+8,ry+h); x.lineTo(rx+i+8+h,ry); x.lineTo(rx+i+h,ry); x.fill(); } x.restore(); }
  function rail(rx,ry,w){ x.strokeStyle='#5d6166'; x.lineWidth=3; x.beginPath(); x.moveTo(rx,ry-22); x.lineTo(rx+w,ry-22); x.stroke();
    x.lineWidth=2; for(let px=rx+4;px<rx+w;px+=40){ x.beginPath(); x.moveTo(px,ry); x.lineTo(px,ry-22); x.stroke(); } }

  const FLOOR = {
    dirt(rx,ry,w,h){ x.fillStyle=P.dirt; x.fillRect(rx,ry,w,h); shade(rx,ry,w,h,0,.45); grass(rx,ry,w);
      for(let i=0;i<40;i++){ const px=rx+R()*w, r=6+R()*16; x.fillStyle=P.stone; x.beginPath(); x.ellipse(px,ry+10+R()*20,r,r*.6,0,0,6.28); x.fill(); } },
    concrete(rx,ry,w,h){ x.fillStyle=P.concrete; x.fillRect(rx,ry,w,h); shade(rx,ry,w,h,.15,.4); hazard(rx,ry,w,6);
      for(let px=rx+300;px<rx+w;px+=600){ x.fillStyle='rgba(230,200,40,.7)'; x.fillRect(px,ry+20,120,4); } },
    asphalt(rx,ry,w,h){ x.fillStyle=P.asphalt; x.fillRect(rx,ry,w,h); shade(rx,ry,w,h,.1,.4);
      x.fillStyle='rgba(240,200,40,.85)'; for(let px=rx;px<rx+w;px+=140) x.fillRect(px,ry+24,80,5);
      x.fillStyle='rgba(255,255,255,.12)'; x.fillRect(rx,ry,w,3); },
    cobble(rx,ry,w,h){ x.fillStyle=P.cobble; x.fillRect(rx,ry,w,h); shade(rx,ry,w,h,.15,.5);
      for(let i=0;i<30;i++){ x.fillStyle=`rgba(80,70,60,${.3+R()*.4})`; x.beginPath(); x.ellipse(rx+R()*w,ry+4,4+R()*14,3+R()*5,0,0,6.28); x.fill(); } },
    sand(rx,ry,w,h){ x.fillStyle=P.sand; x.fillRect(rx,ry,w,h); x.fillStyle='rgba(225,190,130,.55)'; x.fillRect(rx,ry,w,h); shade(rx,ry,w,h,.2,.4);
      x.fillStyle='#d9b77e'; x.beginPath(); x.moveTo(rx,ry+4); for(let px=rx;px<=rx+w;px+=30) x.lineTo(px,ry+Math.sin(px*.01)*4-2); x.lineTo(rx+w,ry+10); x.lineTo(rx,ry+10); x.fill(); },
  };
  const PLAT = {
    rock(rx,ry,w,h){ drop(22,10); rockPath(rx,ry,w,h,6,26); x.fillStyle=P.stone; x.fill(); nodrop();
      rockPath(rx,ry,w,h,0,26); x.save(); x.clip(); shade(rx-4,ry-4,w+8,h+40); x.restore(); grass(rx,ry,w); },
    sandrock(rx,ry,w,h){ drop(22,10); rockPath(rx,ry,w,h,8,22); x.fillStyle=P.sand; x.fill(); nodrop();
      rockPath(rx,ry,w,h,0,22); x.save(); x.clip(); shade(rx-4,ry-4,w+8,h+40,.25,.5);
      x.strokeStyle='rgba(120,80,40,.35)'; for(let k=1;k<4;k++){ x.beginPath(); x.moveTo(rx,ry+h*k/4); x.lineTo(rx+w,ry+h*k/4+(R()-.5)*6); x.stroke(); } x.restore(); },
    mezz(rx,ry,w,h){ rail(rx,ry,w); drop(18,8); x.fillStyle=metal(x,ry,ry+h,'#8a8f94','#4a4f54','#24272a'); x.fillRect(rx,ry,w,h); nodrop();
      x.fillStyle='rgba(0,0,0,.35)'; for(let px=rx+6;px<rx+w;px+=10) x.fillRect(px,ry+6,5,h-10); hazard(rx,ry,w,5); },
    catwalk(rx,ry,w,h){ rail(rx,ry,w); drop(16,8); x.fillStyle=metal(x,ry,ry+h,'#6f767c','#3b4146','#1d2124'); x.fillRect(rx,ry,w,h); nodrop();
      x.strokeStyle='rgba(0,0,0,.5)'; x.lineWidth=1; for(let px=rx;px<rx+w;px+=8){ x.beginPath(); x.moveTo(px,ry+3); x.lineTo(px+6,ry+h-3); x.stroke(); }
      x.fillStyle='#2a2e31'; for(let px=rx+30;px<rx+w;px+=120){ x.beginPath(); x.moveTo(px,ry+h); x.lineTo(px+10,ry+h+28); x.lineTo(px+20,ry+h); x.fill(); } },
    slab(rx,ry,w,h){ drop(18,8); x.beginPath(); x.moveTo(rx,ry); x.lineTo(rx+w,ry); x.lineTo(rx+w,ry+h); x.lineTo(rx+w*.6,ry+h+4); x.lineTo(rx,ry+h); x.closePath();
      x.fillStyle=P.concrete; x.fill(); nodrop(); shade(rx,ry,w,h+4,.15,.5);
      x.strokeStyle='#5a3a22'; x.lineWidth=2; for(const e of [rx, rx+w]){ x.beginPath(); x.moveTo(e,ry+h*.5); x.lineTo(e+(e===rx?-10:10),ry+h*.5+(R()*8)); x.stroke(); } },
  };
  const WALL = {
    stonecol(rx,ry,w,h){ drop(14,0); x.shadowOffsetX=4; x.fillStyle=P.stoneDark; x.fillRect(rx-2,ry,w+4,h); nodrop(); sideShade(rx-2,ry,w+4,h); },
    sandrock(rx,ry,w,h){ x.fillStyle=P.sand; x.fillRect(rx,ry,w,h); sideShade(rx,ry,w,h); },
    pillar(rx,ry,w,h){ drop(14,0); x.shadowOffsetX=5; x.fillStyle=P.concrete; x.fillRect(rx,ry,w,h); nodrop(); sideShade(rx,ry,w,h); hazard(rx,ry+h-40,w,40); },
    ibeam(rx,ry,w,h){ x.fillStyle=metal(x,0,1,'#b04a2a','#8a3a20','#5a2614'); x.fillStyle='#8a3a20'; x.fillRect(rx,ry,w,h);
      x.fillStyle='#b65430'; x.fillRect(rx,ry,6,h); x.fillRect(rx+w-6,ry,6,h); x.fillStyle='rgba(0,0,0,.35)'; x.fillRect(rx+w/2-2,ry,4,h);
      for(let py=ry+20;py<ry+h;py+=40){ x.fillStyle='#3a1a0c'; x.beginPath(); x.arc(rx+3,py,1.5,0,6.28); x.arc(rx+w-3,py,1.5,0,6.28); x.fill(); } sideShade(rx,ry,w,h); },
    brick(rx,ry,w,h){ x.fillStyle=P.brick; x.fillRect(rx,ry,w,h); sideShade(rx,ry,w,h);
      x.fillStyle='rgba(0,0,0,.4)'; x.beginPath(); x.moveTo(rx,ry); x.lineTo(rx+w,ry); x.lineTo(rx+w,ry+8+R()*10); x.lineTo(rx+w*.4,ry+3); x.closePath(); x.fill(); },
  };
  function sideShade(rx,ry,w,h){ const g=x.createLinearGradient(rx,0,rx+w,0); g.addColorStop(0,'rgba(255,255,255,.14)'); g.addColorStop(.5,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,.42)'); x.fillStyle=g; x.fillRect(rx,ry,w,h); }
  const CONT_COLORS=['#8c2f22','#1f5a8a','#2f6f3a','#b8761c','#5b5f63','#6a2f6a'];
  const BOX = {
    crate(rx,ry,w,h){ drop(18,6); x.fillStyle=P.wood; x.fillRect(rx,ry,w,h); nodrop();
      x.strokeStyle='#3b2412'; x.lineWidth=6; x.strokeRect(rx+3,ry+3,w-6,h-6); x.lineWidth=8; x.beginPath(); x.moveTo(rx+6,ry+h-6); x.lineTo(rx+w-6,ry+6); x.stroke();
      for(const [cx,cy] of [[rx,ry],[rx+w-14,ry],[rx,ry+h-14],[rx+w-14,ry+h-14]]){ x.fillStyle='#5f6266'; x.fillRect(cx,cy,14,14); x.fillStyle='#8a8d91'; x.fillRect(cx+5,cy+5,3,3); }
      const g=x.createLinearGradient(rx,ry,rx+w,ry+h); g.addColorStop(0,'rgba(255,230,180,.12)'); g.addColorStop(1,'rgba(0,0,0,.3)'); x.fillStyle=g; x.fillRect(rx,ry,w,h); },
    pallet(rx,ry,w,h){ // palete com caixas de papelão empilhadas
      x.fillStyle=P.wood; x.fillRect(rx,ry+h-14,w,14); x.fillStyle='rgba(0,0,0,.5)'; for(let px=rx+10;px<rx+w;px+=(w-30)/2) x.fillRect(px,ry+h-9,14,9);
      const cols=Math.max(2,Math.round(w/60)), bw=w/cols, rows=Math.max(1,Math.round((h-14)/45)), bh=(h-14)/rows;
      for(let r=0;r<rows;r++) for(let k=0;k<cols;k++){ const bx=rx+k*bw, by=ry+r*bh, v=(R()-.5)*20;
        x.fillStyle=`rgb(${176+v},${134+v},${86+v})`; x.fillRect(bx+1,by+1,bw-2,bh-2); x.fillStyle='rgba(120,80,40,.6)'; x.fillRect(bx+bw/2-4,by+1,8,bh-2);
        x.fillStyle='rgba(0,0,0,.18)'; x.fillRect(bx+1,by+bh-6,bw-2,5); x.fillStyle='rgba(30,30,30,.55)'; x.font='bold 7px system-ui'; x.fillText('↑↑',bx+6,by+12); }
      sideShade(rx,ry,w,h-14); },
    container(rx,ry,w,h){ const n=Math.max(1,Math.round(h/120)), ch=h/n;
      for(let i=0;i<n;i++){ const cy=ry+i*ch, col=CONT_COLORS[Math.floor(R()*CONT_COLORS.length)];
        x.fillStyle=col; x.fillRect(rx,cy,w,ch);
        for(let px=rx+6;px<rx+w-6;px+=10){ x.fillStyle='rgba(255,255,255,.10)'; x.fillRect(px,cy+8,4,ch-16); x.fillStyle='rgba(0,0,0,.22)'; x.fillRect(px+5,cy+8,3,ch-16); }
        x.fillStyle='rgba(0,0,0,.4)'; x.fillRect(rx,cy,w,6); x.fillRect(rx,cy+ch-6,w,6); x.fillRect(rx,cy,6,ch); x.fillRect(rx+w-6,cy,6,ch);
        x.fillStyle='rgba(255,255,255,.75)'; x.font='bold 14px system-ui'; x.fillText('EJX '+(1000+Math.floor(R()*8999)), rx+16, cy+28);
        for(const lx of [rx+w-60, rx+w-36]){ x.fillStyle='#2a2a2a'; x.fillRect(lx,cy+10,4,ch-20); } }
      shade(rx,ry,w,h,.12,.35); },
    sandbag(rx,ry,w,h){ for(let py=ry+h-18,row=0;py>=ry-2;py-=16,row++) for(let px=rx-(row%2?12:0);px<rx+w;px+=26){
        const bx=Math.max(rx,px), bw=Math.min(26,rx+w-bx); if(bw<8) continue; const v=(R()-.5)*16;
        const g=x.createLinearGradient(0,py,0,py+18); g.addColorStop(0,`rgb(${150+v},${135+v},${98+v})`); g.addColorStop(1,`rgb(${100+v},${88+v},${60+v})`);
        x.fillStyle=g; x.beginPath(); x.roundRect(bx,py,bw-1,18,8); x.fill(); } },
    boulder(rx,ry,w,h){
      if (w<=120){ // pilha de pneus
        for(let py=ry+h-24,row=0;py>=ry-4;py-=22,row++){ const px=rx+(row%2?10:0); for(let k=0;k<2;k++){ const tx=px+k*48;
          x.fillStyle='#1c1c1d'; x.beginPath(); x.roundRect(tx,py,46,24,10); x.fill(); x.fillStyle='#2e2e30'; x.fillRect(tx+4,py+3,38,4);
          x.fillStyle='rgba(255,80,20,.85)'; x.fillRect(tx+18,py+10,10,4); } } return; }
      drop(22,10); rockPath(rx,ry,w,h,14,10); x.fillStyle=P.sand; x.fill(); nodrop(); rockPath(rx,ry,w,h,0,10); x.save(); x.clip(); shade(rx,ry,w,h+10,.25,.55); x.restore(); },
  };

  for(const [rx,ry,w,h] of RECTS){
    if (ry===0 || (rx===0&&w<=40) || rx>=MAP.w-40) continue;
    x.save();
    if (w>=MAP.w-100) FLOOR[T.floor](rx,ry,w,h);
    else if (h>=100 && w>=100) BOX[T.box](rx,ry,w,h);
    else if (w<=60) WALL[T.wall](rx,ry,w,h);
    else PLAT[T.plat](rx,ry,w,h);
    x.restore();
  }
  // toque de airsoft: bandeiras de zona em laranja neon e placas do campo
  const floorY = MAP.h-60;
  for (const fx of [MAP.w*.08, MAP.w*.5, MAP.w*.92]){
    x.strokeStyle='#d8d8d8'; x.lineWidth=3; x.beginPath(); x.moveTo(fx,floorY); x.lineTo(fx,floorY-70); x.stroke();
    x.fillStyle='#ff6a13'; x.beginPath(); x.moveTo(fx,floorY-70); x.quadraticCurveTo(fx+22,floorY-66,fx+34,floorY-58); x.lineTo(fx,floorY-48); x.fill();
  }
  x.fillStyle='#1d2416'; x.fillRect(MAP.w*.3,floorY-46,110,36); x.fillStyle='#e9f59a'; x.font='bold 11px system-ui';
  x.fillText('ZONA SEGURA', MAP.w*.3+10, floorY-30); x.fillText('USE A MÁSCARA', MAP.w*.3+10, floorY-16);
  x.strokeStyle='#555'; x.lineWidth=3; x.beginPath(); x.moveTo(MAP.w*.3+55,floorY-10); x.lineTo(MAP.w*.3+55,floorY); x.stroke();
  MAPCANVAS=c;
}

// ---------- fundos ----------
function buildBackground(){
  const T=THEMES[THEME_ID]||THEMES.mata, bw=2200, bh=1100, R=rng(11+THEME_ID.length);
  const SKY={ forest:['#5d7f9a','#c7b48c','#d9a46a'], indoor:['#1e2022','#2b2d2f','#38393a'], port:['#3d3f6b','#e0875a','#f2c27a'], ruins:['#7c858c','#a9aeb0','#c4c2ba'], desert:['#4f8fc4','#e8cfa0','#f0b878'] }[T.bg];
  const sky=mk(4,bh), s=sky.getContext('2d'), g=s.createLinearGradient(0,0,0,bh);
  g.addColorStop(0,SKY[0]); g.addColorStop(.55,SKY[1]); g.addColorStop(1,SKY[2]); s.fillStyle=g; s.fillRect(0,0,4,bh);
  function layer(col, base, amp, freq, fog, deco){
    const c=mk(bw,bh), x=c.getContext('2d'); x.fillStyle=col;
    const pts=[]; for(let px=0;px<=bw;px+=8) pts.push([px, base + Math.sin(px*freq)*amp + Math.sin(px*freq*2.7+1)*amp*.4 + Math.sin(px*freq*7.1)*amp*.12]);
    if (deco!=='flat'){ x.beginPath(); x.moveTo(0,bh); for(const [px,y] of pts) x.lineTo(px,y); x.lineTo(bw,bh); x.fill(); }
    if (deco) deco(x,pts);
    const f=x.createLinearGradient(0,base-amp-300,0,bh); f.addColorStop(0,`rgba(${T.fog},${fog})`); f.addColorStop(1,`rgba(${T.fog},0)`);
    x.globalCompositeOperation='source-atop'; x.fillStyle=f; x.fillRect(0,0,bw,bh); return c;
  }
  const trees=(x,pts)=>{ for(const [px,y] of pts) if(R()<.55){ const th=18+R()*34; x.beginPath(); x.moveTo(px-th*.28,y+4); x.lineTo(px,y-th); x.lineTo(px+th*.28,y+4); x.fill(); } };
  const buildings=(gapMin,hMin,hVar,ruin)=>(x,pts)=>{ let px=0; while(px<bw){ const w=80+R()*160, h=hMin+R()*hVar, y=pts[Math.min(pts.length-1,(px/8)|0)][1];
    x.beginPath(); x.moveTo(px,bh); x.lineTo(px,y-h);
    if(ruin){ for(let k=0;k<5;k++) x.lineTo(px+w*(k+1)/5, y-h+(R()<.5?R()*60:0)); } else x.lineTo(px+w,y-h);
    x.lineTo(px+w,bh); x.fill();
    const fill=x.fillStyle; x.fillStyle='rgba(255,220,150,.10)'; for(let wy=y-h+20;wy<y-20;wy+=34) for(let wx=px+12;wx<px+w-20;wx+=30) if(R()<.4) x.fillRect(wx,wy,12,16); x.fillStyle=fill;
    px+=w+gapMin+R()*60; } };
  const cranes=(x,pts)=>{ for(let px=200;px<bw;px+=700+R()*300){ const y=pts[(px/8)|0][1], h=380+R()*120;
    x.fillRect(px,y-h,18,h); x.fillRect(px-140,y-h,420,14); x.fillRect(px+250,y-h+14,4,140+R()*80);
    x.strokeStyle=x.fillStyle; x.lineWidth=2; x.beginPath(); for(let k=0;k<h;k+=30){ x.moveTo(px,y-k); x.lineTo(px+18,y-k-30); } x.stroke(); } };
  const stacks=(x,pts)=>{ let px=0; while(px<bw){ const y=pts[Math.min(pts.length-1,(px/8)|0)][1], n=1+Math.floor(R()*4);
    for(let k=0;k<n;k++) x.fillRect(px, y-(k+1)*46, 150, 44); px+=160+R()*40; } };
  const cliffs=(x,pts)=>{ for(let px=0;px<bw;px+=60+R()*80){ const y=pts[(px/8)|0][1]; x.fillRect(px,y-R()*40,40+R()*60,bh); } };
  const indoor=(x)=>{ // parede interna, janelas altas e lâmpadas
    x.fillStyle='#2c2e30'; x.fillRect(0,0,bw,bh);
    for(let px=0;px<bw;px+=110){ x.fillStyle='rgba(0,0,0,.25)'; x.fillRect(px,0,6,bh); }
    for(let px=80;px<bw;px+=320){ const g=x.createLinearGradient(0,180,0,320); g.addColorStop(0,'rgba(170,200,220,.55)'); g.addColorStop(1,'rgba(120,150,170,.25)');
      x.fillStyle=g; x.fillRect(px,180,200,140); x.fillStyle='#1e2022'; x.fillRect(px+97,180,6,140); x.fillRect(px,248,200,5); }
    for(let px=160;px<bw;px+=420){ x.fillStyle='#111'; x.fillRect(px+28,0,4,80); x.fillStyle='#444'; x.beginPath(); x.moveTo(px,90); x.lineTo(px+60,90); x.lineTo(px+44,78); x.lineTo(px+16,78); x.fill();
      const lg=x.createRadialGradient(px+30,95,0,px+30,95,260); lg.addColorStop(0,'rgba(255,230,170,.35)'); lg.addColorStop(1,'rgba(255,230,170,0)'); x.fillStyle=lg; x.fillRect(px-240,90,540,500); }
    x.fillStyle='#232526'; for(let px=0;px<bw;px+=260){ x.fillRect(px+20,560,220,540); x.fillStyle='#2a2c2e'; for(let sy=600;sy<bh;sy+=90) x.fillRect(px+20,sy,220,8); x.fillStyle='#232526'; } };

  let layers;
  if (T.bg==='forest') layers=[[layer('#7d8a92',520,120,.0021,.55),.12],[layer('#56634f',660,90,.0034,.35,trees),.25],[layer('#323d2b',790,60,.0052,.15,trees),.42]];
  else if (T.bg==='indoor'){ const c=mk(bw,bh); indoor(c.getContext('2d')); layers=[[c,.3]]; }
  else if (T.bg==='port') layers=[[layer('#5b4a5c',640,30,.002,.5,cranes),.1],[layer('#3a3346',760,10,.003,.3,stacks),.25],[layer('#241f2c',880,8,.004,.1,stacks),.4]];
  else if (T.bg==='ruins') layers=[[layer('#8b9195',620,20,.002,.5,buildings(20,140,200,false)),.12],[layer('#5f6466',760,15,.003,.3,buildings(40,90,160,true)),.25],[layer('#3a3d3e',880,10,.005,.12,buildings(70,40,110,true)),.42]];
  else layers=[[layer('#c99a6a',560,140,.0018,.45),.12],[layer('#a8744a',700,90,.003,.3,cliffs),.25],[layer('#7a5232',830,50,.005,.12),.42]];
  BG={ sky, w:bw, h:bh, sun: T.bg!=='indoor', layers: layers.map(([c,k])=>({c,k})) };
}
function buildVignette(){
  VIGNETTE=mk(W,H); const x=VIGNETTE.getContext('2d');
  const g=x.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.max(W,H)*.75);
  g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,.45)'); x.fillStyle=g; x.fillRect(0,0,W,H);
}
function drawBackground(){
  if (!BG) buildBackground();
  ctx.drawImage(BG.sky,0,0,W,H);
  if (BG.sun){ const sx=W*.72-cam.x*.03, sy=H*.22;
    const sg=ctx.createRadialGradient(sx,sy,0,sx,sy,260); sg.addColorStop(0,'rgba(255,240,200,.9)'); sg.addColorStop(.08,'rgba(255,225,160,.6)'); sg.addColorStop(1,'rgba(255,200,120,0)');
    ctx.fillStyle=sg; ctx.fillRect(0,0,W,H); }
  const scale=H/BG.h*1.05;
  for (const L of BG.layers){
    const lw=BG.w*scale, ox=-((cam.x*L.k)%lw), oy=-cam.y*L.k*.35 + (H-BG.h*scale)*.5 + 40;
    for (let x=ox; x<W; x+=lw) ctx.drawImage(L.c, x, oy, lw, BG.h*scale);
  }
}

// Soldado com volume: sombra no chão, gradientes, equipamento
// Armas detalhadas: desenhadas uma vez em alta resolução e reaproveitadas
const GUN_SPRITES = {};
function gunPath(x, pts){ x.beginPath(); x.moveTo(pts[0],pts[1]); for(let i=2;i<pts.length;i+=2) x.lineTo(pts[i],pts[i+1]); x.closePath(); }
function metal(x,y0,y1,light='#7d8388',mid='#3a3e42',dark='#16181a'){ const g=x.createLinearGradient(0,y0,0,y1); g.addColorStop(0,light); g.addColorStop(.45,mid); g.addColorStop(1,dark); return g; }
function polymer(x,y0,y1){ return metal(x,y0,y1,'#4a4d50','#25282a','#0f1011'); }
function woodG(x,y0,y1){ return metal(x,y0,y1,'#a8703f','#7a4a24','#4a2a12'); }
function tanG(x,y0,y1){ return metal(x,y0,y1,'#c9b48a','#9a8660','#5f5238'); }
function edge(x){ x.strokeStyle='rgba(0,0,0,.65)'; x.lineWidth=1.2; x.stroke(); }
function shine(x,x0,y0,w){ x.fillStyle='rgba(255,255,255,.35)'; x.fillRect(x0,y0,w,1.2); }
const GUN_DEFS = {
  // cada arma: largura do sprite, ponto da mão (gx,gy) e desenho em coordenadas de 1x
  pistol: { w:30, h:16, gx:6, gy:8, draw(x){
    gunPath(x,[7,10,11,10,13,15,8,16,6,11]); x.fillStyle=polymer(x,10,16); x.fill(); edge(x);          // empunhadura
    for(let i=0;i<3;i++){ x.fillStyle='rgba(255,255,255,.08)'; x.fillRect(8+i,11+i*1.5,3,.7); }
    gunPath(x,[4,5,26,5,26,9.5,4,9.5]); x.fillStyle=metal(x,5,9.5); x.fill(); edge(x);                 // ferrolho
    for(let i=0;i<4;i++){ x.fillStyle='rgba(0,0,0,.5)'; x.fillRect(6+i*1.6,5.8,.7,3); }
    gunPath(x,[11,10,16,10,15,12.5,12,12.5]); x.strokeStyle='#111'; x.lineWidth=1; x.stroke();       // guarda-mato
    x.fillStyle='#111'; x.fillRect(24,4,1.5,1.2); x.fillRect(5,4,2,1.2); shine(x,5,5.3,20);
  }},
  smg: { w:44, h:22, gx:14, gy:9, draw(x){
    gunPath(x,[0,6,6,6,10,8,10,11,4,11,0,9]); x.fillStyle=polymer(x,6,11); x.fill(); edge(x);          // coronha dobrável
    gunPath(x,[8,5,34,5,34,11,8,11]); x.fillStyle=metal(x,5,11); x.fill(); edge(x);                    // corpo
    gunPath(x,[34,6.5,42,6.5,42,9,34,9]); x.fillStyle=metal(x,6.5,9,'#5a5e62'); x.fill(); edge(x);     // cano com supressor curto
    gunPath(x,[17,11,21,11,22,20,18,20]); x.fillStyle=polymer(x,11,20); x.fill(); edge(x);             // carregador
    gunPath(x,[11,11,15,11,15.5,17,11.5,17]); x.fillStyle=polymer(x,11,17); x.fill(); edge(x);         // empunhadura
    x.fillStyle='#111'; x.fillRect(12,3.5,4,1.5); x.fillRect(30,3.5,2,1.5);
    for(let i=0;i<5;i++){ x.fillStyle='rgba(0,0,0,.45)'; x.fillRect(24+i*2,7,1,3); } shine(x,9,5.5,25);
  }},
  ak: { w:60, h:24, gx:22, gy:9, draw(x){
    const madeira = (y0,y1) => { const g=x.createLinearGradient(0,y0,0,y1); g.addColorStop(0,'#b0662e'); g.addColorStop(1,'#6a3614'); return g; };
    gunPath(x,[0,7,14,6,18,8,18,11,4,13,0,12]); x.fillStyle=madeira(6,13); x.fill(); edge(x);           // coronha de madeira
    gunPath(x,[16,5,40,5,40,10,16,10]); x.fillStyle=metal(x,5,10,'#3c3f42'); x.fill(); edge(x);          // caixa da culatra
    gunPath(x,[40,5.5,50,5.5,50,9,40,9]); x.fillStyle=madeira(5.5,9); x.fill(); edge(x);                // guarda-mão de madeira
    gunPath(x,[50,6.5,59,6.5,59,8.3,50,8.3]); x.fillStyle=metal(x,6.5,8.3,'#2c2e30'); x.fill(); edge(x); // cano
    gunPath(x,[44,3.6,52,3.6,52,5.5,44,5.5]); x.fillStyle='#2c2e30'; x.fill();                            // tubo de gás
    gunPath(x,[28,10,34,10,37,20,33,23,30,15]); x.fillStyle=metal(x,10,23,'#45403a'); x.fill(); edge(x);   // carregador curvo
    gunPath(x,[20,10,24,10,23,16,19,16]); x.fillStyle=polymer(x,10,16); x.fill(); edge(x);              // empunhadura
    x.fillStyle='#111'; x.fillRect(56,4.6,1.4,2); shine(x,17,5.4,22);
  }},
  rifle: { w:58, h:22, gx:20, gy:9, draw(x){
    gunPath(x,[0,6,12,5,14,7,14,11,4,13,0,12]); x.fillStyle=tanG(x,5,13); x.fill(); edge(x);           // coronha
    gunPath(x,[13,5,38,5,38,11,13,11]); x.fillStyle=metal(x,5,11); x.fill(); edge(x);                  // receptor
    gunPath(x,[38,5.5,48,5.5,48,10.5,38,10.5]); x.fillStyle=tanG(x,5.5,10.5); x.fill(); edge(x);       // guarda-mão
    for(let i=0;i<4;i++){ x.fillStyle='rgba(0,0,0,.4)'; x.fillRect(40+i*2.2,7,1.2,2.5); }
    gunPath(x,[48,7,56,7,56,9,48,9]); x.fillStyle=metal(x,7,9); x.fill(); edge(x);                     // cano
    x.fillStyle='#111'; x.fillRect(54,5.5,1.6,1.5);                                                     // massa de mira
    gunPath(x,[24,11,29,11,31,20,26,21]); x.fillStyle=polymer(x,11,21); x.fill(); edge(x);              // carregador curvo
    gunPath(x,[16,11,20,11,20.5,18,16.5,18]); x.fillStyle=polymer(x,11,18); x.fill(); edge(x);
    gunPath(x,[20,2,32,2,32,5,20,5]); x.fillStyle=polymer(x,2,5); x.fill(); edge(x);                    // mira holográfica
    x.fillStyle='rgba(120,220,255,.85)'; x.fillRect(30.5,2.8,1.2,1.6); shine(x,14,5.5,24);
  }},
  shotgun: { w:56, h:20, gx:18, gy:9, draw(x){
    gunPath(x,[0,6,12,5,14,7,14,11,3,13,0,12]); x.fillStyle=woodG(x,5,13); x.fill(); edge(x);          // coronha de madeira
    gunPath(x,[13,5,30,5,30,11,13,11]); x.fillStyle=metal(x,5,11); x.fill(); edge(x);                  // receptor
    gunPath(x,[30,5,55,5,55,7.6,30,7.6]); x.fillStyle=metal(x,5,7.6); x.fill(); edge(x);               // cano
    gunPath(x,[30,8,52,8,52,10.5,30,10.5]); x.fillStyle=metal(x,8,10.5,'#5a5e62'); x.fill(); edge(x);  // tubo de munição
    gunPath(x,[34,7.4,46,7.4,46,12,34,12]); x.fillStyle=woodG(x,7.4,12); x.fill(); edge(x);            // telha (pump)
    for(let i=0;i<5;i++){ x.fillStyle='rgba(0,0,0,.35)'; x.fillRect(35.5+i*2.2,8,1,3.4); }
    gunPath(x,[16,11,20,11,20.5,17,16.5,17]); x.fillStyle=woodG(x,11,17); x.fill(); edge(x);
    x.fillStyle='#c9a227'; x.beginPath(); x.arc(54,4.5,1,0,6.28); x.fill(); shine(x,13,5.4,42);
  }},
  sniper: { w:72, h:24, gx:22, gy:11, draw(x){
    gunPath(x,[0,7,14,7,16,9,16,14,8,14,6,17,0,17]); x.fillStyle=polymer(x,7,17); x.fill(); edge(x);  // coronha com apoio
    gunPath(x,[15,7,42,7,42,13,15,13]); x.fillStyle=metal(x,7,13,'#6d7a4c','#3f4a2c','#1e2414'); x.fill(); edge(x); // corpo verde
    gunPath(x,[42,8.6,70,8.6,70,10.8,42,10.8]); x.fillStyle=metal(x,8.6,10.8); x.fill(); edge(x);      // cano longo
    gunPath(x,[66,8,71,8,71,11.4,66,11.4]); x.fillStyle=metal(x,8,11.4,'#3a3e42'); x.fill(); edge(x);  // freio de boca
    gunPath(x,[20,1.5,40,1.5,40,5.5,20,5.5]); x.fillStyle=polymer(x,1.5,5.5); x.fill(); edge(x);        // luneta
    gunPath(x,[38,0.5,42,0.5,42,6.5,38,6.5]); x.fillStyle=polymer(x,.5,6.5); x.fill(); edge(x);
    const lg=x.createLinearGradient(41,1,41,6); lg.addColorStop(0,'#bfe8ff'); lg.addColorStop(1,'#1f6fa8'); x.fillStyle=lg; x.fillRect(41.2,1.2,.9,4.6);
    x.fillStyle='#111'; x.fillRect(25,5.5,2,1.6); x.fillRect(34,5.5,2,1.6);                           // presilhas
    gunPath(x,[28,13,33,13,33,18,28,18]); x.fillStyle=polymer(x,13,18); x.fill(); edge(x);              // carregador
    gunPath(x,[18,13,22,13,22.5,19,18.5,19]); x.fillStyle=polymer(x,13,19); x.fill(); edge(x);
    x.strokeStyle='#222'; x.lineWidth=1; x.beginPath(); x.moveTo(48,11); x.lineTo(46,17); x.moveTo(48,11); x.lineTo(50,17); x.stroke(); // bipé
    shine(x,15,7.5,26);
  }},
  laser: { w:60, h:22, gx:18, gy:10, draw(x){
    gunPath(x,[0,7,10,5,13,7,13,12,4,14,0,13]); x.fillStyle=metal(x,5,14,'#e9eef2','#a9b3bb','#5d666e'); x.fill(); edge(x);  // coronha branca
    gunPath(x,[12,4,40,3,42,6,42,13,12,13]); x.fillStyle=metal(x,3,13,'#f4f7f9','#b8c2ca','#69737b'); x.fill(); edge(x);    // corpo
    gunPath(x,[40,6.5,57,7.5,57,10.5,40,11.5]); x.fillStyle=metal(x,6.5,11.5); x.fill(); edge(x);                          // emissor
    for(let i=0;i<3;i++){ x.fillStyle='#0a0a0a'; x.fillRect(44+i*4,6.8,1.6,4.6); }
    const g=x.createLinearGradient(16,0,38,0); g.addColorStop(0,'#2bd4ff'); g.addColorStop(1,'#b14dff');
    x.fillStyle=g; x.fillRect(16,7,22,2.6);                                                                                  // núcleo de energia
    x.fillStyle='rgba(120,240,255,.9)'; x.beginPath(); x.arc(57,9,1.6,0,6.28); x.fill();
    gunPath(x,[17,13,21,13,21.5,20,17.5,20]); x.fillStyle=polymer(x,13,20); x.fill(); edge(x);
    gunPath(x,[26,13,32,13,32,17,26,17]); x.fillStyle=metal(x,13,17,'#5ef2ff','#1aa3c8','#0b5470'); x.fill(); edge(x);      // célula da bateria
    shine(x,14,4.5,26);
  }},
  rojao: { w:66, h:24, gx:24, gy:12, draw(x){
    gunPath(x,[4,7,52,7,52,15,4,15]); x.fillStyle=metal(x,7,15,'#8a9a5a','#55632f','#2b3317'); x.fill(); edge(x);
    gunPath(x,[0,6,6,6,6,16,0,16]); x.fillStyle=metal(x,6,16); x.fill(); edge(x);
    gunPath(x,[52,5.5,58,5.5,58,16.5,52,16.5]); x.fillStyle=metal(x,5.5,16.5); x.fill(); edge(x);
    gunPath(x,[57,8,65,9.5,65,12.5,57,14]); x.fillStyle=metal(x,8,14,'#ff9a5a','#d9481f','#7a1d08'); x.fill(); edge(x);
    x.fillStyle='#e0b22f'; x.fillRect(14,7,3,8); x.fillRect(40,7,3,8);
    gunPath(x,[20,15,24,15,24.5,22,20.5,22]); x.fillStyle=polymer(x,15,22); x.fill(); edge(x);
    gunPath(x,[30,15,34,15,34.5,21,30.5,21]); x.fillStyle=polymer(x,15,21); x.fill(); edge(x);
    gunPath(x,[24,2.5,34,2.5,34,7,24,7]); x.fillStyle=polymer(x,2.5,7); x.fill(); edge(x);
    shine(x,6,8,44);
  }},
  chamas: { w:62, h:24, gx:22, gy:10, draw(x){
    gunPath(x,[0,7,12,6,14,8,14,13,4,15,0,14]); x.fillStyle=polymer(x,6,15); x.fill(); edge(x);                         // coronha
    gunPath(x,[13,5,40,5,40,13,13,13]); x.fillStyle=metal(x,5,13,'#c8a14a','#8a6a24','#4a3810'); x.fill(); edge(x);    // corpo latão
    gunPath(x,[40,7,56,7,56,11,40,11]); x.fillStyle=metal(x,7,11); x.fill(); edge(x);                                   // cano
    gunPath(x,[55,6,61,5,61,13,55,12]); x.fillStyle=metal(x,5,13,'#5a5e62'); x.fill(); edge(x);                         // bocal
    x.fillStyle='#ff8a2a'; x.beginPath(); x.arc(59,9,1.6,0,6.28); x.fill();                                              // chama piloto
    gunPath(x,[18,13,30,13,30,22,18,22]); x.fillStyle=metal(x,13,22,'#e0452f','#a8261a','#5a120a'); x.fill(); edge(x);  // tanque vermelho
    x.fillStyle='#fff3'; x.fillRect(20,14,2,7);
    gunPath(x,[33,13,37,13,37.5,19,33.5,19]); x.fillStyle=polymer(x,13,19); x.fill(); edge(x);
    shine(x,14,6,24);
  }},
};
function gunSprite(w){
  if (GUN_SPRITES[w]) return GUN_SPRITES[w];
  const d=GUN_DEFS[w]||GUN_DEFS.pistol, S=4, c=mk(d.w*S,d.h*S), x=c.getContext('2d');
  x.scale(S,S); x.lineJoin='round'; d.draw(x);
  return GUN_SPRITES[w]={c,d};
}
// desenha a arma com a mão na origem, apontando para +x
function drawGun(w, scale=1){
  const {c,d}=gunSprite(w);
  ctx.drawImage(c, -d.gx*scale+4, -d.gy*scale, d.w*scale, d.h*scale);
}
const ANIM = new Map(); let ANIM_T = performance.now();
function updateAnim(p, dt){
  let A = ANIM.get(p.id);
  if (!A || Math.abs(p.x-A.px)>200 || Math.abs(p.y-A.py)>200) { A={px:p.x,py:p.y,vx:0,vy:0,phase:0,speed:0,mode:'idle',tilt:0}; ANIM.set(p.id,A); }
  if (dt>0){ const k=Math.min(1,dt*12); A.vx += ((p.x-A.px)/dt - A.vx)*k; A.vy += ((p.y-A.py)/dt - A.vy)*k; }
  A.px=p.x; A.py=p.y; A.speed=Math.abs(A.vx);
  const airborne = p.jet || Math.abs(A.vy) > 40;
  A.mode = p.jet ? 'jet' : airborne ? 'fall' : A.speed > 25 ? 'walk' : 'idle';
  if (A.mode==='walk') A.phase += A.speed*dt*.055;
  const targetTilt = airborne ? Math.max(-1,Math.min(1,A.vx/330))*.2 : A.mode==='walk' ? Math.sign(A.vx)*.05 : 0;
  A.tilt += (targetTilt-A.tilt)*Math.min(1,dt*8);
  p._anim = A;
}
// ---------- visual do boneco ----------
const LOOK_DEFAULT = {suit:0,c1:'#c9a227',c2:'#c0392b',skin:'#c99067',hair:1,hairC:'#3b2a1e',head:1,eyes:1,cape:0,emb:0};
const LOOK_KEYS = ['suit','c1','c2','skin','hair','hairC','head','eyes','cape','emb'];
function lookFromStr(s){ if (!s) return null; const a=String(s).split(','); const L={};
  LOOK_KEYS.forEach((k,i)=>{ L[k] = /^#/.test(a[i]||'') ? a[i] : (+a[i]||0); }); return L; }
function lookToStr(L){ return LOOK_KEYS.map(k=>L[k]).join(','); }
function shade(hex, k){ const n=parseInt(hex.slice(1),16); let r=n>>16, g=n>>8&255, b=n&255;
  const f = v => Math.max(0,Math.min(255, Math.round(k>0 ? v+(255-v)*k : v*(1+k))));
  return '#'+[f(r),f(g),f(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
function drawHair(style, col, face){
  const hy=-3, g=ctx.createLinearGradient(-8,0,8,0); g.addColorStop(0,shade(col,.25)); g.addColorStop(.5,col); g.addColorStop(1,shade(col,-.3));
  ctx.fillStyle=g; ctx.beginPath();
  if (style===1){ ctx.roundRect(-7.5,hy-3.5,15,6,4); ctx.fill(); ctx.beginPath(); ctx.roundRect(-face*7.5-(face>0?0:-4),hy-1,4,7,1.5); }
  else if (style===2){ ctx.roundRect(-7,hy-1.5,14,3,1); ctx.fill(); ctx.beginPath(); ctx.roundRect(-2,hy-7,4,7,1.5); }
  else if (style===3){ ctx.roundRect(-7.8,hy-3.5,15.6,6,4); ctx.fill(); ctx.beginPath(); ctx.roundRect(face>0?-8.5:4.5,hy-1,4,14,2); }
  else if (style===4){ ctx.arc(0,hy+1,9.5,Math.PI*.9,Math.PI*2.1); }
  ctx.fill();
}
function drawEmblem(e, x, y, col){
  ctx.save(); ctx.translate(x,y); ctx.fillStyle=col; ctx.beginPath();
  if (e===1){ ctx.moveTo(1,-5); ctx.lineTo(-3,1); ctx.lineTo(0,1); ctx.lineTo(-1,5); ctx.lineTo(3,-1); ctx.lineTo(0,-1); ctx.closePath(); }
  else if (e===2){ for (let i=0;i<10;i++){ const r=i%2?2:5, a=-Math.PI/2+i*Math.PI/5; ctx.lineTo(Math.cos(a)*r, Math.sin(a)*r); } ctx.closePath(); }
  else if (e===3){ ctx.arc(0,0,4.5,0,6.28); ctx.fill(); ctx.fillStyle='rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(0,0,2.2,0,6.28); }
  else if (e===4){ ctx.moveTo(0,-1); ctx.quadraticCurveTo(-4,-5,-6,-2); ctx.quadraticCurveTo(-3,0,0,3); ctx.quadraticCurveTo(3,0,6,-2); ctx.quadraticCurveTo(4,-5,0,-1); }
  ctx.fill(); ctx.restore();
}
function drawSoldier(p, isMe){
  if (p.dead) return;
  { const now=performance.now(); updateAnim(p, Math.min(.1, (now-(ANIM.get(p.id)?.t||now))/1000)); ANIM.get(p.id).t=now; }
  const cx = p.x+13, face = Math.cos(p.ang) >= 0 ? 1 : -1, t=performance.now();
  const bob = p._anim.mode==='walk' ? -Math.abs(Math.sin(p._anim.phase))*2 : p._anim.mode==='idle' ? Math.sin(t/500)*.6 : 0;
  ctx.save(); ctx.translate(cx, p.y+bob); ctx.translate(0,30); ctx.rotate(p._anim.tilt); ctx.translate(0,-30);
  if (p.inv) ctx.globalAlpha = .55 + Math.sin(t/60)*.3;
  // chama + fumaça do jetpack
  if (p.jet){
    const fx=-face*12, fl=16+Math.random()*14;
    const fg=ctx.createLinearGradient(0,30,0,30+fl); fg.addColorStop(0,'#fff6c8'); fg.addColorStop(.3,'#ffb13b'); fg.addColorStop(1,'rgba(255,80,20,0)');
    ctx.fillStyle=fg; ctx.beginPath(); ctx.moveTo(fx-5,30); ctx.quadraticCurveTo(fx,30+fl*1.2,fx+5,30); ctx.fill();
    if (Math.random()<.5) particles.push({x:cx+fx,y:p.y+40,vx:(Math.random()-.5)*40,vy:80,life:.6,c:'rgba(120,115,105,.5)',s:6});
  }
  const L = p.look || LOOK_DEFAULT;
  const suit = L.suit, c1 = L.c1, c2 = L.c2, skin = L.skin;
  const torsoC = suit===0 ? '#55633f' : suit===2 ? '#24242b' : c1;
  const legC = suit===0 ? '#3c4730' : suit===2 ? '#1b1b21' : suit===3 ? c2 : shade(c1,-.35);
  const hipC = suit===1 ? c2 : shade(legC,-.15);
  const armC = suit===0 ? '#4b5837' : suit===2 ? '#202027' : c1;
  const handC = suit===1 ? c2 : suit===2 ? '#1b1b21' : skin;
  const plastic = (x,y,w,h,col,r=1.5) => { const gg=ctx.createLinearGradient(x,0,x+w,0);
    gg.addColorStop(0,shade(col,.22)); gg.addColorStop(.45,col); gg.addColorStop(1,shade(col,-.3));
    ctx.fillStyle=gg; ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill(); };
  // capa (atrás)
  if (L.cape){
    const sw=Math.sin(t/180)*2, fly = p.jet||p._anim.mode==='fall' ? 1 : p._anim.mode==='walk' ? .6 : .15;
    ctx.fillStyle=shade(c2,-.12); ctx.beginPath(); ctx.moveTo(-7,10); ctx.lineTo(7,10);
    ctx.lineTo(-face*(fly*16)+8*(-face>0?1:0)+sw, 40-fly*6); ctx.lineTo(-face*(10+fly*18)+sw, 38-fly*8); ctx.closePath(); ctx.fill();
  }
  if (!p.portrait){
  // mochila-jato
  plastic(-face*12-5,11,10,17,'#4a4f53',2); ctx.fillStyle='#1a1b1c'; ctx.fillRect(-face*12-3.5,28,7,3);
  // pernas em bloco (giram no quadril)
  function leg(hx, ang, col){
    ctx.save(); ctx.translate(hx,29); ctx.rotate(ang);
    plastic(-4.6,0,9.2,12,col,1); ctx.fillStyle=shade(col,-.25); ctx.fillRect(-4.6,10,9.2,2.6);
    ctx.fillStyle='rgba(255,255,255,.12)'; ctx.fillRect(-4.6,0,9.2,1.2);
    ctx.restore();
  }
  const A=p._anim; let la=0, ra=0;
  if (A.mode==='walk'){ const amp=.55*Math.min(1,A.speed/220); la=Math.sin(A.phase)*amp; ra=-la; }
  else if (A.mode==='jet'){ const k=Math.sin(t/110)*.1; la=-face*.4+k; ra=-face*.25-k; }
  else if (A.mode==='fall'){ const k=Math.sin(t/160)*.1; la=.28+k; ra=-.24-k; }
  leg(-4.8, la, shade(legC,-.08)); leg(4.8, ra, legC);
  plastic(-10,25.5,20,4.5,hipC,1);
  }
  // tronco em trapézio
  const hit = p.hit;
  { const gg=ctx.createLinearGradient(-10,0,10,0); const tc = hit ? '#ffffff' : torsoC;
    gg.addColorStop(0,shade(tc,.2)); gg.addColorStop(.5,tc); gg.addColorStop(1,shade(tc,-.3));
    ctx.fillStyle=gg; ctx.beginPath(); ctx.moveTo(-6.5,10); ctx.lineTo(6.5,10); ctx.lineTo(10,26); ctx.lineTo(-10,26); ctx.closePath(); ctx.fill(); }
  if (!hit){
    if (suit===0){ ctx.fillStyle=c1; ctx.beginPath(); ctx.moveTo(-5.5,12); ctx.lineTo(5.5,12); ctx.lineTo(7.5,24); ctx.lineTo(-7.5,24); ctx.closePath(); ctx.fill();
      ctx.fillStyle='rgba(0,0,0,.28)'; ctx.fillRect(-7,19,14,1.6); ctx.fillRect(-5,14,3.5,4); ctx.fillRect(1.5,14,3.5,4); }
    else if (suit===1){ ctx.fillStyle=c2; ctx.fillRect(-9.5,23,19,2.6); ctx.fillStyle=shade(c2,.35); ctx.fillRect(-1.8,23.2,3.6,2.2);
      ctx.strokeStyle='rgba(0,0,0,.25)'; ctx.lineWidth=.7; ctx.beginPath(); ctx.moveTo(-3,15); ctx.quadraticCurveTo(0,17,3,15); ctx.stroke(); }
    else if (suit===2){ ctx.fillStyle=c1; ctx.fillRect(-9.5,22,19,2.4); ctx.save(); ctx.translate(0,17); ctx.rotate(-.65*face); ctx.fillStyle=shade(c1,-.15); ctx.fillRect(-10,-1.2,20,2.4); ctx.restore(); }
    else if (suit===3){ ctx.fillStyle='#fff'; ctx.beginPath(); ctx.moveTo(-2.5,10); ctx.lineTo(0,14); ctx.lineTo(2.5,10); ctx.fill(); ctx.fillStyle=c2; ctx.fillRect(-.7,13,1.4,12);
      ctx.fillStyle='#d9c27a'; ctx.beginPath(); ctx.arc(face*4.5,15,1.6,0,6.28); ctx.fill(); }
    if (L.emb) drawEmblem(L.emb, 0, 18.5, suit===0 ? '#ffffff' : c2);
    if (p.team){ ctx.fillStyle = p.team==='A' ? '#7cd23a' : '#ff9a3a'; ctx.fillRect(-6.5,10,13,2); }
  }
  // braço de trás (atrás do tronco não aparece; só o da frente segura a arma)
  // pescoço + cabeça cilíndrica com pino
  ctx.save(); ctx.translate(0,9); ctx.scale(1.4,1.4); ctx.translate(0,-9); // cabeçudo
  ctx.fillStyle=shade(skin,-.15); ctx.fillRect(-3,8,6,2.5);
  const hx = 0, hy = -3;
  plastic(-6.5,hy,13,11.5,skin,3);
  ctx.fillStyle=shade(skin,-.2); ctx.beginPath(); ctx.ellipse(0,hy+11.2,6.5,1.2,0,0,Math.PI); ctx.fill();
  plastic(-3.2,hy-2.6,6.4,3,skin,1);
  // rosto pintado (olha para o lado da mira)
  const fx = face*1.6;
  if (L.head===4){ ctx.fillStyle = suit===2 ? '#1b1b21' : c1; ctx.beginPath(); ctx.roundRect(-6.8,hy-.5,13.6,12,3); ctx.fill();
    ctx.fillStyle=skin; ctx.beginPath(); ctx.roundRect(-4.5+fx,hy+2.8,9,3.6,1.5); ctx.fill(); }
  if (L.head===3){ ctx.fillStyle=c2; ctx.beginPath(); ctx.roundRect(-6.6,hy+2.2,13.2,4.4,2); ctx.fill(); }
  const eyeY = hy+4.6;
  const RE = p.react || null, rk = RE ? RE.k : 0;
  const sm = (a,b,x) => { const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
  const oe = RE && RE.kind==='oculos' ? RE.e : -1;               // segundos desde que o mouse entrou
  // mão vai aos óculos (0–.35s), levanta (.35–.6), olha (.6–1.15), devolve (1.15–1.4), mão desce (1.4–1.7)
  const gOff = oe<0 ? 0 : sm(.35,.6,oe)*5.5*(1-sm(1.15,1.4,oe));
  const armUp = oe<0 ? 0 : sm(0,.35,oe)*(1-sm(1.4,1.7,oe));
  p._gOff = gOff; p._armUp = armUp; p._eyeY = eyeY; p._fx = fx;
  const wink = RE && RE.kind!=='oculos' && rk>.25 && rk<.75;    // piscadinha
  if (gOff>2.5 && !(L.head===3||L.head===4)){ ctx.fillStyle='#1a1410';
    ctx.beginPath(); ctx.ellipse(-2.4+fx,eyeY,1.1,1.4,0,0,6.28); ctx.ellipse(2.4+fx,eyeY,1.1,1.4,0,0,6.28); ctx.fill();
    ctx.fillStyle='#fff'; ctx.fillRect(-2.2+fx,eyeY-.9,.6,.6); ctx.fillRect(2.6+fx,eyeY-.9,.6,.6); }
  if (L.eyes===0 || L.head===3 || L.head===4){ ctx.fillStyle = L.head===3 ? '#fff' : '#1a1410';
    ctx.beginPath(); ctx.ellipse(-2.4+fx,eyeY,1, L.head===3?.9:1.25,0,0,6.28); if (!wink) ctx.ellipse(2.4+fx,eyeY,1,L.head===3?.9:1.25,0,0,6.28); ctx.fill();
    if (wink){ ctx.strokeStyle=ctx.fillStyle; ctx.lineWidth=.8; ctx.beginPath(); ctx.arc(2.4+fx,eyeY-.3,1.2,.2,Math.PI-.2); ctx.stroke(); } }
  if (L.eyes===1 && L.head!==3 && L.head!==4 && gOff<=0){ ctx.save(); ctx.fillStyle='#1a1c1e'; ctx.fillRect(-5+fx,eyeY-1.6,10,3.2); ctx.fillStyle='rgba(140,200,230,.85)'; ctx.fillRect(-4+fx,eyeY-.9,3.2,1.6); ctx.fillRect(.8+fx,eyeY-.9,3.2,1.6); ctx.restore(); }
  if (L.eyes===2 && L.head!==3 && L.head!==4 && gOff<=0){ ctx.save(); ctx.fillStyle='#0d0d0f'; ctx.beginPath(); ctx.roundRect(-4.8+fx,eyeY-1.5,4.2,3,1.2); ctx.roundRect(.6+fx,eyeY-1.5,4.2,3,1.2); ctx.fill(); ctx.fillRect(-1+fx,eyeY-1,2,.8); ctx.restore(); }
  if (L.eyes===3 && L.head!==4){ ctx.fillStyle='rgba(255,60,60,.92)'; ctx.fillRect(-6.4,eyeY-1.4,12.8,2.8); ctx.fillStyle='#fff9'; ctx.fillRect(-2+fx,eyeY-.8,4,.8); }
  if (L.head!==4){ ctx.strokeStyle='#1a1410'; ctx.lineWidth=.8; ctx.beginPath(); ctx.arc(fx,hy+6.6,2.2+rk*.8,.25,Math.PI-.25); ctx.stroke(); if (rk>.2){ ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(fx,hy+6.9,1.9*rk,.3,Math.PI-.3); ctx.fill(); } }
  // cabelo de plástico
  if ((L.head===0 || L.head===3) && L.hair) drawHair(L.hair, L.hairC, face);
  // capacete / boné
  if (L.head===1){ const hc = suit===0 ? '#66734a' : c1; plastic(-8,hy-4,16,7,hc,5); ctx.fillStyle=shade(hc,-.35); ctx.fillRect(-8.5,hy+2,17,2.2);
    ctx.fillStyle='rgba(255,255,255,.25)'; ctx.fillRect(-4,hy-3,3,1.5); }
  if (L.head===2){ plastic(-7,hy-3.5,14,5,c2,3); ctx.fillStyle=shade(c2,-.2); ctx.beginPath(); ctx.roundRect(face>0?1:-12,hy,11,2.4,1); ctx.fill(); }
  if (gOff>0 && (L.eyes===1||L.eyes===2) && L.head!==3 && L.head!==4){ const gy=eyeY-gOff;
    if (L.eyes===1){ ctx.fillStyle='#1a1c1e'; ctx.fillRect(-5+fx,gy-1.6,10,3.2); ctx.fillStyle='rgba(140,200,230,.85)'; ctx.fillRect(-4+fx,gy-.9,3.2,1.6); ctx.fillRect(.8+fx,gy-.9,3.2,1.6); }
    else { ctx.fillStyle='#0d0d0f'; ctx.beginPath(); ctx.roundRect(-4.8+fx,gy-1.5,4.2,3,1.2); ctx.roundRect(.6+fx,gy-1.5,4.2,3,1.2); ctx.fill(); ctx.fillRect(-1+fx,gy-1,2,.8); } }
  ctx.restore();
  if (p.portrait){ // pose de foto: braços junto ao corpo, mão acenando
    plastic(-13,12,4.5,11,armC,2);
    ctx.strokeStyle=handC; ctx.lineWidth=2.4; ctx.beginPath(); ctx.arc(-10.7,25,2.2,0,Math.PI); ctx.stroke();
    if (p._armUp > 0){
      const gy = 9 + (p._eyeY - p._gOff - 9)*1.4, gx = (p._fx + 3.5)*1.4;        // posição dos óculos (cabeça ampliada)
      const tx = 10.7 + (gx - 10.7)*p._armUp, ty = 25 + (gy + 1.5 - 25)*p._armUp; // mão: do lado do corpo até os óculos
      const ang = Math.atan2(ty-13, tx-10.7) - Math.PI/2, len = Math.max(8, Math.hypot(tx-10.7, ty-13) - 1);
      ctx.save(); ctx.translate(10.7,13); ctx.rotate(ang); plastic(-2.25,-1,4.5,len,armC,2);
      ctx.strokeStyle=handC; ctx.lineWidth=2.4; ctx.beginPath(); ctx.arc(0,len+1,2.2,0,Math.PI); ctx.stroke(); ctx.restore();
    } else {
    const up = RE && RE.kind==='tchau' ? Math.min(1,rk*2.2) : 0, wv = up>.9 ? Math.sin(performance.now()/90)*.35 : 0;
    ctx.save(); ctx.translate(10.7,13); ctx.rotate(-up*2.6+wv); plastic(-2.25,-1,4.5,11,armC,2);
    ctx.strokeStyle=handC; ctx.beginPath(); ctx.arc(0,12,2.2,0,Math.PI); ctx.stroke(); ctx.restore();
    }
  } else {
  // braço + mão em garra + arma
  ctx.save(); ctx.translate(face*2,13); ctx.rotate(p.ang); if (face<0) ctx.scale(1,-1);
  plastic(-2.5,-2.6,9,5.2, hit ? '#fff' : armC, 2.4);
  ctx.strokeStyle=handC; ctx.lineWidth=2.4; ctx.beginPath(); ctx.arc(8.4,0,2.2,-Math.PI*.8,Math.PI*.8); ctx.stroke();
  if (p.gunScale){ ctx.translate(7,0); ctx.scale(p.gunScale,p.gunScale); ctx.translate(-7,0); }
  drawGun(p.w);
  if (p.dual && p.w==='pistol'){ ctx.translate(-5,4); ctx.globalAlpha*=.9; drawGun('pistol'); }   // duas pistolas
  ctx.restore();
  }
  ctx.restore();
  if (p.preview) return;
  // nome e vida
  ctx.font='bold 12px system-ui'; ctx.textAlign='center';
  ctx.fillStyle='rgba(0,0,0,.6)'; ctx.fillText(p.name, cx+1, p.y-21);
  ctx.fillStyle= isMe ? '#e9f59a' : p.team==='A' ? '#9fe05a' : p.team==='B' ? '#ffb26b' : '#fff'; ctx.fillText(p.name, cx, p.y-22);
  ctx.fillStyle='#0009'; ctx.fillRect(cx-18,p.y-18,36,5);
  ctx.fillStyle= p.hp>50?'#7ccf4a':p.hp>25?'#e5b53a':'#e0452f'; ctx.fillRect(cx-18,p.y-18,36*p.hp/100,5);
}

// ---------- foto de perfil (pose de frente, fundo bonito) ----------
function drawPortrait(c2d, L, size, react){
  const tmp = {react,id:'retrato', x:-13, y:0, ang:0, hp:100, w:'pistola', preview:true, portrait:true, team:'', look:L, jet:0};
  ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,size,size);
  const bg = ctx.createRadialGradient(size*.5,size*.35,size*.05,size*.5,size*.5,size*.75);
  bg.addColorStop(0, shade(L.c1,.55)); bg.addColorStop(.55, shade(L.c1,.1)); bg.addColorStop(1, shade(L.c1,-.45));
  ctx.fillStyle=bg; ctx.fillRect(0,0,size,size);
  // brilho de estúdio
  ctx.fillStyle='rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(size*.28,size*.22,size*.18,0,6.28); ctx.fill();
  const s = size/44;
  ctx.setTransform(s,0,0,s,size/2,size*.5-s*2);
  ANIM.delete('retrato'); drawSoldier(tmp,false);
  ctx.restore();
  c2d.clearRect(0,0,size,size); c2d.drawImage(cv,0,0,size,size,0,0,size,size);
}
