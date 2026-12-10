// Ilustrações da tela inicial: cartões dos campos e figuras dos modos de jogo.
// Tudo desenhado em código, sem imagens externas.
(function(){
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647);

  function sky(c, w, h, stops){ const g=c.createLinearGradient(0,0,0,h); stops.forEach(([o,col])=>g.addColorStop(o,col)); c.fillStyle=g; c.fillRect(0,0,w,h); }
  function rocks(c, x, y, w, h, base, R){
    c.fillStyle=base; c.beginPath(); c.moveTo(x,y+h); let px=x;
    while (px < x+w){ c.lineTo(px, y + R()*h*.35); px += 6 + R()*12; } c.lineTo(x+w,y+h); c.closePath(); c.fill();
    c.strokeStyle='rgba(0,0,0,.25)'; c.lineWidth=1;
    for (let i=0;i<w/14;i++){ const a=x+R()*w, b=y+h*.3+R()*h*.6; c.beginPath(); c.moveTo(a,b); c.lineTo(a+6-R()*12,b+6+R()*6); c.stroke(); }
  }
  function pine(c, x, y, s, col){ c.fillStyle=col; for (let i=0;i<3;i++){ c.beginPath(); c.moveTo(x, y-s*(1.1-i*.28)); c.lineTo(x-s*(.32+i*.1), y-s*(.45-i*.22)); c.lineTo(x+s*(.32+i*.1), y-s*(.45-i*.22)); c.fill(); } c.fillRect(x-1,y-s*.25,2,s*.25); }

  const THUMBS = {
    mata(c,w,h){ const R=rnd(7);
      sky(c,w,h,[[0,'#9cc3d6'],[.55,'#e9e2c4'],[1,'#c9d3a5']]);
      c.fillStyle='rgba(255,240,190,.7)'; c.beginPath(); c.arc(w*.78,h*.22,9,0,6.28); c.fill();
      for (let i=0;i<14;i++) pine(c, R()*w, h*.62, 22+R()*12, '#5d7a52');
      for (let i=0;i<12;i++) pine(c, R()*w, h*.78, 28+R()*14, '#2f4a2c');
      rocks(c, -4, h*.66, w*.62, h*.22, '#8b8f86', R); c.fillStyle='#5c8f2e'; c.fillRect(-4,h*.66,w*.6,3);
      rocks(c, w*.55, h*.74, w*.5, h*.3, '#7c8078', R); c.fillStyle='#5c8f2e'; c.fillRect(w*.55,h*.74,w*.5,3);
    },
    galpao(c,w,h){ const R=rnd(3);
      sky(c,w,h,[[0,'#2a2d31'],[1,'#3d4146']]);
      c.fillStyle='rgba(180,200,215,.18)'; for (let i=0;i<3;i++){ c.fillRect(10+i*48,10,34,26); }
      c.strokeStyle='#1b1d20'; c.lineWidth=2; for (let i=0;i<3;i++){ c.strokeRect(10+i*48,10,34,26); c.beginPath(); c.moveTo(27+i*48,10); c.lineTo(27+i*48,36); c.stroke(); }
      c.fillStyle='#4a4f55'; c.fillRect(0,h*.5,w*.7,5);
      for (let x=0;x<w*.7;x+=10){ c.fillStyle=(x/10)%2?'#e8b923':'#1b1b1b'; c.fillRect(x,h*.5+5,10,3); }
      c.strokeStyle='#6b7078'; c.lineWidth=1.2; for (let x=4;x<w*.7;x+=12){ c.beginPath(); c.moveTo(x,h*.5); c.lineTo(x,h*.5-8); c.stroke(); } c.beginPath(); c.moveTo(0,h*.5-8); c.lineTo(w*.7,h*.5-8); c.stroke();
      const crate=(x,y,s)=>{ c.fillStyle='#9a6b3a'; c.fillRect(x,y,s,s); c.strokeStyle='#5e3e1e'; c.lineWidth=2; c.strokeRect(x+1,y+1,s-2,s-2); c.beginPath(); c.moveTo(x,y); c.lineTo(x+s,y+s); c.stroke(); };
      crate(w*.62,h-34,26); crate(w*.62+26,h-34,26); crate(w*.62+13,h-60,26);
      c.fillStyle='#8f9499'; c.fillRect(w*.3,h*.55,12,h*.45); for (let y=h-12;y<h;y+=6){ c.fillStyle=((y/6)|0)%2?'#e8b923':'#1b1b1b'; c.fillRect(w*.3,y,12,6); }
      c.fillStyle='#202225'; c.fillRect(0,h-6,w,6);
    },
    porto(c,w,h){ const R=rnd(11);
      sky(c,w,h,[[0,'#3d3f6b'],[.5,'#e0875a'],[1,'#f2c27a']]);
      c.fillStyle='rgba(255,215,150,.9)'; c.beginPath(); c.arc(w*.25,h*.45,11,0,6.28); c.fill();
      c.strokeStyle='#2a2730'; c.lineWidth=3; c.beginPath(); c.moveTo(w*.82,h); c.lineTo(w*.82,h*.12); c.lineTo(w*.4,h*.12); c.stroke();
      c.lineWidth=1; c.beginPath(); c.moveTo(w*.55,h*.12); c.lineTo(w*.55,h*.35); c.stroke();
      const cols=['#b8322a','#1f5a8a','#2e7d4f','#d9822b','#6a3d8f'];
      const box=(x,y,bw,col)=>{ c.fillStyle=col; c.fillRect(x,y,bw,18); c.fillStyle='rgba(0,0,0,.22)'; for (let i=x+3;i<x+bw;i+=4) c.fillRect(i,y+2,1.5,14); c.strokeStyle='rgba(0,0,0,.45)'; c.strokeRect(x+.5,y+.5,bw-1,17); };
      let x=0; while (x<w){ const bw=34+R()*14; box(x,h-18,bw,cols[R()*5|0]); if (R()>.3) box(x+4,h-36,bw-6,cols[R()*5|0]); if (R()>.6) box(x+8,h-54,bw-12,cols[R()*5|0]); x+=bw+2; }
    },
    vila(c,w,h){ const R=rnd(5);
      sky(c,w,h,[[0,'#8e979c'],[1,'#c4c8c6']]);
      c.fillStyle='#6d7479'; for (let i=0;i<5;i++){ const bx=i*36+R()*10, bh=20+R()*26; c.fillRect(bx,h*.6-bh,26,bh); }
      const house=(x,y,bw,bh)=>{ c.fillStyle='#96483a'; c.fillRect(x,y,bw,bh);
        c.strokeStyle='rgba(60,25,18,.45)'; c.lineWidth=1; for (let yy=y+5;yy<y+bh;yy+=5){ c.beginPath(); c.moveTo(x,yy); c.lineTo(x+bw,yy); c.stroke(); }
        c.fillStyle='#2b2020'; c.fillRect(x+bw*.2,y+bh*.25,bw*.22,bh*.25); c.fillRect(x+bw*.6,y+bh*.5,bw*.2,bh*.5);
        c.fillStyle='#c4c8c6'; c.beginPath(); c.moveTo(x+bw*.55,y-1); c.lineTo(x+bw+1,y-1); c.lineTo(x+bw+1,y+bh*.35); c.lineTo(x+bw*.8,y+bh*.12); c.fill(); };
      house(8,h*.45,58,h*.55); house(w*.52,h*.38,64,h*.62);
      c.fillStyle='#5e5a52'; for (let i=0;i<10;i++){ c.beginPath(); c.arc(R()*w,h-2,3+R()*4,0,6.28); c.fill(); }
    },
    pedreira(c,w,h){ const R=rnd(9);
      sky(c,w,h,[[0,'#4f8fc4'],[.6,'#e8cfa0'],[1,'#e8cfa0']]);
      c.fillStyle='rgba(255,250,215,.95)'; c.beginPath(); c.arc(w*.8,h*.22,12,0,6.28); c.fill();
      c.fillStyle='rgba(255,240,190,.25)'; c.beginPath(); c.arc(w*.8,h*.22,22,0,6.28); c.fill();
      rocks(c, -4, h*.42, w*.55, h*.6, '#c39a68', R); rocks(c, w*.45, h*.55, w*.6, h*.5, '#a87b4d', R);
      c.strokeStyle='rgba(90,55,25,.35)'; c.lineWidth=1.5; for (let y=h*.55;y<h;y+=9){ c.beginPath(); c.moveTo(0,y); c.lineTo(w*.5,y-4); c.stroke(); }
      const tire=(x,y)=>{ c.fillStyle='#1d1d1d'; c.beginPath(); c.ellipse(x,y,9,5,0,0,6.28); c.fill(); c.fillStyle='#3a3a3a'; c.beginPath(); c.ellipse(x,y,4,2.2,0,0,6.28); c.fill(); };
      tire(w*.6,h-8); tire(w*.66,h-15); tire(w*.72,h-8);
    },
  };

  window.drawThumb = function(id, canvas){
    const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    (THUMBS[id] || THUMBS.mata)(c, w, h);
    const g = c.createLinearGradient(0,h*.45,0,h); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,.7)');
    c.fillStyle=g; c.fillRect(0,0,w,h);
  };

  // Bonequinhos dos modos de jogo (usa o desenho do jogo, em pose de foto)
  window.drawModeArt = function(mode, canvas){
    const c = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    const tmp = document.createElement('canvas'); tmp.width = tmp.height = 160; const tc = tmp.getContext('2d');
    const fig = (L, x, y, size, flip) => { drawPortraitBody(tc, L); c.save(); c.translate(x, y); if (flip) c.scale(-1,1); c.drawImage(tmp, -size/2, -size/2, size, size); c.restore(); };
    c.clearRect(0,0,w,h);
    const base = {suit:1,skin:'#d9a47a',hair:1,hairC:'#1b1410',head:0,eyes:0,cape:0,emb:0};
    if (mode === 'ffa'){
      const cores = ['#e23b3b','#2f7de1','#f2c12e','#9b4de0','#1fb5a4'];
      const pos = [[.2,.62,.62],[.8,.62,.62],[.35,.56,.72],[.65,.56,.72],[.5,.5,.82]];
      pos.forEach(([px,py,s],i) => fig({...base, c1:cores[i], c2:cores[(i+2)%5], hair:i%5, hairC:['#1b1410','#d8b262','#b5341f','#3b2a1e','#1b1410'][i], eyes:i===4?2:0, emb:i===4?2:0}, px*w, py*h, h*s, i%2===1));
    } else {
      fig({...base, c1:'#4f9a2a', c2:'#9fe05a', head:1, eyes:1}, w*.3, h*.55, h*.85, false);
      fig({...base, c1:'#d9772a', c2:'#ffb26b', head:2, hair:3, hairC:'#3b2a1e', eyes:2}, w*.7, h*.55, h*.85, true);
      c.font = `900 ${h*.28}px system-ui`; c.textAlign='center'; c.textBaseline='middle';
      c.fillStyle='rgba(0,0,0,.4)'; c.fillText('×', w/2+1, h*.5+2); c.fillStyle='#fff'; c.fillText('×', w/2, h*.5);
    }
  };

  // corpo inteiro de frente, fundo transparente
  function drawPortraitBody(c2d, L){
    const size = 160, tmpP = {id:'modo', x:-13, y:0, ang:0, hp:100, w:'pistola', preview:true, portrait:true, team:'', look:L, jet:0};
    ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,size,size);
    const s = size/52; ctx.setTransform(s,0,0,s,size/2,size*.5-s*6);
    ANIM.delete('modo'); drawSoldier(tmpP,false); ctx.restore();
    c2d.clearRect(0,0,size,size); c2d.drawImage(cv,0,0,size,size,0,0,size,size);
  }
})();
