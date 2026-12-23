/* ============================================================================
   BOF BATTLE VIEW 2D / 3D CONTROLLER (js/battle-3d.js)
   - สลับมุมมองสนามต่อสู้ระหว่าง "2D" (แบบดั้งเดิม 100%) และ "3D" (โต๊ะเอียง TCG)
   - จำค่าใน localStorage ('bof_battle_view') · ค่าเริ่มต้น '3d'
   - ไม่แก้ตรรกะเกม/กติกาการ์ด · ย้ายเฉพาะ container เปลือกหน้าตาและ mirror ข้อมูล HUD
   ============================================================================ */
(function () {
  'use strict';

  const STORE_KEY = 'bof_battle_view';
  const VALID = { '2d': true, '3d': true };

  function loadMode() {
    try {
      const saved = localStorage.getItem(STORE_KEY);
      if (saved && VALID[saved]) return saved;
    } catch (e) {}
    return '3d';
  }

  let currentMode = loadMode();
  let appliedLayout = null; // null | '2d' | '3d-desktop' | '3d-mobile'

  // โครง 3D ที่สร้างครั้งเดียวแล้วสลับใช้งาน
  let stageEl = null;
  let tableEl = null;
  let seamEl = null;
  let topBarEl = null;
  let bottomBarEl = null;
  let oppHudEl = null;
  let oppHandSlotEl = null;
  let oppHandCountEl = null;
  let bottomLeftEl = null;
  let tickerSlotEl = null;
  let playerHudEl = null;
  let handSlotEl = null;
  let actionSlotEl = null;

  const isMob = () => Boolean(window.isMobileUI && window.isMobileUI());
  const arenaEl = () => document.getElementById('bof-game-arena');

  function leaderThumbOf(card) {
    if (!card) return 'images/card-back.png';
    if (window.LobbyData && typeof window.LobbyData.thumbOf === 'function') {
      return window.LobbyData.thumbOf(card);
    }
    return card.image || 'images/card-back.png';
  }

  function applyRootAttr() {
    document.documentElement.setAttribute('data-battle-view', currentMode);
  }

  function syncBodyActiveClass() {
    const arena = arenaEl();
    const visible = Boolean(arena && arena.style.display !== 'none' && getComputedStyle(arena).display !== 'none');
    document.body.classList.toggle('bof-arena-3d-active', visible && currentMode === '3d');
  }

  /* ---------------- สร้างปุ่มสลับ 2D | 3D (ในเกม + หน้าตั้งค่า) ---------------- */
  function buildSwitchHTML(extraClass) {
    return `
      <div class="bof-view-switch ${extraClass || ''}" role="group" aria-label="มุมมองหน้าแบทเทิล">
        <button type="button" class="bof-view-switch-btn" data-view="2d" aria-pressed="false">2D</button>
        <button type="button" class="bof-view-switch-btn" data-view="3d" aria-pressed="false">3D</button>
      </div>
    `;
  }

  function syncAllSwitchUI() {
    document.querySelectorAll('.bof-view-switch-btn[data-view]').forEach(btn => {
      const active = btn.getAttribute('data-view') === currentMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function ensureInGameSwitch() {
    const topBar = document.querySelector('#bof-game-arena .center-bar-top');
    if (!topBar || topBar.querySelector('#bof-view-switch-arena')) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = buildSwitchHTML();
    const sw = wrap.firstElementChild;
    sw.id = 'bof-view-switch-arena';
    sw.title = 'สลับมุมมองสนามต่อสู้ 2D / 3D';
    topBar.appendChild(sw);
    syncAllSwitchUI();
  }

  function bindGlobalSwitchClicks() {
    document.addEventListener('click', e => {
      const btn = e.target.closest && e.target.closest('.bof-view-switch-btn[data-view]');
      if (!btn) return;
      e.stopPropagation();
      const targetMode = btn.getAttribute('data-view');
      if (targetMode && targetMode !== currentMode) {
        if (window.BOF_AUDIO && typeof window.BOF_AUDIO.playButtonClick === 'function') {
          window.BOF_AUDIO.playButtonClick();
        }
        setMode(targetMode);
      }
    });
  }

  /* ---------------- สร้างองค์ประกอบเปลือก 3D ---------------- */
  function ensure3DNodes() {
    if (stageEl) return;

    stageEl = document.createElement('div');
    stageEl.className = 'b3d-stage b3d-only';
    tableEl = document.createElement('div');
    tableEl.className = 'b3d-table';
    seamEl = document.createElement('div');
    seamEl.className = 'b3d-seam';
    seamEl.setAttribute('aria-hidden', 'true');
    stageEl.appendChild(tableEl);

    topBarEl = document.createElement('div');
    topBarEl.className = 'b3d-top-bar b3d-hud-layer b3d-only';

    oppHudEl = document.createElement('div');
    oppHudEl.className = 'b3d-plate b3d-opp-hud';
    oppHudEl.title = 'คลิกดูรายละเอียดลีดเดอร์ฝ่ายตรงข้าม';
    oppHudEl.innerHTML = `
      <img class="b3d-avatar" alt="">
      <div class="b3d-meta">
        <div class="b3d-name-row">
          <span class="b3d-name">ฝ่ายตรงข้าม</span>
          <span class="b3d-tag">AI</span>
        </div>
        <div class="b3d-hp-row">
          <span class="b3d-hp-num">6<small>HP</small></span>
          <span class="b3d-pips" aria-hidden="true"></span>
        </div>
      </div>
    `;
    oppHudEl.addEventListener('click', () => {
      if (typeof gameState === 'undefined' || !gameState || !gameState.ai || !gameState.ai.leader) return;
      if (gameState.selectedAttackerSlot !== null && gameState.phase === 'Battle Phase') return;
      if (typeof window.openCardDetailModal === 'function') {
        window.openCardDetailModal(gameState.ai.leader, gameState.ai, oppHudEl);
      }
    });

    oppHandSlotEl = document.createElement('div');
    oppHandSlotEl.className = 'b3d-opp-hand-slot';
    oppHandCountEl = document.createElement('span');
    oppHandCountEl.className = 'b3d-opp-hand-pill';
    oppHandCountEl.innerHTML = '✋ <b>0</b>';
    oppHandSlotEl.appendChild(oppHandCountEl);

    topBarEl.appendChild(oppHudEl);
    topBarEl.appendChild(oppHandSlotEl);

    bottomBarEl = document.createElement('div');
    bottomBarEl.className = 'b3d-bottom-bar b3d-only';

    bottomLeftEl = document.createElement('div');
    bottomLeftEl.className = 'b3d-bottom-left';

    tickerSlotEl = document.createElement('div');
    tickerSlotEl.className = 'b3d-ticker-slot';

    playerHudEl = document.createElement('div');
    playerHudEl.className = 'b3d-plate b3d-player-hud';
    playerHudEl.title = 'คลิกดูรายละเอียดลีดเดอร์ของคุณ';
    playerHudEl.innerHTML = `
      <img class="b3d-avatar" alt="">
      <div class="b3d-meta">
        <div class="b3d-name-row">
          <span class="b3d-name">คุณ</span>
          <span class="b3d-tag">PLAYER</span>
        </div>
        <div class="b3d-hp-row">
          <span class="b3d-hp-num">6<small>HP</small></span>
          <span class="b3d-pips" aria-hidden="true"></span>
        </div>
      </div>
    `;
    playerHudEl.addEventListener('click', () => {
      if (typeof gameState === 'undefined' || !gameState || !gameState.player || !gameState.player.leader) return;
      if (typeof window.openCardDetailModal === 'function') {
        window.openCardDetailModal(gameState.player.leader, gameState.player, playerHudEl);
      }
    });

    bottomLeftEl.appendChild(tickerSlotEl);
    bottomLeftEl.appendChild(playerHudEl);

    handSlotEl = document.createElement('div');
    handSlotEl.className = 'b3d-hand-slot b3d-only';

    actionSlotEl = document.createElement('div');
    actionSlotEl.className = 'b3d-action-slot b3d-only';

    bottomBarEl.appendChild(bottomLeftEl);
    bottomBarEl.appendChild(handSlotEl);
    bottomBarEl.appendChild(actionSlotEl);
  }

  /* ---------------- จัดวาง DOM ตามโหมด (2D / 3D Desktop / 3D Mobile) ---------------- */
  function syncLayout(force) {
    const arena = arenaEl();
    if (!arena) return;

    ensureInGameSwitch();
    const aiHalf = arena.querySelector('.ai-mat-half');
    const divider = arena.querySelector('.mat-divider-zone');
    const playerHalf = arena.querySelector('.player-mat-half');
    const handDock = arena.querySelector('.hand-dock');
    const aiHeaderBar = aiHalf && aiHalf.querySelector('.side-header-bar');
    const aiHandVisual = document.getElementById('ai-hand-visual');
    const ctrlGroup = divider && divider.querySelector('.control-btn-group');
    const ticker = document.getElementById('live-battle-ticker');
    const passBtn = document.getElementById('btn-pass-turn-inline');

    if (!aiHalf || !divider || !playerHalf) return;

    const targetLayout = currentMode === '2d' ? '2d' : (isMob() ? '3d-mobile' : '3d-desktop');

    if (targetLayout === '2d') {
      if (!force && appliedLayout === '2d') {
        syncBodyActiveClass();
        return;
      }
      // คืนโครงสร้าง DOM 2D ดั้งเดิมแบบ 100%
      if (aiHeaderBar && aiHandVisual && aiHandVisual.parentElement !== aiHeaderBar) {
        const pill = aiHeaderBar.querySelector('.hand-counter-pill');
        if (pill) aiHeaderBar.insertBefore(aiHandVisual, pill);
        else aiHeaderBar.appendChild(aiHandVisual);
      }
      if (ctrlGroup) {
        if (ticker && ticker.parentElement !== ctrlGroup) ctrlGroup.appendChild(ticker);
        if (passBtn && passBtn.parentElement !== ctrlGroup) ctrlGroup.appendChild(passBtn);
      }
      if (handDock && handDock.parentElement !== playerHalf) {
        playerHalf.appendChild(handDock);
      }
      if (aiHalf.parentElement !== arena) arena.insertBefore(aiHalf, arena.firstChild);
      if (divider.parentElement !== arena) arena.insertBefore(divider, aiHalf.nextSibling);
      if (playerHalf.parentElement !== arena) arena.insertBefore(playerHalf, divider.nextSibling);

      [stageEl, topBarEl, bottomBarEl, handSlotEl].forEach(n => {
        if (n && n.parentElement === arena) n.remove();
      });

      appliedLayout = '2d';
      syncBodyActiveClass();
      return;
    }

    ensure3DNodes();

    // ประกอบโต๊ะ 3D ให้ลำดับลูกเป๊ะเสมอ: [AI Half] -> [Seam] -> [Player Half] (ป้องกัน seam ลอยขึ้นบนหลังสลับ 3D->2D->3D)
    if (tableEl.children[0] !== aiHalf || tableEl.children[1] !== seamEl || tableEl.children[2] !== playerHalf) {
      tableEl.append(aiHalf, seamEl, playerHalf);
    }

    if (targetLayout === '3d-desktop') {
      // โครง Desktop 3D: Top 3-Col Grid + Full-Bleed 3D Stage + Bottom 3-Col Grid
      if (topBarEl.parentElement !== arena) arena.appendChild(topBarEl);
      if (stageEl.parentElement !== arena) arena.appendChild(stageEl);
      if (bottomBarEl.parentElement !== arena) arena.appendChild(bottomBarEl);

      // คอลัมน์ซ้าย/กลาง/ขวาของแถบบน
      if (oppHudEl.parentElement !== topBarEl) topBarEl.appendChild(oppHudEl);
      if (oppHandSlotEl.parentElement !== topBarEl) topBarEl.appendChild(oppHandSlotEl);
      if (divider.parentElement !== topBarEl) topBarEl.appendChild(divider);

      // คอลัมน์ซ้าย/กลาง/ขวาของแถบล่าง
      if (bottomLeftEl.parentElement !== bottomBarEl) bottomBarEl.appendChild(bottomLeftEl);
      if (handSlotEl.parentElement !== bottomBarEl) bottomBarEl.appendChild(handSlotEl);
      if (actionSlotEl.parentElement !== bottomBarEl) bottomBarEl.appendChild(actionSlotEl);

      // มือคู่แข่งขึ้นไปอยู่กลางแถบบน
      if (aiHandVisual && aiHandVisual.parentElement !== oppHandSlotEl) {
        oppHandSlotEl.insertBefore(aiHandVisual, oppHandCountEl);
      }
      // มือผู้เล่นแยกออกมาอยู่กลางแถบล่างแบบ Screen-Space
      if (handDock && handDock.parentElement !== handSlotEl) {
        handSlotEl.appendChild(handDock);
      }
      // ย้าย Ticker ไปซ้ายล่าง และปุ่มเฟสไปขวาล่าง
      if (ticker && ticker.parentElement !== tickerSlotEl) {
        tickerSlotEl.appendChild(ticker);
      }
      if (passBtn && passBtn.parentElement !== actionSlotEl) {
        actionSlotEl.appendChild(passBtn);
      }
    } else {
      // 3D Mobile Portrait:
      // [Top Opponent Bar] -> [3D Tilted Tabletop] -> [Hand Dock + Quick-Peek] -> [Thumb Control Bar]
      if (bottomBarEl.parentElement === arena) bottomBarEl.remove();
      if (topBarEl.parentElement !== arena) arena.appendChild(topBarEl);
      if (stageEl.parentElement !== arena) arena.appendChild(stageEl);
      if (handSlotEl.parentElement !== arena) arena.appendChild(handSlotEl);
      if (divider.parentElement !== arena) arena.appendChild(divider);

      if (aiHandVisual && aiHandVisual.parentElement !== oppHandSlotEl) {
        oppHandSlotEl.insertBefore(aiHandVisual, oppHandCountEl);
      }
      if (handDock && handDock.parentElement !== handSlotEl) {
        handSlotEl.appendChild(handDock);
      }
      // คืน ticker และปุ่มเฟสกลับเข้าแถบควบคุมนิ้วโป้งด้านล่างมือถือ
      if (ctrlGroup) {
        if (ticker && ticker.parentElement !== ctrlGroup) ctrlGroup.appendChild(ticker);
        if (passBtn && passBtn.parentElement !== ctrlGroup) ctrlGroup.appendChild(passBtn);
      }
    }

    appliedLayout = targetLayout;
    syncBodyActiveClass();
    syncHudData();
  }

  /* ---------------- อัปเดตข้อมูลมุมซ้ายบน/ซ้ายล่าง (อ่านจาก gameState อย่างเดียว) ---------------- */
  function renderPips(container, hp, maxHp) {
    if (!container) return;
    const total = Math.max(1, Math.min(10, Number(maxHp || 6)));
    const cur = Math.max(0, Math.min(total, Number(hp || 0)));
    let html = '';
    for (let i = 0; i < total; i++) {
      html += `<i class="${i < cur ? '' : 'is-lost'}"></i>`;
    }
    container.innerHTML = html;
  }

  function setImgSafe(imgEl, card) {
    if (!imgEl || !card) return;
    const src = leaderThumbOf(card);
    if (imgEl.dataset.src === src) return;
    imgEl.dataset.src = src;
    imgEl.onerror = () => {
      imgEl.onerror = null;
      imgEl.src = card.image || 'images/card-back.png';
    };
    imgEl.src = src;
  }

  function syncHudData() {
    if (currentMode !== '3d' || !oppHudEl || !playerHudEl) return;
    if (typeof gameState === 'undefined' || !gameState || !gameState.player || !gameState.ai) return;

    const p = gameState.player;
    const a = gameState.ai;
    const isMyTurn = !gameState.gameOver && gameState.activeTurn === 'player';
    const isOppTurn = !gameState.gameOver && gameState.activeTurn === 'ai';

    const oppLeader = a.leader || {};
    const oppHp = Number(oppLeader.hp !== undefined ? oppLeader.hp : 6);
    const oppMax = Number(oppLeader.maxHp || 6);
    setImgSafe(oppHudEl.querySelector('.b3d-avatar'), oppLeader);

    let oppName = oppLeader.name || 'ฝ่ายตรงข้าม';
    let oppTag = 'AI';
    const isPvp = typeof pvpState !== 'undefined' && pvpState && pvpState.isMultiplayer;
    if (isPvp) {
      const oppRole = pvpState.role === 'host' ? 'guest' : 'host';
      oppName = (pvpState.profiles && pvpState.profiles[oppRole] && pvpState.profiles[oppRole].username) || oppName;
      oppTag = 'PvP';
    } else if (window.BOFBossTower && typeof window.BOFBossTower.isActive === 'function' && window.BOFBossTower.isActive()) {
      oppTag = 'BOSS';
    } else if (typeof aiConfig !== 'undefined' && aiConfig && aiConfig.difficulty) {
      oppTag = aiConfig.difficulty === 'EASY' ? 'ง่าย' : (aiConfig.difficulty === 'HARD' ? 'โหด' : 'ปกติ');
    }

    oppHudEl.querySelector('.b3d-name').textContent = oppName;
    oppHudEl.querySelector('.b3d-tag').textContent = oppTag;
    oppHudEl.querySelector('.b3d-hp-num').innerHTML = `${oppHp}<small>HP</small>`;
    renderPips(oppHudEl.querySelector('.b3d-pips'), oppHp, oppMax);
    oppHudEl.classList.toggle('is-turn', isOppTurn);
    oppHudEl.classList.toggle('is-low-hp', oppHp > 0 && oppHp <= 2);

    if (oppHandCountEl) {
      const cnt = Array.isArray(a.hand) ? a.hand.length : 0;
      oppHandCountEl.innerHTML = `✋ <b>${cnt}</b>`;
    }

    const plLeader = p.leader || {};
    const plHp = Number(plLeader.hp !== undefined ? plLeader.hp : 6);
    const plMax = Number(plLeader.maxHp || 6);
    setImgSafe(playerHudEl.querySelector('.b3d-avatar'), plLeader);

    let plName = 'ผู้เล่น';
    let plTag = plLeader.name || 'PLAYER';
    try {
      const acc = window.BOFAuth && typeof window.BOFAuth.getCurrentUser === 'function' ? window.BOFAuth.getCurrentUser() : null;
      if (acc && acc.username) plName = acc.username;
      else {
        const guest = localStorage.getItem('bof_guest_nickname');
        if (guest && guest.trim()) plName = guest.trim();
      }
    } catch (e) {}

    playerHudEl.querySelector('.b3d-name').textContent = plName;
    playerHudEl.querySelector('.b3d-tag').textContent = plTag.length > 14 ? plTag.slice(0, 14) + '…' : plTag;
    playerHudEl.querySelector('.b3d-hp-num').innerHTML = `${plHp}<small>HP</small>`;
    renderPips(playerHudEl.querySelector('.b3d-pips'), plHp, plMax);
    playerHudEl.classList.toggle('is-turn', isMyTurn);
    playerHudEl.classList.toggle('is-low-hp', plHp > 0 && plHp <= 2);
  }

  /* ---------------- Public API ---------------- */
  function setMode(mode) {
    if (!VALID[mode]) return;
    currentMode = mode;
    try { localStorage.setItem(STORE_KEY, mode); } catch (e) {}
    applyRootAttr();
    syncAllSwitchUI();
    syncLayout(true);
    if (window.DeckThemes && typeof window.DeckThemes.sync === 'function') {
      try { window.DeckThemes.sync(); } catch (e) {}
    }
    if (window.AimFx && typeof window.AimFx.refresh === 'function') {
      try { window.AimFx.refresh(); } catch (e) {}
    }
  }

  function getMode() {
    return currentMode;
  }

  function toggle() {
    setMode(currentMode === '3d' ? '2d' : '3d');
  }

  /* ---------------- Hook lifecycle & boot ---------------- */
  function boot() {
    applyRootAttr();
    bindGlobalSwitchClicks();
    ensureInGameSwitch();
    syncAllSwitchUI();
    syncLayout(true);

    // ห่อ renderBoardSlots (รองรับทั้งโหมดปกติ, Boss Tower และ PvP ที่เรียก _originalRenderGame)
    if (typeof window.renderBoardSlots === 'function' && !window.renderBoardSlots._bofBattle3d) {
      const origSlots = window.renderBoardSlots;
      window.renderBoardSlots = function (containerId) {
        const res = origSlots.apply(this, arguments);
        if (containerId === 'player-board') {
          try {
            syncLayout(false);
            syncHudData();
          } catch (e) { console.warn('[battle-3d]', e); }
        }
        return res;
      };
      window.renderBoardSlots._bofBattle3d = true;
    }

    // ห่อ returnToLobbyScreen เพื่อคืนคลาส body เมื่อกลับล็อบบี้
    if (typeof window.returnToLobbyScreen === 'function' && !window.returnToLobbyScreen._bofBattle3d) {
      const origRet = window.returnToLobbyScreen;
      window.returnToLobbyScreen = function () {
        const res = origRet.apply(this, arguments);
        syncBodyActiveClass();
        return res;
      };
      window.returnToLobbyScreen._bofBattle3d = true;
    }

    // เฝ้า style ของ #bof-game-arena เพื่อสลับ body.bof-arena-3d-active ทันทีที่เปิด/ปิดกระดาน
    const arena = arenaEl();
    if (arena) {
      new MutationObserver(() => {
        syncBodyActiveClass();
        if (arena.style.display !== 'none') {
          syncLayout(false);
          syncHudData();
        }
      }).observe(arena, { attributes: true, attributeFilter: ['style'] });
    }

    // เฝ้าขนาดจอ / การสลับโหมด PC <-> มือถือ
    window.addEventListener('resize', () => {
      syncLayout(false);
    });
  }

  window.BOFBattleView = { getMode, setMode, toggle, sync: () => { syncLayout(false); syncHudData(); } };

  applyRootAttr();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
