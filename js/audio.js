// Sonido sintetizado con Web Audio (no necesita archivos).
let ctx = null, maestro = null, ruido = null;
let chorro = null, ambiente = null;
export let volumen = 0.6;

function iniciar() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  maestro = ctx.createGain(); maestro.gain.value = volumen; maestro.connect(ctx.destination);
  const len = ctx.sampleRate * 2;
  ruido = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = ruido.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
}
export function despertar() { iniciar(); if (ctx.state === 'suspended') ctx.resume(); }
export function fijarVolumen(v) { volumen = v; if (maestro) maestro.gain.value = v; }

function env(nodo, t0, a, s, r, pico = 1) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(pico, t0 + a);
  g.gain.exponentialRampToValueAtTime(pico * 0.6, t0 + a + s);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + s + r);
  nodo.connect(g); return g;
}
function fuenteRuido() { const s = ctx.createBufferSource(); s.buffer = ruido; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.4; return s; }
function tono(tipo, f0, f1, dur, vol = 0.3, retraso = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + retraso;
  const o = ctx.createOscillator(); o.type = tipo;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(o, t, 0.005, dur * 0.3, dur * 0.7, vol).connect(maestro);
  o.start(t); o.stop(t + dur + 0.05);
}
function soplo(freq, q, dur, vol = 0.3, tipo = 'bandpass', retraso = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + retraso;
  const s = fuenteRuido(); const f = ctx.createBiquadFilter(); f.type = tipo; f.frequency.value = freq; f.Q.value = q;
  s.connect(f); env(f, t, 0.004, dur * 0.25, dur * 0.75, vol).connect(maestro);
  s.start(t); s.stop(t + dur + 0.05);
}

