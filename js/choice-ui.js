/* ============================================================================
   CHOICE UI (BOF v0.5) — โหลดหลัง game.js, vendor/gsap.min.js, ui-motion.js
   ห่อ showChoiceModal ของ game.js (ไม่แก้ตรรกะเกม) แล้วตกแต่งตามสถานการณ์:
   - ยืนยัน: ไอคอนใหญ่ในวงแหวน · ยืนยันการ์ด = รูปการ์ด + กล่องความสามารถ
   - ชนะ / แพ้: เต็มจอ ป้าย VICTORY / DEFEAT พร้อมเอฟเฟกต์
   - ปุ่ม: แปลงสีที่เกมส่งมาเป็นชุดสีของธีม
   ============================================================================ */
(function () {
  const orig = window.showChoiceModal;
  if (typeof orig !== 'function') return;
  const hasGsap = typeof gsap !== 'undefined';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || !hasGsap;
  const EMOJI = /^\s*(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*)\s*/u;
  // สีเดิมจาก game.js → ปุ่มตามธีม
  const BTN = { '#16a34a': 'primary', '#dc2626': 'danger', '#475569': 'ghost', '#3b82f6': 'ice', '#0284c7': 'ice', '#7c3aed': 'arcane', '#6366f1': 'arcane', '#d97706': 'amber' };
  let live = []; // tween/timeline ของหน้าต่างรอบปัจจุบัน

  function cleanup(modal) {
    live.forEach(t => t && t.kill && t.kill()); live = [];
    // แผงหน้าจบเกมห่อหัวข้อ/คำอธิบาย/ปุ่มของ game.js ไว้: แกะคืนก่อนลบ .um-x ไม่งั้นของเดิมหายไปด้วย
    modal.querySelectorAll('.um-end-panel').forEach(p => p.replaceWith(...p.childNodes));
    modal.querySelectorAll('.um-end-ico').forEach(n => n.remove());
    modal.querySelectorAll('.um-x').forEach(n => n.remove());
    document.querySelectorAll('.um-spark').forEach(n => n.remove());
    if (window.BOFParticles) window.BOFParticles.clear(); // กระดาษสีของฉากชนะไม่ค้างไปหน้าต่างถัดไป
    modal.classList.remove('um-choice', 'um-end', 'um-victory', 'um-defeat', 'um-tone-danger', 'um-tone-arcane', 'um-tone-auto', 'um-tone-act', 'um-tone-death', 'um-has-card-grid', 'is-peeking-field', 'um-card-confirm', 'um-card-monster', 'um-card-spell', 'um-card-arcane');
    const btnWrap = modal.querySelector('#choice-modal-buttons');
    if (btnWrap) btnWrap.classList.remove('um-btns-pair');
    const peekBtn = modal.querySelector('#choice-btn-peek-field');
    if (peekBtn) peekBtn.style.display = '';
    const peekBar = document.getElementById('bof-peek-floating-bar');
    if (peekBar) peekBar.style.display = 'none';
    const box = modal.querySelector('.modal-box');
    if (box && hasGsap) gsap.set([box, ...box.children, ...box.querySelectorAll('#choice-modal-buttons .btn')], { clearProps: 'transform,opacity' });
  }

  function themeButtons(modal) {
    modal.querySelectorAll('#choice-modal-buttons .btn').forEach((b, i) => {
      const raw = (b.style.background || '').trim();
      const hex = raw.startsWith('rgb') ? rgbToHex(raw) : raw.toLowerCase();
      const kind = BTN[hex] || (i === 0 ? 'primary' : 'ghost');
      b.classList.add('um-btn-' + kind);
      b.style.background = '';
    });
  }
  function rgbToHex(s) {
    const m = s.match(/\d+/g); if (!m) return s;
    return '#' + m.slice(0, 3).map(n => (+n).toString(16).padStart(2, '0')).join('');
  }

  function iconRing(glyph) {
    const ring = document.createElement('div'); ring.className = 'um-choice-icon um-x'; ring.setAttribute('aria-hidden', 'true');
    ring.innerHTML = `<span class="um-ico-glyph">${glyph}</span>`;
    return ring;
  }

  // ตราหน้าจบเกม: วงแหวนวาดเส้นเข้า + วงประหมุน + รัศมีแสง (ชนะ) / รอยร้าว (แพ้) · ลูกแรกคือแกนไอคอน (แอนิเมชันลอยใช้ firstChild)
  function endEmblem(victory) {
    const e = document.createElement('div');
    e.className = 'um-choice-icon um-emblem um-x ' + (victory ? 'is-win' : 'is-lose');
    e.setAttribute('aria-hidden', 'true');
    const ticks = [...Array(8)].map((_, i) => `<rect x="58" y="3" width="4" height="4" transform="rotate(${i * 45} 60 60) rotate(45 60 5)"/>`).join('');
    e.innerHTML = `<span class="em-core">${BOFIcon(victory ? 'crown' : 'skull')}</span>
      <svg class="em-ring" viewBox="0 0 120 120"><circle class="em-r1" cx="60" cy="60" r="55"/><circle class="em-r2" cx="60" cy="60" r="47"/><g class="em-ticks">${ticks}</g>
      ${victory ? '' : '<path class="em-crack" d="M72 14 L64 38 L74 50 L58 72 L66 84 L56 106"/>'}</svg>
      ${victory ? '<span class="em-rays"></span>' : ''}`;
    return e;
  }

  // แผงสรุปผล: ห่อหัวข้อ/คำอธิบาย/ปุ่ม · ดึงรางวัลเหรียญออกจากคำอธิบายมาเป็นตัวเลขนับขึ้น · สรุป 3 ค่า (เทิร์น, HP สองฝั่ง)
  function endPanel(modal, box, h2, desc, victory) {
    const btns = modal.querySelector('#choice-modal-buttons');
    const panel = document.createElement('div'); panel.className = 'um-end-panel';
    // ห่อพรีวิวการ์ด (ถ้ามี) ไปด้วย: ตอนแกะคืนลำดับเดิมจะได้เป็น หัวข้อ → คำอธิบาย → พรีวิว → ปุ่ม
    h2.before(panel); panel.append(h2, desc);
    const preview = modal.querySelector('#choice-modal-preview');
    if (preview) panel.append(preview);

    const m = desc.textContent.match(/\(?\s*ได้รับรางวัล[^+]*\+\s*(\d+)[^)]*\)?/);
    if (m) desc.textContent = desc.textContent.replace(m[0], '').trim();

    const gs = typeof gameState !== 'undefined' ? gameState : null;
    if (gs && gs.player && gs.ai) {
      const hp = s => Math.max(0, (s.leader && s.leader.hp) || 0);
      const stats = document.createElement('div'); stats.className = 'um-end-stats um-x';
      stats.innerHTML = [['เทิร์น', gs.turnCount || 1, ''], ['HP เรา', hp(gs.player) + '<small>/6</small>', 'is-me'], ['HP คู่แข่ง', hp(gs.ai) + '<small>/6</small>', 'is-foe']]
        .map(([k, v, c]) => `<div class="um-stat-tile ${c}"><b>${v}</b><span>${k}</span></div>`).join('');
      panel.append(stats);
    }
    if (m) {
      const rw = document.createElement('div'); rw.className = 'um-end-reward um-x';
      rw.innerHTML = `${BOFIcon('coin')}<b data-to="${m[1]}">+0</b><span>Coins</span>`;
      panel.append(rw);
      const b = rw.querySelector('b'), to = +m[1];
      if (reduce) b.textContent = '+' + to;
      else { const o = { v: 0 }; live.push(gsap.to(o, { v: to, duration: 1.1, delay: victory ? 1 : 1.2, ease: 'power2.out', onUpdate: () => { b.textContent = '+' + Math.round(o.v); } })); }
    }
    const extras = panel.querySelectorAll('.um-stat-tile, .um-end-reward');
    if (!reduce && extras.length) live.push(gsap.from(extras, { y: 14, scale: .9, opacity: 0, duration: .4, stagger: .08, delay: victory ? .7 : 1, ease: 'back.out(1.8)', clearProps: 'transform,opacity' }));
    if (!reduce) live.push(gsap.fromTo(panel, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: .5, delay: victory ? .45 : .7, ease: 'power3.out', clearProps: 'transform,opacity' }));
    if (btns) {
      panel.append(btns);
      // อีโมจิหน้าปุ่ม → ไอคอนเส้นของเกม
      btns.querySelectorAll('.btn').forEach(bt => {
        const ico = /🔄|เริ่มเล่นใหม่/.test(bt.textContent) ? 'rematch' : /🏠|ล็อบบี้/.test(bt.textContent) ? 'home' : '';
        if (!ico) return;
        const label = bt.textContent.replace(EMOJI, '').trim();
        bt.textContent = label;
        bt.insertAdjacentHTML('afterbegin', `<span class="um-end-ico">${BOFIcon(ico)}</span>`);
      });
    }
  }

  function findCard(title) {
    if (!title || typeof CARD_DATABASE === 'undefined' || !Array.isArray(CARD_DATABASE)) return null;
    const norm = s => String(s || '').trim().toLowerCase();

    // 1. "การ์ด: ชื่อ (Power: n) [เผ่า: x]"
    const m = title.match(/การ์ด:\s*(.+?)(?:\s*\(Power:[^)]*\))?(?:\s*\[เผ่า:[^\]]*\])?\s*$/i);
    if (m) {
      const targetName = norm(m[1]);
      const exact = CARD_DATABASE.find(c => c && norm(c.name) === targetName);
      if (exact) return exact;
    }

    const wantLeader = /ลีดเดอร์|leader|👑/i.test(title);
    const candidates = CARD_DATABASE
      .filter(c => c && c.name && (wantLeader || c.type !== 'Leader'))
      .slice()
      .sort((a, b) => b.name.length - a.name.length);

    // 2. ถ้าใน title มีเครื่องหมายคำพูด "ชื่อการ์ด"
    const quotedMatches = [...title.matchAll(/"([^"]+)"/g)];
    for (const qm of quotedMatches) {
      const qText = norm(qm[1]);
      const exact = candidates.find(c => norm(c.name) === qText);
      if (exact) return exact;
      const partial = candidates.find(c => qText.includes(norm(c.name)));
      if (partial) return partial;
    }

    // 3. ตรวจสอบชื่อการ์ดตรงๆ ใน title โดยเรียงตามความยาวชื่อมากไปน้อย
    const cleanTitle = norm(title);
    for (const c of candidates) {
      const cName = norm(c.name);
      if (cleanTitle.includes(cName)) return c;
    }

    return null;
  }

  function findCardInButtonLabel(label, btn = null) {
    if (!label) return null;
    const norm = s => String(s || '').trim().toLowerCase();
    const cleanLabel = norm(label);

    // ปุ่ม ยืนยัน / ยกเลิก ทั่วไป (เช่น ในหน้าต่างยืนยันการลงการ์ด) ไม่ใช่ตัวเลือกการ์ดในกริด
    if (/^✅?\s*ยืนยัน|^❌?\s*ยกเลิก/.test(cleanLabel) && !cleanLabel.includes('ทิ้ง')) return null;

    if (btn && btn._card) return btn._card;
    if (typeof CARD_DATABASE === 'undefined' || !Array.isArray(CARD_DATABASE)) return null;

    const candidates = CARD_DATABASE
      .filter(c => c && c.name && c.type !== 'Leader')
      .slice()
      .sort((a, b) => b.name.length - a.name.length);

    // 1. ตรวจสอบในเครื่องหมายคำพูดก่อน โดยจับคู่ชื่อที่ยาวที่สุดก่อน (ป้องกันกรณี dataset.cardId ระบุผิดไม่ตรงกับชื่อการ์ดในข้อความ)
    const quotedMatches = [...label.matchAll(/["“]([^"”]+)["”]/g)];
    for (const qm of quotedMatches) {
      const qText = norm(qm[1]);
      const exact = candidates.find(c => norm(c.name) === qText);
      if (exact) return exact;
      const partial = candidates.find(c => qText.includes(norm(c.name)));
      if (partial) return partial;
    }

    // หากปุ่มมี data-card-id ระบุตรงๆ ให้ใช้ถ้าไม่ขัดแย้งกับชื่อในเครื่องหมายคำพูด
    if (btn && btn.dataset && btn.dataset.cardId) {
      const exact = CARD_DATABASE.find(c => c.id === btn.dataset.cardId);
      if (exact) return exact;
    }

    // 2. ตรวจสอบชื่อการ์ดตรงๆ ในข้อความปุ่ม โดยเทียบจากการ์ดที่ชื่อยาวที่สุดก่อน
    for (const c of candidates) {
      const cName = norm(c.name);
      if (cleanLabel.includes(`"${cName}"`) || cleanLabel.includes(cName)) {
        return c;
      }
    }
    return null;
  }

  function escapeRe(s) {
    return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // แยกโซนต้นทางของการ์ดจากข้อความปุ่ม (รองรับทั้ง [ในนรก]/[บนสนาม]/[จากกอง] และข้อความ "จากกอง/จากนรก/จากมือ/(ช่อง X)")
  // ระวัง: จับเฉพาะคำบุพบทต้นทาง ไม่จับปลายทางอย่าง "ลงนรก" / "ขึ้นมือ" / "ไปมิติมืด"
  function extractZoneMeta(rawText) {
    const text = String(rawText || '').trim();
    const classify = (src, explicitSlot) => {
      const s = String(src || '').trim();
      const slotM = explicitSlot || s.match(/ช่อง(?:ที่)?\s*(\d+)/);
      const slotSuffix = slotM ? ` (ช่อง ${slotM[1]})` : '';
      if (/นรกอีกฝ่าย|ดรอปอีกฝ่าย|นรกฝ่ายตรงข้าม/.test(s)) {
        return { kind: 'opp-grave', groupKey: 'opp-grave', groupTitle: '💀 นรกอีกฝ่าย', badge: '💀 นรกอีกฝ่าย', short: 'นรกอีกฝ่าย' };
      }
      if (/นรก|ดรอป/.test(s)) {
        const isMine = /นรกเรา/.test(s);
        return { kind: 'grave', groupKey: 'grave', groupTitle: isMine ? '🪦 จากนรกเรา' : '🪦 จากนรก (Drop)', badge: isMine ? '🪦 นรกเรา' : '🪦 นรก', short: 'นรก' };
      }
      if (/กองการ์ด|กอง/.test(s)) {
        return { kind: 'deck', groupKey: 'deck', groupTitle: '📚 จากกองการ์ด', badge: '📚 กองการ์ด', short: 'กองการ์ด' };
      }
      if (/มือ/.test(s)) {
        return { kind: 'hand', groupKey: 'hand', groupTitle: '✋ จากบนมือ', badge: '✋ บนมือ', short: 'บนมือ' };
      }
      if (/สนาม|ช่อง/.test(s)) {
        return { kind: 'board', groupKey: 'board', groupTitle: '⚔️ จากสนาม', badge: `⚔️ สนาม${slotSuffix}`, short: `สนาม${slotSuffix}` };
      }
      if (/มิติมืด/.test(s)) {
        return { kind: 'void', groupKey: 'void', groupTitle: '🌌 จากมิติมืด', badge: '🌌 มิติมืด', short: 'มิติมืด' };
      }
      return null;
    };

    const br = text.match(/\[([^\]]+)\]/);
    if (br) {
      const meta = classify(br[1]);
      if (meta) return { ...meta, stripPattern: /\[[^\]]+\]/g };
    }

    const srcMatch = text.match(/จาก(?:ใน|บน)?(?:กองการ์ด|กองนรก|กอง|นรก(?:เรา|อีกฝ่าย)?|มือ|สนาม|มิติมืด)|(?:ใน(?:กองการ์ด|กองนรก|กอง|นรก|มิติมืด)|บน(?:มือ|สนาม(?:ของคุณ)?))/);
    if (srcMatch) {
      const slotM = text.match(/\(ช่อง(?:ที่)?\s*(\d+)\)/);
      const meta = classify(srcMatch[0], slotM);
      if (meta) return { ...meta, stripPattern: new RegExp(escapeRe(srcMatch[0]), 'g') };
    }

    const slotOnly = text.match(/\(ช่อง(?:ที่)?\s*(\d+)\)/);
    if (slotOnly) {
      const meta = classify(slotOnly[0], slotOnly);
      if (meta) return { ...meta, stripPattern: /\(ช่อง(?:ที่)?\s*\d+\)/g };
    }

    return null;
  }

  function stripCardNameFromCaption(label, cardName, zoneMeta = null) {
    const escName = escapeRe(cardName);
    let s = String(label || '')
      .replace(/\[[^\]]+\]/g, '')
      .replace(new RegExp(`["“]${escName}["”]`, 'gi'), '')
      .replace(new RegExp(escName, 'gi'), '')
      .replace(/\(\s*Power\s*\d+\s*\)/gi, '')
      .replace(/\(\s*พลัง\s*\d+\s*\)/gi, '')
      .replace(/\(\s*พร้อมสับกอง\s*\)|\(\s*สับกอง\s*\)/g, '')
      .replace(/\s*->\s*อัญเชิญ\s*["“][^"”]+["”]!?/g, '')
      .replace(/^\s*[:：-]+\s*/, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (zoneMeta && zoneMeta.stripPattern) {
      s = s.replace(zoneMeta.stripPattern, '').replace(/\s{2,}/g, ' ').trim();
    }
    // กรณีปุ่มร่ายการ์ดที่มีคำอธิบายยาวหลัง ":" (เช่น "🚂 ร่าย : ทิ้งการ์ด 1 ใบ...") ให้ตัดเหลือคำสั่งสั้นคมชัด (รายละเอียดเต็มดูได้จากการชี้การ์ด)
    const longColon = s.match(/^([^:：]{1,22})\s*[:：]\s*(.+)$/);
    if (longColon && longColon[2].length > 18) {
      s = longColon[1].trim();
      if (/^(?:\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*\s*)?ร่าย$/u.test(s)) s += 'การ์ดนี้';
    }
    // แก้ช่องว่างค้างหลังลบชื่อการ์ด/โซนออก เช่น "นำ ขึ้นมือ" -> "นำขึ้นมือ", "ส่ง ไปมิติมืด" -> "ส่งไปมิติมืด"
    s = s
      .replace(/นำ\s+(กลับขึ้นมือ|ขึ้นมือ|เข้ามิติมืด|ลงนรก|กลับเข้ากอง)/g, 'นำ$1')
      .replace(/(?:เลือก\s+)?(ทำลาย|ทิ้ง|อัญเชิญ|คอล|ส่ง|เรียก|ดึง)\s+(ลงสนาม|ลงนรก|ไปมิติมืด|เข้ามิติมืด|ขึ้นมือ|ใบนี้)/g, '$1$2')
      .replace(/\s*[:：]\s*$/, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    return s || 'เลือกใบนี้';
  }

  function convertCardButtonsToGrid(modal) {
    const container = modal.querySelector('#choice-modal-buttons');
    if (!container) return;
    const buttons = [...container.querySelectorAll('.btn')];
    const matched = buttons.map(btn => ({ btn, card: (btn._card || findCardInButtonLabel(btn.textContent || '', btn)) }));
    const cardEntries = matched.filter(x => x.card);
    if (cardEntries.length === 0) return;

    modal.classList.add('um-has-card-grid');
    const grid = document.createElement('div');
    grid.className = 'um-card-pick-grid um-x';
    container.parentNode.insertBefore(grid, container);

    const titleEl = modal.querySelector('#choice-modal-title');
    const modalTitle = titleEl ? (titleEl.textContent || '') : '';
    const isDiscard = /ทิ้ง/.test(modalTitle);

    let selectedEntry = null;

    // ปุ่มยืนยัน (Confirm Button) ด้านล่าง
    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = `btn um-x ${isDiscard ? 'um-btn-danger' : 'um-btn-primary'}`;
    confirmBtn.id = 'um-card-confirm-btn';
    confirmBtn.textContent = isDiscard ? '✅ ยืนยันการทิ้ง' : '✅ ยืนยัน';
    confirmBtn.disabled = true;
    confirmBtn.style.opacity = '0.45';
    confirmBtn.style.cursor = 'not-allowed';
    confirmBtn.onclick = () => {
      if (selectedEntry && !selectedEntry.btn.disabled) {
        selectedEntry.btn.click();
      }
    };

    const owner = (typeof gameState !== 'undefined' && gameState) ? gameState.player : null;
    const enriched = cardEntries.map(({ btn, card }) => {
      const rawText = (btn.textContent || '').trim();
      const zoneMeta = extractZoneMeta(rawText);
      const actionCaption = stripCardNameFromCaption(rawText, card.name, zoneMeta);
      return { btn, card, rawText, zoneMeta, actionCaption };
    });

    // ถ้ามีตัวเลือกมาจาก 2 โซนขึ้นไป (เช่น สนาม vs นรก, กองการ์ด vs นรก, มือ vs นรก) → แบ่งกล่องแยกฝั่งตามโซนให้เห็นชัดทันที!
    const distinctZoneKeys = [...new Set(enriched.map(e => e.zoneMeta ? e.zoneMeta.groupKey : null).filter(Boolean))];
    const shouldGroupByZone = distinctZoneKeys.length >= 2;
    const groupOrder = ['board', 'hand', 'grave', 'deck', 'void', 'opp-grave'];
    const groupContainers = new Map();

    if (shouldGroupByZone) {
      grid.classList.add('is-zone-grouped');
      const orderedKeys = [...distinctZoneKeys].sort((a, b) => {
        const ia = groupOrder.indexOf(a), ib = groupOrder.indexOf(b);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });
      orderedKeys.forEach(gk => {
        const sample = enriched.find(e => e.zoneMeta && e.zoneMeta.groupKey === gk);
        const count = enriched.filter(e => e.zoneMeta && e.zoneMeta.groupKey === gk).length;
        const sec = document.createElement('section');
        sec.className = `um-zone-group is-zone-${sample.zoneMeta.kind}`;
        sec.innerHTML = `<div class="um-zone-group-head"><span>${sample.zoneMeta.groupTitle}</span><b>${count} ใบ</b></div><div class="um-zone-group-cards"></div>`;
        grid.appendChild(sec);
        groupContainers.set(gk, sec.querySelector('.um-zone-group-cards'));
      });
      if (enriched.some(e => !e.zoneMeta)) {
        const sec = document.createElement('section');
        sec.className = 'um-zone-group is-zone-other';
        sec.innerHTML = `<div class="um-zone-group-head"><span>อื่น ๆ</span></div><div class="um-zone-group-cards"></div>`;
        grid.appendChild(sec);
        groupContainers.set('_other', sec.querySelector('.um-zone-group-cards'));
      }
    }

    enriched.forEach(({ btn, card, rawText, zoneMeta, actionCaption }, idx) => {
      const item = document.createElement('div');
      item.className = 'um-card-pick-item' + (btn.disabled ? ' is-disabled' : '') + (zoneMeta ? ` has-zone is-zone-${zoneMeta.kind}` : '');
      item.dataset.cardKey = card.uid || card.id || card.name || '';
      if (zoneMeta) item.dataset.zone = zoneMeta.kind;
      item.title = rawText;

      if (zoneMeta) {
        const zBadge = document.createElement('span');
        zBadge.className = `um-pick-zone-badge is-zone-${zoneMeta.kind}`;
        zBadge.textContent = zoneMeta.badge;
        item.appendChild(zBadge);
      }

      let cardEl;
      if (typeof window.createCardElement === 'function') {
        cardEl = window.createCardElement(card, owner);
      } else {
        cardEl = document.createElement('div');
        cardEl.className = `card ${card.type}`;
        cardEl.innerHTML = `<div class="card-art"><img src="${card.image}" alt="${card.name}"></div><div class="card-name">${card.name}</div>`;
      }

      const cap = document.createElement('span');
      cap.className = 'um-pick-caption';
      cap.textContent = actionCaption;

      item.appendChild(cardEl);
      item.appendChild(cap);

      if (!btn.disabled) {
        item.addEventListener('click', (e) => {
          if (e.target.closest('.holo-info-btn')) return;
          if (typeof hideCardTooltip === 'function') hideCardTooltip();

          // สลับเลือกการ์ดนี้
          grid.querySelectorAll('.um-card-pick-item.is-selected').forEach(el => el.classList.remove('is-selected'));
          item.classList.add('is-selected');
          selectedEntry = { btn, card, zoneMeta };

          // เปิดการใช้งานปุ่มยืนยัน (ระบุโซนต้นทางด้วยถ้ามี เพื่อกันกดผิดฝั่ง)
          const zoneSuffix = zoneMeta ? ` (${zoneMeta.badge})` : '';
          confirmBtn.disabled = false;
          confirmBtn.style.opacity = '1';
          confirmBtn.style.cursor = 'pointer';
          confirmBtn.textContent = isDiscard
            ? `✅ ยืนยันการทิ้ง "${card.name}"${zoneSuffix}`
            : `✅ ยืนยัน "${card.name}"${zoneSuffix}`;
        });

        item.addEventListener('dblclick', (e) => {
          if (e.target.closest('.holo-info-btn')) return;
          if (typeof hideCardTooltip === 'function') hideCardTooltip();
          if (!btn.disabled) btn.click();
        });
      }

      btn.style.display = 'none';
      btn._umItem = item; // ตัวชี้เป้าโหมดฝึกใช้ชี้รูปการ์ดแทนปุ่มที่ถูกซ่อน
      const targetParent = shouldGroupByZone
        ? (groupContainers.get(zoneMeta ? zoneMeta.groupKey : '_other') || grid)
        : grid;
      targetParent.appendChild(item);

      if (!reduce) {
        live.push(gsap.from(item, {
          y: 18,
          scale: 0.92,
          opacity: 0,
          duration: 0.32,
          delay: 0.06 + idx * 0.045,
          ease: 'back.out(1.6)',
          clearProps: 'transform,opacity'
        }));
      }
    });

    // เพิ่มปุ่มยืนยันไว้ที่ปุ่มแรกของกล่องตัวเลือก
    container.prepend(confirmBtn);

    // ตรวจสอบว่ามีปุ่มยกเลิก/ข้าม อยู่แล้วหรือไม่ ถ้าไม่มีให้สร้างปุ่มยกเลิกสำหรับล้างการเลือก
    const otherEntries = matched.filter(x => !x.card);
    if (otherEntries.length === 0) {
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn um-btn-ghost um-x';
      cancelBtn.textContent = '❌ ยกเลิกการเลือก';
      cancelBtn.onclick = () => {
        if (selectedEntry) {
          grid.querySelectorAll('.um-card-pick-item.is-selected').forEach(el => el.classList.remove('is-selected'));
          selectedEntry = null;
          confirmBtn.disabled = true;
          confirmBtn.style.opacity = '0.45';
          confirmBtn.style.cursor = 'not-allowed';
          confirmBtn.textContent = isDiscard ? '✅ ยืนยันการทิ้ง' : '✅ ยืนยัน';
        }
      };
      container.appendChild(cancelBtn);
    }

    const visibleBtns = [...container.querySelectorAll('.btn')].filter(b => b.style.display !== 'none');
    if (visibleBtns.length === 2) container.classList.add('um-btns-pair');

    if (typeof window.HoloTilt !== 'undefined' && window.HoloTilt && typeof window.HoloTilt.bind === 'function') {
      window.HoloTilt.bind(grid, 10);
    }
  }

  const CT = () => window.BOFCardText || {
    esc: s => String(s || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])),
    typeLabel: t => t || '',
    toneOf: c => (c && c.type === 'NormalSpell') ? 'spell' : 'monster',
    classifyKeyword: () => '',
    parseModalTitle: t => ({ kw: '', kwCls: '', main: String(t || ''), sub: '' }),
    formatAbilityHTML: raw => `<div class="um-ab-line"><span class="um-ab-txt">${String(raw || '—')}</span></div>`,
    formatPromptHTML: raw => String(raw || '')
  };

  function toneClassForKw(kwCls) {
    if (kwCls === 'is-auto') return 'um-tone-auto';
    if (kwCls === 'is-cont') return 'um-tone-danger';
    if (kwCls === 'is-act') return 'um-tone-act';
    if (kwCls === 'is-death') return 'um-tone-death';
    if (kwCls === 'is-spell') return 'um-tone-arcane';
    return '';
  }

  function cardConfirmMeta(card, question, title, parsedTitle) {
    const q = String(question || '') + ' ' + String(title || '');
    if (parsedTitle && parsedTitle.kw && parsedTitle.kwCls) {
      const ctaMap = {
        'is-auto': '⚡ ยืนยัน · ใช้สกิลออโต้',
        'is-cont': '✅ ยืนยัน',
        'is-act': '⚡ ยืนยัน · สั่งใช้งานสกิล',
        'is-death': '💥 ยืนยัน · ใช้สกิลคำสั่งเสีย',
        'is-spell': '🛡️ ยืนยัน · ร่ายเวทมนตร์'
      };
      return { kicker: parsedTitle.kw, kwCls: parsedTitle.kwCls, cta: ctaMap[parsedTitle.kwCls] || '✅ ยืนยัน' };
    }
    if (/อัญเชิญ|ลงสนาม|คอล|วางทับ/.test(q) && /ยืนยัน/.test(q)) return { kicker: '⚔️ อัญเชิญยูนิต', kwCls: '', cta: '⚔️ ยืนยัน · อัญเชิญลงสนาม' };
    if (/แลนด์สเปล/.test(q) || card.type === 'LandSpell') return { kicker: 'แลนด์สเปล', kwCls: 'is-spell', cta: '🌌 ยืนยัน · เปิดแลนด์สเปล' };
    if (/รีแอค|สวนกลับ/.test(q) || card.type === 'ReactionSpell') return { kicker: 'เวทมนตร์รีแอคชั่น', kwCls: 'is-spell', cta: '🛡️ ยืนยัน · ร่ายเวทรีแอค' };
    if (/คำสั่งเสีย|เมื่อถูกทำลาย/.test(q)) return { kicker: 'คำสั่งเสีย', kwCls: 'is-death', cta: '💥 ยืนยัน · ใช้สกิล' };
    if (/ออโต้/.test(q)) return { kicker: 'ออโต้', kwCls: 'is-auto', cta: '⚡ ยืนยัน · ใช้สกิล' };
    if (/ต่อเนื่อง/.test(q)) return { kicker: 'ต่อเนื่อง', kwCls: 'is-cont', cta: '✅ ยืนยัน' };
    if (/เงื่อนไขสกิล/.test(q)) return { kicker: 'เงื่อนไขสกิล', kwCls: 'is-spell', cta: '⚡ ยืนยัน · ใช้สกิล' };
    if (/ในนรก|จากนรก/.test(q)) return { kicker: 'สั่งใช้งานในนรก', kwCls: 'is-act', cta: '⚡ ยืนยัน · ใช้สกิล' };
    if (/จากบนมือ/.test(q)) return { kicker: 'สั่งใช้งานจากบนมือ', kwCls: 'is-act', cta: '⚡ ยืนยัน · ใช้สกิล' };
    if (/ลีดเดอร์|Leader/i.test(q) || card.type === 'Leader') return { kicker: 'สั่งใช้งาน · สกิลลีดเดอร์', kwCls: 'is-act', cta: '👑 ยืนยัน · ใช้สกิลลีดเดอร์' };
    if (/ร่าย|เวท/.test(q) || card.type === 'NormalSpell') return { kicker: 'เวทมนตร์', kwCls: 'is-spell', cta: '✨ ยืนยัน · ร่ายเวทมนตร์' };
    if (/สกิล|สั่งใช้งาน|ความสามารถ|->|ลดพลัง|เพิ่มพลัง|ทำลาย|จั่ว|ทิ้งการ์ด/.test(q)) return { kicker: 'สั่งใช้งาน', kwCls: 'is-act', cta: '⚡ ยืนยัน · ใช้สกิล' };
    return { kicker: '🃏 ยืนยันการใช้งานการ์ด', kwCls: '', cta: '✅ ยืนยัน' };
  }

  function buildTargetCardBar(targetCard, ct, tagText, skillHint) {
    const bar = document.createElement('div');
    bar.className = 'um-target-card-bar um-x';
    const typeTxt = ct.typeLabel(targetCard.type);
    const statChip = targetCard.type === 'Monster'
      ? `<span class="um-stat">⚔ ${targetCard.power}</span>`
      : (typeTxt ? `<span class="um-meta-chip is-type">${ct.esc(typeTxt)}</span>` : '');
    const rawAb = typeof getCardDescription === 'function' ? getCardDescription(targetCard) : (targetCard.desc || '');
    const hintCtx = (skillHint && skillHint.context) ? skillHint.context : '';
    const hintKw = (skillHint && skillHint.kwCls) ? skillHint.kwCls : '';
    const ab = ct.filterTriggeredAbility ? ct.filterTriggeredAbility(rawAb, hintCtx, hintKw) : rawAb;
    bar.innerHTML = `
      <img src="${ct.esc(targetCard.image || '')}" alt="${ct.esc(targetCard.name || '')}" decoding="async">
      <div class="um-target-card-info">
        <span class="um-target-card-tag">${ct.esc(tagText || '🎯 การ์ดเป้าหมาย / การ์ดที่กำลังทำงาน')}</span>
        <div class="um-target-card-name"><span>${ct.esc(targetCard.name || '')}</span>${statChip}</div>
        <div class="um-target-card-ab um-ability-body">${ct.formatAbilityHTML(ab)}</div>
      </div>
    `;
    return bar;
  }

  // ---------- ตกแต่ง ----------
  function decorate(title, description, extra) {
    const modal = document.getElementById('custom-choice-modal'); if (!modal) return;
    cleanup(modal);
    const box = modal.querySelector('.modal-box');
    const h2 = modal.querySelector('#choice-modal-title'), desc = modal.querySelector('#choice-modal-desc');
    const em = title.match(EMOJI);
    const glyph = em ? em[1] : '';
    const text = em ? title.slice(em[0].length) : title;
    const victory = /ชนะ/.test(title) && !/ยืนยัน/.test(title);
    const defeat = /พ่ายแพ้|ยอมแพ้/.test(title) && !/ยืนยัน/.test(title);
    themeButtons(modal);

    if (victory || defeat) {
      const peekBtn = modal.querySelector('#choice-btn-peek-field');
      if (peekBtn) peekBtn.style.display = 'none';
      modal.classList.add('um-end', victory ? 'um-victory' : 'um-defeat');
      const ring = window.BOFIcon ? endEmblem(victory) : iconRing(glyph || (victory ? '🏆' : '💀'));
      const word = document.createElement('span'); word.className = 'um-end-word um-x';
      const W = victory ? 'VICTORY' : 'DEFEAT';
      word.innerHTML = [...W].map(c => `<span class="um-end-char">${c}</span>`).join('');
      word.setAttribute('aria-label', W);
      h2.textContent = text;
      box.insertBefore(word, h2); box.insertBefore(ring, word);
      if (window.BOFIcon) endPanel(modal, box, h2, desc, victory);
      const glow = document.createElement('div'); glow.className = 'um-end-glow um-x'; glow.style.top = (word.offsetTop + 10) + 'px'; box.insertBefore(glow, ring);
      if (victory) { const burst = document.createElement('div'); burst.className = 'um-burst um-x'; box.prepend(burst); }
      else { const vig = document.createElement('div'); vig.className = 'um-vignette um-x'; modal.prepend(vig); }
      if (!reduce) (victory ? animateVictory : animateDefeat)(modal, box, ring, word);
      return;
    }

    modal.classList.add('um-choice');
    const ct = CT();
    const parsedTitle = ct.parseModalTitle ? ct.parseModalTitle(text) : { kw: '', kwCls: '', main: text, sub: '' };
    const isConfirmModal = /ยืนยันการใช้งานการ์ด|ยืนยันการยอมแพ้/.test(title);
    const container = modal.querySelector('#choice-modal-buttons');
    const buttons = container ? [...container.querySelectorAll('.btn')] : [];
    const btnCards = isConfirmModal ? [] : buttons.map(btn => ({ btn, card: (btn._card || findCardInButtonLabel(btn.textContent || '', btn)) })).filter(x => x.card);
    const cardBtnCount = btnCards.length;
    const isExplicitPick = /เลือก(?:การ์ด|ยูนิท|ยูนิต|เป้าหมาย|วัตถุดิบ|ช่อง|ทำลาย|เวทมนตร์|จาก|ใบที่|ใบนี้|\s+\d+)|คลิกรูปการ์ด|วางทับ/.test(title + ' ' + description);
    const titleCard = findCard(title);
    const isDeclineBtn = b => /^❌?\s*(?:ไม่ใช้|ไม่สั่ง|ไม่นำ|ยกเลิก|ข้าม|ปิดหน้าต่าง)/.test((b.textContent || '').trim());
    // กรณีป๊อปอัปตอบโต้/สกิลที่มีการ์ดให้กดใช้แค่ 1 ใบ + ปุ่มไม่ใช้ (เช่น POM POM ตอนอีกฝ่ายโจมตี) -> ใช้การ์ดคอนเฟิร์มแบบใหม่เต็มตา ไม่ต้องคลิก 2 ต่อ
    const isSingleCardReaction = !isConfirmModal && !isExplicitPick && !titleCard && buttons.length === 2 && cardBtnCount === 1 && buttons.some(isDeclineBtn);
    const singleOptionEntry = isSingleCardReaction ? btnCards[0] : null;
    const isYesNoSkillConfirm = !isExplicitPick && (Boolean(titleCard) || isSingleCardReaction) && buttons.length === 2 && buttons.some(isDeclineBtn);
    const hasCardButtons = !isConfirmModal && !isYesNoSkillConfirm && (cardBtnCount >= 2 || (cardBtnCount >= 1 && isExplicitPick) || (cardBtnCount >= 1 && !titleCard));
    const isSelectionModal = !isConfirmModal && !isYesNoSkillConfirm && (hasCardButtons || isExplicitPick);
    const card = isSelectionModal ? null : (titleCard || (singleOptionEntry ? singleOptionEntry.card : null));

    if (parsedTitle.kwCls) {
      const kTone = toneClassForKw(parsedTitle.kwCls);
      if (kTone) modal.classList.add(kTone);
    } else if (/ยอมแพ้|ทำลาย|ทิ้ง/.test(title)) modal.classList.add('um-tone-danger');
    else if (/⚡|สกิล|ความสามารถ/.test(title)) modal.classList.add('um-tone-arcane');

    let ring = null;
    if (card) {
      const tone = ct.toneOf(card);
      const toneCls = tone === 'spell' ? 'um-card-spell'
        : tone === 'arcane' ? 'um-card-arcane' : 'um-card-monster';
      modal.classList.add('um-card-confirm', toneCls);

      // แยก "📜 ความสามารถ:" ออกจากคำถาม (ถ้าสกิลป๊อปอัปไม่ได้แนบมา ให้ดึงจากตัวการ์ดจริงทันที จะไม่ขึ้นว่าง)
      const [rawQuestion, explicitAbility] = description.split(/\n*📜\s*ความสามารถ:\s*\n?/);
      const qClean = (rawQuestion || '').trim();
      const fullAbility = (explicitAbility && explicitAbility.trim())
        ? explicitAbility.trim()
        : (typeof getCardDescription === 'function' ? getCardDescription(card) : (card.desc || ''));
      const primaryBtnEl = singleOptionEntry ? singleOptionEntry.btn : buttons[0];
      const primaryBtnRaw = primaryBtnEl ? (primaryBtnEl.textContent || '') : '';
      const meta = cardConfirmMeta(card, `${qClean} ${primaryBtnRaw}`, text, parsedTitle);
      if (meta.kwCls) {
        const kTone = toneClassForKw(meta.kwCls);
        if (kTone) modal.classList.add(kTone);
      }

      // ถ้าเป็นหน้าต่างสกิลที่เด้งทำงาน (ไม่ใช่ตอนลงการ์ด/ร่ายเวทปกติจากมือ) ให้คัดแสดงเฉพาะบรรทัดสกิลที่กำลังเกิดจริง
      const isSummonOrNormalPlay = /ยืนยันการใช้งานการ์ด/.test(title) && /อัญเชิญ|ลงสนาม|คอล|วางทับ|ใช้งานการ์ดเวทมนตร์|ร่ายเวท|ส่งสายลับ/.test(qClean);
      const filteredAbility = (!isSummonOrNormalPlay && ct.filterTriggeredAbility)
        ? ct.filterTriggeredAbility(fullAbility, `${text} ${qClean} ${primaryBtnRaw}`, meta.kwCls)
        : fullAbility;
      const isAbilityTrimmed = filteredAbility.trim() !== fullAbility.trim();

      const kickerRow = document.createElement('div');
      kickerRow.className = 'um-kicker-row um-x';
      const kicker = document.createElement('span');
      kicker.className = 'um-card-kicker' + (meta.kwCls ? ' ' + meta.kwCls : '');
      kicker.textContent = meta.kicker;
      kickerRow.appendChild(kicker);
      const subBadgeText = isSingleCardReaction
        ? (/โจมตี/.test(text) ? '⚡ ตอบโต้การโจมตี' : text)
        : (parsedTitle.sub && !isConfirmModal && !parsedTitle.sub.toLowerCase().includes(card.name.toLowerCase()) ? parsedTitle.sub : '');
      if (subBadgeText) {
        const subPill = document.createElement('span');
        subPill.className = 'um-card-sub';
        subPill.textContent = subBadgeText;
        kickerRow.appendChild(subPill);
      }
      h2.before(kickerRow);

      h2.textContent = card.name;

      const shortQ = qClean.replace(/^คุณต้องการ\s*/, '').replace(/\s*ใช่หรือไม่\??$/, '').trim();
      desc.innerHTML = ct.formatPromptHTML(shortQ || qClean);
      desc.style.display = (shortQ || qClean) ? '' : 'none';

      if (/^ยืนยันการใช้งานการ์ด|^ยืนยันการใช้การ์ด/i.test(text) && buttons.length === 2) {
        const primaryBtn = buttons[0];
        const cancelBtn = buttons[1];
        if (/^✅?\s*ยืนยัน\s*\(/.test(primaryBtn.textContent || '')) {
          primaryBtn.textContent = (window.isMobileUI && window.isMobileUI()) ? '✅ ยืนยัน' : meta.cta;
        }
        if (/^❌?\s*ยกเลิก$/.test((cancelBtn.textContent || '').trim())) {
          cancelBtn.textContent = 'ยกเลิก';
        }
      } else if (isSingleCardReaction && singleOptionEntry) {
        // ปุ่มตอบโต้สกิลเดี่ยว (เช่น POM POM): ตัดคำอธิบายยาวหลัง ":" ออกให้ปุ่มคมชัด (ยังคงชื่อการ์ดไว้เพื่อให้โหมดฝึกหาเจอ)
        const colonIdx = primaryBtnRaw.indexOf(':');
        if (colonIdx > 0 && primaryBtnRaw.length > 36) {
          const shortBtn = primaryBtnRaw.slice(0, colonIdx).trim();
          if (shortBtn.toLowerCase().includes(card.name.toLowerCase())) {
            singleOptionEntry.btn.textContent = shortBtn;
          }
        }
      }

      const row = document.createElement('div'); row.className = 'um-card-row um-x';
      const artWrap = document.createElement('div'); artWrap.className = 'um-card-art-wrap';
      const img = document.createElement('img'); img.src = card.image; img.alt = card.name; img.decoding = 'async';
      artWrap.appendChild(img);

      const ab = document.createElement('div'); ab.className = 'um-ability';
      const chips = [];
      if (card.type === 'Monster') chips.push(`<span class="um-stat">⚔ พลังโจมตี ${card.power}</span>`);
      else if (card.type === 'Leader') chips.push(`<span class="um-stat is-hp">👑 HP ${card.maxHp || 6}</span>`);
      const typeTxt = ct.typeLabel(card.type);
      if (typeTxt) chips.push(`<span class="um-meta-chip is-type">${ct.esc(typeTxt)}</span>`);
      if (card.tribe) chips.push(`<span class="um-meta-chip is-tribe">เผ่า ${ct.esc(card.tribe)}</span>`);
      if (card.rarity) chips.push(`<span class="um-meta-chip is-rar rar-${ct.esc(card.rarity)}">${ct.esc(card.rarity)}</span>`);
      if (chips.length) ab.insertAdjacentHTML('beforeend', `<div class="um-meta-chips">${chips.join('')}</div>`);

      const lab = document.createElement('span'); lab.className = 'um-ability-label'; lab.textContent = isAbilityTrimmed ? 'ความสามารถที่ทำงาน' : 'ความสามารถการ์ด';
      const body = document.createElement('div'); body.className = 'um-ability-body';
      body.innerHTML = ct.formatAbilityHTML(filteredAbility);
      ab.append(lab, body);

      row.append(artWrap, ab);
      desc.after(row);

      // ซ่อน #choice-modal-preview ดิบของ game.js เพื่อไม่ให้ขึ้นซ้ำ และแสดงการ์ดเป้าหมาย/การ์ดฝ่ายตรงข้ามอย่างสวยงามแทน
      const gamePreview = modal.querySelector('#choice-modal-preview');
      if (gamePreview) gamePreview.style.display = 'none';
      const previewCards = extra && Array.isArray(extra.previewCards) ? extra.previewCards : [];
      const targetCards = previewCards.filter(pc => pc && pc.id !== card.id && pc.name !== card.name);
      // กรณีตอบโต้การโจมตีเดี่ยว (เช่น POM POM) และ game.js ไม่ได้ส่ง previewCards: ดึงการ์ดผู้โจมตีจากคำถามมาโชว์
      let targetTag = '🎯 การ์ดเป้าหมาย / การ์ดที่กำลังทำงาน';
      let targetSkillHint = (extra && extra.targetSkillHint) ? extra.targetSkillHint : null;
      if (targetCards.length === 0 && isSingleCardReaction && /โจมตี/.test(qClean)) {
        const atkMatch = qClean.match(/["“]([^"”]+)["”]\s*(?:\(Power[^)]*\))?\s*กำลังโจมตี/);
        if (atkMatch) {
          const atkCard = findCard(`"${atkMatch[1]}"`);
          if (atkCard && atkCard.id !== card.id) {
            targetCards.push(atkCard);
            targetTag = '⚔️ การ์ดที่กำลังโจมตีเข้ามา';
            targetSkillHint = { context: 'โจมตี ทำลายยูนิทสำเร็จ ลีดเดอร์ สแตร์น สแตนด์', kwCls: 'is-auto' };
          }
        }
      }
      let insertAfterEl = row;
      targetCards.forEach(tc => {
        const bar = buildTargetCardBar(tc, ct, targetTag, targetSkillHint);
        insertAfterEl.after(bar);
        insertAfterEl = bar;
      });

      if (!reduce) live.push(gsap.from(row.children, { x: i => (i ? 18 : -18), opacity: 0, duration: .34, stagger: .06, delay: .06, ease: 'power3.out' }));
    } else {
      // หน้าต่างเลือกการ์ด / สกิลเลือกเป้าหมาย / ยืนยันทั่วไป: ใช้หัวข้อสไตล์ใหม่ (ป้ายคีย์เวิร์ดแยกสี + ชื่อ + ป้ายย่อย) แทนวงกลมอีโมจิเก่า
      const kickerRow = document.createElement('div');
      kickerRow.className = 'um-kicker-row um-x';
      if (parsedTitle.kw) {
        const kwPill = document.createElement('span');
        kwPill.className = 'um-card-kicker' + (parsedTitle.kwCls ? ' ' + parsedTitle.kwCls : '');
        kwPill.textContent = parsedTitle.kw;
        kickerRow.appendChild(kwPill);
      } else if (titleCard && (titleCard.type === 'NormalSpell' || titleCard.type === 'ReactionSpell' || titleCard.type === 'LandSpell')) {
        modal.classList.add('um-tone-arcane');
        const pill = document.createElement('span');
        pill.className = 'um-card-kicker is-spell';
        pill.textContent = ct.typeLabel(titleCard.type) || 'เวทมนตร์';
        kickerRow.appendChild(pill);
      } else {
        const fallbackLabel = /ยอมแพ้/.test(text) ? '🏳️ ยืนยันการตัดสินใจ'
          : /โจมตี/.test(text) ? '⚡ ตอบโต้การโจมตี'
          : /วางทับ/.test(text) ? '🔄 วางทับยูนิต'
          : isExplicitPick ? '🃏 เลือกการ์ดเป้าหมาย'
          : (glyph ? `${glyph} แจ้งเตือนสกิล` : '⚡ สกิลการ์ด');
        const pill = document.createElement('span');
        pill.className = 'um-card-kicker';
        pill.textContent = fallbackLabel;
        kickerRow.appendChild(pill);
      }
      if (parsedTitle.sub) {
        const subPill = document.createElement('span');
        subPill.className = 'um-card-sub';
        subPill.textContent = parsedTitle.sub;
        kickerRow.appendChild(subPill);
      }
      h2.before(kickerRow);
      h2.textContent = parsedTitle.main || text;

      // หากเป็นหน้าต่างค้นหา/เลือกการ์ดหรือสกิลถาม ให้จัดข้อความให้อ่านง่ายด้วยสไตล์เดียวกัน
      const [questionOnly] = description.split(/\n*📜\s*ความสามารถ:\s*\n?/);
      const qDisplay = (questionOnly || '').trim().replace(/\s*[:：]\s*$/, '');
      desc.style.display = qDisplay ? '' : 'none';
      desc.innerHTML = ct.formatPromptHTML(qDisplay);
      convertCardButtonsToGrid(modal);
    }
    if (!reduce) animateConfirm(box, ring, glyph);
  }

  // ---------- แอนิเมชัน ----------
  function animateConfirm(box, ring, glyph) {
    live.push(gsap.fromTo(box, { scale: .92, opacity: 0, y: 10 }, { scale: 1, opacity: 1, y: 0, duration: .3, ease: 'back.out(1.6)' }));
    if (!ring) return;
    const g = ring.firstChild;
    live.push(gsap.fromTo(ring, { scale: 0, rotation: -25 }, { scale: 1, rotation: 0, duration: .5, delay: .05, ease: 'back.out(2.2)' }));
    // ลูปตามไอคอน: ธงโบก · กะโหลกหายใจ · อื่น ๆ ลอยขึ้นลง
    if (/🏳|🚩|🏴/.test(glyph)) live.push(gsap.to(g, { rotation: 10, transformOrigin: '20% 90%', duration: .7, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: .5 }));
    else if (/💀|☠/.test(glyph)) live.push(gsap.to(g, { scale: 1.08, duration: 1.2, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: .5 }));
    else live.push(gsap.to(g, { y: -4, duration: 1.4, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: .5 }));
  }
  function animateVictory(modal, box, ring, word) {
    const burst = box.querySelector('.um-burst');
    const tl = gsap.timeline();
    tl.fromTo(burst, { scale: .2, opacity: 0 }, { scale: 1.6, opacity: 1, duration: .45, ease: 'power2.out' }, 0)
      .to(burst, { opacity: 0, duration: .9, ease: 'power1.in' }, .45)
      .fromTo(ring, { scale: 0, rotation: -40 }, { scale: 1, rotation: 0, duration: .6, ease: 'back.out(2.4)' }, .05)
      .from(word.children, { y: -60, scale: 1.6, opacity: 0, duration: .45, stagger: .05, ease: 'back.out(2)' }, .15)
      .from([box.querySelector('#choice-modal-title'), box.querySelector('#choice-modal-desc')], { y: 14, opacity: 0, duration: .35, stagger: .06 }, .55)
      // ขยับกล่องที่ครอบปุ่ม ไม่ขยับตัวปุ่ม: ตัวปุ่มมีเอฟเฟกต์ชี้เมาส์ของ ui-motion อยู่ ถ้าขยับซ้อนกันแอนิเมชันจะตัดกันจนปุ่มค้างล่องหน
      .fromTo(box.querySelector('#choice-modal-buttons'), { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: .4, ease: 'back.out(2)' }, .7);
    live.push(tl);
    // ประกายทองกระจายออก (18 จุด, transform/opacity ล้วน, ลบตัวเองเมื่อจบ)
    for (let i = 0; i < 18; i++) {
      const s = document.createElement('i'); s.className = 'um-spark'; box.appendChild(s);
      const a = Math.random() * Math.PI * 2, d = 140 + Math.random() * 260;
      gsap.fromTo(s, { x: 0, y: 0, scale: .4 + Math.random() * .9, opacity: 1 },
        { x: Math.cos(a) * d, y: Math.sin(a) * d * .7 + 60, opacity: 0, duration: 1 + Math.random() * .8, delay: .1 + Math.random() * .2, ease: 'power3.out', onComplete: () => s.remove(), onInterrupt: () => s.remove() });
    }
    winFx(ring);
    live.push(gsap.to(ring.firstChild, { y: -5, duration: 1.4, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1.2 }));
    live.push(gsap.to(word, { scale: 1.03, duration: 1.8, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1.4 }));
  }
  // อนุภาค canvas (js/fx-particles.js): ระเบิดทองที่ถ้วย · ปืนกระดาษสีจากมุมล่างสองข้าง · พลุสามลูก · กระดาษโปรยจากบน
  function winFx(ring) {
    const fx = window.BOFParticles; if (!fx) return;
    const host = document.body, W = innerWidth, H = innerHeight;
    const r = ring.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const gold = '253, 224, 71';
    fx.burst(host, cx, cy, { count: 40, radius: 160, speed: 520, size: 16, life: 1, gravity: 160, color: gold, color2: '255, 255, 255', delay: .1 });
    fx.confetti(host, 0, H, { angle: -Math.PI / 3, spread: .7, speed: 1100, count: 70, delay: .25, stagger: .15 });
    fx.confetti(host, W, H, { angle: -Math.PI * 2 / 3, spread: .7, speed: 1100, count: 70, delay: .3, stagger: .15 });
    [[.25, .28, '255, 133, 151', .7], [.75, .24, '124, 192, 255', 1.05], [.5, .16, gold, 1.4]].forEach(([fxp, fyp, color, d]) =>
      fx.burst(host, W * fxp, H * fyp, { count: 36, rings: 1, radius: 70, speed: 380, size: 12, life: 1.1, gravity: 260, color, color2: '255, 255, 255', delay: d }));
    fx.confetti(host, W / 2, -20, { angle: Math.PI / 2, spread: 2.6, speed: 260, count: 50, delay: 1.2, stagger: 1.4 });
  }
  function animateDefeat(modal, box, ring, word) {
    const vig = modal.querySelector('.um-vignette');
    const tl = gsap.timeline();
    tl.fromTo(vig, { opacity: 0 }, { opacity: 1, duration: .8, ease: 'power2.out' }, 0)
      .fromTo(ring, { scale: 1.6, opacity: 0 }, { scale: 1, opacity: 1, duration: .35, ease: 'power3.in' }, .1)
      .to(ring, { keyframes: { x: [-8, 8, -6, 6, -3, 0] }, duration: .4, ease: 'none' }, .45)
      .from(word.children, { y: 30, opacity: 0, duration: .6, stagger: .07, ease: 'power4.out' }, .35)
      .from([box.querySelector('#choice-modal-title'), box.querySelector('#choice-modal-desc')], { opacity: 0, duration: .5, stagger: .1 }, .8)
      .fromTo(box.querySelector('#choice-modal-buttons'), { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: .4 }, 1);
    live.push(tl);
    live.push(gsap.to(vig, { opacity: .55, duration: 2.4, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1 }));
    live.push(gsap.to(ring.firstChild, { scale: 1.08, duration: 1.2, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1 }));
  }

  // ---------- ห่อฟังก์ชันของเกม ----------
  // extra.previewCards: รายการการ์ดที่ต้องการแสดงเป็นรูป (ดูอย่างเดียว ไม่ต้องคลิก) ใต้คำถาม
  window.showChoiceModal = function (title, description, options, extra) {
    const r = orig.apply(this, arguments);
    try { decorate(String(title || ''), String(description || ''), extra || null); } catch (e) { console.warn('[choice-ui]', e); }
    try { renderPreviewCards(extra && extra.previewCards); } catch (e) { console.warn('[choice-ui preview]', e); }
    return r;
  };

  function renderPreviewCards(cards) {
    if (!Array.isArray(cards) || cards.length === 0) return;
    const modal = document.getElementById('custom-choice-modal'); if (!modal) return;
    // ซ่อน #choice-modal-preview ดิบของ game.js เสมอ ไม่งั้นการ์ดจะขึ้นซ้ำ 2 ชุดเหนือกริดเลือกการ์ด
    const gamePreview = modal.querySelector('#choice-modal-preview');
    if (gamePreview) gamePreview.style.display = 'none';
    // โหมด um-card-confirm แสดงแถบเป้าหมายสวย ๆ ไปแล้ว ไม่ต้องวาดกริดซ้ำ
    if (modal.classList.contains('um-card-confirm')) return;

    const buttons = modal.querySelector('#choice-modal-buttons'); if (!buttons) return;
    const pickGrid = modal.querySelector('.um-card-pick-grid:not(.um-card-preview-grid)');
    // กรองใบที่มีอยู่ในกริดเลือกแล้วออก จะได้ไม่ขึ้นซ้ำซ้อน (คงเฉพาะใบที่ "เปิดดูอย่างเดียว" เช่น ไอโอ๊ตบ้าทุกสิ่ง)
    const existingKeys = new Set();
    if (pickGrid) {
      pickGrid.querySelectorAll('.um-card-pick-item[data-card-key]').forEach(el => {
        if (el.dataset.cardKey) existingKeys.add(el.dataset.cardKey);
      });
    }
    const distinctCards = cards.filter(c => {
      if (!c) return false;
      const k1 = c.uid || '';
      const k2 = c.id || '';
      const k3 = c.name || '';
      if (pickGrid && ((k1 && existingKeys.has(k1)) || (!k1 && k2 && existingKeys.has(k2)) || (!k1 && !k2 && k3 && existingKeys.has(k3)))) {
        return false;
      }
      return true;
    });
    if (distinctCards.length === 0) return;

    modal.classList.add('um-choice', 'um-has-card-grid');
    modal.querySelectorAll('.um-choice-icon').forEach(n => n.remove());
    const grid = document.createElement('div');
    grid.className = 'um-card-pick-grid um-card-preview-grid um-x';
    const owner = (typeof gameState !== 'undefined' && gameState) ? gameState.player : null;
    distinctCards.forEach((card, idx) => {
      const item = document.createElement('div');
      item.className = 'um-card-pick-item is-preview';
      let cardEl;
      if (typeof window.createCardElement === 'function') {
        cardEl = window.createCardElement(card, owner);
      } else {
        cardEl = document.createElement('div');
        cardEl.className = `card ${card.type}`;
        cardEl.innerHTML = `<div class="card-art"><img src="${card.image}" alt="${card.name}"></div><div class="card-name">${card.name}</div>`;
      }
      item.appendChild(cardEl);
      const tag = document.createElement('span');
      tag.className = 'um-pick-caption is-peek';
      tag.textContent = '👁 เปิดดู';
      item.appendChild(tag);
      grid.appendChild(item);
      if (!reduce) {
        live.push(gsap.from(item, { y: 18, scale: 0.92, opacity: 0, duration: 0.32, delay: 0.06 + idx * 0.06, ease: 'back.out(1.6)', clearProps: 'transform,opacity' }));
      }
    });
    // มีทั้งการ์ดเปิดดูและการ์ดให้เลือก: รวมเป็นแถวเดียว (ใบที่เปิดดูอยู่ซ้าย) ให้หน้าต่างพอดีจอ ไม่ต้องเลื่อน
    if (pickGrid) pickGrid.prepend(...grid.children);
    else buttons.parentNode.insertBefore(grid, buttons);
    if (window.HoloTilt && typeof window.HoloTilt.bind === 'function') window.HoloTilt.bind(grid, 10);
  }

  // หยุดลูปเมื่อหน้าต่างถูกปิด (game.js ซ่อนด้วย style.display = 'none')
  const watch = () => {
    const modal = document.getElementById('custom-choice-modal'); if (!modal || modal.dataset.umWatch) return;
    modal.dataset.umWatch = '1';
    new MutationObserver(() => { if (modal.style.display === 'none') cleanup(modal); }).observe(modal, { attributes: true, attributeFilter: ['style'] });
  };
  new MutationObserver(watch).observe(document.body, { childList: true });
  watch();
  window.findCardInButtonLabel = findCardInButtonLabel;
  window.findCard = findCard;
})();
