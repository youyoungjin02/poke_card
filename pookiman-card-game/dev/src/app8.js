/* ===== 소리: 배경 음악과 효과음 (모두 Web Audio로 직접 합성한 이 앱만의 소리) ===== */
const SND = { ctx: null, master: null, bgm: null, sfx: null, noise: null, song: null, want: null, step: 0, next: 0, timer: null, last: {}, bgmOut: null };
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);
function sndVol() { const s = App.settings; return { bgm: s.bgmVol == null ? .45 : s.bgmVol, sfx: s.sfxVol == null ? .8 : s.sfxVol, mute: !!s.mute }; }
function sndApply() {
  if (!SND.ctx) return; const v = sndVol(), t = SND.ctx.currentTime;
  SND.master.gain.setTargetAtTime(v.mute ? 0 : 1, t, .03);
  SND.bgm.gain.setTargetAtTime(v.bgm * .7, t, .05); SND.sfx.gain.setTargetAtTime(v.sfx * .9, t, .03);
}
function sndInit() {
  if (SND.ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  const c = SND.ctx = new AC();
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.connect(c.destination);
  SND.master = c.createGain(); SND.master.connect(comp);
  SND.bgm = c.createGain(); SND.bgm.connect(SND.master);
  SND.sfx = c.createGain(); SND.sfx.connect(SND.master);
  const len = c.sampleRate; const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; SND.noise = buf;
  sndApply(); return true;
}
function sndUnlock() {
  if (!sndInit()) return;
  if (SND.ctx.state === 'suspended') SND.ctx.resume();
  if (SND.want && SND.song !== SND.want) bgmStart(SND.want);
}
addEventListener('pointerdown', sndUnlock, true); addEventListener('keydown', sndUnlock, true);
document.addEventListener('visibilitychange', () => { if (!SND.ctx) return; if (document.hidden) SND.ctx.suspend(); else SND.ctx.resume(); });

/* --- 악기 --- */
function tone(dest, f, t, dur, o = {}) {
  const c = SND.ctx, osc = c.createOscillator(), g = c.createGain();
  osc.type = o.type || 'square'; osc.frequency.setValueAtTime(f, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.glide || dur));
  if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib; lg.gain.value = f * (o.vd || .006); l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + .1); }
  if (o.det) osc.detune.value = o.det;
  const v = o.vol == null ? .2 : o.vol, a = o.a || .005, r = o.r == null ? .08 : o.r;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a);
  if (o.sus != null) g.gain.setTargetAtTime(v * o.sus, t + a, dur * .3);
  g.gain.setValueAtTime(o.sus != null ? v * o.sus : v, t + Math.max(a, dur - r)); g.gain.linearRampToValueAtTime(0, t + dur);
  let n = osc; if (o.lp || o.hp) { const fl = c.createBiquadFilter(); fl.type = o.lp ? 'lowpass' : 'highpass'; fl.frequency.value = o.lp || o.hp; fl.Q.value = o.q || .7; osc.connect(fl); n = fl; }
  n.connect(g); g.connect(dest); osc.start(t); osc.stop(t + dur + .05);
}
function noise(dest, t, dur, o = {}) {
  const c = SND.ctx, s = c.createBufferSource(), g = c.createGain(), fl = c.createBiquadFilter();
  s.buffer = SND.noise; s.loop = true; fl.type = o.type || 'bandpass'; fl.frequency.setValueAtTime(o.f || 2000, t); fl.Q.value = o.q || 1;
  if (o.to) fl.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  const v = o.vol == null ? .2 : o.vol; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .004)); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
const kick = (d, t, v = .5) => tone(d, 150, t, .16, { type: 'sine', to: 42, glide: .12, vol: v, r: .05 });
const snare = (d, t, v = .22) => { noise(d, t, .14, { f: 1800, q: .6, vol: v }); tone(d, 190, t, .08, { type: 'triangle', vol: v * .6 }); };
const hat = (d, t, v = .06) => noise(d, t, .04, { type: 'highpass', f: 7500, vol: v });

