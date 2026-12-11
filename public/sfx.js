// Sons do Esquadrão Jet — todos sintetizados na hora (Web Audio), sem arquivo e sem custo.
const SFX = (() => {
  let ac = null, master = null, noiseBuf = null, jet = null;
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
    master = ac.createGain(); master.gain.value = 0.55; master.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  // volume e pan pela distância até quem está jogando
  function place(vol, x, y) {
    const g = ac.createGain(), p = ac.createStereoPanner();
    let v = vol, pan = 0;
    if (x !== undefined && window.myPos) {
      const dx = x - myPos.x, dy = y - myPos.y, dist = Math.hypot(dx, dy);
      v *= Math.max(0, 1 - dist / 1600) ** 1.4; pan = Math.max(-1, Math.min(1, dx / 700));
    }
    g.gain.value = v; p.pan.value = pan; g.connect(p); p.connect(master); return { node: g, vol: v };
  }
  function noise(out, t, dur, { type = 'bandpass', freq = 1200, q = 0.8, sweepTo, attack = 0.002, gain = 1 } = {}) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function tone(out, t, dur, { type = 'sine', from = 200, to = 50, gain = 1 } = {}) {
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  // cada arma tem a sua "voz": estalo + corpo grave + cauda
  const GUN = {
    pistol:  o => { noise(o.node, o.t, .09, { freq: 2600, q: .7, gain: .9 }); tone(o.node, o.t, .08, { from: 260, to: 70, gain: .6 }); noise(o.node, o.t + .01, .18, { type: 'lowpass', freq: 900, sweepTo: 200, gain: .25 }); },
    smg:     o => { noise(o.node, o.t, .05, { freq: 3200, q: .9, gain: .7 }); tone(o.node, o.t, .05, { from: 300, to: 110, gain: .35 }); },
    rifle:   o => { noise(o.node, o.t, .07, { freq: 2200, q: .6, gain: .9 }); tone(o.node, o.t, .09, { from: 200, to: 55, gain: .7 }); noise(o.node, o.t + .015, .22, { type: 'lowpass', freq: 1100, sweepTo: 180, gain: .3 }); },
    shotgun: o => { noise(o.node, o.t, .2, { type: 'lowpass', freq: 3500, sweepTo: 300, gain: 1.1 }); tone(o.node, o.t, .18, { from: 140, to: 38, gain: 1 });
                    noise(o.node, o.t + .32, .05, { freq: 1800, q: 4, gain: .35 }); noise(o.node, o.t + .42, .06, { freq: 1200, q: 4, gain: .35 }); }, // tchac-tchac do pump
    laser:   o => { tone(o.node, o.t, .16, { type: 'sawtooth', from: 1800, to: 240, gain: .35 }); tone(o.node, o.t, .1, { type: 'sine', from: 3200, to: 900, gain: .25 }); },
    rojao:   o => { noise(o.node, o.t, .5, { type: 'lowpass', freq: 1800, sweepTo: 300, gain: 1 }); tone(o.node, o.t, .3, { from: 110, to: 40, gain: .9 }); noise(o.node, o.t + .05, .9, { freq: 900, q: .8, gain: .35 }); },
    chamas:  o => { noise(o.node, o.t, .28, { type: 'lowpass', freq: 1300, sweepTo: 500, gain: .55 }); noise(o.node, o.t, .2, { freq: 3000, q: .6, gain: .12 }); },
    sniper:  o => { noise(o.node, o.t, .05, { freq: 4500, q: .5, gain: 1.2 }); tone(o.node, o.t, .25, { from: 160, to: 32, gain: 1.1 });
                    noise(o.node, o.t + .02, .9, { type: 'lowpass', freq: 1400, sweepTo: 120, gain: .45 });                                       // eco longo
                    noise(o.node, o.t + .6, .05, { freq: 1500, q: 5, gain: .3 }); },                                                               // ferrolho
  };
  return {
    init,
    mute(m) { if (master) master.gain.value = m ? 0 : 0.55; },
    shot(w, x, y, mine) { if (!ac) return; const p = place(mine ? .8 : .7, x, y); if (p.vol < .01) return; (GUN[w] || GUN.pistol)({ node: p.node, t: ac.currentTime }); },
    boom(x, y) { if (!ac) return; const p = place(1.3, x, y); if (p.vol < .01) return; const t = ac.currentTime;
      noise(p.node, t, 1.4, { type: 'lowpass', freq: 2500, sweepTo: 80, attack: .004, gain: 1.2 }); tone(p.node, t, .7, { from: 90, to: 25, gain: 1.3 });
      for (let i = 0; i < 6; i++) noise(p.node, t + .15 + Math.random() * .6, .08, { freq: 2000 + Math.random() * 2000, q: 3, gain: .15 }); }, // pedrinhas caindo
    overheat() { if (!ac) return; const p = place(.5); tone(p.node, ac.currentTime, .35, { type: 'square', from: 900, to: 180, gain: .25 }); },
    throwG() { if (!ac) return; const p = place(.5); noise(p.node, ac.currentTime, .25, { freq: 600, sweepTo: 2400, q: 1.5, gain: .5 }); },
    ric(x, y) { if (!ac) return; const p = place(.25, x, y); if (p.vol < .01) return; tone(p.node, ac.currentTime, .12, { type: 'triangle', from: 2400 + Math.random() * 1500, to: 900, gain: .4 }); },
    hit(x, y, onMe) { if (!ac) return; const p = place(onMe ? .9 : .45, x, y); const t = ac.currentTime;
      noise(p.node, t, .07, { type: 'lowpass', freq: 700, gain: .9 }); if (onMe) tone(p.node, t, .12, { type: 'square', from: 180, to: 90, gain: .25 }); },
    hitMarker() { if (!ac) return; const p = place(.35); tone(p.node, ac.currentTime, .05, { type: 'square', from: 1800, to: 1700, gain: .3 }); },
    pick() { if (!ac) return; const p = place(.5); const t = ac.currentTime;
      noise(p.node, t, .04, { freq: 2500, q: 6, gain: .6 }); noise(p.node, t + .09, .05, { freq: 1700, q: 6, gain: .6 }); }, // clique-clac de engatar
    kill() { if (!ac) return; const p = place(.5); const t = ac.currentTime; tone(p.node, t, .12, { type: 'triangle', from: 660, to: 660, gain: .4 }); tone(p.node, t + .1, .2, { type: 'triangle', from: 990, to: 990, gain: .4 }); },
    // eliminação: "pop" de bolha + apito de desenho caindo + boing
    pop(x, y) { if (!ac) return; const p = place(.9, x, y); if (p.vol < .01) return; const t = ac.currentTime;
      tone(p.node, t, .09, { type: 'sine', from: 380, to: 1500, gain: .8 });                       // pop!
      noise(p.node, t, .04, { freq: 3000, q: 2, gain: .4 });
      const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(1300, t + .08); o.frequency.exponentialRampToValueAtTime(260, t + .62); // fiuuu caindo
      lfo.frequency.value = 9; lg.gain.value = 22; lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0, t + .08); g.gain.linearRampToValueAtTime(.32, t + .12); g.gain.exponentialRampToValueAtTime(.001, t + .66);
      o.connect(g); g.connect(p.node); o.start(t + .08); o.stop(t + .7); lfo.start(t + .08); lfo.stop(t + .7);
      tone(p.node, t + .66, .22, { type: 'sine', from: 160, to: 90, gain: .55 });                  // boing no fim
    },
    die() { if (!ac) return; const p = place(.6); tone(p.node, ac.currentTime, .6, { type: 'sawtooth', from: 220, to: 60, gain: .25 }); },
    round() { if (!ac) return; const p = place(.6); const t = ac.currentTime; [523, 659, 784].forEach((f, i) => tone(p.node, t + i * .14, .35, { type: 'triangle', from: f, to: f, gain: .35 })); },
    // jetpack contínuo: chiado que sobe e desce com o uso
    jetpack(on) {
      if (!ac) return;
      if (!jet) {
        const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = .6;
        const g = ac.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(master); s.start();
        jet = { g, f };
      }
      const t = ac.currentTime;
      jet.g.gain.setTargetAtTime(on ? .32 : 0, t, on ? .04 : .08);
      jet.f.frequency.setTargetAtTime(on ? 900 + Math.random() * 300 : 500, t, .05);
    },
  };
})();
