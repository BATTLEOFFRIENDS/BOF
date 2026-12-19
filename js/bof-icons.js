/* ============================================================================
   BOF ICONS: ชุดไอคอนเส้น SVG ประจำเกม (แทนอีโมจิในแถบควบคุม หน้าจบเกม และประวัติการต่อสู้)
   ใช้ currentColor → สีตาม CSS ของปุ่ม · ขนาด 1em → ตามขนาดตัวอักษร
   BOFIcon('sword')  → สตริง <svg> · ชิ้นส่วนที่มี class (เช่น .i-wave) ใช้ทำโมชั่นใน CSS ได้
   ============================================================================ */
(function () {
  const P = {
    // ดาบไขว้: ต่อสู้ / โจมตี
    sword: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/>' +
      '<path class="i-x2" d="M9.5 17.5 21 6V3h-3L6.5 14.5"/><path class="i-x2" d="m11 19-6-6"/><path class="i-x2" d="m8 16-4 4"/><path class="i-x2" d="m5 21-2-2"/>',
    // ข้ามไปเฟสถัดไป: ลูกศรสองชั้น + เส้นจบ
    skip: '<path class="i-a1" d="m4 5 7 7-7 7"/><path class="i-a2" d="m11 5 7 7-7 7"/><path d="M20 5v14"/>',
    hourglass: '<path d="M6 2h12M6 22h12"/><path class="i-sand" d="M7 2c0 5 5 6.5 5 10s-5 5-5 10M17 2c0 5-5 6.5-5 10s5 5 5 10"/><path class="i-grain" d="M10 19h4" />',
    flag: '<path d="M5 22V3"/><path class="i-cloth" d="M5 4c3-1.6 5.5 1.6 8.5 0S18 3 19 3.6v9c-1 .6-2.5-.6-5.5 1s-5.5-1.6-8.5 0"/>',
    sound: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="currentColor" fill-opacity=".18"/><path class="i-wave i-w1" d="M15.5 9a4 4 0 0 1 0 6"/><path class="i-wave i-w2" d="M18.5 6.5a8 8 0 0 1 0 11"/>',
    mute: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="currentColor" fill-opacity=".18"/><path d="m16 9.5 5 5m0-5-5 5"/>',
    // ประกาย 4 แฉก: เวทปกติ
    spark: '<path d="M12 2.5c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z" fill="currentColor" fill-opacity=".22"/><path d="M19 15.5c.3 2 1 2.7 3 3-2 .3-2.7 1-3 3-.3-2-1-2.7-3-3 2-.3 2.7-1 3-3z"/>',
    // โล่: เวทสวนกลับ (Reaction)
    shield: '<path d="M12 2.5 4 5.5v6c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10v-6z" fill="currentColor" fill-opacity=".18"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    crown: '<path d="M3 8.5 7 12l5-7 5 7 4-3.5-2 10H5z" fill="currentColor" fill-opacity=".2"/><path d="M5 21.5h14"/><circle cx="12" cy="4.2" r=".9" fill="currentColor"/>',
    skull: '<path d="M12 2.5c-4.7 0-8 3.2-8 7.6 0 2.5 1.1 4.1 2.6 5.1V18a1.5 1.5 0 0 0 1.5 1.5h7.8a1.5 1.5 0 0 0 1.5-1.5v-2.8c1.5-1 2.6-2.6 2.6-5.1 0-4.4-3.3-7.6-8-7.6z" fill="currentColor" fill-opacity=".16"/>' +
      '<circle cx="8.8" cy="11" r="1.8" fill="currentColor"/><circle cx="15.2" cy="11" r="1.8" fill="currentColor"/><path d="M11 15.5h2M10 19.5v2M14 19.5v2"/>',
    rematch: '<path d="M20 11a8 8 0 0 0-14.5-4.5L3.5 9"/><path d="M3.5 4v5h5"/><path d="M4 13a8 8 0 0 0 14.5 4.5l2-2.5"/><path d="M20.5 20v-5h-5"/>',
    home: '<path d="M3.5 11 12 3.5l8.5 7.5"/><path d="M5.5 9.5V20h4.5v-5.5h4V20h4.5V9.5" fill="currentColor" fill-opacity=".15"/>',
    scroll: '<path d="M7 3.5h11a2 2 0 0 1 2 2v1H9"/><path d="M7 3.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6.5" fill="currentColor" fill-opacity=".12"/><path d="M9 10h6M9 13.5h6M9 17h4"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    summon: '<rect x="5" y="3" width="11" height="15" rx="2" fill="currentColor" fill-opacity=".15"/><path d="M8 21h10a2 2 0 0 0 2-2V7"/><path d="M10.5 8v5M8 10.5h5"/>',
    all: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" fill="currentColor" fill-opacity=".15"/><path d="M10 21h4"/>',
    bolt: '<path d="M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6z" fill="currentColor" fill-opacity=".2"/>',
    coin: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".25"/><circle cx="12" cy="12" r="5.5"/><path d="M12 9.5v5"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'
  };

  function BOFIcon(name, cls) {
    const body = P[name];
    if (!body) return '';
    return `<svg class="bof-i bof-i-${name}${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  }

  window.BOFIcon = BOFIcon;

  // ตัวจัดรูปแบบข้อความการ์ดกลาง (ใช้ร่วมกันในหน้าต่างยืนยัน / สกิลป๊อปอัป / Tooltip / Holo Inspect / ประวัติการต่อสู้)
  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function typeLabel(type) {
    if (type === 'Monster') return 'ยูนิต';
    if (type === 'NormalSpell') return 'เวทปกติ';
    if (type === 'ReactionSpell') return 'เวทรีแอค';
    if (type === 'LandSpell') return 'แลนด์สเปล';
    if (type === 'Leader') return 'ลีดเดอร์';
    return type || '';
  }
  function toneOf(card) {
    if (!card) return 'monster';
    if (card.type === 'NormalSpell') return 'spell';
    if (card.type === 'ReactionSpell' || card.type === 'LandSpell') return 'arcane';
    if (card.type === 'Leader') return 'leader';
    return 'monster';
  }
  const KW_RE = /^(ออโต้(?:\s*(?:เมื่อ[^:：]+|ลงสนาม|\/\s*\d*\s*(?:เทิร์น|เกม)|\([^)]+\)))?|ต่อเนื่อง|สั่งใช้(?:งาน)?(?:\s*(?:จากบนมือ|จากนรก|ในนรก|จากมิติมืด|เวทรีแอค(?:ชั่น)?))?(?:\s*\/\s*(?:\d+\s*)?(?:เทิร์นละครั้ง|เทิร์น|เกม))?|คำสั่งเสีย|เมื่อถูกทำลาย(?:จากการต่อสู้)?|เวทมนตร์(?:รีแอค(?:ชั่น)?)?|เวทรีแอค(?:ชั่น)?|รีแอคชั่น|แลนด์สเปล|เงื่อนไข(?:สกิล)?)\s*[:：]\s*(.+)$/;
  const RULE_PREFIX_RE = /^(?:\[(ใส่ได้\s*\d+\s*ใบ|ห้ามอัญเชิญปกติ|ฟิวชั่น[^\]]*)\]\s*|(ห้ามอัญเชิญปกติ)\s*\|\s*)+/;

  function classifyKeyword(kw) {
    const s = String(kw || '').trim();
    if (!s) return '';
    if (/เวทมนตร์|เวทรีแอค|รีแอค|แลนด์สเปล|เงื่อนไข/.test(s)) return 'is-spell';
    if (/^ออโต้/.test(s)) return 'is-auto';
    if (/^ต่อเนื่อง/.test(s)) return 'is-cont';
    if (/^สั่งใช้/.test(s)) return 'is-act';
    if (/^(?:คำสั่งเสีย|เมื่อถูกทำลาย)/.test(s)) return 'is-death';
    return '';
  }

  function renderKeywordBadge(kw, cls) {
    const c = cls || classifyKeyword(kw);
    if (!c) return esc(kw);
    return `<span class="um-kw ${c}">${esc(kw)}</span>`;
  }

  function formatAbilityHTML(raw, emptyText) {
    const clean = String(raw || '').trim();
    if (!clean || clean === '—' || clean === '-' || /^ไม่มีความสามารถพิเศษ\.?$/.test(clean)) {
      return `<p class="um-ab-empty">${esc(emptyText || 'ไม่มีความสามารถพิเศษ · ยูนิตสายโจมตีพื้นฐาน')}</p>`;
    }
    const lines = clean.split(/\n+/).map(l => l.trim()).filter(Boolean);
    return lines.map(line => {
      // แยกแท็กกติกาต้นบรรทัด เช่น [ใส่ได้ 1 ใบ] หรือ ห้ามอัญเชิญปกติ |
      let rest = line;
      const tags = [];
      const tagM = rest.match(RULE_PREFIX_RE);
      if (tagM) {
        const prefixStr = tagM[0];
        const parts = [...prefixStr.matchAll(/\[([^\]]+)\]|(ห้ามอัญเชิญปกติ)/g)].map(x => (x[1] || x[2] || '').trim()).filter(Boolean);
        tags.push(...parts);
        rest = rest.slice(prefixStr.length).trim();
      }
      const tagsHtml = tags.map(t => `<span class="um-rule-tag">${esc(t)}</span>`).join('');

      // กรณีบรรทัดแท็กแลนด์สเปลเดี่ยว เช่น [แลนด์สเปล — แสดงผลเฉพาะเมื่ออยู่ในมิติมืด]
      const landM = rest.match(/^\[(แลนด์สเปล)\s*[—-]\s*([^\]]+)\]$/);
      if (landM) {
        return `<div class="um-ab-line">${tagsHtml}${renderKeywordBadge(landM[1], 'is-spell')}<span class="um-ab-txt">${esc(landM[2].trim())}</span></div>`;
      }

      const m = rest.match(KW_RE);
      if (m) {
        const kw = m[1].trim();
        const body = m[2].trim();
        const cls = classifyKeyword(kw) || 'is-spell';
        return `<div class="um-ab-line">${tagsHtml}<span class="um-kw ${cls}">${esc(kw)}</span><span class="um-ab-txt">${esc(body)}</span></div>`;
      }
      if (tags.length && !rest) {
        return `<div class="um-ab-line">${tagsHtml}</div>`;
      }
      return `<div class="um-ab-line">${tagsHtml}<span class="um-ab-txt">${esc(rest || line)}</span></div>`;
    }).join('');
  }

  const FOOTNOTE_LINE_RE = /^(?:\*การ์ดใบนี้|\*ความสามารถของ|\[(?:ฟิวชั่น|ใส่ได้\s*\d+\s*ใบ|ห้ามอัญเชิญปกติ)[^\]]*\]$)/;
  const SKILL_PHRASES = [
    'ยกเลิกความสามารถ', 'ยกเลิกการโจมตี', 'ทำลายการ์ดนั้น', 'ทำลายยูนิท', 'ทำลายการ์ด', 'ทำลาย',
    'กลับขึ้นมือ', 'ขึ้นมือ', 'ทิ้งการ์ด', 'ทิ้งมือ', 'ใบบนสุด', 'คู่หู', 'Rest',
    'สแตร์น', 'สแตนด์', 'Stand', 'ฟื้นฟู', 'พลังชีวิต', 'HP',
    'ลดพลัง', 'เพิ่มพลัง', 'พลังโจมตี', 'มิติมืด', 'จั่ว', 'คอล', 'อัญเชิญ', 'เปลี่ยนเป้าหมาย',
    'เมื่อลงสนาม', 'ลงสนาม', 'เมื่อจบการโจมตี', 'เมื่อเข้าแบทเทิลเฟส', 'รับการโจมตี', 'ป้องกัน',
    'สูญเสียพลังชีวิต', 'เสียพลังชีวิต', 'เมื่อถูกทำลาย', 'กลับเข้ากอง',
    'สลับกอง', 'อนาคต', 'บังคับทิ้ง', 'ลีดเดอร์', 'โจมตีอีกครั้ง', 'โจมตี', 'เวทมนตร์',
    '1 ใบ', '2 ใบ', '3 ใบ', '5 ใบ', '8 ใบ'
  ];

  // คัดเฉพาะบรรทัดสกิลที่กำลังเกิดจริงในหน้าต่างถามใช้สกิล (ไม่แสดงสกิลอื่นที่ไม่เกี่ยวและบรรทัดเงื่อนไขท้ายการ์ด)
  function filterTriggeredAbility(rawAbility, contextText, kwCls) {
    const clean = String(rawAbility || '').trim();
    if (!clean) return clean;
    const allLines = clean.split(/\n+/).map(l => l.trim()).filter(Boolean);
    if (allLines.length <= 1) return clean;

    const skillLines = allLines.filter(l => !FOOTNOTE_LINE_RE.test(l));
    const pool = skillLines.length ? skillLines : allLines;
    if (pool.length <= 1) return pool[0];

    const ctx = String(contextText || '');
    const ctxLow = ctx.toLowerCase();
    const scored = pool.map(line => {
      let score = 0;
      const stripped = line.replace(RULE_PREFIX_RE, '').trim();
      const km = stripped.match(KW_RE);
      const lineKw = km ? km[1].trim() : '';
      const lineKwCls = lineKw ? classifyKeyword(lineKw) : '';

      if (kwCls) {
        if (lineKwCls === kwCls) score += 40;
        else if (lineKwCls && lineKwCls !== kwCls) score -= 28;
      }

      if (/ในนรก|จากนรก/.test(ctx) && /นรก/.test(line)) score += 36;
      if (/จากบนมือ|บนมือ/.test(ctx) && /จากบนมือ|บนมือ/.test(lineKw || line)) score += 26;
      if (/จากมิติมืด|มิติมืด/.test(ctx) && /มิติมืด/.test(line)) score += 22;
      if (/บนสนาม/.test(ctx) && !/จากบนมือ|ในนรก|จากนรก|จากมิติมืด/.test(ctx) && /(?:จากบนมือ|ในนรก|จากนรก|จากมิติมืด)/.test(lineKw)) {
        score -= 26;
      }
      if (/1\s*(?:ครั้ง\/)?เทิร์น/.test(ctx) && /(?:1\s*เทิร์น|เทิร์นละครั้ง|1\s*ครั้ง)/.test(line)) score += 14;
      if (/2\s*(?:ครั้ง\/)?เทิร์น/.test(ctx) && /2\s*เทิร์น/.test(line)) score += 14;
      if (/1\s*(?:ครั้ง\/)?เกม/.test(ctx) && /1\s*เกม/.test(line)) score += 22;

      const lineLow = line.toLowerCase();
      for (const p of SKILL_PHRASES) {
        const pLow = p.toLowerCase();
        if (ctxLow.includes(pLow) && lineLow.includes(pLow)) score += 18;
      }
      return { line, score };
    });

    const maxScore = Math.max(...scored.map(s => s.score));
    if (maxScore <= 0) return pool.join('\n');
    const winners = scored.filter(s => s.score === maxScore).map(s => s.line);
    return winners.join('\n');
  }

  function formatPromptHTML(raw) {
    const safe = esc(String(raw || '').trim());
    if (!safe) return '';
    return safe
      .replace(/&quot;([^&]+?)&quot;/g, '<b class="um-hl-card">“$1”</b>')
      .replace(/“([^”]+)”/g, '<b class="um-hl-card">“$1”</b>')
      .replace(/(เผ่า\s*[^\s,.:()!?]+)/g, '<b class="um-hl-tribe">$1</b>')
      .replace(/([+-]\d+(?:\s*(?:หน่วย|HP))?|Power\s+\d+)/g, '<b class="um-hl-num">$1</b>')
      .replace(/(\((?:ใช้ได้\s*)?(?:เวทรีแอค\s*)?\d+\s*ครั้ง\/(?:เทิร์น|เกม)\))/g, '<span class="um-hl-limit">$1</span>')
      .replace(/\n/g, '<br>');
  }

  function stripOuterBrackets(s) {
    return String(s || '').trim().replace(/^\[([^\]]+)\]$/, '$1').trim();
  }

  function parseModalTitle(rawTitle) {
    let clean = String(rawTitle || '').trim();
    let trailingSub = '';
    // แยกตัวนับขั้นตอนท้ายชื่อ เช่น "(ใบที่ 1/2)" หรือ "(1/2)" ออกเป็นป้ายย่อย
    const stepM = clean.match(/\s*\(((?:ใบที่\s*)?\d+\s*\/\s*\d+)\)\s*$/);
    if (stepM) {
      trailingSub = stepM[1].trim();
      clean = clean.slice(0, stepM.index).trim();
    }
    // กรณี "ออโต้: ชื่อการ์ด", "สั่งใช้งานในนรก: ชื่อการ์ด", "เวทมนตร์รีแอค: ชื่อการ์ด"
    const m = clean.match(KW_RE);
    if (m) {
      const kw = m[1].trim();
      return { kw, kwCls: classifyKeyword(kw), main: stripOuterBrackets(m[2]), sub: trailingSub };
    }
    // กรณี "สกิลออโต้ของ เอมิ (โจมตีอีกครั้ง)"
    const autoOf = clean.match(/^สกิล(ออโต้)ของ\s+([^(]+?)(?:\s*\(([^)]+)\))?$/);
    if (autoOf) {
      return { kw: autoOf[1], kwCls: 'is-auto', main: stripOuterBrackets(autoOf[2]), sub: (autoOf[3] || trailingSub).trim() };
    }
    // กรณี "ชื่อการ์ด (ออโต้ลงสนาม)" หรือ "UNBODIED FLESH (เวทมนตร์รีแอค)"
    const parenKw = clean.match(/^([^(]+?)\s*\((ออโต้[^)]*|ต่อเนื่อง[^)]*|สั่งใช้[^)]*|คำสั่งเสีย[^)]*|เวทมนตร์[^)]*|รีแอค[^)]*|แลนด์สเปล[^)]*)\)$/);
    if (parenKw) {
      const kw = parenKw[2].trim();
      return { kw, kwCls: classifyKeyword(kw), main: stripOuterBrackets(parenKw[1]), sub: trailingSub };
    }
    // กรณี "ชื่อการ์ด: สกิลเมื่อลงสนาม / เลือกเป้าหมาย..."
    const colon = clean.match(/^([^:：]+)\s*[:：]\s*(.+)$/);
    if (colon) {
      const left = stripOuterBrackets(colon[1]), right = colon[2].trim();
      const leftCls = classifyKeyword(left);
      if (leftCls) return { kw: left, kwCls: leftCls, main: stripOuterBrackets(right), sub: trailingSub };
      return { kw: '', kwCls: '', main: left, sub: trailingSub ? `${right} · ${trailingSub}` : right };
    }
    return { kw: '', kwCls: '', main: stripOuterBrackets(clean), sub: trailingSub };
  }

  window.BOFCardText = { esc, typeLabel, toneOf, classifyKeyword, renderKeywordBadge, formatAbilityHTML, filterTriggeredAbility, formatPromptHTML, parseModalTitle };
})();