/* --- 배경 음악 (직접 작곡) --- */
// 한 마디 = 16칸(16분음표). 멜로디는 8분음표 8칸: 숫자=MIDI, '-'=이어짐, '.'=쉼
const SONGS = {
  title: { bpm: 126, chords: [[48, 64, 67, 72], [43, 62, 67, 71], [45, 64, 69, 72], [41, 65, 69, 72], [48, 64, 67, 72], [43, 62, 67, 71], [41, 65, 69, 72], [43, 62, 67, 71]],
    lead: ['76 76 79 - 84 - 83 81', '79 - - - 74 - 76 77', '76 - 72 - 81 - 79 76', '77 - - - 72 74 76 77', '79 - 84 - 83 - 81 79', '83 - 79 - 74 - 79 83', '84 - 81 - 77 - 81 84', '86 - 83 - 79 - . .'],
    drums: 'k.h.s.h.k.k.s.hh', lv: .9 },
  battle: { bpm: 112, chords: [[45, 60, 64, 69], [41, 60, 65, 69], [48, 64, 67, 72], [43, 62, 67, 71], [45, 60, 64, 69], [41, 60, 65, 69], [43, 62, 67, 71], [40, 59, 64, 68]],
    lead: ['69 - 72 - 76 - 74 72', '74 - - - 72 - 69 .', '. . . . . . . .', '. . . . 71 72 74 76', '81 - 79 - 76 - 74 76', '77 - 76 - 74 - 72 .', '74 - 76 - 77 - 79 -', '80 - 76 - 71 - 68 -'],
    drums: 'k.h.s.hkk.h.s.hh', lv: .75 },
  // 로비: 잔잔한 오르골 + 부드러운 건반 (F장조, 76bpm, 16마디)
  lobby: { bpm: 76, calm: true, lv: 1,
    chords: [[41, 57, 60, 64], [45, 60, 64, 67], [38, 57, 60, 64], [46, 57, 62, 65], [43, 58, 62, 65], [48, 58, 62, 67], [41, 57, 60, 64], [48, 57, 62, 65],
             [41, 57, 60, 64], [45, 60, 64, 67], [38, 57, 60, 65], [46, 57, 62, 65], [43, 58, 62, 65], [48, 58, 62, 67], [46, 57, 62, 65], [48, 58, 64, 67]],
    lead: ['81 - 79 - 77 . 76 77', '79 - - - 76 . . .', '77 - 76 - 74 . 72 74', '76 - - - . . . .', '74 - 77 - 81 - 79 77', '79 - - - 74 - 72 .', '72 - 76 - 77 - 81 -', '79 - - - . . . .',
           '84 - 81 - . 79 81 .', '79 - 76 - . . 72 .', '77 - - 76 74 - 72 -', '74 - 76 - 77 - . .', '79 - 77 - 74 - 77 79', '81 - - - 79 - 74 .', '77 - - - 76 - 72 -', '. . . . . . . .'] }
};
// 잔잔한 곡용 메아리 (오르골 소리에 공간감)
function bgmEcho(d) {
  if (d._echo) return d._echo;
  const c = SND.ctx, inp = c.createGain(), dl = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter(), wet = c.createGain();
  dl.delayTime.value = .395; fb.gain.value = .32; lp.type = 'lowpass'; lp.frequency.value = 2400; wet.gain.value = .32;
  inp.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(d);
  return (d._echo = inp);
}
function calmTick(S, d, t, st, sp) {
  const nb = S.chords.length, bar = Math.floor(st / 16) % nb, k = st % 16, ch = S.chords[bar], lv = S.lv, e = bgmEcho(d);
  // 패드: 마디 시작에 부드럽게 깔리는 화음
  if (k === 0) for (const n of ch.slice(1)) { tone(d, midiHz(n), t, sp * 16.5, { type: 'sine', vol: .035 * lv, a: .9, r: 1.2, det: (Math.random() - .5) * 8 }); tone(d, midiHz(n), t, sp * 16.5, { type: 'triangle', vol: .012 * lv, lp: 1100, a: 1.1, r: 1.2, det: 7 }); }
  // 베이스: 한 마디에 두 번, 둥글게
  if (k === 0 || k === 10) tone(d, midiHz(ch[0] + (k === 10 ? 7 : 0)), t, sp * (k === 0 ? 9 : 6), { type: 'sine', vol: .17 * lv, a: .02, sus: .55, r: .4 });
  // 건반: 화음을 천천히 펼쳐 침 (전기 피아노 느낌)
  const arp = [0, 3, 6, 10, 13];
  const ai = arp.indexOf(k);
  if (ai >= 0 && !(bar === nb - 1 && k > 6)) { const n = ch[1 + (ai % 3)] + (ai >= 3 ? 12 : 0); tone(d, midiHz(n), t, sp * 5, { type: 'sine', vol: .05 * lv, a: .006, sus: .25, r: .5 }); tone(d, midiHz(n) * 2, t, sp * 2, { type: 'sine', vol: .012 * lv, a: .004, sus: .1, r: .3 }); }
  // 오르골 멜로디
  if (k % 2 === 0) {
    const L = S.lead[bar].split(' '), i = k >> 1, n = L[i];
    if (n !== '-' && n !== '.') {
      let len = 1; while (L[i + len] === '-') len++;
      const f = midiHz(+n), dur = Math.max(.9, sp * 2 * len);
      for (const out of [d, e]) { tone(out, f, t, dur, { type: 'sine', vol: .075 * lv, a: .003, sus: .18, r: .5 }); tone(out, f * 3, t, .5, { type: 'sine', vol: .012 * lv, a: .002, sus: .05, r: .3 }); }
    }
  }
  // 마지막 마디: 오르골이 화음을 위로 쓸어 올림 (다음 바퀴로 넘어가는 신호)
  if (bar === nb - 1 && k >= 8 && k % 2 === 0) { const n = [72, 76, 79, 82][(k - 8) >> 1]; for (const out of [d, e]) tone(out, midiHz(n), t, 1, { type: 'sine', vol: .05 * lv, a: .003, sus: .15, r: .5 }); }
  // 아주 작은 셰이커
  if (k % 4 === 2) noise(d, t, .05, { type: 'highpass', f: 6500, vol: .012 * lv });
}
function bgmStart(name) {
  SND.want = name;
  if (!SND.ctx || SND.ctx.state !== 'running') return;
  if (SND.song === name && SND.timer) return;
  bgmStop(true);
  SND.song = name; SND.step = 0; SND.next = SND.ctx.currentTime + .08;
  SND.bgmOut = SND.ctx.createGain(); SND.bgmOut.gain.value = 0; SND.bgmOut.connect(SND.bgm);
  SND.bgmOut.gain.linearRampToValueAtTime(1, SND.ctx.currentTime + 1.2);
  SND.timer = setInterval(bgmTick, 25); bgmTick();
}
function bgmStop(fast) {
  if (SND.timer) clearInterval(SND.timer); SND.timer = null; SND.song = null;
  if (SND.bgmOut && SND.ctx) { const g = SND.bgmOut, t = SND.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + (fast ? .25 : .9)); setTimeout(() => g.disconnect(), 1200); }
  SND.bgmOut = null;
}
function bgmTick(until) {
  const S = SONGS[SND.song]; if (!S || !SND.ctx) return;
  const sp = 60 / S.bpm / 4, d = SND.bgmOut;
  while (SND.next < (until != null ? until : SND.ctx.currentTime + .15)) {
    if (S.calm) { calmTick(S, d, SND.next, SND.step % (S.chords.length * 16), sp); SND.next += sp; SND.step++; continue; }
    const t = SND.next, st = SND.step % 128, bar = Math.floor(st / 16), k = st % 16, ch = S.chords[bar];
    // 베이스 (8분음표 옥타브 왕복)
    if (k % 2 === 0) tone(d, midiHz(ch[0] + (k % 4 === 2 ? 12 : 0)), t, sp * 1.8, { type: 'triangle', vol: .22 * S.lv, r: .03 });
    // 아르페지오
    if (k % 2 === 1 || SND.song === 'title') tone(d, midiHz(ch[1 + (k >> 1) % 3] + 12), t, sp * .9, { type: 'square', vol: .028 * S.lv, lp: 2600, r: .04 });
    // 패드 (마디 시작)
    if (k === 0) for (const n of ch.slice(1)) tone(d, midiHz(n), t, sp * 15, { type: 'sawtooth', vol: .018 * S.lv, lp: 900, a: .3, r: .5, det: (Math.random() - .5) * 12 });
    // 멜로디
    if (k % 2 === 0) {
      const L = S.lead[bar].split(' '), i = k >> 1, n = L[i];
      if (n !== '-' && n !== '.') { let len = 1; while (L[i + len] === '-') len++; tone(d, midiHz(+n), t, sp * 2 * len * .95, { type: 'square', vol: .07 * S.lv, lp: 3200, a: .01, sus: .7, r: .06, vib: len > 1 ? 5.5 : 0 }); tone(d, midiHz(+n) * 1.004, t, sp * 2 * len * .95, { type: 'triangle', vol: .04 * S.lv, sus: .7 }); }
    }
    // 드럼
    const dr = S.drums[k]; if (dr === 'k') kick(d, t, .32 * S.lv); if (dr === 's') snare(d, t, .1 * S.lv); if (dr === 'h' || k % 2 === 1) hat(d, t, (dr === 'h' ? .05 : .025) * S.lv);
    SND.next += sp; SND.step++;
  }
}
async function bgmRender(song, secs, sfxList) {
  const keep = { ctx: SND.ctx, noise: SND.noise, out: SND.bgmOut, song: SND.song, step: SND.step, next: SND.next, sfx: SND.sfx, last: SND.last, timer: SND.timer };
  const sr = 44100, off = new OfflineAudioContext(1, Math.ceil(sr * secs), sr);
  SND.ctx = off; const buf = off.createBuffer(1, sr, sr), d = buf.getChannelData(0); for (let i = 0; i < sr; i++) d[i] = Math.random() * 2 - 1; SND.noise = buf;
  const g = off.createGain(); g.gain.value = .7 * .45; g.connect(off.destination); SND.bgmOut = g;
  if (song) { SND.song = song; SND.step = 0; SND.next = 0; bgmTick(secs - 1); }
  if (sfxList) { const sg = off.createGain(); sg.gain.value = .9 * .8; sg.connect(off.destination); SND.sfx = sg; SND.last = {}; Object.defineProperty(off, 'state', { get: () => 'running' }); for (const [n, at, o] of sfxList) sfx(n, Object.assign({ delay: at, gap: 0 }, o || {})); }
  const out = await off.startRendering();
  Object.assign(SND, { ctx: keep.ctx, noise: keep.noise, bgmOut: keep.out, song: keep.song, step: keep.step, next: keep.next, sfx: keep.sfx, last: keep.last });
  return out.getChannelData(0);
}
function sndScreen(name) { bgmStart(name === 'game' ? 'battle' : 'lobby'); }

