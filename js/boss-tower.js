/* ============================================================================
   BOF BOSS TOWER (หอคอยท้าดวลบอส 9 ชั้น)
   - ไม่แก้ตรรกะการ์ดหรือกติกาเกม: เรียกระบบดวล AI เดิมด้วยเด็คและความยากของบอสแต่ละชั้น
   - เซฟความคืบหน้าแยกตามบัญชี/Guest ใน localStorage + แจกเหรียญและชาร์ดเมื่อพิชิตครั้งแรก
   ============================================================================ */
(function () {
  const STORAGE_PREFIX = 'bof_boss_tower_v1_';
  const GRAND_REWARD = { coins: 1500, shards: 500 };

  const DIFF_META = {
    EASY:   { label: 'ระดับ: ง่าย+',  cls: 'is-easy',   delay: 1180, aiNote: '🧠 สมองบอส: ฉลาดขึ้น (เลือกตัวตีคุ้ม)' },
    NORMAL: { label: 'ระดับ: ปกติ+', cls: 'is-normal', delay: 1020, aiNote: '🧠 สมองบอส: มัลลิแกน + ทิ้งการ์ด & คอมโบเก่ง' },
    HARD:   { label: 'ระดับ: โหด!',  cls: 'is-hard',   delay: 900,  aiNote: '🧠 สมองบอส: ยอดหอคอย (กันมือบริค + ปิดเกมคม)' }
  };

  const FLOORS = [
    {
      floor: 1, leaderId: 'L06', difficulty: 'EASY', bossTier: 1, accent: '#fb923c',
      title: 'อัศวินคลั่ง โอ๊ต ท็อปเด็ค', deckLabel: 'เด็คโอ๊ต',
      deckBuild: 'เด็คสายบุกพื้นฐาน (โอ๊ตมาตรฐาน)',
      deckList: [
        'OM01', 'OM01', 'OM02', 'OM02', 'OM03', 'OM03', 'OM04', 'OM04', 'OM05', 'OM05',
        'OM06', 'OM06', 'OM07', 'OM07', 'OS01', 'OS01', 'OS02', 'OS02', 'OS03', 'OS03'
      ],
      coins: 300, shards: 50,
      intro: 'จั่วเทพคือความยุติธรรม! ด่านแรกหอคอย เตรียมรับความโกลาหลได้เลย!',
      winQuote: 'อ๊ากก! ทำไมมือฉันถึงบริคในจังหวะสำคัญได้เนี่ย!',
      loseQuote: 'ท็อปเด็คปิดเกมแบบตึงๆ ไว้เจอกันใหม่นะเพื่อน!'
    },
    {
      floor: 2, leaderId: 'L02', difficulty: 'EASY', bossTier: 1, accent: '#f0a347',
      title: 'แม่ทัพขุนเหนือ ผู้พิทักษ์ล้านนา', deckLabel: 'เด็คขุนเหนือ',
      deckBuild: 'เด็คขบวนทัพขุนเหนือมาตรฐาน',
      deckList: [
        'NM01', 'NM01', 'NM02', 'NM02', 'NM03', 'NM03', 'NM04', 'NM04', 'NM05', 'NM05',
        'NS01', 'NS01', 'NS02', 'NS02', 'NS03', 'NS03', 'NS04', 'NS04', 'NS05', 'NS05'
      ],
      coins: 350, shards: 60,
      intro: 'กองทัพแห่งเหนือตั้งขบวนพร้อมแล้ว จงแสดงฝีมือมา!',
      winQuote: 'ฝีมือไม่ธรรมดา... ข้าขอยอมรับในฐานะนักรบ',
      loseQuote: 'ขบวนทัพของเจ้ายังหลวมเกินไป กลับไปฝึกมาใหม่เถิด'
    },
    {
      floor: 3, leaderId: 'L04', difficulty: 'EASY', bossTier: 1, accent: '#a3e635',
      title: 'ดร.ไดโน แห่งศูนย์วิจัย', deckLabel: 'เด็คศูนย์วิจัยไดโน',
      deckBuild: 'เด็คไดโนเสริม BT01 (แองคิโล + สเตโก)',
      deckList: [
        'DN01', 'DN01', 'DN02', 'DN02', 'DN03', 'DN03', 'DN04', 'DN04', 'DN05', 'DN05',
        'DN06', 'DN07', 'BT01_13', 'BT01_13', 'BT01_15', 'BT01_15', 'DNS01', 'DNS01', 'DNS02', 'DNS03'
      ],
      coins: 400, shards: 75,
      intro: 'ฝูงไดโนเสาร์รุ่นอัปเกรดของเราพร้อมบดขยี้ผู้ท้าชิงแล้ว!',
      winQuote: 'ไม่น่าเชื่อ... การทดลองของฉันต้องกลับไปคำนวณใหม่!',
      loseQuote: 'ฮ่าๆ ยังรับแรงปะทะของยุคจูราสสิกไม่ไหวสินะ!'
    },
    {
      floor: 4, leaderId: 'L07', difficulty: 'NORMAL', bossTier: 2, accent: '#f472b6',
      title: 'สาวน้อยเวทมนตร์ มาโดกะ', deckLabel: 'เด็คมาโดกะ',
      deckBuild: 'เด็คมาโดกะ + BT01 (โฮมุระ · คิวเบย์ · ความรักที่แท้จริง)',
      deckList: [
        'MD01', 'MD01', 'MD02', 'MD02', 'MD03', 'MD04', 'MD05', 'MD06', 'MD07', 'MD08',
        'MD09', 'BT01_10', 'BT01_10', 'BT01_11', 'BT01_11', 'BT01_12', 'MD10', 'MD11', 'MD12', 'MD12'
      ],
      coins: 450, shards: 90,
      intro: 'ด้วยพลังแห่ง Soul Gem ฉันจะปกป้องทุกคนให้ดู!',
      winQuote: 'ความตั้งใจของเธอส่งถึงแล้ว... ขอฝากความหวังไว้ด้วยนะ',
      loseQuote: 'อย่ายอมแพ้นะ ปาฏิหาริย์ยังมีอยู่เสมอ!'
    },
    {
      floor: 5, leaderId: 'L03', difficulty: 'NORMAL', bossTier: 2, accent: '#5fd0ff',
      title: 'ผู้คุมกาลเวลา วันสิ้นโลก', deckLabel: 'เด็ควันสิ้นโลก',
      deckBuild: 'เด็ควันสิ้นโลก + BT01 (เอล่าใบ้สนาม · มิวเท็นกันตาย)',
      deckList: [
        'DM01', 'DM01', 'DM02', 'DM02', 'DM03', 'DM04', 'DM05', 'DM06', 'DM07', 'BT01_07',
        'BT01_08', 'BT01_08', 'BT01_09', 'BT01_09', 'DM09', 'DM12', 'DM13', 'DS01', 'DS01', 'DS02'
      ],
      coins: 500, shards: 110,
      intro: 'เข็มนาฬิกาแห่งจุดจบเริ่มเดินแล้ว... เจ้าจะยื้อได้กี่เทิร์น?',
      winQuote: 'กงล้อโชคชะตาถูกเจ้าเปลี่ยนทิศทางจนได้...',
      loseQuote: 'ทุกสรรพสิ่งล้วนเดินเข้าสู่จุดจบตามกำหนดการ'
    },
    {
      floor: 6, leaderId: 'L01', difficulty: 'NORMAL', bossTier: 2, accent: '#3ee08f',
      title: 'เดจิต ผู้สืบทอดฟูลคาวล์', deckLabel: 'เด็คเดจิต',
      deckBuild: 'เด็คเดจิต + BT01/BT03 (เดจิต 5% · คิริชิจิต · ถีบสวน)',
      deckList: [
        'M01', 'M01', 'M02', 'M05', 'M06', 'BT01_01', 'BT01_01', 'BT01_02',
        'BT03_01', 'BT03_01', 'BT03_02', 'BT03_02', 'BT03_03', 'BT03_04', 'BT03_04',
        'BT03_05', 'BT03_05', 'BT03_06', 'BT03_06', 'S01'
      ],
      coins: 550, shards: 130,
      intro: 'มาประลองกันแบบสุดกำลังเลยนะ! เดจิต 5% ฟูลคาวล์!',
      winQuote: 'สุดยอดไปเลย! คราวหน้าฉันจะแข็งแกร่งกว่านี้อีก!',
      loseQuote: 'ยังไม่จบแค่นี้หรอก ลุกขึ้นมาแก้มือได้ทุกเมื่อเลย!'
    },
    {
      floor: 7, leaderId: 'L05', difficulty: 'HARD', bossTier: 3, accent: '#c084fc',
      title: 'จอมมารแห่งดินแดนปีศาจ', deckLabel: 'เด็คปีศาจ',
      deckBuild: 'เด็คปีศาจเมต้า BT03 (เมฟิสโต · อซาเซล · ลิลิธ · แอสตารอธ)',
      deckList: [
        'DMM01', 'DMM01', 'DMM02', 'DMM02', 'DMM04', 'DMM05', 'DMM07', 'DMS01', 'DMS03', 'DMS03',
        'BT03_07', 'BT03_07', 'BT03_08', 'BT03_08', 'BT03_09', 'BT03_09', 'BT03_10', 'BT03_10', 'BT03_11', 'BT03_11'
      ],
      coins: 650, shards: 160,
      intro: 'ย่างกรายเข้าสู่ดินแดนปีศาจแล้ว อย่าหวังจะได้กลับออกไปง่ายๆ!',
      winQuote: 'หึ... มนุษย์อย่างเจ้ามีเขี้ยวเล็บซ่อนอยู่ไม่เบานี่',
      loseQuote: 'ความมืดมิดกลืนกินเด็คของเจ้าไปหมดแล้ว!'
    },
    {
      floor: 8, leaderId: 'L08', difficulty: 'HARD', bossTier: 3, accent: '#4fa3e3',
      title: 'ผู้บุกเบิกรถไฟ รางดาว', deckLabel: 'เด็ครางดาว',
      deckBuild: 'เด็ครางดาวเมต้า BT02 (ฟิวชั่นสปาร์กซี่คอน · ฮานาบิ/ฮิบานะ)',
      deckList: [
        'BT02_01', 'BT02_01', 'BT02_02', 'BT02_02', 'BT02_03', 'BT02_03', 'BT02_04',
        'BT02_05', 'BT02_05', 'BT02_06', 'BT02_06', 'BT02_07', 'BT02_07', 'BT02_08',
        'RD01', 'RD03', 'RD05', 'RD07', 'RD08', 'RD10'
      ],
      coins: 750, shards: 200,
      intro: 'รถไฟสายดวงดาวออกเดินทางแล้ว! เตรียมรับคอมโบสปาร์กซี่คอนได้เลย!',
      winQuote: 'เป็นการเดินทางที่ยอดเยี่ยมมาก... สถานีต่อไปคือยอดหอคอย!',
      loseQuote: 'ตกรถไฟซะแล้ว! ปรับเด็คแล้วขึ้นมาใหม่ได้เลย'
    },
    {
      floor: 9, leaderId: 'L09', difficulty: 'HARD', bossTier: 3, accent: '#ef4444', isFinal: true,
      title: 'ENTITY — ราชันย์ยอดหอคอย', deckLabel: 'เด็คคิลเลอร์',
      deckBuild: 'เด็คคิลเลอร์ยอดหอคอย BT02 (KRASUE · LICH · UROBOROS-NE)',
      deckList: [
        'KL01', 'KL02', 'KL04', 'KL04', 'KL05', 'KL05', 'KL09', 'KL10',
        'BT02_09', 'BT02_10', 'BT02_11', 'BT02_12', 'BT02_12', 'BT02_13', 'BT02_13',
        'BT02_14', 'BT02_15', 'KL11', 'KL11', 'KL12'
      ],
      coins: 1000, shards: 300,
      intro: 'มาถึงยอดหอคอยได้ก็เก่งมาก... แต่ที่นี่คือสุสานของนักดวลทุกคน',
      winQuote: 'เจ้าคือผู้พิชิตตัวจริง... ยอดหอคอยแห่ง BOF เป็นของเจ้าแล้ว!',
      loseQuote: 'ความหวาดกลัวทำให้เจ้าพลาดเพียงก้าวเดียว... ลองใหม่อีกครั้งสิ'
    }
  ];

  let activeFloor = null;      // ด่านบอสที่กำลังดวลอยู่ (null = โหมดปกติ)
  let prevAiSnapshot = null;   // ค่า aiConfig เดิมก่อนเข้าหอคอย (คืนค่าเมื่อจบ/ออก)
  let selectedFloorNum = 1;
  let introTimer = null;

  function currentUserKey() {
    try {
      if (window.BOFAuth && typeof window.BOFAuth.currentUser === 'function') {
        const u = window.BOFAuth.currentUser();
        if (u && u.username) return String(u.username).toLowerCase();
      }
    } catch (e) {}
    return 'guest';
  }

  function loadProgress() {
    const base = { cleared: [], grandClaimed: false };
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + currentUserKey());
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.cleared)) {
        base.cleared = [...new Set(parsed.cleared.map(Number).filter(n => n >= 1 && n <= FLOORS.length))];
        base.grandClaimed = Boolean(parsed.grandClaimed);
      }
    } catch (e) {}
    return base;
  }

  function saveProgress(prog) {
    try {
      localStorage.setItem(STORAGE_PREFIX + currentUserKey(), JSON.stringify(prog));
    } catch (e) {}
    updateNavBadge();
    if (window.BOFAuth && typeof window.BOFAuth.syncProgress === 'function') window.BOFAuth.syncProgress();
  }

  function maxUnlockedFloor(prog) {
    const highest = prog.cleared.length ? Math.max(...prog.cleared) : 0;
    return Math.min(FLOORS.length, highest + 1);
  }

  function leaderCard(leaderId) {
    if (typeof CARD_DATABASE === 'undefined') return null;
    return CARD_DATABASE.find(c => c.id === leaderId) || null;
  }

  function cardThumb(card) {
    if (!card) return 'images/card-back.png';
    if (window.LobbyData && typeof window.LobbyData.thumbOf === 'function') {
      return window.LobbyData.thumbOf(card);
    }
    return card.image || 'images/card-back.png';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function grantEconomyReward(coins, shards) {
    if (!window.BOFShop || typeof window.BOFShop.getEconomy !== 'function') return false;
    const eco = window.BOFShop.getEconomy();
    if (!eco) return false;
    eco.coins = (Number(eco.coins) || 0) + (Number(coins) || 0);
    eco.shards = (Number(eco.shards) || 0) + (Number(shards) || 0);
    if (typeof window.BOFShop.save === 'function') window.BOFShop.save();
    if (typeof window.BOFShop.reloadFromProfile === 'function') window.BOFShop.reloadFromProfile();
    return true;
  }

  /* ---------------- ป้ายความคืบหน้าบนเมนูล็อบบี้ ---------------- */
  function updateNavBadge() {
    const badge = document.getElementById('nav-tower-badge');
    if (!badge) return;
    const prog = loadProgress();
    const count = prog.cleared.length;
    if (count >= FLOORS.length) {
      badge.textContent = '👑';
      badge.classList.add('is-crown');
    } else {
      badge.textContent = `${count}/${FLOORS.length}`;
      badge.classList.remove('is-crown');
    }
  }

  /* ---------------- สร้าง/แสดงหน้าต่างหอคอยบอส ---------------- */
  function ensureTowerDialog() {
    let dlg = document.getElementById('bof-tower-dialog');
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.id = 'bof-tower-dialog';
    dlg.className = 'bt-dialog';
    dlg.setAttribute('aria-labelledby', 'bt-title');
    dlg.innerHTML = `
      <div class="bt-panel">
        <header class="bt-head">
          <div class="bt-head-left">
            <span class="bt-eyebrow">⚔️ โหมดตะลุยด่านเดี่ยว</span>
            <h2 id="bt-title">หอคอยท้าดวลบอส (Boss Tower)</h2>
            <p class="bt-sub">ไต่ระดับปราบบอสครบทั้ง 9 สายเด็ค รับเหรียญและชาร์ดโบนัสเมื่อเคลียร์ครั้งแรก!</p>
          </div>
          <div class="bt-head-right">
            <div id="bt-progress-chip" class="bt-prog-chip">พิชิตแล้ว 0 / 9 ชั้น</div>
            <button type="button" id="bt-close" class="bt-close" aria-label="ปิดหน้าต่างหอคอย">✕</button>
          </div>
        </header>

        <div id="bt-grand-bar" class="bt-grand-bar"></div>

        <div class="bt-body">
          <div id="bt-floor-list" class="bt-floor-list" role="listbox" aria-label="รายการชั้นบอสทั้ง 9 ชั้น"></div>
          <aside id="bt-detail" class="bt-detail"></aside>
        </div>
      </div>
    `;
    document.body.appendChild(dlg);

    dlg.addEventListener('click', e => {
      if (e.target === dlg) dlg.close();
    });
    dlg.querySelector('#bt-close')?.addEventListener('click', () => dlg.close());

    dlg.querySelector('#bt-floor-list')?.addEventListener('click', e => {
      const item = e.target.closest('.bt-floor-item');
      if (!item) return;
      const num = Number(item.dataset.floor);
      if (num >= 1 && num <= FLOORS.length) {
        selectedFloorNum = num;
        renderTowerModal();
      }
    });

    dlg.querySelector('#bt-detail')?.addEventListener('click', e => {
      if (e.target.closest('#bt-btn-challenge')) {
        const floorObj = FLOORS.find(f => f.floor === selectedFloorNum);
        if (floorObj) startBossBattle(floorObj);
      } else if (e.target.closest('#bt-btn-pick-deck')) {
        dlg.close();
        document.getElementById('lb-deck-picker-btn')?.click();
      }
    });

    return dlg;
  }

  function currentPlayerDeckLabel() {
    try {
      if (window.LobbyView && typeof window.LobbyView.selectedDeck === 'function') {
        const key = window.LobbyView.selectedDeck();
        if (key === 'mine') {
          const d = typeof loadSavedDeck === 'function' ? loadSavedDeck() : null;
          const ld = d && leaderCard(d.leaderId);
          return `${(d && d.name) || 'เด็คจัดเอง'}${ld ? ' (' + ld.name + ')' : ''}`;
        }
        const ld = leaderCard(key);
        const dk = window.LobbyData && window.LobbyData.DECKS.find(x => x.leaderId === key);
        return dk ? `${dk.name} (${ld ? ld.name : key})` : (ld ? ld.name : key);
      }
    } catch (e) {}
    return 'เด็คปัจจุบันของคุณ';
  }

  function renderTowerModal() {
    const dlg = ensureTowerDialog();
    const prog = loadProgress();
    const unlockedMax = maxUnlockedFloor(prog);
    const clearedSet = new Set(prog.cleared);

    const progChip = dlg.querySelector('#bt-progress-chip');
    if (progChip) {
      progChip.innerHTML = clearedSet.size >= FLOORS.length
        ? `👑 พิชิตครบทุกชั้นแล้ว (${FLOORS.length}/${FLOORS.length})`
        : `🗼 พิชิตแล้ว <b>${clearedSet.size}</b> / ${FLOORS.length} ชั้น`;
    }

    const grandBar = dlg.querySelector('#bt-grand-bar');
    if (grandBar) {
      const pct = Math.round((clearedSet.size / FLOORS.length) * 100);
      grandBar.innerHTML = `
        <div class="bt-grand-info">
          <span class="bt-grand-title">${prog.grandClaimed ? '👑 รับรางวัลผู้พิชิตยอดหอคอยแล้ว!' : '🏆 รางวัลพิชิตครบ 9 ชั้น'}</span>
          <span class="bt-grand-reward">+${GRAND_REWARD.coins.toLocaleString('th-TH')} 🪙 · +${GRAND_REWARD.shards.toLocaleString('th-TH')} 🔮</span>
        </div>
        <div class="bt-grand-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
          <i style="width:${pct}%"></i>
        </div>
      `;
    }

    const listEl = dlg.querySelector('#bt-floor-list');
    if (listEl) {
      listEl.innerHTML = FLOORS.map(f => {
        const ld = leaderCard(f.leaderId);
        const isCleared = clearedSet.has(f.floor);
        const isLocked = f.floor > unlockedMax;
        const isFrontier = f.floor === unlockedMax && !isCleared;
        const isSel = f.floor === selectedFloorNum;
        const dm = DIFF_META[f.difficulty];
        return `
          <button type="button" class="bt-floor-item${isSel ? ' is-selected' : ''}${isCleared ? ' is-cleared' : ''}${isLocked ? ' is-locked' : ''}${isFrontier ? ' is-frontier' : ''}${f.isFinal ? ' is-final' : ''}"
            data-floor="${f.floor}" role="option" aria-selected="${isSel}" style="--boss-c:${f.accent}">
            <div class="bt-fl-num">ชั้น ${f.floor}</div>
            <div class="bt-fl-thumb">
              <img src="${esc(cardThumb(ld))}" alt="${esc(f.title)}" loading="lazy" onerror="this.onerror=null;this.src='${esc(ld ? ld.image : 'images/card-back.png')}'">
              ${isLocked ? '<span class="bt-fl-lock" aria-hidden="true">🔒</span>' : ''}
            </div>
            <div class="bt-fl-meta">
              <strong>${esc(f.title)}</strong>
              <div class="bt-fl-tags">
                <span class="bt-diff ${dm.cls}">${dm.label}</span>
                ${isCleared ? '<span class="bt-status is-done">✅ พิชิตแล้ว</span>' : (isFrontier ? '<span class="bt-status is-now">🔥 ด่านปัจจุบัน</span>' : (isLocked ? '<span class="bt-status is-lock">🔒 ล็อก</span>' : ''))}
              </div>
            </div>
            <div class="bt-fl-rew">
              ${isCleared ? '<small>เคลียร์แล้ว</small>' : `<span>+${f.coins} 🪙</span><span>+${f.shards} 🔮</span>`}
            </div>
          </button>
        `;
      }).join('');
    }

    const detailEl = dlg.querySelector('#bt-detail');
    const cur = FLOORS.find(f => f.floor === selectedFloorNum) || FLOORS[0];
    if (detailEl && cur) {
      const ld = leaderCard(cur.leaderId);
      const dm = DIFF_META[cur.difficulty];
      const isCleared = clearedSet.has(cur.floor);
      const isLocked = cur.floor > unlockedMax;

      detailEl.style.setProperty('--boss-c', cur.accent);
      detailEl.innerHTML = `
        <div class="bt-boss-hero">
          <div class="bt-boss-art">
            <img src="${esc(ld ? ld.image : 'images/card-back.png')}" alt="${esc(cur.title)}">
            <span class="bt-boss-floor-pill">${cur.isFinal ? '👑 บอสใหญ่ · ชั้น 9' : `🗼 ชั้น ${cur.floor} / ${FLOORS.length}`}</span>
          </div>
          <div class="bt-boss-head">
            <span class="bt-diff ${dm.cls}">${dm.label}</span>
            <h3>${esc(cur.title)}</h3>
            <p class="bt-boss-deck">สายเด็ค: <b>${esc(cur.deckLabel)}</b></p>
            <div class="bt-deck-tier-row">
              <span class="bt-tier-chip">📦 ${esc(cur.deckBuild || cur.deckLabel)}</span>
              <span class="bt-tier-chip is-ai">${dm.aiNote}</span>
            </div>
          </div>
        </div>

        <blockquote class="bt-quote">“${esc(cur.intro)}”</blockquote>

        <div class="bt-reward-box">
          <div class="bt-reward-label">${isCleared ? '✅ โบนัสเคลียร์ครั้งแรก (รับไปแล้ว)' : '🎁 โบนัสเคลียร์ครั้งแรก (นอกเหนือจากเหรียญแมตช์)'}</div>
          <div class="bt-reward-pills">
            <span class="bt-rpill is-coin">+${cur.coins.toLocaleString('th-TH')} 🪙 Coins</span>
            <span class="bt-rpill is-shard">+${cur.shards.toLocaleString('th-TH')} 🔮 ชาร์ด</span>
          </div>
        </div>

        <div class="bt-my-deck">
          <span>เด็คของคุณ: <b>${esc(currentPlayerDeckLabel())}</b></span>
          <button type="button" id="bt-btn-pick-deck" class="bt-link-btn">เปลี่ยนเด็ค</button>
        </div>

        <button type="button" id="bt-btn-challenge" class="bt-cta" ${isLocked ? 'disabled' : ''}>
          ${isLocked
            ? `🔒 ผ่านชั้น ${cur.floor - 1} ก่อนเพื่อปลดล็อก`
            : (isCleared ? `⚔️ ท้าดวลชั้น ${cur.floor} อีกครั้ง` : `⚔️ เริ่มท้าดวลชั้นที่ ${cur.floor}!`)}
        </button>
      `;
    }
  }

  function openTowerModal() {
    const prog = loadProgress();
    selectedFloorNum = maxUnlockedFloor(prog);
    const dlg = ensureTowerDialog();
    renderTowerModal();
    if (!dlg.open) dlg.showModal();
    requestAnimationFrame(() => {
      dlg.querySelector('.bt-floor-item.is-selected')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }

  /* ---------------- HUD บอสระหว่างดวล + แบนเนอร์เปิดตัวบอส ---------------- */
  function showBossMatchHUD(floorObj) {
    removeBossMatchHUD();
    const ld = leaderCard(floorObj.leaderId);

    // ป้ายเล็กมุมบนซ้ายบอกชั้นบอสระหว่างดวล
    const badge = document.createElement('div');
    badge.id = 'bof-tower-hud-pill';
    badge.className = 'bt-hud-pill';
    badge.style.setProperty('--boss-c', floorObj.accent);
    badge.innerHTML = `<span>🗼 ชั้น ${floorObj.floor}/${FLOORS.length}</span><b>${esc(floorObj.title)}</b>`;
    document.body.appendChild(badge);

    // แบนเนอร์เปิดตัวบอสแบบไม่บล็อกกระดาน (หายเองใน ~2.6 วิ หรือแตะปิด)
    const banner = document.createElement('div');
    banner.id = 'bof-tower-intro-banner';
    banner.className = 'bt-intro-banner';
    banner.style.setProperty('--boss-c', floorObj.accent);
    banner.innerHTML = `
      <div class="bt-intro-card">
        <img src="${esc(cardThumb(ld))}" alt="" onerror="this.onerror=null;this.src='${esc(ld ? ld.image : 'images/card-back.png')}'">
        <div class="bt-intro-txt">
          <small>🗼 BOSS TOWER · ชั้น ${floorObj.floor}/${FLOORS.length} · ${DIFF_META[floorObj.difficulty].label}</small>
          <strong>${esc(floorObj.title)}</strong>
          <p>“${esc(floorObj.intro)}”</p>
        </div>
      </div>
    `;
    banner.addEventListener('click', () => banner.remove());
    document.body.appendChild(banner);
    requestAnimationFrame(() => banner.classList.add('is-in'));

    clearTimeout(introTimer);
    introTimer = setTimeout(() => {
      banner.classList.remove('is-in');
      setTimeout(() => banner.remove(), 350);
    }, 2700);
  }

  function removeBossMatchHUD() {
    clearTimeout(introTimer);
    document.getElementById('bof-tower-hud-pill')?.remove();
    document.getElementById('bof-tower-intro-banner')?.remove();
    document.getElementById('bof-tower-result')?.remove();
  }

  function restoreAiConfig() {
    if (prevAiSnapshot && typeof aiConfig !== 'undefined' && aiConfig) {
      aiConfig.deckChoice = prevAiSnapshot.deckChoice;
      aiConfig.difficulty = prevAiSnapshot.difficulty;
      aiConfig.stepDelayMs = prevAiSnapshot.stepDelayMs;
      aiConfig.customDeckList = prevAiSnapshot.customDeckList || null;
      aiConfig.bossTier = prevAiSnapshot.bossTier || 0;
    } else if (typeof aiConfig !== 'undefined' && aiConfig) {
      aiConfig.customDeckList = null;
      aiConfig.bossTier = 0;
    }
    prevAiSnapshot = null;
  }

  function clearActiveRun() {
    activeFloor = null;
    restoreAiConfig();
    removeBossMatchHUD();
  }

  /* ---------------- เริ่มดวลบอสประจำชั้น ---------------- */
  function startBossBattle(floorObj) {
    const prog = loadProgress();
    if (floorObj.floor > maxUnlockedFloor(prog)) return;

    const dlg = document.getElementById('bof-tower-dialog');
    if (dlg && dlg.open) dlg.close();
    document.getElementById('bof-tower-result')?.remove();

    if (window.LobbyView && typeof window.LobbyView.applySelectedDeck === 'function') {
      window.LobbyView.applySelectedDeck();
    }

    if (typeof aiConfig !== 'undefined' && aiConfig) {
      if (!prevAiSnapshot) {
        prevAiSnapshot = {
          deckChoice: aiConfig.deckChoice,
          difficulty: aiConfig.difficulty,
          stepDelayMs: aiConfig.stepDelayMs,
          customDeckList: aiConfig.customDeckList || null,
          bossTier: aiConfig.bossTier || 0
        };
      }
      aiConfig.deckChoice = floorObj.leaderId;
      aiConfig.difficulty = floorObj.difficulty;
      aiConfig.stepDelayMs = DIFF_META[floorObj.difficulty].delay;
      aiConfig.customDeckList = Array.isArray(floorObj.deckList) && floorObj.deckList.length === 20
        ? [...floorObj.deckList]
        : null;
      aiConfig.bossTier = floorObj.bossTier || 1;
    }

    if (typeof pvpState !== 'undefined' && pvpState) {
      pvpState.isMultiplayer = false;
      pvpState.waitingForDefense = false;
    }

    activeFloor = floorObj;
    const lobby = document.getElementById('lobby-screen');
    const gameBox = document.querySelector('.game-container');
    if (lobby) lobby.style.display = 'none';
    if (gameBox) gameBox.style.display = 'flex';

    if (window.BOF_AUDIO && window.BOF_AUDIO.playCutIn) window.BOF_AUDIO.playCutIn('ace');
    if (typeof window.initGame === 'function') window.initGame();
    showBossMatchHUD(floorObj);
  }

  /* ---------------- หน้าสรุปผลหลังจบบอสไฟต์ ---------------- */
  function showBossResultOverlay(floorObj, isWin, firstClear, grandUnlocked) {
    document.getElementById('bof-tower-result')?.remove();
    const ld = leaderCard(floorObj.leaderId);
    const nextFloor = FLOORS.find(f => f.floor === floorObj.floor + 1) || null;

    const wrap = document.createElement('div');
    wrap.id = 'bof-tower-result';
    wrap.className = 'bt-result-overlay' + (isWin ? ' is-win' : ' is-lose');
    wrap.style.setProperty('--boss-c', floorObj.accent);

    const rewardHtml = isWin
      ? (firstClear
          ? `<div class="bt-res-rewards">
              <div class="bt-res-rew-title">🎁 รางวัลเคลียร์ครั้งแรก!</div>
              <div class="bt-reward-pills">
                <span class="bt-rpill is-coin">+${floorObj.coins.toLocaleString('th-TH')} 🪙 Coins</span>
                <span class="bt-rpill is-shard">+${floorObj.shards.toLocaleString('th-TH')} 🔮 ชาร์ด</span>
              </div>
              ${grandUnlocked ? `<div class="bt-res-grand">👑 พิชิตครบ 9 ชั้น! รับโบนัสใหญ่เพิ่ม +${GRAND_REWARD.coins.toLocaleString('th-TH')} 🪙 · +${GRAND_REWARD.shards.toLocaleString('th-TH')} 🔮</div>` : ''}
            </div>`
          : `<div class="bt-res-note">✅ เคลียร์ชั้นนี้ซ้ำสำเร็จ! (ได้รับเหรียญแมตช์ตามปกติ)</div>`)
      : `<div class="bt-res-note">💡 ลองปรับเด็คหรือเปลี่ยนจังหวะสกิลแล้วมาแก้มือใหม่ได้เสมอ!</div>`;

    wrap.innerHTML = `
      <div class="bt-result-box" role="dialog" aria-modal="true" aria-label="ผลการท้าดวลหอคอยบอส">
        <div class="bt-res-badge">${isWin ? '🏆 พิชิตบอสสำเร็จ!' : '💥 พ่ายแพ้ต่อบอส'}</div>
        <div class="bt-res-hero">
          <img src="${esc(cardThumb(ld))}" alt="" onerror="this.onerror=null;this.src='${esc(ld ? ld.image : 'images/card-back.png')}'">
          <div>
            <small>🗼 หอคอยบอส · ชั้น ${floorObj.floor} / ${FLOORS.length}</small>
            <h3>${esc(floorObj.title)}</h3>
            <p class="bt-res-quote">“${esc(isWin ? floorObj.winQuote : floorObj.loseQuote)}”</p>
          </div>
        </div>
        ${rewardHtml}
        <div class="bt-res-acts">
          ${isWin && nextFloor
            ? `<button type="button" id="bt-res-next" class="bt-cta">⚔️ ลุยชั้นถัดไป (ชั้น ${nextFloor.floor}) ➔</button>`
            : `<button type="button" id="bt-res-retry" class="bt-cta">${isWin ? '⚔️ ดวลชั้นนี้อีกครั้ง' : '🔥 ท้าดวลแก้มือ'}</button>`}
          <div class="bt-res-sub-acts">
            <button type="button" id="bt-res-tower" class="bt-ghost-btn">🗼 กลับหน้าหอคอย</button>
            <button type="button" id="bt-res-lobby" class="bt-ghost-btn">🏠 กลับล็อบบี้</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('is-open'));

    wrap.querySelector('#bt-res-next')?.addEventListener('click', () => {
      wrap.remove();
      if (nextFloor) startBossBattle(nextFloor);
    });
    wrap.querySelector('#bt-res-retry')?.addEventListener('click', () => {
      wrap.remove();
      startBossBattle(floorObj);
    });
    wrap.querySelector('#bt-res-tower')?.addEventListener('click', () => {
      clearActiveRun();
      if (typeof window.returnToLobbyScreen === 'function') window.returnToLobbyScreen();
      openTowerModal();
    });
    wrap.querySelector('#bt-res-lobby')?.addEventListener('click', () => {
      clearActiveRun();
      if (typeof window.returnToLobbyScreen === 'function') window.returnToLobbyScreen();
    });
  }

  /* ---------------- เชื่อมต่อกับระบบจบเกม & ล็อบบี้ ---------------- */
  function hookGameLifecycle() {
    // ห่อ showEndMatchModal (โหลดหลัง shop.js เพื่อรับเหรียญแมตช์ปกติด้วย แล้วแสดงหน้าจบบอส)
    if (typeof window.showEndMatchModal === 'function') {
      const origEnd = window.showEndMatchModal;
      window.showEndMatchModal = function (title, desc) {
        if (!activeFloor) return origEnd.call(this, title, desc);
        const floorObj = activeFloor;
        const isWin = String(title).includes('ชนะ');

        // แจกเหรียญแมตช์พื้นฐาน + นับเควสต์รายวัน/สัปดาห์ผ่าน BOFShop
        if (typeof resetMatchLogs === 'function') resetMatchLogs();
        const baseMatchCoins = isWin
          ? (floorObj.difficulty === 'HARD' ? 400 : (floorObj.difficulty === 'EASY' ? 250 : 300))
          : 100;
        if (window.BOFShop && typeof window.BOFShop.ensureProgress === 'function') {
          const pr = window.BOFShop.ensureProgress();
          if (pr && pr.daily && pr.weekly) {
            pr.daily.duelsCompleted = (pr.daily.duelsCompleted || 0) + 1;
            pr.weekly.duelsCompleted = (pr.weekly.duelsCompleted || 0) + 1;
            if (isWin) {
              pr.daily.duelsWon = (pr.daily.duelsWon || 0) + 1;
              pr.weekly.duelsWon = (pr.weekly.duelsWon || 0) + 1;
            }
          }
        }
        grantEconomyReward(baseMatchCoins, 0);

        let firstClear = false;
        let grandUnlocked = false;
        if (isWin) {
          const prog = loadProgress();
          if (!prog.cleared.includes(floorObj.floor)) {
            prog.cleared.push(floorObj.floor);
            firstClear = true;
            grantEconomyReward(floorObj.coins, floorObj.shards);
          }
          if (prog.cleared.length >= FLOORS.length && !prog.grandClaimed) {
            prog.grandClaimed = true;
            grandUnlocked = true;
            grantEconomyReward(GRAND_REWARD.coins, GRAND_REWARD.shards);
            if (window.BOF_AUDIO && window.BOF_AUDIO.playSsr) window.BOF_AUDIO.playSsr();
          }
          saveProgress(prog);
        }

        document.getElementById('bof-tower-intro-banner')?.remove();
        showBossResultOverlay(floorObj, isWin, firstClear, grandUnlocked);
      };
    }

    // คืนค่า aiConfig และลบ HUD เมื่อผู้เล่นกดยอมแพ้/กลับหน้าล็อบบี้
    if (typeof window.returnToLobbyScreen === 'function') {
      const origReturn = window.returnToLobbyScreen;
      window.returnToLobbyScreen = function () {
        clearActiveRun();
        return origReturn.apply(this, arguments);
      };
    }
  }

  function init() {
    const openFromTrigger = e => {
      e.preventDefault();
      const modeDlg = document.getElementById('lb-mode-dialog');
      if (modeDlg && modeDlg.open) modeDlg.close();
      openTowerModal();
    };
    document.getElementById('btn-lobby-tower')?.addEventListener('click', openFromTrigger);
    document.getElementById('nav-tower')?.addEventListener('click', openFromTrigger);
    document.addEventListener('bof:economy', updateNavBadge);
    hookGameLifecycle();
    updateNavBadge();
  }

  window.BOFBossTower = {
    open: openTowerModal,
    startFloor: num => {
      const f = FLOORS.find(x => x.floor === num);
      if (f) startBossBattle(f);
    },
    getProgress: loadProgress,
    isActive: () => Boolean(activeFloor),
    floors: FLOORS
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
