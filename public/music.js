// Trilha do Esquadrão Jet — música eletrônica "robótica" composta em código (Web Audio), sem arquivo e sem custo.
// 124 BPM, Lá menor, Am – F – C – G. Partes: A (batida + baixo), B (+ arpejo robô), C (+ melodia), D (quebra) e volta.
const MUSIC = (() => {
  const BPM = 124, STEP = 60 / BPM / 4;            // 16 passos por compasso
  const BARS = 32, STEPS = BARS * 16;
  const N = n => 440 * Math.pow(2, (n - 69) / 12); // número MIDI → Hz
  // acordes (MIDI): Am, F, C, G
  const CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
  const ROOT = [45, 41, 36, 43];
  // melodia (passo → nota) para 4 compassos, repetida com variação
  const MEL = { 0: 76, 3: 74, 6: 72, 8: 74, 10: 76, 12: 79, 16: 77, 19: 76, 22: 74, 24: 72, 28: 74,
                32: 72, 35: 71, 38: 72, 40: 76, 44: 74, 48: 71, 51: 72, 54: 74, 56: 79, 60: 76 };

  let ac = null, out = null, noiseBuf = null, timer = null, next = 0, step = 0, on = true, tocando = false;
  const VOL = 0.16;

  function prep(ctx) {
    const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  // ---------- instrumentos ----------
  function kick(c, o, t) { const s = c.createOscillator(), g = c.createGain(); s.frequency.setValueAtTime(150, t); s.frequency.exponentialRampToValueAtTime(42, t + .12);
    g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); s.connect(g); g.connect(o); s.start(t); s.stop(t + .3); }
  function noiseHit(c, o, nb, t, dur, freq, gain, type = 'highpass') { const s = c.createBufferSource(); s.buffer = nb; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(o); s.start(t); s.stop(t + dur + .02); }
  function snare(c, o, nb, t) { noiseHit(c, o, nb, t, .18, 1800, .55, 'bandpass');
    const s = c.createOscillator(), g = c.createGain(); s.type = 'triangle'; s.frequency.setValueAtTime(240, t); s.frequency.exponentialRampToValueAtTime(140, t + .08);
    g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.001, t + .12); s.connect(g); g.connect(o); s.start(t); s.stop(t + .14); }
  function synth(c, o, t, freq, dur, { type = 'square', gain = .2, cut = 1800, res = 4, env = 2.2, glide, det = 0 } = {}) {
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = res; f.frequency.setValueAtTime(cut * env, t); f.frequency.exponentialRampToValueAtTime(cut, t + dur * .7);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .005); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    for (const d of det ? [-det, det] : [0]) { const s = c.createOscillator(); s.type = type; s.detune.value = d;
      s.frequency.setValueAtTime(glide || freq, t); if (glide) s.frequency.exponentialRampToValueAtTime(freq, t + .06); s.connect(f); s.start(t); s.stop(t + dur + .02); }
    f.connect(g); g.connect(o);
  }
  // voz de robô: serra passando por dois "formantes" que abrem e fecham
  function robo(c, o, t, freq, dur, gain) {
    const s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.value = freq;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5.5; lg.gain.value = 6; lfo.connect(lg); lg.connect(s.detune);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .03); g.gain.setValueAtTime(gain, t + dur * .75); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    for (const [a, b] of [[700, 1100], [1200, 2300]]) { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 9;
      f.frequency.setValueAtTime(a, t); f.frequency.linearRampToValueAtTime(b, t + dur * .5); f.frequency.linearRampToValueAtTime(a, t + dur); s.connect(f); f.connect(g); }
    g.connect(o); s.start(t); s.stop(t + dur + .05); lfo.start(t); lfo.stop(t + dur + .05);
  }

  // ---------- faixa "funk robô": funk de tamborzão em versão digital (130 BPM, Fá# menor) ----------
  const F = { bpm: 124, bars: 16 };
  const FR = [42, 42, 38, 40];                 // F#, F#, D, E (graves)
  const RIFF = [66, 0, 69, 0, 66, 64, 0, 61, 0, 64, 66, 0, 69, 71, 69, 0];   // gancho original do sintetizador
  function tom(c, o, t, f0, gain) { const s = c.createOscillator(), g = c.createGain(); s.type = 'sine'; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f0 * .55, t + .12);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + .16); s.connect(g); g.connect(o); s.start(t); s.stop(t + .18); }
  function sub808(c, o, t, f, dur) { const s = c.createOscillator(), g = c.createGain(), ws = c.createWaveShaper(), k = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const x = i / 128 - 1; k[i] = Math.tanh(x * 2.2); } ws.curve = k;
    s.type = 'sine'; s.frequency.setValueAtTime(f * 2.2, t); s.frequency.exponentialRampToValueAtTime(f, t + .05);
    g.gain.setValueAtTime(.55, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(ws); ws.connect(g); g.connect(o); s.start(t); s.stop(t + dur + .02); }
  function passoFunk(c, o, nb, i, t, ST) {
    const bar = Math.floor(i / 16), s = i % 16, ch = Math.floor(bar / 1) % 4, sec = Math.floor(bar / 4); // 4 partes de 4 compassos
    const f = FR[ch];
    // tamborzão: bumbo sincopado + palma + tambores
    if ([0, 3, 8, 11].includes(s) || (sec >= 2 && s === 14)) { kick(c, o, t); sub808(c, o, t, N(f - 12 + (s === 11 ? 3 : 0)), ST * (s === 0 || s === 8 ? 2.8 : 2.2)); }
    if (s === 4 || s === 12) { noiseHit(c, o, nb, t, .14, 1500, .5, 'bandpass'); noiseHit(c, o, nb, t + .012, .1, 2200, .3, 'bandpass'); }   // palma
    if ([2, 6, 7, 10, 14, 15].includes(s)) tom(c, o, t, s % 4 === 3 ? 420 : s === 6 || s === 14 ? 300 : 230, .32);   // tambores do tamborzão
    if (s % 2 === 1) noiseHit(c, o, nb, t, .03, 9000, .08);
    // voz de robô cortada (o "bum-tá" robótico) nas partes 2 e 4
    if ((sec === 1 || sec === 3) && (s === 6 || s === 14)) robo(c, o, t, N(f + 12), ST * 1.6, .07);
    // gancho do sintetizador digital nas partes 3 e 4
    if (sec >= 2) { const n = RIFF[s]; if (n) synth(c, o, t, N(n + (ch === 2 ? -4 : ch === 3 ? -2 : 0)), ST * 1.4, { type: 'square', gain: .085, cut: 2200, res: 5, env: 2, det: 7 }); }
    // acorde "metal" a cada compasso, na parte 2 em diante
    if (sec >= 1 && s === 0) for (const d of [0, 3, 7]) synth(c, o, t, N(f + 24 + d), ST * 3, { type: 'sawtooth', gain: .035, cut: 1600, res: 2, env: 2.5 });
    // virada robô no último compasso
    if (bar === F.bars - 1 && s >= 12) synth(c, o, t, N(78 + (s - 12) * 2), ST * .8, { type: 'square', gain: .06, cut: 3500, env: 1 });
  }

  // ---------- faixa "robo" (primeira composição) ----------
  function tocarPasso(c, o, nb, i, t) {
    const bar = Math.floor(i / 16), s = i % 16, ch = bar % 4, sec = Math.floor(bar / 8);   // 0 A · 1 B · 2 C · 3 D
    const quebra = sec === 3 && bar % 8 < 4;
    // bateria
    if (!quebra) {
      if (s % 4 === 0) kick(c, o, t);
      if (s === 4 || s === 12) snare(c, o, nb, t);
      if (s % 2 === 1 || sec >= 2) noiseHit(c, o, nb, t, s % 4 === 2 ? .09 : .04, 7500, s % 2 ? .14 : .07);
      if (bar % 8 === 7 && s >= 12) snare(c, o, nb, t);             // virada no fim de cada parte
    } else if (s === 0) kick(c, o, t);
    // baixo: oitavas em semicolcheia, com deslize
    const r = ROOT[ch];
    if (!(quebra && s % 4)) synth(c, o, t, N(r + (s % 2 ? 12 : 0)), STEP * .9, { type: 'sawtooth', gain: .22, cut: 380 + (sec === 2 ? 300 : 0), res: 7, env: 3, glide: s === 0 ? N(r - 12) : undefined });
    // arpejo robô (B, C, D)
    if (sec >= 1) { const nota = CH[ch][s % 3] + 12 * (s % 6 < 3 ? 1 : 2);
      synth(c, o, t, N(nota), STEP * .7, { type: 'square', gain: sec === 1 ? .07 : .06, cut: 1400 + Math.sin(i / 9) * 700, res: 6, env: 2.5 }); }
    // voz de robô nos acordes (C e D)
    if (sec >= 2 && s === 0) for (const n of CH[ch]) robo(c, o, t, N(n), STEP * 15, .035);
    // melodia (C)
    if (sec === 2 || (sec === 3 && !quebra)) { const m = MEL[(bar % 4) * 16 + s];
      if (m) synth(c, o, t, N(m + (sec === 3 ? 12 : 0)), STEP * 3.2, { type: 'sawtooth', gain: .1, cut: 2600, res: 3, env: 1.6, det: 9 }); }
    // pulso de efeito "bip-bop" a cada 2 compassos
    if (s === 14 && bar % 2 === 1 && sec !== 3) synth(c, o, t, N(88), STEP * .6, { type: 'square', gain: .05, cut: 4000, env: 1 });
  }

  // ---------- faixa "verão digital": funk-pop dançante e ensolarado (125 BPM, Lá maior, D–A–F#m–E) ----------
  const V = { bpm: 122, bars: 16 };
  const VC = [[62, 66, 69], [57, 61, 64], [54, 57, 61], [52, 56, 59]], VR = [38, 33, 42, 40];
  const GANCHO = [81, 0, 80, 81, 0, 76, 0, 73, 0, 76, 0, 78, 80, 0, 76, 0];   // melodia original, saltitante
  function pluck(c, o, t, f, dur, gain) {   // "marimba digital": seno + quadrada curtinha
    for (const [tp, g] of [['sine', gain], ['square', gain * .25]]) { const s = c.createOscillator(), e = c.createGain(); s.type = tp; s.frequency.value = f;
      e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(e); e.connect(o); s.start(t); s.stop(t + dur + .02); } }
  function passoVerao(c, o, nb, i, t, ST) {
    const bar = Math.floor(i / 16), s = i % 16, ch = bar % 4, sec = Math.floor(bar / 4);
    // batida: bumbo do funk-pop, palma no 2 e 4, chocalho em semicolcheia
    if ([0, 6, 8, 11].includes(s)) kick(c, o, t);
    if (s === 4 || s === 12) { noiseHit(c, o, nb, t, .13, 1400, .45, 'bandpass'); noiseHit(c, o, nb, t + .01, .09, 2400, .25, 'bandpass'); }
    noiseHit(c, o, nb, t, .035, 8000, s % 2 ? .09 : .045);
    if ([3, 7, 14].includes(s)) tom(c, o, t, 340, .18);
    // baixo saltando entre fundamental e quinta
    const r = VR[ch]; if ([0, 3, 6, 8, 11, 14].includes(s)) synth(c, o, t, N(r + ([3, 11].includes(s) ? 7 : 0)), ST * 1.8, { type: 'sawtooth', gain: .2, cut: 420, res: 6, env: 3 });
    // acordes em contratempo (house/pop), com voz de robô nas partes 2 e 4
    if (s % 4 === 2) for (const n of VC[ch]) synth(c, o, t, N(n), ST * 1.2, { type: 'sawtooth', gain: .03, cut: 1900, res: 2, env: 2 });
    if ((sec === 1 || sec === 3) && s === 0) robo(c, o, t, N(VC[ch][0] + 12), ST * 6, .05);
    // gancho de marimba digital nas partes 3 e 4; arpejo leve na 2
    if (sec >= 2) { const n = GANCHO[s]; if (n) pluck(c, o, t, N(n - (ch === 1 ? 5 : ch === 2 ? 3 : ch === 3 ? 4 : 0)), ST * 2.2, .11); }
    else if (sec === 1 && s % 2 === 0) pluck(c, o, t, N(VC[ch][(s / 2) % 3] + 12), ST * 1.5, .06);
    // subida "zuuum" no fim do loop, que desemboca no começo
    if (bar === V.bars - 1 && s === 8) { const z = c.createOscillator(), g = c.createGain(); z.type = 'sawtooth'; z.frequency.setValueAtTime(N(57), t); z.frequency.exponentialRampToValueAtTime(N(81), t + ST * 8);
      g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.04, t + ST * 7.5); g.gain.exponentialRampToValueAtTime(.001, t + ST * 8); z.connect(g); g.connect(o); z.start(t); z.stop(t + ST * 8 + .02); }
  }

  // ---------- faixa "phonk": cowbell digital, grave distorcido (130 BPM meio-tempo, Ré menor) ----------
  const P = { bpm: 124, bars: 16 }, PR = [38, 38, 34, 36];
  const COW = [74, 0, 74, 77, 0, 74, 0, 72, 74, 0, 70, 0, 72, 0, 69, 0];   // linha de cowbell original
  function cowbell(c, o, t, f, gain) { const g = c.createGain(), bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 1.5; bp.Q.value = 3;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + .22);
    for (const k of [1, 1.48]) { const s = c.createOscillator(); s.type = 'square'; s.frequency.value = f * k; s.connect(bp); s.start(t); s.stop(t + .24); } bp.connect(g); g.connect(o); }
  function passoPhonk(c, o, nb, i, t, ST) {
    const bar = Math.floor(i / 16), s = i % 16, ch = bar % 4, sec = Math.floor(bar / 4);
    if (s === 0 || s === 10 || (sec >= 1 && s === 7)) { kick(c, o, t); sub808(c, o, t, N(PR[ch] - 12), ST * 5); }
    if (s === 8) { snare(c, o, nb, t); noiseHit(c, o, nb, t, .25, 900, .25, 'lowpass'); }
    if (s % 2 === 0) noiseHit(c, o, nb, t, .03, 9500, .07);
    if (sec >= 1) { const n = COW[s]; if (n) cowbell(c, o, t, N(n - (ch === 2 ? 4 : ch === 3 ? 2 : 0)), .1); }
    if ((sec === 2 || sec === 3) && s === 0) robo(c, o, t, N(PR[ch] + 24), ST * 14, .045);
    if (sec === 3 && s === 12) synth(c, o, t, N(86), ST * 3, { type: 'square', gain: .04, cut: 3000, env: 1 });
  }

  // ---------- faixa "piseiro eletrônico": paredão digital, teclado de forró (150 BPM, Mi menor) ----------
  const Q = { bpm: 124, bars: 16 }, QC = [[64, 67, 71], [60, 64, 67], [62, 66, 69], [59, 62, 66]], QR = [40, 36, 38, 35];
  const TECLA = [76, 79, 81, 0, 79, 76, 74, 0, 76, 0, 79, 81, 83, 0, 81, 79];
  function passoPiseiro(c, o, nb, i, t, ST) {
    const bar = Math.floor(i / 16), s = i % 16, ch = bar % 4, sec = Math.floor(bar / 4);
    if (s % 4 === 0) kick(c, o, t);                                                   // bumbo no chão (marcação do piseiro)
    if (s % 4 === 2) noiseHit(c, o, nb, t, .1, 2500, .35, 'bandpass');                  // "tchá" no contratempo
    if (s % 2 === 1) noiseHit(c, o, nb, t, .025, 9000, .07);
    if (s % 2 === 0) synth(c, o, t, N(QR[ch] + (s % 4 === 2 ? 7 : 0)), ST * 1.6, { type: 'square', gain: s % 4 === 0 ? .16 : .1, cut: 500, res: 5, env: 2.5 });  // baixo bate-volta
    if (s % 4 === 2 && sec >= 1) for (const n of QC[ch]) pluck(c, o, t, N(n), ST * 1.4, .03);
    if (sec >= 2) { const n = TECLA[s]; if (n) synth(c, o, t, N(n - (ch === 1 ? 4 : ch === 3 ? 5 : ch === 2 ? 2 : 0)), ST * 1.6, { type: 'square', gain: .07, cut: 2400, res: 3, env: 1.5, det: 12 }); }
    if (sec === 1 && s === 8) robo(c, o, t, N(QC[ch][0] + 12), ST * 6, .045);
  }

  // ---------- faixa "eletrofunk": serra larga, batida reta e quebra robô (128 BPM, Sol menor) ----------
  const E = { bpm: 122, bars: 16 }, ER = [43, 39, 46, 41], EC = [[67, 70, 74], [63, 67, 70], [70, 74, 77], [65, 69, 72]];
  function passoEletro(c, o, nb, i, t, ST) {
    const bar = Math.floor(i / 16), s = i % 16, ch = bar % 4, sec = Math.floor(bar / 4);
    const quebra = sec === 2 && bar % 4 < 2;
    if (!quebra) { if (s % 4 === 0 || s === 10) kick(c, o, t); if (s === 4 || s === 12) snare(c, o, nb, t); }
    noiseHit(c, o, nb, t, s % 4 === 2 ? .08 : .03, 8000, s % 4 === 2 ? .12 : .05);
    if (!quebra && s % 2 === 0) synth(c, o, t, N(ER[ch]), ST * 1.5, { type: 'sawtooth', gain: .19, cut: 350 + (s % 8) * 40, res: 8, env: 3 });
    if (s === 0 && sec >= 1) for (const n of EC[ch]) synth(c, o, t, N(n), ST * (quebra ? 15 : 3), { type: 'sawtooth', gain: .04, cut: quebra ? 900 : 2200, res: 3, env: 2, det: 14 });
    if (sec === 3 && [0, 3, 6, 10, 12].includes(s)) synth(c, o, t, N(EC[ch][s % 3] + 12), ST * 1.2, { type: 'square', gain: .07, cut: 2800, env: 1.8 });
    if (quebra && s % 4 === 0) robo(c, o, t, N(EC[ch][(s / 4) % 3] + 12), ST * 3.5, .05);
  }

  // ---------- tocar ao vivo ----------
  const FAIXAS = {
    robo: { st: STEP, total: STEPS, tocar: (c, o, nb, i, t) => tocarPasso(c, o, nb, i, t) },
    funk: { st: 60 / F.bpm / 4, total: F.bars * 16, tocar: (c, o, nb, i, t) => passoFunk(c, o, nb, i, t, 60 / F.bpm / 4) },
    phonk: { st: 60 / P.bpm / 4, total: P.bars * 16, tocar: (c, o, nb, i, t) => passoPhonk(c, o, nb, i, t, 60 / P.bpm / 4) },
    piseiro: { st: 60 / Q.bpm / 4, total: Q.bars * 16, tocar: (c, o, nb, i, t) => passoPiseiro(c, o, nb, i, t, 60 / Q.bpm / 4) },
    eletro: { st: 60 / E.bpm / 4, total: E.bars * 16, tocar: (c, o, nb, i, t) => passoEletro(c, o, nb, i, t, 60 / E.bpm / 4) },
    verao: { st: 60 / V.bpm / 4, total: V.bars * 16, tocar: (c, o, nb, i, t) => passoVerao(c, o, nb, i, t, 60 / V.bpm / 4) },
  };
  let faixa = FAIXAS.funk;
  function agendar() {   // o passo só volta a zero no fim exato da faixa: o loop não tem emenda
    while (next < ac.currentTime + 0.15) { faixa.tocar(ac, out, noiseBuf, step, next); step = (step + 1) % faixa.total; next += faixa.st; }
  }
  function trocar(id) { if (!FAIXAS[id] || FAIXAS[id] === faixa) return; faixa = FAIXAS[id]; step = 0; }
  function start() {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); noiseBuf = prep(ac);
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
      out = ac.createGain(); out.gain.value = 0; out.connect(comp); comp.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume();
    if (tocando) return; tocando = true;
    next = ac.currentTime + .1; step = 0; timer = setInterval(agendar, 25);
    aplicar();
  }
  function stop() { tocando = false; clearInterval(timer); if (out) out.gain.setTargetAtTime(0, ac.currentTime, .2); }
  function aplicar() { if (out) out.gain.setTargetAtTime(on ? VOL : 0, ac.currentTime, .3); }
  function setOn(v) { on = v; aplicar(); }

  // ---------- gerar um trecho fora do ar (para ouvir/conferir) ----------
  async function renderizar(segundos = 40, taxa = 44100, id = 'funk') {
    const fx = FAIXAS[id];
    const c = new OfflineAudioContext(2, Math.ceil(segundos * taxa), taxa), nb = prep(c);
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
    const o = c.createGain(); o.gain.value = .35; const tr = c.createGain(); tr.gain.value = .7; o.connect(comp); comp.connect(tr); tr.connect(c.destination);
    for (let i = 0, t = 0; t < segundos; i++, t += fx.st) fx.tocar(c, o, nb, i % fx.total, t);
    return c.startRendering();
  }
  return { lista: ['funk', 'verao', 'phonk', 'piseiro', 'eletro'], start, stop, setOn, renderizar, trocar, duracao: id => FAIXAS[id].st * FAIXAS[id].total, get on() { return on; } };
})();