/* --- 효과음 --- */
function sfx(name, o = {}) {
  if (!SND.ctx || SND.ctx.state !== 'running' || sndVol().mute) return;
  const now = SND.ctx.currentTime, gap = o.gap == null ? .03 : o.gap;
  if (SND.last[name] && now - SND.last[name] < gap) return; SND.last[name] = now;
  const d = SND.sfx, t = now + (o.delay || 0), v = o.vol == null ? 1 : o.vol, p = o.pitch || 1;
  switch (name) {
    case 'ui': tone(d, 1350, t, .035, { type: 'square', vol: .05 * v, lp: 4000 }); break;
    case 'pick': noise(d, t, .09, { f: 900, to: 2800, q: 1.2, vol: .22 * v }); tone(d, 520, t, .05, { type: 'sine', to: 780, vol: .08 * v }); break;
    case 'swish': noise(d, t, .13, { f: 3400 * p, to: 900 * p, q: 1.4, vol: .28 * v }); break;
    case 'draw': noise(d, t, .1, { f: 4200, to: 1500, q: 1.6, vol: .2 * v }); break;
    case 'place': noise(d, t, .07, { type: 'lowpass', f: 600, vol: .5 * v }); tone(d, 180, t, .06, { type: 'sine', to: 90, vol: .2 * v }); noise(d, t, .02, { f: 3500, q: 2, vol: .08 * v }); break;
    case 'shuffle': for (let i = 0; i < 11; i++) noise(d, t + i * .032 + Math.random() * .008, .03, { f: 2600 + Math.random() * 1500, q: 2, vol: .12 * v }); noise(d, t + .38, .09, { type: 'lowpass', f: 700, vol: .25 * v }); break;
    case 'coinUp': for (let i = 0; i < 9; i++) tone(d, 2300 + (i % 2) * 400, t + i * .06, .05, { type: 'sine', vol: .05 * v * (1 - i / 12) }); break;
    case 'coinH': tone(d, 2637, t, .5, { type: 'sine', vol: .12 * v, r: .4 }); tone(d, 3951, t, .35, { type: 'sine', vol: .06 * v, r: .3 }); tone(d, 1319, t + .06, .3, { type: 'triangle', vol: .07 * v }); tone(d, 1760, t + .14, .3, { type: 'triangle', vol: .07 * v }); break;
    case 'coinT': tone(d, 1900, t, .3, { type: 'sine', vol: .1 * v, r: .25 }); tone(d, 523, t + .05, .25, { type: 'triangle', vol: .06 * v, to: 392 }); break;
    case 'trainer': noise(d, t, .18, { f: 1200, to: 4200, q: 1, vol: .2 * v }); tone(d, 1319, t + .08, .18, { type: 'triangle', vol: .09 * v }); tone(d, 1976, t + .15, .28, { type: 'triangle', vol: .08 * v }); break;
    case 'supporter': noise(d, t, .2, { f: 900, to: 3800, q: .9, vol: .22 * v }); [784, 988, 1175, 1568].forEach((f, i) => tone(d, f, t + .07 + i * .045, .32, { type: 'triangle', vol: .07 * v })); break;
    case 'stadium': noise(d, t, .5, { type: 'lowpass', f: 300, to: 2500, vol: .25 * v }); [523, 659, 784, 1047].forEach(f => tone(d, f, t + .1, .9, { type: 'sawtooth', vol: .035 * v, lp: 1800, a: .05, r: .5 })); break;
    case 'ability': [1047, 1319, 1568, 2093, 2637].forEach((f, i) => tone(d, f * p, t + i * .04, .22, { type: 'sine', vol: .07 * v })); noise(d, t, .3, { type: 'highpass', f: 6000, vol: .05 * v }); break;
    case 'energy': [0, 4, 7, 12].forEach((s, i) => tone(d, 660 * p * Math.pow(2, s / 12), t + i * .035, .12, { type: 'square', vol: .05 * v, lp: 3500 })); noise(d, t + .05, .2, { type: 'highpass', f: 5000, vol: .07 * v }); break;
    case 'evolve': tone(d, 260, t, .55, { type: 'sine', to: 1300, glide: .5, vol: .14 * v }); noise(d, t, .55, { type: 'highpass', f: 4000, to: 9000, vol: .06 * v }); [1047, 1319, 1568].forEach(f => tone(d, f, t + .5, .55, { type: 'triangle', vol: .08 * v, r: .4 })); break;
    case 'charge': noise(d, t, .28, { f: 400, to: 2600, q: 1.5, vol: .25 * v }); tone(d, 110, t, .25, { type: 'sawtooth', to: 330, vol: .05 * v, lp: 900 }); break;
    case 'beam': tone(d, 1700 * p, t, .22, { type: 'sawtooth', to: 260, vol: .07 * v, lp: 5000 }); noise(d, t, .2, { f: 2500, to: 600, q: 2, vol: .12 * v }); break;
    case 'impact': { const s = Math.min(1.4, .6 + (o.dmg || 60) / 220); kick(d, t, .55 * v * s); noise(d, t, .35 * s, { type: 'lowpass', f: 1800, to: 200, vol: .45 * v * s }); noise(d, t, .12, { f: 3000, q: .8, vol: .18 * v }); if (s > 1.2) tone(d, 55, t, .5, { type: 'sine', vol: .3 * v }); break; }
    case 'counter': tone(d, (1250 + Math.random() * 300) * p, t, .07, { type: 'sine', vol: .07 * v }); tone(d, 2600, t, .03, { type: 'square', vol: .012 * v, lp: 5000 }); break;
    case 'dmgnum': tone(d, 330, t, .12, { type: 'square', to: 160, vol: .06 * v, lp: 1500 }); break;
    case 'heal': [784, 988, 1319].forEach((f, i) => tone(d, f, t + i * .07, .35, { type: 'sine', vol: .08 * v, r: .3 })); break;
    case 'status': tone(d, 440 * p, t, .4, { type: 'triangle', vib: 9, vd: .035, vol: .09 * v, to: 330 * p }); break;
    case 'ko': tone(d, 620, t, .55, { type: 'sawtooth', to: 70, glide: .5, vol: .09 * v, lp: 1600 }); kick(d, t + .45, .5 * v); noise(d, t + .45, .3, { type: 'lowpass', f: 900, vol: .3 * v }); break;
    case 'turnMe': [659, 880, 1319].forEach((f, i) => tone(d, f, t + i * .07, .3, { type: 'triangle', vol: .09 * v })); noise(d, t, .25, { f: 2000, to: 5000, vol: .07 * v }); break;
    case 'turnOp': [988, 784, 587].forEach((f, i) => tone(d, f, t + i * .07, .3, { type: 'triangle', vol: .08 * v })); noise(d, t, .25, { f: 4000, to: 1500, vol: .07 * v }); break;
    case 'prize': tone(d, 1568, t, .18, { type: 'square', vol: .05 * v, lp: 4000 }); tone(d, 2093, t + .08, .3, { type: 'square', vol: .05 * v, lp: 4000 }); tone(d, 3136, t + .08, .3, { type: 'sine', vol: .04 * v }); break;
    case 'vs': noise(d, t, .45, { type: 'lowpass', f: 200, to: 3000, vol: .3 * v }); kick(d, t + .3, .6 * v); noise(d, t + .3, .4, { type: 'lowpass', f: 2200, to: 300, vol: .35 * v }); [392, 523, 659, 784].forEach(f => tone(d, f, t + .32, .8, { type: 'sawtooth', vol: .04 * v, lp: 2200, r: .5 })); break;
    case 'win': [[523, 0], [659, .12], [784, .24], [1047, .36], [988, .6], [1047, .72]].forEach(([f, s], i) => tone(d, f, t + s, i === 5 ? 1.2 : .2, { type: 'square', vol: .08 * v, lp: 3500, vib: i === 5 ? 6 : 0 })); [262, 330, 392].forEach(f => tone(d, f, t + .72, 1.2, { type: 'sawtooth', vol: .04 * v, lp: 1500 })); kick(d, t + .72, .4 * v); break;
    case 'lose': [[659, 0], [622, .25], [587, .5], [554, .75]].forEach(([f, s], i) => tone(d, f, t + s, i === 3 ? 1.1 : .26, { type: 'triangle', vol: .1 * v, vib: i === 3 ? 5 : 0 })); tone(d, 139, t + .75, 1.2, { type: 'sawtooth', vol: .04 * v, lp: 600 }); break;
    case 'error': tone(d, 196, t, .09, { type: 'square', vol: .06 * v, lp: 1200 }); tone(d, 165, t + .1, .12, { type: 'square', vol: .06 * v, lp: 1200 }); break;
    case 'deny': tone(d, 300, t, .12, { type: 'triangle', to: 200, vol: .08 * v }); break;
  }
}
const TYPE_PITCH = { G: .9, R: 1.12, W: 1, L: 1.25, P: 1.06, F: .8, D: .75, M: 1.18, N: .95, C: 1, Y: 1.33, S: 1.1 };

