/* ============================================================================
   BOF AUDIO ENGINE (Pure Web Audio API — No External Files Required!)
   - เสียงเอฟเฟกต์ TCG แบบมีเลเยอร์ + ฟิลเตอร์ + คอมเพรสเซอร์ (กันเสียงแตก)
   - เพลงพื้นหลัง Duel BGM จังหวะตื่นเต้น 132 BPM (กลอง + เบสอ็อกเทฟ + อาร์เปจจิโอ + เมโลดี้ 2 ท่อน A/B)
   - แยกสวิตช์และระดับเสียง SFX กับ BGM อิสระในหน้าตั้งค่า (พักอัตโนมัติเมื่อซ่อนแท็บ)
   ============================================================================ */
(function () {
  let ctx = null;
  let masterGain = null;
  let sfxGain = null;
  let bgmGain = null;
  let noiseShort = null;

  let isSoundEnabled = true;
  let isBgmEnabled = true;
  let currentVolume = 0.7;
  let bgmVolume = 0.45;
  let lastHoverAt = 0;

  // BGM Lookahead Scheduler (จังหวะแม่นยำไม่สะดุดตามเฟรม)
  const BPM = 132;
  const STEP_SEC = 60 / BPM / 4; // 16th note ≈ 0.1136s
  let bgmTimer = null;
  let bgmNextTime = 0;
  let bgmStep = 0;

  try {
    isSoundEnabled = localStorage.getItem('bof_sound_enabled') !== 'false';
    isBgmEnabled = localStorage.getItem('bof_bgm_enabled') !== 'false';
    currentVolume = parseFloat(localStorage.getItem('bof_sound_volume') || '0.7');
    bgmVolume = parseFloat(localStorage.getItem('bof_bgm_volume') || '0.45');
    if (Number.isNaN(currentVolume)) currentVolume = 0.7;
    if (Number.isNaN(bgmVolume)) bgmVolume = 0.45;
  } catch (e) {}

  function initAudioContext() {
    try {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          ctx = new AudioCtx();
          const comp = ctx.createDynamicsCompressor();
          comp.threshold.setValueAtTime(-14, ctx.currentTime);
          comp.knee.setValueAtTime(18, ctx.currentTime);
          comp.ratio.setValueAtTime(6, ctx.currentTime);
          comp.attack.setValueAtTime(0.004, ctx.currentTime);
          comp.release.setValueAtTime(0.14, ctx.currentTime);

          masterGain = ctx.createGain();
          masterGain.gain.setValueAtTime(1.0, ctx.currentTime);

          sfxGain = ctx.createGain();
          sfxGain.gain.setValueAtTime(isSoundEnabled ? currentVolume : 0, ctx.currentTime);

          bgmGain = ctx.createGain();
          bgmGain.gain.setValueAtTime((isBgmEnabled && !document.hidden) ? bgmVolume * 0.46 : 0, ctx.currentTime);

          sfxGain.connect(masterGain);
          bgmGain.connect(masterGain);
          masterGain.connect(comp);
          comp.connect(ctx.destination);
        }
      }
      if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
      if (ctx && isBgmEnabled && !document.hidden) {
        startBgmLoop();
      }
    } catch (e) {}
  }

  function ready() {
    if (!isSoundEnabled) return false;
    initAudioContext();
    return !!(ctx && sfxGain);
  }

  function makeNoiseBuffer(durationSec, decayFactor) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * decayFactor));
    }
    return buf;
  }

  function getHatNoise() {
    if (!noiseShort && ctx) noiseShort = makeNoiseBuffer(0.08, 0.35);
    return noiseShort;
  }

  // ปลดล็อก AudioContext เมื่อผู้ใช้แตะหรือคลิกหน้าจอครั้งแรก
  ['pointerdown', 'touchstart', 'touchend', 'keydown', 'click'].forEach(evt => {
    window.addEventListener(evt, initAudioContext, { once: true, passive: true });
  });

  /* ============================================================================
     ENERGETIC DUEL BGM (132 BPM · 8-Bar A/B Heroic Battle Loop)
     ============================================================================ */
  // คอร์ด 8 ห้อง: [เบสรูท Hz, โน้ตอาร์เปจจิโอ 4 ตัว Hz]
  const BARS = [
    // Section A (ขับเคลื่อนเร้าใจ): Dm -> Bb -> C -> A7
    { bass: 73.42,  arp: [293.66, 349.23, 440.00, 587.33] },
    { bass: 58.27,  arp: [233.08, 293.66, 349.23, 466.16] },
    { bass: 65.41,  arp: [261.63, 329.63, 392.00, 523.25] },
    { bass: 55.00,  arp: [220.00, 277.18, 329.63, 440.00] },
    // Section B (ไคลแมกซ์ดวลเดือด): Bb -> C -> Dm -> A7 (บิลด์กลับ)
    { bass: 58.27,  arp: [293.66, 349.23, 466.16, 587.33] },
    { bass: 65.41,  arp: [329.63, 392.00, 523.25, 659.25] },
    { bass: 73.42,  arp: [349.23, 440.00, 587.33, 698.46] },
    { bass: 55.00,  arp: [277.18, 329.63, 440.00, 554.37] }
  ];

  // เมโลดี้หลัก 8 ห้อง × 16 สเต็ป (0 = พัก, ตัวเลข = ความถี่ Hz)
  const LEAD = [
    // Bar 0 (Dm)
    [587.33,0, 0,659.25, 698.46,0, 587.33,0, 880.00,0, 783.99,0, 698.46,0, 659.25,0],
    // Bar 1 (Bb)
    [587.33,0, 0,466.16, 587.33,0, 698.46,0, 659.25,0, 587.33,0, 523.25,0, 0,0],
    // Bar 2 (C)
    [523.25,0, 0,587.33, 659.25,0, 523.25,0, 783.99,0, 698.46,0, 659.25,0, 587.33,0],
    // Bar 3 (A7 - ตึงเครียดส่งเข้าฮุก)
    [659.25,0, 554.37,0, 440.00,0, 554.37,0, 659.25,0, 783.99,0, 880.00,0, 0,0],
    // Bar 4 (Bb - ไคลแมกซ์)
    [932.33,0, 0,880.00, 932.33,0, 1046.50,0, 880.00,0, 698.46,0, 587.33,0, 698.46,0],
    // Bar 5 (C)
    [783.99,0, 0,659.25, 783.99,0, 1046.50,0, 987.77,0, 880.00,0, 783.99,0, 0,0],
    // Bar 6 (Dm - พีคสุด)
    [1174.66,0, 0,1046.50, 880.00,0, 698.46,0, 880.00,0, 1046.50,0, 880.00,0, 783.99,0],
    // Bar 7 (A7 - รัวส่งวนลูป)
    [880.00,0, 783.99,0, 659.25,0, 554.37,0, 659.25,0, 783.99,880.00, 1046.50,0, 1108.73,0]
  ];

  // แพตเทิร์นเบสอ็อกเทฟ (0=พัก, 1=รูท, 2=อ็อกเทฟบน)
  const BASS_PAT = [1,0, 2,1, 2,0, 1,0, 1,0, 2,1, 2,0, 2,0];

  function bgmKick(t, accent) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 148 : 132, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.095);
    g.gain.setValueAtTime(accent ? 0.52 : 0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g);
    g.connect(bgmGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  function bgmSnare(t, soft) {
    const src = ctx.createBufferSource();
    src.buffer = getHatNoise();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1900, t);
    bp.Q.setValueAtTime(1.1, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(soft ? 0.15 : 0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    src.connect(bp);
    bp.connect(g);
    g.connect(bgmGain);
    src.start(t);

    const body = ctx.createOscillator();
    const bg = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(210, t);
    body.frequency.exponentialRampToValueAtTime(115, t + 0.045);
    bg.gain.setValueAtTime(soft ? 0.08 : 0.16, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    body.connect(bg);
    bg.connect(bgmGain);
    body.start(t);
    body.stop(t + 0.06);
  }

  function bgmHat(t, open) {
    const src = ctx.createBufferSource();
    src.buffer = getHatNoise();
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(open ? 6800 : 8200, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(open ? 0.1 : 0.055, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (open ? 0.06 : 0.028));
    src.connect(hp);
    hp.connect(g);
    g.connect(bgmGain);
    src.start(t);
  }

  function bgmBassNote(t, freq) {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(640, t);
    lp.frequency.exponentialRampToValueAtTime(220, t + STEP_SEC * 1.4);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + STEP_SEC * 1.65);
    osc.connect(lp);
    lp.connect(g);
    g.connect(bgmGain);
    osc.start(t);
    osc.stop(t + STEP_SEC * 1.75);
  }

  function bgmArpPluck(t, freq, bright) {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(bright ? 2600 : 1800, t);
    g.gain.setValueAtTime(bright ? 0.1 : 0.075, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + STEP_SEC * 1.45);
    osc.connect(lp);
    lp.connect(g);
    g.connect(bgmGain);
    osc.start(t);
    osc.stop(t + STEP_SEC * 1.55);
  }

  function bgmLeadNote(t, freq, durSteps) {
    const dur = STEP_SEC * durSteps;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, t);
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(freq, t);
    sub.detune.setValueAtTime(5, t);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, t);
    lp.frequency.exponentialRampToValueAtTime(1150, t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.115, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(lp);
    sub.connect(lp);
    lp.connect(g);
    g.connect(bgmGain);
    osc.start(t);
    sub.start(t);
    osc.stop(t + dur + 0.02);
    sub.stop(t + dur + 0.02);
  }

  function scheduleBgmStep(stepIdx, t) {
    const barIdx = (stepIdx >> 4) % BARS.length;
    const s = stepIdx & 15;
    const bar = BARS[barIdx];
    const isB = barIdx >= 4;

    // 1. กลอง Kick / Snare / Hi-Hat
    if (s === 0 || s === 6 || s === 8 || s === 10 || ((barIdx === 3 || barIdx === 7) && s === 14)) {
      bgmKick(t, s === 0 || s === 8);
    }
    if (s === 4 || s === 12) {
      bgmSnare(t, false);
    } else if (barIdx === 7 && s >= 13) {
      bgmSnare(t, s === 13);
    }
    if (isB || (s & 1) === 0) {
      bgmHat(t, s === 2 || s === 6 || s === 10 || s === 14);
    }

    // 2. เบสอ็อกเทฟวิ่งจังหวะ
    const bp = BASS_PAT[s];
    if (bp) bgmBassNote(t, bar.bass * (bp === 2 ? 2 : 1));

    // 3. อาร์เปจจิโอซินธ์เร่งจังหวะ
    if (isB || (s & 1) === 0) {
      bgmArpPluck(t, bar.arp[s % 4], isB);
    }

    // 4. เมโลดี้หลัก
    const leadFreq = LEAD[barIdx][s];
    if (leadFreq) {
      let hold = 1;
      while (s + hold < 16 && LEAD[barIdx][s + hold] === 0 && hold < 3) hold++;
      bgmLeadNote(t, leadFreq, hold * 0.92);
    }
  }

  function bgmTick() {
    if (!ctx || !bgmGain || !isBgmEnabled || document.hidden || ctx.state !== 'running') return;
    if (bgmNextTime < ctx.currentTime - 0.15) bgmNextTime = ctx.currentTime + 0.03;
    while (bgmNextTime < ctx.currentTime + 0.16) {
      scheduleBgmStep(bgmStep, bgmNextTime);
      bgmNextTime += STEP_SEC;
      bgmStep = (bgmStep + 1) % (BARS.length * 16);
    }
  }

  function startBgmLoop() {
    if (bgmTimer || !isBgmEnabled || document.hidden) return;
    if (ctx) bgmNextTime = ctx.currentTime + 0.04;
    bgmTick();
    bgmTimer = setInterval(bgmTick, 50);
  }

  function stopBgmLoop() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  function syncAudioGains() {
    if (ctx && sfxGain) {
      sfxGain.gain.cancelScheduledValues(ctx.currentTime);
      sfxGain.gain.setTargetAtTime(isSoundEnabled ? currentVolume : 0, ctx.currentTime, 0.03);
    }
    if (ctx && bgmGain) {
      const target = (isBgmEnabled && !document.hidden) ? bgmVolume * 0.46 : 0;
      bgmGain.gain.cancelScheduledValues(ctx.currentTime);
      bgmGain.gain.setTargetAtTime(target, ctx.currentTime, 0.05);
      if (target > 0) startBgmLoop();
      else stopBgmLoop();
    }
  }

  document.addEventListener('visibilitychange', syncAudioGains);

  function setSoundEnabled(enabled) {
    isSoundEnabled = !!enabled;
    try { localStorage.setItem('bof_sound_enabled', isSoundEnabled ? 'true' : 'false'); } catch (e) {}
    syncAudioGains();
    updateSoundUI();
  }

  function setBgmEnabled(enabled) {
    isBgmEnabled = !!enabled;
    try { localStorage.setItem('bof_bgm_enabled', isBgmEnabled ? 'true' : 'false'); } catch (e) {}
    if (isBgmEnabled) initAudioContext();
    syncAudioGains();
    updateSoundUI();
  }

  function setVolume(vol) {
    currentVolume = Math.max(0, Math.min(1, parseFloat(vol)));
    try { localStorage.setItem('bof_sound_volume', currentVolume.toString()); } catch (e) {}
    syncAudioGains();
  }

  function setBgmVolume(vol) {
    bgmVolume = Math.max(0, Math.min(1, parseFloat(vol)));
    try { localStorage.setItem('bof_bgm_volume', bgmVolume.toString()); } catch (e) {}
    if (isBgmEnabled) initAudioContext();
    syncAudioGains();
    updateSoundUI();
  }

  // ปุ่มลำโพงบนกระดาน: กดปิดจะเงียบทั้ง SFX และ BGM ทันที · กดเปิดคืนค่าเดิม
  let prevBgmBeforeMute = null;
  function toggleMasterAudio() {
    if (isSoundEnabled || isBgmEnabled) {
      prevBgmBeforeMute = isBgmEnabled;
      isSoundEnabled = false;
      isBgmEnabled = false;
    } else {
      isSoundEnabled = true;
      isBgmEnabled = prevBgmBeforeMute !== null ? prevBgmBeforeMute : true;
    }
    try {
      localStorage.setItem('bof_sound_enabled', isSoundEnabled ? 'true' : 'false');
      localStorage.setItem('bof_bgm_enabled', isBgmEnabled ? 'true' : 'false');
    } catch (e) {}
    if (isSoundEnabled || isBgmEnabled) initAudioContext();
    syncAudioGains();
    updateSoundUI();
    return isSoundEnabled || isBgmEnabled;
  }

  /* ---------------- เครื่องสังเคราะห์เสียงเอฟเฟกต์ (SFX) ---------------- */

  function playButtonClick() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  function playCardHover() {
    const tMs = performance.now();
    if (tMs - lastHoverAt < 75) return;
    if (!isSoundEnabled || !ctx || !sfxGain || ctx.state !== 'running') return;
    lastHoverAt = tMs;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = makeNoiseBuffer(0.045, 0.35);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.Q.setValueAtTime(2.6, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(sfxGain);
    noise.start(now);
  }

  function playCardDraw() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = makeNoiseBuffer(0.14, 0.42);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1700, now);
    filter.frequency.exponentialRampToValueAtTime(820, now + 0.13);
    filter.Q.setValueAtTime(2.4, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(sfxGain);
    noise.start(now);
  }

  function playCardPlay(rarity) {
    if (!ready()) return;
    const now = ctx.currentTime;
    const big = rarity === 'SR' || rarity === 'SSR' || rarity === 'Legend';

    const osc = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(big ? 190 : 165, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.13);
    g1.gain.setValueAtTime(big ? 0.46 : 0.36, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g1);
    g1.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);

    const slap = ctx.createBufferSource();
    slap.buffer = makeNoiseBuffer(0.055, 0.25);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.Q.setValueAtTime(1.4, now);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.24, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    slap.connect(bp);
    bp.connect(g2);
    g2.connect(sfxGain);
    slap.start(now);

    if (big) {
      const chime = ctx.createOscillator();
      const g3 = ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(rarity === 'SSR' || rarity === 'Legend' ? 987.77 : 783.99, now + 0.03);
      g3.gain.setValueAtTime(0.14, now + 0.03);
      g3.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      chime.connect(g3);
      g3.connect(sfxGain);
      chime.start(now + 0.03);
      chime.stop(now + 0.36);
    }
  }

  function playAttack(power = 2) {
    if (!ready()) return;
    const now = ctx.currentTime;
    const p = Number(power || 2);
    const heavy = p >= 4;
    const dur = heavy ? 0.28 : 0.22;

    const whoosh = ctx.createBufferSource();
    whoosh.buffer = makeNoiseBuffer(dur, heavy ? 0.65 : 0.55);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavy ? 240 : 380, now);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 1850 : 2200, now + 0.095);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 320 : 520, now + dur - 0.01);
    filter.Q.setValueAtTime(heavy ? 1.8 : 2.2, now);
    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(heavy ? 0.42 : 0.32, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + dur);
    whoosh.connect(filter);
    filter.connect(g1);
    g1.connect(sfxGain);
    whoosh.start(now);

    const osc = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(heavy ? 900 : 1600, now);
    osc.frequency.setValueAtTime(heavy ? 160 : (p >= 3 ? 210 : 250), now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 480 : 620, now + 0.1);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 110 : 190, now + dur - 0.02);
    g2.gain.setValueAtTime(heavy ? 0.22 : 0.18, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + dur - 0.01);
    osc.connect(lp);
    lp.connect(g2);
    g2.connect(sfxGain);
    osc.start(now);
    osc.stop(now + dur);
  }

  function playDamage(heavy = false, power = 2) {
    if (!ready()) return;
    const now = ctx.currentTime;
    const p = Number(power || 2);
    const boss = p >= 4;
    const isHeavy = !!heavy || p >= 3;
    const dur = boss ? 0.38 : (isHeavy ? 0.3 : 0.2);

    const sub = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g1 = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(boss ? 165 : (isHeavy ? 150 : 135), now);
    sub.frequency.exponentialRampToValueAtTime(boss ? 26 : (isHeavy ? 32 : 42), now + dur);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(boss ? 520 : 420, now);
    g1.gain.setValueAtTime(boss ? 0.72 : (isHeavy ? 0.62 : 0.48), now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + dur);
    sub.connect(lp);
    lp.connect(g1);
    g1.connect(sfxGain);
    sub.start(now);
    sub.stop(now + dur + 0.02);

    const hit = ctx.createBufferSource();
    hit.buffer = makeNoiseBuffer(boss ? 0.2 : (isHeavy ? 0.16 : 0.11), boss ? 0.35 : 0.28);
    const bp = ctx.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.setValueAtTime(boss ? 2200 : (isHeavy ? 1600 : 1200), now);
    bp.frequency.exponentialRampToValueAtTime(220, now + (boss ? 0.19 : (isHeavy ? 0.15 : 0.1)));
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(boss ? 0.5 : (isHeavy ? 0.42 : 0.3), now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + (boss ? 0.2 : (isHeavy ? 0.16 : 0.11)));
    hit.connect(bp);
    bp.connect(g2);
    g2.connect(sfxGain);
    hit.start(now);

    if (boss) {
      // เสียงเหล็ก/คลื่นกระแทกเพิ่มน้ำหนักให้ยูนิตพลัง 4+
      const ring = ctx.createOscillator();
      const rg = ctx.createGain();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(320, now);
      ring.frequency.exponentialRampToValueAtTime(92, now + 0.22);
      rg.gain.setValueAtTime(0.24, now);
      rg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      ring.connect(rg);
      rg.connect(sfxGain);
      ring.start(now);
      ring.stop(now + 0.25);
    }
  }

  let lastLethalSfxAt = 0;
  function playLethalHit() {
    if (!ready()) return;
    const nowMs = Date.now();
    if (nowMs - lastLethalSfxAt < 400) return;
    lastLethalSfxAt = nowMs;
    const now = ctx.currentTime;

    // 1. แรงระเบิดเบสหนักปิดฉาก
    const sub = ctx.createOscillator();
    const g1 = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    g1.gain.setValueAtTime(0.78, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    sub.connect(g1);
    g1.connect(sfxGain);
    sub.start(now);
    sub.stop(now + 0.6);

    // 2. เสียงกระแทก + แตกกระจาย
    const burst = ctx.createBufferSource();
    burst.buffer = makeNoiseBuffer(0.32, 0.4);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2800, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.3);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.48, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    burst.connect(lp);
    lp.connect(g2);
    g2.connect(sfxGain);
    burst.start(now);

    // 3. เสียงกังวานปิดฉาก (Power Chord)
    [220, 329.63, 440, 659.25].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = i < 2 ? 'sawtooth' : 'sine';
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1400, now + 0.04);
      o.frequency.setValueAtTime(f, now + 0.04);
      g.gain.setValueAtTime(0.11, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      o.connect(flt);
      flt.connect(g);
      g.connect(sfxGain);
      o.start(now + 0.04);
      o.stop(now + 0.65);
    });
  }

  function playNegate() {
    if (!ready()) return;
    const now = ctx.currentTime;
    // เสียงตัดสกิล/กระจกแตกเฉียบคม
    const ping = ctx.createOscillator();
    const g1 = ctx.createGain();
    ping.type = 'sawtooth';
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800, now);
    bp.Q.setValueAtTime(3.2, now);
    ping.frequency.setValueAtTime(1180, now);
    ping.frequency.exponentialRampToValueAtTime(260, now + 0.24);
    g1.gain.setValueAtTime(0.32, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    ping.connect(bp);
    bp.connect(g1);
    g1.connect(sfxGain);
    ping.start(now);
    ping.stop(now + 0.28);

    const shatter = ctx.createBufferSource();
    shatter.buffer = makeNoiseBuffer(0.22, 0.3);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2900, now);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.26, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    shatter.connect(hp);
    hp.connect(g2);
    g2.connect(sfxGain);
    shatter.start(now);
  }

  function playCutIn(kind = 'ace') {
    if (!ready()) return;
    if (kind === 'negate') { playNegate(); return; }
    const now = ctx.currentTime;

    // เสียงฟันอากาศเข้าฉาก Cut-in
    const sw = ctx.createBufferSource();
    sw.buffer = makeNoiseBuffer(0.18, 0.45);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(500, now);
    bp.frequency.exponentialRampToValueAtTime(3200, now + 0.14);
    bp.Q.setValueAtTime(2.0, now);
    const g0 = ctx.createGain();
    g0.gain.setValueAtTime(0.24, now);
    g0.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    sw.connect(bp);
    bp.connect(g0);
    g0.connect(sfxGain);
    sw.start(now);

    const chord = kind === 'reaction'
      ? [659.25, 987.77, 1318.5]
      : (kind === 'lethal' ? [293.66, 440, 587.33] : [440, 659.25, 880]);
    chord.forEach((f, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const t = now + 0.03 + idx * 0.025;
      o.type = idx === 0 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      o.connect(g);
      g.connect(sfxGain);
      o.start(t);
      o.stop(t + 0.36);
    });
  }

  function playSpell() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const noteTime = now + idx * 0.055;
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, noteTime);
      gain.gain.setValueAtTime(0.2, noteTime);
      gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.32);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(noteTime);
      osc.stop(noteTime + 0.34);
    });
  }

  function playSkill() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const notes = [587.33, 880.00, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.048;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.19, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  function playDestroy() {
    if (!ready()) return;
    const now = ctx.currentTime;

    const boom = ctx.createBufferSource();
    boom.buffer = makeNoiseBuffer(0.28, 0.32);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.linearRampToValueAtTime(75, now + 0.28);
    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.55, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    boom.connect(lp);
    lp.connect(g1);
    g1.connect(sfxGain);
    boom.start(now);

    const crack = ctx.createBufferSource();
    crack.buffer = makeNoiseBuffer(0.22, 0.25);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2600, now);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.22, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    crack.connect(hp);
    hp.connect(g2);
    g2.connect(sfxGain);
    crack.start(now);
  }

  function playPackOpen() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(900, now + 0.4);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.7);
    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.7);
  }

  function playTearTick(progress = 0.5) {
    if (!ready()) return;
    const now = ctx.currentTime;
    const p = Math.max(0, Math.min(1, Number(progress) || 0));
    const rip = ctx.createBufferSource();
    rip.buffer = makeNoiseBuffer(0.05, 0.35);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400 + p * 2600, now);
    bp.Q.value = 1.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    rip.connect(bp); bp.connect(g); g.connect(sfxGain);
    rip.start(now);

    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(300 + p * 460, now);
    og.gain.setValueAtTime(0.045, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(og); og.connect(sfxGain);
    osc.start(now); osc.stop(now + 0.06);
  }

  function playFakeoutCharge() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(175, now);
    osc1.frequency.exponentialRampToValueAtTime(740, now + 0.5);
    osc2.frequency.setValueAtTime(240, now);
    osc2.frequency.exponentialRampToValueAtTime(980, now + 0.5);
    g.gain.setValueAtTime(0.02, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.42);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.54);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, now);
    osc1.connect(lp); osc2.connect(lp); lp.connect(g); g.connect(sfxGain);
    osc1.start(now); osc2.start(now);
    osc1.stop(now + 0.55); osc2.stop(now + 0.55);

    const crackle = ctx.createBufferSource();
    crackle.buffer = makeNoiseBuffer(0.45, 0.45);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800, now);
    bp.frequency.exponentialRampToValueAtTime(4200, now + 0.45);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.08, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    crackle.connect(bp); bp.connect(ng); ng.connect(sfxGain);
    crackle.start(now);
  }

  function playCardSwipeFlip(comboIdx = 0, rarity = 'N') {
    if (!ready()) return;
    const now = ctx.currentTime;
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0];
    const idx = Math.max(0, Math.min(scale.length - 1, Math.floor(comboIdx) || 0));
    const base = scale[idx];

    // Silky card flip swoosh
    const whoosh = ctx.createBufferSource();
    whoosh.buffer = makeNoiseBuffer(0.065, 0.35);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, now);
    bp.Q.value = 1.4;
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.09, now);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    whoosh.connect(bp); bp.connect(wg); wg.connect(sfxGain);
    whoosh.start(now);

    const playNote = (f, dur, type, vol, delay = 0) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const t = now + delay;
      osc.type = type;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g); g.connect(sfxGain);
      osc.start(t); osc.stop(t + dur + 0.02);
    };

    playNote(base, 0.22, 'triangle', 0.16, 0);
    if (rarity === 'R') {
      playNote(base * 1.25, 0.24, 'sine', 0.11, 0.035);
    } else if (rarity === 'SR') {
      playNote(base * 1.25, 0.28, 'triangle', 0.13, 0.035);
      playNote(base * 1.5, 0.34, 'sine', 0.12, 0.08);
    } else if (rarity === 'SSR') {
      playSsr();
    }
  }

  function playSsr() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const chords = [523.25, 659.25, 783.99, 1046.50, 1318.51];
    chords.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.08;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.26, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  function playVictory() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const victoryNotes = [
      { f: 523.25, d: 0.16 },
      { f: 659.25, d: 0.16 },
      { f: 783.99, d: 0.2 },
      { f: 1046.50, d: 0.65 }
    ];
    let offset = 0;
    victoryNotes.forEach(n => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + offset;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, t);
      gain.gain.setValueAtTime(0.34, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + n.d);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(t);
      osc.stop(t + n.d);
      offset += n.d * 0.82;
    });
  }

  function playDefeat() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const defeatNotes = [440, 415.3, 392, 329.63];
    let offset = 0;
    defeatNotes.forEach(f => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const t = now + offset;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t);
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(sfxGain);
      osc.start(t);
      osc.stop(t + 0.5);
      offset += 0.28;
    });
  }

  function playCoinFlip() {
    if (!ready()) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 7; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.13;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1400 + (i % 3) * 350, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(t);
      osc.stop(t + 0.12);
    }
  }

  function playCoinLand() {
    if (!ready()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1760, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.3);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  function playDeckShuffle() {
    if (!ready()) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 14; i++) {
      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = makeNoiseBuffer(0.035, 0.7);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const t = now + i * 0.045;
      filter.frequency.setValueAtTime(1500 + Math.random() * 800, t);
      filter.Q.setValueAtTime(3.5, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      whiteNoise.connect(filter);
      filter.connect(gain);
      gain.connect(sfxGain);
      whiteNoise.start(t);
      whiteNoise.stop(t + 0.036);
    }
  }

  function playFusion(hasMaterials = true) {
    if (!ready()) return;
    const now = ctx.currentTime;
    const offset = hasMaterials ? 1.02 : 0.04;

    if (hasMaterials) {
      [440, 554.37, 659.25].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.07);
        g.gain.setValueAtTime(0.11, now + i * 0.07);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(g);
        g.connect(sfxGain);
        osc.start(now + i * 0.07);
        osc.stop(now + 0.68);
      });
    }

    const swirlOsc = ctx.createOscillator();
    const swirlGain = ctx.createGain();
    swirlOsc.type = 'triangle';
    swirlOsc.frequency.setValueAtTime(170, now + offset);
    swirlOsc.frequency.exponentialRampToValueAtTime(1120, now + offset + 1.24);
    swirlGain.gain.setValueAtTime(0.001, now + offset);
    swirlGain.gain.linearRampToValueAtTime(0.22, now + offset + 0.92);
    swirlGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 1.28);
    swirlOsc.connect(swirlGain);
    swirlGain.connect(sfxGain);
    swirlOsc.start(now + offset);
    swirlOsc.stop(now + offset + 1.3);

    const revT = now + offset + 1.28;
    [261.63, 329.63, 392.0, 523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, revT + i * 0.02);
      gain.gain.setValueAtTime(0.14, revT + i * 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, revT + 1.1);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(revT + i * 0.02);
      osc.stop(revT + 1.12);
    });

    const slamT = now + offset + 2.9;
    const slamOsc = ctx.createOscillator();
    const slamLp = ctx.createBiquadFilter();
    const slamGain = ctx.createGain();
    slamOsc.type = 'triangle';
    slamOsc.frequency.setValueAtTime(160, slamT);
    slamOsc.frequency.exponentialRampToValueAtTime(40, slamT + 0.25);
    slamLp.type = 'lowpass';
    slamLp.frequency.setValueAtTime(480, slamT);
    slamGain.gain.setValueAtTime(0.34, slamT);
    slamGain.gain.exponentialRampToValueAtTime(0.001, slamT + 0.28);
    slamOsc.connect(slamLp);
    slamLp.connect(slamGain);
    slamGain.connect(sfxGain);
    slamOsc.start(slamT);
    slamOsc.stop(slamT + 0.3);
  }

  function updateSoundUI() {
    const anyOn = isSoundEnabled || isBgmEnabled;
    const toggles = document.querySelectorAll('.bof-sound-toggle-btn');
    toggles.forEach(btn => {
      btn.textContent = anyOn ? '🔊 เสียง: เปิด' : '🔇 เสียง: ปิด';
      btn.classList.toggle('is-muted', !anyOn);
    });
    const inputs = document.querySelectorAll('.bof-sound-volume-input');
    inputs.forEach(inp => { inp.value = currentVolume; });

    const sfxSwitch = document.getElementById('lb-setting-sound');
    if (sfxSwitch) sfxSwitch.checked = isSoundEnabled;

    const bgmSwitch = document.getElementById('lb-setting-bgm');
    if (bgmSwitch) bgmSwitch.checked = isBgmEnabled;

    const bgmSlider = document.getElementById('lb-setting-bgm-volume');
    const bgmOut = document.getElementById('lb-setting-bgm-volume-val');
    if (bgmSlider) {
      bgmSlider.value = bgmVolume;
      bgmSlider.disabled = !isBgmEnabled;
      bgmSlider.closest('.st-vol')?.classList.toggle('is-off', !isBgmEnabled);
    }
    if (bgmOut) bgmOut.textContent = Math.round(bgmVolume * 100) + '%';
  }

  window.BOF_AUDIO = {
    init: initAudioContext,
    isSoundEnabled: () => isSoundEnabled,
    isAnyAudioEnabled: () => isSoundEnabled || isBgmEnabled,
    toggleSound: toggleMasterAudio,
    setSoundEnabled,
    isBgmEnabled: () => isBgmEnabled,
    setBgmEnabled,
    toggleBgm: () => { setBgmEnabled(!isBgmEnabled); return isBgmEnabled; },
    getBgmVolume: () => bgmVolume,
    setBgmVolume,
    setVolume,
    playButtonClick,
    playClick: playButtonClick,
    playCardHover,
    playCardDraw,
    playCardPlay,
    playAttack,
    playDamage,
    playLethalHit,
    playNegate,
    playCutIn,
    playSpell,
    playSkill,
    playDestroy,
    playPackOpen,
    playTearTick,
    playFakeoutCharge,
    playCardSwipeFlip,
    playSsr,
    playVictory,
    playDefeat,
    playCoinFlip,
    playCoinLand,
    playDeckShuffle,
    playFusion
  };

  document.addEventListener('click', e => {
    if (e.target.closest('button, .btn, .lb-menu-item, .card')) {
      playButtonClick();
    }
  });

  document.addEventListener('pointerenter', e => {
    if (e.pointerType === 'mouse' && e.target.closest && e.target.closest('#player-hand > .card')) {
      playCardHover();
    }
  }, true);

  function bindBgmSetting() {
    const bgmSwitch = document.getElementById('lb-setting-bgm');
    if (bgmSwitch && !bgmSwitch._bofBound) {
      bgmSwitch._bofBound = true;
      bgmSwitch.checked = isBgmEnabled;
      bgmSwitch.addEventListener('change', () => setBgmEnabled(bgmSwitch.checked));
    }
    const bgmSlider = document.getElementById('lb-setting-bgm-volume');
    if (bgmSlider && !bgmSlider._bofBound) {
      bgmSlider._bofBound = true;
      bgmSlider.value = bgmVolume;
      bgmSlider.addEventListener('input', () => setBgmVolume(bgmSlider.value));
    }
    updateSoundUI();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindBgmSetting);
  } else {
    bindBgmSetting();
  }
})();
