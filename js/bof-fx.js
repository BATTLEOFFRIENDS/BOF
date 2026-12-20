/* ============================================================================
   BOF FX "ตราทอง": ชุดโมชั่น + VFX + particle กลางของทั้งเกม (ต้องมี GSAP และ js/fx-particles.js)
   ทุกฟังก์ชันคืน gsap timeline เพื่อเอาไปต่อกันใน timeline ใหญ่ได้ และย้อน/กระโดดได้ (seek)
   อนุภาคใช้ tl.call จึงเล่นเฉพาะตอนเล่นจริง ไม่ยิงตอนกระโดดข้ามขั้น

   BOFFX.ease                    — จังหวะประจำเกม: lift (ยก), slam (ตบลง), settle (เด้งเข้าที่), fly (บิน)
   BOFFX.seal(el)                — วงเวทหกแฉกหมุนใต้การ์ด (ใช้สกิล)
   BOFFX.slam(el)                — ยกการ์ดแล้วตบลง + คลื่นกระแทก + ประกายทอง (ลงสนาม)
   BOFFX.shatter(el, img)        — การ์ดสว่างวาบแล้วแตกเป็นเศษ (ถูกทำลาย)
   BOFFX.beam(box, a, b)         — เส้นแสงพุ่งจาก a ไป b · a/b = {x,y} เป็น % ของ box
   BOFFX.link(box, a, b)         — เส้นประทองเชื่อมคู่หู (คงอยู่)
   BOFFX.pop(el, value, up)      — ตัวเลขเด้งเปลี่ยนค่า (up=false เป็นสีแดง)
   BOFFX.touch(box)              — สร้างจุดแตะนิ้ว · BOFFX.tapAt(touch, x, y) แตะที่ % ของ box
   BOFFX.sparks(el, opts)        — ประกายเพชรทองที่กลาง el (ผ่าน BOFParticles.burst)
   BOFFX.impact(from, to, opts)  — โจมตีปะทะ: เส้นดาวหาง + hit-stop + จอสั่น (opts.heavy = ตี Leader, opts.ai = สีแดง) · ไม่คืน timeline
   BOFFX.damage(el, text)        — ตัวเลขดาเมจแดงเด้งแล้วลอยขึ้นเหนือ el
   BOFFX.flip(el, opts)          — พลิกการ์ด 3D จากหลังการ์ดเป็นหน้าการ์ด (จั่วการ์ด / คู่แข่งเปิดการ์ด) · คืน Promise
   ============================================================================ */