/* 소리 설정 창 */
function soundSettings() {
  const s = App.settings, v = sndVol();
  modal({ title: '🔊 소리 설정', html: `<div class="sndset">
      <label>배경 음악 <input type="range" id="sv-b" min="0" max="1" step="0.05" value="${v.bgm}"><span id="sv-bv">${Math.round(v.bgm * 100)}</span></label>
      <label>효과음 <input type="range" id="sv-s" min="0" max="1" step="0.05" value="${v.sfx}"><span id="sv-sv">${Math.round(v.sfx * 100)}</span></label>
      <label class="chk"><input type="checkbox" id="sv-m" ${v.mute ? 'checked' : ''}> 모든 소리 끄기</label>
      <p class="mute" style="font-size:13px;margin:0">배경 음악과 효과음은 모두 이 앱에서 직접 만든 소리예요. 브라우저 정책상 화면을 한 번 누른 뒤부터 소리가 나요.</p></div>`,
    buttons: [{ label: '효과음 듣기', fn: () => { sndUnlock(); sfx('supporter'); setTimeout(() => sfx('impact', { dmg: 120 }), 350); return false; } }, { label: '닫기', cls: 'pri' }],
    onOpen: () => {
      const up = () => { s.bgmVol = +$('#sv-b').value; s.sfxVol = +$('#sv-s').value; s.mute = $('#sv-m').checked; $('#sv-bv').textContent = Math.round(s.bgmVol * 100); $('#sv-sv').textContent = Math.round(s.sfxVol * 100); saveSettings(); sndApply(); updSndBtn(); };
      $('#sv-b').oninput = up; $('#sv-s').oninput = up; $('#sv-m').onchange = up; $('#sv-s').onchange = () => sfx('energy');
    } });
}
function updSndBtn() { const g = $('#g-snd'); if (g) g.textContent = sndVol().mute ? '🔇' : '🔊'; const h = $('#h-snd'); if (h) h.textContent = sndVol().mute ? '🔇' : '🔊'; const b = $('#sndbtn'); if (b) { b.textContent = sndVol().mute ? '🔇' : '🔊'; b.setAttribute('aria-label', sndVol().mute ? '소리 꺼짐' : '소리 설정'); } }
(function () {
  const b = document.createElement('button'); b.id = 'sndbtn'; b.title = '소리 설정'; b.onclick = () => { sndUnlock(); soundSettings(); };
  document.body.appendChild(b); updSndBtn();
  // 모든 버튼 누름 소리
  document.addEventListener('click', e => { if (e.target.closest('button,.chip,[data-sw],[data-dk]')) sfx('ui'); }, true);
})();
