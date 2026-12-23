/* ============================================================================
   BOF มือถือ (Mobile Duel UX v2 · โหลดเป็นไฟล์สุดท้าย) — ทำงานเฉพาะ html.is-mobile
   - Haptic feedback เบา ๆ เมื่อแตะ/รูดการ์ด
   - Quick-Peek Strip เหนือมือการ์ด: แสดงชื่อ/พลัง/ป้ายสกิล 5 สี + คำแนะนำจังหวะ + ปุ่มส่องใบใหญ่
   - Hand Thumb-Scrub: รูดนิ้วซ้าย-ขวาบนมือการ์ดเพื่อยกใบที่ชี้พร้อมส่องสกิลทันที (ไม่ชน CardDrag ลากขึ้น)
   - แตะการ์ดคู่แข่งบนสนาม/ลีดเดอร์เพื่อส่องสกิลไวใน 1 แตะ (เมื่อไม่ได้กำลังเลือกเป้าหมาย)
   - แถบชี้บอกขอบมือที่เลื่อนได้ + ไฮไลต์เป้าหมายปิดเกมบนจอเล็ก
   ============================================================================ */
(function () {
  const canBuzz = typeof navigator.vibrate === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMob = () => Boolean(window.isMobileUI && window.isMobileUI());
  const buzz = ms => { if (canBuzz && isMob()) try { navigator.vibrate(ms); } catch (e) {} };
  window.BOFHaptic = buzz;

  const TAP = '#player-hand .card, #bof-game-arena .slot, #bof-game-arena .leader-card-slot, .btn, button, .lb-menu-item, .lb-mode';
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    const t = e.target.closest && e.target.closest(TAP);
    if (t && !t.disabled) buzz(t.matches('#btn-pass-turn-inline') ? 14 : 8);
  }, { capture: true, passive: true });

  /* ---------------- Mobile Quick-Peek Strip ---------------- */
  let peekEl = null;
  let peekCard = null;
  let peekOwner = null;
  let peekSourceEl = null;
  let manualDismissUid = null;
  let manualPeek = null; // { card, owner, el, hint } เมื่อแตะดูการ์ดคู่แข่งหรือรูดดู

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function ensurePeekBar() {
    if (peekEl && peekEl.isConnected) return peekEl;
    const dock = document.querySelector('#bof-game-arena .hand-dock');
    if (!dock) return null;
    peekEl = document.createElement('div');
    peekEl.id = 'bof-mobile-peek';
    peekEl.className = 'm-quick-peek';
    peekEl.hidden = true;
    peekEl.setAttribute('aria-live', 'polite');
    peekEl.innerHTML = `
      <img class="mqp-thumb" alt="">
      <div class="mqp-body">
        <div class="mqp-top">
          <strong class="mqp-name"></strong>
          <span class="mqp-stat"></span>
        </div>
        <div class="mqp-skill"></div>
        <div class="mqp-hint" hidden></div>
      </div>
      <div class="mqp-acts">
        <button type="button" class="mqp-btn mqp-zoom" aria-label="ดูการ์ดใบใหญ่">🔍</button>
        <button type="button" class="mqp-btn mqp-close" aria-label="ซ่อนแถบส่องการ์ด">✕</button>
      </div>
    `;
    dock.prepend(peekEl);

    peekEl.querySelector('.mqp-zoom')?.addEventListener('click', e => {
      e.stopPropagation();
      if (peekCard && typeof window.openCardDetailModal === 'function') {
        window.openCardDetailModal(peekCard, peekOwner || null, peekSourceEl || null);
      }
    });
    peekEl.querySelector('.mqp-close')?.addEventListener('click', e => {
      e.stopPropagation();
      manualDismissUid = peekCard ? (peekCard.uid || peekCard.id) : '__';
      manualPeek = null;
      hidePeek();
    });
    return peekEl;
  }

  function hidePeek() {
    if (peekEl) {
      peekEl.hidden = true;
      peekEl.classList.remove('is-open');
    }
    peekCard = null;
    peekOwner = null;
    peekSourceEl = null;
  }

  function formatCompactSkill(card) {
    const raw = (typeof getCardDescription === 'function' ? getCardDescription(card) : (card.desc || '')) || '';
    const firstLine = raw.split(/\r?\n/).map(s => s.trim()).find(Boolean) || 'ไม่มีความสามารถพิเศษ';
    const ct = window.BOFCardText;
    if (ct && typeof ct.formatAbilityHTML === 'function') {
      return ct.formatAbilityHTML(firstLine);
    }
    return `<span class="mqp-plain">${esc(firstLine)}</span>`;
  }

  function showPeek(card, owner, srcEl, hintText) {
    if (!isMob() || !card) { hidePeek(); return; }
    const bar = ensurePeekBar();
    if (!bar) return;

    peekCard = card;
    peekOwner = owner || null;
    peekSourceEl = srcEl || null;

    const thumb = bar.querySelector('.mqp-thumb');
    if (thumb) {
      const imgSrc = (window.LobbyData && typeof window.LobbyData.thumbOf === 'function')
        ? window.LobbyData.thumbOf(card)
        : (card.image || 'images/card-back.png');
      thumb.onerror = () => { thumb.onerror = null; thumb.src = card.image || 'images/card-back.png'; };
      thumb.src = imgSrc;
    }

    const nameEl = bar.querySelector('.mqp-name');
    if (nameEl) nameEl.textContent = card.name || '';

    const statEl = bar.querySelector('.mqp-stat');
    if (statEl) {
      if (card.type === 'Monster') {
        const pwr = (typeof getEffectivePower === 'function') ? getEffectivePower(card, owner) : (card.power || 0);
        statEl.textContent = `⚔️ ${pwr}`;
        statEl.className = 'mqp-stat is-atk';
      } else if (card.type === 'Leader') {
        const hp = card.hp !== undefined ? card.hp : (card.maxHp || 6);
        statEl.textContent = `❤️ ${hp}/${card.maxHp || 6}`;
        statEl.className = 'mqp-stat is-hp';
      } else {
        const ct = window.BOFCardText;
        statEl.textContent = ct ? ct.typeLabel(card.type) : (card.type || 'เวท');
        statEl.className = 'mqp-stat is-spl';
      }
    }

    const skillEl = bar.querySelector('.mqp-skill');
    if (skillEl) skillEl.innerHTML = formatCompactSkill(card);

    const hintEl = bar.querySelector('.mqp-hint');
    if (hintEl) {
      if (hintText) {
        hintEl.textContent = hintText;
        hintEl.hidden = false;
      } else {
        hintEl.hidden = true;
        hintEl.textContent = '';
      }
    }

    bar.hidden = false;
    bar.classList.add('is-open');
  }

  /* ---------------- Hand Scroll Edge Cues ---------------- */
  function updateHandOverflowCues() {
    const hand = document.getElementById('player-hand');
    const dock = hand && hand.closest('.hand-dock');
    if (!hand || !dock) return;
    if (!isMob()) {
      dock.classList.remove('has-scroll-left', 'has-scroll-right');
      return;
    }
    const maxScroll = hand.scrollWidth - hand.clientWidth;
    dock.classList.toggle('has-scroll-left', maxScroll > 8 && hand.scrollLeft > 8);
    dock.classList.toggle('has-scroll-right', maxScroll > 8 && hand.scrollLeft < maxScroll - 8);
  }

  /* ---------------- Sync With Game State ---------------- */
  function syncMobileDuelHUD() {
    if (!isMob() || typeof gameState === 'undefined' || !gameState) return;
    const arena = document.getElementById('bof-game-arena');
    if (!arena || arena.style.display === 'none' || gameState.gameOver) {
      manualPeek = null;
      hidePeek();
      return;
    }

    updateHandOverflowCues();

    // Lethal indicator on AI Leader slot when HP <= 1 and targeted
    const aiLeaderSlot = document.querySelector('#bof-game-arena .ai-mat-half .leader-card-slot');
    if (aiLeaderSlot && gameState.ai && gameState.ai.leader) {
      const isLethal = aiLeaderSlot.classList.contains('attack-target') && Number(gameState.ai.leader.hp) <= 1;
      aiLeaderSlot.classList.toggle('is-m-lethal', isLethal);
    }

    // Highlight next-phase button gently when player has nothing left to attack in Battle Phase
    const passBtn = document.getElementById('btn-pass-turn-inline');
    if (passBtn) {
      const isBattle = gameState.activeTurn === 'player' && gameState.phase === 'Battle Phase' && !passBtn.disabled;
      let hasReadyAttacker = false;
      if (isBattle && gameState.player && Array.isArray(gameState.player.board)) {
        hasReadyAttacker = gameState.player.board.some(m =>
          m && m.state === 'Stand' && (typeof canContestantAttack !== 'function' || canContestantAttack(gameState.player, m).allowed)
        );
      }
      passBtn.classList.toggle('is-m-phase-done', isBattle && !hasReadyAttacker);
    }

    // Priority 1: Selected card in hand
    if (gameState.selectedHandIndex !== null && gameState.selectedHandIndex !== undefined) {
      const c = gameState.player && gameState.player.hand && gameState.player.hand[gameState.selectedHandIndex];
      if (c) {
        manualPeek = null;
        const uid = c.uid || c.id;
        if (manualDismissUid !== uid) {
          const cardEl = document.querySelectorAll('#player-hand > .card')[gameState.selectedHandIndex] || null;
          const canDragBoard = window.CardDrag && typeof window.CardDrag.canDrag === 'function' && window.CardDrag.canDrag(c);
          const hint = canDragBoard
            ? '👆 แตะช่องสีทองบนสนาม หรือลากการ์ดขึ้นเพื่อลงสนาม'
            : '✨ แตะการ์ดเดิมหรือเลือกเป้าหมายเพื่อใช้งาน';
          showPeek(c, gameState.player, cardEl, hint);
        }
        return;
      }
    }

    // Priority 2: Selected attacker on board
    if (gameState.selectedAttackerSlot !== null && gameState.selectedAttackerSlot !== undefined) {
      const m = gameState.player && gameState.player.board && gameState.player.board[gameState.selectedAttackerSlot];
      if (m) {
        manualPeek = null;
        const uid = m.uid || m.id;
        if (manualDismissUid !== uid) {
          const slotEl = document.querySelectorAll('#player-board .slot')[gameState.selectedAttackerSlot] || null;
          const hint = (gameState.ai && gameState.ai.leader && gameState.ai.leader.hp <= 1)
            ? '💥 แตะลีดเดอร์หรือเป้าหมายกรอบแดงเพื่อปิดเกม!'
            : '⚔️ แตะเป้าหมายกรอบแดงเพื่อโจมตี · แตะตัวเดิมเพื่อยกเลิก';
          showPeek(m, gameState.player, slotEl, hint);
        }
        return;
      }
    }

    manualDismissUid = null;
    if (manualPeek && manualPeek.card) {
      showPeek(manualPeek.card, manualPeek.owner, manualPeek.el, manualPeek.hint || '');
    } else {
      hidePeek();
    }
  }

  /* ---------------- Hand Thumb-Scrub (รูดนิ้วเลือก/ส่องการ์ดบนมือ) ---------------- */
  function bindHandThumbScrub() {
    const hand = document.getElementById('player-hand');
    if (!hand) return;

    hand.addEventListener('scroll', updateHandOverflowCues, { passive: true });

    let pointerId = null;
    let startX = 0, startY = 0;
    let scrubbing = false;
    let lastScrubEl = null;

    const clearScrub = () => {
      if (lastScrubEl) lastScrubEl.classList.remove('is-m-scrubbed');
      lastScrubEl = null;
      scrubbing = false;
      pointerId = null;
    };

    const inspectCardAt = (clientX, clientY) => {
      const hit = document.elementFromPoint(clientX, clientY);
      const cardEl = hit ? hit.closest('#player-hand > .card') : null;
      if (!cardEl || cardEl === lastScrubEl) return;
      if (lastScrubEl) lastScrubEl.classList.remove('is-m-scrubbed');
      lastScrubEl = cardEl;
      cardEl.classList.add('is-m-scrubbed');
      const idx = Array.from(hand.querySelectorAll(':scope > .card')).indexOf(cardEl);
      const card = (typeof gameState !== 'undefined' && gameState.player && gameState.player.hand) ? gameState.player.hand[idx] : null;
      if (card) {
        buzz(6);
        manualDismissUid = null;
        manualPeek = { card, owner: gameState.player, el: cardEl, hint: '👆 แตะเพื่อเลือก · ลากขึ้นลงสนาม · กด 🔍 ดูใบใหญ่' };
        showPeek(card, gameState.player, cardEl, manualPeek.hint);
      }
    };

    hand.addEventListener('pointerdown', e => {
      if (!isMob()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!e.target.closest('#player-hand > .card')) return;
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      scrubbing = false;
    });

    window.addEventListener('pointermove', e => {
      if (pointerId === null || e.pointerId !== pointerId || !isMob()) return;
      if (window.CardDrag && typeof window.CardDrag.isBusy === 'function' && window.CardDrag.isBusy()) {
        clearScrub();
        return;
      }
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      // ลากขึ้นชัดเจนปล่อยให้ CardDrag ทำงานตามปกติ
      if (!scrubbing && dy < -12 && Math.abs(dy) >= Math.abs(dx)) {
        clearScrub();
        return;
      }
      if (!scrubbing && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        scrubbing = true;
      }
      if (scrubbing) {
        inspectCardAt(e.clientX, e.clientY);
      }
    });

    window.addEventListener('pointerup', e => {
      if (pointerId !== null && e.pointerId === pointerId) clearScrub();
    });
    window.addEventListener('pointercancel', clearScrub);
  }

  /* ---------------- 1-Tap Quick Peek On Opponent Board & Leaders ---------------- */
  function bindBoardQuickPeek() {
    const arena = document.getElementById('bof-game-arena');
    if (!arena) return;

    arena.addEventListener('click', e => {
      if (!isMob() || typeof gameState === 'undefined' || !gameState || gameState.gameOver) return;
      if (e.target.closest('#bof-mobile-peek')) return;

      // แตะพื้นที่ว่างบนสนาม → ซ่อนแถบส่องชั่วคราว (เฉพาะ manualPeek)
      const aiSlot = e.target.closest('#ai-board .slot');
      const aiLeader = e.target.closest('.ai-mat-half .leader-card-slot');
      const myLeader = e.target.closest('.player-mat-half .leader-card-slot');

      if (aiSlot && !aiSlot.classList.contains('attack-target') && !aiSlot.classList.contains('valid-target') && !gameState.pendingAction) {
        const idx = Array.from(document.querySelectorAll('#ai-board .slot')).indexOf(aiSlot);
        const m = gameState.ai && gameState.ai.board && gameState.ai.board[idx];
        if (m) {
          manualPeek = { card: m, owner: gameState.ai, el: aiSlot, hint: '👁️ การ์ดคู่แข่ง · กด 🔍 เพื่อดูรายละเอียดเต็ม' };
          showPeek(m, gameState.ai, aiSlot, manualPeek.hint);
        }
        return;
      }
      if (aiLeader && !aiLeader.classList.contains('attack-target') && !gameState.pendingAction) {
        const ld = gameState.ai && gameState.ai.leader;
        if (ld) {
          manualPeek = { card: ld, owner: gameState.ai, el: aiLeader, hint: '👁️ ลีดเดอร์คู่แข่ง · กด 🔍 เพื่อดูสกิลเต็ม' };
          showPeek(ld, gameState.ai, aiLeader, manualPeek.hint);
        }
        return;
      }
      if (myLeader && gameState.selectedHandIndex === null && gameState.selectedAttackerSlot === null && !gameState.pendingAction) {
        const ld = gameState.player && gameState.player.leader;
        if (ld) {
          manualPeek = { card: ld, owner: gameState.player, el: myLeader, hint: '👁️ ลีดเดอร์ของคุณ · กด 🔍 เพื่อดูสกิลเต็ม' };
          showPeek(ld, gameState.player, myLeader, manualPeek.hint);
        }
        return;
      }
      if (!e.target.closest('#player-hand') && !e.target.closest('#player-board .slot') && manualPeek) {
        manualPeek = null;
        if (gameState.selectedHandIndex === null && gameState.selectedAttackerSlot === null) hidePeek();
      }
    });
  }

  /* ---------------- Hook renderGame & Boot ---------------- */
  function initMobileDuelV2() {
    bindHandThumbScrub();
    bindBoardQuickPeek();

    if (typeof window.renderGame === 'function' && !window.renderGame._bofMobileV2) {
      const origRender = window.renderGame;
      window.renderGame = function () {
        const res = origRender.apply(this, arguments);
        syncMobileDuelHUD();
        return res;
      };
      window.renderGame._bofMobileV2 = true;
    }

    if (typeof window.returnToLobbyScreen === 'function' && !window.returnToLobbyScreen._bofMobileV2) {
      const origReturn = window.returnToLobbyScreen;
      window.returnToLobbyScreen = function () {
        manualPeek = null;
        manualDismissUid = null;
        hidePeek();
        return origReturn.apply(this, arguments);
      };
      window.returnToLobbyScreen._bofMobileV2 = true;
    }

    window.addEventListener('resize', () => {
      updateHandOverflowCues();
      if (!isMob()) hidePeek();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initMobileDuelV2);
  else initMobileDuelV2();
})();