(function () {
  if (typeof gsap === 'undefined') return;

  const ease = { lift: 'power2.out', slam: 'power4.in', settle: 'back.out(2.4)', fly: 'power3.inOut' };
  const GOLD = '255, 214, 120', WHITE = '255, 255, 255';

  const SEAL_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="#ffe39a">
    <circle cx="50" cy="50" r="47" stroke-width="1.6"/><circle cx="50" cy="50" r="41" stroke-width=".8" stroke-dasharray="3 3"/>
    <circle cx="50" cy="50" r="22" stroke-width="1.2"/>
    <path d="M50 9 L85.5 70.5 L14.5 70.5 Z M50 91 L14.5 29.5 L85.5 29.5 Z" stroke-width="1.3"/></g>
    <g fill="#ffe39a">${[0, 60, 120, 180, 240, 300].map(a => `<rect x="48" y="0.5" width="4" height="4" transform="rotate(${a} 50 50) rotate(45 50 2.5)"/>`).join('')}</g></svg>`;

  function make(cls, parent, html) {
    const el = document.createElement('div');
    el.className = cls;
    if (html) el.innerHTML = html;
    parent.appendChild(el);
    return el;
  }

  function hostOf(el) { return el.closest('dialog[open]') || document.body; }

  function sparks(el, opts = {}) {
    if (!window.BOFParticles) return;
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    BOFParticles.burst(hostOf(el), r.left + r.width / 2, r.top + r.height / 2,
      { count: 18, speed: 230, size: 12, rings: 1, radius: r.width * .9, color: GOLD, color2: WHITE, ...opts });
  }

  function seal(el) {
    const s = el.querySelector(':scope > .fx-seal') || make('fx-seal', el, SEAL_SVG);
    return gsap.timeline()
      .fromTo(s, { scale: 0, rotate: -90, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1, duration: .5, ease: ease.settle })
      .to(s, { rotate: 120, duration: 1.2, ease: 'none' }, '<')
      .call(() => sparks(el, { count: 12, rings: 1 }), null, .25)
      .to(s, { opacity: 0, scale: 1.25, duration: .35 }, '-=.3');
  }

  function slam(el) {
    const sh = el.querySelector(':scope > .fx-shock') || make('fx-shock', el);
    return gsap.timeline()
      .to(el, { yPercent: -18, scale: 1.12, duration: .22, ease: ease.lift })
      .to(el, { yPercent: 0, scale: 1, duration: .16, ease: ease.slam })
      .call(() => sparks(el, { count: 22, speed: 280, rings: 2 }))
      .fromTo(sh, { scale: .2, opacity: 1 }, { scale: 1, opacity: 0, duration: .5, ease: 'power2.out', immediateRender: false }, '<')
      .fromTo(el, { scaleY: .92 }, { scaleY: 1, duration: .35, ease: ease.settle, immediateRender: false }, '<');
  }

  // เศษ 6 ชิ้นจากภาพการ์ดเดียวกัน (clip-path) แตกออกคนละทิศ
  const CUTS = [
    'polygon(0 0,55% 0,40% 38%,0 30%)', 'polygon(55% 0,100% 0,100% 35%,40% 38%)',
    'polygon(0 30%,40% 38%,52% 66%,0 72%)', 'polygon(40% 38%,100% 35%,100% 70%,52% 66%)',
    'polygon(0 72%,52% 66%,45% 100%,0 100%)', 'polygon(52% 66%,100% 70%,100% 100%,45% 100%)'
  ];
  function shatter(el, img) {
    const flash = el.querySelector(':scope > .fx-flash') || make('fx-flash', el);
    let shards = [...el.querySelectorAll(':scope > .fx-shard')];
    if (!shards.length) {
      shards = CUTS.map(c => {
        const s = make('fx-shard', el);
        s.style.clipPath = c;
        s.style.backgroundImage = `url("${img}")`;
        return s;
      });
    }
    const face = el.querySelectorAll(':scope > :not(.fx-shard):not(.fx-flash):not(.fx-seal):not(.fx-shock)');
    const tl = gsap.timeline()
      .to(el, { x: '+=3%', duration: .05, repeat: 5, yoyo: true, ease: 'none' })
      .to(flash, { opacity: .9, duration: .12 }, '<.1')
      .call(() => sparks(el, { count: 26, speed: 320, rings: 2, color: '255, 140, 90', color2: GOLD }))
      .set(face, { opacity: 0 })
      .set(el, { boxShadow: 'none', background: 'transparent' })
      .set(shards, { opacity: 1 })
      .to(flash, { opacity: 0, duration: .2 });
    shards.forEach((s, i) => {
      const a = (i / shards.length) * Math.PI * 2 + .4;
      tl.to(s, { xPercent: Math.cos(a) * 70, yPercent: Math.sin(a) * 70 + 20, rotate: (i % 2 ? 1 : -1) * (25 + i * 9), opacity: 0, duration: .6, ease: 'power2.out' }, '<');
    });
    return tl;
  }

  // จุดใน % ของกล่อง → ตำแหน่ง/ความยาว/มุมของเส้น (ต้องรู้สัดส่วนกล่อง h/w)
  function lineGeo(box, a, b) {
    const k = box.clientHeight && box.clientWidth ? box.clientHeight / box.clientWidth : (parseFloat(box.dataset.aspect) || .625);
    const dx = b.x - a.x, dy = (b.y - a.y) * k;
    return { left: a.x + '%', top: a.y + '%', width: Math.hypot(dx, dy) + '%', rotate: Math.atan2(dy, dx) * 180 / Math.PI };
  }

  function beam(box, a, b) {
    const el = make('fx-beam', box);
    const g = lineGeo(box, a, b);
    gsap.set(el, { left: g.left, top: g.top, width: g.width, rotate: g.rotate });
    return gsap.timeline()
      .fromTo(el, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: .22, ease: 'power3.in' })
      .to(el, { opacity: 0, duration: .25 });
  }

  function link(box, a, b) {
    const el = make('fx-link', box);
    const g = lineGeo(box, a, b);
    gsap.set(el, { left: g.left, top: g.top, width: g.width, rotate: g.rotate });
    return gsap.timeline().fromTo(el, { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: .45, ease: ease.lift });
  }

  function pop(el, value, up = true) {
    const rgb = up ? '94, 242, 160' : '255, 93, 115', hex = up ? '#5ef2a0' : '#ff5d73';
    return gsap.timeline()
      .to(el, { scale: 1.9, duration: .18, ease: ease.lift })
      .set(el, { innerText: value, color: hex, textShadow: `0 0 8px rgba(${rgb}, .9)` })
      .to(el, { scale: 1, duration: .4, ease: ease.settle })
      .call(() => sparks(el, { count: 10, speed: 150, rings: 1, radius: 30, color: rgb, color2: WHITE }), null, '<');
  }

  function touch(box) { return make('fx-touch', box); }
  function tapAt(t, x, y, move = .35) {
    return gsap.timeline()
      .to(t, { left: x + '%', top: y + '%', opacity: 1, duration: move, ease: ease.fly })
      .to(t, { scale: .8, duration: .1 })
      .call(() => { t.classList.remove('is-press'); void t.offsetWidth; t.classList.add('is-press'); })
      .to(t, { scale: 1, duration: .15 });
  }

  function spawnImpactRing(x, y, cls, delay = 0) {
    const fire = () => {
      const ring = make('fx-impact-ring ' + cls, document.body);
      ring.style.left = x + 'px';
      ring.style.top = y + 'px';
      setTimeout(() => ring.remove(), 520);
    };
    if (delay > 0) setTimeout(fire, delay);
    else fire();
  }

  function spawnScreenFlash(cls) {
    const f = make('fx-impact-flash ' + cls, document.body);
    setTimeout(() => f.remove(), 340);
  }

  function pulseHitVignette(lethal = false) {
    let v = document.getElementById('bof-hit-vignette');
    if (!v) {
      v = document.createElement('div');
      v.id = 'bof-hit-vignette';
      v.className = 'fx-hit-vignette';
      document.body.appendChild(v);
    }
    v.classList.remove('is-on', 'is-lethal');
    void v.offsetWidth;
    v.classList.toggle('is-lethal', !!lethal);
    v.classList.add('is-on');
    clearTimeout(v._t);
    v._t = setTimeout(() => v.classList.remove('is-on', 'is-lethal'), lethal ? 680 : 460);
  }

  // โจมตีปะทะ: เส้นพุ่งจาก from ไป to → hit-stop + คลื่นกระแทก + จอสั่นแยกน้ำหนักตามพลังโจมตี (light / heavy / boss / lethal)
  function impact(from, to, opts = {}) {
    if (!from || !to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    if (!a.width || !b.width) return;
    const power = Number(opts.power || 2);
    const lethal = !!opts.lethal;
    const boss = !lethal && (power >= 4 || (!!opts.heavy && power >= 3));
    const heavy = lethal || boss || !!opts.heavy || power >= 3;
    const stop = lethal ? 170 : (boss ? 130 : (heavy ? 100 : 65));
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2, bx = b.left + b.width / 2, by = b.top + b.height / 2;
    const themed = !!(opts.deck && window.DeckFx && DeckFx.strike(opts.deck, { x: ax, y: ay }, { x: bx, y: by }, heavy));

    const trail = make('fx-trail' + (opts.ai ? ' is-ai' : '') + (boss || lethal ? ' is-boss' : ''), document.body);
    if (themed) trail.style.display = 'none';
    if (window.BOF_AUDIO && typeof window.BOF_AUDIO.playAttack === 'function') window.BOF_AUDIO.playAttack(power);
    gsap.set(trail, { left: ax, top: ay, width: Math.hypot(bx - ax, by - ay), rotate: Math.atan2(by - ay, bx - ax) * 180 / Math.PI });
    gsap.timeline({ onComplete: () => trail.remove() })
      .fromTo(trail, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: .1, ease: 'power3.in' })
      .call(() => {
        if (lethal && window.BOF_AUDIO && typeof window.BOF_AUDIO.playLethalHit === 'function') {
          window.BOF_AUDIO.playLethalHit();
        } else if (window.BOF_AUDIO && typeof window.BOF_AUDIO.playDamage === 'function') {
          window.BOF_AUDIO.playDamage(heavy, power);
        }
        [from, to].forEach(el => { el.style.animationPlayState = 'paused'; });
        setTimeout(() => [from, to].forEach(el => { el.style.animationPlayState = ''; }), stop);

        const ringCls = lethal ? 'is-lethal' : (boss ? 'is-boss' : (opts.ai ? 'is-ai' : 'is-hit'));
        spawnImpactRing(bx, by, ringCls, 0);
        if (boss || lethal) spawnImpactRing(bx, by, ringCls + ' is-ring2', 70);
        if (heavy) spawnScreenFlash(lethal ? 'is-lethal' : (boss ? 'is-boss' : (opts.ai ? 'is-ai' : 'is-heavy')));

        if (!themed || lethal) {
          sparks(to, {
            count: lethal ? 38 : (boss ? 30 : (heavy ? 24 : 16)),
            speed: lethal ? 380 : (boss ? 340 : (heavy ? 300 : 240)),
            rings: lethal || boss ? 2 : (heavy ? 2 : 1),
            color: lethal ? '255, 70, 95' : (opts.ai ? '255, 90, 90' : '255, 140, 80'),
            color2: GOLD
          });
        }
        if (window.BOFHaptic) BOFHaptic(lethal ? [35, 30, 45] : (boss ? 35 : (heavy ? 24 : 14)));
        const arena = opts.shake || document.getElementById('bof-game-arena');
        if (arena) setTimeout(() => {
          arena.classList.remove('fx-shake', 'is-heavy', 'is-mega'); void arena.offsetWidth;
          arena.classList.add('fx-shake');
          if (lethal || boss) arena.classList.add('is-mega');
          else if (heavy) arena.classList.add('is-heavy');
          setTimeout(() => arena.classList.remove('fx-shake', 'is-heavy', 'is-mega'), lethal ? 360 : 280);
        }, stop);
      })
      .to(trail, { opacity: 0, duration: .22 });
  }

  // ตัวเลขดาเมจเด้งเหนือ el · รองรับ isPlayer (ขอบแดงสะเทือน) และ lethal (ป้ายปิดฉาก!)
  function damage(el, text, opts = {}) {
    if (opts.isPlayer && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      pulseHitVignette(!!opts.lethal);
    }
    const r = el && el.getBoundingClientRect();
    if (!r || !r.width) return;
    const d = make('fx-dmg' + (opts.lethal ? ' is-lethal' : ''), document.body);
    if (opts.lethal) {
      d.innerHTML = `<span>${String(text)}</span><em class="fx-dmg-sub">💥 ปิดฉาก!</em>`;
    } else {
      d.textContent = text;
    }
    gsap.set(d, { left: r.left + r.width / 2, top: r.top + r.height * .55, xPercent: -50, yPercent: -50 });
    const tl = gsap.timeline({ onComplete: () => d.remove() });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return tl.fromTo(d, { opacity: 1 }, { opacity: 0, duration: .4, delay: .7 });
    return tl.fromTo(d, { scale: .28, opacity: 0 }, { scale: opts.lethal ? 1.65 : 1.48, opacity: 1, duration: .16, ease: ease.lift })
      .to(d, { scale: 1, duration: .3, ease: ease.settle })
      .to(d, { y: opts.lethal ? -36 : -26, opacity: 0, duration: opts.lethal ? .72 : .55, ease: 'power1.in' }, opts.lethal ? '+=.42' : '+=.25');
  }

  // แถบคัตอินเฉียงสั้น (~0.68 วิ, pointer-events: none ไม่หน่วงเกม): Ace Summon / Reaction / Counter Negate / Finishing Blow
  let lastCutInAt = 0;
  let activeCutInEl = null;
  const CUTIN_META = {
    ace: { tag: '✦ ACE SUMMON', sub: 'อัญเชิญยูนิตหลักลงสนาม!' },
    reaction: { tag: '⚡ REACTION', sub: 'เปิดใช้งานเวทตอบโต้!' },
    negate: { tag: '🚫 COUNTER NEGATE', sub: 'ยกเลิกความสามารถสำเร็จ!' },
    lethal: { tag: '💥 FINISHING BLOW', sub: 'โจมตีปิดเกม!' }
  };

  function cutIn(card, opts = {}) {
    if (!card || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const kind = CUTIN_META[opts.kind] ? opts.kind : 'ace';
    const now = Date.now();
    const highPriority = kind === 'lethal' || kind === 'negate';
    if (!highPriority && now - lastCutInAt < 420) return;
    lastCutInAt = now;

    if (activeCutInEl && activeCutInEl.isConnected) {
      activeCutInEl.remove();
      activeCutInEl = null;
    }
    if (window.BOF_AUDIO && typeof window.BOF_AUDIO.playCutIn === 'function') {
      window.BOF_AUDIO.playCutIn(kind);
    }

    const meta = CUTIN_META[kind];
    const esc = s => String(s || '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    const powerNum = opts.power !== undefined ? opts.power : card.power;
    const showAtk = card.type === 'Monster' && powerNum !== undefined && Number(powerNum) > 0;
    const el = make(`fx-cutin-slash is-${kind}${opts.ai ? ' is-ai' : ''}`, document.body);
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `
      <div class="fcs-band">
        <div class="fcs-lines"></div>
        <div class="fcs-inner">
          <div class="fcs-art">
            <img src="${esc(card.image || '')}" alt="">
            ${kind === 'negate' ? '<span class="fcs-x">✕</span>' : ''}
          </div>
          <div class="fcs-copy">
            <div class="fcs-tag-row">
              <span class="fcs-tag">${esc(opts.tag || meta.tag)}</span>
              ${showAtk ? `<span class="fcs-atk">⚔️ ATK ${powerNum}</span>` : ''}
            </div>
            <div class="fcs-name">${esc(card.name || '')}</div>
            <div class="fcs-sub">${esc(opts.sub || meta.sub)}</div>
          </div>
        </div>
      </div>
    `;
    activeCutInEl = el;
    const dir = opts.ai ? 1 : -1;
    const band = el.querySelector('.fcs-band');
    const inner = el.querySelector('.fcs-inner');
    const clean = () => {
      if (el.isConnected) el.remove();
      if (activeCutInEl === el) activeCutInEl = null;
    };
    setTimeout(clean, 1450);

    gsap.timeline({ onComplete: clean })
      .fromTo(band, { scaleY: 0, opacity: 0 }, { scaleY: 1, opacity: 1, duration: .16, ease: 'power4.out' })
      .fromTo(inner, { x: dir * 70, opacity: 0 }, { x: 0, opacity: 1, duration: .2, ease: 'power3.out' }, '<.03')
      .to(inner, { x: dir * -12, duration: .62, ease: 'none' })
      .to(inner, { x: dir * -80, opacity: 0, duration: .18, ease: 'power2.in' })
      .to(band, { scaleY: 0, opacity: 0, duration: .15, ease: 'power2.in' }, '<.04');
  }

  // วงแสง + ป้ายลอยสั้นเหนือการ์ดที่กำลังสั่งใช้งานสกิล (อิงพิกัดจอ ไม่หายเมื่อกระดานวาดใหม่)
  function skillPulse(el, opts = {}) {
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    const host = make(`fx-skill-pulse${opts.ai ? ' is-ai' : ''}`, document.body);
    host.style.left = (r.left + r.width / 2) + 'px';
    host.style.top = (r.top + r.height / 2) + 'px';
    host.style.width = (r.width + 14) + 'px';
    host.style.height = (r.height + 14) + 'px';
    host.innerHTML = `<span class="fsp-ring"></span><span class="fsp-tag">${opts.label || '✨ สกิลทำงาน'}</span>`;
    setTimeout(() => host.remove(), 950);
  }

  // พลิกการ์ด 3D: เริ่มเห็นหลังการ์ด (หมุน 180° → 90°) แล้วถอดหลังออกตอนการ์ดตั้งฉาก หมุนต่อ 90° → 0° เห็นหน้าการ์ด
  // ไม่ต้องพึ่ง backface-visibility ของลูกทุกชั้น · ใช้ WAAPI กับ transform ของ el (จบแล้วคืน transform เดิมของ CSS)
  // opts: delay (วิ), lift (px), dur (วิ, ทั้งหมด) · reduced motion = ไม่ทำอะไร
  function flip(el, opts = {}) {
    if (!el || !el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
    const dur = (opts.dur || .46) * 1000, half = dur / 2, delay = (opts.delay || 0) * 1000, lift = opts.lift == null ? 10 : opts.lift;
    const back = make('fx-flip-back', el);
    const base = getComputedStyle(el).transform;
    const keep = base && base !== 'none' ? ' ' + base : '';
    const P = 'perspective(700px) ';
    const a1 = el.animate([
      { transform: `${P}translateY(0) rotateY(180deg) scale(.92)${keep}` },
      { transform: `${P}translateY(-${lift}px) rotateY(90deg) scale(1.04)${keep}` }
    ], { duration: half, delay, easing: 'cubic-bezier(.5, 0, .9, .6)', fill: 'backwards' });
    return a1.finished.then(() => {
      back.remove();
      return el.animate([
        { transform: `${P}translateY(-${lift}px) rotateY(90deg) scale(1.04)${keep}`, filter: 'brightness(1.9)' },
        { transform: `${P}translateY(0) rotateY(0deg) scale(1)${keep}`, filter: 'brightness(1)' }
      ], { duration: half * 1.25, easing: 'cubic-bezier(.2, .9, .3, 1.25)' }).finished;
    }).catch(() => back.remove());
  }

  window.BOFFX = { ease, seal, slam, shatter, beam, link, pop, touch, tapAt, sparks, impact, damage, flip, cutIn, skillPulse, pulseHitVignette };
})();