export const sfx = {
  disparo()   { soplo(2600, 1.2, 0.09, 0.22, 'highpass'); tono('sine', 900, 500, 0.06, 0.05); },
  rociador()  { soplo(1800, 0.8, 0.22, 0.4, 'bandpass'); soplo(600, 0.7, 0.18, 0.25, 'lowpass'); },
  lanzar()    { tono('triangle', 300, 520, 0.18, 0.12); },
  globo()     { soplo(900, 0.6, 0.35, 0.5, 'lowpass'); tono('sine', 220, 70, 0.3, 0.2); },
  chapoteo()  { soplo(1400, 1.5, 0.12, 0.15); },
  golpeo()    { tono('square', 180, 90, 0.07, 0.06); soplo(500, 2, 0.06, 0.1); },
  muerte()    { soplo(400, 1, 0.4, 0.25, 'lowpass'); tono('sawtooth', 260, 60, 0.35, 0.07); },
  danio()     { tono('sine', 140, 60, 0.25, 0.35); soplo(200, 1, 0.2, 0.2, 'lowpass'); },
  casa()      { tono('square', 880, 880, 0.08, 0.08); tono('square', 660, 660, 0.08, 0.08, 0.12); },
  recoger()   { [660, 880, 1320].forEach((f, i) => tono('sine', f, f, 0.08, 0.12, i * 0.05)); },
  comprar()   { [523, 659, 784, 1046].forEach((f, i) => tono('triangle', f, f, 0.1, 0.12, i * 0.06)); },
  error()     { tono('square', 200, 150, 0.15, 0.08); },
  construir() { soplo(300, 1, 0.2, 0.3, 'lowpass'); tono('square', 120, 100, 0.1, 0.1, 0.05); },
  rellenar()  { soplo(700, 2, 0.15, 0.08); },
  escupir()   { soplo(350, 3, 0.25, 0.25); tono('sine', 300, 120, 0.2, 0.1); },
  pisoton()   { tono('sine', 70, 30, 0.6, 0.6); soplo(150, 1, 0.5, 0.4, 'lowpass'); },
  rugido()    { tono('sawtooth', 90, 45, 1.4, 0.18); soplo(220, 1.5, 1.2, 0.25, 'lowpass'); },
  amanecer()  { [392, 494, 587, 784].forEach((f, i) => tono('sine', f, f, 0.7, 0.12, i * 0.18)); },
  noche()     { [220, 207, 174, 164].forEach((f, i) => tono('triangle', f, f * 0.98, 0.8, 0.13, i * 0.3)); },
  victoria()  { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tono('triangle', f, f, 0.3, 0.15, i * 0.15)); },
  derrota()   { [330, 294, 262, 196].forEach((f, i) => tono('sawtooth', f, f * 0.97, 0.5, 0.08, i * 0.3)); },
  puerta()    { tono('sine', 160, 90, 0.4, 0.2); soplo(500, 1, 0.3, 0.1); },
  pagina()    { soplo(3000, 0.5, 0.25, 0.08, 'highpass'); },
  tierra()    { soplo(120, 0.8, 0.5, 0.35, 'lowpass'); },
  holo()      { for (let i = 0; i < 8; i++) tono('square', 900 + Math.random() * 1400, 300, 0.06, 0.04, i * 0.07); soplo(3000, 4, 0.6, 0.06, 'bandpass'); },
  golpeMetal(){ tono('sine', 55, 30, 0.9, 0.7); soplo(400, 0.8, 0.6, 0.6, 'lowpass'); tono('square', 220, 90, 0.25, 0.12); soplo(2500, 2, 0.4, 0.15, 'bandpass', 0.05); },
  alarma()    { for (let i = 0; i < 4; i++) { tono('sawtooth', 620, 880, 0.25, 0.09, i * 0.3); } },
  vapor()     { soplo(5000, 0.5, 1.6, 0.18, 'highpass'); soplo(900, 0.6, 1.2, 0.1, 'bandpass', 0.2); },
  consola()   { tono('sine', 180, 520, 0.9, 0.1); [660, 990].forEach((f, i) => tono('sine', f, f, 0.12, 0.08, 0.9 + i * 0.1)); },
  mensaje()   { tono('sine', 1175, 1175, 0.07, 0.07); tono('sine', 1568, 1568, 0.1, 0.07, 0.1); },
  enviar()    { tono('sine', 900, 1400, 0.08, 0.05); },
  ring()      { tono('sine', 440, 440, 0.4, 0.1); tono('sine', 480, 480, 0.4, 0.1); tono('sine', 440, 440, 0.4, 0.1, 0.5); tono('sine', 480, 480, 0.4, 0.1, 0.5); },
  tecla()     { tono('square', 1400, 1400, 0.05, 0.05); },
  codigoBien(){ [880, 1175, 1568].forEach((f, i) => tono('sine', f, f, 0.12, 0.12, i * 0.08)); },
  persianas() { for (let i = 0; i < 10; i++) { soplo(260 + Math.random() * 80, 2, 0.18, 0.18, 'bandpass', i * 0.2); tono('square', 70, 60, 0.12, 0.05, i * 0.2); } },
  ascensor()  { tono('sawtooth', 55, 48, 5.0, 0.07); tono('sine', 110, 96, 5.0, 0.08); soplo(180, 0.6, 5.0, 0.12, 'lowpass'); },
  ding()      { tono('sine', 1318, 1318, 0.9, 0.18); tono('sine', 1046, 1046, 1.1, 0.14, 0.18); },
};

// chorro continuo de la manguera / diluvio
export function chorroActivo(on, fuerza = 1) {
  if (!ctx) return;
  if (on && !chorro) {
    const s = fuenteRuido(); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.value = 0.0001; s.connect(f); f.connect(g); g.connect(maestro); s.start();
    g.gain.exponentialRampToValueAtTime(0.25 * fuerza, ctx.currentTime + 0.08);
    chorro = { s, g };
  } else if (!on && chorro) {
    const c = chorro; chorro = null;
    c.g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
    c.s.stop(ctx.currentTime + 0.15);
  }
}

// ambiente: pajaros de dia, grillos de noche
export function ambienteDe(modo) {
  if (!ctx) return;
  if (ambiente) { clearInterval(ambiente.int); if (ambiente.s) ambiente.s.stop(); ambiente = null; }
  if (modo === 'noche') {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 55;
    const g = ctx.createGain(); g.gain.value = 0.035; o.connect(g); g.connect(maestro); o.start();
    const int = setInterval(() => { for (let i = 0; i < 3; i++) tono('sine', 4300 + Math.random() * 300, 4300, 0.04, 0.025, i * 0.07); }, 900);
    ambiente = { s: o, int };
  } else if (modo === 'dia') {
    const int = setInterval(() => {
      if (Math.random() < 0.6) { const f = 2200 + Math.random() * 1500; tono('sine', f, f * 1.3, 0.09, 0.04); tono('sine', f * 1.2, f, 0.09, 0.04, 0.12); }
    }, 1400);
    ambiente = { s: null, int };
  }
}
