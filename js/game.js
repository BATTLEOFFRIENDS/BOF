/* ============================================================================
   หมวดที่ 1: ฐานข้อมูลการ์ดทั้งหมด (DATA-DRIVEN CARD DATABASE)
   แยกข้อมูลการ์ดและบล็อกความสามารถ (effects) ออกจากตัวประมวลผลอย่างชัดเจน
   ============================================================================ */
window.BOF_VERSION = '20261121R';

/* การ์ดและรายชื่อเด็คย้ายไป js/cards/*.js (โหลดก่อนไฟล์นี้) */
const DEFAULT_DECK_LIST = DECK_LISTS.L01;
const DEFAULT_NUEA_DECK_LIST = DECK_LISTS.L02;
const DEFAULT_DOOMSDAY_DECK_LIST = DECK_LISTS.L03;
const DEFAULT_DINO_DECK_LIST = DECK_LISTS.L04;
const DEFAULT_DEMON_DECK_LIST = DECK_LISTS.L05;
const DEFAULT_OAT_DECK_LIST = DECK_LISTS.L06;
const DEFAULT_MADOKA_DECK_LIST = DECK_LISTS.L07;
const DEFAULT_RANGDAO_DECK_LIST = DECK_LISTS.L08;
const DEFAULT_KILLER_DECK_LIST = DECK_LISTS.L09;

function isSpellCard(card) {
  return !!(card && (card.type === 'NormalSpell' || card.type === 'ReactionSpell' || card.type === 'LandSpell'));
}


/* ============================================================================
   หมวดที่ 2: ฟังก์ชันตรวจสอบเผ่า, คำสำคัญในชื่อการ์ด, คำอธิบายอัตโนมัติ และการคำนวณค่าพลังจากบล็อก
   ============================================================================ */
function isNueaCard(card) { return card && card.name && card.name.includes('เหนือ'); }
function isSoldierCard(card) { return card && card.name && card.name.includes('ทหาร'); }
function isPhraiCard(card) { return card && card.name && card.name.includes('ไพร่'); }
function isHanabiOrHibanaCard(c) { return Boolean(c && c.name && (c.name.includes('ฮานาบิ') || c.name.includes('ฮิบานะ'))); }
function isHanabiCard(c) { return Boolean(c && c.name && c.name.includes('ฮานาบิ')); }
function isHibanaCard(c) { return Boolean(c && c.name && c.name.includes('ฮิบานะ')); }
function isFusionMonster(c) { return Boolean(c && (c.isFusion || c.id === 'BT02_04' || (c.name && c.name.includes('สปาร์กซี่คอน')))); }
function isDragonicOverlordTheX(c) {
  if (!c || c.id !== 'KG04') return false;
  return Boolean(c.name && (c.name.includes('The X') || c.name.includes('THE X')));
}
function hasCardName(card, nameKeyword) { return !!(card && card.name && card.name.includes(nameKeyword)); }
function hasCardTribe(card, tribeName) {
  if (!card || !tribeName) return false;
  const tnLower = String(tribeName).toLowerCase().trim();
  const isKillerTribe = t => t === 'entity' || t === 'คิลเลอร์' || t === 'คิวเลอร์';
  if (tnLower === 'รางดาว' && card.id && /^BT02_0[1-8]$/.test(card.id)) return true;
  if (isKillerTribe(tnLower) && card.id && (/^BT02_(09|1[0-5])$/.test(card.id) || /^KL/i.test(card.id))) return true;
  if (Array.isArray(card.tribe)) {
    return card.tribe.some(t => {
      const tl = String(t).toLowerCase().trim();
      return tl === tnLower || (isKillerTribe(tnLower) && isKillerTribe(tl));
    });
  }
  const ctl = String(card.tribe || '').toLowerCase().trim();
  if (ctl === tnLower) return true;
  if (isKillerTribe(tnLower) && isKillerTribe(ctl)) return true;
  return false;
}
function isUnknownProtectingAbilities(contestant) {
  if (!contestant || !Array.isArray(contestant.graveyard) || typeof gameState === 'undefined') return false;
  const opp = (contestant === gameState.player) ? gameState.ai : gameState.player;
  const oppGraveLen = (opp && Array.isArray(opp.graveyard)) ? opp.graveyard.length : 0;
  if (contestant.graveyard.length >= oppGraveLen) return false;
  return contestant.graveyard.some(c => c && (c.id === 'KL10' || (c.name && c.name.includes('THE UNKNOWN'))));
}
function isMonsterImmuneToEnemyEffects(monster, boardOwner = null) {
  if (!monster) return false;
  if (monster.immuneToEnemyEffectsUntilEndOfTurn) return true;
  if (monster.id === 'BT02_04' || (monster.name && (monster.name.includes('สปาร์กซี่คอน') || monster.name.includes('สปาร์คคอน')))) return true;
  if (!boardOwner && typeof gameState !== 'undefined') {
    if (gameState.player && Array.isArray(gameState.player.board) && gameState.player.board.some(m => m && (m === monster || (m.uid && monster.uid && m.uid === monster.uid)))) {
      boardOwner = gameState.player;
    } else if (gameState.ai && Array.isArray(gameState.ai.board) && gameState.ai.board.some(m => m && (m === monster || (m.uid && monster.uid && m.uid === monster.uid)))) {
      boardOwner = gameState.ai;
    }
  }
  const isUroboros = (monster.id === 'BT02_11' || (monster.name && monster.name.includes('PROJECT UROBOROS-NE')));
  if (boardOwner && Array.isArray(boardOwner.darkDimension) && boardOwner.darkDimension.some(d => d && (d.id === 'BT02_13' || (d.name && d.name.includes('THE NEMESIS')))) && isUroboros) return true;
  if (boardOwner && Array.isArray(boardOwner.board) && boardOwner.board.some(m => m && m.id === 'BT02_09') && monster.name && (monster.name.toUpperCase().startsWith('THE ') || monster.name.toUpperCase() === 'THE' || (monster.id && monster.id.startsWith('KL')))) return true;
  return false;
}
function getEffectTriggerHint(effectDef) {
  if (!effectDef) return { context: '', kwCls: '' };
  const map = {
    ON_SUMMON: { context: 'เมื่อลงสนาม ลงสนาม', kwCls: 'is-auto' },
    ON_SUMMON_BY_EFFECT: { context: 'เมื่อลงสนาม ลงสนาม', kwCls: 'is-auto' },
    ON_DESTROY: { context: 'คำสั่งเสีย เมื่อถูกทำลาย', kwCls: 'is-death' },
    ON_BATTLE_DESTROY: { context: 'เมื่อถูกทำลายจากการต่อสู้ เมื่อถูกทำลาย', kwCls: 'is-death' },
    ON_KILL_UNIT: { context: 'ทำลายยูนิทสำเร็จ โจมตี', kwCls: 'is-auto' },
    ON_INTERCEPT: { context: 'รับการโจมตีแทนลีดเดอร์ ป้องกัน', kwCls: 'is-auto' },
    ON_HIT_LEADER: { context: 'โจมตีลีดเดอร์สำเร็จ โจมตี', kwCls: 'is-auto' },
    ACTIVATE_MAIN: { context: 'สั่งใช้งาน', kwCls: 'is-act' },
    ACTIVATE_LEADER: { context: 'สั่งใช้งาน ลีดเดอร์', kwCls: 'is-act' },
    ACTIVATE_GRAVE: { context: 'สั่งใช้งานจากนรก สั่งใช้งานในนรก นรก', kwCls: 'is-act' },
    CAST_SPELL: { context: 'เวทมนตร์', kwCls: 'is-spell' }
  };
  const base = map[effectDef.trigger] || { context: '', kwCls: '' };
  const stepTxt = Array.isArray(effectDef.steps) && typeof generateStepText === 'function'
    ? effectDef.steps.map(generateStepText).filter(Boolean).join(' ')
    : '';
  return {
    context: [base.context, effectDef.label || '', stepTxt].filter(Boolean).join(' ').trim(),
    kwCls: base.kwCls
  };
}

function inferActionSkillHint(caster, card, proceedCallback, explicitHint) {
  if (explicitHint && (explicitHint.context || explicitHint.kwCls)) return explicitHint;
  if (!card) return { context: '', kwCls: '' };
  if (isSpellCard(card)) return { context: card.type === 'ReactionSpell' ? 'รีแอคชั่น โจมตี' : 'เวทมนตร์', kwCls: 'is-spell' };
  const sameCard = c => c && (c === card || (card.uid && c.uid === card.uid));
  const inHand = Array.isArray(caster?.hand) && caster.hand.some(sameCard);
  const inGrave = Array.isArray(caster?.graveyard) && caster.graveyard.some(sameCard);
  const inDark = Array.isArray(caster?.darkDimension) && caster.darkDimension.some(sameCard);
  const onBoard = Array.isArray(caster?.board) && caster.board.some(sameCard);
  const cbSrc = typeof proceedCallback === 'function' ? proceedCallback.toString() : '';

  if (inGrave) return { context: 'สั่งใช้งานจากนรก สั่งใช้งานในนรก นรก', kwCls: 'is-act' };
  if (inDark) return { context: 'สั่งใช้งาน จากมิติมืด มิติมืด', kwCls: 'is-act' };
  if (inHand) return { context: 'สั่งใช้งานจากบนมือ จากบนมือ', kwCls: 'is-act' };
  if (onBoard) {
    if (/Summon|ON_SUMMON/i.test(cbSrc)) return { context: 'เมื่อลงสนาม ลงสนาม บนสนาม', kwCls: 'is-auto' };
    if (/Rest/.test(cbSrc) && /drawCards/.test(cbSrc)) return { context: 'คู่หู Rest จั่ว บนสนาม', kwCls: '' };
    if (/todoroRecover/i.test(cbSrc)) return { context: 'สั่งใช้งาน ขึ้นมือ บนสนาม 1 เทิร์น', kwCls: 'is-act' };
    if (/todoroMill/i.test(cbSrc)) return { context: 'สั่งใช้งาน ทิ้งมือ ใบบนสุด บนสนาม 1 เทิร์น', kwCls: 'is-act' };
    if (/BoardActivation|Activation|usedSkills|ACTIVATE_MAIN|todoro|hawks|ranger|roselia|marron|trailblazer/i.test(cbSrc)) {
      return { context: 'สั่งใช้งาน บนสนาม 1 เทิร์น', kwCls: 'is-act' };
    }
    if (/Battle|Attack|Intercept|Destroy|Kill/i.test(cbSrc) || (typeof gameState !== 'undefined' && gameState && gameState.phase === 'Battle Phase')) {
      let battleCtx = 'เมื่อจบการโจมตี โจมตี ทำลาย รับการโจมตี บนสนาม';
      if (/discard|ทิ้ง/i.test(cbSrc)) battleCtx += ' ทิ้งการ์ด ทำลายยูนิท';
      if (/heal|ฟื้นฟู|leader\.hp\s*=\s*Math\.min/i.test(cbSrc)) battleCtx += ' ลีดเดอร์ พลังชีวิต';
      return { context: battleCtx, kwCls: 'is-auto' };
    }
  }
  return { context: '', kwCls: '' };
}

function checkSparkconCancelBeforeAction(caster, card, proceedCallback, cancelCallback, actionHint = null) {
  if (typeof gameState === 'undefined' || !gameState || !caster || !card || card.type === 'Leader' || /^L0\d$/i.test(card.id)) {
    if (proceedCallback) proceedCallback();
    return;
  }
  const opp = (caster === gameState.player) ? gameState.ai : gameState.player;
  if (!opp) {
    if (proceedCallback) proceedCallback();
    return;
  }

  // 🥩 ตรวจสอบ UNBODIED FLESH (BT02_15): เมื่อฝ่ายตรงข้ามกำลังจะใช้การ์ดเวทมนตร์ สามารถยกเลิกความสามารถของการ์ดนั้น (เวทรีแอค 1 ครั้ง/เทิร์น)
  const canUseUnbodied = isSpellCard(card)
    && opp.spellQuota && opp.spellQuota.reactionUsed < 1
    && Array.isArray(opp.hand)
    && opp.hand.some(c => c && (c.id === 'BT02_15' || (c.name && c.name.includes('UNBODIED FLESH'))));

  const executeUnbodiedCancel = () => {
    const uIdx = opp.hand.findIndex(c => c && (c.id === 'BT02_15' || (c.name && c.name.includes('UNBODIED FLESH'))));
    if (uIdx === -1) {
      checkSparkcon();
      return;
    }
    const unbodiedCard = opp.hand.splice(uIdx, 1)[0];
    opp.spellQuota.reactionUsed += 1;
    resetCardStateForZoneChange(unbodiedCard);
    opp.graveyard.push(unbodiedCard);
    const isAiOpp = (opp === gameState.ai);
    showCardShowcaseBanner(unbodiedCard, (isAiOpp ? 'AI ' : '') + 'ร่าย UNBODIED FLESH!', `🚫 ยกเลิกความสามารถของการ์ดเวทมนตร์ "${card.name}"!`, '#dc2626', 1500);
    setLog(`🚫 [${isAiOpp ? 'AI - ' : ''}UNBODIED FLESH] ร่ายเวทรีแอค "UNBODIED FLESH" จากมือ ยกเลิกความสามารถของการ์ดเวทมนตร์ "${card.name}" สำเร็จ!`);

    // ส่งการ์ดเวทมนตร์ที่ถูกยกเลิกลงนรก
    if (Array.isArray(caster.hand)) {
      const cIdx = caster.hand.findIndex(c => c && (c.uid === card.uid || c === card));
      if (cIdx !== -1) {
        const pSpell = caster.hand.splice(cIdx, 1)[0];
        if (pSpell.type === 'ReactionSpell' && caster.spellQuota) caster.spellQuota.reactionUsed += 1;
        else if (caster.spellQuota) caster.spellQuota.normalUsed += 1;
        resetCardStateForZoneChange(pSpell);
        caster.graveyard.push(pSpell);
      }
    }
    renderGame();
    if (cancelCallback) cancelCallback();
  };

  const checkSparkcon = () => {
    if (!Array.isArray(opp.board) || card.type === 'Leader' || /^L0\d$/i.test(card.id)) {
      if (proceedCallback) proceedCallback();
      return;
    }
    const sparkcon = opp.board.find(m => m && (m.id === 'BT02_04' || (m.name && (m.name.includes('สปาร์กซี่คอน') || m.name.includes('สปาร์คคอน')))) && !m.sparkconNegateUsedThisTurn);
    if (!sparkcon) {
      if (proceedCallback) proceedCallback();
      return;
    }

    const executeCancel = () => {
      sparkcon.sparkconNegateUsedThisTurn = true;
      const isAiOpp = (opp === gameState.ai);
      showCardShowcaseBanner(sparkcon, (isAiOpp ? 'AI ' : '') + 'ออโต้ สปาร์กซี่คอน!', `🚫 ยกเลิกการสั่งใช้งานของ "${card.name}" และทำลายการ์ดนั้น!`, '#a855f7', 1500);
      setLog(`🚫 [${isAiOpp ? 'AI ' : ''}ออโต้ - สปาร์กซี่คอน] ยกเลิกการสั่งใช้งานของ "${card.name}" และทำลายการ์ดนั้นลงนรก!`);

      if (card.type === 'Leader' || /^L0\d$/i.test(card.id)) {
        return;
      } else {
        const bSlot = Array.isArray(caster.board) ? caster.board.findIndex(m => m && (m.uid === card.uid || m === card)) : -1;
        if (bSlot !== -1) {
          destroyBoardMonster(caster, bSlot, false, true);
        } else {
          const hIdx = Array.isArray(caster.hand) ? caster.hand.findIndex(c => c && (c.uid === card.uid || c === card)) : -1;
          if (hIdx !== -1) {
            const discarded = caster.hand.splice(hIdx, 1)[0];
            resetCardStateForZoneChange(discarded);
            caster.graveyard.push(discarded);
            if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(caster, discarded);
          } else {
            if (Array.isArray(caster.darkDimension)) {
              const ddIdx = caster.darkDimension.findIndex(c => c && (c.uid === card.uid || c === card));
              if (ddIdx !== -1) {
                const discarded = caster.darkDimension.splice(ddIdx, 1)[0];
                resetCardStateForZoneChange(discarded);
                caster.graveyard.push(discarded);
              }
            }
            if (Array.isArray(caster.castingZone)) {
              const czIdx = caster.castingZone.findIndex(c => c && (c.uid === card.uid || c === card));
              if (czIdx !== -1) {
                const discarded = caster.castingZone.splice(czIdx, 1)[0];
                resetCardStateForZoneChange(discarded);
                caster.graveyard.push(discarded);
              }
            }
            if (!caster.graveyard.some(c => c && (c.uid === card.uid || c === card))) {
              resetCardStateForZoneChange(card);
              caster.graveyard.push(card);
            }
          }
        }
      }
      renderGame();
      if (cancelCallback) cancelCallback();
    };

    const isPvpRemote = (typeof pvpState !== 'undefined' && pvpState.isMultiplayer && pvpState.conn && pvpState.conn.open && opp === gameState.ai);
    if (isPvpRemote) {
      requestPvpChoice(
        '💥 ออโต้: สปาร์กซี่คอน',
        `ฝ่ายตรงข้ามกำลังสั่งใช้งาน "${card.name}"!\n\nต้องการใช้ความสามารถของ "สปาร์กซี่คอน" ยกเลิกความสามารถนั้น และทำลายการ์ดนั้นหรือไม่? (ใช้ได้ 1 ครั้ง/เทิร์น)`,
        [
          { label: `🚫 ยกเลิกความสามารถ และทำลาย "${card.name}"`, color: '#dc2626' },
          { label: '❌ ไม่ใช้สกิล (ปล่อยให้ทำงาน)', color: '#475569' }
        ],
        (choiceIdx) => {
          if (choiceIdx === 0) {
            executeCancel();
          } else {
            if (proceedCallback) proceedCallback();
          }
        }
      );
      return;
    }

    if (opp === gameState.ai) {
      if (typeof aiConfig !== 'undefined' && aiConfig.difficulty !== 'EASY') {
        executeCancel();
        return;
      }
      if (proceedCallback) proceedCallback();
      return;
    }

    const targetSkillHint = inferActionSkillHint(caster, card, proceedCallback, actionHint);
    showChoiceModal(
      '💥 ออโต้: สปาร์กซี่คอน',
      `ฝ่ายตรงข้ามกำลังสั่งใช้งาน "${card.name}"!\n\nต้องการใช้ความสามารถของ "สปาร์กซี่คอน" ยกเลิกความสามารถนั้น และทำลายการ์ดนั้นหรือไม่? (ใช้ได้ 1 ครั้ง/เทิร์น)`,
      [
        {
          label: `🚫 ยกเลิกความสามารถ และทำลาย "${card.name}"`,
          color: '#dc2626',
          onSelect: () => executeCancel()
        },
        {
          label: '❌ ไม่ใช้สกิล (ปล่อยให้ทำงาน)',
          color: '#475569',
          onSelect: () => {
            if (proceedCallback) proceedCallback();
          }
        }
      ],
      { previewCards: [card], targetSkillHint }
    );
  };

  if (canUseUnbodied) {
    const isPvpRemote = (typeof pvpState !== 'undefined' && pvpState.isMultiplayer && pvpState.conn && pvpState.conn.open && opp === gameState.ai);
    if (isPvpRemote) {
      requestPvpChoice(
        '🥩 เวทมนตร์รีแอค: UNBODIED FLESH',
        `ฝ่ายตรงข้ามกำลังจะใช้การ์ดเวทมนตร์ "${card.name}"!\n\nต้องการร่าย "UNBODIED FLESH" จากมือ เพื่อยกเลิกความสามารถของการ์ดนั้นหรือไม่?`,
        [
          { label: '🚫 ร่าย UNBODIED FLESH (ยกเลิกความสามารถ)', color: '#dc2626' },
          { label: '❌ ไม่ใช้ UNBODIED FLESH', color: '#475569' }
        ],
        (choiceIdx) => {
          if (choiceIdx === 0) {
            executeUnbodiedCancel();
          } else {
            checkSparkcon();
          }
        }
      );
      return;
    }

    if (opp === gameState.ai) {
      if (typeof aiConfig !== 'undefined' && aiConfig.difficulty !== 'EASY') {
        executeUnbodiedCancel();
        return;
      }
      checkSparkcon();
      return;
    }

    const unbodiedCard = opp.hand.find(c => c && (c.id === 'BT02_15' || (c.name && c.name.includes('UNBODIED FLESH'))));
    showChoiceModal(
      '🥩 เวทมนตร์รีแอค: UNBODIED FLESH',
      `ฝ่ายตรงข้ามกำลังจะใช้การ์ดเวทมนตร์ "${card.name}"!\n\nต้องการร่าย "UNBODIED FLESH" จากมือ เพื่อยกเลิกความสามารถของการ์ดนั้นหรือไม่? (เวทรีแอค 1 ครั้ง/เทิร์น)`,
      [
        {
          label: `🚫 ร่าย UNBODIED FLESH เพื่อยกเลิกความสามารถ`,
          color: '#dc2626',
          card: unbodiedCard,
          onSelect: () => executeUnbodiedCancel()
        },
        {
          label: '❌ ไม่ใช้ UNBODIED FLESH',
          color: '#475569',
          onSelect: () => checkSparkcon()
        }
      ],
      { previewCards: unbodiedCard ? [unbodiedCard, card] : [card] }
    );
    return;
  }

  checkSparkcon();
}
function getCardMaxCopies(cardTemplate) { return cardTemplate && cardTemplate.maxCopies !== undefined ? cardTemplate.maxCopies : 2; }

// 📝 ระบบสร้างข้อความอธิบายความสามารถอัตโนมัติจากบล็อก effects (กรณีการ์ดใหม่ไม่ได้เขียน desc เอง)
function generateStepText(step) {
  switch (step.block) {
    case 'RECYCLE_GRAVE_DRAW':
      return `นำการ์ดจากนรกอย่างน้อย ${step.minGrave || 5} ใบกลับเข้ากอง แล้วจั่วการ์ด ${step.count || 2} ใบ`;
    case 'DRAW':
      if (step.bonusIfGraveAtLeast) {
        return `จั่วการ์ด ${step.count} ใบ (ถ้านรกมี ${step.bonusIfGraveAtLeast} ใบขึ้นไป จั่ว ${step.bonusCount} ใบ)`;
      }
      return `${step.side === 'OPPONENT' ? 'อีกฝ่าย' : ''}จั่วการ์ด ${step.count || 1} ใบ`;
    case 'DESTROY_UNIT':
      if (step.target === 'BOTH' && step.select === 'ALL') {
        return 'ทำลายยูนิตทั้งหมดบนสนามทั้ง 2 ฝั่ง';
      }
      return step.select === 'ALL'
        ? `ทำลายยูนิต${step.target === 'OPPONENT' ? 'อีกฝ่าย' : ''}ทุกใบ`
        : `เลือกทำลายยูนิต${step.target === 'OPPONENT' ? 'อีกฝ่าย' : ''} ${step.count || 1} ใบ`;
    case 'ADD_POWER': {
      const durText = step.duration === 'TURN' ? 'จนจบเทิร์น' : '';
      const filterLabel = step.filterTribe ? `เผ่า ${step.filterTribe}` : (step.filterName ? `ที่มีคำว่า "${step.filterName}"` : '');
      if (step.target === 'SELF_UNIT') return `พลังโจมตียูนิตนี้ +${step.amount} ${durText}`.trim();
      if (step.target === 'ALL_ALLIES') return `ยูนิต${filterLabel ? ` ${filterLabel}` : 'ฝั่งเรา'}ทุกใบพลัง +${step.amount} ${durText}`.trim();
      return `เลือกยูนิต${filterLabel ? ` ${filterLabel}` : 'ฝั่งเรา'} ${step.count || 1} ใบ พลัง +${step.amount} ${durText}`.trim();
    }
    case 'REDUCE_POWER': {
      const durText = step.duration === 'TURN' ? 'จนจบเทิร์น' : '';
      if (step.target === 'ALL_ENEMIES') return `ลดพลังยูนิตอีกฝ่ายทุกใบ -${step.amount} ${durText}`.trim();
      return `เลือกยูนิตอีกฝ่าย ${step.count || 1} ใบ พลัง -${step.amount} ${durText}`.trim();
    }
    case 'FLEX_POWER':
      return `เลือกยูนิต 1 ใบ (ฝั่งเราพลัง +${step.plusAmount} / ฝั่งตรงข้ามพลัง -${step.minusAmount})`;
    case 'HEAL_LEADER':
      return `ฟื้นฟู HP ลีดเดอร์เรา +${step.amount}`;
    case 'DAMAGE_LEADER':
      return `ทำดาเมจใส่ลีดเดอร์${step.side === 'OPPONENT' ? 'อีกฝ่าย' : ''} ${step.amount} หน่วย`;
    case 'MILL_DECK':
      return `ส่งการ์ดใบบนสุดของกอง${step.side === 'OPPONENT' ? 'อีกฝ่าย' : 'เรา'} ${step.count || 1} ใบลงนรก`;
    case 'RECOVER_FROM_GRAVE': {
      const label = step.filterTribe
        ? `เผ่า ${step.filterTribe}`
        : step.filterName
          ? `ที่มีคำว่า "${step.filterName}"`
          : step.filterType === 'SPELL'
            ? 'เวทมนตร์'
            : '';
      return `นำการ์ด${label ? ` ${label}` : ''} ${step.count || 1} ใบจากนรกขึ้นมือ`;
    }
    case 'SEARCH_DECK': {
      const label = step.filterTribe
        ? `เผ่า ${step.filterTribe}`
        : step.filterName
          ? `ที่มีคำว่า "${step.filterName}"`
          : '';
      return `ค้นหาการ์ด${label ? ` ${label}` : ''} ${step.upTo ? 'ไม่เกิน ' : ''}${step.count || 1} ใบจากกองการ์ดขึ้นมือ`;
    }
    case 'STAND_SELF':
      return 'สแตร์นยูนิทนี้';
    case 'BOUNCE_UNIT':
      return `เลือกยูนิตอีกฝ่าย ${step.count || 1} ใบ กลับขึ้นมือเจ้าของ`;
    case 'SEND_DECK_TO_GRAVE':
      return `นำ${step.filterType === 'MONSTER' ? 'ยูนิท' : 'การ์ด'}จากกองลงนรก ${step.count || 1} ใบ`;
    case 'RETURN_DARK_TO_GRAVE_BUFF':
      return `นำการ์ด${step.filterTribe ? `เผ่า ${step.filterTribe} ` : ''}จากมิติมืด ${step.count || 1} ใบกลับลงนรก ถ้าสำเร็จพลัง +${step.amount || 1} จนจบเทิร์น`;
    case 'SUMMON_FROM_GRAVE_REST':
      return `อัญเชิญ${step.filterTribe ? `ยูนิทเผ่า ${step.filterTribe} ` : 'ยูนิท'}${step.maxPower !== undefined ? `พลัง ${step.maxPower} หรือต่ำกว่า ` : ''}จากนรก ${step.count || 1} ใบลงสนามในสภาพเรส`;
    default:
      return '';
  }
}

function getCardDescription(card) {
  if (!card) return '';
  if (card.desc && card.desc.trim() !== '') return card.desc;
  if (!Array.isArray(card.effects) || card.effects.length === 0) return 'ไม่มีความสามารถพิเศษ';

  return card.effects.map(eff => {
    const triggerMap = {
      ON_SUMMON: 'ออโต้ (เมื่อลงสนาม): ',
      ON_DESTROY: 'คำสั่งเสีย: ',
      ON_BATTLE_DESTROY: 'เมื่อถูกทำลายจากการต่อสู้: ',
      ON_KILL_UNIT: 'ออโต้ (เมื่อทำลายยูนิทสำเร็จ): ',
      ON_INTERCEPT: 'ออโต้ (เมื่อรับการโจมตีแทนลีดเดอร์): ',
      ON_HIT_LEADER: 'ออโต้ (เมื่อโจมตีลีดเดอร์สำเร็จ): ',
      ACTIVATE_MAIN: 'สั่งใช้งาน: ',
      ACTIVATE_LEADER: 'สั่งใช้งาน/เทิร์น: ',
      CAST_SPELL: ''
    };
    const prefix = triggerMap[eff.trigger] || '';
    const stepsText = (eff.steps || []).map(generateStepText).filter(Boolean).join(' แล้ว');
    return `${prefix}${stepsText}`;
  }).filter(Boolean).join('\n');
}

// เติม desc อัตโนมัติให้การ์ดในฐานข้อมูลที่ไม่ได้ระบุ desc
CARD_DATABASE.forEach(c => {
  if (!c.desc) c.desc = getCardDescription(c);
});

function shuffleDeck(deckArray, contestant = null) {
  const arr = [...deckArray];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  // เล่นแอนิเมชันสับกองอัตโนมัติเฉพาะระหว่างการเล่นเกมจริง (เมื่อมีการค้นหากอง หรือการ์ดสั่งให้สับกอง)
  if (typeof gameState !== 'undefined' && gameState && !gameState.gameOver && gameState.phase !== 'Setup') {
    let side = null;
    if (contestant) {
      side = (contestant === gameState.player) ? 'player' : 'ai';
    } else if (gameState.player && deckArray === gameState.player.deck) {
      side = 'player';
    } else if (gameState.ai && deckArray === gameState.ai.deck) {
      side = 'ai';
    }
    if (side && typeof playDeckShuffleAnimation === 'function') {
      playDeckShuffleAnimation(null, side);
    }
  }

  return arr;
}

function shuffleArray(arr) {
  if (!Array.isArray(arr)) return arr;
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function createCardInstance(template, uid) {
  return {
    ...template,
    desc: getCardDescription(template),
    uid,
    state: 'Stand',
    basePower: template.power !== undefined ? template.power : 0,
    permPowerMod: 0,
    tempPowerMod: 0,
    untilEnemyEndPowerMod: 0,
    destroyAtEndOfTurn: false,
    burnLeaderOnKill: false,
    indestructibleUntilNextTurn: false,
    immuneToEnemyEffectsUntilEndOfTurn: false,
    oatShieldAvailable: false,
    oatShieldUsedThisTurn: false,
    beelzebubBuffThisTurn: false,
    tauntedByLeviathanUid: null,
    returnFromDarkDimensionId: null,
    usedSkills: {}
  };
}

function resetCardStateForZoneChange(card) {
  if (!card) return card;
  card.state = 'Stand';
  card.permPowerMod = 0;
  card.tempPowerMod = 0;
  card.untilEnemyEndPowerMod = 0;
  card.destroyAtEndOfTurn = false;
  card.burnLeaderOnKill = false;
  card.indestructibleUntilNextTurn = false;
  card.immuneToEnemyEffectsUntilEndOfTurn = false;
  card.oatShieldAvailable = false;
  card.oatShieldUsedThisTurn = false;
  card.beelzebubBuffThisTurn = false;
  card.tauntedByLeviathanUid = null;
  card.returnFromDarkDimensionId = null;
  card.usedSkills = {};
  card.tokoyaRestUsedThisTurn = false;
  card.tokoyaStandUsedThisTurn = false;
  card.taitenBattleUsedThisTurn = false;
  return card;
}

function isPartnerActive(contestant) {
  if (!contestant || !Array.isArray(contestant.board)) return false;
  const hasOnami = contestant.board.some(m => m !== null && m.id === 'DM01');
  const hasRoselia = contestant.board.some(m => m !== null && m.id === 'DM02');
  return hasOnami && hasRoselia;
}

// ⚡ คำนวณค่าพลังผ่านบล็อก CONTINUOUS_POWER และ CONTINUOUS_BOARD_AURA
function getEffectivePower(card, ownerContestant) {
  if (!card || card.type !== 'Monster') return 0;

  let total = (card.basePower !== undefined ? card.basePower : card.power)
    + (card.permPowerMod || 0)
    + (card.tempPowerMod || 0)
    + (card.untilEnemyEndPowerMod || 0);

  const owner = ownerContestant || (typeof gameState !== 'undefined' ? (
    (gameState.player && Array.isArray(gameState.player.board) && gameState.player.board.some(m => m && m.uid === card.uid))
      ? gameState.player
      : ((gameState.ai && Array.isArray(gameState.ai.board) && gameState.ai.board.some(m => m && m.uid === card.uid))
        ? gameState.ai
        : (gameState.player || null))
  ) : null);

  if (owner && Array.isArray(owner.board)) {
    // 0. แลนด์สเปล "สัญญาปีศาจ" (DMS01) ในมิติมืด: ยูนิทเผ่า "ปีศาจ" ทุกใบบนสนามพลังโจมตี +1 ทั้งเกม (สแตกตามจำนวนใบในมิติมืด)
    if (hasCardTribe(card, 'ปีศาจ') && Array.isArray(owner.darkDimension)) {
      const dms01Count = owner.darkDimension.filter(d => d && d.id === 'DMS01').length;
      if (dms01Count > 0) {
        total += dms01Count;
      }
    }

    // 0.4 ผู้บัญชาการ เอล่า (BT01_08) หรือ THE LICH (BT02_10): ใบ้ความสามารถการ์ดบนสนาม
    const oppContestant = (owner === gameState.player) ? gameState.ai : gameState.player;
    const isUnknownProtected = isUnknownProtectingAbilities(owner);
    const isLichSilencing = !isUnknownProtected && oppContestant && Array.isArray(oppContestant.board) && oppContestant.board.some(m => m && m.id === 'BT02_10') && (Array.isArray(oppContestant.hand) ? oppContestant.hand.length : 0) > (Array.isArray(owner.hand) ? owner.hand.length : 0);
    const isSilencedByEla = !isUnknownProtected && (((oppContestant && Array.isArray(oppContestant.board) && oppContestant.board.some(m => m && m.id === 'BT01_08')) || isLichSilencing));

    // 0.5 เพื่อนร่วมเดินทาง มิวเท็น (BT01_09): มีโอนามิบนสนามเรา -> ยูนิทเราทุกใบพลัง +1
    if (!isSilencedByEla && owner.board.some(m => m && m.id === 'BT01_09')) {
      const hasOnami = owner.board.some(m => m && (m.id === 'DM01' || (m.name && m.name.includes('โอนามิ'))));
      if (hasOnami) {
        total += 1;
      }
    }

    // 0.55 ฮานาบิสาวแว่น (BT02_03): ถ้ายูนิทนี้อยู่บนสนาม ยูนิทฟิวชั่นทุกใบฝั่งเรา พลัง +1
    if (!isSilencedByEla && isFusionMonster(card) && Array.isArray(owner.board) && owner.board.some(m => m && m.id === 'BT02_03')) {
      total += 1;
    }

    // 0.56 THE MASTERMIND (BT02_12): เมื่อมี THE NEMESIS บนสนามฝั่งเรา พลัง +2
    if (!isSilencedByEla && card.id === 'BT02_12' && Array.isArray(owner.board) && owner.board.some(m => m && (m.id === 'BT02_13' || (m.name && m.name.includes('THE NEMESIS'))))) {
      total += 2;
    }

    // 0.57 THE MASTERMIND ในมิติมืด (BT02_12): บัฟ PROJECT UROBOROS-NE พลัง +1
    if (!isSilencedByEla && (card.id === 'BT02_11' || (card.name && card.name.includes('PROJECT UROBOROS-NE'))) && Array.isArray(owner.darkDimension) && owner.darkDimension.some(d => d && (d.id === 'BT02_12' || (d.name && d.name.includes('THE MASTERMIND'))))) {
      total += 1;
    }

    // 0.58 THE GHOST FACE (KL06): ต่อเนื่อง : ยูนิทนี้พลังโจมตีเพิ่ม 1 หน่วย ตามจำนวนการ์ดในนรกของฝั่งตรงข้าม ทุกๆ 2 ใบ
    if (!isSilencedByEla && (card.id === 'KL06' || (card.name && card.name.includes('THE GHOST FACE')))) {
      const oppGraveLen = (oppContestant && Array.isArray(oppContestant.graveyard)) ? oppContestant.graveyard.length : 0;
      total += Math.floor(oppGraveLen / 2);
    }

    // 0.6 SUNDAY (RD07) ในนรก: ถ้าการ์ดใบนี้อยู่ในนรก ยูนิทบนสนามฝั่งเราทุกใบพลังโจมตีเพิ่ม 1 หน่วย
    const sundayCount = Array.isArray(owner.graveyard)
      ? owner.graveyard.filter(c => c && (c.id === 'RD07' || (c.name && c.name.toUpperCase().includes('SUNDAY')))).length
      : 0;
    if (sundayCount > 0) {
      total += sundayCount;
    }

    // 0.1 ดราโกนิค โอเวอร์ลอร์ด (KG01): เมื่อมือเราน้อยกว่าอีกฝ่าย พลัง +1
    if (!isSilencedByEla && card.id === 'KG01' && typeof gameState !== 'undefined') {
      const opp = (owner === gameState.player) ? gameState.ai : gameState.player;
      if (opp && Array.isArray(opp.hand) && Array.isArray(owner.hand) && owner.hand.length < opp.hand.length) {
        total += 1;
      }
    }

    // 0.2 ดราโกนิค โอเวอร์ลอร์ด The Rebirth (KG03): พลัง +1 ตามการ์ด "ดราโกนิค โอเวอร์ลอร์ด" ที่ชื่อไม่ซ้ำกันในนรก
    if (!isSilencedByEla && card.id === 'KG03' && Array.isArray(owner.graveyard)) {
      const uniqueOverlords = new Set();
      owner.graveyard.forEach(c => {
        if (c && c.name && c.name.includes('ดราโกนิค โอเวอร์ลอร์ด')) {
          uniqueOverlords.add(c.id || c.name);
        }
      });
      total += uniqueOverlords.size;
    }

    // 0.3 ดราโกนิค เบิร์นเอาท์ (KG07): เมื่อมียูนิทในนรก >= 3 ใบ พลัง +2
    if (!isSilencedByEla && card.id === 'KG07' && Array.isArray(owner.graveyard)) {
      const monsterGraveCount = owner.graveyard.filter(c => c && c.type === 'Monster').length;
      if (monsterGraveCount >= 3) {
        total += 2;
      }
    }


    // 1. บล็อก CONTINUOUS_POWER ของตัวการ์ดเอง
    if (!isSilencedByEla && Array.isArray(card.effects)) {
      card.effects.filter(e => e.trigger === 'CONTINUOUS_POWER').forEach(eff => {
        const cond = eff.condition;
        if (!cond) {
          total += (eff.amount || 0);
        } else if (cond.type === 'ALLY_ON_BOARD') {
          if (owner.board.some(m => m !== null && m.id === cond.cardId)) {
            total += (eff.amount || 0);
          }
        } else if (cond.type === 'PER_OTHER_ALLY_TRIBE') {
          const count = owner.board.filter(m =>
            m !== null && m.uid !== card.uid && hasCardTribe(m, cond.tribe)
          ).length;
          total += count * (eff.amountPerUnit || 1);
        } else if (cond.type === 'PER_OTHER_ALLY_NAME') {
          const count = owner.board.filter(m =>
            m !== null && m.uid !== card.uid && hasCardName(m, cond.nameKeyword)
          ).length;
          total += count * (eff.amountPerUnit || 1);
        } else if (cond.type === 'PER_GRAVE_COUNT') {
          const divisor = Math.max(1, cond.divisor || 3);
          const graveItems = Array.isArray(owner.graveyard) ? owner.graveyard : [];
          const graveLen = cond.nameKeyword
            ? graveItems.filter(c => c && hasCardName(c, cond.nameKeyword)).length
            : graveItems.length;
          const stacks = Math.floor(graveLen / divisor);
          total += stacks * (eff.amountPerUnit || 1);
        }
      });
    }

    // โอจิจิต (BT03_02): เมื่อยูนิทนี้อยู่บนสนาม ยูนิทที่มีชื่อ “จิต” พลังโจมตีเพิ่ม 1
    if (!isSilencedByEla && owner && Array.isArray(owner.board)) {
      if (owner.board.some(m => m !== null && m.id === 'BT03_02') && hasCardName(card, 'จิต')) {
        total += 1;
      }
    }

    // อาซุยจิต (BT03_03): เมื่อมีจำนวนการ์ดบนมือน้อยกว่าฝ่ายตรงข้าม ยูนิทนี้เพิ่มพลังโจมตี 1 หน่วย
    if (!isSilencedByEla && card.id === 'BT03_03' && oppContestant && owner.hand.length < oppContestant.hand.length) {
      total += 1;
    }

    // เดจิต 5% (BT03_04): ถ้าเรามีการ์ดบนมือน้อยกว่าฝั่งตรงข้าม ยูนิทนี้พลังโจมตีลดลง 3 หน่วย
    if (!isSilencedByEla && card.id === 'BT03_04' && oppContestant && owner.hand.length < oppContestant.hand.length) {
      total -= 3;
    }

    // ลิลิธ ผู้พิทักษ์พันธสัญญา (BT03_08): พลังโจมตีเพิ่ม 1 หน่วยตามจำนวนการ์ดในมิติมืดฝั่งเรา ทุกๆ 2 ใบ
    if (!isSilencedByEla && (card.id === 'BT03_08' || (card.name && card.name.includes('ลิลิธ')))) {
      const ddLen = Array.isArray(owner.darkDimension) ? owner.darkDimension.length : 0;
      total += Math.floor(ddLen / 2);
    }

    // เมฟิสโต (BT03_10): เมื่อยูนิทอยู่ช่อง 2 ของสนามเรา ยูนิทในช่อง 1 และ 3 พลังโจมตีเพิ่ม 2 หน่วย
    if (!isSilencedByEla && owner && Array.isArray(owner.board)) {
      const midMonster = owner.board[1];
      if (midMonster && (midMonster.id === 'BT03_10' || (midMonster.name && midMonster.name.includes('เมฟิสโต')))) {
        const slotIdx = owner.board.findIndex(m => m && (m.uid === card.uid || m === card));
        if (slotIdx === 0 || slotIdx === 2) {
          total += 2;
        }
      }
    }

    // 2. บล็อก CONTINUOUS_BOARD_AURA จาก Leader (เช่น ขุนเหนือ L02)
    if (owner && owner.leader && Array.isArray(owner.leader.effects)) {
      owner.leader.effects.filter(e => e.trigger === 'CONTINUOUS_BOARD_AURA').forEach(aura => {
        const matchesTargetTribe = !aura.targetTribe || hasCardTribe(card, aura.targetTribe);
        const matchesTargetName = !aura.targetNameKeyword || hasCardName(card, aura.targetNameKeyword);
        if (matchesTargetTribe && matchesTargetName) {
          if (aura.condition && aura.condition.type === 'MIN_TRIBE_COUNT') {
            const cnt = owner.board.filter(m => m !== null && hasCardTribe(m, aura.condition.tribe)).length;
            if (cnt >= aura.condition.count) total += (aura.amount || 0);
          } else if (aura.condition && aura.condition.type === 'MIN_NAME_COUNT') {
            const cnt = owner.board.filter(m => m !== null && hasCardName(m, aura.condition.nameKeyword)).length;
            if (cnt >= aura.condition.count) total += (aura.amount || 0);
          }
        }
      });
    }
  }

  return Math.max(0, total);
}

function getDefaultDeckForLeader(leaderId) {
  const list = DECK_LISTS[leaderId];
  return Array.isArray(list) ? list : DECK_LISTS.L01;
}

function createValidDeck(leaderId, mainDeckCardIds, ownerPrefix) {
  const leaderTemplate = CARD_DATABASE.find(c => c.id === leaderId && c.type === 'Leader')
    || CARD_DATABASE.find(c => c.type === 'Leader');

  const defaultListForLeader = getDefaultDeckForLeader(leaderTemplate.id);
  const sourceList = (Array.isArray(mainDeckCardIds) && mainDeckCardIds.length === 20)
    ? mainDeckCardIds
    : defaultListForLeader;

  const idCounter = {};
  const mainDeck = [];

  sourceList.forEach((cardId, index) => {
    const cardTemplate = CARD_DATABASE.find(c => c.id === cardId && c.type !== 'Leader');
    if (!cardTemplate) return;
    const maxAllowed = getCardMaxCopies(cardTemplate);
    idCounter[cardTemplate.id] = (idCounter[cardTemplate.id] || 0) + 1;
    if (idCounter[cardTemplate.id] <= maxAllowed && mainDeck.length < 20) {
      mainDeck.push(createCardInstance(cardTemplate, `${ownerPrefix}_${cardTemplate.id}_${index + 1}`));
    }
  });

  if (mainDeck.length < 20) {
    defaultListForLeader.forEach((cardId, idx) => {
      if (mainDeck.length >= 20) return;
      const cardTemplate = CARD_DATABASE.find(c => c.id === cardId && c.type !== 'Leader');
      if (!cardTemplate) return;
      const maxAllowed = getCardMaxCopies(cardTemplate);
      idCounter[cardTemplate.id] = (idCounter[cardTemplate.id] || 0) + 1;
      if (idCounter[cardTemplate.id] <= maxAllowed) {
        mainDeck.push(createCardInstance(cardTemplate, `${ownerPrefix}_fill_${idx + 1}`));
      }
    });
  }

  return {
    leader: {
      ...leaderTemplate,
      hp: leaderTemplate.maxHp,
      abilityUsedThisTurn: false
    },
    deck: shuffleDeck(mainDeck)
  };
}

function applyLeaderEffectDamage(targetSide, baseAmount = 1, sourceTitle = '') {
  if (!targetSide || !targetSide.leader) return 0;
  let amount = baseAmount;
  if (typeof gameState !== 'undefined' && gameState) {
    const allBoardMonsters = [...(gameState.player?.board || []), ...(gameState.ai?.board || [])].filter(Boolean);
    const targetSideKey = (targetSide === gameState.player) ? 'player' : 'ai';
    const krasue = allBoardMonsters.find(m => {
      if (!m || (m.id !== 'BT02_09' && !(m.name && m.name.includes('THE KRASUE')))) return false;
      if (!m.krasueUsedSideThisTurn) m.krasueUsedSideThisTurn = { player: false, ai: false };
      return !m.krasueUsedSideThisTurn[targetSideKey];
    });
    if (krasue) {
      if (!krasue.krasueUsedSideThisTurn) krasue.krasueUsedSideThisTurn = { player: false, ai: false };
      krasue.krasueUsedSideThisTurn[targetSideKey] = true;
      krasue.krasueUsedThisTurn = true;
      amount += 1;
      setLog(`👻 [ออโต้ / 1 เทิร์น - THE KRASUE] ลีดเดอร์ของ ${targetSide.name || targetSideKey} เสียพลังชีวิตจากความสามารถของการ์ด -> เสียเพิ่มอีก 1 หน่วย (รวมเป็น ${amount} หน่วย)!`);
    }
  }
  targetSide.leader.hp = Math.max(0, targetSide.leader.hp - amount);
  if (typeof fxLeaderDamage === 'function') fxLeaderDamage(targetSide, amount);
  if (sourceTitle) setLog(sourceTitle);
  if (typeof checkLeaderDamagedTriggers === 'function') checkLeaderDamagedTriggers(targetSide);
  if (typeof checkGameOver === 'function') checkGameOver();
  return amount;
}

function drawCards(contestant, count) {
  let actuallyDrawn = 0;
  for (let i = 0; i < count; i++) {
    if (contestant.deck.length > 0) {
      const card = contestant.deck.pop();
      resetCardStateForZoneChange(card);
      contestant.hand.push(card);
      actuallyDrawn++;
    }
  }

  // 🔪 THE SLASHER (KL02): เมื่อฝ่ายตรงข้ามจั่วการ์ด ลีดเดอร์ของฝั่งตรงข้ามเสียพลังชีวิต 1 หน่วย (ออโต้ / 1 เทิร์น)
  if (actuallyDrawn > 0 && typeof gameState !== 'undefined' && gameState && gameState.phase && gameState.phase !== 'Mulligan') {
    const opp = (contestant === gameState.player) ? gameState.ai : gameState.player;
    if (opp && Array.isArray(opp.board)) {
      const slasher = opp.board.find(m => m && (m.id === 'KL02' || (m.name && m.name.includes('THE SLASHER'))) && !m.slasherDrawBurnUsedThisTurn);
      if (slasher) {
        slasher.slasherDrawBurnUsedThisTurn = true;
        showCardShowcaseBanner(slasher, 'ออโต้: THE SLASHER!', `🔪 ฝ่ายตรงข้ามจั่วการ์ด -> ลีดเดอร์ของ ${contestant.name} เสีย 1 HP!`, '#dc2626', 1200);
        applyLeaderEffectDamage(contestant, 1, `🔪 [ออโต้ / 1 เทิร์น - THE SLASHER] ฝ่ายตรงข้ามจั่วการ์ด -> ลีดเดอร์ของ ${contestant.name} เสียพลังชีวิต 1 หน่วย!`);
      }
    }
  }
}

function performMulligan(contestant, indicesToMulligan) {
  if (!indicesToMulligan || indicesToMulligan.length === 0) return;
  const sortedIndices = [...indicesToMulligan].sort((a, b) => b - a);
  const returnedCards = [];

  for (const idx of sortedIndices) {
    if (contestant.hand[idx]) {
      returnedCards.push(contestant.hand.splice(idx, 1)[0]);
    }
  }

  drawCards(contestant, returnedCards.length);
  contestant.deck.push(...returnedCards);
  contestant.deck = shuffleDeck(contestant.deck);
}

// วางการ์ดทับช่องเดิม: ส่งใบเก่าลงนรกโดย "ไม่ถือว่าถูกทำลาย"

// หาเจ้าของการ์ดจริง: เทียบ prefix ของ uid (ก่อน '_') กับ ownerPrefix ของแต่ละฝ่าย
// (PvP ใช้ P1/P2 และสลับมุมมองกันบนแต่ละเครื่อง จึงห้ามผูก 'P1' = gameState.player ตายตัว)
function getCardOriginalOwner(card, fallbackContestant = null) {
  if (!card) return fallbackContestant;
  const { player, ai } = gameState;
  // originalOwner ที่ผ่าน JSON sync มาจะเป็นสำเนา ไม่ใช่ object จริง จึงใช้ได้เฉพาะตอนอ้างอิงตรงกัน
  if (card.originalOwner && (card.originalOwner === player || card.originalOwner === ai)) {
    return card.originalOwner;
  }
  if (typeof card.uid === 'string' && card.uid.includes('_')) {
    const prefix = card.uid.split('_')[0];
    if (player && player.ownerPrefix === prefix) return player;
    if (ai && ai.ownerPrefix === prefix) return ai;
  }
  return fallbackContestant;
}

function sendOverwrittenMonsterToGrave(contestant, slotIndex) {
  const oldMonster = contestant.board[slotIndex];
  if (!oldMonster) return null;
  if (oldMonster.oatShieldAvailable && !oldMonster.oatShieldUsedThisTurn) {
    oldMonster.oatShieldUsedThisTurn = true;
    setLog(`🛡️ [ออโต้/1 เทิร์น - ${oldMonster.name}] ป้องกันการถูกทำลายหรือนำลงนรกสำเร็จ!`);
    return oldMonster;
  }
  const targetGraveContestant = getCardOriginalOwner(oldMonster, contestant);
  fxCardDestroyed(contestant, slotIndex, oldMonster);
  contestant.board[slotIndex] = null;
  resetCardStateForZoneChange(oldMonster);
  targetGraveContestant.graveyard.push(oldMonster);
  return oldMonster;
}

// ทำลายยูนิตบนสนาม (รันบล็อก ON_DESTROY และ ON_BATTLE_DESTROY อัตโนมัติ)
function destroyBoardMonster(boardOwner, slotIndex, isFromBattle = false, isByEnemyEffect = false) {
  const monster = boardOwner.board[slotIndex];
  if (!monster) return { destroyed: false, reason: 'empty' };

  const opp = (boardOwner === gameState.player) ? gameState.ai : gameState.player;
  const oppHasWelt = opp && Array.isArray(opp.board) && opp.board.some(m => m !== null && m.id === 'RD06');
  const hasDanHengIL = Array.isArray(boardOwner.board) && boardOwner.board.some(m => m !== null && m.id === 'RD04');

  if (!isFromBattle) {
    if (!isByEnemyEffect && typeof gameState !== 'undefined' && gameState.activeTurn) {
      const activeContestant = gameState.activeTurn === 'player' ? gameState.player : gameState.ai;
      if (activeContestant !== boardOwner) {
        isByEnemyEffect = true;
      }
    }
  }

  // สปาร์กซี่คอน (BT02_04) และยูนิทที่ป้องกันผลของฝั่งตรงข้าม: ยูนิทนี้ไม่รับผลความสามารถของฝั่งตรงข้าม
  if (isByEnemyEffect && isMonsterImmuneToEnemyEffects(monster, boardOwner)) {
    setLog(`🛡️ [ต่อเนื่อง - ไม่รับผลความสามารถ] "${monster.name}" ไม่รับผลความสามารถของฝั่งตรงข้าม!`);
    return { destroyed: false, reason: 'sparkcon_immune', monster };
  }

  if (isByEnemyEffect && hasDanHengIL && !oppHasWelt) {
    setLog(`🛡️ [DAN HENG จ้าวทรนงคงปฐพี] ปกป้อง "${monster.name}" จากการถูกทำลายด้วยความสามารถ!`);
    return { destroyed: false, reason: 'dan_heng_protection', monster };
  }

  if (isByEnemyEffect && monster.immuneToEnemyEffectsUntilEndOfTurn && !oppHasWelt) {
    setLog(`🛡️ "${monster.name}" ไม่ได้รับผลจากความสามารถของการ์ดฝ่ายตรงข้ามในเทิร์นนี้!`);
    return { destroyed: false, reason: 'immune', monster };
  }

  if (monster.indestructibleUntilNextTurn && !oppHasWelt) {
    setLog(`🛡️ "${monster.name}" ไม่สามารถถูกทำลายได้จนเริ่มเทิร์นถัดไป!`);
    return { destroyed: false, reason: 'indestructible', monster };
  }

  if (monster.beelzebubBuffThisTurn && gameState.activeTurn === (boardOwner === gameState.player ? 'player' : 'ai')) {
    setLog(`🍔 [เบลเซบับ บาปตะกละ] ไม่ออกจากสนามจนจบเทิร์นฝ่ายเรา!`);
    return { destroyed: false, reason: 'beelzebub_buff', monster };
  }

  if (monster.oatShieldAvailable && !monster.oatShieldUsedThisTurn && !oppHasWelt) {
    monster.oatShieldUsedThisTurn = true;
    setLog(`🛡️ [ออโต้/1 เทิร์น - ${monster.name}] การ์ดใบนี้ไม่ถูกทำลายหรือนำลงนรก!`);
    return { destroyed: false, reason: 'oat_shield', monster };
  }

  // เพื่อนร่วมเดินทาง มิวเท็น (BT01_09): ยูนิทฝั่งเราทุกใบจะไม่ถูกทำลายจากความสามารถ
  const oppOfBoardOwner = (boardOwner === gameState.player) ? gameState.ai : gameState.player;
  const isOwnerSilencedByEla = !isUnknownProtectingAbilities(boardOwner) && oppOfBoardOwner && Array.isArray(oppOfBoardOwner.board) && oppOfBoardOwner.board.some(m => m && m.id === 'BT01_08');
  if (!isOwnerSilencedByEla && !isFromBattle && !oppHasWelt && Array.isArray(boardOwner.board) && boardOwner.board.some(m => m && m.id === 'BT01_09')) {
    setLog(`🛡️ [ต่อเนื่อง - มิวเท็น] ยูนิทฝั่งเราไม่ถูกทำลายจากความสามารถ!`);
    return { destroyed: false, reason: 'muten_protection', monster };
  }

  // ฮานาบิสาวแว่น (BT02_03): ยูนิทฟิวชั่นทุกใบฝั่งเรา ไม่ถูกทำลายจากความสามารถ
  if (!isFromBattle && !oppHasWelt && isFusionMonster(monster) && Array.isArray(boardOwner.board) && boardOwner.board.some(m => m && m.id === 'BT02_03')) {
    setLog(`🛡️ [ต่อเนื่อง - ฮานาบิสาวแว่น] ยูนิทฟิวชั่น "${monster.name}" ไม่ถูกทำลายจากความสามารถ!`);
    return { destroyed: false, reason: 'megane_protect', monster };
  }


  // THE KRASUE (BT02_09): ยูนิทที่มีชื่อ "THE" บนสนามเราไม่รับผลจากความสามารถของการ์ดฝั่งตรงข้าม
  if (isByEnemyEffect && !oppHasWelt && Array.isArray(boardOwner.board) && boardOwner.board.some(m => m && m.id === 'BT02_09')) {
    if (monster.name && (monster.name.toUpperCase().startsWith('THE ') || monster.name.toUpperCase() === 'THE' || (monster.id && monster.id.startsWith('KL')))) {
      setLog(`🛡️ [ต่อเนื่อง - THE KRASUE] "${monster.name}" ไม่รับผลจากความสามารถของการ์ดฝ่ายตรงข้าม!`);
      return { destroyed: false, reason: 'krasue_the_immune', monster };
    }
  }

  // THE NEMESIS ในมิติมืด (BT02_13): PROJECT UROBOROS-NE บนสนามเราไม่รับผลของความสามารถการ์ดฝั่งตรงข้าม
  if (isByEnemyEffect && !oppHasWelt && (monster.id === 'BT02_11' || (monster.name && monster.name.includes('PROJECT UROBOROS-NE')))) {
    if (Array.isArray(boardOwner.darkDimension) && boardOwner.darkDimension.some(d => d && (d.id === 'BT02_13' || (d.name && d.name.includes('THE NEMESIS'))))) {
      setLog(`🛡️ [ต่อเนื่อง - THE NEMESIS ในมิติมืด] "${monster.name}" ไม่รับผลจากความสามารถของการ์ดฝ่ายตรงข้าม!`);
      return { destroyed: false, reason: 'nemesis_uroboros_immune', monster };
    }
  }

  // 🐻 THE TRAPPER (KL04): ต่อเนื่อง : ไม่ถูกทำลายจากความสามารถของการ์ด
  if (!isFromBattle && !oppHasWelt && (monster.id === 'KL04' || (monster.name && monster.name.includes('THE TRAPPER')))) {
    setLog(`🐻 [ต่อเนื่อง - THE TRAPPER] "${monster.name}" ไม่ถูกทำลายจากความสามารถของการ์ด!`);
    return { destroyed: false, reason: 'trapper_protection', monster };
  }

  // ⚖️ THE JUDGMENT (KL01): ถ้าลีดเดอร์ของเรามีพลังชีวิตมากกว่าลีดเดอร์อีกฝั่ง ยูนิทบนสนามฝั่งเราทุกใบไม่ถูกทำลายจากความสามารถของการ์ด
  if (!isFromBattle && !oppHasWelt && Array.isArray(boardOwner.board) && boardOwner.board.some(m => m && (m.id === 'KL01' || (m.name && m.name.includes('THE JUDGMENT'))))) {
    if (boardOwner.leader && opp && opp.leader && boardOwner.leader.hp > opp.leader.hp) {
      setLog(`⚖️ [ต่อเนื่อง - THE JUDGMENT] HP ลีดเดอร์เรา (${boardOwner.leader.hp}) มากกว่าอีกฝ่าย (${opp.leader.hp}) -> ยูนิทบนสนามฝั่งเราไม่ถูกทำลายจากความสามารถของการ์ด!`);
      return { destroyed: false, reason: 'judgment_protection', monster };
    }
  }

  // THE MASTERMIND (BT02_12): เมื่อมี THE NEMESIS บนสนามฝั่งเรา ไม่ถูกทำลายจากความสามารถของการ์ด
  if (monster.id === 'BT02_12' && !isFromBattle && !oppHasWelt) {
    const hasNemesis = Array.isArray(boardOwner.board) && boardOwner.board.some(m => m && (m.id === 'BT02_13' || (m.name && m.name.includes('THE NEMESIS'))));
    if (hasNemesis) {
      setLog(`🛡️ [ต่อเนื่อง - THE MASTERMIND] มี THE NEMESIS บนสนาม -> "${monster.name}" ไม่ถูกทำลายจากความสามารถของการ์ด!`);
      return { destroyed: false, reason: 'mastermind_protect', monster };
    }
  }

  // ความรักที่แท้จริง (BT01_12): ยูนิทบนสนามเราจะไม่ถูกทำลายจากความสามารถของอีกฝั่งจนจบเกม
  const isEnemyEffect = isByEnemyEffect || (!isFromBattle && typeof gameState !== 'undefined' && gameState.activeTurn !== (boardOwner === gameState.player ? 'player' : 'ai'));
  if (isEnemyEffect && !oppHasWelt && Array.isArray(boardOwner.darkDimension) && boardOwner.darkDimension.some(c => c && c.id === 'BT01_12')) {
    setLog(`🌌 [ความรักที่แท้จริง] ยูนิทบนสนามได้รับการปกป้องจากมิติมืด ไม่ถูกทำลายจากความสามารถของอีกฝ่าย!`);
    return { destroyed: false, reason: 'true_love_protection', monster };
  }

  // ดราโกนิค โอเวอร์ลอร์ด (KG01): ไม่ถูกทำลายจากความสามารถของการ์ด
  if (monster.id === 'KG01' && !isFromBattle && !oppHasWelt) {
    setLog(`🛡️ [ออโต้ - ${monster.name}] ไม่ถูกทำลายจากความสามารถของการ์ด!`);
    return { destroyed: false, reason: 'effect_immune', monster };
  }

  // ออลจิต (M03) & ออลฟอจิต (M04) & อาซุยจิต (BT03_03) & คาร์โนทอรัส (BT03_14): ไม่ถูกทำลายจากความสามารถของการ์ด
  if ((monster.id === 'M03' || monster.id === 'M04' || monster.id === 'BT03_03' || monster.id === 'BT03_14') && !isFromBattle && !oppHasWelt) {
    setLog(`🛡️ [ต่อเนื่อง - ${monster.name}] ไม่ถูกทำลายจากความสามารถของการ์ด!`);
    return { destroyed: false, reason: 'effect_immune', monster };
  }

  // เดจิต 5% (BT03_04): ถ้าเรามีการ์ดบนมือน้อยกว่าฝั่งตรงข้าม ไม่ถูกทำลายจากความสามารถการ์ด
  if (monster.id === 'BT03_04' && !isFromBattle && !oppHasWelt && opp && boardOwner.hand.length < opp.hand.length) {
    setLog(`🛡️ [ต่อเนื่อง - เดจิต 5%] มือเราน้อยกว่าอีกฝ่าย -> ไม่ถูกทำลายจากความสามารถการ์ด!`);
    return { destroyed: false, reason: 'effect_immune', monster };
  }

  // 🛡️ ราชาอัศวิน อัลเฟรด (RP02): เมื่อมี "บลาสเตอร์ เบลด" บนสนามเรา ไม่ถูกทำลายจากความสามารถ
  if (monster.id === 'RP02' && !isFromBattle && !oppHasWelt) {
    const hasBlasterBlade = Array.isArray(boardOwner.board) && boardOwner.board.some(m => m && (m.id === 'RP03' || (m.name && m.name.includes('บลาสเตอร์ เบลด'))));
    if (hasBlasterBlade) {
      setLog(`🛡️ [ต่อเนื่อง - ${monster.name}] มี "บลาสเตอร์ เบลด" บนสนาม ไม่ถูกทำลายจากความสามารถของการ์ด!`);
      return { destroyed: false, reason: 'alfred_immune', monster };
    }
  }

  // 🛡️ โซลเซฟเวอร์ ดราก้อน (RP01): มือมากกว่าอีกฝ่าย -> ยูนิทเราทุกใบไม่ถูกทำลายจากความสามารถ
  if (!isFromBattle && !oppHasWelt && Array.isArray(boardOwner.board) && boardOwner.board.some(m => m && m.id === 'RP01')) {
    const opp = (boardOwner === gameState.player) ? gameState.ai : gameState.player;
    if (opp && Array.isArray(opp.hand) && Array.isArray(boardOwner.hand) && boardOwner.hand.length > opp.hand.length) {
      setLog(`🛡️ [ต่อเนื่อง - โซลเซฟเวอร์ ดราก้อน] มีการ์ดบนมือมากกว่าอีกฝ่าย -> "${monster.name}" ไม่ถูกทำลายจากความสามารถของการ์ด!`);
      return { destroyed: false, reason: 'soul_saver_immune', monster };
    }
  }

  // 🛡️ อัศวินแห่งความจริง กอร์ดอน (RP07): มือมากกว่าอีกฝ่าย -> ไม่ถูกทำลายจากการป้องกัน
  if (isFromBattle && monster.id === 'RP07' && !oppHasWelt && typeof gameState !== 'undefined') {
    const isDefending = gameState.activeTurn !== (boardOwner === gameState.player ? 'player' : 'ai');
    const opp = (boardOwner === gameState.player) ? gameState.ai : gameState.player;
    if (isDefending && opp && Array.isArray(opp.hand) && Array.isArray(boardOwner.hand) && boardOwner.hand.length > opp.hand.length) {
      setLog(`🛡️ [ต่อเนื่อง - กอร์ดอน] มีการ์ดบนมือมากกว่าอีกฝ่าย -> "${monster.name}" ไม่ถูกทำลายจากการป้องกัน!`);
      return { destroyed: false, reason: 'gordon_battle_protect', monster };
    }
  }

  // ดราโกนิค เบลดมาสเตอร์ไทเท็น (BT01_04): เมื่อมี "ดราโกนิค เบลดมาสเตอร์" ในนรก 2 ใบขึ้นไป ไม่ถูกทำลายจากความสามารถ
  if (monster.id === 'BT01_04' && !isFromBattle && !oppHasWelt) {
    const blademasterGraveCount = (Array.isArray(boardOwner.graveyard) ? boardOwner.graveyard : []).filter(c => c && c.name && c.name.includes('ดราโกนิค เบลดมาสเตอร์')).length;
    if (blademasterGraveCount >= 2) {
      setLog(`🛡️ [ต่อเนื่อง - ${monster.name}] มี "ดราโกนิค เบลดมาสเตอร์" ในนรก ${blademasterGraveCount} ใบ ไม่ถูกทำลายจากความสามารถของการ์ด!`);
      return { destroyed: false, reason: 'effect_immune', monster };
    }
  }

  // Ultimate Madoka (MD09): การ์ดใบนี้ไม่สามารถถูกทำลาย
  if ((monster.id === 'MD09' || monster.isUltimateMadoka) && !oppHasWelt) {
    setLog(`✨ [ออโต้ - ${monster.name}] ไม่สามารถถูกทำลายได้!`);
    return { destroyed: false, reason: 'ultimate_madoka', monster };
  }

  // กฎแห่งวัฏจักร (MD12): ป้องกันไม่ออกจากสนาม 1 ครั้ง
  if (monster.protectedOnce && !oppHasWelt) {
    delete monster.protectedOnce;
    if (typeof showCardShowcaseBanner === 'function') {
      showCardShowcaseBanner(monster, '🛡️ กฎแห่งวัฏจักร!', `ป้องกันไม่ให้ "${monster.name}" ถูกทำลาย 1 ครั้ง!`, '#ec4899', 1100);
    }
    setLog(`🛡️ [กฎแห่งวัฏจักร] ป้องกันไม่ให้ "${monster.name}" ถูกทำลายหรือนำออกจากสนาม 1 ครั้ง!`);
    return { destroyed: false, reason: 'law_of_cycles', monster };
  }

  // คานาเมะ มาโดกะ (MD03): ทิ้งการ์ด 1 ใบเพื่อปกป้อง โฮมุระ หรือ มาโดกะ
  if ((monster.id === 'MD03' || monster.id === 'MD04') && boardOwner.board.some(m => m && m.id === 'MD03') && !boardOwner.madokaProtectUsedThisTurn && boardOwner.hand.length > 0) {
    boardOwner.madokaProtectUsedThisTurn = true;
    const discarded = boardOwner.hand.pop();
    resetCardStateForZoneChange(discarded);
    boardOwner.graveyard.push(discarded);
    setLog(`🏹 [สกิลคานาเมะ มาโดกะ] ทิ้ง "${discarded.name}" 1 ใบ เพื่อปกป้อง "${monster.name}" ไม่ให้ออกจากสนาม!`);
    if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(boardOwner, discarded);
    return { destroyed: false, reason: 'madoka_protect', monster };
  }

  // อซาเซล ผู้ถูกเนรเทศ (BT03_07): ออโต้ / 1 เทิร์น : หากยูนิทเผ่า “ปีศาจ” ฝั่งเราจะถูกทำลายจากการต่อสู้
  if (isFromBattle && hasCardTribe(monster, 'ปีศาจ') && boardOwner.board.some(m => m && m.id === 'BT03_07') && !boardOwner.azazelBattleSaveUsedThisTurn && Array.isArray(boardOwner.deck) && boardOwner.deck.length > 0) {
    boardOwner.azazelBattleSaveUsedThisTurn = true;
    const millCount = Math.min(2, boardOwner.deck.length);
    if (!Array.isArray(boardOwner.darkDimension)) boardOwner.darkDimension = [];
    for (let i = 0; i < millCount; i++) {
      const topCard = boardOwner.deck.pop();
      if (topCard) {
        resetCardStateForZoneChange(topCard);
        boardOwner.darkDimension.push(topCard);
      }
    }
    setLog(`⚡ [ออโต้/1 เทิร์น - อซาเซล] นำการ์ดบนสุดของกอง ${millCount} ใบเข้ามิติมืด เพื่อปกป้อง "${monster.name}" จากการต่อสู้!`);
    if (typeof showCardShowcaseBanner === 'function') {
      showCardShowcaseBanner(monster, '🛡️ อซาเซล ผู้ถูกเนรเทศ!', `ส่งการ์ดเข้ามิติมืด ${millCount} ใบ ปกป้อง "${monster.name}" ไม่ออกจากสนาม!`, '#8b5cf6', 1100);
    }
    return { destroyed: false, reason: 'azazel_battle_save', monster };
  }

  // ดราโกนิค โอเวอร์ลอร์ด the rebirth (KG03): อีกฝ่ายต้องทิ้งการ์ด 2 ใบ ถ้าไม่ทำหรือไม่พอ ไม่ถูกทำลาย
  if (monster.id === 'KG03') {
    const oppContestant = (boardOwner === gameState.player) ? gameState.ai : gameState.player;
    if (oppContestant.hand.length < 2) {
      setLog(`🐉 [ออโต้ - The Rebirth] ฝ่ายตรงข้ามมีมือไม่ถึง 2 ใบ ไม่สามารถทิ้งได้ -> The Rebirth ไม่ถูกทำลาย!`);
      return { destroyed: false, reason: 'rebirth_protect', monster };
    }
    for (let i = 0; i < 2; i++) {
      const d = oppContestant.hand.pop();
      resetCardStateForZoneChange(d);
      oppContestant.graveyard.push(d);
      if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(oppContestant, d);
    }
    setLog(`🐉 [ออโต้ - The Rebirth] ${oppContestant.name} ทิ้งการ์ด 2 ใบเพื่อทำลาย The Rebirth!`);
  }

  fxCardDestroyed(boardOwner, slotIndex, monster, isFromBattle, isByEnemyEffect);
  boardOwner.board[slotIndex] = null;
  boardOwner.unitsDestroyedThisTurn = (boardOwner.unitsDestroyedThisTurn || 0) + 1;
  const otherContestant = (boardOwner === gameState.player) ? gameState.ai : gameState.player;

  const targetGraveContestant = getCardOriginalOwner(monster, boardOwner);
  const wasRevivedThisTurn = !!monster.revivedThisTurn;
  resetCardStateForZoneChange(monster);
  monster.revivedThisTurn = wasRevivedThisTurn;

  // ลิลิธ ผู้พิทักษ์พันธสัญญา (BT03_08): ยูนิทที่ถูกทำลายจากการต่อสู้โดยลิลิธ เข้ามิติมืดแทนการลงนรก
  const killer = gameState._battleKillerCard;
  if (isFromBattle && killer && (killer.id === 'BT03_08' || (killer.name && killer.name.includes('ลิลิธ')))) {
    if (!Array.isArray(targetGraveContestant.darkDimension)) targetGraveContestant.darkDimension = [];
    targetGraveContestant.darkDimension.push(monster);
    setLog(`🌌 [ต่อเนื่อง - ลิลิธ] ยูนิท "${monster.name}" ถูกทำลายโดย "ลิลิธ" -> นำเข้ามิติมืดแทนการลงนรก!`);
  } else {
    targetGraveContestant.graveyard.push(monster);
  }

  // 😈 แอสตารอธ ทูตแห่งขุมนรก (BT03_09): ออโต้ : เมื่อยูนิทนี้ถูกทำลาย เลือกการ์ดในนรกของทั้งสองฝั่งรวมกันไม่เกิน 2 ใบนำเข้ามิติมืดของแต่ละฝั่ง
  if (monster.id === 'BT03_09') {
    triggerAstarothDestroySkill(boardOwner);
  }


  // รันบล็อกความสามารถเมื่อถูกทำลาย (ON_DESTROY)
  EffectEngine.triggerCardEffects(monster, 'ON_DESTROY', {
    caster: boardOwner,
    opponent: otherContestant,
    sourceCard: monster,
    sourceSlot: slotIndex,
    isAI: boardOwner !== gameState.player
  });

  // รันบล็อกความสามารถเมื่อถูกทำลายจากการต่อสู้ (ON_BATTLE_DESTROY)
  if (isFromBattle) {
    EffectEngine.triggerCardEffects(monster, 'ON_BATTLE_DESTROY', {
      caster: boardOwner,
      opponent: otherContestant,
      sourceCard: monster,
      sourceSlot: slotIndex,
      isAI: boardOwner !== gameState.player
    });
  }

  // ตรวจสอบสกิลจากบนมือของ "แอชชี่ล่า" (DM07): ถ้ายูนิตฝ่ายเราถูกทำลายครบ 2 ใบขึ้นไปในเทิร์นนี้
  checkAshilaHandTrigger(boardOwner);

  // ⚡ คิริชิจิต (BT03_01): ออโต้ / 1 เทิร์น : เมื่อยูนิทนี้ถูกทำลาย อัญเชิญยูนิทนี้ลงสนาม
  if (monster.id === 'BT03_01' && !monster.kirishiReviveUsedThisTurn) {
    const emptySlot = boardOwner.board.findIndex(m => m === null);
    if (emptySlot !== -1) {
      const gIdx = targetGraveContestant.graveyard.findIndex(c => c.uid === monster.uid);
      if (gIdx !== -1) {
        const revived = targetGraveContestant.graveyard.splice(gIdx, 1)[0];
        revived.kirishiReviveUsedThisTurn = true;
        revived.state = 'Stand';
        boardOwner.board[emptySlot] = revived;
        setLog(`⚡ [ออโต้/1 เทิร์น - คิริชิจิต] ถูกทำลาย -> อัญเชิญกลับลงสนามสำเร็จ!`);
        showCardShowcaseBanner(revived, 'ออโต้: คิริชิจิต!', '⚡ ถูกทำลาย -> อัญเชิญกลับลงสนาม!', '#ef4444', 1200);
        EffectEngine.triggerCardEffects(revived, 'ON_SUMMON', {
          caster: boardOwner, opponent: otherContestant, sourceCard: revived, sourceSlot: emptySlot, isAI: boardOwner !== gameState.player
        });
      }
    }
  }

  return { destroyed: true, monster };
}

function checkAshilaHandTrigger(contestant) {
  if (!contestant || contestant.unitsDestroyedThisTurn < 2) return;

  const ashilaHandIdx = contestant.hand.findIndex(c => c.id === 'DM07');
  if (ashilaHandIdx === -1) return;

  if (contestant !== gameState.player) {
    const emptySlot = contestant.board.findIndex(m => m === null);
    if (emptySlot !== -1) {
      const summoned = contestant.hand.splice(ashilaHandIdx, 1)[0];
      resetCardStateForZoneChange(summoned);
      summoned.state = 'Stand';
      summoned.tempPowerMod += 2;
      contestant.board[emptySlot] = summoned;
      setLog('🔥 [AI แอชชี่ล่า] ยูนิตถูกทำลายครบ 2 ใบ! คอล "แอชชี่ล่า" จากบนมือลงสนามและพลังโจมตี +2 จนจบเทิร์น!');
      renderGame();
    }
    return;
  }

  setTimeout(() => {
    const currentIdx = contestant.hand.findIndex(c => c.id === 'DM07');
    if (currentIdx === -1 || gameState.gameOver) return;

    showChoiceModal(
      '🔥 เงื่อนไขสกิล "แอชชี่ล่า" บนมือทำงาน!',
      `ยูนิตฝั่งคุณถูกทำลายครบ ${contestant.unitsDestroyedThisTurn} ใบในเทิร์นนี้แล้ว!\nต้องการสั่งใช้งาน "แอชชี่ล่า" จากบนมือ เพื่อคอลลงสนามและเพิ่มพลังโจมตี +2 จนจบเทิร์นหรือไม่?`,
      [
        {
          cardId: 'DM07',
          label: '🔥 สั่งใช้งาน: คอล "แอชชี่ล่า" ลงสนาม (พลังโจมตี +2 จนจบเทิร์น!)',
          color: '#dc2626',
          onSelect: () => summonAshilaBySkillFromHand(contestant)
        },
        {
          label: 'ยังไม่ใช้ตอนนี้ (เก็บไว้บนมือก่อน)',
          color: '#475569',
          onSelect: () => renderGame()
        }
      ]
    );
  }, 150);
}

function summonAshilaBySkillFromHand(contestant) {
  const handIdx = contestant.hand.findIndex(c => c.id === 'DM07');
  if (handIdx === -1) return;

  const summoned = contestant.hand.splice(handIdx, 1)[0];
  resetCardStateForZoneChange(summoned);
  summoned.state = 'Stand';
  summoned.tempPowerMod += 2;

  const emptySlot = contestant.board.findIndex(m => m === null);
  if (emptySlot !== -1) {
    contestant.board[emptySlot] = summoned;
    setLog(`🔥 [สกิลแอชชี่ล่า] คอล "แอชชี่ล่า" จากบนมือลงช่องที่ ${emptySlot + 1} และพลังโจมตี +2 จนจบเทิร์น (เป็น ${getEffectivePower(summoned, contestant)})!`);
    renderGame();
  } else {
    gameState.pendingAction = {
      type: 'CALL_FROM_EFFECT_SELECT_SLOT',
      cardToPlace: summoned,
      onAfterPlace: null
    };
    setLog('🔥 [สกิลแอชชี่ล่า] สนามเต็ม 3 ช่อง — คลิกเลือกช่องบนสนามของคุณเพื่อวาง "แอชชี่ล่า" (Power 4) ทับ!');
    renderGame();
  }
}


/* ============================================================================
   หมวดที่ 3: สถานะเกม ระบบยืนยันการใช้การ์ด และหน้าต่างดูรายละเอียดการ์ด
   ============================================================================ */
const gameState = {
  turnCount: 1,
  activeTurn: 'player',
  phase: 'Mulligan',
  mulliganSelected: [],
  selectedHandIndex: null,
  selectedAttackerSlot: null,
  pendingAttack: null,
  pendingAction: null,
  isWaitingForChoice: false,
  isRollingDice: false,
  isAttacking: false,
  _attackingTimeout: null,
  gameOver: false,
  matchLogHistory: [],
  player: null,
  ai: null
};

function isChoiceModalOpen() {
  const m = document.getElementById('custom-choice-modal');
  return !!m && m.style.display !== 'none' && m.style.display !== '';
}

function isInterceptModalOpen() {
  const m = document.getElementById('intercept-modal');
  return !!m && m.style.display !== 'none' && m.style.display !== '';
}

// ตรวจสอบว่ากำลังมีหน้าต่างตัวเลือก, รอเลือกเป้าหมาย, ยูนิตกำลังโจมตี หรือรอการตัดสินใจของสกิลอยู่หรือไม่
function isInteractionBlocked() {
  if (gameState.gameOver) return false;
  const choiceVisible = isChoiceModalOpen();
  const interceptVisible = isInterceptModalOpen();

  // ป้องกันสถานะเคว้ง: หากไม่มี Modal เปิดอยู่และไม่มีระบบ PVP กำลังรอตัวเลือก ให้เคลียร์ isWaitingForChoice ที่อาจค้าง
  if (!choiceVisible && !interceptVisible && (!window.pvpState || !window.pvpState.pendingChoiceResolver)) {
    if (gameState.isWaitingForChoice) {
      gameState.isWaitingForChoice = false;
    }
  }

  if (choiceVisible || interceptVisible) return true;
  if (gameState.isAttacking) return true;
  if (gameState.pendingAction) return true;
  if (gameState.isWaitingForChoice) return true;
  return false;
}

function createContestant(name, isFirstPlayer, prefix, leaderId = 'L01', deckList = DEFAULT_DECK_LIST) {
  const setup = createValidDeck(leaderId, deckList, prefix);
  return {
    name,
    ownerPrefix: prefix,
    isFirstPlayer,
    turnsTaken: 0,
    attacksThisTurn: 0,
    unitsDestroyedThisTurn: 0,
    futureUsedThisTurn: false,
    lapineUsedThisTurn: false,
    allForJitUsed: false,
    mayaOncePerGameUsed: false,
    satanOncePerGameUsed: false,
    jitCrazyUpgraded: false,
    rp07RevivedThisGame: false,
    eponaUsedThisGame: false,
    leader: setup.leader,
    deck: setup.deck,
    hand: [],
    board: [null, null, null],
    graveyard: [],
    castingZone: [],
    darkDimension: [],
    spellQuota: { normalUsed: 0, reactionUsed: 0 }
  };
}

function findCardMentionedInLog(message) {
  if (typeof CARD_DATABASE === 'undefined' || !Array.isArray(CARD_DATABASE) || !message) return null;
  const sortedCards = CARD_DATABASE.filter(c => c && c.name).slice().sort((a, b) => b.name.length - a.name.length);
  for (const c of sortedCards) {
    if (message.includes(`"${c.name}"`)) return c;
  }
  const quoted = message.match(/"([^"]+)"/);
  if (quoted && quoted[1]) {
    const foundQuoted = sortedCards.find(c => c.name === quoted[1].trim());
    if (foundQuoted) return foundQuoted;
  }
  const bracketed = message.match(/\[(?:AI\s+|ออโต้\s*-\s*|คู่หู\s*-\s*)?([^\]]+)\]/);
  if (bracketed && bracketed[1]) {
    const clean = bracketed[1].replace(/^AI\s+/i, '').trim();
    const foundBracket = sortedCards.find(c => c.name === clean || clean.includes(c.name));
    if (foundBracket) return foundBracket;
  }
  return null;
}

function updateLastPlayedCardWidget(info) {
  const btn = document.getElementById('btn-last-card-pill');
  if (!btn) return;
  if (!info || !info.card) {
    btn.style.display = 'none';
    return;
  }
  const c = info.card;
  const thumb = btn.querySelector('.last-card-pill-img');
  const nameEl = btn.querySelector('.last-card-pill-name');
  const sideEl = btn.querySelector('.last-card-pill-side');
  if (thumb) {
    if (c.image) {
      thumb.src = c.image;
      thumb.style.display = 'block';
      thumb.onerror = () => { thumb.style.display = 'none'; };
    } else {
      thumb.style.display = 'none';
    }
  }
  if (nameEl) nameEl.textContent = c.name || 'การ์ดล่าสุด';
  if (sideEl) {
    sideEl.textContent = info.isAI ? '🤖 คู่แข่ง' : '👤 ฝั่งเรา';
    sideEl.style.color = info.isAI ? '#fca5a5' : '#86efac';
  }
  btn.style.borderColor = info.isAI ? 'rgba(244, 63, 94, 0.45)' : 'rgba(56, 189, 248, 0.45)';
  btn.style.background = info.isAI ? 'rgba(244, 63, 94, 0.1)' : 'rgba(56, 189, 248, 0.1)';
  btn.style.display = 'inline-flex';
}

function setLog(message) {
  let matchedCard = null;
  let actionSubText = '';
  let actorTitle = '';

  if (gameState._pendingBannerCard && (Date.now() - (gameState._pendingBannerCard.ts || 0) < 1800)) {
    matchedCard = gameState._pendingBannerCard.card;
    actionSubText = gameState._pendingBannerCard.actionSubText || '';
    actorTitle = gameState._pendingBannerCard.actorName || '';
    gameState._pendingBannerCard = null;
  } else {
    matchedCard = findCardMentionedInLog(message);
  }

  // แยกฝั่งผู้กระทำจริง (ไม่หลงคำว่า "ฝ่ายตรงข้าม" หรือ "ของ AI" ที่เป็นเป้าหมายของการกระทำเรา)
  const msgNoTargetAI = message.replace(/(?:ของ|ใส่|ฝั่ง)\s*AI\b/gi, '');
  const isExplicitAI = /🤖|\[เพื่อน\]|\[(?:AI|บอท)|\bAI\b|(?:^|\]\s*|:\s*)(?:ฝ่ายตรงข้าม|คู่แข่ง|บอท)/.test(msgNoTargetAI)
    || /🤖|\bAI\b|ฝ่ายตรงข้าม|คู่แข่ง/.test(actorTitle);
  const isExplicitPlayer = /(?:^|\]\s*|:\s*|["「])(?:คุณ|ผู้เล่น|ฝั่งเรา|ผู้เยี่ยมชม)|คลิกเลือก|ประกาศโจมตี|เลือกโจมตี|เทิร์นของคุณ/.test(message)
    || /คุณ|ผู้เล่น|ฝั่งเรา|ผู้เยี่ยมชม/.test(actorTitle);
  const isAI = isExplicitPlayer && !/🤖|\[เพื่อน\]|\[(?:AI|บอท)/.test(message) ? false : (isExplicitAI ? true : (gameState.activeTurn === 'ai'));

  const singleLog = document.getElementById('action-log');
  if (singleLog) {
    singleLog.textContent = message;
    const ticker = document.getElementById('live-battle-ticker');
    if (ticker) {
      ticker.classList.remove('ticker-bump');
      void ticker.offsetWidth;
      ticker.classList.add('ticker-bump');
    }
    const badge = document.getElementById('ticker-badge');
    if (badge) {
      if (isAI) {
        badge.textContent = '🤖 คู่แข่ง';
        badge.style.background = '#ef4444';
      } else if (message.includes('⚡') || message.includes('สกิล') || message.includes('เวท') || message.includes('✨') || message.includes('🧀')) {
        badge.textContent = '⚡ สกิล';
        badge.style.background = '#f59e0b';
      } else if (message.includes('⚔️') || message.includes('โจมตี') || message.includes('💥')) {
        badge.textContent = '⚔️ โจมตี';
        badge.style.background = '#f97316';
      } else {
        badge.textContent = '👤 ฝั่งเรา';
        badge.style.background = '#10b981';
      }
    }
  }

  const scrollbox = document.getElementById('action-log-scrollbox');
  if (scrollbox) {
    const logItem = document.createElement('div');
    logItem.className = 'log-item';
    if (isAI) {
      logItem.classList.add('ai-action');
    }
    logItem.textContent = `[Turn ${gameState.turnCount}] ${message}`;
    scrollbox.appendChild(logItem);
    scrollbox.scrollTop = scrollbox.scrollHeight;
  }

  if (!Array.isArray(gameState.matchLogHistory)) gameState.matchLogHistory = [];
  let logCategory = 'OTHER';
  if (/โจมตี|ดาเมจ|⚔️|💥|ตี/i.test(message)) logCategory = 'ATTACK';
  else if (/เวท|สกิล|✨|⚡|🔮|🏰|🌌|🧀/i.test(message)) logCategory = 'SPELL';
  else if (/อัญเชิญ|ลงสนาม|คอล|🦖|👑/i.test(message)) logCategory = 'SUMMON';

  const entry = {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    turn: gameState.turnCount,
    category: logCategory,
    message,
    isAI,
    cardId: matchedCard ? matchedCard.id : null,
    actorTitle: actorTitle || (isAI ? '🤖 ฝ่ายตรงข้าม' : '👤 ฝั่งเรา'),
    actionSubText: actionSubText || message,
    time: new Date().toLocaleTimeString('th-TH', { hour12: false })
  };

  gameState.matchLogHistory.push(entry);

  const tickerCounter = document.getElementById('ticker-counter');
  if (tickerCounter) tickerCounter.textContent = gameState.matchLogHistory.length;
  const combatCounter = document.getElementById('combat-log-counter');
  if (combatCounter) combatCounter.textContent = gameState.matchLogHistory.length;

  if (matchedCard) {
    gameState.lastPlayedCardInfo = {
      card: matchedCard,
      actorName: entry.actorTitle,
      actionSubText: entry.actionSubText,
      message: entry.message,
      turn: entry.turn,
      isAI: entry.isAI,
      category: entry.category,
      time: entry.time
    };
    updateLastPlayedCardWidget(gameState.lastPlayedCardInfo);
    updateCardDetailPanel(matchedCard);
  }
}

function checkGameOver() {
  if (!gameState.player || !gameState.ai) return false;
  if (gameState.gameOver) return true;

  // เงื่อนไขชนะพิเศษของแลนด์สเปล "ดินแดนปีศาจ" (DMS03):
  // เมื่อมีการ์ดในมิติมืดทั้งฝั่งเราและฝั่งตรงข้ามรวมกัน 15 ใบขึ้นไป ฝั่งที่มี "ดินแดนปีศาจ" ในมิติมืดชนะทันที!
  const totalDarkCards = (gameState.player.darkDimension ? gameState.player.darkDimension.length : 0)
    + (gameState.ai.darkDimension ? gameState.ai.darkDimension.length : 0);

  if (totalDarkCards >= 15) {
    const playerHasDemonRealm = gameState.player.darkDimension.some(c => c && c.id === 'DMS03');
    const aiHasDemonRealm = gameState.ai.darkDimension.some(c => c && c.id === 'DMS03');
    if (playerHasDemonRealm) {
      gameState.gameOver = true;
      gameState.pendingAction = null;
      setLog(`🏰 [ดินแดนปีศาจ] การ์ดในมิติมืดทั้ง 2 ฝั่งรวมกันครบ ${totalDarkCards} ใบ (≥ 15 ใบ) — คุณชนะเกมทันทีด้วยพลังของ "ดินแดนปีศาจ"!`);
      disableControls();
      setTimeout(() => showEndMatchModal('🏆 ชัยชนะแห่งดินแดนปีศาจ!', `การ์ดในมิติมืดทั้งสองฝ่ายรวมกันครบ ${totalDarkCards}/15 ใบ! คุณชนะเกมทันที!`), 500);
      return true;
    }
    if (aiHasDemonRealm) {
      gameState.gameOver = true;
      gameState.pendingAction = null;
      setLog(`💀 [ดินแดนปีศาจ] การ์ดในมิติมืดทั้ง 2 ฝั่งรวมกันครบ ${totalDarkCards} ใบ (≥ 15 ใบ) — ฝ่ายตรงข้ามชนะเกมทันทีด้วย "ดินแดนปีศาจ"!`);
      disableControls();
      setTimeout(() => showEndMatchModal('💀 คุณพ่ายแพ้!', `ฝ่ายตรงข้ามสะสมการ์ดในมิติมืดรวมกันครบ ${totalDarkCards}/15 ใบ ชนะด้วย "ดินแดนปีศาจ"!`), 500);
      return true;
    }
  }

  if (gameState.player.leader.hp <= 0) {
    gameState.gameOver = true;
    gameState.pendingAction = null;
    setLog('💀 จบเกม! Leader ของคุณ HP เหลือ 0 — คุณเป็นฝ่ายพ่ายแพ้!');
    disableControls();
    if (typeof showCardShowcaseBanner === 'function' && gameState.ai && gameState.ai.leader) {
      showCardShowcaseBanner(gameState.ai.leader, '💀 คุณพ่ายแพ้!', 'Leader ของคุณ HP เหลือ 0!', '#ef4444', 1500);
    }
    setTimeout(() => showEndMatchModal('💀 คุณพ่ายแพ้!', 'Leader ของคุณ HP เหลือ 0'), 400);
    return true;
  }
  if (gameState.ai.leader.hp <= 0) {
    gameState.gameOver = true;
    gameState.pendingAction = null;
    setLog('🏆 ยินดีด้วย! Leader ของฝ่ายตรงข้าม HP เหลือ 0 — คุณเป็นฝ่ายชนะ!');
    disableControls();
    if (typeof showCardShowcaseBanner === 'function' && gameState.player && gameState.player.leader) {
      showCardShowcaseBanner(gameState.player.leader, '🏆 ยินดีด้วย คุณชนะ!', 'Leader ของฝ่ายตรงข้าม HP เหลือ 0 สำเร็จ!', '#10b981', 1500);
    }
    setTimeout(() => showEndMatchModal('🏆 ยินดีด้วย คุณชนะ!', 'คุณโจมตี Leader ของฝ่ายตรงข้ามจน HP เหลือ 0 สำเร็จ!'), 400);
    return true;
  }
  return false;
}

function resetMatchLogs() {
  gameState.matchLogHistory = [];
  gameState.lastPlayedCardInfo = null;
  gameState._pendingBannerCard = null;
  updateLastPlayedCardWidget(null);

  const singleLog = document.getElementById('action-log');
  if (singleLog) singleLog.textContent = 'รอเริ่มการแข่งขัน...';

  const ticker = document.getElementById('live-battle-ticker');
  if (ticker) ticker.classList.remove('ticker-bump');

  const tickerCounter = document.getElementById('ticker-counter');
  if (tickerCounter) tickerCounter.textContent = '0';
  const combatCounter = document.getElementById('combat-log-counter');
  if (combatCounter) combatCounter.textContent = '0';

  const scrollbox = document.getElementById('action-log-scrollbox');
  if (scrollbox) scrollbox.innerHTML = '';

  const combatList = document.getElementById('combat-log-modal-list');
  if (combatList) combatList.innerHTML = '';
}

function showEndMatchModal(title, desc) {
  resetMatchLogs();
  // โหมดฝึก: ปุ่ม "เริ่มเล่นใหม่" ของหน้านี้จะเริ่มเกมจริงทับการซ้อม · แถบโค้ชมีปุ่มเริ่มใหม่/ออกให้แล้ว
  // วาดกระดานใหม่ด้วย: ชนะแบบ "ดินแดนปีศาจ" ไม่มีการวาดหลังจบ แถบโค้ชเลยไม่ขึ้นว่าสำเร็จ
  if (window.BOFTutorial && window.BOFTutorial.isTutorialActive()) { renderGame(); return; }
  showChoiceModal(title, desc, [
    {
      label: '🔄 เริ่มเล่นใหม่อีกครั้ง',
      color: '#16a34a',
      onSelect: () => initGame()
    },
    {
      label: '🏠 กลับสู่หน้าล็อบบี้หลัก',
      color: '#3b82f6',
      onSelect: () => returnToLobbyScreen()
    }
  ]);
}

function returnToLobbyScreen() {
  resetMatchLogs();
  if (window.BOFTutorial && typeof window.BOFTutorial.abortSession === 'function') {
    window.BOFTutorial.abortSession();
  }
  if (window.BOFComboReplay && typeof window.BOFComboReplay.stopAll === 'function') {
    window.BOFComboReplay.stopAll();
  }
  // ปิด isMultiplayer ก่อน destroy: ไม่งั้น conn.on('close') ฝั่งเราจะเด้ง "คุณชนะ" ให้คนที่กดออกเอง
  if (typeof pvpState !== 'undefined') pvpState.isMultiplayer = false;
  if (typeof pvpState !== 'undefined' && pvpState.peer) pvpState.peer.destroy();
  const gameBoard = document.querySelector('.game-container');
  const lobbyScreen = document.getElementById('lobby-screen');
  const mulliganModal = document.getElementById('mulligan-modal');
  if (mulliganModal) mulliganModal.style.display = 'none';
  if (gameBoard) gameBoard.style.display = 'none';
  if (lobbyScreen) lobbyScreen.style.display = ''; // ให้ css/lobby.css เลือก flex/grid ตามขนาดจอเอง
}

function disableControls() {
  const passBtn = document.getElementById('btn-pass-turn-inline');
  if (passBtn) passBtn.disabled = true;
}

window.toggleBattlefieldPeek = function(modal) {
  if (!modal) {
    modal = document.getElementById('custom-choice-modal') || document.getElementById('intercept-modal') || document.getElementById('bof-recycle-modal');
  }
  if (!modal) return;
  const isPeeking = modal.classList.toggle('is-peeking-field');
  let bar = document.getElementById('bof-peek-floating-bar');
  if (isPeeking) {
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'bof-peek-floating-bar';
      bar.className = 'bof-peek-bar';
      bar.innerHTML = `
        <span class="peek-status-text">👁️ กำลังดูสถานการณ์บนสนาม...</span>
        <button type="button" class="peek-return-btn" id="btn-peek-restore">🔙 กลับไปหน้าต่างตัวเลือก</button>
      `;
      document.body.appendChild(bar);
    }
    bar.style.display = 'flex';
    const restoreBtn = bar.querySelector('.peek-return-btn');
    if (restoreBtn) {
      restoreBtn.onclick = (e) => {
        e.stopPropagation();
        window.toggleBattlefieldPeek(modal);
      };
    }
  } else {
    if (bar) bar.style.display = 'none';
  }
};

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const activePeeks = document.querySelectorAll('.modal-overlay.is-peeking-field');
    if (activePeeks.length > 0) {
      activePeeks.forEach(m => m.classList.remove('is-peeking-field'));
      const bar = document.getElementById('bof-peek-floating-bar');
      if (bar) bar.style.display = 'none';
    }
  }
});

function showChoiceModal(title, description, options, extra = null) {
  let modal = document.getElementById('custom-choice-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'custom-choice-modal';
    modal.className = 'modal-overlay';
    modal.style.display = 'none';
    modal.style.zIndex = '250';
    modal.innerHTML = `
      <div class="modal-box" style="max-width: 620px; max-height: 85vh; overflow-y: auto; position: relative;">
        <button type="button" class="btn-peek-field" id="choice-btn-peek-field" title="ซ่อนหน้าต่างชั่วคราวเพื่อตรวจดูสถานการณ์บนสนาม">👁️ ดูสนาม</button>
        <h2 id="choice-modal-title" style="color: #38bdf8;">เลือกการทำงาน</h2>
        <p id="choice-modal-desc" style="color: #cbd5e1; margin: 10px 0 14px 0; white-space: pre-line;"></p>
        <div id="choice-modal-preview" style="display: none; flex-wrap: wrap; justify-content: center; gap: 10px; margin-bottom: 14px;"></div>
        <div id="choice-modal-buttons" style="display: flex; flex-direction: column; gap: 10px;"></div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  // Ensure peek button exists and is wired
  let peekBtn = modal.querySelector('#choice-btn-peek-field');
  if (!peekBtn) {
    peekBtn = document.createElement('button');
    peekBtn.type = 'button';
    peekBtn.className = 'btn-peek-field';
    peekBtn.id = 'choice-btn-peek-field';
    peekBtn.title = 'ซ่อนหน้าต่างชั่วคราวเพื่อตรวจดูสถานการณ์บนสนาม';
    peekBtn.textContent = '👁️ ดูสนาม';
    const box = modal.querySelector('.modal-box');
    if (box) box.prepend(peekBtn);
  }
  peekBtn.onclick = () => window.toggleBattlefieldPeek(modal);

  const isEndModal = /ชนะ|พ่ายแพ้|ยอมแพ้|VICTORY|DEFEAT/i.test(title);
  peekBtn.style.display = isEndModal ? 'none' : '';

  // Clear any existing peeking state
  modal.classList.remove('is-peeking-field');
  const existingBar = document.getElementById('bof-peek-floating-bar');
  if (existingBar) existingBar.style.display = 'none';

  document.getElementById('choice-modal-title').textContent = title;
  document.getElementById('choice-modal-desc').textContent = description;

  let previewEl = document.getElementById('choice-modal-preview');
  if (!previewEl) {
    previewEl = document.createElement('div');
    previewEl.id = 'choice-modal-preview';
    previewEl.style.cssText = 'display: none; flex-wrap: wrap; justify-content: center; gap: 10px; margin-bottom: 14px;';
    const descEl = document.getElementById('choice-modal-desc');
    if (descEl) descEl.insertAdjacentElement('afterend', previewEl);
  }
  previewEl.innerHTML = '';
  if (extra && Array.isArray(extra.previewCards) && extra.previewCards.length > 0) {
    previewEl.style.display = 'flex';
    extra.previewCards.forEach(card => {
      if (!card) return;
      const cardEl = createCardElement(card, gameState.player);
      previewEl.appendChild(cardEl);
    });
  } else {
    previewEl.style.display = 'none';
  }

  const btnContainer = document.getElementById('choice-modal-buttons');
  btnContainer.innerHTML = '';

  options.forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.style.background = opt.color || '#3b82f6';
    btn.style.padding = '10px 16px';
    btn.textContent = opt.label;
    btn.disabled = !!opt.disabled;
    if (opt.cardId) btn.dataset.cardId = opt.cardId;
    else if (opt.card && opt.card.id) btn.dataset.cardId = opt.card.id;
    if (opt.card) btn._card = opt.card;
    btn._opt = opt;
    btn.onclick = () => {
      modal.classList.remove('is-peeking-field');
      const b = document.getElementById('bof-peek-floating-bar');
      if (b) b.style.display = 'none';
      modal.style.display = 'none';
      if (typeof gameState !== 'undefined' && gameState) gameState.isWaitingForChoice = false;
      if (opt.onSelect) opt.onSelect();
    };
    btnContainer.appendChild(btn);
  });

  modal.style.display = 'flex';
  if (typeof gameState !== 'undefined' && gameState) gameState.isWaitingForChoice = true;
}

function askCardUseConfirmation(card, actionTitle, onConfirmCallback, skipSparkconCheck = false) {
  const powerInfo = card.type === 'Monster' ? ` (Power: ${card.power})` : '';
  const tribeInfo = card.tribe ? ` [เผ่า: ${card.tribe}]` : '';
  showChoiceModal(
    `❓ ยืนยันการใช้งานการ์ด: ${card.name}${powerInfo}${tribeInfo}`,
    `คุณต้องการ ${actionTitle} ใช่หรือไม่?\n\n📜 ความสามารถ:\n${getCardDescription(card)}`,
    [
      {
        label: (window.isMobileUI && window.isMobileUI()) ? '✅ ยืนยัน' : `✅ ยืนยัน (${actionTitle})`,
        color: '#16a34a',
        onSelect: () => {
          if (skipSparkconCheck) {
            if (onConfirmCallback) onConfirmCallback();
            return;
          }
          checkSparkconCancelBeforeAction(gameState.player, card, () => {
            if (onConfirmCallback) onConfirmCallback();
          }, null, { context: actionTitle || '', kwCls: /อัญเชิญ|ลงสนาม|คอล|วางทับ/.test(actionTitle || '') ? 'is-auto' : (/สกิล|สั่งใช้งาน|->|ลดพลัง|เพิ่มพลัง|นำ/.test(actionTitle || '') ? 'is-act' : '') });
        }
      },
      {
        label: '❌ ยกเลิก',
        color: '#475569',
        onSelect: () => renderGame()
      }
    ]
  );
}

function openCardDetailModal(card, ownerContestant = null) {
  if (!card) return;
  let detailModal = document.getElementById('card-detail-view-modal');
  if (!detailModal) {
    detailModal = document.createElement('div');
    detailModal.id = 'card-detail-view-modal';
    detailModal.className = 'modal-overlay';
    detailModal.style.display = 'none';
    detailModal.style.zIndex = '300';
    detailModal.innerHTML = `
      <div class="modal-box" style="max-width: 500px; text-align: left; display: flex; flex-direction: column; gap: 14px;">
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #334155; padding-bottom: 10px;">
          <h2 id="detail-card-name" style="color: #fbbf24; font-size: 20px;">ชื่อการ์ด</h2>
          <span id="detail-card-type" style="background: #1e293b; padding: 4px 10px; border-radius: 12px; font-size: 12px; color: #38bdf8; border: 1px solid #475569;">ประเภท</span>
        </div>
        <div style="display: flex; gap: 16px; align-items: flex-start; flex-wrap: wrap; justify-content: center;">
          <img id="detail-card-img" src="" alt="Card Image" style="width: 180px; height: 250px; object-fit: cover; border-radius: 10px; border: 2px solid #fbbf24; box-shadow: 0 8px 20px rgba(0,0,0,0.7);">
          <div style="flex: 1; min-width: 220px; display: flex; flex-direction: column; gap: 10px;">
            <div id="detail-card-stats" style="background: #141724; padding: 10px 12px; border-radius: 8px; border: 1px solid #2e344e; font-weight: bold; color: #4ade80; font-size: 14px;"></div>
            <div style="background: #141724; padding: 12px; border-radius: 8px; border: 1px solid #2e344e;">
              <div style="font-size: 12px; color: #94a3b8; margin-bottom: 6px; font-weight: bold;">📜 รายละเอียดความสามารถ:</div>
              <div id="detail-card-desc" style="font-size: 14px; color: #f8fafc; line-height: 1.6; white-space: pre-line;"></div>
            </div>
          </div>
        </div>
        <button class="btn" id="btn-close-card-detail" style="background: #3b82f6; width: 100%; padding: 10px;">ปิดหน้าต่างรายละเอียด</button>
      </div>
    `;
    document.body.appendChild(detailModal);
    document.getElementById('btn-close-card-detail').onclick = () => {
      detailModal.style.display = 'none';
    };
  }

  document.getElementById('detail-card-name').textContent = card.name;
  document.getElementById('detail-card-type').textContent = card.tribe ? `${card.type} • เผ่า${card.tribe}` : card.type;
  document.getElementById('detail-card-img').src = card.image;

  let statsText = '';
  if (card.type === 'Monster') {
    const effPwr = ownerContestant ? getEffectivePower(card, ownerContestant) : card.power;
    const maxCopy = getCardMaxCopies(card);
    const tribeLine = card.tribe ? `\n🧬 เผ่า: ${card.tribe}` : '';
    statsText = `⚔️ พลังโจมตี: ${effPwr} (พื้นฐาน: ${card.power})${tribeLine}\n🃏 ใส่ในเด็คได้สูงสุด: ${maxCopy} ใบ`;
  } else if (card.type === 'Leader') {
    statsText = `👑 พลังชีวิตสูงสุด (HP): ${card.maxHp}`;
  } else {
    const maxCopy = getCardMaxCopies(card);
    statsText = `✨ การ์ดเวทมนตร์ (${card.type})\n🃏 ใส่ในเด็คได้สูงสุด: ${maxCopy} ใบ`;
  }

  document.getElementById('detail-card-stats').style.whiteSpace = 'pre-line';
  document.getElementById('detail-card-stats').textContent = statsText;
  const detailDescEl = document.getElementById('detail-card-desc');
  const detailDescTxt = getCardDescription(card);
  if (window.BOFCardText) {
    detailDescEl.classList.add('um-ability-body');
    detailDescEl.innerHTML = window.BOFCardText.formatAbilityHTML(detailDescTxt);
  } else {
    detailDescEl.textContent = detailDescTxt;
  }
  detailModal.style.display = 'flex';
}

function ensureZoneUIAndViewers() {
  if (!document.getElementById('zone-viewer-modal')) {
    const viewerModal = document.createElement('div');
    viewerModal.id = 'zone-viewer-modal';
    viewerModal.className = 'modal-overlay um-v2-modal';
    viewerModal.style.display = 'none';
    viewerModal.style.zIndex = '200';
    viewerModal.innerHTML = `
      <div class="modal-box zv-box">
        <div class="zv-head">
          <div class="zv-head-left">
            <span class="um-card-kicker" id="zone-viewer-kicker">🪦 ดรอปโซน</span>
            <span class="um-card-sub" id="zone-viewer-count">0 ใบ</span>
          </div>
          <button type="button" class="zv-close" id="btn-close-zone-viewer" aria-label="ปิด">✕</button>
        </div>
        <h2 id="zone-viewer-title">รายการการ์ด</h2>
        <p class="zv-hint">💡 ชี้การ์ดเพื่อดูความสามารถ · คลิกขวาเพื่อเปิดดูใบใหญ่ (การ์ดที่มีแสงเรืองสามารถกดสั่งใช้งานได้)</p>
        <div id="zone-viewer-empty" class="zv-empty" style="display: none;"><span>🎴</span><p>ยังไม่มีการ์ดในโซนนี้</p></div>
        <div id="zone-viewer-list" class="zv-grid"></div>
      </div>
    `;
    document.body.appendChild(viewerModal);
    document.getElementById('btn-close-zone-viewer').onclick = () => {
      viewerModal.style.display = 'none';
    };
    viewerModal.addEventListener('click', (e) => {
      if (e.target === viewerModal) viewerModal.style.display = 'none';
    });
  }

  const logToggle = document.getElementById('action-log-toggle');
  const logContainer = document.getElementById('action-log-container');
  const logIndicator = document.getElementById('log-expand-indicator');
  if (logToggle && logContainer && !logToggle.dataset.bound) {
    logToggle.dataset.bound = 'true';
    logToggle.onclick = (e) => {
      e.stopPropagation();
      const isExpanded = logContainer.classList.toggle('expanded');
      if (logIndicator) {
        logIndicator.textContent = isExpanded ? '▼ ปิด' : '▲ ประวัติ';
      }
    };
    document.addEventListener('click', (e) => {
      if (logContainer.classList.contains('expanded') && !logContainer.contains(e.target)) {
        logContainer.classList.remove('expanded');
        if (logIndicator) logIndicator.textContent = '▲ ประวัติ';
      }
    });
  }

  const aiGraveBox = document.getElementById('ai-grave-box');
  if (aiGraveBox) {
    aiGraveBox.style.cursor = 'pointer';
    aiGraveBox.title = 'คลิกดูการ์ดในดรอปโซนของคู่แข่ง';
    aiGraveBox.onclick = () => openZoneViewerModal('🪦 ดรอปโซนของคู่แข่ง (Graveyard)', gameState.ai.graveyard, gameState.ai);
  }

  const aiDarkBox = document.getElementById('ai-dark-box');
  if (aiDarkBox) {
    aiDarkBox.style.cursor = 'pointer';
    aiDarkBox.title = 'คลิกดูการ์ดในมิติมืดของคู่แข่ง';
    aiDarkBox.onclick = () => openZoneViewerModal('🌌 มิติมืดของคู่แข่ง (Dark Dimension)', gameState.ai.darkDimension, gameState.ai);
  }

  const aiDeckBox = document.getElementById('ai-deck-box');
  if (aiDeckBox) {
    aiDeckBox.onclick = null;
    aiDeckBox.style.cursor = 'default';
  }

  const playerGraveBox = document.getElementById('player-grave-box');
  if (playerGraveBox) {
    playerGraveBox.style.cursor = 'pointer';
    playerGraveBox.title = 'คลิกดูการ์ดในดรอปโซนของคุณ';
    playerGraveBox.onclick = () => openZoneViewerModal('🪦 ดรอปโซนของคุณ (Graveyard)', gameState.player.graveyard, gameState.player);
  }

  const playerDarkBox = document.getElementById('player-dark-box');
  if (playerDarkBox) {
    playerDarkBox.style.cursor = 'pointer';
    playerDarkBox.title = 'คลิกดูการ์ดในมิติมืดของคุณ';
    playerDarkBox.onclick = () => openZoneViewerModal('🌌 มิติมืดของคุณ (Dark Dimension)', gameState.player.darkDimension, gameState.player);
  }

  const playerDeckBox = document.getElementById('player-deck-box');
  if (playerDeckBox) {
    playerDeckBox.onclick = null;
    playerDeckBox.style.cursor = 'default';
  }
}



/**
 * ระบบสับกองการ์ดพร้อมแอนิเมชันแบบ Cardfight Vanguard / BOF
 * @param {Function} [onDone] - Callback เมื่อสับเสร็จ
 * @param {string} [targetZone] - 'all' | 'player' | 'ai'
 */
function playDeckShuffleAnimation(onDone, targetZone = 'all') {
  if (window.BOF_AUDIO && typeof window.BOF_AUDIO.playDeckShuffle === 'function') {
    window.BOF_AUDIO.playDeckShuffle();
  }

  const targets = [];
  if (targetZone === 'all' || targetZone === 'player') {
    const pDeck = document.getElementById('player-deck-box');
    if (pDeck) targets.push(pDeck);
  }
  if (targetZone === 'all' || targetZone === 'ai') {
    const aiDeck = document.getElementById('ai-deck-box');
    if (aiDeck) targets.push(aiDeck);
  }

  targets.forEach(deckEl => {
    const oldAnim = deckEl.querySelector('.deck-shuffle-anim');
    if (oldAnim) oldAnim.remove();

    const animEl = document.createElement('div');
    animEl.className = 'deck-shuffle-anim';
    animEl.innerHTML = `
      <div class="deck-packet packet-left"></div>
      <div class="deck-packet packet-right"></div>
    `;
    deckEl.appendChild(animEl);

    setTimeout(() => {
      animEl.remove();
    }, 1250);
  });

  setTimeout(() => {
    if (typeof onDone === 'function') onDone();
  }, 1300);
}

/**
 * ระบบทอยเหรียญตัดสินใครเริ่มก่อน (Coin Toss System) ตามตัวอย่างวิดีโอ
 * @param {Object} options
 * @param {Function} options.onComplete - callback(isPlayerFirst)
 * @param {boolean} [options.forcedResult] - บังคับผล (ใช้สำหรับ PvP ซิงค์ผล)
 */
function startCoinToss(options = {}) {
  const modal = document.getElementById('coin-toss-modal');
  const coinEl = document.getElementById('bof-coin-element');
  const resultBanner = document.getElementById('coin-result-banner');
  const winnerTitle = document.getElementById('coin-winner-title');
  const detailText = document.getElementById('coin-detail-text');
  const instructionText = document.getElementById('coin-instruction-text');
  const proceedBtn = document.getElementById('btn-coin-proceed');

  const isPlayerFirst = options.forcedResult !== undefined ? options.forcedResult : (Math.random() < 0.5);

  if (!modal || !coinEl) {
    if (typeof options.onComplete === 'function') options.onComplete(isPlayerFirst);
    return;
  }

  modal.style.display = 'flex';
  resultBanner.style.display = 'none';
  proceedBtn.style.display = 'none';
  instructionText.style.display = 'block';
  instructionText.textContent = 'กำลังทอยเหรียญ...';
  coinEl.className = 'bof-coin';

  if (window.BOF_AUDIO && typeof window.BOF_AUDIO.playCoinFlip === 'function') {
    window.BOF_AUDIO.playCoinFlip();
  }

  setTimeout(() => {
    coinEl.classList.add(isPlayerFirst ? 'flipping-heads' : 'flipping-tails');
  }, 50);

  setTimeout(() => {
    if (window.BOF_AUDIO && typeof window.BOF_AUDIO.playCoinLand === 'function') {
      window.BOF_AUDIO.playCoinLand();
    }

    resultBanner.style.display = 'block';
    if (isPlayerFirst) {
      winnerTitle.textContent = '🎉 คุณได้เริ่มก่อน (PLAYER FIRST)';
      winnerTitle.style.color = '#4ade80';
      detailText.textContent = '🪙 เหรียญออก: หัว (Heads)';
    } else {
      winnerTitle.textContent = '🤖 AI เริ่มก่อน (AI FIRST)';
      winnerTitle.style.color = '#f472b6';
      detailText.textContent = '🪙 เหรียญออก: ก้อย (Tails)';
    }

    instructionText.textContent = 'สับและหยิบมือเริ่มต้น 5 ใบ';
    proceedBtn.style.display = 'inline-block';
    proceedBtn.disabled = false;

    let handled = false;
    const handleProceed = () => {
      if (handled) return;
      handled = true;
      modal.style.display = 'none';
      if (typeof options.onComplete === 'function') {
        options.onComplete(isPlayerFirst);
      }
    };

    proceedBtn.onclick = handleProceed;
    setTimeout(() => {
      if (modal.style.display !== 'none' && !handled) {
        handleProceed();
      }
    }, 4500);
  }, 1400);
}

function openZoneViewerModal(titleText, cardArray, ownerContestant) {
  ensureZoneUIAndViewers();
  const modal = document.getElementById('zone-viewer-modal');
  const titleEl = document.getElementById('zone-viewer-title');
  const kickerEl = document.getElementById('zone-viewer-kicker');
  const countEl = document.getElementById('zone-viewer-count');
  const emptyEl = document.getElementById('zone-viewer-empty');
  const listEl = document.getElementById('zone-viewer-list');

  const isDark = /มิติมืด|Dark/i.test(titleText);
  const isOpponent = /คู่แข่ง|AI/i.test(titleText);
  modal.dataset.zone = isDark ? 'dark' : 'grave';
  if (kickerEl) {
    kickerEl.className = 'um-card-kicker ' + (isDark ? 'is-spell' : (isOpponent ? 'is-cont' : ''));
    kickerEl.textContent = isDark ? '🌌 มิติมืด' : '🪦 ดรอปโซน';
  }
  if (countEl) countEl.textContent = `${cardArray.length} ใบ`;
  titleEl.textContent = String(titleText || '').replace(/^\s*(?:\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*\s*)+/u, '').replace(/\s*\([^)]*\)\s*$/, '');
  listEl.innerHTML = '';

  if (!cardArray || cardArray.length === 0) {
    emptyEl.style.display = 'flex';
    listEl.style.display = 'none';
  } else {
    emptyEl.style.display = 'none';
    listEl.style.display = 'flex';
    cardArray.forEach(card => {
      const cardEl = createCardElement(card, ownerContestant);
      cardEl.title = 'คลิกขวาเพื่อดูรายละเอียดของการ์ดใบนี้';
      if (card.id === 'MD09' && ownerContestant === gameState.player && canActivateUltimateMadoka(ownerContestant) && gameState.phase === 'Main Phase' && gameState.activeTurn === 'player') {
        cardEl.style.cursor = 'pointer';
        cardEl.style.boxShadow = '0 0 16px #ec4899';
        cardEl.title = '✨ คลิกเพื่ออัญเชิญ Ultimate Madoka ลงสนาม!';
        cardEl.onclick = (e) => {
          e.stopPropagation();
          modal.style.display = 'none';
          askCardUseConfirmation(card, 'อัญเชิญ Ultimate Madoka จากมิติมืดลงสนาม', () => {
            executeSummonUltimateMadoka(ownerContestant);
          });
        };
      }
      if (card.id === 'BT01_01' && ownerContestant === gameState.player && gameState.phase === 'Main Phase' && gameState.activeTurn === 'player' && !ownerContestant.momoGraveUsedThisTurn && ownerContestant.hand.length >= 1) {
        cardEl.style.cursor = 'pointer';
        cardEl.style.boxShadow = '0 0 16px #3ee08f';
        cardEl.title = '⚡ คลิกเพื่อสั่งใช้งานจากนรก: ทิ้งการ์ด 1 ใบ คอลลงสนาม!';
        cardEl.onclick = (e) => {
          e.stopPropagation();
          modal.style.display = 'none';
          executeMomoCallFromGrave(ownerContestant, card);
        };
      }
      if (card.id === 'BT03_13' && ownerContestant === gameState.player && gameState.phase === 'Main Phase' && gameState.activeTurn === 'player' && ownerContestant.hand.length >= 1) {
        cardEl.style.cursor = 'pointer';
        cardEl.style.boxShadow = '0 0 16px #0ea5e9';
        cardEl.title = '🌊 คลิกเพื่อสั่งใช้งานจากนรก: ทิ้งการ์ด 1 ใบ อัญเชิญการ์ดใบนี้ลงสนาม!';
        cardEl.onclick = (e) => {
          e.stopPropagation();
          modal.style.display = 'none';
          executeMosasaurusCallFromGrave(ownerContestant, card);
        };
      }
      if (card.id === 'BT02_06' && ownerContestant === gameState.player && gameState.phase === 'Main Phase' && gameState.activeTurn === 'player' && !ownerContestant.chaosDuoGraveUsedThisTurn && ownerContestant.board.some(m => m === null)) {
        cardEl.style.cursor = 'pointer';
        cardEl.style.boxShadow = '0 0 16px #a855f7';
        cardEl.title = '✨ คลิกเพื่อสั่งใช้งานจากนรก: นำการ์ดนี้ออกจากเกม เรียกยูนิท ฮานาบิ หรือ ฮิบานะ 1 ใบจากนรกลงสนาม!';
        cardEl.onclick = (e) => {
          e.stopPropagation();
          modal.style.display = 'none';
          executeChaosDuoGraveSkill(ownerContestant, card);
        };
      }
      if (card.id === 'BT02_07' && ownerContestant === gameState.player && gameState.phase === 'Main Phase' && gameState.activeTurn === 'player' && !ownerContestant.harmonyGraveUsedThisTurn && ownerContestant.board.some(m => m && isHanabiOrHibanaCard(m))) {
        cardEl.style.cursor = 'pointer';
        cardEl.style.boxShadow = '0 0 16px #a855f7';
        cardEl.title = '✨ คลิกเพื่อสั่งใช้งานจากนรก: นำ ฮานาบิ หรือ ฮิบานะ บนสนามกลับขึ้นมือ นำการ์ดนี้กลับเข้ากองและสับ!';
        cardEl.onclick = (e) => {
          e.stopPropagation();
          modal.style.display = 'none';
          executeHarmonyGraveSkill(ownerContestant, card);
        };
      }
      if (card.id === 'RP10' && ownerContestant === gameState.player && gameState.phase === 'Main Phase' && gameState.activeTurn === 'player' && !ownerContestant.eponaUsedThisGame && ownerContestant.leader.hp <= 3) {
        cardEl.style.cursor = 'pointer';
        cardEl.style.boxShadow = '0 0 16px #2563eb';
        cardEl.title = '🍀 คลิกเพื่อสั่งใช้งานจากนรก: ส่งไปมิติมืด เพื่อจั่วการ์ด 2 ใบ (1 ครั้ง/เกม, เลือด <= 3)!';
        cardEl.onclick = (e) => {
          e.stopPropagation();
          modal.style.display = 'none';
          askCardUseConfirmation(card, 'สั่งใช้งาน เอโพน่า จากนรก เพื่อส่งไปมิติมืดและจั่ว 2 ใบ', () => {
            executeEponaGraveSkill(ownerContestant, card);
          });
        };
      }
      if (card.id === 'BT03_11' && ownerContestant === gameState.player && gameState.phase === 'Main Phase' && gameState.activeTurn === 'player' && !ownerContestant.bt03_11GraveUsedThisTurn && ownerContestant.graveyard.some(c => c && c !== card && (!card.uid || c.uid !== card.uid))) {
        cardEl.style.cursor = 'pointer';
        cardEl.style.boxShadow = '0 0 16px #8b5cf6';
        cardEl.title = '⛓️ คลิกเพื่อสั่งใช้งานจากนรก: เลือกการ์ดในนรก 1 ใบเข้ามิติมืด จากนั้นอีกฝ่ายจั่ว 1 ใบ!';
        cardEl.onclick = (e) => {
          e.stopPropagation();
          modal.style.display = 'none';
          executeBt03_11GraveSkill(ownerContestant, card);
        };
      }
      listEl.appendChild(cardEl);
    });
  }

  modal.style.display = 'flex';
}

// ✨ ตรวจสอบและอัญเชิญ Ultimate Madoka จากมิติมืด (เมื่อมีสาวน้อยเวทมนตร์ชื่อต่างกัน 6 ใบในนรก)
function canActivateUltimateMadoka(contestant) {
  if (!contestant || !Array.isArray(contestant.darkDimension)) return false;
  if (!contestant.darkDimension.some(c => c && c.id === 'MD09')) return false;
  const uniqueMG = new Set();
  (contestant.graveyard || []).forEach(c => {
    if (c && hasCardTribe(c, 'สาวน้อยเวทมนตร์')) {
      uniqueMG.add(c.id || c.name);
    }
  });
  return uniqueMG.size >= 6;
}

function executeSummonUltimateMadoka(contestant) {
  const darkIdx = contestant.darkDimension.findIndex(c => c && c.id === 'MD09');
  if (darkIdx === -1) return;
  const madokaCard = contestant.darkDimension.splice(darkIdx, 1)[0];

  let returnedCount = 0;
  [gameState.player, gameState.ai].forEach(side => {
    side.board.forEach((m, idx) => {
      if (m) {
        returnedCount++;
        const targetOwner = getCardOriginalOwner(m, side);
        side.board[idx] = null;
        resetCardStateForZoneChange(m);
        targetOwner.hand.push(m);
      }
    });
  });

  resetCardStateForZoneChange(madokaCard);
  madokaCard.state = 'Stand';
  madokaCard.permPowerMod = returnedCount;
  madokaCard.isUltimateMadoka = true;
  contestant.board[0] = madokaCard;

  setLog(`✨🌸 [Ultimate Madoka] อัญเชิญลงสนามสำเร็จ! นำการ์ดบนสนามทั้งหมด ${returnedCount} ใบกลับขึ้นมือ และ Ultimate Madoka ได้รับพลังโจมตี ${returnedCount} หน่วย!`);
  showCardShowcaseBanner(madokaCard, '✨ ULTIMATE MADOKA ✨', `อัญเชิญจากมิติมืด! ได้รับพลังโจมตี +${returnedCount}`, '#ec4899', 1500);
  renderGame();
}

function handleUltimateMadokaBattleEnd(contestant, onComplete = null) {
  if (contestant.graveyard && contestant.graveyard.length > 0) {
    contestant.deck.push(...contestant.graveyard);
    contestant.graveyard = [];
    contestant.deck = shuffleDeck(contestant.deck);
  }

  const mIdx = contestant.board.findIndex(m => m && (m.isUltimateMadoka || m.id === 'MD09'));
  if (mIdx !== -1) {
    const card = contestant.board[mIdx];
    contestant.board[mIdx] = null;
    resetCardStateForZoneChange(card);
    contestant.darkDimension.push(card);
  }

  if (gameState.gameOver) {
    setLog(`🌸 [Ultimate Madoka] จบการต่อสู้ นำการ์ดในนรกกลับเข้ากองทั้งหมด และ Ultimate Madoka กลับสู่มิติมืด!`);
    renderGame();
    if (typeof onComplete === 'function') onComplete();
    return;
  }

    // AI ฝั่งคอม: เลือกยูนิทบนมือที่มีพลังโจมตีสูงสุดไม่เกิน 2 ใบ
  if (contestant !== gameState.player) {
    let placed = 0;
    while (placed < 2) {
      const emptySlot = contestant.board.findIndex(m => m === null);
      if (emptySlot === -1) break;
      let unitIndex = -1;
      if (typeof isHardAI === 'function' && isHardAI()) {
        let bestP = -999;
        contestant.hand.forEach((c, idx) => {
          if (c && c.type === 'Monster' && !c.cannotNormalSummon && !c.isSpy) {
            const p = getAIMonsterSummonPriority(contestant, gameState.player, c);
            if (p > bestP) { bestP = p; unitIndex = idx; }
          }
        });
      }
      if (unitIndex === -1) {
        unitIndex = contestant.hand.findIndex(c => c && c.type === 'Monster' && !c.cannotNormalSummon);
      }
      if (unitIndex === -1) break;
      const card = contestant.hand.splice(unitIndex, 1)[0];
      resetCardStateForZoneChange(card);
      card.state = 'Stand';
      contestant.board[emptySlot] = card;
      EffectEngine.triggerCardEffects(card, 'ON_SUMMON', {
        caster: contestant,
        opponent: gameState.player,
        sourceCard: card,
        sourceSlot: emptySlot,
        isAI: true,
        isEffectSummon: true
      });
      placed++;
    }
    setLog(`🌸 [Ultimate Madoka] จบการต่อสู้ นำการ์ดในนรกกลับเข้ากองทั้งหมด AI คอลยูนิทบนมือ ${placed} ใบลงสนามในสภาพ Stand และ Ultimate Madoka กลับสู่มิติมืด!`);
    renderGame();
    if (typeof onComplete === 'function') onComplete();
    return;
  }

  // ฝั่งผู้เล่น: ให้เลือกยูนิทบนมือไม่เกิน 2 ใบคอลลงสนาม
  const placedUnits = [];

  const finish = () => {
    if (placedUnits.length > 0) {
      const names = placedUnits.map(u => `"${u.name}"`).join(', ');
      setLog(`🌸 [Ultimate Madoka] จบการต่อสู้ นำการ์ดในนรกกลับเข้ากองทั้งหมด คอลยูนิท ${names} (${placedUnits.length} ใบ) ลงสนามในสภาพ Stand และ Ultimate Madoka กลับสู่มิติมืด!`);
    } else {
      setLog(`🌸 [Ultimate Madoka] จบการต่อสู้ นำการ์ดในนรกกลับเข้ากองทั้งหมด และ Ultimate Madoka กลับสู่มิติมืด!`);
    }
    renderGame();
    if (typeof onComplete === 'function') onComplete();
  };

  const promptChooseUnit = (step) => {
    const emptySlot = contestant.board.findIndex(m => m === null);
    const unitChoices = contestant.hand.filter(c => c && c.type === 'Monster');

    if (emptySlot === -1 || unitChoices.length === 0 || step > 2) {
      finish();
      return;
    }

    const options = unitChoices.map(c => ({
      label: `⚔️ คอล "${c.name}" (Power ${c.power}${c.tribe ? ' · ' + c.tribe : ''})`,
      color: '#ec4899',
      onSelect: () => {
        const targetSlot = contestant.board.findIndex(m => m === null);
        const idx = contestant.hand.indexOf(c);
        if (targetSlot === -1 || idx === -1) {
          finish();
          return;
        }
        const [card] = contestant.hand.splice(idx, 1);
        resetCardStateForZoneChange(card);
        card.state = 'Stand';
        contestant.board[targetSlot] = card;
        placedUnits.push(card);
        setLog(`🌸 [Ultimate Madoka] คอล "${card.name}" ลงช่องที่ ${targetSlot + 1} ในสภาพ Stand!`);
        EffectEngine.triggerCardEffects(card, 'ON_SUMMON', {
          caster: contestant,
          opponent: gameState.ai,
          sourceCard: card,
          sourceSlot: targetSlot,
          isAI: false,
          isEffectSummon: true
        }, () => {
          renderGame();
          if (step === 1 && contestant.board.some(m => m === null) && contestant.hand.some(u => u && u.type === 'Monster')) {
            promptChooseUnit(2);
          } else {
            finish();
          }
        });
      }
    }));

    options.push({
      label: step === 1 ? '⏭️ ไม่คอลยูนิท (ข้าม)' : '✅ สิ้นสุดการเลือก (คอลเพียง 1 ใบ)',
      color: '#475569',
      onSelect: () => finish()
    });

    showChoiceModal(
      `🌸 Ultimate Madoka: เลือกยูนิทคอลลงสนาม (${step}/2)`,
      `หลังจบการต่อสู้ เลือกยูนิทจากบนมือไม่เกิน 2 ใบคอลลงสนามในสภาพ Stand:\n(เลือกใบที่ ${step} จากสูงสุด 2 ใบ)`,
      options,
      { previewCards: unitChoices }
    );
  };

  const initialEmpty = contestant.board.some(m => m === null);
  const initialMonsters = contestant.hand.some(c => c && c.type === 'Monster');
  if (!initialEmpty || !initialMonsters) {
    if (!initialMonsters) {
      setLog(`🌸 [Ultimate Madoka] จบการต่อสู้ นำการ์ดในนรกกลับเข้ากองทั้งหมด และ Ultimate Madoka กลับสู่มิติมืด (ไม่มีการ์ดยูนิทบนมือที่จะคอลลงสนาม)`);
    } else {
      setLog(`🌸 [Ultimate Madoka] จบการต่อสู้ นำการ์ดในนรกกลับเข้ากองทั้งหมด และ Ultimate Madoka กลับสู่มิติมืด (สนามเต็ม ไม่มีช่องว่างที่จะคอลลงสนาม)`);
    }
    renderGame();
    if (typeof onComplete === 'function') onComplete();
    return;
  }

  renderGame();
  promptChooseUnit(1);
}

// ==================== สกิลการ์ดชุดบูสเตอร์ 01 (BT01) ====================

// ⚡ โมโมจิต (BT01_01): สั่งใช้งานจากนรก: ทิ้งมือ 1 ใบ คอลลงสนาม (1 ครั้งต่อเทิร์นต่อการ์ดชื่อเดียวกัน)
function executeMomoCallFromGrave(contestant, momoCard) {
  if (!contestant || contestant.momoGraveUsedThisTurn || !Array.isArray(contestant.hand) || contestant.hand.length === 0) return;
  const isPlayer = (contestant === gameState.player);

  const doCall = (handIdx) => {
    if (handIdx < 0 || handIdx >= contestant.hand.length) return;
    const discarded = contestant.hand.splice(handIdx, 1)[0];
    resetCardStateForZoneChange(discarded);
    contestant.graveyard.push(discarded);
    if (typeof checkDiscardTriggers === 'function') {
      checkDiscardTriggers(contestant, discarded);
    }

    const mIdx = contestant.graveyard.findIndex(c => c && (c.uid === momoCard.uid || c.id === 'BT01_01'));
    if (mIdx === -1) return;
    const momo = contestant.graveyard.splice(mIdx, 1)[0];
    resetCardStateForZoneChange(momo);
    momo.state = 'Stand';
    contestant.momoGraveUsedThisTurn = true;

    const placeMomo = (slotIdx) => {
      if (contestant.board[slotIdx]) {
        sendOverwrittenMonsterToGrave(contestant, slotIdx);
      }
      contestant.board[slotIdx] = momo;
      setLog(`⚡ [สั่งใช้งานจากนรก - โมโมจิต] ทิ้ง "${discarded.name}" คอล "${momo.name}" ลงสนามช่องที่ ${slotIdx + 1}!`);
      if (typeof showCardShowcaseBanner === 'function') {
        showCardShowcaseBanner(momo, 'สกิลในนรกทำงาน!', `⚡ ทิ้ง "${discarded.name}" คอล "${momo.name}" ลงสนาม!`, '#3ee08f', 1300);
      }
      if (typeof notifyUnitCalledFromGrave === 'function') {
        notifyUnitCalledFromGrave(momo, contestant);
      }
      if (typeof EffectEngine !== 'undefined') {
        EffectEngine.triggerCardEffects(momo, 'ON_SUMMON', {
          caster: contestant,
          opponent: (contestant === gameState.player ? gameState.ai : gameState.player),
          sourceCard: momo,
          sourceSlot: slotIdx,
          isAI: !isPlayer
        }, () => renderGame());
      }
      renderGame();
    };

    const emptySlot = contestant.board.findIndex(m => m === null);
    if (emptySlot !== -1) {
      placeMomo(emptySlot);
    } else {
      if (isPlayer) {
        const replaceChoices = contestant.board.map((m, sIdx) => ({
          label: `💀 วางทับ "${m ? m.name : 'ช่องที่ ' + (sIdx + 1)}" (ช่อง ${sIdx + 1})`,
          color: '#3ee08f',
          onSelect: () => placeMomo(sIdx)
        }));
        showChoiceModal(
          '⚡ สนามเต็ม 3 ช่อง: เลือกช่องวาง "โมโมจิต" ทับ',
          'เลือกยูนิทบนสนาม 1 ใบเพื่อส่งลงนรก แล้วคอล "โมโมจิต" ลงแทนที่:',
          replaceChoices
        );
      } else {
        placeMomo(typeof pickBestAIOverwriteSlot === 'function' ? pickBestAIOverwriteSlot(contestant) : 0);
      }
    }
  };

  if (isPlayer) {
    const handOpts = contestant.hand.map((c, idx) => ({
      label: `🗑️ ทิ้ง "${c.name}"`,
      color: '#3ee08f',
      onSelect: () => doCall(idx)
    }));
    showChoiceModal(
      '⚡ สั่งใช้งานจากนรก: โมโมจิต',
      'เลือกการ์ดบนมือของคุณ 1 ใบเพื่อทิ้งลงนรก แล้วคอล "โมโมจิต" ลงสนาม:',
      handOpts
    );
  } else {
    const bestDiscardIdx = (typeof isHardAI === 'function' && isHardAI()) ? pickBestAIDiscardIndex(contestant) : 0;
    doCall(bestDiscardIdx !== -1 ? bestDiscardIdx : 0);
  }
}

// 🌊 โมซาซอรัส — อสูรแห่งห้วงลึก (BT03_13): สั่งใช้งานจากนรก: ทิ้งการ์ดบนมือ 1 ใบ อัญเชิญการ์ดใบนี้ลงสนาม
function executeMosasaurusCallFromGrave(contestant, mosaCard) {
  if (!contestant || !Array.isArray(contestant.hand) || contestant.hand.length === 0) return;
  const isPlayer = (contestant === gameState.player);

  const doCall = (handIdx) => {
    if (handIdx < 0 || handIdx >= contestant.hand.length) return;
    const discarded = contestant.hand.splice(handIdx, 1)[0];
    resetCardStateForZoneChange(discarded);
    contestant.graveyard.push(discarded);
    if (typeof checkDiscardTriggers === 'function') {
      checkDiscardTriggers(contestant, discarded);
    }

    const mIdx = contestant.graveyard.findIndex(c => c && (c.uid === mosaCard.uid || c.id === 'BT03_13'));
    if (mIdx === -1) return;
    const mosa = contestant.graveyard.splice(mIdx, 1)[0];
    resetCardStateForZoneChange(mosa);
    mosa.state = 'Stand';

    const placeMosa = (slotIdx) => {
      if (contestant.board[slotIdx]) {
        sendOverwrittenMonsterToGrave(contestant, slotIdx);
      }
      contestant.board[slotIdx] = mosa;
      setLog(`🌊 [สั่งใช้งานจากนรก - ${mosa.name}] ทิ้ง "${discarded.name}" อัญเชิญ "${mosa.name}" ลงสนามช่องที่ ${slotIdx + 1}!`);
      if (typeof showCardShowcaseBanner === 'function') {
        showCardShowcaseBanner(mosa, 'สกิลในนรกทำงาน!', `🌊 ทิ้ง "${discarded.name}" อัญเชิญ "${mosa.name}" ลงสนาม!`, '#0ea5e9', 1300);
      }
      if (typeof notifyUnitCalledFromGrave === 'function') {
        notifyUnitCalledFromGrave(mosa, contestant);
      }
      if (typeof EffectEngine !== 'undefined') {
        EffectEngine.triggerCardEffects(mosa, 'ON_SUMMON', {
          caster: contestant,
          opponent: (contestant === gameState.player ? gameState.ai : gameState.player),
          sourceCard: mosa,
          sourceSlot: slotIdx,
          isAI: !isPlayer
        }, () => renderGame());
      }
      renderGame();
    };

    const emptySlot = contestant.board.findIndex(m => m === null);
    if (emptySlot !== -1) {
      placeMosa(emptySlot);
    } else if (isPlayer) {
      const replaceChoices = contestant.board.map((m, sIdx) => ({
        label: `💀 วางทับ "${m ? m.name : 'ช่องที่ ' + (sIdx + 1)}" (ช่อง ${sIdx + 1})`,
        color: '#0ea5e9',
        onSelect: () => placeMosa(sIdx)
      }));
      showChoiceModal(
        '🌊 สนามเต็ม 3 ช่อง: เลือกช่องวาง "โมซาซอรัส" ทับ',
        'เลือกยูนิทบนสนาม 1 ใบเพื่อส่งลงนรก แล้วอัญเชิญ "โมซาซอรัส" ลงแทนที่:',
        replaceChoices
      );
    } else {
      placeMosa(typeof pickBestAIOverwriteSlot === 'function' ? pickBestAIOverwriteSlot(contestant) : 0);
    }
  };

  if (isPlayer) {
    const handOpts = contestant.hand.map((c, idx) => ({
      label: `🗑️ ทิ้ง "${c.name}"`,
      color: '#0ea5e9',
      onSelect: () => doCall(idx)
    }));
    showChoiceModal(
      '🌊 สั่งใช้งานจากนรก: โมซาซอรัส — อสูรแห่งห้วงลึก',
      'เลือกการ์ดบนมือของคุณ 1 ใบเพื่อทิ้งลงนรก แล้วอัญเชิญ "โมซาซอรัส" ลงสนาม:',
      handOpts
    );
  } else {
    const bestDiscardIdx = (typeof isHardAI === 'function' && isHardAI()) ? pickBestAIDiscardIndex(contestant) : 0;
    doCall(bestDiscardIdx !== -1 ? bestDiscardIdx : 0);
  }
}

// ⚡ โทโคยาจิต (BT01_02): ตรวจสอบเมื่อถูกเลส / สแตร์นด้วยความสามารถการ์ด
function checkTokoyaRestByEffect(unit, owner) {
  if (unit && unit.id === 'BT01_02' && !unit.tokoyaRestUsedThisTurn) {
    unit.tokoyaRestUsedThisTurn = true;
    unit.state = 'Stand';
    setLog(`⚡ [ออโต้/1 เทิร์น - โทโคยาจิต] ถูกเลสโดยความสามารถการ์ด -> สแตร์นยูนิทนี้!`);
    checkTokoyaStandByEffect(unit, owner);
  }
}

function checkTokoyaStandByEffect(unit, owner) {
  if (unit && unit.id === 'BT01_02' && !unit.tokoyaStandUsedThisTurn) {
    unit.tokoyaStandUsedThisTurn = true;
    unit.tempPowerMod = (unit.tempPowerMod || 0) + 2;
    setLog(`⚡ [ออโต้/1 เทิร์น - โทโคยาจิต] สแตร์นด้วยความสามารถการ์ด -> พลังโจมตีเพิ่ม +2 หน่วย จนจบเทิร์น! (พลังรวม ${getEffectivePower(unit, owner)})`);
  }
}

// เคลียร์การ์ดใน castingZone ลงนรก (ใช้เมื่อสกิลเสร็จสิ้น, ถูกยกเลิก, ถูกเคาน์เตอร์ หรือเกิดข้อผิดพลาด)
function flushCastingZone(contestant) {
  if (!contestant || !Array.isArray(contestant.castingZone) || contestant.castingZone.length === 0) return;
  while (contestant.castingZone.length > 0) {
    const spell = contestant.castingZone.shift();
    if (spell) {
      resetCardStateForZoneChange(spell);
      contestant.graveyard.push(spell);
    }
  }
}

function flushAllCastingZones() {
  if (typeof gameState !== 'undefined') {
    if (gameState.player) flushCastingZone(gameState.player);
    if (gameState.ai) flushCastingZone(gameState.ai);
  }
}

// 🔮 จิตไนท์อาย รู้อนาคต (BT01_03) & 🌿 มิโกะต้นไม้แห่งชีวิต เอเลน (RP11): นำการ์ดจากนรกกลับเข้ากอง
function showGraveRecycleModal(contestant, minGrave, onConfirm, excludeUid = null, excludeCard = null, options = {}) {
  if (!contestant.castingZone) contestant.castingZone = [];
  const castingUids = new Set(
    contestant.castingZone.map(c => c && c.uid).filter(Boolean)
  );
  const allGrave = Array.isArray(contestant.graveyard) ? contestant.graveyard : [];
  allGrave.forEach((c, idx) => {
    if (c && !c.uid) c.uid = `grave_${idx}_${Date.now()}`;
  });

  const grave = allGrave.filter(c => {
    if (!c) return false;
    if (excludeUid && String(c.uid) === String(excludeUid)) return false;
    if (excludeCard && c === excludeCard) return false;
    if (c.uid && castingUids.has(c.uid)) return false;
    if (contestant.castingZone.includes(c)) return false;
    return true;
  });
  if (grave.length < minGrave) return;

  const modalTitle = options.title || '🔮 จิตไนท์อาย รู้อนาคต';
  const isExact = typeof options.exactCount === 'number';
  const targetCount = isExact ? options.exactCount : minGrave;
  const titleColor = options.titleColor || '#38bdf8';

  let modal = document.getElementById('bof-recycle-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'bof-recycle-modal';
    modal.className = 'modal-overlay';
    modal.style.zIndex = '260';
    document.body.appendChild(modal);
  }

  // Clear peeking state
  modal.classList.remove('is-peeking-field');
  const existingBar = document.getElementById('bof-peek-floating-bar');
  if (existingBar) existingBar.style.display = 'none';

  const selectedUids = new Set();
  const updateUI = () => {
    const canConfirm = isExact ? (selectedUids.size === targetCount) : (selectedUids.size >= minGrave);
    const descText = isExact
      ? `เลือกการ์ดจากนรกของคุณ <b>${targetCount} ใบ</b> เพื่อนำกลับเข้ากอง (เลือกแล้ว <b style="color:${selectedUids.size === targetCount ? '#4ade80' : '#f87171'}; font-size: 16px;">${selectedUids.size}</b> / ${targetCount} ใบ):`
      : `เลือกการ์ดจากนรกของคุณ <b>อย่างน้อย ${minGrave} ใบขึ้นไป</b> เพื่อนำกลับเข้ากอง (เลือกแล้ว <b style="color:${selectedUids.size >= minGrave ? '#4ade80' : '#f87171'}; font-size: 16px;">${selectedUids.size}</b> / อย่างน้อย ${minGrave} ใบ):`;

    const confirmBtnText = canConfirm
      ? (isExact ? `✅ ยืนยันนำกลับเข้ากอง (${targetCount} ใบ)` : `✅ ยืนยันนำกลับเข้ากอง (${selectedUids.size} ใบ)`)
      : (isExact ? `⚠️ เลือกให้ครบ ${targetCount} ใบ (เลือกแล้ว ${selectedUids.size} ใบ)` : `⚠️ เลือกอย่างน้อย ${minGrave} ใบ (เลือกแล้ว ${selectedUids.size} ใบ)`);

    modal.innerHTML = `
      <div class="modal-box" style="max-width: 650px; max-height: 85vh; overflow-y: auto; text-align: center; position: relative;">
        <button type="button" class="btn-peek-field" id="recycle-btn-peek-field" title="ซ่อนหน้าต่างชั่วคราวเพื่อตรวจดูสถานการณ์บนสนาม">👁️ ดูสนาม</button>
        <h2 style="color: ${titleColor}; margin-bottom: 8px;">${modalTitle}</h2>
        <p style="color: #cbd5e1; margin-bottom: 14px;">${descText}</p>
        <div style="display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; max-height: 50vh; overflow-y: auto; padding: 6px; background: rgba(0,0,0,0.3); border-radius: 8px;">
          ${grave.map((c) => {
            const isSel = selectedUids.has(String(c.uid));
            return `
              <button type="button" class="card-recycle-item" data-uid="${c.uid}" style="display: flex; flex-direction: column; align-items: center; width: 85px; padding: 4px; border-radius: 6px; cursor: pointer; border: 2px solid ${isSel ? titleColor : 'rgba(255,255,255,0.1)'}; background: ${isSel ? 'rgba(56,189,248,0.25)' : 'rgba(15,23,42,0.8)'};">
                <img src="${c.image}" style="width: 75px; height: 105px; object-fit: cover; border-radius: 4px; pointer-events: none;">
                <span style="font-size: 11px; color: #fff; margin-top: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 80px;">${c.name}</span>
                <span style="font-size: 10px; color: ${isSel ? titleColor : '#64748b'}; font-weight: bold;">${isSel ? '✓ เลือกแล้ว' : '+ คลิกเลือก'}</span>
              </button>
            `;
          }).join('')}
        </div>
        <div style="display: flex; justify-content: center; gap: 12px; margin-top: 16px;">
          ${!isExact ? `<button type="button" id="btn-recycle-select-all" style="padding: 8px 16px; border-radius: 8px; border: 1px solid #475569; background: #334155; color: #fff; cursor: pointer;">${selectedUids.size === grave.length ? 'ยกเลิกเลือกทั้งหมด' : `เลือกทั้งหมด (${grave.length} ใบ)`}</button>` : ''}
          <button type="button" id="btn-recycle-confirm" ${canConfirm ? '' : 'disabled'} style="padding: 8px 20px; border-radius: 8px; border: none; background: ${canConfirm ? '#0284c7' : '#475569'}; color: #fff; font-weight: bold; cursor: ${canConfirm ? 'pointer' : 'not-allowed'}; opacity: ${canConfirm ? '1' : '0.55'};">
            ${confirmBtnText}
          </button>
        </div>
      </div>
    `;
    modal.style.display = 'flex';

    const peekBtn = modal.querySelector('#recycle-btn-peek-field');
    if (peekBtn) {
      peekBtn.onclick = () => window.toggleBattlefieldPeek(modal);
    }

    modal.querySelectorAll('.card-recycle-item').forEach(btn => {
      btn.onclick = () => {
        const uid = String(btn.dataset.uid);
        if (selectedUids.has(uid)) {
          selectedUids.delete(uid);
        } else {
          if (isExact && selectedUids.size >= targetCount) {
            // หากเลือกครบจำนวนแล้ว ไม่ให้เลือกเกิน
            return;
          }
          selectedUids.add(uid);
        }
        updateUI();
      };
    });

    const selectAllBtn = modal.querySelector('#btn-recycle-select-all');
    if (selectAllBtn) {
      selectAllBtn.onclick = () => {
        if (selectedUids.size === grave.length) selectedUids.clear();
        else grave.forEach(c => selectedUids.add(String(c.uid)));
        updateUI();
      };
    }

    const confirmBtn = modal.querySelector('#btn-recycle-confirm');
    if (confirmBtn) {
      confirmBtn.onclick = () => {
        if (!canConfirm) return;
        modal.classList.remove('is-peeking-field');
        const b = document.getElementById('bof-peek-floating-bar');
        if (b) b.style.display = 'none';
        modal.style.display = 'none';
        onConfirm(Array.from(selectedUids));
      };
    }
  };

  updateUI();
}


// 🔥 บังคับผู้เล่นหรือ AI เลือกทิ้งการ์ดบนมือ
function promptOpponentDiscard(contestant, count, titleText, logPrefix = null) {
  if (!contestant || !Array.isArray(contestant.hand) || contestant.hand.length === 0) return;
  const prefix = logPrefix || '🍬 [ออโต้ซึรุรุ]';
  const isPvpRemote = (typeof pvpState !== 'undefined' && pvpState.isMultiplayer && pvpState.conn && pvpState.conn.open && contestant !== gameState.player);
  if (isPvpRemote) {
    const handOpts = contestant.hand.map(c => ({
      label: `🗑️ ทิ้ง "${c.name}"`,
      color: '#dc2626'
    }));
    requestPvpChoice(
      titleText || '🍬 ฝ่ายตรงข้ามบังคับทิ้งการ์ดบนมือ',
      'ฝ่ายตรงข้ามบังคับให้คุณเลือกทิ้งการ์ดบนมือ 1 ใบ:\nเลือกการ์ดที่จะทิ้งลงนรก:',
      handOpts,
      (optIdx) => {
        const idx = (optIdx >= 0 && optIdx < contestant.hand.length) ? optIdx : 0;
        const oppD = contestant.hand.splice(idx, 1)[0];
        resetCardStateForZoneChange(oppD);
        contestant.graveyard.push(oppD);
        setLog(`${prefix} ฝ่ายตรงข้ามเลือกทิ้งการ์ด "${oppD.name}" 1 ใบลงนรก!`);
        if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(contestant, oppD);
        renderGame();
      }
    );
    return;
  }

  if (contestant !== gameState.player) {
    const discarded = (typeof isHardAI === 'function' && isHardAI())
      ? spliceBestAIDiscard(contestant)
      : contestant.hand.pop();
    if (discarded) {
      resetCardStateForZoneChange(discarded);
      contestant.graveyard.push(discarded);
      setLog(`${prefix} ${contestant.name} เลือกทิ้ง "${discarded.name}" 1 ใบลงนรก!`);
      if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(contestant, discarded);
    }
    renderGame();
    return;
  }

  const handOpts = contestant.hand.map((c, idx) => ({
    label: `🗑️ ทิ้ง "${c.name}"`,
    color: '#ef4444',
    onSelect: () => {
      const discarded = contestant.hand.splice(idx, 1)[0];
      resetCardStateForZoneChange(discarded);
      contestant.graveyard.push(discarded);
      setLog(`${prefix} คุณเลือกทิ้ง "${discarded.name}" ลงนรก!`);
      if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(contestant, discarded);
      renderGame();
    }
  }));

  showChoiceModal(
    titleText || '🍬 ฝ่ายตรงข้ามบังคับทิ้งการ์ดบนมือ (ผลของซึรุรุ)',
    'เลือกการ์ดบนมือของคุณ 1 ใบเพื่อทิ้งลงนรก:',
    handOpts
  );
}

// ⚡ ผู้บัญชาการ เอล่า (BT01_08): เมื่อมีการคอลยูนิตจากนรก ฝั่งตรงข้ามทิ้งการ์ดบนมือ 1 ใบ
function notifyUnitCalledFromGrave(calledUnit, ownerOfGrave) {
  if (!calledUnit || typeof gameState === 'undefined' || !gameState.player || !gameState.ai) return;

  const player = gameState.player;
  const ai = gameState.ai;

  const playerHasEla = Array.isArray(player.board) && player.board.some(m => m && m.id === 'BT01_08');
  const aiHasEla = Array.isArray(ai.board) && ai.board.some(m => m && m.id === 'BT01_08');

  if (playerHasEla) {
    if (ai.hand.length > 0) {
      promptOpponentDiscard(ai, 1, '⚡ ผู้บัญชาการ เอล่า', '💥 [ผู้บัญชาการ เอล่า]');
    } else {
      setLog('ℹ️ [ผู้บัญชาการ เอล่า] มีการคอลยูนิตจากนรก แต่ AI ไม่มีการ์ดบนมือให้ทิ้ง');
    }
  }

  if (aiHasEla) {
    if (player.hand.length > 0) {
      promptOpponentDiscard(player, 1, '⚡ ผู้บัญชาการ เอล่า', '💥 [ผู้บัญชาการ เอล่า]');
    } else {
      setLog('ℹ️ [ผู้บัญชาการ เอล่า] มีการคอลยูนิตจากนรก แต่คุณไม่มีการ์ดบนมือให้ทิ้ง');
    }
  }
}

// ==================== สกิลการ์ดชุดบูสเตอร์ 02 (BT02: ฮานาบิ & ฮิบานะ) ====================

function notifyCardReturnedToHand(owner, card) {
  if (!owner || !Array.isArray(owner.board)) return;
  owner.board.forEach((m, sIdx) => {
    if (m && m.id === 'BT02_04') {
      const count = m.sparkconBounceTriggerCountThisTurn || 0;
      if (count < 2) {
        m.sparkconBounceTriggerCountThisTurn = count + 1;
        m.state = 'Stand';
        setLog(`💥 [ออโต้ - สปาร์กซี่คอน] การ์ดฝั่งเรากลับขึ้นมือ (${m.sparkconBounceTriggerCountThisTurn}/2)! สแตร์น สปาร์กซี่คอน และทำลายการ์ดฝั่งตรงข้าม 1 ใบ!`);
        const opp = (owner === gameState.player) ? gameState.ai : gameState.player;
        const validOppSlots = opp.board.map((em, idx) => (em !== null && !isMonsterImmuneToEnemyEffects(em, opp) ? idx : null)).filter(idx => idx !== null);
        if (validOppSlots.length > 0) {
          if (owner === gameState.player) {
            promptDestroyEnemyMonster(opp, validOppSlots, '💥 สปาร์กซี่คอน: เลือกทำลายยูนิตฝ่ายตรงข้าม 1 ใบ!');
          } else {
            let maxPwr = -1;
            let targetIdx = validOppSlots[0];
            validOppSlots.forEach(idx => {
              const p = getEffectivePower ? getEffectivePower(opp.board[idx], opp) : opp.board[idx].power;
              if (p > maxPwr) { maxPwr = p; targetIdx = idx; }
            });
            const res = destroyBoardMonster(opp, targetIdx, false, true);
            if (res.destroyed) {
              setLog(`💥 [สปาร์กซี่คอน] AI ทำลาย "${res.monster.name}" ของคุณสำเร็จ!`);
            }
            renderGame();
          }
        }
      }
    }
  });
}

function promptDestroyEnemyMonster(opp, validSlots, titleText) {
  const choices = validSlots.map(slot => {
    const targetMonster = opp.board[slot];
    return {
      label: `💥 ทำลาย "${targetMonster.name}" (พลัง ${getEffectivePower ? getEffectivePower(targetMonster, opp) : targetMonster.power}) ช่อง ${slot + 1}`,
      color: '#ef4444',
      onSelect: () => {
        const res = destroyBoardMonster(opp, slot, false, true);
        if (res.destroyed) {
          setLog(`💥 ทำลาย "${res.monster.name}" ของฝ่ายตรงข้ามสำเร็จ!`);
        }
        renderGame();
      }
    };
  });
  showChoiceModal(titleText || '💥 เลือกยูนิทฝ่ายตรงข้ามเพื่อทำลาย', 'เลือกยูนิทฝ่ายตรงข้าม 1 ใบ:', choices);
}

function handleHanabiBoardActivation(contestant, slotIndex) {
  const monster = contestant.board[slotIndex];
  if (!monster || monster.hanabiUsedThisTurn) {
    setLog('⚠️ สกิลของ "น้องฮานาบิจาง" สั่งใช้งานได้เพียง 1 ครั้งต่อเทิร์น!');
    return;
  }
  const isPlayer = (contestant === gameState.player);
  const action = () => {
    monster.hanabiUsedThisTurn = true;
    contestant.board[slotIndex] = null;
    resetCardStateForZoneChange(monster);
    contestant.hand.push(monster);
    setLog(`💫 [น้องฮานาบิจาง] นำยูนิทนี้กลับขึ้นมือสำเร็จ!`);
    notifyCardReturnedToHand(contestant, monster);

    const candidates = (contestant.graveyard || []).filter(c =>
      c && ((c.name && (c.name.includes('ฮิบานะ') || c.name.includes('การประสานแห่ง'))) || c.id === 'BT02_07' || c.id === 'BT02_02' || c.id === 'BT02_05')
    );
    if (candidates.length === 0) {
      setLog('ℹ️ ไม่มี "ฮิบานะ" หรือ "การประสานแห่งปีติสุข" ในนรกให้นำขึ้นมือ');
      renderGame();
      return;
    }
    if (isPlayer) {
      const options = candidates.map((card) => ({
        label: `🪦 นำ "${card.name}" ขึ้นมือ`,
        color: '#a855f7',
        card: card,
        cardId: card.id,
        onSelect: () => {
          const gIdx = contestant.graveyard.findIndex(c => c && c.uid === card.uid);
          if (gIdx !== -1) {
            const recovered = contestant.graveyard.splice(gIdx, 1)[0];
            resetCardStateForZoneChange(recovered);
            contestant.hand.push(recovered);
            setLog(`✨ นำ "${recovered.name}" จากนรกขึ้นมือสำเร็จ!`);
          }
          renderGame();
        }
      }));
      showChoiceModal('💫 น้องฮานาบิจาง', 'เลือกการ์ด 1 ใบจากนรกเพื่อนำขึ้นมือ:', options);
    } else {
      const recovered = contestant.graveyard.splice(contestant.graveyard.indexOf(candidates[0]), 1)[0];
      resetCardStateForZoneChange(recovered);
      contestant.hand.push(recovered);
      setLog(`✨ AI นำ "${recovered.name}" จากนรกขึ้นมือ!`);
      renderGame();
    }
  };
  if (isPlayer) {
    askCardUseConfirmation(monster, 'นำยูนิทนี้กลับขึ้นมือ และเลือกนำ "ฮิบานะ" หรือ "การประสานแห่งปีติสุข" 1 ใบจากนรกขึ้นมือ', action);
  } else {
    action();
  }
}

function triggerHibanaSummonSkill(contestant) {
  const isPlayer = (contestant === gameState.player);
  const hanabisInGrave = (contestant.graveyard || []).filter(c => c && c.type === 'Monster' && isHanabiCard(c));
  const emptySlots = contestant.board.map((m, idx) => m === null ? idx : null).filter(idx => idx !== null);
  if (hanabisInGrave.length === 0 || emptySlots.length === 0) return;

  if (isPlayer) {
    const options = hanabisInGrave.map(card => ({
      label: `✨ เรียก "${card.name}" ลงสนาม`,
      color: '#a855f7',
      card: card,
      cardId: card.id,
      onSelect: () => {
        const gIdx = contestant.graveyard.findIndex(c => c && c.uid === card.uid);
        if (gIdx === -1) return;
        const chosen = contestant.graveyard.splice(gIdx, 1)[0];
        resetCardStateForZoneChange(chosen);
        chosen.state = 'Stand';
        const currEmpty = contestant.board.map((m, idx) => m === null ? idx : null).filter(idx => idx !== null);
        if (currEmpty.length === 0) { contestant.graveyard.push(chosen); return; }
        const targetSlot = currEmpty[0];
        contestant.board[targetSlot] = chosen;
        setLog(`🌸 [น้องฮิบานะจาง] เรียก "${chosen.name}" จากนรกลงสู่สนาม (ช่อง ${targetSlot + 1})!`);
        notifyUnitCalledFromGrave(chosen, contestant);
        renderGame();
      }
    }));
    showChoiceModal('🌸 น้องฮิบานะจาง (ออโต้ลงสนาม)', 'เลือกยูนิท "ฮานาบิ" 1 ใบจากนรกลงสนาม:', options);
  } else {
    const chosen = contestant.graveyard.splice(contestant.graveyard.indexOf(hanabisInGrave[0]), 1)[0];
    resetCardStateForZoneChange(chosen);
    chosen.state = 'Stand';
    contestant.board[emptySlots[0]] = chosen;
    setLog(`🌸 [น้องฮิบานะจาง] AI เรียก "${chosen.name}" จากนรกลงสู่สนาม!`);
    notifyUnitCalledFromGrave(chosen, contestant);
    renderGame();
  }
}

function triggerMeganeHanabiSummonSkill(contestant) {
  const isPlayer = (contestant === gameState.player);
  const eligible = (contestant.deck || []).filter(c => isHanabiOrHibanaCard(c) || isSpellCard(c));
  if (eligible.length === 0) return;

  if (isPlayer) {
    const choices = eligible.map(card => ({
      label: `ส่ง "${card.name}" ลงนรก`,
      color: '#a855f7',
      card: card,
      cardId: card.id,
      onSelect: () => {
        const dIdx = contestant.deck.findIndex(c => c && c.uid === card.uid);
        if (dIdx !== -1) {
          const milled = contestant.deck.splice(dIdx, 1)[0];
          resetCardStateForZoneChange(milled);
          contestant.graveyard.push(milled);
          contestant.deck = shuffleDeck(contestant.deck);
          setLog(`👓 [ฮานาบิสาวแว่น] ส่ง "${milled.name}" จากกองลงนรก และสับกองเรียบร้อย!`);
          renderGame();
        }
      }
    }));
    showChoiceModal('👓 ฮานาบิสาวแว่น (เมื่อลงสนาม)', 'เลือกการ์ดที่มีชื่อ "ฮานาบิ", "ฮิบานะ" หรือการ์ดเวท 1 ใบจากกองลงนรก:', choices);
  } else {
    const dIdx = contestant.deck.findIndex(c => isHanabiOrHibanaCard(c) || isSpellCard(c));
    if (dIdx !== -1) {
      const milled = contestant.deck.splice(dIdx, 1)[0];
      resetCardStateForZoneChange(milled);
      contestant.graveyard.push(milled);
      contestant.deck = shuffleDeck(contestant.deck);
      setLog(`👓 [ฮานาบิสาวแว่น] AI ส่ง "${milled.name}" จากกองลงนรก!`);
      renderGame();
    }
  }
}

function checkEnterBattlePhaseHibana(contestant, onComplete) {
  if (!contestant || !Array.isArray(contestant.board)) {
    if (onComplete) onComplete();
    return;
  }
  const hibanaSlot = contestant.board.findIndex(m => m && m.id === 'BT02_02');
  if (hibanaSlot === -1) {
    if (onComplete) onComplete();
    return;
  }
  const hibana = contestant.board[hibanaSlot];
  const isPlayer = (contestant === gameState.player);

  contestant.board[hibanaSlot] = null;
  resetCardStateForZoneChange(hibana);
  contestant.hand.push(hibana);
  setLog(`🌸 [ออโต้ - น้องฮิบานะจาง] เข้าสู่ Battle Phase นำ "${hibana.name}" กลับขึ้นมือ!`);
  notifyCardReturnedToHand(contestant, hibana);

  const isEligible = c => c && c.type === 'Monster' && (isFusionMonster(c) || (typeof getEffectivePower === 'function' ? getEffectivePower(c, contestant) >= 2 : (c.power || 0) >= 2)) && c.uid !== hibana.uid;
  const handPool = (contestant.hand || []).filter(isEligible).map(c => ({ card: c, zone: 'hand' }));
  const gravePool = (contestant.graveyard || []).filter(isEligible).map(c => ({ card: c, zone: 'grave' }));
  const allPool = [...handPool, ...gravePool];

  if (allPool.length === 0) {
    setLog('ℹ️ ไม่มี ยูนิทฟิวชั่น หรือ ยูนิทพลัง >= 2 ในมือหรือนรกให้เรียก');
    renderGame();
    if (onComplete) onComplete();
    return;
  }

  if (isPlayer) {
    const choices = allPool.map(item => ({
      label: `✨ เรียก "${item.card.name}" จาก${item.zone === 'hand' ? 'มือ' : 'นรก'} (พลัง ${item.card.power})`,
      color: item.zone === 'hand' ? '#38bdf8' : '#a855f7',
      card: item.card,
      cardId: item.card.id,
      onSelect: () => {
        let called = null;
        if (item.zone === 'hand') {
          const hIdx = contestant.hand.findIndex(c => c && c.uid === item.card.uid);
          if (hIdx !== -1) called = contestant.hand.splice(hIdx, 1)[0];
        } else {
          const gIdx = contestant.graveyard.findIndex(c => c && c.uid === item.card.uid);
          if (gIdx !== -1) {
            called = contestant.graveyard.splice(gIdx, 1)[0];
            notifyUnitCalledFromGrave(called, contestant);
          }
        }
        if (called) {
          resetCardStateForZoneChange(called);
          called.state = 'Stand';
          contestant.board[hibanaSlot] = called;
          setLog(`🌸 [น้องฮิบานะจาง] เรียก "${called.name}" ลงสู่สนาม (ช่อง ${hibanaSlot + 1}) สำเร็จ!`);
          EffectEngine.triggerCardEffects(called, 'ON_SUMMON', {
            caster: contestant, opponent: gameState.ai, sourceCard: called, sourceSlot: hibanaSlot, isAI: false, isEffectSummon: true
          }, () => {
            renderGame();
            if (onComplete) onComplete();
          });
        } else {
          renderGame();
          if (onComplete) onComplete();
        }
      }
    }));
    choices.push({
      label: '❌ ไม่เรียก / ข้าม',
      color: '#475569',
      onSelect: () => {
        renderGame();
        if (onComplete) onComplete();
      }
    });
    showChoiceModal('🌸 น้องฮิบานะจาง: เรียกยูนิทเข้าสู่สนาม', 'เลือกยูนิทฟิวชั่น หรือ ยูนิทพลัง >= 2 จากมือหรือนรกลงสนาม:', choices);
  } else {
    allPool.sort((a, b) => (isFusionMonster(b.card) ? 10 : b.card.power) - (isFusionMonster(a.card) ? 10 : a.card.power));
    const item = allPool[0];
    let called = null;
    if (item.zone === 'hand') {
      const hIdx = contestant.hand.findIndex(c => c && c.uid === item.card.uid);
      if (hIdx !== -1) called = contestant.hand.splice(hIdx, 1)[0];
    } else {
      const gIdx = contestant.graveyard.findIndex(c => c && c.uid === item.card.uid);
      if (gIdx !== -1) {
        called = contestant.graveyard.splice(gIdx, 1)[0];
        notifyUnitCalledFromGrave(called, contestant);
      }
    }
    if (called) {
      resetCardStateForZoneChange(called);
      called.state = 'Stand';
      contestant.board[hibanaSlot] = called;
      setLog(`🌸 [น้องฮิบานะจาง] AI เรียก "${called.name}" ลงสู่สนาม!`);
    }
    renderGame();
    if (onComplete) onComplete();
  }
}

function activateMaskHibanaHandSkill(contestant, handIndex) {
  if (contestant.maskHibanaUsedThisTurn) {
    setLog('❌ ความสามารถนี้สามารถใช้งานการ์ดชื่อเดียวกันได้เพียงแค่เทิร์นละ 1 ครั้งเท่านั้น!');
    return;
  }
  const opp = (contestant === gameState.player) ? gameState.ai : gameState.player;
  const oppUnits = opp.board.map((m, idx) => m && !isMonsterImmuneToEnemyEffects(m, opp) ? { m, slot: idx } : null).filter(Boolean);
  if (oppUnits.length === 0) {
    if (contestant === gameState.player) {
      setLog('❌ ฝ่ายตรงข้ามไม่มียูนิทบนสนามให้ยกเลิกความสามารถ!');
    }
    return;
  }

  const card = contestant.hand[handIndex];
  if (!card) return;

  checkSparkconCancelBeforeAction(contestant, card, () => {
    if (contestant !== gameState.player) {
      oppUnits.sort((a, b) => getEffectivePower(b.m, opp) - getEffectivePower(a.m, opp));
      const target = oppUnits[0];
      const curIdx = contestant.hand.findIndex(c => c && (c.uid === card.uid || c === card));
      const usedCard = (curIdx !== -1) ? contestant.hand.splice(curIdx, 1)[0] : card;
      resetCardStateForZoneChange(usedCard);
      contestant.graveyard.push(usedCard);
      contestant.maskHibanaUsedThisTurn = true;

      const targetUnit = opp.board[target.slot];
      if (targetUnit) {
        targetUnit.isSilencedUntilEndOfTurn = true;
        setLog(`🎭 [AI ฮิบานะหน้ากากมายา] ยกเลิกความสามารถของ "${targetUnit.name}" จนจบเทิร์น!`);
      }
      opp.leader.hp = Math.max(0, opp.leader.hp - 1);
      if (typeof fxLeaderDamage === 'function') fxLeaderDamage(opp);
      setLog(`💔 [AI ฮิบานะหน้ากากมายา] ลีดเดอร์ของคุณสูญเสียพลังชีวิต 1 หน่วย (เหลือ ${opp.leader.hp})!`);

      if (typeof checkDiscardTriggers === 'function') {
        checkDiscardTriggers(contestant, usedCard);
      }
      renderGame();
      return;
    }

    const choices = oppUnits.map(u => ({
      label: `ยกเลิกความสามารถ "${u.m.name}" (ช่อง ${u.slot + 1})`,
      color: '#7c3aed',
      onSelect: () => {
        const curIdx = contestant.hand.findIndex(c => c && (c.uid === card.uid || c === card));
        const usedCard = (curIdx !== -1) ? contestant.hand.splice(curIdx, 1)[0] : card;
        resetCardStateForZoneChange(usedCard);
        contestant.graveyard.push(usedCard);
        contestant.maskHibanaUsedThisTurn = true;

        const targetUnit = opp.board[u.slot];
        if (targetUnit) {
          targetUnit.isSilencedUntilEndOfTurn = true;
          setLog(`🎭 [ฮิบานะหน้ากากมายา] ยกเลิกความสามารถของ "${targetUnit.name}" จนจบเทิร์น!`);
        }
        opp.leader.hp = Math.max(0, opp.leader.hp - 1);
        if (typeof fxLeaderDamage === 'function') fxLeaderDamage(opp);
        setLog(`💔 ลีดเดอร์ฝ่ายตรงข้ามสูญเสียพลังชีวิต 1 หน่วย (เหลือ ${opp.leader.hp})!`);

        if (typeof checkDiscardTriggers === 'function') {
          checkDiscardTriggers(contestant, usedCard);
        }
        renderGame();
      }
    }));
    showChoiceModal('🎭 ฮิบานะหน้ากากมายา', 'เลือกยูนิทฝ่ายตรงข้าม 1 ใบเพื่อยกเลิกความสามารถจนจบเทิร์น:', choices);
  }, () => {
    contestant.maskHibanaUsedThisTurn = true;
  });
}

function checkHibanaMaskAfterAttack(attacker, attackingMonster, attackerSlot, onComplete) {
  if (!attackingMonster || (attackingMonster.id !== 'BT02_05' && (!attackingMonster.name || !attackingMonster.name.includes('ฮิบานะหน้ากากมายา')))) {
    if (onComplete) onComplete();
    return;
  }
  if (attacker.hibanaMaskAttackUsedThisTurn) {
    if (onComplete) onComplete();
    return;
  }
  if (attacker.board[attackerSlot] !== attackingMonster) {
    setLog(`ℹ️ [ฮิบานะหน้ากากมายา] ยูนิทถูกทำลายจากการต่อสู้แล้ว จึงไม่สามารถนำกลับขึ้นมือได้`);
    if (onComplete) onComplete();
    return;
  }
  attacker.hibanaMaskAttackUsedThisTurn = true;
  const isPlayer = (attacker === gameState.player);
  attacker.board[attackerSlot] = null;
  resetCardStateForZoneChange(attackingMonster);
  attacker.hand.push(attackingMonster);
  setLog(`🎭 [ออโต้ / 1 เทิร์น - ฮิบานะหน้ากากมายา] จบการโจมตี นำ "${attackingMonster.name}" กลับขึ้นมือ!`);
  notifyCardReturnedToHand(attacker, attackingMonster);

  const validHandMonsters = attacker.hand.filter(c => c && c.type === 'Monster' && isHanabiOrHibanaCard(c) && (c.power || 0) <= 2);
  if (validHandMonsters.length === 0) {
    setLog(`ℹ️ [ฮิบานะหน้ากากมายา] บนมือไม่มียูนิท "ฮานาบิ" หรือ "ฮิบานะ" (พลัง <= 2) ที่สามารถเรียกได้`);
    renderGame();
    if (onComplete) onComplete();
    return;
  }

  if (isPlayer) {
    const choices = validHandMonsters.map(c => ({
      label: `✨ เรียก "${c.name}" (พลัง ${c.power}) ลงสนาม`,
      color: '#a855f7',
      card: c,
      cardId: c.id,
      onSelect: () => {
        const hIdx = attacker.hand.findIndex(x => x && x.uid === c.uid);
        if (hIdx !== -1) {
          const called = attacker.hand.splice(hIdx, 1)[0];
          resetCardStateForZoneChange(called);
          called.state = 'Stand';
          attacker.board[attackerSlot] = called;
          setLog(`✨ [ฮิบานะหน้ากากมายา] เรียก "${called.name}" ลงสู่สนาม (ช่อง ${attackerSlot + 1}) สำเร็จ!`);
          EffectEngine.triggerCardEffects(called, 'ON_SUMMON', {
            caster: attacker, opponent: (attacker === gameState.player ? gameState.ai : gameState.player), sourceCard: called, sourceSlot: attackerSlot, isAI: false, isEffectSummon: true
          }, () => {
            renderGame();
            if (onComplete) onComplete();
          });
        } else {
          if (onComplete) onComplete();
        }
      }
    }));
    choices.push({
      label: '❌ ไม่เรียก / ข้าม',
      color: '#475569',
      onSelect: () => {
        renderGame();
        if (onComplete) onComplete();
      }
    });
    showChoiceModal('🎭 ฮิบานะหน้ากากมายา', 'เลือกยูนิท "ฮานาบิ" หรือ "ฮิบานะ" (พลัง <= 2) จากมือ 1 ใบลงสนาม (ไม่เกิน 1 ใบ):', choices);
  } else {
    const called = attacker.hand.splice(attacker.hand.indexOf(validHandMonsters[0]), 1)[0];
    resetCardStateForZoneChange(called);
    called.state = 'Stand';
    attacker.board[attackerSlot] = called;
    setLog(`✨ [ฮิบานะหน้ากากมายา] AI เรียก "${called.name}" ลงสนาม!`);
    renderGame();
    if (onComplete) onComplete();
  }
}

function executeChaosDuoGraveSkill(contestant, card) {
  if (contestant.chaosDuoGraveUsedThisTurn) return;
  const emptySlots = contestant.board.map((m, idx) => m === null ? idx : null).filter(idx => idx !== null);
  if (emptySlots.length === 0) {
    setLog('❌ สนามของคุณเต็มทั้ง 3 ช่อง!');
    return;
  }
  const candidates = (contestant.graveyard || []).filter(c => c && c.type === 'Monster' && isHanabiOrHibanaCard(c) && c.uid !== card.uid);
  if (candidates.length === 0) {
    setLog('❌ ไม่มียูนิท "ฮานาบิ" หรือ "ฮิบานะ" ในนรกให้เรียก!');
    return;
  }
  const isPlayer = (contestant === gameState.player);
  const doCall = (chosenUid) => {
    const gIdx = contestant.graveyard.findIndex(c => c && c.uid === card.uid);
    if (gIdx !== -1) {
      const removed = contestant.graveyard.splice(gIdx, 1)[0];
      resetCardStateForZoneChange(removed);
      contestant.darkDimension.push(removed);
      setLog(`🌌 [สองตัวป่วน - ในนรก] นำการ์ดออกจากเกมสู่มิติมืด!`);
    }
    const targetIdx = contestant.graveyard.findIndex(c => c && c.uid === chosenUid);
    if (targetIdx !== -1) {
      const unit = contestant.graveyard.splice(targetIdx, 1)[0];
      resetCardStateForZoneChange(unit);
      unit.state = 'Stand';
      const slot = contestant.board.findIndex(s => s === null);
      if (slot !== -1) {
        contestant.board[slot] = unit;
        setLog(`✨ เรียก "${unit.name}" จากนรกลงสู่สนาม (ช่อง ${slot + 1})!`);
        notifyUnitCalledFromGrave(unit, contestant);
      }
    }
    contestant.chaosDuoGraveUsedThisTurn = true;
    renderGame();
  };

  if (isPlayer) {
    const choices = candidates.map(c => ({
      label: `✨ เรียก "${c.name}" ลงสนาม`,
      color: '#a855f7',
      card: c,
      cardId: c.id,
      onSelect: () => doCall(c.uid)
    }));
    showChoiceModal('💥 สองตัวป่วน (ในนรก)', 'เลือกยูนิท "ฮานาบิ" หรือ "ฮิบานะ" 1 ใบจากนรกลงสนาม:', choices);
  } else {
    doCall(candidates[0].uid);
  }
}

function executeHarmonyGraveSkill(contestant, card) {
  if (contestant.harmonyGraveUsedThisTurn) return;
  const allies = contestant.board.map((m, idx) => m && isHanabiOrHibanaCard(m) ? { m, slot: idx } : null).filter(Boolean);
  if (allies.length === 0) {
    setLog('❌ ไม่มี ยูนิท "ฮานาบิ" หรือ "ฮิบานะ" บนสนามของคุณ!');
    return;
  }
  const isPlayer = (contestant === gameState.player);
  const doReturn = (chosenSlot) => {
    const bounced = contestant.board[chosenSlot];
    contestant.board[chosenSlot] = null;
    resetCardStateForZoneChange(bounced);
    contestant.hand.push(bounced);
    setLog(`✨ [การประสานแห่งปีติสุข - ในนรก] นำ "${bounced.name}" บนสนามกลับขึ้นมือ!`);
    notifyCardReturnedToHand(contestant, bounced);

    const gIdx = contestant.graveyard.findIndex(c => c && c.uid === card.uid);
    if (gIdx !== -1) {
      const sp = contestant.graveyard.splice(gIdx, 1)[0];
      resetCardStateForZoneChange(sp);
      contestant.deck.push(sp);
      contestant.deck = shuffleDeck(contestant.deck);
      setLog(`🎴 นำ "การประสานแห่งปีติสุข" กลับเข้ากองการ์ดและสับกองเรียบร้อย!`);
    }
    contestant.harmonyGraveUsedThisTurn = true;
    renderGame();
  };

  if (isPlayer) {
    const choices = allies.map(a => ({
      label: `นำ "${a.m.name}" (ช่อง ${a.slot + 1}) กลับขึ้นมือ`,
      color: '#a855f7',
      onSelect: () => doReturn(a.slot)
    }));
    showChoiceModal('🎭 การประสานแห่งปีติสุข (ในนรก)', 'เลือกยูนิท "ฮานาบิ" หรือ "ฮิบานะ" บนสนาม 1 ใบกลับขึ้นมือ:', choices);
  } else {
    doReturn(allies[0].slot);
  }
}

function executeChaosDuoSpell(player, spell, handIndex) {
  const ourAllies = player.board.map((m, idx) => m && isHanabiOrHibanaCard(m) ? { m, slot: idx } : null).filter(Boolean);
  const opp = gameState.ai;
  const oppUnits = opp.board.map((m, idx) => m && !m.immuneToEnemyEffectsUntilEndOfTurn && m.id !== 'BT02_04' ? { m, slot: idx } : null).filter(Boolean);

  if (ourAllies.length === 0) {
    setLog('❌ ต้องมียูนิท "ฮานาบิ" หรือ "ฮิบานะ" บนสนามของคุณอย่างน้อย 1 ใบ!');
    return;
  }
  if (oppUnits.length === 0) {
    setLog('❌ ฝ่ายตรงข้ามไม่มียูนิทบนสนามที่สามารถส่งกลับขึ้นมือได้!');
    return;
  }

  askCardUseConfirmation(spell, 'ใช้งานการ์ดเวทมนตร์ "สองตัวป่วน"', () => {
    gameState.selectedHandIndex = null;
    const curIdx = player.hand.findIndex(c => c.uid === spell.uid);
    if (curIdx === -1) return;
    const usedSpell = player.hand.splice(curIdx, 1)[0];
    player.spellQuota.normalUsed += 1;
    resetCardStateForZoneChange(usedSpell);
    player.graveyard.push(usedSpell);

    const allyChoices = ourAllies.map(a => ({
      label: `นำ "${a.m.name}" (ช่อง ${a.slot + 1}) กลับขึ้นมือ`,
      color: '#a855f7',
      onSelect: () => {
        const bouncedAlly = player.board[a.slot];
        player.board[a.slot] = null;
        resetCardStateForZoneChange(bouncedAlly);
        player.hand.push(bouncedAlly);
        setLog(`🌪️ [สองตัวป่วน] ส่ง "${bouncedAlly.name}" ของเรากลับขึ้นมือ!`);
        notifyCardReturnedToHand(player, bouncedAlly);

        const oppChoices = oppUnits.map(o => ({
          label: `ส่ง "${o.m.name}" (ช่อง ${o.slot + 1}) กลับขึ้นมือฝ่ายตรงข้าม`,
          color: '#ef4444',
          onSelect: () => {
            const bouncedOpp = opp.board[o.slot];
            opp.board[o.slot] = null;
            resetCardStateForZoneChange(bouncedOpp);
            opp.hand.push(bouncedOpp);
            setLog(`🌪️ [สองตัวป่วน] ส่ง "${bouncedOpp.name}" ของฝ่ายตรงข้ามกลับขึ้นมือสำเร็จ!`);
            renderGame();
          }
        }));
        showChoiceModal('💥 สองตัวป่วน: เลือกยูนิทฝ่ายตรงข้าม', 'เลือกยูนิทฝ่ายตรงข้าม 1 ใบเพื่อส่งกลับขึ้นมือ:', oppChoices);
      }
    }));
    showChoiceModal('💥 สองตัวป่วน: เลือกยูนิทของเรา', 'เลือกยูนิท "ฮานาบิ" หรือ "ฮิบานะ" ฝั่งเรา 1 ใบเพื่อส่งกลับขึ้นมือ:', allyChoices);
  });
}

function executeHanabiBombSpell(player, spell, handIndex) {
  if (player.leader.hp <= 1) {
    setLog('❌ พลังชีวิตของลีดเดอร์ไม่เพียงพอ (ต้องมากกว่า 1 หน่วยเพื่อจ่ายค่าร่าย)!');
    return;
  }
  const ourAllies = player.board.map((m, idx) => m && isHanabiOrHibanaCard(m) ? { m, slot: idx } : null).filter(Boolean);
  if (ourAllies.length === 0) {
    setLog('❌ ต้องมียูนิท "ฮานาบิ" หรือ "ฮิบานะ" บนสนามของคุณอย่างน้อย 1 ใบ!');
    return;
  }

  askCardUseConfirmation(spell, 'ใช้งานการ์ดเวทมนตร์ "ระเบิดฮานาบิ" (จ่ายพลังชีวิต 1 หน่วย)', () => {
    gameState.selectedHandIndex = null;
    const curIdx = player.hand.findIndex(c => c.uid === spell.uid);
    if (curIdx === -1) return;
    const usedSpell = player.hand.splice(curIdx, 1)[0];
    player.spellQuota.normalUsed += 1;
    resetCardStateForZoneChange(usedSpell);
    player.graveyard.push(usedSpell);

    player.leader.hp -= 1;
    if (typeof fxLeaderDamage === 'function') fxLeaderDamage(player);
    setLog(`💣 [ระเบิดฮานาบิ] จ่ายพลังชีวิต 1 หน่วย (เหลือ HP ${player.leader.hp})`);

    const allyChoices = ourAllies.map(a => ({
      label: `นำ "${a.m.name}" (ช่อง ${a.slot + 1}) กลับขึ้นมือ`,
      color: '#a855f7',
      onSelect: () => {
        const bouncedAlly = player.board[a.slot];
        player.board[a.slot] = null;
        resetCardStateForZoneChange(bouncedAlly);
        player.hand.push(bouncedAlly);
        setLog(`💣 [ระเบิดฮานาบิ] นำ "${bouncedAlly.name}" กลับขึ้นมือ!`);
        notifyCardReturnedToHand(player, bouncedAlly);

        if (player.deck.length > 0) {
          const milled = player.deck.pop();
          resetCardStateForZoneChange(milled);
          player.graveyard.push(milled);
          setLog(`🪦 [ระเบิดฮานาบิ] ส่งการ์ดใบบนสุดของกอง "${milled.name}" ลงนรก!`);
        }
        renderGame();
      }
    }));
    showChoiceModal('💣 ระเบิดฮานาบิ', 'เลือกยูนิท "ฮานาบิ" หรือ "ฮิบานะ" บนสนามเพื่อนำกลับขึ้นมือ:', allyChoices);
  });
}

function executeHarmonyFusionSpell(player, spell, handIndex) {
  const isFusionTarget = c => c && (c.id === 'BT02_04' || isFusionMonster(c));
  let fusionCardLocation = null;
  let fusionCard = player.hand.find(isFusionTarget);
  if (fusionCard) fusionCardLocation = 'hand';
  else {
    fusionCard = player.deck.find(isFusionTarget);
    if (fusionCard) fusionCardLocation = 'deck';
    else {
      fusionCard = player.graveyard.find(isFusionTarget);
      if (fusionCard) fusionCardLocation = 'grave';
    }
  }

  if (!fusionCard) {
    setLog('❌ ไม่พบยูนิทฟิวชั่น "สปาร์กซี่คอน" ในมือ กองการ์ด หรือนรก!');
    return;
  }

  const hanabiMats = [];
  const hibanaMats = [];

  player.hand.forEach((c, idx) => {
    if (c && c.uid !== spell.uid && c.type === 'Monster') {
      if (isHanabiCard(c)) hanabiMats.push({ card: c, zone: 'hand', index: idx, name: `${c.name} (บนมือ)` });
      if (isHibanaCard(c)) hibanaMats.push({ card: c, zone: 'hand', index: idx, name: `${c.name} (บนมือ)` });
    }
  });

  player.board.forEach((m, idx) => {
    if (m && m.type === 'Monster') {
      if (isHanabiCard(m)) hanabiMats.push({ card: m, zone: 'board', slot: idx, name: `${m.name} (ช่อง ${idx + 1})` });
      if (isHibanaCard(m)) hibanaMats.push({ card: m, zone: 'board', slot: idx, name: `${m.name} (ช่อง ${idx + 1})` });
    }
  });

  if (hanabiMats.length === 0 || hibanaMats.length === 0) {
    setLog('❌ ต้องมีวัตถุดิบ "ฮานาบิ" 1 ใบ และ "ฮิบานะ" 1 ใบ (จากบนมือหรือบนสนาม)!');
    return;
  }

  askCardUseConfirmation(spell, 'ใช้งานการ์ดเวทมนตร์ "การประสานแห่งปีติสุข" (อัญเชิญฟิวชั่น)', () => {
    gameState.selectedHandIndex = null;
    const curIdx = player.hand.findIndex(c => c.uid === spell.uid);
    if (curIdx === -1) return;
    const usedSpell = player.hand.splice(curIdx, 1)[0];
    player.spellQuota.normalUsed += 1;
    resetCardStateForZoneChange(usedSpell);
    player.graveyard.push(usedSpell);

    const hanabiChoices = hanabiMats.map(matH => ({
      label: `เลือกวัตถุดิบฮานาบิ: ${matH.name}`,
      color: '#ec4899',
      onSelect: () => {
        const availableHibanas = hibanaMats.filter(matB => matB.card.uid !== matH.card.uid);
        if (availableHibanas.length === 0) {
          setLog('❌ วัตถุดิบฮิบานะไม่เพียงพอ (ไม่สามารถใช้วัตถุดิบใบเดียวกันได้)!');
          player.hand.push(usedSpell);
          player.spellQuota.normalUsed = Math.max(0, player.spellQuota.normalUsed - 1);
          renderGame();
          return;
        }

        const hibanaChoices = availableHibanas.map(matB => ({
          label: `เลือกวัตถุดิบฮิบานะ: ${matB.name}`,
          color: '#a855f7',
          onSelect: () => {
            [matH, matB].forEach(mat => {
              if (mat.zone === 'hand') {
                const idx = player.hand.findIndex(c => c && c.uid === mat.card.uid);
                if (idx !== -1) {
                  const discarded = player.hand.splice(idx, 1)[0];
                  resetCardStateForZoneChange(discarded);
                  player.graveyard.push(discarded);
                }
              } else {
                const monster = player.board[mat.slot];
                if (monster && monster.uid === mat.card.uid) {
                  player.board[mat.slot] = null;
                  resetCardStateForZoneChange(monster);
                  player.graveyard.push(monster);
                }
              }
            });

            let summonedFusion = null;
            if (fusionCardLocation === 'hand') {
              const idx = player.hand.findIndex(c => c && c.uid === fusionCard.uid);
              if (idx !== -1) summonedFusion = player.hand.splice(idx, 1)[0];
            } else if (fusionCardLocation === 'deck') {
              const idx = player.deck.findIndex(c => c && c.uid === fusionCard.uid);
              if (idx !== -1) {
                summonedFusion = player.deck.splice(idx, 1)[0];
                player.deck = shuffleDeck(player.deck);
              }
            } else {
              const idx = player.graveyard.findIndex(c => c && c.uid === fusionCard.uid);
              if (idx !== -1) summonedFusion = player.graveyard.splice(idx, 1)[0];
            }

            if (!summonedFusion) {
              setLog('❌ ไม่สามารถดึงยูนิทฟิวชั่นออกมาได้!');
              renderGame();
              return;
            }

            resetCardStateForZoneChange(summonedFusion);
            summonedFusion.state = 'Stand';

            let emptySlot = player.board.findIndex(s => s === null);
            if (emptySlot === -1) {
              sendOverwrittenMonsterToGrave(player, 0);
              emptySlot = 0;
            }
            player.board[emptySlot] = summonedFusion;
            summonedFusion._fusionFxPlayed = true;

            if (window.SummonFx && typeof SummonFx.playFusion === 'function') {
              SummonFx.playFusion({
                fusionCard: summonedFusion,
                materials: [matH.card, matB.card],
                side: 'player',
                slotIndex: emptySlot
              });
            } else if (typeof showCardShowcaseBanner === 'function') {
              showCardShowcaseBanner(summonedFusion, '🎭 อัญเชิญฟิวชั่นสำเร็จ!', 'รวมร่าง "ฮานาบิ" + "ฮิบานะ" -> อัญเชิญ "สปาร์กซี่คอน"!', '#a855f7', 1500);
            }
            setLog(`🎭 [การประสานแห่งปีติสุข] ส่ง "${matH.card.name}" และ "${matB.card.name}" ลงนรก -> อัญเชิญฟิวชั่น "${summonedFusion.name}" ลงช่องที่ ${emptySlot + 1} สำเร็จ!`);
            renderGame();
          }
        }));
        showChoiceModal('🎭 การประสานแห่งปีติสุข: เลือกฮิบานะ', 'เลือกวัตถุดิบ "ฮิบานะ" จากบนมือหรือบนสนาม:', hibanaChoices);
      }
    }));
    showChoiceModal('🎭 การประสานแห่งปีติสุข: เลือกฮานาบิ', 'เลือกวัตถุดิบ "ฮานาบิ" จากบนมือหรือบนสนาม:', hanabiChoices);
  });
}

// ==================== BT02 ENTITY (คิลเลอร์) HELPER FUNCTIONS ====================

// 🧬 THE PROJECT UROBOROS-NE (BT02_11): สั่งใช้งานจากบนมือ
function activateUroborosSpecialSummon(contestant, handIndex) {
  const mmIdx = contestant.graveyard.findIndex(c => c && (c.id === 'BT02_12' || (c.name && c.name.includes('THE MASTERMIND'))));
  const nemIdx = contestant.graveyard.findIndex(c => c && (c.id === 'BT02_13' || (c.name && c.name.includes('THE NEMESIS'))));
  const emptySlot = contestant.board.findIndex(m => m === null);
  if (mmIdx === -1 || nemIdx === -1 || emptySlot === -1) return;

  const uroCard = contestant.hand.splice(handIndex, 1)[0];
  resetCardStateForZoneChange(uroCard);
  uroCard.state = 'Stand';

  // Splice from graveyard in descending order of index
  const indices = [mmIdx, nemIdx].sort((a, b) => b - a);
  indices.forEach(idx => {
    const banished = contestant.graveyard.splice(idx, 1)[0];
    resetCardStateForZoneChange(banished);
    contestant.darkDimension.push(banished);
  });

  contestant.board[emptySlot] = uroCard;
  showCardShowcaseBanner(uroCard, 'สั่งใช้งานจากบนมือ!', '🧬 นำ Mastermind & Nemesis เข้ามิติมืด -> อัญเชิญ Uroboros!', '#dc2626', 1400);
  setLog(`🧬 [THE PROJECT UROBOROS-NE] นำ "THE MASTERMIND" และ "THE NEMESIS" จากนรกเข้ามิติมืด -> อัญเชิญ "${uroCard.name}" ลงสนามช่องที่ ${emptySlot + 1} สำเร็จ!`);
  renderGame();

  triggerUroborosSummonHeal(contestant, uroCard);
}

// 🧬 THE PROJECT UROBOROS-NE (BT02_11): ออโต้ เมื่อลงสนามสามารถทิ้งการ์ดบนมือ 1 ใบ เพิ่มพลังชีวิตลีดเดอร์ 3 หน่วย
function triggerUroborosSummonHeal(contestant, uroCard, onDone = null) {
  if (!contestant || !Array.isArray(contestant.hand) || contestant.hand.length === 0) {
    if (onDone) onDone();
    return;
  }
  if (contestant === gameState.player) {
    const discardChoices = contestant.hand.map((c, hIdx) => ({
      label: `ทิ้ง "${c.name}" เพื่อฟื้นฟู HP ลีดเดอร์ +3`,
      color: '#16a34a',
      card: c,
      cardId: c.id,
      onSelect: () => {
        const discarded = contestant.hand.splice(hIdx, 1)[0];
        resetCardStateForZoneChange(discarded);
        contestant.graveyard.push(discarded);
        const oldHp = contestant.leader.hp;
        contestant.leader.hp = Math.min(contestant.leader.maxHp, contestant.leader.hp + 3);
        fxLeaderHeal(contestant);
        setLog(`🧬 [THE PROJECT UROBOROS-NE] ทิ้ง "${discarded.name}" -> ฟื้นฟู HP ลีดเดอร์ +3 (${oldHp} -> ${contestant.leader.hp})!`);
        if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(contestant, discarded);
        renderGame();
        if (onDone) onDone();
      }
    }));
    discardChoices.push({
      label: 'ไม่ใช้สกิล (ไม่ทิ้งการ์ด)',
      color: '#475569',
      onSelect: () => {
        renderGame();
        if (onDone) onDone();
      }
    });
    showChoiceModal('🧬 THE PROJECT UROBOROS-NE: สกิลเมื่อลงสนาม', 'ต้องการทิ้งการ์ดบนมือ 1 ใบ เพื่อเพิ่มพลังชีวิตลีดเดอร์ 3 หน่วยหรือไม่?', discardChoices);
  } else {
    // AI
    if (contestant.leader.hp <= 3 && contestant.hand.length > 0) {
      let minPIdx = 0, minP = 999;
      contestant.hand.forEach((c, idx) => {
        const p = c.power || 0;
        if (p < minP) { minP = p; minPIdx = idx; }
      });
      const discarded = contestant.hand.splice(minPIdx, 1)[0];
      resetCardStateForZoneChange(discarded);
      contestant.graveyard.push(discarded);
      const oldHp = contestant.leader.hp;
      contestant.leader.hp = Math.min(contestant.leader.maxHp, contestant.leader.hp + 3);
      fxLeaderHeal(contestant);
      setLog(`🧬 [AI THE PROJECT UROBOROS-NE] ทิ้ง "${discarded.name}" -> ฟื้นฟู HP ลีดเดอร์ +3 (${oldHp} -> ${contestant.leader.hp})!`);
      if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(contestant, discarded);
      renderGame();
    }
    if (onDone) onDone();
  }
}

// 🕶️ THE MASTERMIND (BT02_12): ออโต้ เมื่อลงสนามสามารถอัญเชิญ THE NEMESIS จากในนรกหรือกองการ์ดได้ไม่เกิน 1 ใบ
function triggerMastermindSummonNemesis(contestant, onDone = null) {
  const emptySlot = contestant.board.findIndex(m => m === null);
  if (emptySlot === -1) {
    if (onDone) onDone();
    return;
  }
  const nemInGraveIdx = contestant.graveyard.findIndex(c => c && (c.id === 'BT02_13' || (c.name && c.name.includes('THE NEMESIS'))));
  const nemInDeckIdx = contestant.deck.findIndex(c => c && (c.id === 'BT02_13' || (c.name && c.name.includes('THE NEMESIS'))));

  if (nemInGraveIdx === -1 && nemInDeckIdx === -1) {
    if (onDone) onDone();
    return;
  }

  const doSummonNemesis = (fromZone) => {
    let nemesisCard = null;
    if (fromZone === 'grave') {
      const gIdx = contestant.graveyard.findIndex(c => c && (c.id === 'BT02_13' || (c.name && c.name.includes('THE NEMESIS'))));
      if (gIdx !== -1) nemesisCard = contestant.graveyard.splice(gIdx, 1)[0];
    } else {
      const dIdx = contestant.deck.findIndex(c => c && (c.id === 'BT02_13' || (c.name && c.name.includes('THE NEMESIS'))));
      if (dIdx !== -1) {
        nemesisCard = contestant.deck.splice(dIdx, 1)[0];
        contestant.deck = shuffleDeck(contestant.deck);
      }
    }
    if (nemesisCard) {
      const targetSlot = contestant.board.findIndex(m => m === null);
      if (targetSlot !== -1) {
        resetCardStateForZoneChange(nemesisCard);
        nemesisCard.state = 'Stand';
        contestant.board[targetSlot] = nemesisCard;
        showCardShowcaseBanner(nemesisCard, 'เรียก THE NEMESIS สู่สนาม!', `🕶️ นำจาก ${fromZone === 'grave' ? 'นรก' : 'กองการ์ด'} ลงสนาม!`, '#dc2626', 1300);
        setLog(`🕶️ [THE MASTERMIND] อัญเชิญ "${nemesisCard.name}" จาก${fromZone === 'grave' ? 'นรก' : 'กองการ์ด'} ลงสนามช่องที่ ${targetSlot + 1} สำเร็จ!`);
        renderGame();
        triggerNemesisSummonDestroy(contestant, () => {
          if (onDone) onDone();
        });
        return;
      }
    }
    if (onDone) onDone();
  };

  if (contestant === gameState.player) {
    const choices = [];
    if (nemInGraveIdx !== -1) {
      choices.push({
        label: '💀 อัญเชิญ "THE NEMESIS" จากในนรก',
        color: '#7c3aed',
        onSelect: () => doSummonNemesis('grave')
      });
    }
    if (nemInDeckIdx !== -1) {
      choices.push({
        label: '🎴 อัญเชิญ "THE NEMESIS" จากในกองการ์ด',
        color: '#0284c7',
        onSelect: () => doSummonNemesis('deck')
      });
    }
    choices.push({
      label: 'ไม่ใช้อัญเชิญ (ข้าม)',
      color: '#475569',
      onSelect: () => {
        renderGame();
        if (onDone) onDone();
      }
    });
    showChoiceModal('🕶️ THE MASTERMIND: สกิลเมื่อลงสนาม', 'สามารถอัญเชิญ "THE NEMESIS" จากในนรกหรือกองการ์ด 1 ใบ ลงสู่สนาม:', choices);
  } else {
    // AI chooses grave first, then deck
    if (nemInGraveIdx !== -1) doSummonNemesis('grave');
    else if (nemInDeckIdx !== -1) doSummonNemesis('deck');
    else if (onDone) onDone();
  }
}

// 💥 THE NEMESIS (BT02_13): ออโต้ เมื่อลงสนามทำลายยูนิทฝั่งตรงข้าม 1 ใบ
function triggerNemesisSummonDestroy(contestant, onDone = null) {
  const opp = (contestant === gameState.player) ? gameState.ai : gameState.player;
  const oppMonsters = opp.board.map((m, idx) => (m && !isMonsterImmuneToEnemyEffects(m, opp) ? { m, slot: idx } : null)).filter(Boolean);

  if (oppMonsters.length === 0) {
    if (onDone) onDone();
    return;
  }

  if (contestant === gameState.player) {
    const choices = oppMonsters.map(target => ({
      label: `💥 ทำลาย "${target.m.name}" (Power ${getEffectivePower(target.m, opp)}) ช่องที่ ${target.slot + 1}`,
      color: '#ef4444',
      card: target.m,
      cardId: target.m.id,
      onSelect: () => {
        const res = destroyBoardMonster(opp, target.slot, false, true);
        if (res.destroyed) {
          setLog(`💥 [ออโต้ - THE NEMESIS] ทำลาย "${res.monster.name}" ของฝ่ายตรงข้ามสำเร็จ!`);
        }
        renderGame();
        if (onDone) onDone();
      }
    }));
    choices.push({
      label: 'ไม่ทำลาย (ข้าม)',
      color: '#475569',
      onSelect: () => {
        renderGame();
        if (onDone) onDone();
      }
    });
    showChoiceModal('💥 THE NEMESIS: สกิลเมื่อลงสนาม', 'เลือกทำลายยูนิทฝ่ายตรงข้าม 1 ใบ:', choices);
  } else {
    oppMonsters.sort((a, b) => getEffectivePower(b.m, opp) - getEffectivePower(a.m, opp));
    const target = oppMonsters[0];
    const res = destroyBoardMonster(opp, target.slot, false, true);
    if (res.destroyed) {
      setLog(`💥 [AI ออโต้ - THE NEMESIS] AI สั่งทำลาย "${res.monster.name}" ของคุณ!`);
    }
    renderGame();
    if (onDone) onDone();
  }
}

// ☣️ THE BLIGHT (KL05): ออโต้ เมื่อลงสนาม เลือกการ์ดที่มีชื่อ "THE" จากกองลงนรกได้ 2 ใบ
function triggerBlightSummonSkill(contestant, onDone = null) {
  if (!contestant || !Array.isArray(contestant.deck)) {
    if (onDone) onDone();
    return;
  }
  const isAI = (contestant !== gameState.player);
  const cardTitle = '[ออโต้ - THE BLIGHT]';

  const filterTheCards = () => contestant.deck.filter(c => c && c.name && c.name.toUpperCase().includes('THE'));

  const finishSummon = (pickedNames) => {
    contestant.deck = shuffleDeck(contestant.deck, contestant);
    if (pickedNames.length > 0) {
      setLog(`☣️ ${cardTitle} ส่งการ์ดที่มีชื่อ "THE" (${pickedNames.join(', ')}) จากกองลงนรก ${pickedNames.length} ใบ และสับกองเรียบร้อย!`);
      showCardShowcaseBanner(
        { name: 'THE BLIGHT', image: 'images/Killer/6.png' },
        'ออโต้ THE BLIGHT!',
        `ส่ง ${pickedNames.join(', ')} ลงนรก และสับกอง!`,
        '#dc2626',
        1300
      );
    } else {
      setLog(`☣️ ${cardTitle} ไม่ได้เลือกส่งการ์ดลงนรก (สับกองการ์ดเรียบร้อย)`);
    }
    renderGame();
    if (onDone) onDone();
  };

  const pickedNames = [];
  const maxPick = 2;

  if (isAI) {
    for (let i = 0; i < maxPick; i++) {
      const matches = filterTheCards();
      if (matches.length === 0) break;
      let pick = matches.find(c => c.id === 'KL10') || matches.find(c => c.id === 'KL02') || matches[0];
      const dIdx = contestant.deck.indexOf(pick);
      if (dIdx !== -1) {
        const removed = contestant.deck.splice(dIdx, 1)[0];
        resetCardStateForZoneChange(removed);
        contestant.graveyard.push(removed);
        pickedNames.push(removed.name);
      }
    }
    finishSummon(pickedNames);
    return;
  }

  const promptNextPick = (pickNumber) => {
    const matches = filterTheCards();
    if (matches.length === 0 || pickNumber > maxPick) {
      finishSummon(pickedNames);
      return;
    }

    const uniqueMap = new Map();
    matches.forEach(c => { if (!uniqueMap.has(c.id)) uniqueMap.set(c.id, c); });
    const options = Array.from(uniqueMap.values()).map(targetCard => ({
      label: `ส่ง "${targetCard.name}" ลงนรก`,
      color: '#dc2626',
      card: targetCard,
      onSelect: () => {
        const dIdx = contestant.deck.findIndex(c => c && c.id === targetCard.id);
        if (dIdx !== -1) {
          const removed = contestant.deck.splice(dIdx, 1)[0];
          resetCardStateForZoneChange(removed);
          contestant.graveyard.push(removed);
          pickedNames.push(removed.name);
        }
        promptNextPick(pickNumber + 1);
      }
    }));

    options.push({
      label: pickedNames.length > 0 ? '✅ พอแล้ว / จบการเลือก' : '❌ ไม่ส่งการ์ดลงนรก',
      color: '#475569',
      onSelect: () => finishSummon(pickedNames)
    });

    showChoiceModal(
      '☣️ ออโต้: THE BLIGHT',
      `เลือกการ์ดที่มีชื่อ "THE" จากกองการ์ดลงนรก (ใบที่ ${pickNumber}/${maxPick}):\nการ์ดที่เลือกลงนรกแล้ว: ${pickedNames.length > 0 ? pickedNames.join(', ') : 'ยังไม่มี'}`,
      options
    );
  };

  promptNextPick(1);
}

// 👻 THE GHOST FACE (KL06): ออโต้ เมื่อลงสนาม สุ่มทิ้งการ์ดบนมือฝั่งตรงข้าม 1 ใบ
function triggerGhostFaceSummonSkill(contestant, onDone = null) {
  const opp = (contestant === gameState.player) ? gameState.ai : gameState.player;
  if (!opp || !Array.isArray(opp.hand) || opp.hand.length === 0) {
    setLog(`👻 [ออโต้ - THE GHOST FACE] ฝ่ายตรงข้ามไม่มีการ์ดบนมือให้ทิ้ง!`);
    if (onDone) onDone();
    return;
  }
  const randIdx = Math.floor(Math.random() * opp.hand.length);
  const discarded = opp.hand.splice(randIdx, 1)[0];
  resetCardStateForZoneChange(discarded);
  opp.graveyard.push(discarded);

  showCardShowcaseBanner(
    { name: 'THE GHOST FACE', image: 'images/Killer/7.png' },
    'ออโต้ THE GHOST FACE!',
    `👻 สุ่มทิ้งการ์ดบนมืออีกฝ่าย 1 ใบ: "${discarded.name}"!`,
    '#dc2626',
    1300
  );
  setLog(`👻 [ออโต้ - THE GHOST FACE] สุ่มทิ้งการ์ดบนมือของ${opp === gameState.player ? 'คุณ' : 'ฝ่ายตรงข้าม'} 1 ใบ: "${discarded.name}" ลงนรก!`);
  checkDiscardTriggers(opp, discarded);
  renderGame();
  if (onDone) onDone();
}

// ☣️ THE BLIGHT (KL05): ออโต้ เมื่อยูนิทนี้ทำลายยูนิทฝ่ายตรงข้ามได้ สามารถทิ้งการ์ด 1 ใบ เพื่อทำลายยูนิทฝ่ายตรงข้ามที่พลังโจมตีน้อยกว่าหรือเท่ากับยูนิทนี้ 2 ใบ
function triggerBlightKillSkill(killerContestant, killerMonster, victimContestant, onDone = null) {
  if (!killerContestant || !killerMonster || !victimContestant) {
    if (onDone) onDone();
    return;
  }
  if (!Array.isArray(killerContestant.hand) || killerContestant.hand.length === 0) {
    if (onDone) onDone();
    return;
  }
  const isPlayer = (killerContestant === gameState.player);
  const blightPower = getEffectivePower(killerMonster, killerContestant);

  const eligibleTargets = victimContestant.board
    .map((m, idx) => (m && !isMonsterImmuneToEnemyEffects(m, victimContestant) && getEffectivePower(m, victimContestant) <= blightPower ? { m, slot: idx } : null))
    .filter(Boolean);

  if (eligibleTargets.length === 0) {
    if (onDone) onDone();
    return;
  }

  const doDestroyTargets = (chosenSlots) => {
    chosenSlots.forEach(slot => {
      const res = destroyBoardMonster(victimContestant, slot, false, true);
      if (res && res.destroyed) {
        setLog(`☣️ [ออโต้ - THE BLIGHT] ทำลาย "${res.monster.name}" ของฝ่ายตรงข้าม!`);
      }
    });
    renderGame();
    if (onDone) onDone();
  };

  if (!isPlayer) {
    let worstIdx = 0, minP = 999;
    killerContestant.hand.forEach((c, i) => {
      const p = (c.type === 'Monster') ? (c.power || 0) : 1;
      if (p < minP) { minP = p; worstIdx = i; }
    });
    const discarded = killerContestant.hand.splice(worstIdx, 1)[0];
    resetCardStateForZoneChange(discarded);
    killerContestant.graveyard.push(discarded);
    checkDiscardTriggers(killerContestant, discarded);
    setLog(`☣️ [AI ออโต้ - THE BLIGHT] ทิ้งการ์ด "${discarded.name}" 1 ใบ เพื่อทำลายยูนิทฝ่ายคุณ!`);

    eligibleTargets.sort((a, b) => getEffectivePower(b.m, victimContestant) - getEffectivePower(a.m, victimContestant));
    const toDestroy = eligibleTargets.slice(0, 2).map(t => t.slot);
    doDestroyTargets(toDestroy);
    return;
  }

  showChoiceModal(
    '☣️ THE BLIGHT (เมื่อทำลายยูนิทสำเร็จ)',
    `ต้องการทิ้งการ์ด 1 ใบ เพื่อทำลายยูนิทฝ่ายตรงข้ามที่พลัง <= ${blightPower} สูงสุด 2 ใบหรือไม่?`,
    [
      {
        label: `💥 ทิ้งการ์ด 1 ใบ เพื่อทำลายยูนิทอีกฝ่ายสูงสุด 2 ใบ (Power <= ${blightPower})`,
        color: '#dc2626',
        onSelect: () => {
          const discardOptions = killerContestant.hand.map((c, hIdx) => ({
            label: `ทิ้ง "${c.name}"`,
            color: '#dc2626',
            card: c,
            onSelect: () => {
              const discarded = killerContestant.hand.splice(hIdx, 1)[0];
              resetCardStateForZoneChange(discarded);
              killerContestant.graveyard.push(discarded);
              checkDiscardTriggers(killerContestant, discarded);
              setLog(`☣️ [THE BLIGHT] คุณทิ้ง "${discarded.name}" ลงนรก`);

              const currentTargets = victimContestant.board
                .map((m, idx) => (m && !isMonsterImmuneToEnemyEffects(m, victimContestant) && getEffectivePower(m, victimContestant) <= blightPower ? { m, slot: idx } : null))
                .filter(Boolean);

              if (currentTargets.length === 0) {
                renderGame();
                if (onDone) onDone();
                return;
              }

              const pickTargetFlow = (chosenSlots = []) => {
                const remain = victimContestant.board
                  .map((m, idx) => (m && !chosenSlots.includes(idx) && !isMonsterImmuneToEnemyEffects(m, victimContestant) && getEffectivePower(m, victimContestant) <= blightPower ? { m, slot: idx } : null))
                  .filter(Boolean);

                if (remain.length === 0 || chosenSlots.length === 2) {
                  if (chosenSlots.length > 0) doDestroyTargets(chosenSlots);
                  else {
                    renderGame();
                    if (onDone) onDone();
                  }
                  return;
                }

                const choices = remain.map(t => ({
                  label: `💥 ทำลาย "${t.m.name}" (Power ${getEffectivePower(t.m, victimContestant)}) ช่องที่ ${t.slot + 1}`,
                  color: '#dc2626',
                  card: t.m,
                  onSelect: () => {
                    chosenSlots.push(t.slot);
                    pickTargetFlow(chosenSlots);
                  }
                }));

                if (chosenSlots.length > 0) {
                  choices.push({
                    label: `✅ ยืนยันทำลาย ${chosenSlots.length} ใบที่เลือก`,
                    color: '#16a34a',
                    onSelect: () => doDestroyTargets(chosenSlots)
                  });
                }

                showChoiceModal(
                  `☣️ THE BLIGHT: เลือกเป้าหมายใบที่ ${chosenSlots.length + 1}/2`,
                  `เลือกยูนิทฝ่ายตรงข้ามที่พลังโจมตี <= ${blightPower} เพื่อทำลาย (เลือกแล้ว ${chosenSlots.length}/2 ใบ):`,
                  choices,
                  { previewCards: remain.map(r => r.m) }
                );
              };

              pickTargetFlow([]);
            }
          }));
          showChoiceModal('☣️ THE BLIGHT: เลือกการ์ดที่จะทิ้ง', 'เลือกการ์ดบนมือ 1 ใบเพื่อทิ้งลงนรก:', discardOptions);
        }
      },
      {
        label: '❌ ไม่ใช้สกิล',
        color: '#475569',
        onSelect: () => {
          renderGame();
          if (onDone) onDone();
        }
      }
    ]
  );
}


// 💀 ENTITY LEADER (L09): เมื่อเข้าเทิร์นนำการ์ดใบบนสุดของกองการ์ดฝั่งตรงข้าม 1 ใบลงนรก ถ้าไม่สามารถทำได้ลีดเดอร์ฝั่งตรงข้าม เสียพลังชีวิต 1 หน่วย
function triggerEntityLeaderStartTurn(contestant, onComplete = null) {
  const opp = (contestant === gameState.player) ? gameState.ai : gameState.player;
  if (!opp) {
    if (onComplete) onComplete();
    return;
  }
  showCardShowcaseBanner({ name: 'ENTITY', image: 'images/Killer/1.png' }, 'ออโต้ ENTITY เข้าสู่เทิร์น!', '💀 นำการ์ดใบบนสุดของกองฝ่ายตรงข้ามลงนรก (ถ้าไม่มี เสีย 1 HP)', '#dc2626', 1200);
  if (Array.isArray(opp.deck) && opp.deck.length > 0) {
    const milled = opp.deck.pop();
    resetCardStateForZoneChange(milled);
    opp.graveyard.push(milled);
    setLog(`💀 [ลีดเดอร์ ENTITY] เข้าสู่เทิร์น -> ส่งการ์ดใบบนสุดของกอง ${opp.name} "${milled.name}" ลงนรก!`);
    renderGame();
  } else {
    applyLeaderEffectDamage(opp, 1, `💀 [ลีดเดอร์ ENTITY] กองการ์ดของ ${opp.name} ว่างเปล่า! -> ลีดเดอร์ของ ${opp.name} เสียพลังชีวิต 1 หน่วย!`);
    renderGame();
  }
  if (onComplete) onComplete();
}

// ⚖️ THE JUDGMENT (KL01): สั่งใช้งานจากบนมือ : นำยูนิทเผ่า “ENTITY” จากนรกกลับเข้ากอง 5 ใบ จากนั้นสลับกองการ์ด เพื่ออัญเชิญยูนิทนี้
function activateJudgmentSpecialSummon(contestant, handIndex) {
  const isPlayer = (contestant === gameState.player);
  const emptySlot = contestant.board.findIndex(m => m === null);
  if (emptySlot === -1) {
    setLog('❌ สนามของคุณไม่มีช่องว่างให้อัญเชิญ!');
    return;
  }
  const card = contestant.hand[handIndex];
  if (!card) return;

  const entityUnitsInGrave = (contestant.graveyard || []).filter(c => c && c.type === 'Monster' && (hasCardTribe(c, 'ENTITY') || c.tribe === 'ENTITY' || /^KL/i.test(c.id) || /^BT02_(09|1[0-3])$/.test(c.id)));
  if (entityUnitsInGrave.length < 5) {
    setLog(`❌ ต้องมียูนิทเผ่า "ENTITY" ในนรกอย่างน้อย 5 ใบ (ปัจจุบันมี ${entityUnitsInGrave.length} ใบ)!`);
    return;
  }

  const doSummon = (chosenUnits) => {
    chosenUnits.forEach(u => {
      const gIdx = contestant.graveyard.findIndex(c => c && c.uid === u.uid);
      if (gIdx !== -1) {
        const ret = contestant.graveyard.splice(gIdx, 1)[0];
        resetCardStateForZoneChange(ret);
        contestant.deck.push(ret);
      }
    });
    contestant.deck = shuffleDeck(contestant.deck);

    const curHandIdx = contestant.hand.findIndex(c => c && c.uid === card.uid);
    if (curHandIdx === -1) return;
    const summoned = contestant.hand.splice(curHandIdx, 1)[0];
    resetCardStateForZoneChange(summoned);
    summoned.state = 'Stand';
    contestant.board[emptySlot] = summoned;

    showCardShowcaseBanner(summoned, '⚖️ THE JUDGMENT ลงสู่สนาม!', 'นำ ENTITY 5 ใบจากนรกกลับกอง -> อัญเชิญ!', '#dc2626', 1400);
    setLog(`⚖️ [THE JUDGMENT] นำยูนิทเผ่า "ENTITY" 5 ใบจากนรกกลับเข้ากองและสับกองการ์ด -> อัญเชิญ "${summoned.name}" ลงสนามช่องที่ ${emptySlot + 1} สำเร็จ!`);

    const opp = isPlayer ? gameState.ai : gameState.player;
    applyLeaderEffectDamage(opp, 2, `⚖️ [ออโต้ - THE JUDGMENT] เมื่อลงสนาม -> ลีดเดอร์ของ ${opp.name} เสียพลังชีวิต 2 หน่วย!`);
    renderGame();
    checkGameOver();
  };

  if (!isPlayer) {
    const sorted = [...entityUnitsInGrave].sort((a, b) => (a.power || 0) - (b.power || 0));
    doSummon(sorted.slice(0, 5));
  } else {
    let selected = [];
    const promptSelect = () => {
      if (selected.length === 5) {
        doSummon(selected);
        return;
      }
      const remainUnits = entityUnitsInGrave.filter(u => !selected.some(s => s.uid === u.uid));
      const choices = remainUnits.map(u => ({
        label: `🪦 นำเข้ากอง: "${u.name}" (Power ${u.power || 0})`,
        color: '#dc2626',
        card: u,
        onSelect: () => {
          selected.push(u);
          promptSelect();
        }
      }));
      choices.push({
        label: '❌ ยกเลิก (ไม่สั่งใช้งาน)',
        color: '#475569',
        onSelect: () => {}
      });
      showChoiceModal(
        `⚖️ THE JUDGMENT: เลือกการ์ดใบที่ ${selected.length + 1}/5`,
        `เลือกยูนิทเผ่า ENTITY จากนรกเพื่อนำกลับเข้ากอง (เลือกแล้ว ${selected.length}/5 ใบ):`,
        choices,
        { previewCards: remainUnits }
      );
    };
    promptSelect();
  }
}

// 👽 THE XENOMORPH (KL07): ออโต้ เมื่อลงสนาม สามารถทิ้งการ์ด 1 ใบ ลีดเดอร์ของเราได้รับพลังชีวิต 1 หน่วย
function triggerXenomorphSummonSkill(contestant, monster, onDone = null) {
  if (!contestant || !Array.isArray(contestant.hand) || contestant.hand.length === 0) {
    if (onDone) onDone();
    return;
  }
  const isPlayer = (contestant === gameState.player);
  if (isPlayer) {
    showChoiceModal(
      '👽 ออโต้: THE XENOMORPH',
      'ยูนิทนี้ลงสู่สนาม!\nคุณต้องการทิ้งการ์ดบนมือ 1 ใบ เพื่อฟื้นฟูพลังชีวิตลีดเดอร์ 1 หน่วยหรือไม่?',
      [
        {
          label: '💚 ใช้งานสกิล: ทิ้งการ์ดบนมือ 1 ใบ (+1 HP)',
          color: '#16a34a',
          onSelect: () => {
            const discardChoices = contestant.hand.map((c, hIdx) => ({
              label: `ทิ้ง "${c.name}" (${c.rarity || 'N'})`,
              color: '#dc2626',
              card: c,
              onSelect: () => {
                const discarded = contestant.hand.splice(hIdx, 1)[0];
                resetCardStateForZoneChange(discarded);
                contestant.graveyard.push(discarded);
                const oldHp = contestant.leader.hp;
                contestant.leader.hp = Math.min(contestant.leader.maxHp || 6, contestant.leader.hp + 1);
                showCardShowcaseBanner(monster, 'THE XENOMORPH!', `💚 ทิ้ง "${discarded.name}" -> ฟื้นฟู HP +1 (${oldHp} -> ${contestant.leader.hp})`, '#10b981', 1200);
                setLog(`👽 [THE XENOMORPH] ทิ้ง "${discarded.name}" -> ฟื้นฟู HP ลีดเดอร์ +1 (${oldHp} -> ${contestant.leader.hp})!`);
                if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(contestant, discarded);
                renderGame();
                if (onDone) onDone();
              }
            }));
            discardChoices.push({
              label: '❌ ยกเลิก (ไม่ทิ้งการ์ด)',
              color: '#475569',
              onSelect: () => { if (onDone) onDone(); }
            });
            showChoiceModal(
              '👽 THE XENOMORPH: เลือกการ์ดที่จะทิ้ง',
              'เลือกการ์ดบนมือ 1 ใบเพื่อส่งลงนรก และฟื้นฟูพลังชีวิตลีดเดอร์ 1 หน่วย:',
              discardChoices,
              { previewCards: [...contestant.hand] }
            );
          }
        },
        {
          label: '❌ ไม่ใช้ความสามารถ',
          color: '#475569',
          onSelect: () => { if (onDone) onDone(); }
        }
      ],
      { previewCards: [monster] }
    );
  } else {
    if (contestant.leader.hp < (contestant.leader.maxHp || 6)) {
      const worstIdx = 0;
      const discarded = contestant.hand.splice(worstIdx, 1)[0];
      resetCardStateForZoneChange(discarded);
      contestant.graveyard.push(discarded);
      contestant.leader.hp = Math.min(contestant.leader.maxHp || 6, contestant.leader.hp + 1);
      setLog(`👽 [AI THE XENOMORPH] ทิ้ง "${discarded.name}" -> ฟื้นฟู HP ลีดเดอร์ +1!`);
      if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(contestant, discarded);
      renderGame();
    }
    if (onDone) onDone();
  }
}

// 🔺 THE EXECUTIONER (KL08): ออโต้ เมื่อยูนิทนี้ลงสนามนำการ์ดใบบนสุดของกองการ์ดฝั่งตรงข้าม 1 ใบลงนรก
function triggerExecutionerSummonSkill(contestant, monster, onDone = null) {
  const opp = (contestant === gameState.player) ? gameState.ai : gameState.player;
  if (!opp || !Array.isArray(opp.deck) || opp.deck.length === 0) {
    if (onDone) onDone();
    return;
  }
  const milled = opp.deck.pop();
  resetCardStateForZoneChange(milled);
  opp.graveyard.push(milled);
  showCardShowcaseBanner(monster || { name: 'THE EXECUTIONER', image: 'images/Killer/9.png' }, '🔺 ออโต้: THE EXECUTIONER!', `ส่ง "${milled.name}" จากบนสุดกองฝ่ายตรงข้ามลงนรก!`, '#dc2626', 1200);
  setLog(`🔺 [THE EXECUTIONER] เมื่อลงสนาม -> ส่งการ์ดใบบนสุดของกอง ${opp.name} "${milled.name}" ลงนรก!`);
  renderGame();
  if (onDone) onDone();
}

// ==================== BT03 การ์ดเผ่าปีศาจ (07-11) ====================

// 😈 อซาเซล ผู้ถูกเนรเทศ (BT03_07): เมื่อลงสนาม มิติมืดรวม >= 6 -> เด้งยูนิทอีกฝ่าย 1 ใบขึ้นมือ แล้วอีกฝ่ายส่งมือ 1 ใบเข้ามิติมืด
function triggerAzazelSummonSkill(caster, onDone = null) {
  const opp = (caster === gameState.player) ? gameState.ai : gameState.player;
  const cDark = Array.isArray(caster.darkDimension) ? caster.darkDimension.length : 0;
  const oDark = Array.isArray(opp.darkDimension) ? opp.darkDimension.length : 0;
  if (cDark + oDark < 6) {
    setLog(`ℹ️ [อซาเซล ผู้ถูกเนรเทศ] การ์ดในมิติมืดรวมกันมี ${cDark + oDark} ใบ (ต้อง 6 ใบขึ้นไป)`);
    if (onDone) onDone();
    return;
  }

  const validTargets = [];
  opp.board.forEach((m, idx) => {
    if (m !== null && !isMonsterImmuneToEnemyEffects(m, opp)) {
      validTargets.push({ monster: m, slot: idx });
    }
  });

  const handleOppHandToDark = () => {
    if (!opp.hand || opp.hand.length === 0) {
      if (onDone) onDone();
      return;
    }
    if (opp === gameState.player) {
      const handChoices = opp.hand.map(c => ({
        label: `นำ "${c.name}" เข้าสู่มิติมืด`,
        color: '#8b5cf6',
        onSelect: () => {
          const actualIdx = opp.hand.findIndex(x => x.uid === c.uid);
          if (actualIdx !== -1) {
            const picked = opp.hand.splice(actualIdx, 1)[0];
            resetCardStateForZoneChange(picked);
            if (!opp.darkDimension) opp.darkDimension = [];
            opp.darkDimension.push(picked);
            setLog(`🌌 [อซาเซล ผู้ถูกเนรเทศ] คุณนำ "${picked.name}" บนมือเข้าสู่มิติมืด!`);
            renderGame();
            if (onDone) onDone();
          }
        }
      }));
      showChoiceModal(
        '🌌 ออโต้: อซาเซล ผู้ถูกเนรเทศ',
        'ผลของอซาเซล: เลือกการ์ดบนมือคุณ 1 ใบ เพื่อนำเข้าสู่มิติมืด:',
        handChoices
      );
    } else {
      const picked = (typeof isHardAI === 'function' && isHardAI())
        ? (spliceBestAIDiscard(opp) || opp.hand.pop())
        : opp.hand.pop();
      if (picked) {
        resetCardStateForZoneChange(picked);
        if (!opp.darkDimension) opp.darkDimension = [];
        opp.darkDimension.push(picked);
        setLog(`🌌 [AI อซาเซล ผู้ถูกเนรเทศ] AI นำ "${picked.name}" บนมือเข้าสู่มิติมืด!`);
      }
      renderGame();
      if (onDone) onDone();
    }
  };

  showCardShowcaseBanner({ name: 'อซาเซล ผู้ถูกเนรเทศ', image: 'images/BT/BT03/7.png' }, 'ออโต้: อซาเซล!', 'มิติมืดรวม >= 6 ใบ! บังคับเด้งยูนิทและส่งมือเข้ามิติมืด!', '#8b5cf6', 1300);

  if (validTargets.length === 0) {
    handleOppHandToDark();
    return;
  }

  if (caster === gameState.player) {
    const choices = validTargets.map(t => ({
      label: `นำ "${t.monster.name}" (ช่อง ${t.slot + 1}) กลับขึ้นมือ`,
      color: '#0284c7',
      onSelect: () => {
        const targetMonster = opp.board[t.slot];
        if (targetMonster) {
          opp.board[t.slot] = null;
          resetCardStateForZoneChange(targetMonster);
          opp.hand.push(targetMonster);
          setLog(`🌌 [อซาเซล ผู้ถูกเนรเทศ] นำ "${targetMonster.name}" ฝั่งตรงข้ามกลับขึ้นมือ!`);
          handleOppHandToDark();
        }
      }
    }));
    choices.push({
      label: 'ไม่เลือกการ์ดกลับขึ้นมือ',
      color: '#64748b',
      onSelect: () => handleOppHandToDark()
    });
    showChoiceModal(
      '🌌 ออโต้: อซาเซล ผู้ถูกเนรเทศ',
      'มิติมืดทั้งสองฝั่งรวมกัน >= 6 ใบ! เลือกการ์ดบนสนามฝั่งตรงข้าม 1 ใบกลับขึ้นมือ (จากนั้นอีกฝ่ายต้องส่งมือ 1 ใบเข้ามิติมืด):',
      choices
    );
  } else {
    validTargets.sort((a, b) => getEffectivePower(b.monster, opp) - getEffectivePower(a.monster, opp));
    const target = validTargets[0];
    opp.board[target.slot] = null;
    resetCardStateForZoneChange(target.monster);
    opp.hand.push(target.monster);
    setLog(`🌌 [AI อซาเซล ผู้ถูกเนรเทศ] นำ "${target.monster.name}" ของคุณกลับขึ้นมือ!`);
    handleOppHandToDark();
  }
}

// 😈 ลิลิธ ผู้พิทักษ์พันธสัญญา (BT03_08): สั่งใช้งาน / 1 เทิร์น : นำการ์ดจากนรกฝั่งเราไม่เกิน 1 ใบเข้ามิติมืด
function handleLilithBoardActivation(caster, slotIndex) {
  const monster = caster.board[slotIndex];
  if (!monster) return;
  if (monster.usedSkills && monster.usedSkills.lilithUsedThisTurn) {
    setLog('⚠️ "ลิลิธ" ใช้สกิลในเทิร์นนี้ไปแล้ว (ใช้ได้ 1 ครั้ง/เทิร์น)!');
    return;
  }
  const myGrave = Array.isArray(caster.graveyard) ? caster.graveyard : [];
  if (myGrave.length === 0) {
    setLog('⚠️ ไม่มีนรกให้เลือกการ์ดนำเข้ามิติมืด!');
    return;
  }
  const isAI = (caster !== gameState.player);
  if (isAI) {
    const picked = myGrave.pop();
    resetCardStateForZoneChange(picked);
    if (!caster.darkDimension) caster.darkDimension = [];
    caster.darkDimension.push(picked);
    if (!monster.usedSkills) monster.usedSkills = {};
    monster.usedSkills.lilithUsedThisTurn = true;
    showCardShowcaseBanner(monster, 'AI สั่งใช้งาน ลิลิธ!', `🌌 นำ "${picked.name}" จากนรกเข้ามิติมืด!`, '#8b5cf6', 1200);
    setLog(`🌌 [AI ลิลิธ] นำ "${picked.name}" จากนรกเข้ามิติมืด!`);
    renderGame();
    return;
  }

  const choices = myGrave.map(c => ({
    label: `นำ "${c.name}" เข้าสู่มิติมืด`,
    color: '#8b5cf6',
    onSelect: () => {
      const idx = myGrave.findIndex(x => x.uid === c.uid);
      if (idx !== -1) {
        const picked = myGrave.splice(idx, 1)[0];
        resetCardStateForZoneChange(picked);
        if (!caster.darkDimension) caster.darkDimension = [];
        caster.darkDimension.push(picked);
        if (!monster.usedSkills) monster.usedSkills = {};
        monster.usedSkills.lilithUsedThisTurn = true;
        setLog(`🌌 [ลิลิธ] นำ "${picked.name}" จากนรกเข้าสู่มิติมืดสำเร็จ!`);
        renderGame();
      }
    }
  }));
  showChoiceModal('🌌 สั่งใช้งาน: ลิลิธ ผู้พิทักษ์พันธสัญญา', 'เลือกการ์ดจากนรกของคุณ 1 ใบ เพื่อนำเข้าสู่มิติมืด:', choices, { previewCards: myGrave });
}

// 😈 แอสตารอธ ทูตแห่งขุมนรก (BT03_09): สั่งใช้งาน / 1 เทิร์น : เลือกการ์ดจากกองหรือนรกไม่เกิน 1 ใบเข้ามิติมืด แล้วจั่ว 1 ใบ
function handleAstarothBoardActivation(caster, slotIndex) {
  const monster = caster.board[slotIndex];
  if (!monster) return;
  if (monster.usedSkills && monster.usedSkills.astarothUsedThisTurn) {
    setLog('⚠️ "แอสตารอธ" ใช้สกิลในเทิร์นนี้ไปแล้ว (ใช้ได้ 1 ครั้ง/เทิร์น)!');
    return;
  }
  const myGrave = Array.isArray(caster.graveyard) ? caster.graveyard : [];
  const myDeck = Array.isArray(caster.deck) ? caster.deck : [];
  if (myGrave.length === 0 && myDeck.length === 0) {
    setLog('⚠️ ไม่มีกองการ์ดหรือนรกให้เลือก!');
    return;
  }
  const isAI = (caster !== gameState.player);
  if (isAI) {
    if (myDeck.length > 0) {
      const picked = myDeck.pop();
      resetCardStateForZoneChange(picked);
      if (!caster.darkDimension) caster.darkDimension = [];
      caster.darkDimension.push(picked);
    } else if (myGrave.length > 0) {
      const picked = myGrave.pop();
      resetCardStateForZoneChange(picked);
      if (!caster.darkDimension) caster.darkDimension = [];
      caster.darkDimension.push(picked);
    }
    if (!monster.usedSkills) monster.usedSkills = {};
    monster.usedSkills.astarothUsedThisTurn = true;
    drawCards(caster, 1);
    showCardShowcaseBanner(monster, 'AI สั่งใช้งาน แอสตารอธ!', '🌌 นำการ์ดเข้ามิติมืด และจั่ว 1 ใบ!', '#8b5cf6', 1200);
    setLog(`🌌 [AI แอสตารอธ] นำการ์ดเข้ามิติมืด 1 ใบ และจั่ว 1 ใบ!`);
    renderGame();
    return;
  }

  const zoneChoices = [];
  if (myDeck.length > 0) {
    zoneChoices.push({
      label: '📚 เลือกการ์ดจาก "กองการ์ด" เข้าสู่มิติมืด',
      color: '#0284c7',
      onSelect: () => {
        const deckChoices = myDeck.map(c => ({
          label: `นำ "${c.name}" เข้าสู่มิติมืด`,
          color: '#8b5cf6',
          onSelect: () => {
            const idx = myDeck.findIndex(x => x.uid === c.uid);
            if (idx !== -1) {
              const picked = myDeck.splice(idx, 1)[0];
              resetCardStateForZoneChange(picked);
              if (!caster.darkDimension) caster.darkDimension = [];
              caster.darkDimension.push(picked);
              caster.deck = shuffleDeck(caster.deck);
              if (!monster.usedSkills) monster.usedSkills = {};
              monster.usedSkills.astarothUsedThisTurn = true;
              drawCards(caster, 1);
              setLog(`🌌 [แอสตารอธ] นำ "${picked.name}" จากกองเข้ามิติมืด และจั่วการ์ด 1 ใบ!`);
              renderGame();
            }
          }
        }));
        showChoiceModal('🌌 แอสตารอธ: เลือกจากกองการ์ด', 'เลือกการ์ดจากกองการ์ด 1 ใบนำเข้าสู่มิติมืด:', deckChoices, { previewCards: myDeck });
      }
    });
  }
  if (myGrave.length > 0) {
    zoneChoices.push({
      label: '💀 เลือกการ์ดจาก "นรก" เข้าสู่มิติมืด',
      color: '#dc2626',
      onSelect: () => {
        const graveChoices = myGrave.map(c => ({
          label: `นำ "${c.name}" เข้าสู่มิติมืด`,
          color: '#8b5cf6',
          onSelect: () => {
            const idx = myGrave.findIndex(x => x.uid === c.uid);
            if (idx !== -1) {
              const picked = myGrave.splice(idx, 1)[0];
              resetCardStateForZoneChange(picked);
              if (!caster.darkDimension) caster.darkDimension = [];
              caster.darkDimension.push(picked);
              if (!monster.usedSkills) monster.usedSkills = {};
              monster.usedSkills.astarothUsedThisTurn = true;
              drawCards(caster, 1);
              setLog(`🌌 [แอสตารอธ] นำ "${picked.name}" จากนรกเข้ามิติมืด และจั่วการ์ด 1 ใบ!`);
              renderGame();
            }
          }
        }));
        showChoiceModal('🌌 แอสตารอธ: เลือกจากนรก', 'เลือกการ์ดจากนรก 1 ใบนำเข้าสู่มิติมืด:', graveChoices, { previewCards: myGrave });
      }
    });
  }
  showChoiceModal('🌌 สั่งใช้งาน: แอสตารอธ ทูตแห่งขุมนรก', 'เลือกโซนที่ต้องการนำการ์ดเข้าสู่มิติมืด (จากนั้นจะจั่วการ์ด 1 ใบ):', zoneChoices);
}

// 😈 แอสตารอธ ทูตแห่งขุมนรก (BT03_09): ออโต้ : เมื่อถูกทำลาย เลือกการ์ดในนรกทั้งสองฝั่งรวมกันไม่เกิน 2 ใบนำเข้ามิติมืดของแต่ละฝั่ง
function triggerAstarothDestroySkill(caster) {
  const opp = (caster === gameState.player) ? gameState.ai : gameState.player;
  const isAI = (caster !== gameState.player);
  const myGrave = Array.isArray(caster.graveyard) ? caster.graveyard : [];
  const oppGrave = Array.isArray(opp.graveyard) ? opp.graveyard : [];

  if (myGrave.length === 0 && oppGrave.length === 0) return;

  if (isAI) {
    let sentCount = 0;
    while (myGrave.length > 0 && sentCount < 2) {
      const picked = myGrave.pop();
      resetCardStateForZoneChange(picked);
      if (!caster.darkDimension) caster.darkDimension = [];
      caster.darkDimension.push(picked);
      sentCount++;
    }
    while (oppGrave.length > 0 && sentCount < 2) {
      const picked = oppGrave.pop();
      resetCardStateForZoneChange(picked);
      if (!opp.darkDimension) opp.darkDimension = [];
      opp.darkDimension.push(picked);
      sentCount++;
    }
    setLog(`🌌 [AI แอสตารอธ] เมื่อถูกทำลาย -> ส่งการ์ดจากนรกเข้ามิติมืดรวม ${sentCount} ใบ!`);
    renderGame();
    return;
  }

  let chosenCount = 0;
  const finishAstaroth = () => {
    gameState.isWaitingForChoice = false;
    renderGame();
  };
  const pickNextCard = () => {
    if (chosenCount >= 2 || (myGrave.length === 0 && oppGrave.length === 0)) {
      finishAstaroth();
      return;
    }
    const choices = [];
    myGrave.forEach(c => {
      choices.push({
        label: `[นรกเรา] นำ "${c.name}" เข้ามิติมืดเรา`,
        color: '#8b5cf6',
        onSelect: () => {
          const idx = myGrave.findIndex(x => (c.uid ? x.uid === c.uid : x === c));
          if (idx !== -1) {
            const picked = myGrave.splice(idx, 1)[0];
            resetCardStateForZoneChange(picked);
            if (!caster.darkDimension) caster.darkDimension = [];
            caster.darkDimension.push(picked);
            chosenCount++;
            setLog(`🌌 [แอสตารอธ - ถูกทำลาย] นำ "${picked.name}" จากนรกเราเข้ามิติมืด!`);
            pickNextCard();
          } else {
            finishAstaroth();
          }
        }
      });
    });
    oppGrave.forEach(c => {
      choices.push({
        label: `[นรกอีกฝ่าย] นำ "${c.name}" เข้ามิติมืดอีกฝ่าย`,
        color: '#dc2626',
        onSelect: () => {
          const idx = oppGrave.findIndex(x => (c.uid ? x.uid === c.uid : x === c));
          if (idx !== -1) {
            const picked = oppGrave.splice(idx, 1)[0];
            resetCardStateForZoneChange(picked);
            if (!opp.darkDimension) opp.darkDimension = [];
            opp.darkDimension.push(picked);
            chosenCount++;
            setLog(`🌌 [แอสตารอธ - ถูกทำลาย] นำ "${picked.name}" จากนรกอีกฝ่ายเข้ามิติมืดอีกฝ่าย!`);
            pickNextCard();
          } else {
            finishAstaroth();
          }
        }
      });
    });
    choices.push({
      label: 'หยุดเลือก (เสร็จสิ้น)',
      color: '#64748b',
      onSelect: () => finishAstaroth()
    });
    gameState.isWaitingForChoice = true;
    showChoiceModal(
      `🌌 แอสตารอธ (ถูกทำลาย): เลือกการ์ดใบที่ ${chosenCount + 1}/2`,
      'เลือกการ์ดในนรกของทั้งสองฝั่งรวมกันไม่เกิน 2 ใบ เพื่อนำเข้าสู่มิติมืด:',
      choices
    );
  };
  pickNextCard();
}

// ⛓️ โซ่ตรวนมิติมืด (BT03_11): สั่งใช้งานในนรก / 1 เทิร์น : เลือกการ์ดในนรกฝั่งเรา 1 ใบเข้ามิติมืด อีกฝ่ายจั่ว 1 ใบ
function executeBt03_11GraveSkill(contestant, card) {
  if (!contestant || contestant.bt03_11GraveUsedThisTurn || !Array.isArray(contestant.graveyard)) return;
  const eligibleGrave = contestant.graveyard.filter(c => c && c !== card && (!card.uid || c.uid !== card.uid));
  if (eligibleGrave.length === 0) return;
  const opp = (contestant === gameState.player) ? gameState.ai : gameState.player;
  const graveChoices = eligibleGrave.map(c => ({
    label: `นำ "${c.name}" เข้าสู่มิติมืด`,
    color: '#8b5cf6',
    onSelect: () => {
      const idx = contestant.graveyard.findIndex(x => (c.uid ? x.uid === c.uid : x === c));
      if (idx !== -1) {
        contestant.bt03_11GraveUsedThisTurn = true;
        const picked = contestant.graveyard.splice(idx, 1)[0];
        resetCardStateForZoneChange(picked);
        if (!contestant.darkDimension) contestant.darkDimension = [];
        contestant.darkDimension.push(picked);
        setLog(`⛓️ [โซ่ตรวนมิติมืด] สั่งใช้งานจากนรก: นำ "${picked.name}" เข้ามิติมืด -> ฝั่งตรงข้าม (${opp.name}) จั่วการ์ด 1 ใบ!`);
        drawCards(opp, 1);
        renderGame();
      }
    }
  }));
  showChoiceModal(
    '⛓️ สั่งใช้งานจากนรก: โซ่ตรวนมิติมืด',
    'เลือกการ์ดในนรกของคุณ 1 ใบ เพื่อนำเข้าสู่มิติมืด (จากนั้นอีกฝ่ายจะได้จั่ว 1 ใบ):',
    graveChoices,
    { previewCards: eligibleGrave }
  );
}

// 💀 ระบบสั่งใช้งานในนรกเมื่อลีดเดอร์เสียพลังชีวิต: THE XENOMORPH (KL07), THE EXECUTIONER (KL08), THE SLASHER (KL02)
function checkEntityGraveReviveOnLeaderDamage(damagedContestant) {
  if (!damagedContestant || !gameState) return;
  const opp = (damagedContestant === gameState.player) ? gameState.ai : gameState.player;

  // 1. THE XENOMORPH (KL07): เมื่อลีดเดอร์ของเราเสียพลังชีวิต
  if (!damagedContestant.xenomorphRevivedThisTurn && !isGraveyardSkillLockedByOpponent(damagedContestant) && Array.isArray(damagedContestant.graveyard)) {
    const xenoIdx = damagedContestant.graveyard.findIndex(c => c && (c.id === 'KL07' || (c.name && c.name.includes('THE XENOMORPH'))));
    const emptySlot = damagedContestant.board.findIndex(m => m === null);
    if (xenoIdx !== -1 && emptySlot !== -1) {
      if (damagedContestant === gameState.player) {
        showChoiceModal(
          '👽 THE XENOMORPH (ในนรก)',
          'ลีดเดอร์ของเราเสียพลังชีวิต!\nต้องการสั่งใช้งาน "THE XENOMORPH" จากนรก เพื่ออัญเชิญลงบนสนามหรือไม่?',
          [
            {
              label: '👽 อัญเชิญ THE XENOMORPH ลงสนาม!',
              color: '#dc2626',
              onSelect: () => {
                const curIdx = damagedContestant.graveyard.findIndex(c => c && (c.id === 'KL07' || (c.name && c.name.includes('THE XENOMORPH'))));
                const sSlot = damagedContestant.board.findIndex(m => m === null);
                if (curIdx === -1 || sSlot === -1 || damagedContestant.xenomorphRevivedThisTurn) return;
                damagedContestant.xenomorphRevivedThisTurn = true;
                const revived = damagedContestant.graveyard.splice(curIdx, 1)[0];
                resetCardStateForZoneChange(revived);
                revived.state = 'Stand';
                damagedContestant.board[sSlot] = revived;
                showCardShowcaseBanner(revived, 'อัญเชิญ THE XENOMORPH!', '👽 ฟื้นจากนรกเมื่อลีดเดอร์เสีย HP!', '#dc2626', 1200);
                setLog(`👽 [THE XENOMORPH - ในนรก] ลีดเดอร์เสีย HP -> อัญเชิญลงสนามช่องที่ ${sSlot + 1}!`);
                triggerXenomorphSummonSkill(damagedContestant, revived);
                renderGame();
              }
            },
            { label: 'ไม่ใช้ความสามารถ', color: '#475569', onSelect: () => {} }
          ]
        );
      } else {
        damagedContestant.xenomorphRevivedThisTurn = true;
        const revived = damagedContestant.graveyard.splice(xenoIdx, 1)[0];
        resetCardStateForZoneChange(revived);
        revived.state = 'Stand';
        damagedContestant.board[emptySlot] = revived;
        showCardShowcaseBanner(revived, 'AI อัญเชิญ THE XENOMORPH!', '👽 ฟื้นจากนรกเมื่อลีดเดอร์เสีย HP!', '#dc2626', 1200);
        setLog(`👽 [AI THE XENOMORPH - ในนรก] ลีดเดอร์เสีย HP -> อัญเชิญลงสนามช่องที่ ${emptySlot + 1}!`);
        triggerXenomorphSummonSkill(damagedContestant, revived);
        renderGame();
      }
    }
  }

  // 2. THE EXECUTIONER (KL08): เมื่อลีดเดอร์ของเราเสียพลังชีวิต
  if (!damagedContestant.executionerRevivedThisTurn && !isGraveyardSkillLockedByOpponent(damagedContestant) && Array.isArray(damagedContestant.graveyard)) {
    const execIdx = damagedContestant.graveyard.findIndex(c => c && (c.id === 'KL08' || (c.name && c.name.includes('THE EXECUTIONER'))));
    const emptySlot = damagedContestant.board.findIndex(m => m === null);
    if (execIdx !== -1 && emptySlot !== -1) {
      if (damagedContestant === gameState.player) {
        showChoiceModal(
          '🔺 THE EXECUTIONER (ในนรก)',
          'ลีดเดอร์ของเราเสียพลังชีวิต!\nต้องการสั่งใช้งาน "THE EXECUTIONER" จากนรก เพื่ออัญเชิญลงบนสนามหรือไม่?',
          [
            {
              label: '🔺 อัญเชิญ THE EXECUTIONER ลงสนาม!',
              color: '#dc2626',
              onSelect: () => {
                const curIdx = damagedContestant.graveyard.findIndex(c => c && (c.id === 'KL08' || (c.name && c.name.includes('THE EXECUTIONER'))));
                const sSlot = damagedContestant.board.findIndex(m => m === null);
                if (curIdx === -1 || sSlot === -1 || damagedContestant.executionerRevivedThisTurn) return;
                damagedContestant.executionerRevivedThisTurn = true;
                const revived = damagedContestant.graveyard.splice(curIdx, 1)[0];
                resetCardStateForZoneChange(revived);
                revived.state = 'Stand';
                damagedContestant.board[sSlot] = revived;
                showCardShowcaseBanner(revived, 'อัญเชิญ THE EXECUTIONER!', '🔺 ฟื้นจากนรกเมื่อลีดเดอร์เสีย HP!', '#dc2626', 1200);
                setLog(`🔺 [THE EXECUTIONER - ในนรก] ลีดเดอร์เสีย HP -> อัญเชิญลงสนามช่องที่ ${sSlot + 1}!`);
                triggerExecutionerSummonSkill(damagedContestant, revived);
                renderGame();
              }
            },
            { label: 'ไม่ใช้ความสามารถ', color: '#475569', onSelect: () => {} }
          ]
        );
      } else {
        damagedContestant.executionerRevivedThisTurn = true;
        const revived = damagedContestant.graveyard.splice(execIdx, 1)[0];
        resetCardStateForZoneChange(revived);
        revived.state = 'Stand';
        damagedContestant.board[emptySlot] = revived;
        showCardShowcaseBanner(revived, 'AI อัญเชิญ THE EXECUTIONER!', '🔺 ฟื้นจากนรกเมื่อลีดเดอร์เสีย HP!', '#dc2626', 1200);
        setLog(`🔺 [AI THE EXECUTIONER - ในนรก] ลีดเดอร์เสีย HP -> อัญเชิญลงสนามช่องที่ ${emptySlot + 1}!`);
        triggerExecutionerSummonSkill(damagedContestant, revived);
        renderGame();
      }
    }
  }

  // 3. THE SLASHER (KL02): เมื่อลีดเดอร์ฝั่งตรงข้ามเสียพลังชีวิต
  if (opp && !opp.slasherRevivedThisTurn && !isGraveyardSkillLockedByOpponent(opp) && Array.isArray(opp.graveyard)) {
    const slasherIdx = opp.graveyard.findIndex(c => c && (c.id === 'KL02' || (c.name && c.name.includes('THE SLASHER'))));
    const emptySlot = opp.board.findIndex(m => m === null);
    if (slasherIdx !== -1 && emptySlot !== -1) {
      if (opp === gameState.player) {
        showChoiceModal(
          '🔪 THE SLASHER (ในนรก)',
          'ลีดเดอร์ฝั่งตรงข้ามเสียพลังชีวิต!\nต้องการสั่งใช้งาน "THE SLASHER" จากนรก เพื่ออัญเชิญลงบนสนามหรือไม่?',
          [
            {
              label: '🔪 อัญเชิญ THE SLASHER ลงสนาม!',
              color: '#dc2626',
              onSelect: () => {
                const curIdx = opp.graveyard.findIndex(c => c && (c.id === 'KL02' || (c.name && c.name.includes('THE SLASHER'))));
                const sSlot = opp.board.findIndex(m => m === null);
                if (curIdx === -1 || sSlot === -1 || opp.slasherRevivedThisTurn) return;
                opp.slasherRevivedThisTurn = true;
                const revived = opp.graveyard.splice(curIdx, 1)[0];
                resetCardStateForZoneChange(revived);
                revived.state = 'Stand';
                opp.board[sSlot] = revived;
                showCardShowcaseBanner(revived, 'อัญเชิญ THE SLASHER!', '🔪 ฟื้นจากนรกเมื่อลีดเดอร์อีกฝ่ายเสีย HP!', '#dc2626', 1200);
                setLog(`🔪 [THE SLASHER - ในนรก] ลีดเดอร์อีกฝ่ายเสีย HP -> อัญเชิญลงสนามช่องที่ ${sSlot + 1}!`);
                renderGame();
              }
            },
            { label: 'ไม่ใช้ความสามารถ', color: '#475569', onSelect: () => {} }
          ]
        );
      } else {
        opp.slasherRevivedThisTurn = true;
        const revived = opp.graveyard.splice(slasherIdx, 1)[0];
        resetCardStateForZoneChange(revived);
        revived.state = 'Stand';
        opp.board[emptySlot] = revived;
        showCardShowcaseBanner(revived, 'AI อัญเชิญ THE SLASHER!', '🔪 ฟื้นจากนรกเมื่อลีดเดอร์อีกฝ่ายเสีย HP!', '#dc2626', 1200);
        setLog(`🔪 [AI THE SLASHER - ในนรก] ลีดเดอร์อีกฝ่ายเสีย HP -> อัญเชิญลงสนามช่องที่ ${emptySlot + 1}!`);
        renderGame();
      }
    }
  }
}

// 🩸 THE GHOUL (KL03): ออโต้ / 1 เทิร์น : เมื่อยูนิทนี้โจมตีสามารถทิ้งการ์ดบนมือ 1 ใบ ทำลายยูนิทฝั่งตรงข้าม 1 ใบ
function checkGhoulAttackSkill(attacker, attackingMonster, defender, onDone) {
  if (!attackingMonster || (attackingMonster.id !== 'KL03' && !(attackingMonster.name && attackingMonster.name.includes('THE GHOUL')))) {
    if (onDone) onDone(false);
    return;
  }
  if (attackingMonster.ghoulDestroyUsedThisTurn || !Array.isArray(attacker.hand) || attacker.hand.length === 0 || !defender.board.some(m => m !== null)) {
    if (onDone) onDone(false);
    return;
  }
  const isPlayer = (attacker === gameState.player);
  if (isPlayer) {
    showChoiceModal(
      '🩸 THE GHOUL: สกิลเมื่อโจมตี',
      'ต้องการทิ้งการ์ดบนมือ 1 ใบ เพื่อทำลายยูนิทฝั่งตรงข้าม 1 ใบหรือไม่?',
      [
        {
          label: '🩸 ทิ้งการ์ด 1 ใบเพื่อทำลายยูนิทฝ่ายตรงข้าม',
          color: '#dc2626',
          onSelect: () => {
            checkSparkconCancelBeforeAction(attacker, attackingMonster, () => {
              const discardChoices = attacker.hand.map((c, hIdx) => ({
                label: `ทิ้ง "${c.name}"`,
                color: '#dc2626',
                onSelect: () => {
                  const discarded = attacker.hand.splice(hIdx, 1)[0];
                  resetCardStateForZoneChange(discarded);
                  attacker.graveyard.push(discarded);
                  attackingMonster.ghoulDestroyUsedThisTurn = true;
                  if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(attacker, discarded);

                  const oppUnits = [];
                  defender.board.forEach((m, s) => {
                    if (m) {
                      oppUnits.push({
                        label: `💥 ทำลาย "${m.name}" (ช่อง ${s + 1})`,
                        color: '#dc2626',
                        onSelect: () => {
                          destroyBoardMonster(defender, s, false, true);
                          setLog(`🩸 [THE GHOUL] ทิ้ง "${discarded.name}" -> ทำลาย "${m.name}" ของฝ่ายตรงข้ามสำเร็จ!`);
                          renderGame();
                          if (onDone) onDone(false);
                        }
                      });
                    }
                  });
                  if (oppUnits.length > 0) {
                    showChoiceModal('🩸 THE GHOUL: เลือกยูนิทที่จะทำลาย', 'เลือกยูนิทฝ่ายตรงข้าม 1 ใบ:', oppUnits);
                  } else {
                    if (onDone) onDone(false);
                  }
                }
              }));
              showChoiceModal('🩸 THE GHOUL: เลือกการ์ดที่จะทิ้ง', 'เลือกการ์ด 1 ใบจากมือเพื่อทิ้ง:', discardChoices);
            }, () => {
              if (onDone) onDone(true);
            });
          }
        },
        {
          label: 'ไม่ใช้ความสามารถ',
          color: '#475569',
          onSelect: () => { if (onDone) onDone(false); }
        }
      ]
    );
  } else {
    let bestSlot = -1, maxP = -1;
    defender.board.forEach((m, s) => {
      if (m && m.id !== 'NM05' && !isMonsterImmuneToEnemyEffects(m, defender)) {
        const p = getEffectivePower(m, defender);
        if (p > maxP) { maxP = p; bestSlot = s; }
      }
    });
    if (bestSlot !== -1 && attacker.hand.length > 0) {
      checkSparkconCancelBeforeAction(attacker, attackingMonster, () => {
        if (attacker.hand.length === 0) {
          if (onDone) onDone(false);
          return;
        }
        attackingMonster.ghoulDestroyUsedThisTurn = true;
        const discarded = (typeof isHardAI === 'function' && isHardAI())
          ? (spliceBestAIDiscard(attacker) || attacker.hand.shift())
          : attacker.hand.shift();
        resetCardStateForZoneChange(discarded);
        attacker.graveyard.push(discarded);
        if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(attacker, discarded);
        const victim = defender.board[bestSlot];
        destroyBoardMonster(defender, bestSlot, false, true);
        setLog(`🩸 [AI THE GHOUL] ทิ้ง "${discarded.name}" -> ทำลาย "${victim ? victim.name : 'ยูนิท'}" ช่องที่ ${bestSlot + 1}!`);
        renderGame();
        if (onDone) onDone(false);
      }, () => {
        if (onDone) onDone(true);
      });
      return;
    }
    if (onDone) onDone(false);
  }
}

/* ============================================================================
   หมวดที่ 4: ระบบประมวลผลความสามารถแบบบล็อก (MODULAR CARD EFFECT ENGINE)
   รองรับการตรวจเงื่อนไข, การจ่าย Cost, การเลือกเป้าหมาย และการต่อหลายบล็อกในการ์ดใบเดียว
   ============================================================================ */
const EffectEngine = {
  // 1. ตรวจสอบเงื่อนไขและคอสต์ก่อนเริ่มใช้งานความสามารถ
  canActivateEffect(effectDef, context) {
    const { caster, opponent, sourceCard } = context;

    // ตรวจสอบการถูกใบ้โดย "ผู้บัญชาการ เอล่า" (BT01_08) หรือ "THE LICH" (BT02_10) (ยกเว้นมี THE UNKNOWN KL10 ในนรกคุ้มกัน)
    const isUnknownProtected = isUnknownProtectingAbilities(caster);
    const isLichSilencing = !isUnknownProtected && opponent && Array.isArray(opponent.board) && opponent.board.some(m => m && m.id === 'BT02_10') && (Array.isArray(opponent.hand) ? opponent.hand.length : 0) > (Array.isArray(caster && caster.hand) ? caster.hand.length : 0);
    if (!isUnknownProtected && sourceCard && sourceCard.type === 'Monster' && opponent && Array.isArray(opponent.board) && (opponent.board.some(m => m && m.id === 'BT01_08') || isLichSilencing)) {
      if (Array.isArray(caster.board) && caster.board.some(m => m && m.uid === sourceCard.uid)) {
        return { ok: false, reason: isLichSilencing ? 'ความสามารถของการ์ดบนสนามไม่ทำงาน เนื่องจากอีกฝ่ายมี "THE LICH" บนสนามและการ์ดบนมือมากกว่า!' : 'ความสามารถของการ์ดบนสนามไม่ทำงาน เนื่องจากอีกฝ่ายมี "ผู้บัญชาการ เอล่า" บนสนาม!' };
      }
    }

    if (sourceCard && sourceCard.isSilencedUntilEndOfTurn) {
      return { ok: false, reason: `"${sourceCard.name}" ถูกยกเลิกความสามารถจนจบเทิร์น!` };
    }

    if (effectDef.oncePerTurn && sourceCard) {
      if (sourceCard.type === 'Leader' && sourceCard.abilityUsedThisTurn) {
        return { ok: false, reason: `${sourceCard.name} ใช้ความสามารถไปแล้วในเทิร์นนี้!` };
      }
      if (sourceCard.usedSkills && sourceCard.usedSkills[effectDef.id]) {
        return { ok: false, reason: `"${sourceCard.name}" ใช้ความสามารถนี้ไปแล้วในเทิร์นนี้!` };
      }
    }

    // ตรวจสอบ Condition
    if (effectDef.condition) {
      const cond = effectDef.condition;
      if (cond.type === 'ALLY_ON_BOARD' && !caster.board.some(m => m !== null && m.id === cond.cardId)) {
        const partnerTemplate = CARD_DATABASE.find(c => c.id === cond.cardId);
        return { ok: false, reason: `ต้องมี "${partnerTemplate ? partnerTemplate.name : cond.cardId}" อยู่บนสนามฝั่งเรา!` };
      }
      if (cond.type === 'MIN_TRIBE_COUNT') {
        const cnt = caster.board.filter(m => m !== null && hasCardTribe(m, cond.tribe)).length;
        if (cnt < cond.count) {
          return { ok: false, reason: `ต้องมียูนิทเผ่า "${cond.tribe}" บนสนามอย่างน้อย ${cond.count} ใบ!` };
        }
      }
      if (cond.type === 'MIN_NAME_COUNT') {
        const cnt = caster.board.filter(m => m !== null && hasCardName(m, cond.nameKeyword)).length;
        if (cnt < cond.count) {
          return { ok: false, reason: `ต้องมียูนิทที่มีคำว่า "${cond.nameKeyword}" บนสนามอย่างน้อย ${cond.count} ใบ!` };
        }
      }
    }

    // ตรวจสอบ Costs
    if (Array.isArray(effectDef.costs)) {
      for (const cost of effectDef.costs) {
        if (cost.type === 'DISCARD_HAND') {
          const availableHand = caster.hand.filter((_, idx) => idx !== context.excludeHandIndex);
          if (availableHand.length < (cost.count || 1)) {
            return { ok: false, reason: `ต้องมีการ์ดใบอื่นบนมืออย่างน้อย ${cost.count || 1} ใบเพื่อใช้ทิ้ง!` };
          }
        }
        if (cost.type === 'REST_ALLY') {
          const standAllies = caster.board.filter(m => m !== null && m.state === 'Stand');
          if (standAllies.length < (cost.count || 1)) {
            return { ok: false, reason: `ต้องมียูนิทฝั่งเราที่อยู่ในสถานะ Stand อย่างน้อย ${cost.count || 1} ใบ!` };
          }
        }
        if (cost.type === 'REST_SELF') {
          if (!sourceCard || sourceCard.state !== 'Stand') {
            return { ok: false, reason: `"${sourceCard ? sourceCard.name : 'ยูนิต'}" ต้องอยู่ในสถานะ Stand!` };
          }
        }
        if (cost.type === 'REDUCE_SELF_POWER') {
          if (!sourceCard || getEffectivePower(sourceCard, caster) < (cost.amount || 1)) {
            return { ok: false, reason: `พลังของ "${sourceCard.name}" น้อยกว่า ${cost.amount} จึงไม่สามารถลดพลังเพื่อใช้สกิลได้!` };
          }
        }
      }
    }

    // ตรวจสอบความพร้อมของเป้าหมายในบล็อกหลัก (สำหรับการ์ดเวทมนตร์และสกิลกดใช้)
    if (effectDef.trigger === 'CAST_SPELL' || effectDef.trigger === 'ACTIVATE_MAIN' || effectDef.trigger === 'ACTIVATE_LEADER') {
      for (const step of (effectDef.steps || [])) {
        if (step.block === 'DESTROY_UNIT' && step.target === 'OPPONENT' && !opponent.board.some(m => m !== null)) {
          return { ok: false, reason: 'ฝ่ายตรงข้ามไม่มีมอนสเตอร์บนสนามให้ทำลาย!' };
        }
        if (step.block === 'REDUCE_POWER' && step.target === 'ALL_ENEMIES' && !opponent.board.some(m => m !== null)) {
          return { ok: false, reason: 'ฝ่ายตรงข้ามไม่มีมอนสเตอร์บนสนาม!' };
        }
        if (step.block === 'BOUNCE_UNIT' && step.target === 'OPPONENT' && !opponent.board.some(m => m !== null)) {
          return { ok: false, reason: 'ฝ่ายตรงข้ามไม่มีมอนสเตอร์บนสนามให้ส่งกลับขึ้นมือ!' };
        }
        if (step.block === 'ADD_POWER' && (step.target === 'ALLY' || step.target === 'ALL_ALLIES')) {
          const matchingAllies = caster.board.filter(m =>
            m !== null &&
            (!step.filterTribe || hasCardTribe(m, step.filterTribe)) &&
            (!step.filterName || hasCardName(m, step.filterName))
          );
          if (matchingAllies.length === 0) {
            return { ok: false, reason: `ไม่มียูนิท${step.filterTribe ? `เผ่า "${step.filterTribe}"` : ''}บนสนามฝั่งเราให้เพิ่มพลัง!` };
          }
        }
        if (step.block === 'GRANT_STATUS' && !caster.board.some(m => m !== null)) {
          return { ok: false, reason: 'ไม่มียูนิทบนสนามฝั่งเราให้มอบความสามารถพิเศษ!' };
        }
        if (step.block === 'RECOVER_FROM_GRAVE') {
          const matches = this.filterCards(caster.graveyard, step);
          if (matches.length === 0) return { ok: false, reason: 'ไม่มีการ์ดที่ตรงเงื่อนไขอยู่ในกองนรก!' };
        }
        if (step.block === 'SEARCH_DECK_OR_GRAVE') {
          if (!step.optional && step.minCount !== 0) {
            const inDeck = this.filterCards(caster.deck, step).length > 0;
            const inGrave = this.filterCards(caster.graveyard, step).length > 0;
            const canDiscardFromHand = Array.isArray(effectDef.costs) &&
              effectDef.costs.some(c => c.type === 'DISCARD_HAND') &&
              this.filterCards(caster.hand, step).length > 0;
            if (!inDeck && !inGrave && !canDiscardFromHand) {
              return { ok: false, reason: 'ไม่มีการ์ดเป้าหมายอยู่ในกองการ์ดหรือกองนรกเลย!' };
            }
          }
        }
        if (step.block === 'SEARCH_DECK') {
          const inDeck = this.filterCards(caster.deck, step).length > 0;
          if (!inDeck) return { ok: false, reason: 'ไม่มีการ์ดที่ตรงเงื่อนไขอยู่ในกองการ์ดเลย!' };
        }
        if (step.block === 'MILL_DECK') {
          const targetSide = step.side === 'OPPONENT' ? opponent : caster;
          if (targetSide.deck.length === 0) {
            return { ok: false, reason: `กองการ์ดของ${step.side === 'OPPONENT' ? 'ฝ่ายตรงข้าม' : 'คุณ'}หมดแล้ว!` };
          }
        }
        if (step.block === 'CARPET_BOMB_COMPOSITE') {
          const hasSoldier = caster.board.some(m => m !== null && (m.id === 'NM02' || m.id === 'NM03' || m.id === 'NM04'));
          if (!hasSoldier) return { ok: false, reason: 'ไม่มี ทหารเกณฑ์เหนือ, ทหารพรานเหนือ หรือ ทหารหลวงเหนือ บนสนามของคุณเลย!' };
        }
        if (step.block === 'LEVIATHAN_MARK_TARGET') {
          const hasPwr2Enemy = opponent.board.some(m => m !== null && getEffectivePower(m, opponent) === 2);
          if (!hasPwr2Enemy) return { ok: false, reason: 'ฝ่ายตรงข้ามไม่มียูนิทที่มีพลังโจมตี 2 หน่วยบนสนาม!' };
        }
        if (step.block === 'SATAN_WRATH_EFFECT') {
          if (caster.satanOncePerGameUsed) return { ok: false, reason: 'ความสามารถของ "ซาตาน บาปโทสะ" สั่งใช้ได้เพียง 1 ครั้งต่อเกมเท่านั้น!' };
          if (caster.leader.hp !== 1) return { ok: false, reason: `ต้องมีเลือดลีดเดอร์เหลือ 1 หน่วยเท่านั้น! (ปัจจุบัน: ${caster.leader.hp} หน่วย)` };
          if (caster.hand.length < 5) return { ok: false, reason: `ต้องมีการ์ดบนมืออย่างน้อย 5 ใบเพื่อใช้ทิ้ง! (ปัจจุบันมี ${caster.hand.length} ใบ)` };
        }
        if (step.block === 'BEELZEBUB_GLUTTONY_SKILL') {
          if (caster.graveyard.length < 2) return { ok: false, reason: `ต้องมีการ์ดในดรอป (นรก) อย่างน้อย 2 ใบ! (ปัจจุบันมี ${caster.graveyard.length} ใบ)` };
        }
        if (step.block === 'NUEA_CLIP_FREE_CAST') {
          const normalSpellsInHand = caster.hand
            .map((c, idx) => ({ card: c, idx }))
            .filter(item => item.card && item.card.type === 'NormalSpell');
          if (normalSpellsInHand.length === 0) {
            return { ok: false, reason: 'ไม่มีการ์ดเวทมนตร์ปกติ (NormalSpell) บนมือให้สั่งใช้งาน!' };
          }
          const anyReadySpell = normalSpellsInHand.some(item => {
            const spEff = (item.card.effects || []).find(e => e.trigger === 'CAST_SPELL');
            if (!spEff) return false;
            return this.canActivateEffect(spEff, {
              caster,
              opponent,
              sourceCard: item.card,
              spellHandIndex: item.idx,
              excludeHandIndex: item.idx,
              isAI: context.isAI
            }).ok;
          });
          if (!anyReadySpell) {
            return { ok: false, reason: 'การ์ดเวทมนตร์ปกติบนมือยังไม่ครบเงื่อนไขในการสั่งใช้งาน!' };
          }
        }
        if (step.block === 'DEAN_DRAW2_DISCARD1') {
          if (caster.deck.length === 0) return { ok: false, reason: 'กองการ์ดของคุณหมดแล้ว!' };
        }
        if (step.block === 'CRAZY_WAR_SEARCH_PAIR') {
          const hasOatOrBank = [...caster.deck, ...caster.graveyard].some(c => c && (c.id === 'OM01' || c.id === 'OM02'));
          if (!hasOatOrBank) return { ok: false, reason: 'ไม่มี "ไอโอ๊ตบ้าการ์ตูน" หรือ "ไอแบงค์บ้าเกม" อยู่ในกองหรือนรกเลย!' };
        }
        if (step.block === 'RECYCLE_GRAVE_DRAW') {
          const minGrave = step.minGrave || 5;
          const excludeUid = sourceCard ? sourceCard.uid : null;
          const currentGraveCount = Array.isArray(caster.graveyard)
            ? caster.graveyard.filter(c => c && (!excludeUid || String(c.uid) !== String(excludeUid))).length
            : 0;
          if (currentGraveCount < minGrave) {
            return { ok: false, reason: `ต้องมีการ์ดในนรกอย่างน้อย ${minGrave} ใบก่อน (ปัจจุบันมี ${currentGraveCount} ใบ)!` };
          }
        }
      }
    }

    return { ok: true };
  },

  filterCards(cardArray, filterSpec) {
    if (!Array.isArray(cardArray)) return [];
    return cardArray.filter(c => {
      if (!c) return false;
      if (filterSpec.cardId && c.id !== filterSpec.cardId) return false;
      if (filterSpec.filterTribe && !hasCardTribe(c, filterSpec.filterTribe)) return false;
      if (filterSpec.filterName && !hasCardName(c, filterSpec.filterName)) return false;
      if (filterSpec.filterType === 'SPELL' && !isSpellCard(c)) return false;
      if (filterSpec.filterType === 'MONSTER' && c.type !== 'Monster') return false;
      return true;
    });
  },

  // เรียกใช้เอฟเฟกต์ตาม Trigger โดยดึง sourceCard จาก context
  runEffectsForTrigger(triggerType, context, onAllDone = null) {
    if (context && context.sourceCard) {
      return this.triggerCardEffects(context.sourceCard, triggerType, context, onAllDone);
    }
    if (onAllDone) onAllDone();
    return false;
  },

  // 2. เรียกใช้เอฟเฟกต์ทั้งหมดของการ์ดที่ตรงกับ Trigger (เช่น ON_SUMMON, ON_DESTROY, ON_KILL_UNIT, ON_HIT_LEADER, ON_INTERCEPT)
  triggerCardEffects(card, triggerType, context, onAllDone = null) {
    if (!card) {
      if (onAllDone) onAllDone();
      return false;
    }
    const opp = context && context.opponent;
    const isUnknownProtected = isUnknownProtectingAbilities(context && context.caster);
    const isLichSilencing = !isUnknownProtected && opp && Array.isArray(opp.board) && opp.board.some(m => m && m.id === 'BT02_10') && (Array.isArray(opp.hand) ? opp.hand.length : 0) > (Array.isArray(context.caster && context.caster.hand) ? context.caster.hand.length : 0);
    if (!isUnknownProtected && card.type === 'Monster' && opp && Array.isArray(opp.board) && (opp.board.some(m => m && m.id === 'BT01_08') || isLichSilencing)) {
      if (['ON_SUMMON', 'ON_SUMMON_BY_EFFECT', 'ON_KILL_UNIT', 'ON_HIT_LEADER', 'ON_INTERCEPT'].includes(triggerType)) {
        if (onAllDone) onAllDone();
        return false;
      }
    }
    const isEffectSummon = context ? (context.isEffectSummon || !context.isNormalSummon) : false;

    // Fallback สำหรับเบเบ้หากไม่มี effects array
    if (triggerType === 'ON_SUMMON' && isEffectSummon && (card.id === 'MD06' || card.ability === 'BEBE_SUMMON_DRAW') && (!Array.isArray(card.effects) || card.effects.length === 0)) {
      drawCards(context.caster, 1);
      setLog(`🧀 [ออโต้ - เบเบ้] ลงสนามด้วยความสามารถการ์ด -> จั่วการ์ด 1 ใบ!`);
      if (onAllDone) onAllDone();
      return true;
    }

    // อซาเซล ผู้ถูกเนรเทศ (BT03_07): กรณีลงสนามด้วยความสามารถการ์ด
    if (triggerType === 'ON_SUMMON' && isEffectSummon && card.id === 'BT03_07') {
      checkSparkconCancelBeforeAction(context.caster, card, () => triggerAzazelSummonSkill(context.caster, onAllDone), onAllDone);
      return true;
    }


    if (!Array.isArray(card.effects)) {
      if (onAllDone) onAllDone();
      return false;
    }
    const matchingEffects = card.effects.filter(e => {
      if (e.trigger === triggerType) return true;
      if (triggerType === 'ON_SUMMON' && e.trigger === 'ON_SUMMON_BY_EFFECT' && isEffectSummon) return true;
      return false;
    }).filter(e => {
      if (e.oncePerTurn && card.usedSkills && card.usedSkills[e.id]) return false;
      return true;
    });
    if (matchingEffects.length === 0) {
      if (onAllDone) onAllDone();
      return false;
    }

    let idx = 0;
    const runNextEffect = () => {
      if (idx >= matchingEffects.length) {
        if (onAllDone) onAllDone();
        return;
      }
      const eff = matchingEffects[idx++];
      this.activateSpecificEffect(eff, { ...context, sourceCard: card }, runNextEffect);
    };
    runNextEffect();
    return true;
  },

  // 3. เริ่มต้นรัน Effect 1 ชุด (จ่าย Cost ตามลำดับ -> รัน Steps ตามลำดับ)
  activateSpecificEffect(effectDef, context, onComplete = null) {
    const costQueue = Array.isArray(effectDef.costs) ? [...effectDef.costs] : [];
    const stepQueue = Array.isArray(effectDef.steps) ? [...effectDef.steps] : [];

    const markSkillUsedAndRunSteps = () => {
      const { caster, sourceCard, spellHandIndex } = context;
      if (effectDef.oncePerTurn && sourceCard) {
        if (sourceCard.type === 'Leader') sourceCard.abilityUsedThisTurn = true;
        else {
          if (!sourceCard.usedSkills) sourceCard.usedSkills = {};
          sourceCard.usedSkills[effectDef.id] = true;
        }
      }

      if (!caster.castingZone) caster.castingZone = [];

      // หากเป็นการร่ายการ์ดเวทมนตร์จากมือ นำการ์ดเข้าสู่ castingZone (โซนร่ายเวทที่มองไม่เห็นบนสนาม)
      if (effectDef.trigger === 'CAST_SPELL' && spellHandIndex !== undefined && spellHandIndex !== null) {
        let currentSpellIdx = -1;
        if (sourceCard && sourceCard.uid) {
          currentSpellIdx = caster.hand.findIndex(c => c && c.uid === sourceCard.uid);
        }
        if (currentSpellIdx === -1 && sourceCard) {
          currentSpellIdx = caster.hand.indexOf(sourceCard);
        }
        if (currentSpellIdx === -1 && typeof spellHandIndex === 'number' && spellHandIndex >= 0 && spellHandIndex < caster.hand.length) {
          currentSpellIdx = spellHandIndex;
        }
        if (currentSpellIdx !== -1) {
          const castCard = caster.hand.splice(currentSpellIdx, 1)[0];
          caster.spellQuota.normalUsed += 1;
          resetCardStateForZoneChange(castCard);
          caster.castingZone.push(castCard);
        } else if (sourceCard) {
          resetCardStateForZoneChange(sourceCard);
          caster.castingZone.push(sourceCard);
        }

        // ป้องกันการ์ดที่กำลังร่ายตกค้างอยู่ในนรก (Graveyard)
        if (sourceCard && Array.isArray(caster.graveyard)) {
          const gIdx = caster.graveyard.findIndex(c => c && (c === sourceCard || (sourceCard.uid && c.uid === sourceCard.uid)));
          if (gIdx !== -1) {
            caster.graveyard.splice(gIdx, 1);
          }
        }
      }

      if (sourceCard) {
        const isPlayerCaster = (caster === gameState.player || !caster || caster.ownerPrefix === 'P1');
        const sidePrefix = isPlayerCaster ? 'ฝั่งเรา' : 'คู่แข่ง';
        let bannerTitle = '';
        let bannerColor = isPlayerCaster ? '#06b6d4' : '#ef4444';
        let isSpell = false;

        if (effectDef.trigger === 'CAST_SPELL' || sourceCard.type === 'NSpell' || sourceCard.type === 'NormalSpell' || sourceCard.type === 'RSpell' || sourceCard.type === 'ReactionSpell') {
          isSpell = true;
          if (typeof triggerHimekoSpellBuff === 'function') triggerHimekoSpellBuff(caster);
          const isR = sourceCard.type === 'RSpell' || sourceCard.type === 'ReactionSpell' || effectDef.isReaction;
          bannerTitle = isR ? `⚡ เวทรีแอค (${sidePrefix})` : `✨ ร่ายเวทมนตร์ (${sidePrefix})`;
          bannerColor = isR ? '#ec4899' : '#38bdf8';
        } else if (effectDef.trigger === 'ACTIVATE_LEADER' || sourceCard.type === 'Leader') {
          bannerTitle = `👑 สกิลลีดเดอร์ (${sidePrefix})`;
          bannerColor = isPlayerCaster ? '#f59e0b' : '#f43f5e';
        } else if (effectDef.trigger === 'ACTIVATE_MAIN') {
          bannerTitle = `⚡ สกิลยูนิต (${sidePrefix})`;
          bannerColor = isPlayerCaster ? '#06b6d4' : '#ef4444';
        } else if (effectDef.trigger === 'ON_SUMMON' || effectDef.trigger === 'ON_SUMMON_BY_EFFECT') {
          bannerTitle = `🌟 สกิลเมื่อลงสนาม (${sidePrefix})`;
          bannerColor = isPlayerCaster ? '#10b981' : '#a855f7';
        } else if (effectDef.trigger === 'ON_BATTLE_DESTROY' || effectDef.trigger === 'ON_KILL_UNIT') {
          bannerTitle = `💥 สกิลทำลายยูนิต (${sidePrefix})`;
          bannerColor = isPlayerCaster ? '#f97316' : '#dc2626';
        } else if (effectDef.trigger === 'ON_DESTROY') {
          bannerTitle = `☠️ สกิลเมื่อถูกทำลาย (${sidePrefix})`;
          bannerColor = '#8b5cf6';
        } else if (effectDef.trigger === 'ON_INTERCEPT') {
          bannerTitle = `🛡️ สกิลสกัดกั้น (${sidePrefix})`;
          bannerColor = '#3b82f6';
        } else if (effectDef.trigger === 'ACTIVATE_GRAVE') {
          bannerTitle = `🪦 สกิลสั่งใช้จากนรก (${sidePrefix})`;
          bannerColor = '#9333ea';
        } else {
          bannerTitle = `⚡ สกิลทำงาน (${sidePrefix})`;
        }

        const effHint = getEffectTriggerHint(effectDef);
        const rawBannerDesc = (effectDef.label || sourceCard.desc || '').trim();
        const bannerDesc = (!effectDef.label && window.BOFCardText && typeof window.BOFCardText.filterTriggeredAbility === 'function' && rawBannerDesc)
          ? window.BOFCardText.filterTriggeredAbility(rawBannerDesc, effHint.context, effHint.kwCls).trim()
          : rawBannerDesc;
        if (typeof showCardShowcaseBanner === 'function') {
          showCardShowcaseBanner(sourceCard, bannerTitle, bannerDesc, bannerColor, 1400);
        }
        if (isSpell && window.BOF_AUDIO && typeof window.BOF_AUDIO.playSpell === 'function') {
          window.BOF_AUDIO.playSpell();
        } else if (window.BOF_AUDIO && typeof window.BOF_AUDIO.playSkill === 'function') {
          window.BOF_AUDIO.playSkill();
        }
        setLog(`⚡ [${bannerTitle}] ${sourceCard.name}: ${bannerDesc}`);
      }

      fxSkillActivated(sourceCard, caster);
      this.runStepQueue(stepQueue, context, () => {
        // เมื่อการร่ายเวทมนตร์เสร็จสิ้นทั้งหมด นำการ์ดทั้งหมดใน castingZone ย้ายลงนรก (Graveyard)
        flushCastingZone(caster);
        renderGame();
        if (onComplete) onComplete();
      });
    };

    const sparkActionHint = getEffectTriggerHint(effectDef);
    if (context.sourceCard?.type !== 'Leader' && (effectDef.trigger === 'CAST_SPELL' || effectDef.trigger === 'ACTIVATE_MAIN' || effectDef.trigger === 'ON_SUMMON' || effectDef.trigger === 'ON_SUMMON_BY_EFFECT' || effectDef.trigger === 'ON_KILL_UNIT' || effectDef.trigger === 'ON_HIT_LEADER' || effectDef.trigger === 'ON_INTERCEPT' || effectDef.trigger === 'ON_DESTROY' || effectDef.trigger === 'ON_BATTLE_DESTROY' || effectDef.trigger === 'ACTIVATE_GRAVE')) {
      if (context.caster !== gameState.player) {
        checkSparkconCancelBeforeAction(context.caster, context.sourceCard, () => {
          this.runCostQueue(costQueue, context, markSkillUsedAndRunSteps);
        }, () => {
          if (onComplete) onComplete();
        }, sparkActionHint);
        return;
      }
      if (effectDef.trigger !== 'CAST_SPELL' && !(effectDef.trigger === 'ACTIVATE_MAIN' && Array.isArray(context.sourceCard?.effects) && context.sourceCard.effects.filter(e => e.trigger === 'ACTIVATE_MAIN').length === 1)) {
        checkSparkconCancelBeforeAction(context.caster, context.sourceCard, () => {
          this.runCostQueue(costQueue, context, markSkillUsedAndRunSteps);
        }, () => {
          if (onComplete) onComplete();
        }, sparkActionHint);
        return;
      }
    }

    this.runCostQueue(costQueue, context, markSkillUsedAndRunSteps);
  },

  // 4. ประมวลผลคิวการจ่าย Cost
  runCostQueue(costQueue, context, onCostsPaid) {
    if (!costQueue || costQueue.length === 0) {
      onCostsPaid();
      return;
    }
    const cost = costQueue.shift();
    const { caster, opponent, sourceCard, isAI } = context;

    if (cost.type === 'REST_SELF') {
      if (sourceCard) {
        sourceCard.state = 'Rest';
        checkTokoyaRestByEffect(sourceCard, caster);
      }
      this.runCostQueue(costQueue, context, onCostsPaid);
      return;
    }

    if (cost.type === 'REDUCE_SELF_POWER') {
      if (sourceCard) sourceCard.permPowerMod -= (cost.amount || 1);
      this.runCostQueue(costQueue, context, onCostsPaid);
      return;
    }

    if (cost.type === 'DISCARD_HAND') {
      const count = cost.count || 1;
      const isFromOnami = (sourceCard && sourceCard.id === 'DM01') || !!cost.triggerDiscardSkill;
      if (isAI) {
        for (let i = 0; i < count && caster.hand.length > 0; i++) {
          const d = (typeof isHardAI === 'function' && isHardAI())
            ? spliceBestAIDiscard(caster, { isFromOnami, excludeUid: sourceCard ? sourceCard.uid : null })
            : caster.hand.pop();
          if (!d) break;
          resetCardStateForZoneChange(d);
          caster.graveyard.push(d);
          if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(caster, d);
          if (isFromOnami && d.id === 'DM05' && opponent.hand.length > 0) {
            if (typeof showCardShowcaseBanner === 'function') {
              showCardShowcaseBanner(d, 'สกิลซึรุรุทำงาน!', '🍬 ถูกทิ้งจากสกิลโอนามิ -> บังคับอีกฝ่ายเลือกทิ้งมือ 1 ใบ!', '#a855f7', 1300);
            }
            promptOpponentDiscard(opponent, 1, '🍬 ซึรุรุถูกทิ้งจากสกิลโอนามิ: เลือกทิ้งการ์ดบนมือ 1 ใบ');
          }
        }
        this.runCostQueue(costQueue, context, onCostsPaid);
        return;
      }

      gameState.pendingAction = {
        type: 'MODULAR_SELECT_TARGET',
        targetZone: 'PLAYER_HAND',
        remainingCount: count,
        excludeHandUid: sourceCard ? sourceCard.uid : null,
        promptText: `👉 [${sourceCard ? sourceCard.name : 'จ่าย Cost'}] คลิกเลือกการ์ดบนมือของคุณ ${count} ใบเพื่อทิ้งลงนรก`,
        onSelectHand: (handIdx) => {
          const discarded = caster.hand.splice(handIdx, 1)[0];
          resetCardStateForZoneChange(discarded);
          caster.graveyard.push(discarded);
          setLog(`🗑️ ทิ้ง "${discarded.name}" จากมือลงนรก`);
          if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(caster, discarded);

          if (isFromOnami && discarded.id === 'DM05' && opponent.hand.length > 0) {
            if (typeof showCardShowcaseBanner === 'function') {
              showCardShowcaseBanner(discarded, 'สกิลซึรุรุทำงาน!', '🍬 ถูกทิ้งจากสกิลโอนามิ -> บังคับอีกฝ่ายเลือกทิ้งมือ 1 ใบ!', '#a855f7', 1300);
            }
            promptOpponentDiscard(opponent, 1, '🍬 ซึรุรุถูกทิ้งจากสกิลโอนามิ: เลือกทิ้งการ์ดบนมือ 1 ใบ');
          }
        },
        onAllSelected: () => this.runCostQueue(costQueue, context, onCostsPaid)
      };
      setLog(gameState.pendingAction.promptText);
      renderGame();
      return;
    }

    if (cost.type === 'REST_ALLY') {
      const count = cost.count || 1;
      if (isAI) {
        let rested = 0;
        const standList = caster.board
          .map((m, idx) => (m && m.state === 'Stand' ? { m, idx } : null))
          .filter(Boolean);
        if (typeof isHardAI === 'function' && isHardAI()) {
          // ระดับ HARD: เลือก Rest โทโคยาจิต (BT01_02) ก่อนเพราะจะลุกขึ้น Stand ฟรีและได้พลัง +1 หรือตัวที่พลังต่ำสุด
          standList.sort((a, b) => {
            const aToko = (a.m.id === 'BT01_02' && !a.m.tokoyaRestUsedThisTurn) ? -100 : getEffectivePower(a.m, caster);
            const bToko = (b.m.id === 'BT01_02' && !b.m.tokoyaRestUsedThisTurn) ? -100 : getEffectivePower(b.m, caster);
            return aToko - bToko;
          });
        }
        standList.forEach(item => {
          if (rested < count && item.m.state === 'Stand') {
            item.m.state = 'Rest';
            checkTokoyaRestByEffect(item.m, caster);
            rested++;
          }
        });
        this.runCostQueue(costQueue, context, onCostsPaid);
        return;
      }

      const selectedSlots = [];
      gameState.pendingAction = {
        type: 'MODULAR_SELECT_TARGET',
        targetZone: 'PLAYER_BOARD',
        requireStand: true,
        remainingCount: count,
        selectedSlots,
        promptText: `👉 [${sourceCard ? sourceCard.name : 'จ่าย Cost'}] คลิกเลือกยูนิทฝ่ายเราที่ Stand อยู่ (${count} ใบ) เพื่อเปลี่ยนเป็น Rest`,
        onSelectSlot: (slotIdx) => {
          const unit = caster.board[slotIdx];
          if (!unit || unit.state !== 'Stand' || selectedSlots.includes(slotIdx)) return false;
          selectedSlots.push(slotIdx);
          unit.state = 'Rest';
          checkTokoyaRestByEffect(unit, caster);
          return true;
        },
        onAllSelected: () => this.runCostQueue(costQueue, context, onCostsPaid)
      };
      setLog(gameState.pendingAction.promptText);
      renderGame();
      return;
    }

    this.runCostQueue(costQueue, context, onCostsPaid);
  },

  // ยกเลิกหรือขัดขวางเอฟเฟกต์กลางคัน (เช่น โดนเคาน์เตอร์, ลบล้างผล หรือยกเลิก) เคลียร์ castingZone ลงนรกทันที
  abortEffect(context) {
    if (context && context.caster) {
      flushCastingZone(context.caster);
    }
    renderGame();
  },

  // 5. ประมวลผลคิวบล็อกความสามารถทีละลำดับ (Sequential Step Pipeline)
  runStepQueue(stepQueue, context, onAllStepsComplete) {
    if (!stepQueue || stepQueue.length === 0) {
      if (typeof onAllStepsComplete === 'function') onAllStepsComplete();
      return;
    }
    const step = stepQueue.shift();
    try {
      this.executeSingleStep(step, context, () => {
        this.runStepQueue(stepQueue, context, onAllStepsComplete);
      });
    } catch (err) {
      console.error('[EffectEngine] Error executing step:', err);
      if (context && context.caster) {
        flushCastingZone(context.caster);
      }
      this.runStepQueue(stepQueue, context, onAllStepsComplete);
    }
  },

  executeSingleStep(step, context, next) {
    const { caster, opponent, sourceCard, isAI } = context;
    const cardTitle = sourceCard ? `[${sourceCard.name}]` : '[เอฟเฟกต์]';

    switch (step.block) {
      // --- นำการ์ดจากนรกอย่างน้อย minGrave ใบกลับเข้ากอง แล้วจั่วการ์ด (RECYCLE_GRAVE_DRAW) ---
      case 'RECYCLE_GRAVE_DRAW': {
        const minGrave = step.minGrave || 5;
        const drawCount = step.count || 2;
        const excludeUid = sourceCard ? sourceCard.uid : null;
        if (!caster.castingZone) caster.castingZone = [];
        const castingUids = new Set(
          caster.castingZone.map(c => c && c.uid).filter(Boolean)
        );
        const availableGrave = Array.isArray(caster.graveyard)
          ? caster.graveyard.filter(c => c && (!excludeUid || String(c.uid) !== String(excludeUid)) && !castingUids.has(c.uid) && c !== sourceCard)
          : [];
        if (availableGrave.length < minGrave) {
          setLog(`⚠️ ${cardTitle} การ์ดในนรกไม่ถึง ${minGrave} ใบ (มีเพียง ${availableGrave.length} ใบ) จึงไม่เกิดผล!`);
          next();
          return;
        }

        if (isAI) {
          const recycled = [];
          for (let i = caster.graveyard.length - 1; i >= 0 && recycled.length < minGrave; i--) {
            const c = caster.graveyard[i];
            if (c && (!excludeUid || String(c.uid) !== String(excludeUid)) && !castingUids.has(c.uid) && c !== sourceCard) {
              caster.graveyard.splice(i, 1);
              resetCardStateForZoneChange(c);
              caster.deck.push(c);
              recycled.push(c);
            }
          }
          caster.deck = shuffleDeck(caster.deck);
          setLog(`🔮 ${cardTitle} AI นำการ์ด ${recycled.length} ใบจากนรกกลับเข้ากองและสับกอง!`);
          drawCards(caster, drawCount);
          next();
          return;
        }

        showGraveRecycleModal(caster, minGrave, (selectedUids) => {
          const selectedCards = [];
          const uidSet = new Set(selectedUids.map(String));
          for (let i = caster.graveyard.length - 1; i >= 0; i--) {
            const c = caster.graveyard[i];
            if (c && uidSet.has(String(c.uid)) && (!excludeUid || String(c.uid) !== String(excludeUid)) && !castingUids.has(c.uid) && c !== sourceCard) {
              caster.graveyard.splice(i, 1);
              resetCardStateForZoneChange(c);
              caster.deck.push(c);
              selectedCards.push(c);
            }
          }
          caster.deck = shuffleDeck(caster.deck);
          drawCards(caster, drawCount);
          if (typeof showCardShowcaseBanner === 'function' && sourceCard) {
            showCardShowcaseBanner(sourceCard, 'ร่ายเวทมนตร์สำเร็จ!', `🔮 [${sourceCard.name}] นำการ์ด ${selectedCards.length} ใบจากนรกกลับเข้ากอง แล้วจั่ว ${drawCount} ใบ!`, '#38bdf8', 1300);
          }
          setLog(`🔮 ${cardTitle} นำการ์ด ${selectedCards.length} ใบจากนรกกลับเข้ากองและสับกองสำเร็จ! (จั่วการ์ด ${drawCount} ใบ)`);
          renderGame();
          next();
        }, excludeUid, sourceCard);
        return;
      }

      // --- บล็อกที่ 1: จั่วการ์ด (DRAW) ---
      case 'DRAW': {
        const targetSide = step.side === 'OPPONENT' ? opponent : caster;
        let count = step.count || 1;
        if (step.bonusIfGraveAtLeast && caster.graveyard.length >= step.bonusIfGraveAtLeast) {
          count = step.bonusCount || count;
        }
        drawCards(targetSide, count);
        setLog(`✨ ${cardTitle} ${targetSide.name} จั่วการ์ด ${count} ใบ!`);
        next();
        return;
      }

      // --- บล็อกที่ 2: ฟื้นฟู/ทำดาเมจใส่ Leader ---
      case 'HEAL_LEADER': {
        const targetSide = step.side === 'OPPONENT' ? opponent : caster;
        const oldHp = targetSide.leader.hp;
        targetSide.leader.hp = Math.min(targetSide.leader.maxHp, targetSide.leader.hp + (step.amount || 1));
        setLog(`✨ ${cardTitle} ฟื้นฟู HP ลีดเดอร์ (${oldHp} -> ${targetSide.leader.hp}/${targetSide.leader.maxHp})!`);
        next();
        return;
      }

      case 'DAMAGE_LEADER': {
        const targetSide = step.side === 'OPPONENT' ? opponent : caster;
        let amount = step.amount || 1;
        const allBoardMonsters = [...(gameState.player.board || []), ...(gameState.ai.board || [])].filter(Boolean);
        const targetSideKey = (targetSide === gameState.player) ? 'player' : 'ai';
        const krasue = allBoardMonsters.find(m => {
          if (!m || (m.id !== 'BT02_09' && !(m.name && m.name.includes('THE KRASUE')))) return false;
          if (!m.krasueUsedSideThisTurn) m.krasueUsedSideThisTurn = { player: false, ai: false };
          return !m.krasueUsedSideThisTurn[targetSideKey];
        });
        if (krasue) {
          if (!krasue.krasueUsedSideThisTurn) krasue.krasueUsedSideThisTurn = { player: false, ai: false };
          krasue.krasueUsedSideThisTurn[targetSideKey] = true;
          krasue.krasueUsedThisTurn = true;
          amount += 1;
          setLog(`👻 [ออโต้ / 1 เทิร์น - THE KRASUE] ลีดเดอร์ของ ${targetSide.name || targetSideKey} เสียพลังชีวิตจากความสามารถของการ์ด -> เสียเพิ่มอีก 1 หน่วย (รวมเป็น ${amount} หน่วย)!`);
        }
        targetSide.leader.hp = Math.max(0, targetSide.leader.hp - amount);
        fxLeaderDamage(targetSide, amount);
        setLog(`💥 ${cardTitle} ทำดาเมจใส่ Leader ของ ${targetSide.name} ${amount} หน่วย!`);
        if (typeof checkLeaderDamagedTriggers === 'function') checkLeaderDamagedTriggers(targetSide);
        checkGameOver();
        next();
        return;
      }

      // --- บล็อกที่ 3: โม่กองการ์ด (MILL_DECK) ---
      case 'MILL_DECK': {
        const targetSide = step.side === 'OPPONENT' ? opponent : caster;
        const count = step.count || 1;
        const milledNames = [];
        for (let i = 0; i < count && targetSide.deck.length > 0; i++) {
          const milled = targetSide.deck.pop();
          resetCardStateForZoneChange(milled);
          targetSide.graveyard.push(milled);
          milledNames.push(milled.name);
        }
        if (milledNames.length > 0) {
          setLog(`❄️ ${cardTitle} ส่ง "${milledNames.join(', ')}" ใบบนสุดของกอง ${targetSide.name} ลงนรก!`);
        }
        next();
        return;
      }

      // --- บล็อกที่ 4: ทำลายการ์ดยูนิต (DESTROY_UNIT) ---
      case 'DESTROY_UNIT': {
        if (step.target === 'BOTH' && step.select === 'ALL') {
          for (let i = 0; i < 3; i++) {
            if (caster.board[i]) destroyBoardMonster(caster, i, false, false);
            if (opponent.board[i]) destroyBoardMonster(opponent, i, false, true);
          }
          setLog(`☄️ ${cardTitle} ทำลายยูนิตทั้งหมดบนสนามทั้ง 2 ฝั่ง!`);
          next();
          return;
        }

        const targetBoardOwner = step.target === 'SELF' ? caster : opponent;
        const isEnemyEffect = (targetBoardOwner !== caster);

        if (step.select === 'ALL') {
          for (let i = 0; i < 3; i++) {
            if (targetBoardOwner.board[i]) destroyBoardMonster(targetBoardOwner, i, false, isEnemyEffect);
          }
          setLog(`💥 ${cardTitle} ทำลายยูนิตบนสนามของ ${targetBoardOwner.name}!`);
          next();
          return;
        }

        const validSlots = targetBoardOwner.board
          .map((m, idx) => (m !== null ? idx : null))
          .filter(idx => idx !== null);

        if (validSlots.length === 0) {
          setLog(`ℹ️ ${cardTitle} ไม่มีมอนสเตอร์เป้าหมายบนสนามให้ทำลาย`);
          next();
          return;
        }

        const count = Math.min(step.count || 1, validSlots.length);
        if (isAI) {
          for (let k = 0; k < count; k++) {
            let bestSlot = -1;
            let maxPwr = -1;
            targetBoardOwner.board.forEach((m, idx) => {
              if (m && m.id !== 'NM05' && !(isEnemyEffect && isMonsterImmuneToEnemyEffects(m, targetBoardOwner)) && getEffectivePower(m, targetBoardOwner) > maxPwr) {
                maxPwr = getEffectivePower(m, targetBoardOwner);
                bestSlot = idx;
              }
            });
            if (bestSlot !== -1) destroyBoardMonster(targetBoardOwner, bestSlot, false, isEnemyEffect);
          }
          next();
          return;
        }

        gameState.pendingAction = {
          type: 'MODULAR_SELECT_TARGET',
          targetZone: targetBoardOwner === gameState.player ? 'PLAYER_BOARD' : 'OPPONENT_BOARD',
          remainingCount: count,
          promptText: `💥 ${cardTitle} คลิกเลือกยูนิทของ ${targetBoardOwner.name} บนสนามเพื่อทำลาย (${count} ใบ)!`,
          onSelectSlot: (slotIdx) => {
            const targetMonster = targetBoardOwner.board[slotIdx];
            if (!targetMonster) {
              setLog('⚠️ กรุณาคลิกเลือกช่องที่มีมอนสเตอร์อยู่!');
              return false;
            }
            if (isEnemyEffect && isMonsterImmuneToEnemyEffects(targetMonster, targetBoardOwner)) {
              setLog(`🛡️ "${targetMonster.name}" ไม่รับผลความสามารถของฝั่งตรงข้าม!`);
              return false;
            }
            destroyBoardMonster(targetBoardOwner, slotIdx, false, isEnemyEffect);
            setLog(`💥 ${cardTitle} สั่งทำลาย "${targetMonster.name}" สำเร็จ!`);
            return true;
          },
          onAllSelected: () => next()
        };
        setLog(gameState.pendingAction.promptText);
        renderGame();
        return;
      }

      // --- บล็อกที่ 5: เพิ่มพลังโจมตี (ADD_POWER) ---
      case 'ADD_POWER': {
        const amount = step.amount || 1;
        const prop = step.duration === 'TURN' ? 'tempPowerMod' : 'permPowerMod';
        const durLabel = step.duration === 'TURN' ? 'จนจบเทิร์น' : 'ถาวร';

        if (step.target === 'SELF_UNIT') {
          if (sourceCard) {
            sourceCard[prop] = (sourceCard[prop] || 0) + amount;
            setLog(`🔥 ${cardTitle} เพิ่มพลังโจมตี +${amount} (${durLabel})!`);
          }
          next();
          return;
        }

        if (step.target === 'ALL_ALLIES') {
          caster.board.forEach(m => {
            if (
              m &&
              (!step.filterTribe || hasCardTribe(m, step.filterTribe)) &&
              (!step.filterName || hasCardName(m, step.filterName))
            ) {
              m[prop] = (m[prop] || 0) + amount;
            }
          });
          setLog(`✨ ${cardTitle} เพิ่มพลังโจมตีให้ยูนิทฝั่งเรา +${amount} (${durLabel})!`);
          next();
          return;
        }

        // กรณีเลือกเป้าหมายฝั่งเรา (ALLY) รองรับ filterTribe และ filterName
        const validAllies = caster.board.filter(m =>
          m !== null &&
          (!step.filterTribe || hasCardTribe(m, step.filterTribe)) &&
          (!step.filterName || hasCardName(m, step.filterName))
        );
        if (validAllies.length === 0) {
          setLog(`ℹ️ ${cardTitle} ไม่มีมอนสเตอร์บนสนามฝั่งเราที่ตรงเงื่อนไขให้เพิ่มพลัง`);
          next();
          return;
        }

        const count = Math.min(step.count || 1, validAllies.length);
        if (isAI) {
          const preferStand = validAllies.find(m => m.state === 'Stand' && m.id !== 'NM05') || validAllies[0];
          if (preferStand) preferStand[prop] = (preferStand[prop] || 0) + amount;
          next();
          return;
        }

        const tribeHint = step.filterTribe ? `เผ่า "${step.filterTribe}" ` : '';
        gameState.pendingAction = {
          type: 'MODULAR_SELECT_TARGET',
          targetZone: 'PLAYER_BOARD',
          filterTribe: step.filterTribe || null,
          filterName: step.filterName || null,
          remainingCount: count,
          promptText: `✨ ${cardTitle} คลิกเลือกยูนิท${tribeHint}ฝั่งเรา (${count} ใบ) เพื่อเพิ่มพลังโจมตี +${amount} (${durLabel})!`,
          onSelectSlot: (slotIdx) => {
            const ally = caster.board[slotIdx];
            if (!ally) {
              setLog('⚠️ กรุณาคลิกช่องที่มียูนิทฝั่งเราอยู่!');
              return false;
            }
            if (step.filterTribe && !hasCardTribe(ally, step.filterTribe)) {
              setLog(`⚠️ กรุณาเลือกยูนิทเผ่า "${step.filterTribe}" เท่านั้น!`);
              return false;
            }
            if (step.filterName && !hasCardName(ally, step.filterName)) {
              setLog(`⚠️ กรุณาเลือกยูนิทที่มีคำว่า "${step.filterName}" เท่านั้น!`);
              return false;
            }
            ally[prop] = (ally[prop] || 0) + amount;
            setLog(`✨ ${cardTitle} เพิ่มพลังโจมตีให้ "${ally.name}" +${amount} (เป็น ${getEffectivePower(ally, caster)})!`);
            return true;
          },
          onAllSelected: () => next()
        };
        setLog(gameState.pendingAction.promptText);
        renderGame();
        return;
      }

      // --- บล็อกที่ 6: ลดพลังโจมตี (REDUCE_POWER) ---
      case 'REDUCE_POWER': {
        const amount = step.amount || 1;
        const prop = step.duration === 'TURN' ? 'tempPowerMod' : 'permPowerMod';
        const durLabel = step.duration === 'TURN' ? 'จนจบเทิร์น' : '';

        if (step.target === 'ALL_ENEMIES') {
          opponent.board.forEach(m => {
            if (m && !isMonsterImmuneToEnemyEffects(m, opponent)) {
              m[prop] = (m[prop] || 0) - amount;
            }
          });
          setLog(`📉 ${cardTitle} ลดพลังโจมตีของยูนิทฝ่ายตรงข้ามทุกใบลง ${amount} หน่วย ${durLabel}!`.trim());
          next();
          return;
        }

        const validEnemies = opponent.board.filter(m => m !== null && !isMonsterImmuneToEnemyEffects(m, opponent));
        if (validEnemies.length === 0) {
          setLog(`ℹ️ ${cardTitle} ไม่มีมอนสเตอร์ฝ่ายตรงข้ามที่สามารถลดพลังได้`);
          next();
          return;
        }

        const count = Math.min(step.count || 1, validEnemies.length);
        if (isAI) {
          let target = validEnemies.find(m => m.id !== 'NM05') || validEnemies[0];
          if (typeof isHardAI === 'function' && isHardAI()) {
            const nonSpy = validEnemies.filter(m => m.id !== 'NM05');
            if (nonSpy.length > 0) {
              nonSpy.sort((a, b) => getEffectivePower(b, opponent) - getEffectivePower(a, opponent));
              target = nonSpy[0];
            }
          }
          if (target) target[prop] = (target[prop] || 0) - amount;
          next();
          return;
        }

        gameState.pendingAction = {
          type: 'MODULAR_SELECT_TARGET',
          targetZone: 'OPPONENT_BOARD',
          remainingCount: count,
          promptText: `📉 ${cardTitle} คลิกเลือกยูนิทฝ่ายตรงข้าม (${count} ใบ) เพื่อลดพลังโจมตี -${amount}!`,
          onSelectSlot: (slotIdx) => {
            const enemy = opponent.board[slotIdx];
            if (!enemy) {
              setLog('⚠️ กรุณาคลิกเลือกช่องที่มียูนิทฝ่ายตรงข้ามอยู่!');
              return false;
            }
            if (isMonsterImmuneToEnemyEffects(enemy, opponent)) {
              setLog(`🛡️ "${enemy.name}" ไม่รับผลความสามารถของฝั่งตรงข้าม!`);
              return false;
            }
            enemy[prop] = (enemy[prop] || 0) - amount;
            setLog(`📉 ${cardTitle} ลดพลังโจมตีของ "${enemy.name}" ลง ${amount} หน่วย!`);
            return true;
          },
          onAllSelected: () => next()
        };
        setLog(gameState.pendingAction.promptText);
        renderGame();
        return;
      }

      // --- บล็อกที่ 7: เลือกบัฟฝั่งเรา หรือ ดีบัฟฝั่งตรงข้าม (FLEX_POWER เช่น ทหารพรานเหนือ) ---
      case 'FLEX_POWER': {
        const prop = step.duration === 'TURN' ? 'tempPowerMod' : 'permPowerMod';
        if (isAI) {
          const enemy = opponent.board.find(m => m !== null && m.id !== 'NM05' && !isMonsterImmuneToEnemyEffects(m, opponent));
          if (enemy) enemy[prop] -= (step.minusAmount || 1);
          else if (sourceCard) sourceCard[prop] += (step.plusAmount || 1);
          next();
          return;
        }

        gameState.pendingAction = {
          type: 'MODULAR_SELECT_TARGET',
          targetZone: 'ANY_BOARD',
          remainingCount: 1,
          promptText: `🏹 ${cardTitle} คลิกเลือกยูนิท 1 ใบบนสนาม (คลิกยูนิทเราพลัง +${step.plusAmount || 1} / คลิกยูนิทอีกฝ่ายพลัง -${step.minusAmount || 1})`,
          onSelectAnyBoardSlot: (side, slotIdx) => {
            if (side === 'PLAYER') {
              const ally = caster.board[slotIdx];
              if (!ally) return false;
              ally[prop] += (step.plusAmount || 1);
              setLog(`🏹 ${cardTitle} เพิ่มพลังโจมตีให้ "${ally.name}" ฝั่งเรา +${step.plusAmount || 1}!`);
              return true;
            } else {
              const enemy = opponent.board[slotIdx];
              if (!enemy) return false;
              if (isMonsterImmuneToEnemyEffects(enemy, opponent)) {
                setLog(`🛡️ "${enemy.name}" ไม่รับผลความสามารถของฝั่งตรงข้าม!`);
                return false;
              }
              enemy[prop] -= (step.minusAmount || 1);
              setLog(`🏹 ${cardTitle} ลดพลังโจมตีของ "${enemy.name}" ฝั่งตรงข้ามลง ${step.minusAmount || 1}!`);
              return true;
            }
          },
          onAllSelected: () => next()
        };
        setLog(gameState.pendingAction.promptText);
        renderGame();
        return;
      }

      // --- บล็อกที่ 8: ส่งยูนิตบนสนามกลับขึ้นมือ (BOUNCE_UNIT) ---
      case 'BOUNCE_UNIT': {
        const targetOwner = step.target === 'SELF' ? caster : opponent;
        const isEnemyBounce = (targetOwner !== caster);
        const validSlots = targetOwner.board
          .map((m, idx) => (m !== null && !(isEnemyBounce && isMonsterImmuneToEnemyEffects(m, targetOwner)) && !m.isUltimateMadoka && m.id !== 'MD09' ? idx : null))
          .filter(idx => idx !== null);

        if (validSlots.length === 0) {
          setLog(`ℹ️ ${cardTitle} ไม่มียูนิตเป้าหมายที่สามารถส่งกลับขึ้นมือได้`);
          next();
          return;
        }

        const count = Math.min(step.count || 1, validSlots.length);
        if (isAI) {
          let slotIdx = validSlots[0];
          if (typeof isHardAI === 'function' && isHardAI()) {
            if (isEnemyBounce) {
              let bestP = -999;
              validSlots.forEach(s => {
                const m = targetOwner.board[s];
                if (m && m.id !== 'NM05') {
                  const p = getEffectivePower(m, targetOwner) + (m.state === 'Stand' ? 2 : 0);
                  if (p > bestP) { bestP = p; slotIdx = s; }
                }
              });
            }
          }
          const bounced = targetOwner.board[slotIdx];
          targetOwner.board[slotIdx] = null;
          resetCardStateForZoneChange(bounced);
          targetOwner.hand.push(bounced);
          if (typeof notifyCardReturnedToHand === 'function') notifyCardReturnedToHand(targetOwner, bounced);
          next();
          return;
        }

        gameState.pendingAction = {
          type: 'MODULAR_SELECT_TARGET',
          targetZone: targetOwner === gameState.player ? 'PLAYER_BOARD' : 'OPPONENT_BOARD',
          remainingCount: count,
          promptText: `🌪️ ${cardTitle} คลิกเลือกยูนิทของ ${targetOwner.name} บนสนามเพื่อส่งกลับขึ้นมือ!`,
          onSelectSlot: (slotIdx) => {
            const targetMonster = targetOwner.board[slotIdx];
            if (!targetMonster) return false;
            if (targetMonster.isUltimateMadoka || targetMonster.id === 'MD09') {
              setLog(`✨ "${targetMonster.name}" ไม่สามารถถูกส่งกลับขึ้นมือได้!`);
              return false;
            }
            if (isEnemyBounce && isMonsterImmuneToEnemyEffects(targetMonster, targetOwner)) {
              setLog(`🛡️ "${targetMonster.name}" ไม่รับผลความสามารถของฝั่งตรงข้าม!`);
              return false;
            }
            targetOwner.board[slotIdx] = null;
            resetCardStateForZoneChange(targetMonster);
            targetOwner.hand.push(targetMonster);
            setLog(`🌪️ ${cardTitle} ส่ง "${targetMonster.name}" กลับขึ้นมือสำเร็จ!`);
            return true;
          },
          onAllSelected: () => next()
        };
        setLog(gameState.pendingAction.promptText);
        renderGame();
        return;
      }

      // --- บล็อกที่ 9: มอบสถานะพิเศษ / Stand ตัวเอง / ทำลายเมื่อจบเทิร์น / กระตุ้นพาสซีฟเพื่อนร่วมทีม ---
      case 'GRANT_STATUS': {
        if (step.target === 'ALL_ALLIES') {
          caster.board.forEach(m => {
            if (m && step.status === 'INDESTRUCTIBLE') m.indestructibleUntilNextTurn = true;
            if (m && step.status === 'BURN_ON_KILL') m.burnLeaderOnKill = true;
          });
          next();
          return;
        }

        const validAllies = caster.board.filter(m => m !== null);
        if (validAllies.length === 0) {
          next();
          return;
        }

        if (isAI) {
          const chosenAlly = validAllies.find(m => m.state === 'Stand' && m.id !== 'NM05') || validAllies[0];
          if (chosenAlly) {
            if (step.status === 'BURN_ON_KILL') chosenAlly.burnLeaderOnKill = true;
            if (step.status === 'INDESTRUCTIBLE') chosenAlly.indestructibleUntilNextTurn = true;
            setLog(`🌟 ${cardTitle} มอบความสามารถพิเศษให้ "${chosenAlly.name}" สำเร็จ!`);
          }
          next();
          return;
        }

        const count = Math.min(step.count || 1, validAllies.length);
        gameState.pendingAction = {
          type: 'MODULAR_SELECT_TARGET',
          targetZone: 'PLAYER_BOARD',
          remainingCount: count,
          promptText: `🌟 ${cardTitle} คลิกเลือกยูนิทฝ่ายเรา 1 ใบบนสนามเพื่อรับความสามารถพิเศษ!`,
          onSelectSlot: (slotIdx) => {
            const ally = caster.board[slotIdx];
            if (!ally) return false;
            if (step.status === 'BURN_ON_KILL') ally.burnLeaderOnKill = true;
            if (step.status === 'INDESTRUCTIBLE') ally.indestructibleUntilNextTurn = true;
            setLog(`🌟 ${cardTitle} มอบความสามารถพิเศษให้ "${ally.name}" สำเร็จ!`);
            return true;
          },
          onAllSelected: () => next()
        };
        setLog(gameState.pendingAction.promptText);
        renderGame();
        return;
      }

      case 'STAND_SELF': {
        if (sourceCard && caster.board.some(m => m && m.uid === sourceCard.uid)) {
          sourceCard.state = 'Stand';
          checkTokoyaStandByEffect(sourceCard, caster);
          setLog(`⚡ ${cardTitle} เปลี่ยนสถานะกลับเป็น Stand พร้อมลุยต่อ!`);
        }
        next();
        return;
      }

      case 'MARK_END_TURN_DESTROY': {
        if (sourceCard) sourceCard.destroyAtEndOfTurn = true;
        next();
        return;
      }

      case 'TRIGGER_ALLY_PASSIVE': {
        let count = 0;
        caster.board.forEach(m => {
          if (m && m.id === step.allyId) {
            m.permPowerMod += (step.amount || 1);
            count++;
          }
        });
        if (count > 0) setLog(`🦅 สกิลออโต้ของยูนิตสนับสนุนทำงาน (+${step.amount || 1} Power)!`);
        next();
        return;
      }

      // --- บล็อกที่ 10: นำการ์ดจากนรกขึ้นมือ (RECOVER_FROM_GRAVE) ---
      case 'RECOVER_FROM_GRAVE': {
        const candidates = this.filterCards(caster.graveyard, step).filter(c => !sourceCard || c.uid !== sourceCard.uid);
        if (candidates.length === 0) {
          next();
          return;
        }

        if (isAI || step.autoPickFirst || candidates.length === 1) {
          let pickedTemplate = candidates[0];
          if (isAI && typeof isHardAI === 'function' && isHardAI() && candidates.length > 1) {
            const sorted = [...candidates].sort((a, b) => (b.power || 2) - (a.power || 2));
            pickedTemplate = sorted[0];
          }
          const gIdx = caster.graveyard.findIndex(c => c.uid === pickedTemplate.uid);
          if (gIdx !== -1) {
            const recovered = caster.graveyard.splice(gIdx, 1)[0];
            resetCardStateForZoneChange(recovered);
            caster.hand.push(recovered);
            setLog(`🪦 ${cardTitle} นำ "${recovered.name}" 1 ใบจากกองนรกขึ้นมือของ ${caster.name}!`);
          }
          next();
          return;
        }

        const uniqueMap = new Map();
        candidates.forEach(c => { if (!uniqueMap.has(c.id)) uniqueMap.set(c.id, c); });
        const options = Array.from(uniqueMap.values()).map(targetCard => ({
          label: `นำ "${targetCard.name}" ขึ้นมือ`,
          color: '#16a34a',
          onSelect: () => {
            const gIdx = caster.graveyard.findIndex(c => c.id === targetCard.id);
            if (gIdx !== -1) {
              const recovered = caster.graveyard.splice(gIdx, 1)[0];
              resetCardStateForZoneChange(recovered);
              caster.hand.push(recovered);
              setLog(`✨ ${cardTitle} นำ "${recovered.name}" 1 ใบจากกองนรกขึ้นมือสำเร็จ!`);
            }
            next();
          }
        }));
        showChoiceModal(`🪦 ${cardTitle}`, 'เลือกการ์ด 1 ใบจากกองนรกเพื่อนำกลับขึ้นมือ:', options);
        return;
      }

      // --- บล็อกที่ 11: ค้นหาการ์ดจากกองหรือนรก (SEARCH_DECK_OR_GRAVE) ---
      case 'SEARCH_DECK_OR_GRAVE': {
        const inGrave = this.filterCards(caster.graveyard, step);
        const inDeck = this.filterCards(caster.deck, step);

        const placeCardToDestination = (foundCard, fromZone) => {
          resetCardStateForZoneChange(foundCard);
          if (fromZone === 'deck') caster.deck = shuffleDeck(caster.deck);

          if (step.destination === 'HAND') {
            caster.hand.push(foundCard);
            setLog(`🦅 ${cardTitle} นำ "${foundCard.name}" จาก${fromZone === 'deck' ? 'กองการ์ด' : 'กองนรก'}ขึ้นมือเรียบร้อย!`);
            next();
            return;
          }

          if (step.destination === 'BOARD') {
            foundCard.state = 'Stand';
            if (step.grantImmunity) foundCard.immuneToEnemyEffectsUntilEndOfTurn = true;
            const emptySlot = caster.board.findIndex(m => m === null);
            if (emptySlot !== -1) {
              caster.board[emptySlot] = foundCard;
              setLog(`🌊 ${cardTitle} อัญเชิญ "${foundCard.name}" ลงสนามสำเร็จ!`);
              if (fromZone === 'grave' && typeof notifyUnitCalledFromGrave === 'function') {
                notifyUnitCalledFromGrave(foundCard, caster);
              }
              EffectEngine.triggerCardEffects(foundCard, 'ON_SUMMON', {
                caster, opponent, sourceCard: foundCard, sourceSlot: emptySlot, isAI, isEffectSummon: true
              }, next);
            } else if (isAI) {
              // ถ้าสนาม AI เต็ม ให้ AI วางทับยูนิทเดิมบนสนามของ AI เอง (ไม่ไปถามผู้เล่น)
              const overwriteSlot = (typeof pickBestAIOverwriteSlot === 'function') ? pickBestAIOverwriteSlot(caster) : 0;
              const overwritten = sendOverwrittenMonsterToGrave(caster, overwriteSlot);
              caster.board[overwriteSlot] = foundCard;
              setLog(`🌊 ${cardTitle} สนามเต็ม 3 ช่อง — AI วาง "${foundCard.name}" ทับ "${overwritten.name}" บนสนาม AI!`);
              if (fromZone === 'grave' && typeof notifyUnitCalledFromGrave === 'function') {
                notifyUnitCalledFromGrave(foundCard, caster);
              }
              EffectEngine.triggerCardEffects(foundCard, 'ON_SUMMON', {
                caster, opponent, sourceCard: foundCard, sourceSlot: overwriteSlot, isAI: true, isEffectSummon: true
              }, next);
            } else {
              gameState.pendingAction = {
                type: 'CALL_FROM_EFFECT_SELECT_SLOT',
                targetContestant: caster,
                cardToPlace: foundCard,
                isEffectSummon: true,
                onAfterPlace: () => {
                  if (fromZone === 'grave' && typeof notifyUnitCalledFromGrave === 'function') {
                    notifyUnitCalledFromGrave(foundCard, caster);
                  }
                  next();
                }
              };
              setLog(`🌊 ${cardTitle} สนามเต็ม 3 ช่อง — คลิกเลือกช่องบนสนามของคุณเพื่อวาง "${foundCard.name}" ทับ!`);
              renderGame();
            }
          }
        };

        if (isAI) {
          if (inGrave.length > 0) {
            const idx = caster.graveyard.findIndex(c => c.uid === inGrave[0].uid);
            placeCardToDestination(caster.graveyard.splice(idx, 1)[0], 'grave');
          } else if (inDeck.length > 0) {
            const idx = caster.deck.findIndex(c => c.uid === inDeck[0].uid);
            placeCardToDestination(caster.deck.splice(idx, 1)[0], 'deck');
          } else {
            next();
          }
          return;
        }

        // ถ้าเป็นการค้นหาเพื่อลงสนามทันที (เช่น โอนามิ เรียก โรเซเลีย, มามิ เรียก เบเบ้)
        if (step.destination === 'BOARD' && step.cardId) {
          if (!isAI && inGrave.length > 0 && inDeck.length > 0) {
            const targetName = inGrave[0].name || inDeck[0].name || 'การ์ดเป้าหมาย';
            const options = [
              {
                label: `ดึง "${targetName}" จากกองการ์ด (สับกอง)`,
                color: '#0284c7',
                onSelect: () => {
                  const idx = caster.deck.findIndex(c => c.id === step.cardId);
                  if (idx !== -1) placeCardToDestination(caster.deck.splice(idx, 1)[0], 'deck');
                  else next();
                }
              },
              {
                label: `ดึง "${targetName}" จากกองนรก`,
                color: '#7c3aed',
                onSelect: () => {
                  const idx = caster.graveyard.findIndex(c => c.id === step.cardId);
                  if (idx !== -1) placeCardToDestination(caster.graveyard.splice(idx, 1)[0], 'grave');
                  else next();
                }
              }
            ];
            if (step.optional || step.minCount === 0) {
              options.push({
                label: 'ไม่ทำการอัญเชิญ',
                color: '#64748b',
                onSelect: () => {
                  setLog(`ℹ️ ${cardTitle} ข้ามขั้นตอนการอัญเชิญ`);
                  next();
                }
              });
            }
            showChoiceModal(`🔍 ${cardTitle}`, `เลือกโซนที่ต้องการดึง "${targetName}" ลงสนาม:`, options);
            return;
          }

          if (inGrave.length > 0) {
            const idx = caster.graveyard.findIndex(c => c.id === step.cardId);
            placeCardToDestination(caster.graveyard.splice(idx, 1)[0], 'grave');
          } else if (inDeck.length > 0) {
            const idx = caster.deck.findIndex(c => c.id === step.cardId);
            placeCardToDestination(caster.deck.splice(idx, 1)[0], 'deck');
          } else {
            if (step.optional || step.minCount === 0) {
              setLog(`ℹ️ ${cardTitle} ไม่มีการ์ดเป้าหมายในกองการ์ดหรือกองนรก`);
            }
            next();
          }
          return;
        }

        const options = [];
        if (inDeck.length > 0) {
          options.push({
            label: `ดึง "${inDeck[0].name}" จากกองการ์ด (พร้อมสับกอง)`,
            color: '#0284c7',
            onSelect: () => {
              const idx = caster.deck.findIndex(c => c.id === inDeck[0].id);
              if (idx !== -1) placeCardToDestination(caster.deck.splice(idx, 1)[0], 'deck');
              else next();
            }
          });
        }
        if (inGrave.length > 0) {
          options.push({
            label: `ดึง "${inGrave[0].name}" จากกองนรก`,
            color: '#7c3aed',
            onSelect: () => {
              const idx = caster.graveyard.findIndex(c => c.id === inGrave[0].id);
              if (idx !== -1) placeCardToDestination(caster.graveyard.splice(idx, 1)[0], 'grave');
              else next();
            }
          });
        }
        showChoiceModal(`🔍 ${cardTitle}`, 'เลือกโซนที่ต้องการค้นหาการ์ด:', options);
        return;
      }

      // --- บล็อกที่ 11.5: ค้นหาการ์ดจากกองการ์ดขึ้นมือ (SEARCH_DECK เช่น DNA กลายพันธุ์) ---
      case 'SEARCH_DECK': {
        const maxPick = step.count || 1;
        const pickedNames = [];

        const finishSearch = () => {
          caster.deck = shuffleDeck(caster.deck);
          if (pickedNames.length > 0) {
            setLog(`🧬 ${cardTitle} ค้นหา "${pickedNames.join(', ')}" จากกองการ์ดแสดงแล้วนำขึ้นมือ พร้อมสับกอง!`);
          } else {
            setLog(`🧬 ${cardTitle} ไม่ได้นำการ์ดขึ้นมือ (สับกองการ์ดเรียบร้อย)`);
          }
          next();
        };

        if (isAI) {
          for (let i = 0; i < maxPick; i++) {
            const matches = this.filterCards(caster.deck, step);
            if (matches.length === 0) break;
            const dIdx = caster.deck.findIndex(c => c.uid === matches[0].uid);
            if (dIdx !== -1) {
              const picked = caster.deck.splice(dIdx, 1)[0];
              resetCardStateForZoneChange(picked);
              caster.hand.push(picked);
              pickedNames.push(picked.name);
            }
          }
          finishSearch();
          return;
        }

        const promptNextPick = (pickNumber) => {
          const matches = this.filterCards(caster.deck, step);
          if (matches.length === 0 || pickNumber > maxPick) {
            finishSearch();
            return;
          }

          const uniqueMap = new Map();
          matches.forEach(c => { if (!uniqueMap.has(c.id)) uniqueMap.set(c.id, c); });
          const options = Array.from(uniqueMap.values()).map(targetCard => ({
            label: `นำ "${targetCard.name}" (Power ${targetCard.power}) ขึ้นมือ`,
            color: '#16a34a',
            onSelect: () => {
              const dIdx = caster.deck.findIndex(c => c.id === targetCard.id);
              if (dIdx !== -1) {
                const picked = caster.deck.splice(dIdx, 1)[0];
                resetCardStateForZoneChange(picked);
                caster.hand.push(picked);
                pickedNames.push(picked.name);
              }
              promptNextPick(pickNumber + 1);
            }
          }));

          if (step.upTo) {
            options.push({
              label: pickNumber > 1 ? `✅ พอแค่นี้ (เลือกแล้ว ${pickedNames.length} ใบ)` : '❌ ไม่นำขึ้นมือ (ข้ามการค้นหา)',
              color: '#475569',
              onSelect: () => finishSearch()
            });
          }

          showChoiceModal(
            `🧬 ${cardTitle} (ใบที่ ${pickNumber}/${maxPick})`,
            `เลือกการ์ดยูนิท${step.filterTribe ? `เผ่า ${step.filterTribe}` : ''} จากกองการ์ดเพื่อนำขึ้นมือ:`,
            options
          );
        };

        promptNextPick(1);
        return;
      }

      // --- บล็อกที่ 11.6: นำการ์ดจากกองการ์ดลงนรก (SEND_DECK_TO_GRAVE เช่น โอ้ยใครเกาะหลัง!!! BT03_06) ---
      case 'SEND_DECK_TO_GRAVE': {
        const eligible = this.filterCards(caster.deck, step);
        if (eligible.length === 0) {
          next();
          return;
        }

        if (isAI) {
          const card = eligible[0];
          const dIdx = caster.deck.findIndex(c => c && c.uid === card.uid);
          if (dIdx !== -1) {
            const milled = caster.deck.splice(dIdx, 1)[0];
            resetCardStateForZoneChange(milled);
            caster.graveyard.push(milled);
            caster.deck = shuffleDeck(caster.deck);
            setLog(`🎴 ${cardTitle} นำ "${milled.name}" จากกองลงนรก และสับกองเรียบร้อย!`);
          }
          next();
          return;
        }

        const uniqueMap = new Map();
        eligible.forEach(c => { if (!uniqueMap.has(c.id)) uniqueMap.set(c.id, c); });
        const options = Array.from(uniqueMap.values()).map(targetCard => ({
          label: `ส่ง "${targetCard.name}" (Power ${targetCard.power || 0}) ลงนรก`,
          color: '#ef4444',
          card: targetCard,
          cardId: targetCard.id,
          onSelect: () => {
            const dIdx = caster.deck.findIndex(c => c.id === targetCard.id);
            if (dIdx !== -1) {
              const milled = caster.deck.splice(dIdx, 1)[0];
              resetCardStateForZoneChange(milled);
              caster.graveyard.push(milled);
              caster.deck = shuffleDeck(caster.deck);
              setLog(`🎴 ${cardTitle} นำ "${milled.name}" จากกองลงนรก และสับกองเรียบร้อย!`);
              renderGame();
            }
            next();
          }
        }));

        showChoiceModal(
          `🎴 ${cardTitle}`,
          `เลือกการ์ด${step.filterType === 'MONSTER' ? 'ยูนิท' : ''} 1 ใบจากกองการ์ดเพื่อส่งลงนรก:`,
          options
        );
        return;
      }

      // --- บล็อกที่ 11.7: นำการ์ดจากมิติมืดกลับลงนรก แล้วบัฟพลังตัวเอง (RETURN_DARK_TO_GRAVE_BUFF) ---
      case 'RETURN_DARK_TO_GRAVE_BUFF': {
        const darkList = Array.isArray(caster.darkDimension) ? caster.darkDimension : [];
        const eligible = darkList.filter(c => c && (!step.filterTribe || hasCardTribe(c, step.filterTribe)));
        if (eligible.length === 0) {
          setLog(`ℹ️ ${cardTitle} ไม่มีการ์ด${step.filterTribe ? `เผ่า ${step.filterTribe}` : ''} ในมิติมืด`);
          next();
          return;
        }
        const buffAmt = step.amount || 1;
        const moveAndBuff = (pickedCard) => {
          const idx = caster.darkDimension.findIndex(c => c && c.uid === pickedCard.uid);
          if (idx !== -1) {
            const moved = caster.darkDimension.splice(idx, 1)[0];
            resetCardStateForZoneChange(moved);
            caster.graveyard.push(moved);
            if (sourceCard) {
              sourceCard.tempPowerMod = (sourceCard.tempPowerMod || 0) + buffAmt;
            }
            setLog(`🌌 ${cardTitle} นำ "${moved.name}" จากมิติมืดกลับลงนรก -> พลังโจมตี +${buffAmt} จนจบเทิร์น!`);
          }
          next();
        };

        if (isAI) {
          moveAndBuff(eligible[0]);
          return;
        }

        const options = eligible.map(c => ({
          label: `นำ "${c.name}" กลับลงนรก`,
          color: '#10b981',
          card: c,
          cardId: c.id,
          onSelect: () => moveAndBuff(c)
        }));
        showChoiceModal(
          `🌌 ${cardTitle}: เลือกการ์ดจากมิติมืดกลับลงนรก`,
          `เลือกการ์ด${step.filterTribe ? `เผ่า ${step.filterTribe} ` : ''}1 ใบกลับลงนรก (ถ้าสำเร็จพลัง +${buffAmt} จนจบเทิร์น):`,
          options
        );
        return;
      }

      // --- บล็อกที่ 11.8: อัญเชิญยูนิตจากนรกลงสนามในสภาพเรส (SUMMON_FROM_GRAVE_REST) ---
      case 'SUMMON_FROM_GRAVE_REST': {
        const emptySlot = caster.board.findIndex(m => m === null);
        if (emptySlot === -1) {
          setLog(`ℹ️ ${cardTitle} ไม่มีช่องว่างบนสนามสำหรับอัญเชิญจากนรก`);
          next();
          return;
        }
        const eligible = (caster.graveyard || []).filter(c => {
          if (!c || c.type !== 'Monster' || c.cannotNormalSummon) return false;
          if (step.filterTribe && !hasCardTribe(c, step.filterTribe)) return false;
          if (step.maxPower !== undefined && (c.power || 0) > step.maxPower) return false;
          return true;
        });
        if (eligible.length === 0) {
          setLog(`ℹ️ ${cardTitle} ไม่มียูนิทเป้าหมายในนรก`);
          next();
          return;
        }

        const summonRest = (pickedCard) => {
          const gIdx = caster.graveyard.findIndex(c => c && c.uid === pickedCard.uid);
          const slot = caster.board.findIndex(m => m === null);
          if (gIdx !== -1 && slot !== -1) {
            const summoned = caster.graveyard.splice(gIdx, 1)[0];
            resetCardStateForZoneChange(summoned);
            summoned.state = 'Rest';
            caster.board[slot] = summoned;
            setLog(`🦖 ${cardTitle} อัญเชิญ "${summoned.name}" จากนรกลงสนามช่องที่ ${slot + 1} ในสภาพเรส!`);
            if (typeof notifyUnitCalledFromGrave === 'function') {
              notifyUnitCalledFromGrave(summoned, caster);
            }
            EffectEngine.triggerCardEffects(summoned, 'ON_SUMMON', {
              caster,
              opponent,
              sourceCard: summoned,
              sourceSlot: slot,
              isAI
            }, () => {
              renderGame();
              next();
            });
            return;
          }
          next();
        };

        if (isAI) {
          eligible.sort((a, b) => (b.power || 0) - (a.power || 0));
          summonRest(eligible[0]);
          return;
        }

        const options = eligible.map(c => ({
          label: `อัญเชิญ "${c.name}" (Power ${c.power || 0}) ในสภาพเรส`,
          color: '#f59e0b',
          card: c,
          cardId: c.id,
          onSelect: () => summonRest(c)
        }));
        options.push({
          label: 'ข้าม (ไม่อัญเชิญ)',
          color: '#6b7280',
          onSelect: () => next()
        });
        showChoiceModal(
          `🦖 ${cardTitle}: อัญเชิญจากนรก (เรส)`,
          `เลือกยูนิท${step.filterTribe ? `เผ่า ${step.filterTribe} ` : ''}${step.maxPower !== undefined ? `พลัง ${step.maxPower} หรือต่ำกว่า ` : ''}จากนรก 1 ใบ:`,
          options
        );
        return;
      }

      // --- บล็อกที่ 12: ระเบิดปูพรม (CARPET_BOMB_COMPOSITE) ---
      case 'CARPET_BOMB_COMPOSITE': {
        const conscriptCount = caster.board.filter(m => m !== null && m.id === 'NM04').length;
        const rangerCount = caster.board.filter(m => m !== null && m.id === 'NM03').length;
        const royalCount = caster.board.filter(m => m !== null && m.id === 'NM02').length;

        const dynamicSteps = [];
        if (conscriptCount > 0) {
          dynamicSteps.push({ block: 'ADD_POWER', target: 'ALL_ALLIES', filterName: 'เหนือ', amount: conscriptCount, duration: 'TURN' });
        }
        if (royalCount > 0) {
          dynamicSteps.push({ block: 'GRANT_STATUS', target: 'ALL_ALLIES', status: 'INDESTRUCTIBLE' });
        }
        if (rangerCount > 0 && opponent.board.some(m => m !== null)) {
          dynamicSteps.push({ block: 'DESTROY_UNIT', target: 'OPPONENT', count: rangerCount, select: 'CHOOSE' });
        }
        this.runStepQueue(dynamicSteps, context, next);
        return;
      }

      // --- บล็อกที่ 13: แมมมอน บาปความโลภ (MAMMON_SUMMON_CHOICE) ---
      case 'MAMMON_SUMMON_CHOICE': {
        const doOption1 = () => {
          if (opponent.hand.length === 0) {
            gameState.isWaitingForChoice = false;
            next();
            return;
          }
          const discarded = opponent.hand.pop();
          resetCardStateForZoneChange(discarded);
          opponent.graveyard.push(discarded);
          const wasSpell = isSpellCard(discarded);
          if (wasSpell) {
            drawCards(caster, 1);
            setLog(`💰 ${cardTitle} อีกฝั่งเลือกทิ้ง "${discarded.name}" (เป็นเวทมนตร์) -> ${caster.name} จั่วการ์ด 1 ใบ!`);
          } else {
            setLog(`💰 ${cardTitle} อีกฝั่งเลือกทิ้ง "${discarded.name}" จากมือลงนรก!`);
          }
          gameState.isWaitingForChoice = false;
          next();
        };

        const doOption2 = () => {
          if (opponent.deck.length > 0) {
            const milled = opponent.deck.pop();
            resetCardStateForZoneChange(milled);
            opponent.graveyard.push(milled);
            setLog(`💰 ${cardTitle} อีกฝั่งเลือกนำ "${milled.name}" ใบบนสุดของกองลงนรก!`);
          }
          renderGame();
          if (caster.graveyard.length > 0) {
            this.executeSingleStep({ block: 'RECOVER_FROM_GRAVE', count: 1 }, context, () => {
              gameState.isWaitingForChoice = false;
              renderGame();
              next();
            });
          } else {
            gameState.isWaitingForChoice = false;
            renderGame();
            next();
          }
        };

        gameState.isWaitingForChoice = true;

        // ในโหมดเล่นกับเพื่อนออนไลน์ (PVP): ส่งหน้าต่างตัวเลือกไปยังเครื่องของเพื่อนจริง ๆ
        if (pvpState.isMultiplayer && pvpState.conn && pvpState.conn.open) {
          setLog(`💰 [แมมมอน บาปความโลภ] กำลังรอฝ่ายตรงข้ามเลือก 1 จาก 2 ทางเลือก...`);
          sendPvpPacket({
            type: 'REQUEST_PVP_CHOICE',
            choiceId: 'mammon_' + Date.now(),
            title: `💰 ${cardTitle} ลงสนาม!`,
            description: 'ฝ่ายตรงข้ามลงแมมมอน! กรุณาเลือกทำ 1 อย่างจาก 2 อย่างด้านล่าง:',
            options: [
              { label: '1) ทิ้งการ์ดบนมือ 1 ใบ (ถ้าทิ้งเวทมนตร์ อีกฝ่ายได้จั่ว 1 ใบ)', color: '#d97706' },
              { label: '2) นำการ์ดใบบนสุดของกองเราลงนรก (อีกฝ่ายนำการ์ดจากดรอป 1 ใบขึ้นมือ)', color: '#7c3aed' }
            ]
          });
          pvpState.pendingChoiceResolver = (optIdx) => {
            if (optIdx === 0) doOption1();
            else doOption2();
          };
          return;
        }

        // ถ้าอีกฝั่งเป็น AI (ผู้เล่นลงแมมมอน): AI จะคิดและตัดสินใจ พร้อมแจ้งเตือนให้ผู้เล่นเห็นชัดเจน (ผู้เล่นต้องรอ AI เลือกเสร็จก่อน)
        if (!isAI) {
          setLog(`💰 [แมมมอน บาปความโลภ] กำลังรออีกฝ่าย (AI) เลือก 1 จาก 2 ทางเลือก...`);
          if (sourceCard) {
            showCardShowcaseBanner(sourceCard, 'แมมมอน บาปความโลภ', '🤖 ฝ่ายตรงข้ามกำลังตัดสินใจเลือก...', '#eab308', 900);
          }
          setTimeout(() => {
            if (opponent.hand.length > 0 && opponent.hand.some(c => !isSpellCard(c))) {
              const nonSpellIdx = opponent.hand.findIndex(c => !isSpellCard(c));
              const discarded = opponent.hand.splice(nonSpellIdx, 1)[0];
              resetCardStateForZoneChange(discarded);
              opponent.graveyard.push(discarded);
              showCardShowcaseBanner(discarded, 'AI เลือกข้อ 1 (ทิ้งการ์ด)', `💰 AI ทิ้ง "${discarded.name}" ลงนรก!`, '#d97706', 1000);
              setLog(`💰 ${cardTitle} ฝ่ายตรงข้าม (AI) เลือกข้อ 1: ทิ้ง "${discarded.name}" ลงนรก!`);
              renderGame();
              gameState.isWaitingForChoice = false;
              next();
            } else {
              showCardShowcaseBanner(sourceCard, 'AI เลือกข้อ 2 (โม่กอง)', '💰 AI นำใบบนสุดของกองลงนรก -> คุณได้เก็บการ์ดจากนรก 1 ใบ!', '#7c3aed', 1000);
              doOption2();
            }
          }, 850);
          return;
        }

        // ถ้า AI ลงแมมมอนใส่ผู้เล่น: ให้ผู้เล่นเป็นคนเลือกทำ 1 อย่าง (AI จะหยุดรอจนกว่าผู้เล่นจะเลือกเสร็จสิ้น)
        const opts = [];
        if (opponent.hand.length > 0) {
          opts.push({
            label: '1) ทิ้งการ์ดบนมือเรา 1 ใบ (ถ้าทิ้งเวทมนตร์ อีกฝ่ายได้จั่ว 1 ใบ)',
            color: '#d97706',
            onSelect: () => {
              gameState.pendingAction = {
                type: 'MODULAR_SELECT_TARGET',
                targetZone: 'PLAYER_HAND',
                remainingCount: 1,
                promptText: '💰 [แมมมอน] คลิกเลือกการ์ดบนมือของคุณ 1 ใบเพื่อทิ้งลงนรก:',
                onSelectHand: (hIdx) => {
                  const d = opponent.hand.splice(hIdx, 1)[0];
                  resetCardStateForZoneChange(d);
                  opponent.graveyard.push(d);
                  if (isSpellCard(d)) {
                    drawCards(caster, 1);
                    setLog(`💰 [แมมมอน] คุณทิ้งเวทมนตร์ "${d.name}" -> AI จั่วการ์ด 1 ใบ!`);
                  } else {
                    setLog(`💰 [แมมมอน] คุณทิ้ง "${d.name}" ลงนรก!`);
                  }
                },
                onAllSelected: () => {
                  gameState.isWaitingForChoice = false;
                  next();
                }
              };
              setLog(gameState.pendingAction.promptText);
              renderGame();
            }
          });
        }
        opts.push({
          label: '2) นำการ์ดใบบนสุดของกองเราลงนรก (อีกฝ่ายนำการ์ดจากดรอป 1 ใบขึ้นมือ)',
          color: '#7c3aed',
          onSelect: () => doOption2()
        });
        showChoiceModal(`💰 ${cardTitle} ลงสนาม!`, 'กรุณาเลือกทำ 1 อย่างจาก 2 อย่างด้านล่าง (เกมจะรอให้เลือกเสร็จก่อนดำเนินต่อ):', opts);
        return;
      }

      // --- บล็อกที่ 14: ลิเวียธาน บาปความริษยา (LEVIATHAN_MARK_TARGET) ---
      case 'LEVIATHAN_MARK_TARGET': {
        const validSlots = opponent.board
          .map((m, idx) => (m !== null && getEffectivePower(m, opponent) === 2 ? idx : null))
          .filter(idx => idx !== null);

        if (validSlots.length === 0 || !sourceCard) {
          next();
          return;
        }

        if (isAI) {
          const targetEnemy = opponent.board[validSlots[0]];
          if (targetEnemy) {
            targetEnemy.tauntedByLeviathanUid = sourceCard.uid;
            setLog(`🐍 ${cardTitle} เลือก "${targetEnemy.name}" (Power 2) — ถ้าโจมตีต้องเปลี่ยนมาโจมตีลิเวียธานแทน!`);
          }
          next();
          return;
        }

        gameState.pendingAction = {
          type: 'MODULAR_SELECT_TARGET',
          targetZone: 'OPPONENT_BOARD',
          remainingCount: 1,
          promptText: `🐍 ${cardTitle} คลิกเลือกยูนิทฝ่ายตรงข้ามที่มีพลังโจมตี 2 หน่วย 1 ใบ (บังคับเปลี่ยนเป้าโจมตีมาที่ใบนี้)!`,
          onSelectSlot: (slotIdx) => {
            const enemy = opponent.board[slotIdx];
            if (!enemy || getEffectivePower(enemy, opponent) !== 2) {
              setLog('⚠️ กรุณาเลือกยูนิทฝ่ายตรงข้ามที่มีพลังโจมตีเท่ากับ 2 หน่วยเท่านั้น!');
              return false;
            }
            enemy.tauntedByLeviathanUid = sourceCard.uid;
            setLog(`🐍 ${cardTitle} ล็อกเป้า "${enemy.name}" สำเร็จ! หากใบนั้นโจมตีจะถูกเปลี่ยนเป้ามาที่ลิเวียธานทันที!`);
            return true;
          },
          onAllSelected: () => next()
        };
        setLog(gameState.pendingAction.promptText);
        renderGame();
        return;
      }

      // --- บล็อกที่ 15: ซาตาน บาปโทสะ (SATAN_WRATH_EFFECT) ---
      case 'SATAN_WRATH_EFFECT': {
        if (caster.satanOncePerGameUsed || caster.leader.hp !== 1 || caster.hand.length < 5) {
          next();
          return;
        }
        caster.satanOncePerGameUsed = true;

        const executeSatanDestruction = () => {
          // ทำลายการ์ดใบอื่นบนสนามทุกใบ (ทั้งฝั่งเราและฝั่งตรงข้าม ยกเว้นตัวซาตานเอง)
          for (let i = 0; i < 3; i++) {
            if (caster.board[i] && (!sourceCard || caster.board[i].uid !== sourceCard.uid)) {
              destroyBoardMonster(caster, i, false, false);
            }
            if (opponent.board[i]) {
              destroyBoardMonster(opponent, i, false, true);
            }
          }
          // ฝั่งตรงข้ามทิ้งการ์ดบนมือ 3 ใบ
          let oppDiscardedCount = 0;
          for (let k = 0; k < 3 && opponent.hand.length > 0; k++) {
            const d = opponent.hand.pop();
            resetCardStateForZoneChange(d);
            opponent.graveyard.push(d);
            oppDiscardedCount++;
          }
          setLog(`🔥 ${cardTitle} [1 เกม] ทิ้งมือ 5 ใบ -> ทำลายการ์ดใบอื่นบนสนามทั้งหมด และฝ่ายตรงข้ามทิ้งมือ ${oppDiscardedCount} ใบ!`);
          next();
        };

        if (isAI || caster.hand.length === 5) {
          for (let i = 0; i < 5 && caster.hand.length > 0; i++) {
            const d = caster.hand.pop();
            resetCardStateForZoneChange(d);
            caster.graveyard.push(d);
          }
          executeSatanDestruction();
          return;
        }

        gameState.pendingAction = {
          type: 'MODULAR_SELECT_TARGET',
          targetZone: 'PLAYER_HAND',
          remainingCount: 5,
          promptText: `🔥 ${cardTitle} คลิกเลือกการ์ดบนมือของคุณ 5 ใบเพื่อทิ้งลงนรก:`,
          onSelectHand: (hIdx) => {
            const d = caster.hand.splice(hIdx, 1)[0];
            resetCardStateForZoneChange(d);
            caster.graveyard.push(d);
          },
          onAllSelected: () => executeSatanDestruction()
        };
        setLog(gameState.pendingAction.promptText);
        renderGame();
        return;
      }

      // --- บล็อกที่ 16: แอสโมดิวส์ บาปราคะ (ASMODEUS_TOP3_SPELL) ---
      case 'ASMODEUS_TOP3_SPELL': {
        if (caster.deck.length === 0) {
          next();
          return;
        }
        const lookCount = Math.min(3, caster.deck.length);
        const topCards = [];
        for (let i = 0; i < lookCount; i++) {
          topCards.push(caster.deck.pop());
        }

        const finishAsmodeus = (pickedUid) => {
          let pickedCard = null;
          const remaining = [];
          topCards.forEach(c => {
            if (pickedUid && c.uid === pickedUid && !pickedCard) {
              pickedCard = c;
            } else {
              remaining.push(c);
            }
          });

          if (pickedCard) {
            resetCardStateForZoneChange(pickedCard);
            if (pickedCard.id === 'DMS01') {
              caster.darkDimension.push(pickedCard);
              setLog(`💋 ${cardTitle} พบ "สัญญาปีศาจ" — นำเข้าสู่ "มิติมืด" ทันที! (ยูนิทเผ่าปีศาจพลัง +1 ทั้งเกม)`);
            } else {
              caster.hand.push(pickedCard);
              setLog(`💋 ${cardTitle} หยิบเวทมนตร์ "${pickedCard.name}" ขึ้นมือ และนำใบที่เหลือไว้ใต้กอง!`);
            }
          } else {
            setLog(`💋 ${cardTitle} ดูการ์ด ${lookCount} ใบบนสุดแล้วนำไว้ใต้กอง`);
          }

          // นำการ์ดที่เหลือไปไว้ใต้กอง (ต้นอาร์เรย์ deck คือใต้กอง เพราะ pop() คือใบบนสุด)
          remaining.forEach(r => {
            resetCardStateForZoneChange(r);
            caster.deck.unshift(r);
          });
          checkGameOver();
          next();
        };

        const spellCandidates = topCards.filter(c => isSpellCard(c));
        if (spellCandidates.length === 0) {
          finishAsmodeus(null);
          return;
        }

        if (isAI) {
          const contract = spellCandidates.find(c => c.id === 'DMS01') || spellCandidates[0];
          finishAsmodeus(contract.uid);
          return;
        }

        const topNames = topCards.map(c => `${c.name} [${c.type}]`).join(' / ');
        const options = spellCandidates.map(sp => ({
          label: sp.id === 'DMS01'
            ? `🌌 เลือก "${sp.name}" -> นำเข้ามิติมืดทันที!`
            : `✨ หยิบเวทมนตร์ "${sp.name}" ขึ้นมือ`,
          color: sp.id === 'DMS01' ? '#7c3aed' : '#16a34a',
          onSelect: () => finishAsmodeus(sp.uid)
        }));
        options.push({
          label: 'ไม่หยิบ (นำทั้ง 3 ใบไปไว้ใต้กอง)',
          color: '#475569',
          onSelect: () => finishAsmodeus(null)
        });

        showChoiceModal(
          `💋 ${cardTitle} เปิดดู 3 ใบบนสุดของกอง`,
          `การ์ด 3 ใบบนสุดที่พบ: ${topNames}\nเลือกเวทมนตร์ไม่เกิน 1 ใบ (หากเป็น "สัญญาปีศาจ" จะนำเข้ามิติมืดทันที):`,
          options
        );
        return;
      }

      // --- บล็อกที่ 17: เบลเซบับ บาปตะกละ (BEELZEBUB_GLUTTONY_SKILL) ---
      case 'BEELZEBUB_GLUTTONY_SKILL': {
        if (sourceCard) {
          sourceCard.usedSkills = sourceCard.usedSkills || {};
          sourceCard.usedSkills['beelzebub_gluttony'] = true;
        }
        if (caster.graveyard.length < 2 || !sourceCard) {
          next();
          return;
        }

        const applyBeelzebubBuff = (returnedCount) => {
          caster.deck = shuffleDeck(caster.deck);
          sourceCard.beelzebubBuffThisTurn = true;
          setLog(`🍔 ${cardTitle} นำการ์ดจากดรอป ${returnedCount} ใบกลับเข้ากอง -> เทิร์นนี้ถ้าต่อสู้กับยูนิตที่พลังโจมตีเท่ากันจะชนะทันที และไม่ออกจากสนามจนจบเทิร์นเรา!`);
          next();
        };

        if (isAI || caster.graveyard.length === 2) {
          let cnt = 0;
          while (cnt < 2 && caster.graveyard.length > 0) {
            const c = caster.graveyard.pop();
            resetCardStateForZoneChange(c);
            caster.deck.push(c);
            cnt++;
          }
          applyBeelzebubBuff(cnt);
          return;
        }

        let returned = 0;
        const promptReturnNext = () => {
          if (caster.graveyard.length === 0) {
            applyBeelzebubBuff(returned);
            return;
          }
          const uniqueMap = new Map();
          caster.graveyard.forEach(c => { if (!uniqueMap.has(c.id)) uniqueMap.set(c.id, c); });
          const opts = Array.from(uniqueMap.values()).map(cardItem => ({
            label: `นำ "${cardItem.name}" กลับเข้ากอง (${returned + 1})`,
            color: '#0284c7',
            onSelect: () => {
              const gIdx = caster.graveyard.findIndex(g => g.id === cardItem.id);
              if (gIdx !== -1) {
                const c = caster.graveyard.splice(gIdx, 1)[0];
                resetCardStateForZoneChange(c);
                caster.deck.push(c);
                returned++;
              }
              promptReturnNext();
            }
          }));
          if (returned >= 2) {
            opts.push({
              label: `✅ พอแค่นี้ (นำกลับเข้ากองแล้ว ${returned} ใบ -> รับบัฟเบลเซบับ!)`,
              color: '#16a34a',
              onSelect: () => applyBeelzebubBuff(returned)
            });
          }
          showChoiceModal(
            `🍔 ${cardTitle} (เลือกแล้ว ${returned} ใบ — ต้องเลือกอย่างน้อย 2 ใบ)`,
            'เลือกการ์ดจากดรอป (นรก) เพื่อนำกลับเข้ากอง:',
            opts
          );
        };
        promptReturnNext();
        return;
      }

      // --- บล็อกที่ 18: ไอแบงค์บ้าเกม (BANK_SUMMON_TOP2) ---
      case 'BANK_SUMMON_TOP2': {
        if (caster.deck.length === 0) {
          next();
          return;
        }
        const lookCount = Math.min(2, caster.deck.length);
        const top2 = [];
        for (let i = 0; i < lookCount; i++) {
          top2.push(caster.deck.pop());
        }

        const resolveBankChoice = (chosenCard, unchosenCards) => {
          // นำการ์ดที่ไม่ได้เลือกกลับไปไว้บนกอง
          unchosenCards.forEach(u => {
            resetCardStateForZoneChange(u);
            caster.deck.push(u);
          });

          if (!chosenCard) {
            next();
            return;
          }

          resetCardStateForZoneChange(chosenCard);
          // หากใบที่เลือกเป็นเวทมนตร์ (วางบนช่องสนามมอนสเตอร์ไม่ได้) ให้นำขึ้นมือแทนเพื่อไม่ให้การ์ดสูญหาย
          if (chosenCard.type !== 'Monster') {
            caster.hand.push(chosenCard);
            setLog(`🎮 ${cardTitle} เปิด 2 ใบบนสุด เลือก "${chosenCard.name}" (เวทมนตร์ -> นำขึ้นมือ) และวางใบที่เหลือไว้บนกอง!`);
            next();
            return;
          }

          chosenCard.state = 'Stand';

          // ตรวจสอบเอฟเฟกต์พิเศษเมื่อลงสนามด้วยความสามารถของ "ไอแบงค์บ้าเกม":
          // 1) "ไอโอ๊ตบ้าการ์ตูน" (OM01): พลังโจมตี +2 และได้รับออโต้/1 เทิร์น ไม่ถูกทำลายหรือนำลงนรก
          if (chosenCard.id === 'OM01') {
            chosenCard.permPowerMod += 2;
            chosenCard.oatShieldAvailable = true;
            chosenCard.oatShieldUsedThisTurn = false;
          }

          const triggerAfterBankPlace = (placedSlot) => {
            if (chosenCard.id === 'OM01') {
              setLog(`🗡️ [ไอโอ๊ตบ้าการ์ตูน] ลงสนามด้วยสกิลของ "ไอแบงค์บ้าเกม" -> พลังโจมตี +2 (เป็น ${getEffectivePower(chosenCard, caster)}) และได้รับเกราะป้องกันการถูกทำลาย/ลงนรก เทิร์นละ 1 ครั้ง!`);
            }
            // 2) "ไอดีนบ้าHee" (OM07): เมื่อลงสนามด้วยสกิลของ "ไอแบงค์บ้าเกม" นำการ์ดจากนรก 3 ใบกลับเข้ากองแล้วสับกอง
            if (chosenCard.id === 'OM07' && caster.graveyard.length > 0) {
              let retCnt = 0;
              while (retCnt < 3 && caster.graveyard.length > 0) {
                const gCard = caster.graveyard.pop();
                resetCardStateForZoneChange(gCard);
                caster.deck.push(gCard);
                retCnt++;
              }
              caster.deck = shuffleDeck(caster.deck);
              setLog(`🤪 [ไอดีนบ้าHee] ลงสนามด้วยสกิลของ "ไอแบงค์บ้าเกม" -> นำการ์ดจากนรก ${retCnt} ใบกลับเข้ากองและสับกอง!`);
            }

            EffectEngine.triggerCardEffects(chosenCard, 'ON_SUMMON', {
              caster, opponent, sourceCard: chosenCard, sourceSlot: placedSlot, isAI
            }, next);
          };

          const emptySlot = caster.board.findIndex(m => m === null);
          if (emptySlot !== -1) {
            caster.board[emptySlot] = chosenCard;
            setLog(`🎮 ${cardTitle} เปิด 2 ใบบนสุด อัญเชิญ "${chosenCard.name}" ลงช่องที่ ${emptySlot + 1}!`);
            triggerAfterBankPlace(emptySlot);
          } else if (isAI) {
            caster.hand.push(chosenCard);
            setLog(`🎮 ${cardTitle} เปิด 2 ใบบนสุด นำ "${chosenCard.name}" ขึ้นมือ (สนามเต็ม)!`);
            next();
          } else {
            gameState.pendingAction = {
              type: 'CALL_FROM_EFFECT_SELECT_SLOT',
              cardToPlace: chosenCard,
              skipDefaultOnSummon: true,
              onAfterPlace: (placedSlot) => triggerAfterBankPlace(placedSlot !== undefined ? placedSlot : 0)
            };
            setLog(`🎮 ${cardTitle} สนามเต็ม 3 ช่อง — คลิกเลือกช่องบนสนามเพื่อวาง "${chosenCard.name}" ทับ!`);
            renderGame();
          }
        };

        if (isAI) {
          const preferUnit = top2.find(c => c.type === 'Monster' && (c.id === 'OM01' || c.id === 'OM07'))
            || top2.find(c => c.type === 'Monster')
            || top2[0];
          const others = top2.filter(c => c.uid !== preferUnit.uid);
          resolveBankChoice(preferUnit, others);
          return;
        }

        const options = top2.map(cardOpt => ({
          label: cardOpt.type === 'Monster'
            ? `⚔️ เลือกอัญเชิญ "${cardOpt.name}" (Power ${cardOpt.power}) ลงสนาม`
            : `✨ เลือก "${cardOpt.name}" (เวทมนตร์ -> นำขึ้นมือ)`,
          color: (cardOpt.id === 'OM01' || cardOpt.id === 'OM07') ? '#16a34a' : '#0284c7',
          onSelect: () => {
            const others = top2.filter(c => c.uid !== cardOpt.uid);
            resolveBankChoice(cardOpt, others);
          }
        }));

        showChoiceModal(
          `🎮 ${cardTitle} เปิดการ์ด ${lookCount} ใบบนสุดของกอง`,
          'เลือกการ์ด 1 ใบลงสนาม (และนำใบที่ไม่ได้เลือกกลับไปไว้บนกอง):',
          options
        );
        return;
      }

      // --- บล็อกที่ 19: ไอจิตบ้ากาม (JIT_CRAZY_DEBUFF) ---
      case 'JIT_CRAZY_DEBUFF': {
        if (caster.jitCrazyUpgraded) {
          this.executeSingleStep({ block: 'REDUCE_POWER', target: 'ALL_ENEMIES', amount: 1, duration: 'TURN' }, context, next);
        } else {
          this.executeSingleStep({ block: 'REDUCE_POWER', target: 'OPPONENT', count: 1, amount: 1, duration: 'TURN' }, context, next);
        }
        return;
      }

      // --- บล็อกที่ 20: ไออาร์มบ้าการ์ดเกม (ARM_TRIPLE_CHECK) ---
      case 'ARM_TRIPLE_CHECK': {
        const hasOat = caster.board.some(m => m !== null && m.id === 'OM01');
        const hasBank = caster.board.some(m => m !== null && m.id === 'OM02');
        const hasJitCrazy = caster.board.some(m => m !== null && m.id === 'OM03');

        const step3Check = () => {
          if (hasJitCrazy) {
            caster.jitCrazyUpgraded = true;
            opponent.board.forEach(m => {
              if (m && !m.immuneToEnemyEffectsUntilEndOfTurn) {
                m.tempPowerMod = (m.tempPowerMod || 0) - 1;
              }
            });
            setLog(`🃏 ${cardTitle} [เงื่อนไข 3: มีไอจิตบ้ากามบนสนาม] อัปเกรดสกิลไอจิตบ้ากามเป็นลดพลังทุกใบ และลดพลังยูนิทอีกฝ่ายทุกใบ -1 จนจบเทิร์น!`);
          }
          next();
        };

        const step2Check = () => {
          if (hasBank && sourceCard) {
            sourceCard.untilEnemyEndPowerMod = (sourceCard.untilEnemyEndPowerMod || 0) + 2;
            setLog(`🃏 ${cardTitle} [เงื่อนไข 2: มีไอแบงค์บ้าเกมบนสนาม] พลังโจมตีของ "${sourceCard.name}" +2 จนจบเทิร์นอีกฝั่ง!`);
          }
          step3Check();
        };

        if (hasOat && caster.graveyard.length > 0) {
          setLog(`🃏 ${cardTitle} [เงื่อนไข 1: มีไอโอ๊ตบ้าการ์ตูนบนสนาม] เลือกการ์ดจากนรกขึ้นมือไม่เกิน 1 ใบ!`);
          this.executeSingleStep({ block: 'RECOVER_FROM_GRAVE', count: 1 }, context, step2Check);
        } else {
          step2Check();
        }
        return;
      }

      // --- บล็อกที่ 21: ไอเหนือผู้มีคลิปแปลก (NUEA_CLIP_TOP3_SPELL & NUEA_CLIP_FREE_CAST) ---
      case 'NUEA_CLIP_TOP3_SPELL': {
        if (caster.deck.length === 0) {
          next();
          return;
        }
        const lookCount = Math.min(3, caster.deck.length);
        const top3 = [];
        for (let i = 0; i < lookCount; i++) {
          top3.push(caster.deck.pop());
        }

        const finishClipTop3 = (pickedUid) => {
          let picked = null;
          const rest = [];
          top3.forEach(c => {
            if (pickedUid && c.uid === pickedUid && !picked) picked = c;
            else rest.push(c);
          });
          if (picked) {
            resetCardStateForZoneChange(picked);
            caster.hand.push(picked);
            setLog(`📹 ${cardTitle} หยิบการ์ดเวทมนตร์ "${picked.name}" ขึ้นมือ และนำใบที่เหลือไว้ใต้กอง!`);
          } else {
            setLog(`📹 ${cardTitle} ดูการ์ด ${lookCount} ใบบนสุดแล้วนำไปไว้ใต้กอง`);
          }
          rest.forEach(r => {
            resetCardStateForZoneChange(r);
            caster.deck.unshift(r);
          });
          next();
        };

        const spells = top3.filter(c => isSpellCard(c));
        if (spells.length === 0) {
          finishClipTop3(null);
          return;
        }

        if (isAI) {
          finishClipTop3(spells[0].uid);
          return;
        }

        const topNames = top3.map(c => `${c.name} [${c.type}]`).join(' / ');
        const opts = spells.map(sp => ({
          label: `✨ หยิบเวทมนตร์ "${sp.name}" ขึ้นมือ`,
          color: '#16a34a',
          onSelect: () => finishClipTop3(sp.uid)
        }));
        opts.push({
          label: 'ไม่หยิบ (นำทั้งหมดไว้ใต้กอง)',
          color: '#475569',
          onSelect: () => finishClipTop3(null)
        });
        showChoiceModal(`📹 ${cardTitle} ดูการ์ด 3 ใบบนสุดของกอง`, `พบ: ${topNames}\nเลือกหยิบเวทมนตร์ไม่เกิน 1 ใบขึ้นมือ:`, opts);
        return;
      }

      case 'NUEA_CLIP_FREE_CAST': {
        const normalSpells = caster.hand
          .map((c, idx) => ({ card: c, idx }))
          .filter(item => item.card && item.card.type === 'NormalSpell');

        if (normalSpells.length === 0) {
          next();
          return;
        }

        const castWithoutQuota = (handIdx) => {
          const spellCard = caster.hand[handIdx];
          if (!spellCard) { next(); return; }
          const spellEff = (spellCard.effects || []).find(e => e.trigger === 'CAST_SPELL');
          if (!spellEff) { next(); return; }
          const subCtx = {
            caster,
            opponent,
            sourceCard: spellCard,
            spellHandIndex: handIdx,
            excludeHandIndex: handIdx,
            isAI
          };
          const check = this.canActivateEffect(spellEff, subCtx);
          if (!check.ok) {
            if (!isAI) setLog(`⚠️ ร่าย "${spellCard.name}" ไม่ได้: ${check.reason}`);
            next();
            return;
          }
          // ชดเชยโควต้า Normal Spell คืน 1 ครั้งเพื่อไม่เสียการจำกัดการใช้เวทมนตร์
          caster.spellQuota.normalUsed = Math.max(-1, caster.spellQuota.normalUsed - 1);
          setLog(`📹 ${cardTitle} สั่งใช้เวทมนตร์ "${spellCard.name}" จากบนมือโดยไม่เสียโควต้าเวทมนตร์!`);
          this.activateSpecificEffect(spellEff, subCtx, next);
        };

        if (isAI) {
          const validItem = normalSpells.find(item => {
            const spellEff = (item.card.effects || []).find(e => e.trigger === 'CAST_SPELL');
            if (!spellEff) return false;
            return this.canActivateEffect(spellEff, {
              caster,
              opponent,
              sourceCard: item.card,
              spellHandIndex: item.idx,
              excludeHandIndex: item.idx,
              isAI: true
            }).ok;
          });
          if (validItem) {
            castWithoutQuota(validItem.idx);
          } else {
            next();
          }
          return;
        }

        const opts = normalSpells.map(item => ({
          label: `✨ ร่าย "${item.card.name}" ฟรี (ไม่เสียโควต้า Normal Spell)`,
          color: '#0284c7',
          onSelect: () => castWithoutQuota(item.idx)
        }));
        opts.push({
          label: '❌ ยกเลิก',
          color: '#475569',
          onSelect: () => {
            if (sourceCard && sourceCard.usedSkills) {
              delete sourceCard.usedSkills['nuea_clip_free_spell'];
            }
            next();
          }
        });
        showChoiceModal(`📹 ${cardTitle}`, 'เลือกการ์ดเวทมนตร์จากบนมือเพื่อสั่งใช้งานโดยไม่เสียโควต้า:', opts);
        return;
      }

      // --- บล็อกที่ 22: ไอเจย์นักบิด (JAY_DISCARD_AND_DRAW) ---
      case 'JAY_DISCARD_AND_DRAW': {
        if (opponent.hand.length > 0) {
          const d = opponent.hand.pop();
          resetCardStateForZoneChange(d);
          opponent.graveyard.push(d);
          setLog(`🏍️ ${cardTitle} บังคับให้ฝ่ายตรงข้ามทิ้ง "${d.name}" 1 ใบ!`);
        }
        drawCards(caster, 1);
        setLog(`🏍️ ${cardTitle} ${caster.name} จั่วการ์ด 1 ใบ!`);
        next();
        return;
      }

      // --- บล็อกที่ 23: ไอดีนบ้าHee (DEAN_DRAW2_DISCARD1) ---
      case 'DEAN_DRAW2_DISCARD1': {
        drawCards(caster, 2);
        if (caster.hand.length === 0) {
          next();
          return;
        }
        if (isAI) {
          const d = (typeof isHardAI === 'function' && isHardAI())
            ? spliceBestAIDiscard(caster)
            : caster.hand.pop();
          if (d) {
            resetCardStateForZoneChange(d);
            caster.graveyard.push(d);
            if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(caster, d);
            setLog(`🤪 ${cardTitle} จั่วการ์ด 2 ใบ และทิ้ง "${d.name}" 1 ใบ!`);
          }
          next();
          return;
        }
        gameState.pendingAction = {
          type: 'MODULAR_SELECT_TARGET',
          targetZone: 'PLAYER_HAND',
          remainingCount: 1,
          promptText: `🤪 ${cardTitle} จั่วการ์ด 2 ใบแล้ว — คลิกเลือกการ์ดบนมือของคุณ 1 ใบเพื่อทิ้งลงนรก!`,
          onSelectHand: (hIdx) => {
            const d = caster.hand.splice(hIdx, 1)[0];
            resetCardStateForZoneChange(d);
            caster.graveyard.push(d);
            setLog(`🤪 ${cardTitle} ทิ้ง "${d.name}" จากมือลงนรกเรียบร้อย!`);
          },
          onAllSelected: () => next()
        };
        setLog(gameState.pendingAction.promptText);
        renderGame();
        return;
      }

      // --- บล็อกที่ 24: สงครามความบ้า (CRAZY_WAR_SEARCH_PAIR) ---
      case 'CRAZY_WAR_SEARCH_PAIR': {
        const pickedNames = [];
        let tookFromDeck = false;

        ['OM01', 'OM02'].forEach(targetId => {
          const gIdx = caster.graveyard.findIndex(c => c && c.id === targetId);
          if (gIdx !== -1) {
            const c = caster.graveyard.splice(gIdx, 1)[0];
            resetCardStateForZoneChange(c);
            caster.hand.push(c);
            pickedNames.push(`${c.name} (จากนรก)`);
          } else {
            const dIdx = caster.deck.findIndex(c => c && c.id === targetId);
            if (dIdx !== -1) {
              const c = caster.deck.splice(dIdx, 1)[0];
              resetCardStateForZoneChange(c);
              caster.hand.push(c);
              pickedNames.push(`${c.name} (จากกอง)`);
              tookFromDeck = true;
            }
          }
        });

        if (tookFromDeck) {
          caster.deck = shuffleDeck(caster.deck);
        }
        if (pickedNames.length > 0) {
          setLog(`⚔️ ${cardTitle} นำ ${pickedNames.join(' และ ')} ขึ้นมือสำเร็จ!`);
        } else {
          setLog(`ℹ️ ${cardTitle} ไม่พบ "ไอโอ๊ตบ้าการ์ตูน" หรือ "ไอแบงค์บ้าเกม" ในกองและนรก`);
        }
        next();
        return;
      }

      default:
        next();
    }
  }
};


/* ============================================================================
   หมวดที่ 5: ความสามารถของ Leader, Monster และการร่าย Spell (เชื่อมเข้ากับ EffectEngine)
   ============================================================================ */
function activateLeaderSkillPlayer() {
  const player = gameState.player;
  if (gameState.gameOver || gameState.activeTurn !== 'player') return;
  if (gameState.pendingAction) {
    setLog('⚠️ กรุณาเลือกเป้าหมายของเอฟเฟกต์ที่ค้างอยู่ให้เสร็จก่อน!');
    return;
  }

  // 🌌 รางดาว (L08): สั่งใช้งาน / 1 เทิร์น : นำการ์ดเวทมนตร์ไม่เกิน 1 ใบ จากกองหรือนรกขึ้นมือ
  if (player.leader.id === 'L08') {
    handleRangdaoLeaderActivation(player);
    return;
  }

  const leaderEffects = (player.leader.effects || []).filter(e => e.trigger === 'ACTIVATE_LEADER');
  if (leaderEffects.length === 0) {
    setLog(`ℹ️ ลีดเดอร์ "${player.leader.name}" เป็นความสามารถต่อเนื่อง/ออโต้ (คลิกขวาเพื่อดูรายละเอียดการ์ด)`);
    return;
  }

  if (gameState.phase !== 'Main Phase') {
    setLog(`⚠️ สกิลลีดเดอร์ ${player.leader.name} กดใช้ได้ใน Main Phase เท่านั้น!`);
    return;
  }

  const eff = leaderEffects[0];
  const ctx = { caster: player, opponent: gameState.ai, sourceCard: player.leader, isAI: false };
  const check = EffectEngine.canActivateEffect(eff, ctx);
  if (!check.ok) {
    setLog(`❌ ${check.reason}`);
    return;
  }

  askCardUseConfirmation(player.leader, 'ใช้สกิลลีดเดอร์', () => {
    gameState.selectedHandIndex = null;
    gameState.selectedAttackerSlot = null;
    EffectEngine.activateSpecificEffect(eff, ctx);
  });
}

// สั่งใช้งานความสามารถของ Monster บนสนาม (อ่านจากบล็อก ACTIVATE_MAIN ของการ์ดโดยตรง)
function activateMonsterOnBoardPlayer(slotIndex) {
  const player = gameState.player;
  const monster = player.board[slotIndex];
  if (!monster) return;

  // 🌌 TRAILBLAZER (RD01): สั่งใช้งานบนสนาม 1/เทิร์น นำการ์ดจากนรกเราไม่เกิน 2 ใบ กลับเข้ากอง
  if (monster.id === 'RD01') {
    checkSparkconCancelBeforeAction(player, monster, () => {
      handleTrailblazerBoardActivation(player, slotIndex);
    });
    return;
  }

  // 📖 มารอน (RP08): สั่งใช้งานบนสนาม 1/เทิร์น
  if (monster.id === 'RP08') {
    checkSparkconCancelBeforeAction(player, monster, () => {
      handleMarronBoardActivation(player, slotIndex);
    });
    return;
  }

  // 💫 น้องฮานาบิจาง (BT02_01): สั่งใช้งานบนสนาม 1/เทิร์น นำยูนิทนี้กลับขึ้นมือ และนำฮิบานะหรือการประสานแห่งปีติสุขจากนรกขึ้นมือ
  if (monster.id === 'BT02_01') {
    handleHanabiBoardActivation(player, slotIndex);
    return;
  }

  // 😈 ลิลิธ ผู้พิทักษ์พันธสัญญา (BT03_08): สั่งใช้งาน / 1 เทิร์น : นำการ์ดจากนรกฝั่งเราไม่เกิน 1 ใบเข้ามิติมืด
  if (monster.id === 'BT03_08') {
    handleLilithBoardActivation(player, slotIndex);
    return;
  }

  // 😈 แอสตารอธ ทูตแห่งขุมนรก (BT03_09): สั่งใช้งาน / 1 เทิร์น : เลือกการ์ดจากกองหรือนรกไม่เกิน 1 ใบเข้ามิติมืด แล้วจั่ว 1 ใบ
  if (monster.id === 'BT03_09') {
    handleAstarothBoardActivation(player, slotIndex);
    return;
  }

  const mainEffects = (monster.effects || []).filter(e => e.trigger === 'ACTIVATE_MAIN');
  if (mainEffects.length === 0) {
    setLog(`ℹ️ "${monster.name}" ไม่มีสกิลกดใช้บนสนาม (คลิกขวาเพื่อดูรายละเอียด หรือเข้าสู่ Battle Phase เพื่อสั่งโจมตี)`);
    return;
  }

  const ctx = { caster: player, opponent: gameState.ai, sourceCard: monster, sourceSlot: slotIndex, isAI: false };

  // กรณีมี 1 สกิลกดใช้บนสนาม
  if (mainEffects.length === 1) {
    const eff = mainEffects[0];
    const check = EffectEngine.canActivateEffect(eff, ctx);
    if (!check.ok) {
      setLog(`⚠️ ${check.reason}`);
      return;
    }
    askCardUseConfirmation(monster, eff.label || `ใช้ความสามารถของ "${monster.name}"`, () => {
      EffectEngine.activateSpecificEffect(eff, ctx);
    });
    return;
  }

  // กรณีมีหลายสกิลกดใช้ในใบเดียว (เช่น โทโดโรจิต M02)
  const options = mainEffects.map((eff, idx) => {
    const check = EffectEngine.canActivateEffect(eff, ctx);
    const used = monster.usedSkills && monster.usedSkills[eff.id];
    const statusSuffix = used ? ' (ใช้แล้ว)' : (!check.ok ? ' (เงื่อนไขไม่ครบ)' : '');
    return {
      label: `${eff.label || `สกิลที่ ${idx + 1}`}${statusSuffix}`,
      disabled: !check.ok,
      color: idx === 0 ? '#0284c7' : '#16a34a',
      onSelect: () => EffectEngine.activateSpecificEffect(eff, ctx)
    };
  });

  options.push({ label: '🔍 ดูรายละเอียดการ์ดใบนี้', color: '#6366f1', onSelect: () => openCardDetailModal(monster, player) });
  options.push({ label: '❌ ยกเลิก', color: '#475569', onSelect: () => renderGame() });

  showChoiceModal(`⚡ เลือกใช้ความสามารถของ ${monster.name}`, 'แต่ละความสามารถสั่งใช้ได้ตามเงื่อนไขที่ระบุ:', options);
}

// สั่งใช้งานการ์ดเวทมนตร์จากมือผ่าน EffectEngine
function initiatePlayerSpell(handIndex) {
  if (window.BOF_AUDIO) window.BOF_AUDIO.playSpell();
  const player = gameState.player;
  const spell = player.hand[handIndex];
  if (!spell) return;

  if (spell.type === 'LandSpell') {
    setLog(`🏰 "${spell.name}" เป็นแลนด์สเปล (LandSpell) — จะแสดงผลความสามารถก็ต่อเมื่ออยู่ใน "มิติมืด" เท่านั้น (ไม่สามารถกดร่ายจากมือแบบปกติได้)!`);
    return;
  }

  if (spell.type === 'NormalSpell' && player.spellQuota.normalUsed >= 1) {
    setLog('❌ คุณใช้โควต้า Normal Spell (1 ใบ/เทิร์น) ไปแล้วในเทิร์นนี้!');
    return;
  }
  if (spell.type === 'ReactionSpell' && player.spellQuota.reactionUsed >= 1) {
    setLog('❌ คุณใช้โควต้า Reaction Spell (1 ใบ/เทิร์น) ไปแล้วในเทิร์นนี้!');
    return;
  }

  if (spell.id === 'DS02') {
    setLog('ℹ️ "พวกเราจะช่วยเอง" เป็นการ์ดป้องกันเมื่ออีกฝ่ายโจมตี (ระบบจะเด้งถามอัตโนมัติเมื่ออีกฝ่ายโจมตีและคุณมียูนิตในนรกครบ 5 ใบ)');
    return;
  }
  if (spell.id === 'DNS03') {
    setLog('ℹ️ "เมเทโอ" เป็นเวทรีแอคเมื่ออีกฝ่ายโจมตี (ระบบจะเด้งถามอัตโนมัติเมื่ออีกฝ่ายโจมตีและบนสนามเรามียูนิทเผ่าไดโน 2 ใบขึ้นไป)');
    return;
  }
  if (spell.id === 'DMS02') {
    setLog('ℹ️ "คำเตือนต้องห้าม" เป็นเวทรีแอคเมื่ออีกฝ่ายโจมตีและเรามียูนิทเผ่า "ปีศาจ" บนสนาม (ระบบจะเด้งถามอัตโนมัติเมื่อถูกโจมตี)');
    return;
  }
  if (spell.id === 'OS03') {
    setLog('ℹ️ "เร็วขึ้นอีก!!!!!!" เป็นเวทรีแอคเมื่อ "ไอแบงค์บ้าเกม" โจมตี (ระบบจะเด้งถามอัตโนมัติเมื่อคุณสั่งไอแบงค์บ้าเกมโจมตี)');
    return;
  }
  if (spell.id === 'MD12') {
    setLog('ℹ️ "กฎแห่งวัฏจักร" เป็นเวทรีแอคเมื่ออีกฝ่ายโจมตี (ระบบจะเด้งถามอัตโนมัติเมื่ออีกฝ่ายโจมตี)');
    return;
  }
  if (spell.id === 'KG09') {
    setLog('ℹ️ "ไวเวอร์นการ์ด บาร์รี่" เป็นเวทรีแอคเมื่อถูกโจมตี (ระบบจะเด้งถามอัตโนมัติเมื่อถูกโจมตี)');
    return;
  }
  if (spell.id === 'RP09') {
    setLog('ℹ️ "โล่แสง อิโซลท์" เป็นเวทรีแอคเมื่อถูกโจมตี (ระบบจะเด้งถามอัตโนมัติเมื่อถูกโจมตี)');
    return;
  }
  if (spell.id === 'RD10') {
    setLog('ℹ️ "POM POM" เป็นเวทรีแอคเมื่อถูกโจมตี (ระบบจะเด้งถามอัตโนมัติเมื่อยูนิทหรือลีดเดอร์ถูกโจมตี)');
    return;
  }
  if (spell.id === 'KL11') {
    setLog('ℹ️ "DIVINE LIGHT" เป็นเวทรีแอคเมื่อถูกโจมตี (ระบบจะเด้งถามอัตโนมัติเมื่อยูนิทหรือลีดเดอร์ถูกโจมตี)');
    return;
  }
  if (spell.id === 'KL13') {
    setLog('ℹ️ "ONE-EYED TERROR" เป็นการ์ดที่แสดงผลเมื่อถูกทิ้ง (เมื่อถูกทิ้ง ลีดเดอร์ทั้ง 2 ฝั่งเสียพลังชีวิต 1 หน่วย)');
    return;
  }
  if (spell.id === 'RP10') {
    askCardUseConfirmation(spell, 'ใช้งานการ์ดเวทมนตร์ "ผู้นำพาความโชคดี เอโพน่า"', () => {
      gameState.selectedHandIndex = null;
      executeEponaHandSkill(player, spell, handIndex);
    });
    return;
  }
  if (spell.id === 'RP11') {
    if (!Array.isArray(player.graveyard) || player.graveyard.length < 2) {
      setLog('❌ ต้องมีการ์ดในกองนรกของคุณอย่างน้อย 2 ใบเพื่อนำกลับเข้ากอง!');
      return;
    }
    askCardUseConfirmation(spell, 'ใช้งานการ์ดเวทมนตร์ "มิโกะต้นไม้แห่งชีวิต เอเลน"', () => {
      gameState.selectedHandIndex = null;
      executeElenHandSkill(player, spell, handIndex);
    });
    return;
  }

  // 💥 สองตัวป่วน (BT02_06)
  if (spell.id === 'BT02_06') {
    executeChaosDuoSpell(player, spell, handIndex);
    return;
  }

  // 🎭 การประสานแห่งปีติสุข (BT02_07)
  if (spell.id === 'BT02_07') {
    executeHarmonyFusionSpell(player, spell, handIndex);
    return;
  }

  // 💣 ระเบิดฮานาบิ (BT02_08)
  if (spell.id === 'BT02_08') {
    executeHanabiBombSpell(player, spell, handIndex);
    return;
  }

  // 👁️ OMNIPRESENT EVIL (KL12)
  if (spell.id === 'KL12') {
    askCardUseConfirmation(spell, 'ใช้งานการ์ดเวทมนตร์ "OMNIPRESENT EVIL"', () => {
      gameState.selectedHandIndex = null;
      const curIdx = player.hand.findIndex(c => c.uid === spell.uid);
      if (curIdx === -1) return;
      const usedSpell = player.hand.splice(curIdx, 1)[0];
      player.spellQuota.normalUsed += 1;
      resetCardStateForZoneChange(usedSpell);
      player.graveyard.push(usedSpell);
      showCardShowcaseBanner(usedSpell, 'ร่าย OMNIPRESENT EVIL!', '👁️ อีกฝ่ายจั่ว 2 ใบ & เสียเลือด 1 HP!', '#dc2626', 1300);
      drawCards(gameState.ai, 2);
      applyLeaderEffectDamage(gameState.ai, 1, `👁️ [OMNIPRESENT EVIL] อีกฝ่ายจั่วการ์ด 2 ใบ และลีดเดอร์ฝ่ายตรงข้ามเสียพลังชีวิต 1 หน่วย!`);
      renderGame();
      checkGameOver();
    });
    return;
  }

  // 📖 THE BOOK OF VILE DARKNESS (BT02_14) & ถีบสวน (BT03_05)
  if (spell.id === 'BT02_14' || spell.id === 'BT03_05') {
    setLog(`ℹ️ "${spell.name}" เป็นเวทรีแอคเมื่อถูกโจมตี (ระบบจะเด้งถามอัตโนมัติเมื่อยูนิทหรือลีดเดอร์ถูกโจมตี)`);
    return;
  }

  // 🥩 UNBODIED FLESH (BT02_15)
  if (spell.id === 'BT02_15') {
    showChoiceModal(
      '🥩 UNBODIED FLESH (เวทมนตร์รีแอค)',
      `📜 ความสามารถ:\nเมื่อฝั่งตรงข้ามกำลังจะใช้การ์ดเวทมนตร์ สามารถยกเลิกความสามารถของการ์ดนั้น\n\nโควต้า Reaction Spell ของคุณ: ${player.spellQuota.reactionUsed >= 1 ? 'ใช้ไปแล้วในเทิร์นนี้ (0/1)' : 'พร้อมใช้งาน (1/1)'}\n\n💡 การ์ดใบนี้เป็น Reaction Spell สำหรับขัดขวางเวทมนตร์ของฝ่ายตรงข้าม:\nระบบจะเด้งป๊อปอัปให้สั่งใช้งานโดยอัตโนมัติทันทีเมื่ออีกฝ่ายสั่งร่ายเวทมนตร์ครับ`,
      [
        {
          label: '🎯 ทดสอบ: ให้ AI ร่ายเวทจำลองทันที (เพื่อทดสอบการเด้งป๊อปอัปขัดขวาง)',
          color: '#10b981',
          onSelect: () => {
            const ai = gameState.ai;
            if (!ai) return;
            ai.hand.push(createCardInstance(CARD_DATABASE.find(c => c.id === 'S01') || { id: 'S01', name: 'วันฟอจิต', type: 'NormalSpell' }, 'DUMMY-SPELL'));
            ai.spellQuota.normalUsed = 0;
            setLog('🎯 [ระบบทดสอบ] จำลองให้ AI สั่งร่ายเวท "วันฟอจิต" เพื่อทดสอบป๊อปอัป UNBODIED FLESH!');
            setTimeout(() => {
              executeAISpellCast(ai, ai.hand.length - 1, (sp) => {
                setLog(`✨ AI ร่ายเวท "${sp.name}" สำเร็จ (หากไม่ถูกยกเลิก)`);
                renderGame();
              });
            }, 300);
          }
        },
        {
          label: '❌ ปิดหน้าต่าง',
          color: '#475569',
          onSelect: () => renderGame()
        }
      ],
      { previewCards: [spell] }
    );
    return;
  }

  // ✨ Soul Gem (MD11): เข้ามิติมืด ส่ง Ultimate Madoka จากมือ/กอง/นรก เข้ามิติมืด (ถ้าจากมือ ให้จั่ว 1 ใบ)
  if (spell.id === 'MD11') {
    askCardUseConfirmation(spell, 'ใช้งานการ์ดเวทมนตร์ "Soul Gem"', () => {
      gameState.selectedHandIndex = null;
      const curIdx = player.hand.findIndex(c => c.uid === spell.uid);
      if (curIdx === -1) return;
      const usedSpell = player.hand.splice(curIdx, 1)[0];
      player.spellQuota.normalUsed += 1;
      resetCardStateForZoneChange(usedSpell);
      player.darkDimension.push(usedSpell);

      let ultimateCard = null;
      let fromHand = false;
      const handIdx = player.hand.findIndex(c => c && (c.id === 'MD09' || (c.name && c.name.toLowerCase().includes('ultimate madoka'))));
      if (handIdx !== -1) {
        ultimateCard = player.hand.splice(handIdx, 1)[0];
        fromHand = true;
      } else {
        const deckIdx = player.deck.findIndex(c => c && (c.id === 'MD09' || (c.name && c.name.toLowerCase().includes('ultimate madoka'))));
        if (deckIdx !== -1) {
          ultimateCard = player.deck.splice(deckIdx, 1)[0];
          player.deck = shuffleDeck(player.deck);
        } else {
          const graveIdx = player.graveyard.findIndex(c => c && (c.id === 'MD09' || (c.name && c.name.toLowerCase().includes('ultimate madoka'))));
          if (graveIdx !== -1) {
            ultimateCard = player.graveyard.splice(graveIdx, 1)[0];
          }
        }
      }
      if (ultimateCard) {
        resetCardStateForZoneChange(ultimateCard);
        player.darkDimension.push(ultimateCard);
        if (fromHand) {
          drawCards(player, 1);
          setLog(`✨ [Soul Gem] ส่ง "Soul Gem" เข้าสู่มิติมืด และส่ง "Ultimate Madoka" จากมือไปมิติมืด -> ได้จั่วการ์ด 1 ใบ!`);
        } else {
          setLog(`✨ [Soul Gem] ส่ง "Soul Gem" เข้าสู่มิติมืด และส่ง "Ultimate Madoka" จากกอง/นรกเข้าสู่มิติมืดเรียบร้อย!`);
        }
      } else {
        setLog(`✨ [Soul Gem] ส่ง "Soul Gem" เข้าสู่มิติมืดเรียบร้อย!`);
      }
      renderGame();
    });
    return;
  }

  // 💖 ความรักที่แท้จริง (BT01_12): นำการ์ดใบนี้เข้าสู่มิติมืด ยูนิทบนสนามเราจะไม่ถูกทำลายจากความสามารถของอีกฝั่งจนจบเกม
  if (spell.id === 'BT01_12') {
    askCardUseConfirmation(spell, 'ใช้งานการ์ดเวทมนตร์ "ความรักที่แท้จริง"', () => {
      gameState.selectedHandIndex = null;
      const curIdx = player.hand.findIndex(c => c.uid === spell.uid);
      if (curIdx === -1) return;
      const usedSpell = player.hand.splice(curIdx, 1)[0];
      player.spellQuota.normalUsed += 1;
      resetCardStateForZoneChange(usedSpell);
      if (!player.darkDimension) player.darkDimension = [];
      player.darkDimension.push(usedSpell);
      setLog(`💖 [ความรักที่แท้จริง] นำ "${usedSpell.name}" เข้าสู่มิติมืด! ยูนิทบนสนามเราจะไม่ถูกทำลายจากความสามารถของอีกฝ่ายจนจบเกม!`);
      renderGame();
    });
    return;
  }

  // 💖 หัวใจของสาวน้อยเวทมนตร์ (MD10): เลือกการ์ดในกองลงนรก 2 ใบ สับกองแล้วจั่ว 1 ใบ
  if (spell.id === 'MD10') {
    if (player.deck.length === 0) {
      setLog('❌ กองการ์ดของคุณว่างเปล่า ไม่สามารถใช้งานการ์ดนี้ได้!');
      return;
    }
    askCardUseConfirmation(spell, 'ใช้งานการ์ดเวทมนตร์ "หัวใจของสาวน้อยเวทมนตร์"', () => {
      gameState.selectedHandIndex = null;
      const curIdx = player.hand.findIndex(c => c.uid === spell.uid);
      if (curIdx !== -1) {
        const usedSpell = player.hand.splice(curIdx, 1)[0];
        player.spellQuota.normalUsed += 1;
        resetCardStateForZoneChange(usedSpell);
        player.graveyard.push(usedSpell);
      }

      const pickCardToGrave = (stepNum, onDone) => {
        if (player.deck.length === 0) {
          onDone();
          return;
        }
        const choices = player.deck.map((c, dIdx) => ({
          label: `💀 เลือก "${c.name}" (${c.type})`,
          color: '#ec4899',
          onSelect: () => {
            const sent = player.deck.splice(dIdx, 1)[0];
            resetCardStateForZoneChange(sent);
            player.graveyard.push(sent);
            setLog(`💖 [หัวใจของสาวน้อยเวทมนตร์] ส่ง "${sent.name}" ใบที่ ${stepNum} จากกองลงนรก!`);
            onDone();
          }
        }));
        showChoiceModal(`💖 หัวใจของสาวน้อยเวทมนตร์: เลือกใบที่ ${stepNum}/2`, 'เลือกการ์ด 1 ใบจากกองเพื่อส่งลงนรก:', choices);
      };

      pickCardToGrave(1, () => {
        pickCardToGrave(2, () => {
          player.deck = shuffleDeck(player.deck);
          drawCards(player, 1);
          setLog('💖 [หัวใจของสาวน้อยเวทมนตร์] สับกองการ์ดแล้วจั่วการ์ด 1 ใบเรียบร้อย!');
          renderGame();
        });
      });
    });
    return;
  }

  // 👻 โอ้ยใครเกาะหลัง!!! (BT03_06) & 🦎 ลิซาร์ดโซลเจอร์ คอนโร (KG08): นำ Monster จากกองลงนรก 1 ใบ จั่ว 2 ใบ
  if (spell.id === 'KG08' || spell.id === 'BT03_06') {
    const monstersInDeck = player.deck.filter(c => c && c.type === 'Monster');
    if (monstersInDeck.length === 0) {
      setLog('❌ ไม่มี Monster ในกองการ์ดให้ส่งลงนรก!');
      return;
    }
    const spellName = spell.id === 'BT03_06' ? 'โอ้ยใครเกาะหลัง!!!' : 'ลิซาร์ดโซลเจอร์ คอนโร';
    const tag = spell.id === 'BT03_06' ? '👻 [โอ้ยใครเกาะหลัง!!!]' : '🦎 [คอนโร]';
    askCardUseConfirmation(spell, `ใช้งานการ์ดเวทมนตร์ "${spellName}"`, () => {
      gameState.selectedHandIndex = null;
      const curIdx = player.hand.findIndex(c => c.uid === spell.uid);
      if (curIdx !== -1) {
        const usedSpell = player.hand.splice(curIdx, 1)[0];
        player.spellQuota.normalUsed += 1;
        resetCardStateForZoneChange(usedSpell);
        player.graveyard.push(usedSpell);
      }
      const choices = monstersInDeck.map(m => ({
        label: `💀 ส่ง "${m.name}" ลงนรก`,
        color: '#dc2626',
        onSelect: () => {
          const dIdx = player.deck.findIndex(c => c.uid === m.uid);
          if (dIdx !== -1) {
            const sent = player.deck.splice(dIdx, 1)[0];
            resetCardStateForZoneChange(sent);
            player.graveyard.push(sent);
            player.deck = shuffleDeck(player.deck);
            drawCards(player, 2);
            setLog(`${tag} นำ "${sent.name}" จากกองลงนรก และจั่วการ์ด 2 ใบ!`);
            renderGame();
          }
        }
      }));
      showChoiceModal(`${tag}: เลือกยูนิทจากกอง`, 'เลือกยูนิท 1 ใบเพื่อส่งลงนรก:', choices);
    });
    return;
  }

  // ⛓️ โซ่ตรวนมิติมืด (BT03_11): นำการ์ดบนมือเราเข้ามิติมืด 1 ใบ จากนั้นจั่วการ์ด 2 ใบ
  if (spell.id === 'BT03_11') {
    if (player.hand.length <= 1) {
      setLog('❌ ต้องมีการ์ดบนมือใบอื่นอย่างน้อย 1 ใบเพื่อส่งเข้าสู่มิติมืด!');
      return;
    }
    askCardUseConfirmation(spell, 'ใช้งานการ์ดเวทมนตร์ "โซ่ตรวนมิติมืด"', () => {
      gameState.selectedHandIndex = null;
      const curIdx = player.hand.findIndex(c => c.uid === spell.uid);
      if (curIdx === -1) return;
      const usedSpell = player.hand.splice(curIdx, 1)[0];
      player.spellQuota.normalUsed += 1;
      resetCardStateForZoneChange(usedSpell);
      player.graveyard.push(usedSpell);

      const otherHand = player.hand.slice();
      const handChoices = otherHand.map(c => ({
        label: `นำ "${c.name}" เข้าสู่มิติมืด`,
        color: '#8b5cf6',
        onSelect: () => {
          const actualIdx = player.hand.findIndex(x => x.uid === c.uid);
          if (actualIdx !== -1) {
            const picked = player.hand.splice(actualIdx, 1)[0];
            resetCardStateForZoneChange(picked);
            if (!player.darkDimension) player.darkDimension = [];
            player.darkDimension.push(picked);
            setLog(`⛓️ [โซ่ตรวนมิติมืด] นำ "${picked.name}" เข้าสู่มิติมืด -> จั่วการ์ด 2 ใบ!`);
            drawCards(player, 2);
            renderGame();
          }
        }
      }));
      showChoiceModal(
        '⛓️ สั่งใช้งาน: โซ่ตรวนมิติมืด',
        'เลือกการ์ดบนมือ 1 ใบเพื่อนำเข้าสู่มิติมืด จากนั้นจะจั่วการ์ด 2 ใบ:',
        handChoices,
        { previewCards: otherHand }
      );
    });
    return;
  }

  // 🔥 ลีเจี้ยน เมท (KG10): มี The X และ The End ในนรก -> อีกฝ่ายทิ้งมือ 2 ใบ หรือ เสียเลือด 1 HP
  if (spell.id === 'KG10') {
    const hasTheX = player.graveyard.some(c => c && c.id === 'KG04' && isDragonicOverlordTheX(c));
    const hasTheEnd = player.graveyard.some(c => c && c.id === 'KG02');
    if (!hasTheX || !hasTheEnd) {
      setLog('❌ ต้องมีการ์ดที่มี "the x" และ "the end" ในนรกของคุณอย่างละ 1 ใบก่อน!');
      return;
    }
    askCardUseConfirmation(spell, 'ใช้งานการ์ดเวทมนตร์ "ลีเจี้ยน เมท"', () => {
      gameState.selectedHandIndex = null;
      const curIdx = player.hand.findIndex(c => c.uid === spell.uid);
      if (curIdx !== -1) {
        const usedSpell = player.hand.splice(curIdx, 1)[0];
        player.spellQuota.normalUsed += 1;
        resetCardStateForZoneChange(usedSpell);
        player.graveyard.push(usedSpell);
      }
      const opp = gameState.ai;
      const isPvpRemote = (typeof pvpState !== 'undefined' && pvpState.isMultiplayer && pvpState.conn && pvpState.conn.open);
      if (isPvpRemote) {
        if (opp.hand.length < 2) {
          opp.leader.hp = Math.max(0, opp.leader.hp - 1);
          setLog(`🔥 [ลีเจี้ยน เมท] ฝ่ายตรงข้ามมีการ์ดบนมือไม่ถึง 2 ใบ -> ลีดเดอร์เสียพลังชีวิต 1 หน่วย (เหลือ ${opp.leader.hp}/6)!`);
          if (typeof checkLeaderDamagedTriggers === 'function') checkLeaderDamagedTriggers(opp);
          checkGameOver();
          renderGame();
          return;
        }
        requestPvpChoice(
          '🔥 ฝ่ายตรงข้ามใช้เวทมนตร์ "ลีเจี้ยน เมท"',
          'เลือกทิ้งการ์ดบนมือของคุณ 2 ใบ หรือเลือกให้ลีดเดอร์เสียพลังชีวิต 1 หน่วย:',
          [
            { label: '🗑️ ทิ้งการ์ดบนมือ 2 ใบ', color: '#dc2626' },
            { label: '💔 ไม่ทิ้งการ์ด (ลีดเดอร์เสียพลังชีวิต 1 HP)', color: '#7f1d1d' }
          ],
          (choiceIdx) => {
            if (choiceIdx === 0 && opp.hand.length >= 2) {
              const discardOneByOne = (remaining) => {
                if (remaining <= 0 || opp.hand.length === 0) {
                  renderGame();
                  return;
                }
                const handOpts = opp.hand.map(c => ({
                  label: `🗑️ ทิ้ง "${c.name}"`,
                  color: '#dc2626'
                }));
                requestPvpChoice(
                  `🔥 ลีเจี้ยน เมท: เลือกการ์ดที่จะทิ้ง (เหลืออีก ${remaining} ใบ)`,
                  'เลือกการ์ดบนมือของคุณ 1 ใบเพื่อทิ้งลงนรก:',
                  handOpts,
                  (pickIdx) => {
                    const idx = (pickIdx >= 0 && pickIdx < opp.hand.length) ? pickIdx : 0;
                    const d = opp.hand.splice(idx, 1)[0];
                    resetCardStateForZoneChange(d);
                    opp.graveyard.push(d);
                    setLog(`🔥 [ลีเจี้ยน เมท] ฝ่ายตรงข้ามทิ้ง "${d.name}" ลงนรก!`);
                    checkDiscardTriggers(opp, d);
                    waitForAllDecisionsDone(() => discardOneByOne(remaining - 1));
                  }
                );
              };
              discardOneByOne(2);
            } else {
              opp.leader.hp = Math.max(0, opp.leader.hp - 1);
              setLog(`🔥 [ลีเจี้ยน เมท] ฝ่ายตรงข้ามเลือกให้ลีดเดอร์เสียพลังชีวิต 1 หน่วย (เหลือ ${opp.leader.hp}/6)!`);
              if (typeof checkLeaderDamagedTriggers === 'function') checkLeaderDamagedTriggers(opp);
              checkGameOver();
              renderGame();
            }
          }
        );
        return;
      }
      if (opp.hand.length >= 2) {
        for (let i = 0; i < 2; i++) {
          const d = opp.hand.pop();
          resetCardStateForZoneChange(d);
          opp.graveyard.push(d);
          checkDiscardTriggers(opp, d);
        }
        setLog(`🔥 [ลีเจี้ยน เมท] ฝ่ายตรงข้ามเลือกทิ้งการ์ดบนมือ 2 ใบ!`);
      } else {
        opp.leader.hp = Math.max(0, opp.leader.hp - 1);
        setLog(`🔥 [ลีเจี้ยน เมท] ฝ่ายตรงข้ามเสียพลังชีวิต 1 หน่วย (เหลือ ${opp.leader.hp}/6)!`);
        if (typeof checkLeaderDamagedTriggers === 'function') checkLeaderDamagedTriggers(opp);
        checkGameOver();
      }
      renderGame();
    });
    return;
  }

  // 🌪️ ฮีทช็อต ดราก้อน (KG11): ทั้งสองฝ่ายนำการ์ดบนสนามและมือกลับเข้ากอง แล้วจั่ว 2 ใบ
  if (spell.id === 'KG11') {
    askCardUseConfirmation(spell, 'ใช้งานการ์ดเวทมนตร์ "ฮีทช็อต ดราก้อน"', () => {
      gameState.selectedHandIndex = null;
      const curIdx = player.hand.findIndex(c => c.uid === spell.uid);
      if (curIdx !== -1) {
        const usedSpell = player.hand.splice(curIdx, 1)[0];
        player.spellQuota.normalUsed += 1;
        resetCardStateForZoneChange(usedSpell);
        player.graveyard.push(usedSpell);
      }
      [gameState.player, gameState.ai].forEach(side => {
        side.board.forEach((m, s) => {
          if (m) {
            side.board[s] = null;
            resetCardStateForZoneChange(m);
            side.deck.push(m);
          }
        });
        while (side.hand.length > 0) {
          const h = side.hand.pop();
          resetCardStateForZoneChange(h);
          side.deck.push(h);
        }
        side.deck = shuffleDeck(side.deck);
        drawCards(side, 2);
      });
      setLog('🔥🌪️ [ฮีทช็อต ดราก้อน] ทั้งสองฝ่ายนำการ์ดบนสนามและบนมือกลับเข้ากอง สับกอง แล้วจั่วการ์ดคนละ 2 ใบ!');
      renderGame();
    });
    return;
  }

  const spellEffect = (spell.effects || []).find(e => e.trigger === 'CAST_SPELL');
  if (!spellEffect) return;

  if (!spell.uid) {
    spell.uid = `spell_${spell.id || 'card'}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
  }

  const ctx = {
    caster: player,
    opponent: gameState.ai,
    sourceCard: spell,
    spellHandIndex: handIndex,
    excludeHandIndex: handIndex,
    isAI: false
  };

  const check = EffectEngine.canActivateEffect(spellEffect, ctx);
  if (!check.ok) {
    setLog(`⚠️ ใช้ "${spell.name}" ไม่ได้: ${check.reason}`);
    return;
  }

  askCardUseConfirmation(spell, `ใช้งานการ์ดเวทมนตร์ "${spell.name}"`, () => {
    gameState.selectedHandIndex = null;
    EffectEngine.activateSpecificEffect(spellEffect, ctx);
  });
}

// ==================== ระบบอัญเชิญไฮบริด (เด็คไดโน: อินโดมินัสเร็กซ์ / อินโดแรปเตอร์) ====================
// ค้นหาการ์ดวัตถุดิบที่มีชื่อตรงกับคำที่ระบุ (เช่น "ทีเร็กซ์" จะตรงกับ "ทีเร็กซ์ — ราชันนักล่า") จาก นรก, มือ หรือ สนาม
function getHybridMaterialCandidates(contestant, nameKeyword, excludeUids = new Set()) {
  const results = [];
  if (!contestant || !nameKeyword) return results;

  // เรียงลำดับความสะดวก: นรก -> มือ -> สนาม
  contestant.graveyard.forEach(c => {
    if (c && !excludeUids.has(c.uid) && hasCardName(c, nameKeyword)) {
      results.push({ card: c, zone: 'grave', zoneLabel: 'จากนรก' });
    }
  });
  contestant.hand.forEach(c => {
    if (c && !excludeUids.has(c.uid) && hasCardName(c, nameKeyword)) {
      results.push({ card: c, zone: 'hand', zoneLabel: 'จากบนมือ' });
    }
  });
  contestant.board.forEach((c, slotIdx) => {
    if (c && !excludeUids.has(c.uid) && hasCardName(c, nameKeyword)) {
      results.push({ card: c, zone: 'board', slotIdx, zoneLabel: `จากสนาม (ช่อง ${slotIdx + 1})` });
    }
  });
  return results;
}

function canSummonHybridCard(contestant, hybridCard) {
  if (!contestant || !hybridCard || !Array.isArray(hybridCard.hybridMaterials)) return false;
  const [matA, matB] = hybridCard.hybridMaterials;
  const exclude = new Set([hybridCard.uid]);
  const listA = getHybridMaterialCandidates(contestant, matA, exclude);
  for (const itemA of listA) {
    const nextExclude = new Set([hybridCard.uid, itemA.card.uid]);
    const listB = getHybridMaterialCandidates(contestant, matB, nextExclude);
    if (listB.length > 0) return true;
  }
  return false;
}

function removeCardToDarkDimension(contestant, item) {
  if (!contestant || !item || !item.card) return null;
  const targetUid = item.card.uid;
  let removed = null;

  if (item.zone === 'grave') {
    const idx = contestant.graveyard.findIndex(c => c && c.uid === targetUid);
    if (idx !== -1) removed = contestant.graveyard.splice(idx, 1)[0];
  } else if (item.zone === 'hand') {
    const idx = contestant.hand.findIndex(c => c && c.uid === targetUid);
    if (idx !== -1) removed = contestant.hand.splice(idx, 1)[0];
  } else if (item.zone === 'board') {
    const sIdx = contestant.board.findIndex(c => c && c.uid === targetUid);
    if (sIdx !== -1) {
      removed = contestant.board[sIdx];
      fxCardDestroyed(contestant, sIdx, removed);
      contestant.board[sIdx] = null;
    }
  }

  if (removed) {
    resetCardStateForZoneChange(removed);
    contestant.darkDimension.push(removed);
  }
  return removed;
}

function handleDinoHybridHandMenu(handIndex) {
  const player = gameState.player;
  const card = player.hand[handIndex];
  if (!card || !Array.isArray(card.hybridMaterials)) return;

  const [matA, matB] = card.hybridMaterials;
  if (!canSummonHybridCard(player, card)) {
    setLog(`🚫 ไม่สามารถอัญเชิญ "${card.name}" ได้! ต้องมีการ์ดที่มีชื่อ "${matA}" และ "${matB}" อยู่ใน มือ, สนาม หรือ นรก เพื่อส่งไปมิติมืด!`);
    return;
  }

  const excludeA = new Set([card.uid]);
  const candidatesA = getHybridMaterialCandidates(player, matA, excludeA);

  // กรองให้เหลือตัวเลือกตามโซนที่ไม่ซ้ำกันเพื่อความกระชับ
  const uniqueA = [];
  const seenKeyA = new Set();
  candidatesA.forEach(item => {
    const nextExclude = new Set([card.uid, item.card.uid]);
    if (getHybridMaterialCandidates(player, matB, nextExclude).length === 0) return;
    const key = `${item.zone}_${item.card.id}_${item.slotIdx !== undefined ? item.slotIdx : ''}`;
    if (!seenKeyA.has(key)) {
      seenKeyA.add(key);
      uniqueA.push(item);
    }
  });

  const optionsA = uniqueA.map(itemA => ({
    label: `🧬 ส่ง "${itemA.card.name}" [${itemA.zoneLabel}] ไปมิติมืด`,
    color: itemA.zone === 'grave' ? '#7c3aed' : itemA.zone === 'hand' ? '#0284c7' : '#d97706',
    onSelect: () => {
      const excludeB = new Set([card.uid, itemA.card.uid]);
      const candidatesB = getHybridMaterialCandidates(player, matB, excludeB);
      const uniqueB = [];
      const seenKeyB = new Set();
      candidatesB.forEach(itemB => {
        const key = `${itemB.zone}_${itemB.card.id}_${itemB.slotIdx !== undefined ? itemB.slotIdx : ''}`;
        if (!seenKeyB.has(key)) {
          seenKeyB.add(key);
          uniqueB.push(itemB);
        }
      });

      const optionsB = uniqueB.map(itemB => ({
        label: `🧬 ส่ง "${itemB.card.name}" [${itemB.zoneLabel}] ไปมิติมืด -> อัญเชิญ "${card.name}"!`,
        color: '#16a34a',
        onSelect: () => executeHybridSummon(player, card.uid, itemA, itemB)
      }));
      optionsB.push({ label: '❌ ยกเลิก', color: '#475569', onSelect: () => renderGame() });

      showChoiceModal(
        `🦖 อัญเชิญไฮบริด: ${card.name} (ขั้นที่ 2/2)`,
        `เลือกการ์ดที่มีชื่อ "${matB}" จาก มือ, สนาม หรือ นรก เพื่อส่งไปมิติมืด:`,
        optionsB
      );
    }
  }));

  optionsA.push({ label: '❌ ยกเลิก', color: '#475569', onSelect: () => renderGame() });

  showChoiceModal(
    `🦖 อัญเชิญไฮบริด: ${card.name} (ขั้นที่ 1/2)`,
    `เลือกการ์ดที่มีชื่อ "${matA}" จาก มือ, สนาม หรือ นรก เพื่อส่งไปมิติมืด:\n\n📜 ความสามารถ:\n${getCardDescription(card)}`,
    optionsA
  );
}

function executeHybridSummon(contestant, hybridCardUid, matItemA, matItemB) {
  removeCardToDarkDimension(contestant, matItemA);
  removeCardToDarkDimension(contestant, matItemB);

  const hIdx = contestant.hand.findIndex(c => c && c.uid === hybridCardUid);
  if (hIdx === -1) {
    renderGame();
    return;
  }

  const hybridCard = contestant.hand.splice(hIdx, 1)[0];
  resetCardStateForZoneChange(hybridCard);
  hybridCard.state = 'Stand';

  const emptySlot = contestant.board.findIndex(m => m === null);
  if (emptySlot !== -1) {
    contestant.board[emptySlot] = hybridCard;
    setLog(`🦖 [ไฮบริด] ส่ง "${matItemA.card.name}" และ "${matItemB.card.name}" ไปมิติมืด -> อัญเชิญ "${hybridCard.name}" ลงช่องที่ ${emptySlot + 1} สำเร็จ!`);
    renderGame();
  } else if (contestant !== gameState.player) {
    const ovSlot = (typeof pickBestAIOverwriteSlot === 'function') ? pickBestAIOverwriteSlot(contestant) : 0;
    const overwritten = sendOverwrittenMonsterToGrave(contestant, ovSlot);
    contestant.board[ovSlot] = hybridCard;
    setLog(`🦖 [ไฮบริด] ส่ง "${matItemA.card.name}" และ "${matItemB.card.name}" ไปมิติมืด -> AI อัญเชิญ "${hybridCard.name}" วางทับ "${overwritten.name}" บนสนาม AI สำเร็จ!`);
    renderGame();
  } else {
    gameState.pendingAction = {
      type: 'CALL_FROM_EFFECT_SELECT_SLOT',
      targetContestant: contestant,
      cardToPlace: hybridCard,
      onAfterPlace: null
    };
    setLog(`🦖 [ไฮบริด] สนามเต็ม 3 ช่อง — คลิกเลือกช่องบนสนามของคุณเพื่อวาง "${hybridCard.name}" ทับ!`);
    renderGame();
  }
}

// ฟังก์ชันช่วยเหลือสำหรับ AI และความสามารถเฉพาะของเด็คเหนือ/วันสิ้นโลก
function triggerEndeSkill(contestant, slotIndex) {
  const ende = contestant.board[slotIndex];
  if (!ende) return;
  const eff = (ende.effects || []).find(e => e.id === 'endeBoost');
  const other = contestant === gameState.player ? gameState.ai : gameState.player;
  if (eff) {
    EffectEngine.activateSpecificEffect(eff, {
      caster: contestant,
      opponent: other,
      sourceCard: ende,
      sourceSlot: slotIndex,
      isAI: contestant !== gameState.player
    });
  }
}

function executeHawksSearch(contestant, slotIndex, sourceZone) {
  const hawks = contestant.board[slotIndex];
  if (!hawks) return;
  const zoneArr = sourceZone === 'deck' ? contestant.deck : contestant.graveyard;
  const idx = zoneArr.findIndex(c => c.id === 'M05');
  if (idx === -1) return;
  hawks.permPowerMod -= 2;
  hawks.usedSkills.hawksSearch = true;
  const found = zoneArr.splice(idx, 1)[0];
  resetCardStateForZoneChange(found);
  contestant.hand.push(found);
  if (sourceZone === 'deck') contestant.deck = shuffleDeck(contestant.deck);
  setLog(`🦅 [${contestant.name}] "ฮออ์กส์ฟีม" ลดพลัง -2 นำ "เอ็นเดจิต" ขึ้นมือเรียบร้อย!`);
  renderGame();
}

function triggerDejitLeaderStartTurn(contestant, onComplete = null) {
  if (!contestant.leader || contestant.leader.id !== 'L01') {
    if (onComplete) onComplete();
    return;
  }
  const graveMonsters = (contestant.graveyard || []).filter(c => c && c.type === 'Monster');
  if (graveMonsters.length === 0) {
    if (onComplete) onComplete();
    return;
  }

  if (contestant !== gameState.player) {
    let bestMonster = graveMonsters[0];
    let maxP = -1;
    graveMonsters.forEach(m => {
      const p = m.power || 0;
      if (p > maxP) { maxP = p; bestMonster = m; }
    });
    const gIdx = contestant.graveyard.indexOf(bestMonster);
    if (gIdx !== -1) {
      const card = contestant.graveyard.splice(gIdx, 1)[0];
      resetCardStateForZoneChange(card);
      contestant.hand.push(card);
      setLog(`👑 [AI มายฮีโร่ เดจิต] นำ "${card.name}" 1 ใบจากนรกขึ้นมือ!`);
    }
    renderGame();
    if (onComplete) onComplete();
    return;
  }

  const uniqueMonsters = new Map();
  graveMonsters.forEach(m => { if (!uniqueMonsters.has(m.id)) uniqueMonsters.set(m.id, m); });

  const choices = Array.from(uniqueMonsters.values()).map(m => ({
    label: `นำยูนิท "${m.name}" (Power ${m.power || 0}) ขึ้นมือ`,
    color: '#22c55e',
    card: m,
    cardId: m.id,
    onSelect: () => {
      const gIdx = contestant.graveyard.findIndex(c => c && c.id === m.id);
      if (gIdx !== -1) {
        const card = contestant.graveyard.splice(gIdx, 1)[0];
        resetCardStateForZoneChange(card);
        contestant.hand.push(card);
        setLog(`👑 [มายฮีโร่ เดจิต] นำ "${card.name}" 1 ใบจากนรกขึ้นมือสำเร็จ!`);
        renderGame();
      }
      if (onComplete) onComplete();
    }
  }));

  choices.push({
    label: 'ไม่นำขึ้นมือ (ข้าม)',
    color: '#475569',
    onSelect: () => {
      renderGame();
      if (onComplete) onComplete();
    }
  });

  showChoiceModal(
    '👑 ออโต้เมื่อเข้าเทิร์น: มายฮีโร่ เดจิต',
    'คุณสามารถหยิบการ์ดยูนิท 1 ใบจากนรกขึ้นมือได้:',
    choices
  );
}

function triggerKhunNueaStartTurn(contestant, onComplete = null) {
  if (!contestant.leader || contestant.leader.id !== 'L02') {
    if (onComplete) onComplete();
    return;
  }
  const inGraveIdx = contestant.graveyard.findIndex(c => c.id === 'NM01');
  const inDeckIdx = contestant.deck.findIndex(c => c.id === 'NM01');
  if (inGraveIdx === -1 && inDeckIdx === -1) {
    if (onComplete) onComplete();
    return;
  }

  if (contestant !== gameState.player) {
    if (inGraveIdx !== -1) {
      const card = contestant.graveyard.splice(inGraveIdx, 1)[0];
      resetCardStateForZoneChange(card);
      contestant.hand.push(card);
      setLog('👑 [AI ขุนเหนือ] นำ "ไพร่ชาวนาเหนือ" 1 ใบจากนรกขึ้นมือ!');
    } else if (inDeckIdx !== -1) {
      const card = contestant.deck.splice(inDeckIdx, 1)[0];
      resetCardStateForZoneChange(card);
      contestant.hand.push(card);
      contestant.deck = shuffleDeck(contestant.deck);
      setLog('👑 [AI ขุนเหนือ] นำ "ไพร่ชาวนาเหนือ" 1 ใบจากกองขึ้นมือ!');
    }
    renderGame();
    if (onComplete) onComplete();
    return;
  }

  showChoiceModal(
    '👑 ออโต้เมื่อเข้าเทิร์น: ขุนเหนือ',
    'คุณสามารถนำ "ไพร่ชาวนาเหนือ" จากกองการ์ดหรือนรกไม่เกิน 1 ใบขึ้นมือได้',
    [
      {
        label: `นำ "ไพร่ชาวนาเหนือ" จากกองนรกขึ้นมือ ${inGraveIdx === -1 ? '(ไม่มีในนรก)' : ''}`,
        disabled: inGraveIdx === -1,
        color: '#7c3aed',
        onSelect: () => {
          const card = contestant.graveyard.splice(inGraveIdx, 1)[0];
          resetCardStateForZoneChange(card);
          contestant.hand.push(card);
          setLog('👑 [ขุนเหนือ] นำ "ไพร่ชาวนาเหนือ" 1 ใบจากกองนรกขึ้นมือสำเร็จ!');
          renderGame();
          if (onComplete) onComplete();
        }
      },
      {
        label: `นำ "ไพร่ชาวนาเหนือ" จากกองการ์ดขึ้นมือ ${inDeckIdx === -1 ? '(ไม่มีในกอง)' : ''}`,
        disabled: inDeckIdx === -1,
        color: '#0284c7',
        onSelect: () => {
          const card = contestant.deck.splice(inDeckIdx, 1)[0];
          resetCardStateForZoneChange(card);
          contestant.hand.push(card);
          contestant.deck = shuffleDeck(contestant.deck);
          setLog('👑 [ขุนเหนือ] นำ "ไพร่ชาวนาเหนือ" 1 ใบจากกองการ์ดขึ้นมือสำเร็จ!');
          renderGame();
          if (onComplete) onComplete();
        }
      },
      {
        label: 'ไม่นำขึ้นมือ (ข้าม)',
        color: '#475569',
        onSelect: () => {
          renderGame();
          if (onComplete) onComplete();
        }
      }
    ]
  );
}

function triggerDoomsdayStartTurnQueue(contestant, onDoneCallback = null) {
  const finishQueue = () => {
    renderGame();
    if (onDoneCallback) onDoneCallback();
  };

  const checkDebirunStep = () => {
    const hasDebirun = contestant.board.some(m => m !== null && m.id === 'DM04');
    if (!hasDebirun) {
      finishQueue();
      return;
    }
    triggerDebirunStartTurn(contestant, finishQueue);
  };

  if (contestant.leader && contestant.leader.id === 'L03') {
    const validTargets = contestant.graveyard.filter(c =>
      c.type === 'Monster' && !c.cannotNormalSummon && !c.isSpy && (c.basePower !== undefined ? c.basePower : c.power) <= 2
    );

    if (validTargets.length > 0) {
      if (contestant !== gameState.player) {
        const emptySlot = contestant.board.findIndex(m => m === null);
        if (emptySlot !== -1) {
          const gIdx = contestant.graveyard.findIndex(c => c.uid === validTargets[0].uid);
          if (gIdx !== -1) {
            const called = contestant.graveyard.splice(gIdx, 1)[0];
            resetCardStateForZoneChange(called);
            contestant.board[emptySlot] = called;
            EffectEngine.triggerCardEffects(called, 'ON_SUMMON', {
              caster: contestant, opponent: gameState.player, sourceCard: called, sourceSlot: emptySlot, isAI: true
            });
            setLog(`⏳ [AI วันสิ้นโลก] คอล "${called.name}" จากนรกลงสนาม!`);
          }
        }
        checkDebirunStep();
        return;
      }

      const seenIds = new Set();
      const options = [];
      validTargets.forEach(c => {
        if (!seenIds.has(c.id)) {
          seenIds.add(c.id);
          options.push({
            label: `คอล "${c.name}" (Power ${c.power}) จากนรกลงสนาม`,
            color: '#7c3aed',
            onSelect: () => {
              const gIdx = contestant.graveyard.findIndex(g => g.id === c.id);
              if (gIdx !== -1) {
                const called = contestant.graveyard.splice(gIdx, 1)[0];
                resetCardStateForZoneChange(called);

                const emptySlot = contestant.board.findIndex(m => m === null);
                if (emptySlot !== -1) {
                  contestant.board[emptySlot] = called;
                  setLog(`⏳ [วันสิ้นโลก] คอล "${called.name}" จากนรกลงช่องที่ ${emptySlot + 1}!`);
                  EffectEngine.triggerCardEffects(called, 'ON_SUMMON', {
                    caster: contestant, opponent: gameState.ai, sourceCard: called, sourceSlot: emptySlot, isAI: false
                  }, checkDebirunStep);
                } else {
                  gameState.pendingAction = {
                    type: 'CALL_FROM_EFFECT_SELECT_SLOT',
                    cardToPlace: called,
                    onAfterPlace: checkDebirunStep
                  };
                  setLog(`⏳ [วันสิ้นโลก] สนามเต็ม 3 ช่อง — คลิกเลือกช่องบนสนามของคุณเพื่อวาง "${called.name}" ทับ`);
                  renderGame();
                }
              } else {
                checkDebirunStep();
              }
            }
          });
        }
      });
      options.push({ label: 'ไม่คอล (ข้าม)', color: '#475569', onSelect: () => checkDebirunStep() });
      showChoiceModal('⏳ ออโต้เมื่อเข้าเทิร์น: วันสิ้นโลก', 'เลือกคอลยูนิตที่มีพลังโจมตีไม่เกิน 2 จากกองนรก 1 ใบลงสนาม:', options);
      return;
    }
  }

  checkDebirunStep();
}

function triggerDebirunStartTurn(contestant, onComplete) {
  const spellsInGrave = contestant.graveyard.filter(c => c.type === 'NormalSpell' || c.type === 'ReactionSpell');
  const spellsInDeck = contestant.deck.filter(c => c.type === 'NormalSpell' || c.type === 'ReactionSpell');

  const reviveUnitFallback = (reasonText) => {
    const unitsInGrave = contestant.graveyard.filter(c => c.type === 'Monster' && !c.cannotNormalSummon && !c.isSpy);
    if (unitsInGrave.length === 0) {
      setLog(`😈 [เดบิรุน] ${reasonText} (ไม่มีมอนสเตอร์ในนรกให้ชุบ)`);
      if (onComplete) onComplete();
      return;
    }

    if (contestant !== gameState.player) {
      const emptySlot = contestant.board.findIndex(m => m === null);
      if (emptySlot !== -1) {
        const uIdx = contestant.graveyard.findIndex(c => c.uid === unitsInGrave[0].uid);
        const revived = contestant.graveyard.splice(uIdx, 1)[0];
        resetCardStateForZoneChange(revived);
        contestant.board[emptySlot] = revived;
        setLog(`😈 [AI เดบิรุน] ชุบ "${revived.name}" จากนรกลงสนาม!`);
        EffectEngine.triggerCardEffects(revived, 'ON_SUMMON', {
          caster: contestant, opponent: gameState.player, sourceCard: revived, sourceSlot: emptySlot, isAI: true
        }, onComplete);
        return;
      }
      if (onComplete) onComplete();
      return;
    }

    const opts = [];
    const seen = new Set();
    unitsInGrave.forEach(u => {
      if (!seen.has(u.id)) {
        seen.add(u.id);
        opts.push({
          label: `ชุบยูนิต "${u.name}" (Power ${u.power}) ลงสนาม`,
          color: '#16a34a',
          onSelect: () => {
            const idx = contestant.graveyard.findIndex(g => g.id === u.id);
            if (idx !== -1) {
              const card = contestant.graveyard.splice(idx, 1)[0];
              resetCardStateForZoneChange(card);
              const emptySlot = contestant.board.findIndex(m => m === null);
              if (emptySlot !== -1) {
                contestant.board[emptySlot] = card;
                setLog(`😈 [เดบิรุน] ชุบยูนิต "${card.name}" จากนรกลงสนามสำเร็จ!`);
                EffectEngine.triggerCardEffects(card, 'ON_SUMMON', {
                  caster: contestant, opponent: gameState.ai, sourceCard: card, sourceSlot: emptySlot, isAI: false
                }, onComplete);
              } else {
                gameState.pendingAction = {
                  type: 'CALL_FROM_EFFECT_SELECT_SLOT',
                  cardToPlace: card,
                  onAfterPlace: onComplete
                };
                setLog(`😈 [เดบิรุน] สนามเต็ม 3 ช่อง — คลิกเลือกช่องบนสนามของคุณเพื่อวาง "${card.name}" ทับ!`);
                renderGame();
              }
            } else if (onComplete) {
              onComplete();
            }
          }
        });
      }
    });
    showChoiceModal('😈 สกิลของ เดบิรุน (ชุบยูนิตจากนรก)', `${reasonText} เลือกยูนิต 1 ใบจากนรกเพื่อชุบลงสนาม:`, opts);
  };

  if (spellsInGrave.length === 0 && spellsInDeck.length === 0) {
    reviveUnitFallback('ไม่พบการ์ดเวทในกองหรือนรก');
    return;
  }

  const canForceCastSpell = (spellCard) => spellCard.id === 'DS01';

  if (contestant !== gameState.player) {
    const ds01GraveIdx = contestant.graveyard.findIndex(c => c.id === 'DS01');
    const ds01DeckIdx = contestant.deck.findIndex(c => c.id === 'DS01');
    if (ds01GraveIdx !== -1 || ds01DeckIdx !== -1) {
      const spell = ds01GraveIdx !== -1
        ? contestant.graveyard.splice(ds01GraveIdx, 1)[0]
        : contestant.deck.splice(ds01DeckIdx, 1)[0];
      if (ds01DeckIdx !== -1) contestant.deck = shuffleDeck(contestant.deck);
      const drawCount = contestant.graveyard.length >= 5 ? 2 : 1;
      drawCards(contestant, drawCount);
      const ally = contestant.board.find(m => m !== null);
      if (ally) ally.tempPowerMod += 1;
      contestant.graveyard.push(spell);
      setLog(`😈 [AI เดบิรุน] ค้นหา "เบิกเนตรแห่งแสง" และบังคับใช้งานทันที!`);
      if (onComplete) onComplete();
    } else {
      reviveUnitFallback('การ์ดเวทที่ค้นหาไม่สามารถบังคับใช้งานในจังหวะนี้ได้');
    }
    return;
  }

  const options = [];
  const allSpells = [
    ...spellsInGrave.map(s => ({ card: s, zone: 'grave', zoneLabel: 'จากนรก' })),
    ...spellsInDeck.map(s => ({ card: s, zone: 'deck', zoneLabel: 'จากกองการ์ด' }))
  ];
  const seenKeys = new Set();

  allSpells.forEach(item => {
    const key = `${item.zone}_${item.card.id}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      options.push({
        label: `[${item.zoneLabel}] ค้นหา "${item.card.name}" ขึ้นมือแล้วบังคับใช้งาน`,
        color: '#0284c7',
        onSelect: () => {
          const sourceArr = item.zone === 'grave' ? contestant.graveyard : contestant.deck;
          const idx = sourceArr.findIndex(c => c.id === item.card.id);
          if (idx !== -1) {
            const pickedSpell = sourceArr.splice(idx, 1)[0];
            if (item.zone === 'deck') contestant.deck = shuffleDeck(contestant.deck);
            resetCardStateForZoneChange(pickedSpell);
            contestant.hand.push(pickedSpell);

            if (canForceCastSpell(pickedSpell)) {
              const handIdx = contestant.hand.length - 1;
              const used = contestant.hand.splice(handIdx, 1)[0];
              const drawCnt = contestant.graveyard.length >= 5 ? 2 : 1;
              drawCards(contestant, drawCnt);
              const ally = contestant.board.find(m => m !== null);
              if (ally) ally.tempPowerMod += 1;
              contestant.graveyard.push(used);
              setLog(`😈 [เดบิรุน] ดึง "${used.name}" ขึ้นมือและบังคับใช้งานทันที (จั่ว ${drawCnt} ใบ และบัฟพลัง +1)!`);
              if (onComplete) onComplete();
            } else {
              reviveUnitFallback(`ดึง "${pickedSpell.name}" ขึ้นมือแล้ว แต่เงื่อนไขเวทไม่สามารถบังคับใช้ตอนนี้ได้`);
            }
          }
        }
      });
    }
  });

  showChoiceModal('😈 ออโต้เมื่อเข้าเทิร์น: เดบิรุน', 'เลือกค้นหาการ์ดเวทจากกองหรือนรกขึ้นมือเพื่อบังคับใช้งาน (หากใช้งานไม่ได้จะชุบยูนิตจากนรก 1 ใบ):', options);
}

function handleDoomsdayHandMenu(handIndex) {
  const player = gameState.player;
  const ai = gameState.ai;
  const card = player.hand[handIndex];
  if (!card) return;

  if (card.id === 'DM07') {
    const canSpecialCall = player.unitsDestroyedThisTurn >= 2;
    showChoiceModal(
      `🔥 ยืนยันการใช้การ์ด: แอชชี่ล่า`,
      `ยูนิตฝั่งเราที่ถูกทำลายในเทิร์นนี้: ${player.unitsDestroyedThisTurn} / 2 ใบ\n\n📜 ความสามารถ:\n${getCardDescription(card)}`,
      [
        {
          label: `💥 สั่งใช้งานสกิลจากมือ (เมื่อยูนิตถูกทำลาย 2 ใบขึ้นไป): คอลลงสนามและพลัง +2 จนจบเทิร์น ${!canSpecialCall ? '(ยูนิตถูกทำลายยังไม่ครบ 2 ใบ)' : ''}`,
          disabled: !canSpecialCall,
          color: '#dc2626',
          onSelect: () => summonAshilaBySkillFromHand(player)
        },
        {
          label: `✅ อัญเชิญปกติลงสนาม (Power 2 - เฉพาะใน Main Phase)`,
          disabled: gameState.phase !== 'Main Phase',
          color: '#d97706',
          onSelect: () => {
            gameState.selectedHandIndex = handIndex;
            setLog('👉 เลือก "แอชชี่ล่า" แล้ว — คลิกที่ช่องบนสนามของคุณเพื่อลงสนาม!');
            renderGame();
          }
        },
        { label: '❌ ยกเลิก', color: '#475569', onSelect: () => renderGame() }
      ]
    );
    return;
  }

  if (card.futureBaseId) {
    const baseSlotIdx = player.board.findIndex(m => m !== null && m.id === card.futureBaseId);
    if (player.futureUsedThisTurn) {
      setLog('🚫 คุณใช้ความสามารถ "อนาคต" ไปแล้วในเทิร์นนี้ (จำกัด 1 ครั้งต่อเทิร์น)!');
      return;
    }
    if (baseSlotIdx === -1) {
      setLog(`🚫 ไม่สามารถอัญเชิญ "${card.name}" แบบปกติได้! ต้องมี "${card.futureBaseName}" อยู่บนสนามฝั่งเราเพื่อส่งไปมิติมืดเท่านั้น!`);
      return;
    }

    showChoiceModal(
      `🌌 ยืนยันการใช้การ์ดอนาคต: ${card.name}`,
      `ต้องการส่ง "${card.futureBaseName}" บนสนามไปที่ "มิติมืด" แล้วคอล "${card.name}" ลงสนามใช่หรือไม่?\n\n📜 ความสามารถ:\n${getCardDescription(card)}`,
      [
        {
          label: `✅ ยืนยัน: ส่ง "${card.futureBaseName}" ไปมิติมืด -> คอล "${card.name}" ลงสนาม!`,
          color: '#7c3aed',
          onSelect: () => executeFutureSummon(player, ai, handIndex, baseSlotIdx)
        },
        { label: '❌ ยกเลิก', color: '#475569', onSelect: () => renderGame() }
      ]
    );
  }
}

function executeFutureSummon(caster, opponent, handIndex, baseSlotIndex) {
  const futureCard = caster.hand.splice(handIndex, 1)[0];
  const baseUnit = caster.board[baseSlotIndex];
  if (!futureCard || !baseUnit) return;

  caster.futureUsedThisTurn = true;
  resetCardStateForZoneChange(baseUnit);
  caster.darkDimension.push(baseUnit);

  resetCardStateForZoneChange(futureCard);
  futureCard.state = 'Stand';
  futureCard.returnFromDarkDimensionId = baseUnit.id;
  caster.board[baseSlotIndex] = futureCard;

  // หากการ์ดอนาคตมีบล็อก ON_SUMMON ใน effects (เช่น DM13) ให้รันผ่าน EffectEngine ได้ทันที
  if (Array.isArray(futureCard.effects) && futureCard.effects.some(e => e.trigger === 'ON_SUMMON')) {
    EffectEngine.triggerCardEffects(futureCard, 'ON_SUMMON', {
      caster, opponent, sourceCard: futureCard, sourceSlot: baseSlotIndex, isAI: caster !== gameState.player
    });
    renderGame();
    return;
  }

  if (futureCard.id === 'DM09') {
    futureCard.permPowerMod += 1;
    let topMsg = 'ไม่มีการ์ดในกองให้เปิด';
    if (caster.deck.length > 0) {
      const topCard = caster.deck[caster.deck.length - 1];
      if (topCard.type === 'NormalSpell' || topCard.type === 'ReactionSpell') {
        const standEnemy = opponent.board.find(m => m !== null && m.state === 'Stand');
        if (standEnemy) {
          standEnemy.state = 'Rest';
          topMsg = `เปิดท็อปกองได้เวท "${topCard.name}" -> บังคับ Rest "${standEnemy.name}" ของอีกฝ่าย!`;
        } else {
          topMsg = `เปิดท็อปกองได้เวท "${topCard.name}" (อีกฝ่ายไม่มียูนิตที่ Stand อยู่)`;
        }
      } else {
        topMsg = `เปิดท็อปกองได้ "${topCard.name}" (ไม่ใช่การ์ดเวท)`;
      }
    }
    setLog(`🌌 [อนาคต - ผู้รักษาความฝัน มายอา] ส่งมายอาไปมิติมืด คอลลงสนามพลัง +1 | ${topMsg}`);
    renderGame();
    return;
  }

  if (futureCard.id === 'DM10') {
    const otherSlot = caster.board.findIndex((m, idx) => m !== null && idx !== baseSlotIndex);
    let bounceMsg = '';
    if (otherSlot !== -1) {
      const bounced = caster.board[otherSlot];
      caster.board[otherSlot] = null;
      resetCardStateForZoneChange(bounced);
      caster.hand.push(bounced);
      bounceMsg = `นำ "${bounced.name}" บนสนามเราขึ้นมือ `;
    }
    let topMsg = '';
    if (caster.deck.length > 0) {
      const topCard = caster.deck.pop();
      resetCardStateForZoneChange(topCard);
      if (topCard.type === 'Monster') {
        const emptySlot = caster.board.findIndex(m => m === null);
        if (emptySlot !== -1) {
          caster.board[emptySlot] = topCard;
          topMsg = `และเปิดท็อปกองคอล "${topCard.name}" ลงสนาม!`;
        } else {
          caster.hand.push(topCard);
          topMsg = `และนำ "${topCard.name}" ขึ้นมือ (สนามเต็ม)`;
        }
      } else {
        caster.hand.push(topCard);
        topMsg = `และเปิดท็อปกองได้เวท "${topCard.name}" นำขึ้นมือ!`;
      }
    }
    setLog(`🌌 [อนาคต - เดบิรุน เดอะ ฟิวเจอร์] ส่งเดบิรุนไปมิติมืด ${bounceMsg}${topMsg}`);
    renderGame();
    return;
  }

  if (futureCard.id === 'DM11') {
    const mayaGraveIdx = caster.graveyard.findIndex(c => c.id === 'DM03');
    if (mayaGraveIdx !== -1) {
      const maya = caster.graveyard.splice(mayaGraveIdx, 1)[0];
      resetCardStateForZoneChange(maya);
      maya.permPowerMod += 1;
      const emptySlot = caster.board.findIndex(m => m === null);
      if (emptySlot !== -1) {
        caster.board[emptySlot] = maya;
        setLog('🌌 [อนาคต - เด็กสาวขนมหวาน ซึรุรุ] ส่งซึรุรุไปมิติมืด คอล "มายอา" จากนรกลงสนาม และเพิ่มพลังให้มายอา +1!');
      } else if (caster !== gameState.player) {
        const overwritten = sendOverwrittenMonsterToGrave(caster, 0);
        caster.board[0] = maya;
        setLog(`🌌 [อนาคต - เด็กสาวขนมหวาน ซึรุรุ] ส่งซึรุรุไปมิติมืด AI วาง "มายอา" ทับ "${overwritten.name}" บนสนาม AI และเพิ่มพลังให้มายอา +1!`);
      } else {
        gameState.pendingAction = {
          type: 'CALL_FROM_EFFECT_SELECT_SLOT',
          targetContestant: caster,
          cardToPlace: maya,
          onAfterPlace: null
        };
        setLog('🌌 [อนาคต - เด็กสาวขนมหวาน ซึรุรุ] สนามเต็ม 3 ช่อง — คลิกเลือกช่องบนสนามเพื่อวาง "มายอา" ทับ!');
      }
    } else {
      setLog('🌌 [อนาคต - เด็กสาวขนมหวาน ซึรุรุ] ส่งซึรุรุไปมิติมืดและลงสนามสำเร็จ! (ไม่มีมายอาในนรก)');
    }
    renderGame();
    return;
  }

  if (futureCard.id === 'DM12') {
    const oppHasHand = opponent.hand.length > 0;
    const oppBoardUnits = opponent.board.map((m, idx) => ({ m, idx })).filter(x => x.m !== null);

    if (opponent === gameState.player) {
      const opts = [];
      if (oppHasHand) {
        opts.push({
          label: `🃏 ทิ้งการ์ดบนมือของคุณ 1 ใบ (${opponent.hand[opponent.hand.length - 1].name})`,
          color: '#d97706',
          onSelect: () => {
            const discarded = opponent.hand.pop();
            if (discarded) {
              resetCardStateForZoneChange(discarded);
              opponent.graveyard.push(discarded);
              setLog(`🌌 [อนาคต - นักล่าปีศาจ โซเนบุ] คุณเลือกทิ้งการ์ดบนมือ "${discarded.name}" 1 ใบ!`);
            }
            gameState.isWaitingForChoice = false;
            renderGame();
          }
        });
      }
      oppBoardUnits.forEach(item => {
        opts.push({
          label: `💥 ทำลาย "${item.m.name}" (ช่อง ${item.idx + 1}) บนสนามของคุณ`,
          color: '#dc2626',
          onSelect: () => {
            destroyBoardMonster(opponent, item.idx);
            setLog(`🌌 [อนาคต - นักล่าปีศาจ โซเนบุ] คุณเลือกทำลาย "${item.m.name}" บนสนามของคุณ!`);
            gameState.isWaitingForChoice = false;
            renderGame();
          }
        });
      });
      opts.push({
        label: '❌ ไม่ทำ (นักล่าปีศาจ โซเนบุ พลังโจมตี +1)',
        color: '#475569',
        onSelect: () => {
          futureCard.permPowerMod += 1;
          setLog('🌌 [อนาคต - นักล่าปีศาจ โซเนบุ] คุณเลือกไม่ทำ -> นักล่าปีศาจ โซเนบุ พลัง +1!');
          gameState.isWaitingForChoice = false;
          renderGame();
        }
      });
      gameState.isWaitingForChoice = true;
      showChoiceModal(
        '🌌 สกิลอนาคตของ นักล่าปีศาจ โซเนบุ!',
        'ฝ่ายตรงข้ามบังคับให้คุณเลือก ทิ้งการ์ดบนมือ 1 ใบ หรือ ทำลายการ์ดบนสนามของตัวเอง 1 ใบ (หากไม่ทำ โซเนบุ พลัง +1):',
        opts
      );
      return;
    }

    if (oppHasHand) {
      const discarded = opponent.hand.pop();
      resetCardStateForZoneChange(discarded);
      opponent.graveyard.push(discarded);
      setLog(`🌌 [อนาคต - นักล่าปีศาจ โซเนบุ] ส่งโซเนบุไปมิติมืด -> ฝ่ายตรงข้ามเลือกทิ้งการ์ดบนมือ "${discarded.name}" 1 ใบ!`);
    } else if (oppBoardUnits.length > 0) {
      oppBoardUnits.sort((a, b) => getEffectivePower(a.m, opponent) - getEffectivePower(b.m, opponent));
      const target = oppBoardUnits[0];
      destroyBoardMonster(opponent, target.idx);
      setLog(`🌌 [อนาคต - นักล่าปีศาจ โซเนบุ] ฝ่ายตรงข้ามไม่มีมือให้ทิ้ง -> เลือกทำลาย "${target.m.name}" บนสนามตัวเอง 1 ใบ!`);
    } else {
      futureCard.permPowerMod += 1;
      setLog('🌌 [อนาคต - นักล่าปีศาจ โซเนบุ] ฝ่ายตรงข้ามไม่ทิ้งการ์ด/ทำลายยูนิต -> นักล่าปีศาจ โซเนบุ พลัง +1!');
    }
    renderGame();
    return;
  }

  if (futureCard.id === 'DM14') {
    const enemySlot = opponent.board.findIndex(m => m !== null && !m.immuneToEnemyEffectsUntilEndOfTurn);
    if (enemySlot !== -1) {
      const bouncedEnemy = opponent.board[enemySlot];
      opponent.board[enemySlot] = null;
      resetCardStateForZoneChange(bouncedEnemy);
      opponent.hand.push(bouncedEnemy);

      const otherUnitInHandIdx = opponent.hand.findIndex(c => c.type === 'Monster' && c.uid !== bouncedEnemy.uid && !c.cannotNormalSummon);
      if (otherUnitInHandIdx !== -1) {
        const replacement = opponent.hand.splice(otherUnitInHandIdx, 1)[0];
        resetCardStateForZoneChange(replacement);
        opponent.board[enemySlot] = replacement;
        setLog(`🌌 [อนาคต - สุดยอดเอไอ เอมิ] บังคับอีกฝ่ายนำ "${bouncedEnemy.name}" ขึ้นมือ และคอล "${replacement.name}" ลงมาแทน!`);
      } else {
        drawCards(caster, 1);
        setLog(`🌌 [อนาคต - สุดยอดเอไอ เอมิ] บังคับอีกฝ่ายนำ "${bouncedEnemy.name}" ขึ้นมือ (อีกฝ่ายไม่มียูนิตอื่นให้คอล เราจั่ว 1 ใบ)!`);
      }
    } else {
      drawCards(caster, 1);
      setLog('🌌 [อนาคต - สุดยอดเอไอ เอมิ] อีกฝ่ายไม่มีการ์ดบนสนามให้ยกขึ้นมือ -> เราจั่วการ์ด 1 ใบ!');
    }
    renderGame();
  }
}

function handleNueaHandAbilityMenu(handIndex) {
  const player = gameState.player;
  const ai = gameState.ai;
  const card = player.hand[handIndex];
  if (!card) return;

  if (card.id === 'NM01') {
    const spyInDeck = player.deck.some(c => c.id === 'NM05');
    const spyInGrave = player.graveyard.some(c => c.id === 'NM05');
    const enemyHasEmptySlot = ai.board.some(m => m === null);
    const canSummonSpy = (spyInDeck || spyInGrave) && enemyHasEmptySlot;
    const soldierInDeck = player.deck.some(c => isSoldierCard(c));

    showChoiceModal(
      '🌾 ยืนยันการใช้การ์ด: ไพร่ชาวนาเหนือ',
      `เลือกวิธีใช้งานการ์ดใบนี้:\n\n📜 ความสามารถ:\n${getCardDescription(card)}`,
      [
        {
          label: '✅ อัญเชิญปกติลงสนาม (Power 1)',
          color: '#d97706',
          onSelect: () => {
            gameState.selectedHandIndex = handIndex;
            setLog('👉 เลือก "ไพร่ชาวนาเหนือ" แล้ว — คลิกที่ช่องบนกระดานของคุณเพื่อลงสนาม!');
            renderGame();
          }
        },
        {
          label: `🕵️ สั่งใช้ 1: ทิ้งใบนี้ลงนรก -> อัญเชิญ "สายลับไพร่เหนือ" จากกอง/นรกลงสนามอีกฝ่าย ${!canSummonSpy ? '(เงื่อนไขไม่ครบ)' : ''}`,
          disabled: !canSummonSpy,
          color: '#7c3aed',
          onSelect: () => {
            const discarded = player.hand.splice(handIndex, 1)[0];
            resetCardStateForZoneChange(discarded);
            player.graveyard.push(discarded);

            let spyCard = null;
            const gIdx = player.graveyard.findIndex(c => c.id === 'NM05');
            if (gIdx !== -1) {
              spyCard = player.graveyard.splice(gIdx, 1)[0];
            } else {
              const dIdx = player.deck.findIndex(c => c.id === 'NM05');
              if (dIdx !== -1) {
                spyCard = player.deck.splice(dIdx, 1)[0];
                player.deck = shuffleDeck(player.deck);
              }
            }
            const emptyAiSlot = ai.board.findIndex(m => m === null);
            if (spyCard && emptyAiSlot !== -1) {
              resetCardStateForZoneChange(spyCard);
              spyCard.state = 'Stand';
              ai.board[emptyAiSlot] = spyCard;
              setLog('🕵️ [ไพร่ชาวนาเหนือ] ส่งตัวเองลงนรก และอัญเชิญ "สายลับไพร่เหนือ" ลงบนสนามของฝ่ายตรงข้ามสำเร็จ!');
            }
            renderGame();
          }
        },
        {
          label: `🛡️ สั่งใช้ 2: ทิ้งใบนี้ลงนรก -> เลือกนำการ์ดที่มีคำว่า "ทหาร" 1 ใบจากกองการ์ดขึ้นมือ ${!soldierInDeck ? '(ไม่มีทหารในกอง)' : ''}`,
          disabled: !soldierInDeck,
          color: '#0284c7',
          onSelect: () => {
            const discarded = player.hand.splice(handIndex, 1)[0];
            resetCardStateForZoneChange(discarded);
            player.graveyard.push(discarded);
            openSelectSoldierFromDeckModal(player);
          }
        },
        { label: '❌ ยกเลิก', color: '#475569', onSelect: () => renderGame() }
      ]
    );
    return;
  }

  if (card.id === 'NM02' || card.id === 'NM03') {
    const canJuti = player.hand.some((c, idx) => idx !== handIndex && c.id === 'NM01');

    showChoiceModal(
      `⚔️ ยืนยันการใช้การ์ด: ${card.name}`,
      `เลือกวิธีอัญเชิญการ์ดใบนี้:\n\n📜 ความสามารถ:\n${getCardDescription(card)}`,
      [
        {
          label: `✅ อัญเชิญปกติลงสนาม (Power ${card.power})`,
          color: '#d97706',
          onSelect: () => {
            gameState.selectedHandIndex = handIndex;
            setLog(`👉 เลือก "${card.name}" แล้ว — คลิกที่ช่องบนกระดานของคุณเพื่อลงสนาม!`);
            renderGame();
          }
        },
        {
          label: `🔥 สั่งใช้จากมือ (จุติ): ทิ้ง "ไพร่ชาวนาเหนือ" บนมือ 1 ใบ -> อัญเชิญใบนี้พลัง +1 ${!canJuti ? '(ต้องมีไพร่ชาวนาเหนือบนมือ)' : ''}`,
          disabled: !canJuti,
          color: '#dc2626',
          onSelect: () => {
            gameState.pendingAction = { type: 'JUTI_SELECT_SLOT', summonHandIndex: handIndex };
            setLog(`🔥 [อัญเชิญจุติ ${card.name}] คลิกเลือกช่องบนสนามของคุณเพื่อวางการ์ด`);
            renderGame();
          }
        },
        { label: '❌ ยกเลิก', color: '#475569', onSelect: () => renderGame() }
      ]
    );
  }
}

function openSelectSoldierFromDeckModal(contestant) {
  const uniqueSoldiers = [];
  const seenIds = new Set();
  contestant.deck.forEach(c => {
    if (isSoldierCard(c) && !seenIds.has(c.id)) {
      seenIds.add(c.id);
      uniqueSoldiers.push(c);
    }
  });

  if (uniqueSoldiers.length === 0) {
    setLog('⚠️ ไม่พบการ์ดที่มีคำว่า "ทหาร" ในกองการ์ด');
    renderGame();
    return;
  }

  const options = uniqueSoldiers.map(sCard => ({
    label: `เลือก "${sCard.name}" (Power ${sCard.power}) ขึ้นมือ`,
    color: '#16a34a',
    onSelect: () => {
      const idx = contestant.deck.findIndex(c => c.id === sCard.id);
      if (idx !== -1) {
        const picked = contestant.deck.splice(idx, 1)[0];
        resetCardStateForZoneChange(picked);
        contestant.hand.push(picked);
        contestant.deck = shuffleDeck(contestant.deck);
        setLog(`🛡️ [ไพร่ชาวนาเหนือ] นำ "${picked.name}" จากกองการ์ดขึ้นมือและสับกองสำเร็จ!`);
      }
      renderGame();
    }
  }));

  showChoiceModal('🛡️ เลือกการ์ดที่มีคำว่า "ทหาร" 1 ใบจากกองการ์ดขึ้นมือ', 'คลิกเลือกทหารที่ต้องการดึงขึ้นมือ:', options);
}

function triggerRoyalGuardJutiBonus(contestant) {
  const hasConscriptOnBoard = contestant.board.some(m => m !== null && m.id === 'NM04');
  if (!hasConscriptOnBoard) return;

  const graveSoldiers = contestant.graveyard.filter(c => isSoldierCard(c));
  const deckSoldiers = contestant.deck.filter(c => isSoldierCard(c));
  if (graveSoldiers.length === 0 && deckSoldiers.length === 0) return;

  if (contestant !== gameState.player) {
    const emptySlot = contestant.board.findIndex(m => m === null);
    if (emptySlot === -1) return;
    let summoned = null;
    if (graveSoldiers.length > 0) {
      const idx = contestant.graveyard.findIndex(c => isSoldierCard(c));
      summoned = contestant.graveyard.splice(idx, 1)[0];
    } else {
      const idx = contestant.deck.findIndex(c => isSoldierCard(c));
      summoned = contestant.deck.splice(idx, 1)[0];
      contestant.deck = shuffleDeck(contestant.deck);
    }
    if (summoned) {
      resetCardStateForZoneChange(summoned);
      contestant.board[emptySlot] = summoned;
      EffectEngine.triggerCardEffects(summoned, 'ON_SUMMON', {
        caster: contestant, opponent: gameState.player, sourceCard: summoned, sourceSlot: emptySlot, isAI: true
      });
      setLog(`🤖 [จุติ - ทหารหลวงเหนือ] อัญเชิญ "${summoned.name}" ลงสนามฟรี!`);
    }
    renderGame();
    return;
  }

  const placeBonusSoldier = (card) => {
    resetCardStateForZoneChange(card);
    const emptySlot = contestant.board.findIndex(m => m === null);
    if (emptySlot !== -1) {
      contestant.board[emptySlot] = card;
      setLog(`✨ [จุติ - ทหารหลวงเหนือ] อัญเชิญ "${card.name}" ลงสนามทันที!`);
      EffectEngine.triggerCardEffects(card, 'ON_SUMMON', {
        caster: contestant, opponent: gameState.ai, sourceCard: card, sourceSlot: emptySlot, isAI: false
      }, () => renderGame());
    } else {
      gameState.pendingAction = {
        type: 'CALL_FROM_EFFECT_SELECT_SLOT',
        cardToPlace: card,
        onAfterPlace: null
      };
      setLog(`✨ [จุติ - ทหารหลวงเหนือ] สนามเต็ม 3 ช่อง — คลิกเลือกช่องบนสนามของคุณเพื่อวาง "${card.name}" ทับ!`);
      renderGame();
    }
  };

  const options = [];
  const seen = new Set();

  graveSoldiers.forEach(c => {
    const key = `G_${c.id}`;
    if (!seen.has(key)) {
      seen.add(key);
      options.push({
        label: `[จากนรก] อัญเชิญ "${c.name}" (Power ${c.power})`,
        color: '#7c3aed',
        onSelect: () => {
          const idx = contestant.graveyard.findIndex(g => g.id === c.id);
          if (idx !== -1) placeBonusSoldier(contestant.graveyard.splice(idx, 1)[0]);
        }
      });
    }
  });

  deckSoldiers.forEach(c => {
    const key = `D_${c.id}`;
    if (!seen.has(key)) {
      seen.add(key);
      options.push({
        label: `[จากกองการ์ด] อัญเชิญ "${c.name}" (Power ${c.power})`,
        color: '#0284c7',
        onSelect: () => {
          const idx = contestant.deck.findIndex(d => d.id === c.id);
          if (idx !== -1) {
            const card = contestant.deck.splice(idx, 1)[0];
            contestant.deck = shuffleDeck(contestant.deck);
            placeBonusSoldier(card);
          }
        }
      });
    }
  });

  showChoiceModal('🔥 สกิลจุติของ ทหารหลวงเหนือ!', 'เลือกอัญเชิญการ์ดที่มีคำว่า "ทหาร" 1 ใบจากกองหรือนรกลงสนามทันที:', options);
}


/* ============================================================================
   หมวดที่ 6: ระบบจัดการเทิร์น และการคลิกเลือกเป้าหมายผ่าน EffectEngine
   ============================================================================ */
function canContestantAttack(contestant, monster) {
  if (gameState.gameOver) return { allowed: false, reason: 'เกมจบแล้ว' };
  if (!monster || monster.state !== 'Stand') {
    return { allowed: false, reason: 'ยูนิทต้องอยู่ในสถานะ Stand เท่านั้นจึงจะโจมตีได้' };
  }
  if (contestant.isFirstPlayer && contestant.turnsTaken === 1) {
    return { allowed: false, reason: 'กฎผู้เล่นเริ่มคนแรก: ห้ามโจมตีใน Turn 1!' };
  }
  if (!contestant.isFirstPlayer && contestant.turnsTaken === 1 && contestant.attacksThisTurn >= 1) {
    return { allowed: false, reason: 'กฎผู้เล่นเริ่มคนที่สอง: ในเทิร์นแรกของตัวเอง โจมตีได้เพียง 1 ครั้ง!' };
  }
  return { allowed: true };
}

function triggerOatLeaderStartTurn(contestant, onComplete) {
  if (!contestant.leader || contestant.leader.id !== 'L06' || contestant.deck.length === 0) {
    if (onComplete) onComplete();
    return;
  }

  const lookCount = Math.min(2, contestant.deck.length);
  const top2 = [];
  for (let i = 0; i < lookCount; i++) {
    top2.push(contestant.deck.pop());
  }

  const placeRemainingCards = (remainingCards, placeWhere) => {
    if (placeWhere === 'BOTTOM') {
      remainingCards.forEach(c => {
        resetCardStateForZoneChange(c);
        contestant.deck.unshift(c);
      });
    } else {
      remainingCards.forEach(c => {
        resetCardStateForZoneChange(c);
        contestant.deck.push(c);
      });
    }
    renderGame();
    if (onComplete) onComplete();
  };

  if (contestant !== gameState.player) {
    const spellIdx = top2.findIndex(c => isSpellCard(c));
    if (spellIdx !== -1) {
      const sp = top2.splice(spellIdx, 1)[0];
      resetCardStateForZoneChange(sp);
      contestant.hand.push(sp);
      setLog(`👑 [AI ไอโอ๊ตบ้าทุกสิ่ง] เปิด 2 ใบบนสุด นำเวทมนตร์ "${sp.name}" ขึ้นมือ!`);
    }
    const wantTop = top2.some(c => c.id === 'OM01' || c.id === 'OM07');
    placeRemainingCards(top2, wantTop ? 'TOP' : 'BOTTOM');
    return;
  }

  const askWhereToPlaceRemaining = (remaining) => {
    if (remaining.length === 0) {
      renderGame();
      if (onComplete) onComplete();
      return;
    }
    const remNames = remaining.map(c => c.name).join(', ');
    showChoiceModal(
      '👑 ไอโอ๊ตบ้าทุกสิ่ง: จัดเรียงการ์ดที่เหลือ',
      `ต้องการนำการ์ด${remaining.length > 1 ? 'ทั้ง ' + remaining.length + ' ใบ' : ''}ด้านล่างไปไว้บนกองหรือล่างกองการ์ด?`,
      [
        {
          label: '🔼 วางไว้บนกองการ์ด',
          color: '#0284c7',
          onSelect: () => {
            setLog(`👑 [ไอโอ๊ตบ้าทุกสิ่ง] นำ "${remNames}" เรียงไว้บนกองการ์ด!`);
            placeRemainingCards(remaining, 'TOP');
          }
        },
        {
          label: '🔽 วางไว้ล่างกองการ์ด',
          color: '#475569',
          onSelect: () => {
            setLog(`👑 [ไอโอ๊ตบ้าทุกสิ่ง] นำ "${remNames}" เรียงไว้ใต้กองการ์ด!`);
            placeRemainingCards(remaining, 'BOTTOM');
          }
        }
      ],
      { previewCards: remaining }
    );
  };

  const spellsInTop2 = top2.filter(c => isSpellCard(c));
  const topNames = top2.map(c => `${c.name} [${c.type}]`).join(' / ');

  if (spellsInTop2.length === 0) {
    setLog(`👑 [ไอโอ๊ตบ้าทุกสิ่ง] เปิด 2 ใบบนสุดพบ: ${topNames} (ไม่มีเวทมนตร์)`);
    askWhereToPlaceRemaining(top2);
    return;
  }

  const options = spellsInTop2.map(sp => ({
    label: `✨ เลือกเวทมนตร์ "${sp.name}" นำขึ้นมือ`,
    color: '#16a34a',
    onSelect: () => {
      resetCardStateForZoneChange(sp);
      contestant.hand.push(sp);
      setLog(`👑 [ไอโอ๊ตบ้าทุกสิ่ง] นำเวทมนตร์ "${sp.name}" ขึ้นมือสำเร็จ!`);
      const rem = top2.filter(c => c.uid !== sp.uid);
      askWhereToPlaceRemaining(rem);
    }
  }));
  options.push({
    label: 'ไม่นำเวทมนตร์ขึ้นมือ',
    color: '#475569',
    onSelect: () => askWhereToPlaceRemaining(top2)
  });

  const nonSpellsInTop2 = top2.filter(c => !isSpellCard(c));
  showChoiceModal(
    '👑 ออโต้เมื่อเข้าเทิร์น: ไอโอ๊ตบ้าทุกสิ่ง',
    nonSpellsInTop2.length
      ? `เปิดการ์ด 2 ใบบนสุดของกอง (ใบที่ไม่ใช่เวทมนตร์มีป้าย "👁 เปิดดู")\nคลิกรูปการ์ดเวทมนตร์เพื่อนำขึ้นมือ (ไม่เกิน 1 ใบ):`
      : `เปิดการ์ด 2 ใบบนสุดของกอง\nคลิกรูปการ์ดเวทมนตร์เพื่อนำขึ้นมือ (ไม่เกิน 1 ใบ):`,
    options,
    { previewCards: nonSpellsInTop2 }
  );
}

// ตรวจสอบความสามารถเมื่อการ์ดถูกทิ้งลงนรก (เช่น KG01, KG06)
function checkDiscardTriggers(contestant, card) {
  if (!card) return;
  const other = (contestant === gameState.player) ? gameState.ai : gameState.player;

  // 🕊️ SUNDAY (RD07): เมื่อถูกทิ้งจากบนมือ นำยูนิทไม่เกิน 1 ใบ จากนรกนำขึ้นมือ
  if (card.id === 'RD07' || (card.name && card.name.toUpperCase().includes('SUNDAY'))) {
    if (typeof isGraveyardSkillLockedByOpponent === 'function' && isGraveyardSkillLockedByOpponent(contestant)) {
      setLog(`🕊️ [ออโต้ - SUNDAY] สกิลในนรกถูกล็อคโดยฝ่ายตรงข้าม!`);
      return;
    }
    const graveMonsters = (contestant.graveyard || []).filter(c => c && c.type === 'Monster');
    if (graveMonsters.length > 0) {
      if (contestant !== gameState.player) {
        let bestMonster = graveMonsters[0];
        let maxP = -1;
        graveMonsters.forEach(m => {
          const p = m.power || 0;
          if (p > maxP) { maxP = p; bestMonster = m; }
        });
        const gIdx = contestant.graveyard.indexOf(bestMonster);
        if (gIdx !== -1) {
          const rec = contestant.graveyard.splice(gIdx, 1)[0];
          resetCardStateForZoneChange(rec);
          contestant.hand.push(rec);
          showCardShowcaseBanner(card, 'AI ออโต้ SUNDAY!', `🕊️ ถูกทิ้ง -> นำยูนิท "${rec.name}" จากนรกขึ้นมือ!`, '#38bdf8', 1200);
          setLog(`🕊️ [AI ออโต้ - SUNDAY] ถูกทิ้ง -> นำยูนิท "${rec.name}" จากนรกขึ้นมือ!`);
          renderGame();
        }
      } else {
        const choices = graveMonsters.map(m => ({
          label: `นำยูนิท "${m.name}" (Power ${m.power || 0}) ขึ้นมือ`,
          color: '#2563eb',
          card: m,
          cardId: m.id,
          onSelect: () => {
            const gIdx = contestant.graveyard.indexOf(m);
            if (gIdx !== -1) {
              const rec = contestant.graveyard.splice(gIdx, 1)[0];
              resetCardStateForZoneChange(rec);
              contestant.hand.push(rec);
              showCardShowcaseBanner(card, 'ออโต้: SUNDAY!', `🕊️ ถูกทิ้ง -> นำยูนิท "${rec.name}" จากนรกขึ้นมือ!`, '#38bdf8', 1200);
              setLog(`🕊️ [ออโต้ - SUNDAY] ถูกทิ้ง -> นำยูนิท "${rec.name}" จากนรกขึ้นมือ!`);
              renderGame();
            }
          }
        }));
        choices.push({
          label: 'ไม่นำการ์ดยูนิทขึ้นมือ',
          color: '#64748b',
          onSelect: () => {}
        });
        showChoiceModal('🕊️ ออโต้: SUNDAY (ถูกทิ้งจากบนมือ)', 'SUNDAY ถูกทิ้งลงนรก!\nเลือกยูนิท 1 ใบจากนรกเพื่อนำขึ้นมือ (ไม่เกิน 1 ใบ):', choices);
      }
    }
  }

  // DM05 (ซึรุรุ): ทำงานเฉพาะเมื่อถูกทิ้งจากสกิลของ "โอนามิ ผู้ทำลายโลก" (DM01) เท่านั้น (จัดการใน EffectEngine / AI Onami)

  // KG01 (ดราโกนิค โอเวอร์ลอร์ด): เมื่อถูกทิ้ง สามารถอัญเชิญลงสนาม
  if (card.id === 'KG01') {
    const emptySlot = contestant.board.findIndex(m => m === null);
    if (emptySlot !== -1) {
      const graveIdx = contestant.graveyard.findIndex(c => c.uid === card.uid);
      if (graveIdx !== -1) {
        const summoned = contestant.graveyard.splice(graveIdx, 1)[0];
        resetCardStateForZoneChange(summoned);
        summoned.state = 'Stand';
        contestant.board[emptySlot] = summoned;
        setLog(`🐉 [ออโต้ - ดราโกนิค โอเวอร์ลอร์ด] ถูกทิ้ง -> อัญเชิญลงสนามช่องที่ ${emptySlot + 1} ทันที!`);
        if (typeof notifyUnitCalledFromGrave === 'function') {
          notifyUnitCalledFromGrave(summoned, contestant);
        }
        renderGame();
      }
    }
  }

  // 🐸 อาซุยจิต (BT03_03) & 🦖 คาร์โนทอรัส (BT03_14): เมื่อถูกทิ้งสามารถอัญเชิญการ์ดใบนี้ลงสนาม
  if (card.id === 'BT03_03' || card.id === 'BT03_14') {
    const emptySlot = contestant.board.findIndex(m => m === null);
    if (emptySlot !== -1) {
      const graveIdx = contestant.graveyard.findIndex(c => c.uid === card.uid);
      if (graveIdx !== -1) {
        const summoned = contestant.graveyard.splice(graveIdx, 1)[0];
        resetCardStateForZoneChange(summoned);
        summoned.state = 'Stand';
        contestant.board[emptySlot] = summoned;
        setLog(`✨ [ออโต้ - ${summoned.name}] ถูกทิ้ง -> อัญเชิญลงสนามช่องที่ ${emptySlot + 1} ทันที!`);
        if (typeof notifyUnitCalledFromGrave === 'function') {
          notifyUnitCalledFromGrave(summoned, contestant);
        }
        showCardShowcaseBanner(summoned, `ออโต้: ${summoned.name}!`, '✨ ถูกทิ้ง -> อัญเชิญลงสนามทันที!', '#10b981', 1200);
        EffectEngine.triggerCardEffects(summoned, 'ON_SUMMON', {
          caster: contestant, opponent: other, sourceCard: summoned, sourceSlot: emptySlot, isAI: contestant !== gameState.player
        });
        renderGame();
      }
    }
  }

  // KG06 (ดราโกนิค เบลดมาสเตอร์ "โคเอ็น"): เมื่อถูกทิ้ง ทำลายการ์ดบนสนาม 1 ใบ หรือ ทิ้งการ์ดบนมืออีกฝ่าย 1 ใบ
  if (card.id === 'KG06') {
    if (contestant !== gameState.player) {
      const hasEnemyUnit = other.board.some(m => m !== null);
      if (hasEnemyUnit) {
        let bestSlot = -1, maxP = -1;
        other.board.forEach((m, s) => {
          if (m && (m.power || 0) > maxP) { maxP = m.power || 0; bestSlot = s; }
        });
        if (bestSlot !== -1) {
          destroyBoardMonster(other, bestSlot, false, true);
          setLog(`🔥 [AI ออโต้โคเอ็น] ถูกทิ้ง -> ทำลายยูนิทช่องที่ ${bestSlot + 1} ของคุณ!`);
        }
      } else if (other.hand.length > 0) {
        if (other === gameState.player) {
          const discardOptions = other.hand.map((c, idx) => ({
            label: `ทิ้ง "${c.name}"`,
            color: '#dc2626',
            onSelect: () => {
              const discarded = other.hand.splice(idx, 1)[0];
              resetCardStateForZoneChange(discarded);
              other.graveyard.push(discarded);
              setLog(`🔥 [ออโต้โคเอ็น] คุณเลือกทิ้งการ์ด "${discarded.name}" 1 ใบลงนรก`);
              checkDiscardTriggers(other, discarded);
              renderGame();
            }
          }));
          showChoiceModal('🔥 ดราโกนิค เบลดมาสเตอร์ "โคเอ็น"', 'ฝ่ายตรงข้ามใช้สกิลบังคับให้คุณทิ้งการ์ดบนมือ 1 ใบ:\nเลือกการ์ดที่จะทิ้งลงนรก:', discardOptions);
        } else {
          let pickIdx = 0, minP = 999;
          other.hand.forEach((c, i) => {
            const p = (c.type === 'Monster') ? (c.power || 0) : 1;
            if (p < minP) { minP = p; pickIdx = i; }
          });
          const oppD = other.hand.splice(pickIdx, 1)[0];
          resetCardStateForZoneChange(oppD);
          other.graveyard.push(oppD);
          setLog(`🔥 [AI ออโต้โคเอ็น] ถูกทิ้ง -> ฝ่ายตรงข้ามทิ้งการ์ด "${oppD.name}" 1 ใบ!`);
          checkDiscardTriggers(other, oppD);
        }
      }
      renderGame();
    } else {
      const options = [];
      const hasEnemyUnit = other.board.some(m => m !== null);
      if (hasEnemyUnit) {
        options.push({
          label: '💥 ทำลายยูนิทบนสนามอีกฝ่าย 1 ใบ',
          color: '#dc2626',
          onSelect: () => {
            const targets = [];
            other.board.forEach((m, s) => {
              if (m) {
                targets.push({
                  label: `ทำลาย "${m.name}" (ช่อง ${s + 1})`,
                  color: '#b91c1c',
                  onSelect: () => {
                    destroyBoardMonster(other, s, false, true);
                    setLog(`🔥 [ออโต้โคเอ็น] ทำลาย "${m.name}" ของฝ่ายตรงข้ามสำเร็จ!`);
                    renderGame();
                  }
                });
              }
            });
            showChoiceModal('🔥 โคเอ็น: เลือกยูนิทเป้าหมาย', 'เลือกยูนิทที่จะทำลาย:', targets);
          }
        });
      }
      if (other.hand.length > 0) {
        options.push({
          label: '🗑️ บังคับอีกฝ่ายทิ้งการ์ดบนมือ 1 ใบ',
          color: '#7c3aed',
          onSelect: () => {
            const isPvpRemote = (typeof pvpState !== 'undefined' && pvpState.isMultiplayer && pvpState.conn && pvpState.conn.open && other !== gameState.player);
            if (isPvpRemote) {
              const handOpts = other.hand.map(c => ({
                label: `🗑️ ทิ้ง "${c.name}"`,
                color: '#dc2626'
              }));
              requestPvpChoice(
                '🔥 ฝ่ายตรงข้ามเปิดออโต้ "โคเอ็น"',
                'ฝ่ายตรงข้ามบังคับให้คุณทิ้งการ์ดบนมือ 1 ใบ:\nเลือกการ์ดที่จะทิ้งลงนรก:',
                handOpts,
                (optIdx) => {
                  const idx = (optIdx >= 0 && optIdx < other.hand.length) ? optIdx : 0;
                  const oppD = other.hand.splice(idx, 1)[0];
                  resetCardStateForZoneChange(oppD);
                  other.graveyard.push(oppD);
                  setLog(`🔥 [ออโต้โคเอ็น] ฝ่ายตรงข้ามเลือกทิ้งการ์ด "${oppD.name}" 1 ใบลงนรก!`);
                  checkDiscardTriggers(other, oppD);
                  renderGame();
                }
              );
              return;
            }
            let pickIdx = 0, minP = 999;
            other.hand.forEach((c, i) => {
              const p = (c.type === 'Monster') ? (c.power || 0) : 1;
              if (p < minP) { minP = p; pickIdx = i; }
            });
            const oppD = other.hand.splice(pickIdx, 1)[0];
            resetCardStateForZoneChange(oppD);
            other.graveyard.push(oppD);
            setLog(`🔥 [ออโต้โคเอ็น] ${other.name} ทิ้งการ์ด "${oppD.name}" 1 ใบลงนรก!`);
            checkDiscardTriggers(other, oppD);
            renderGame();
          }
        });
      }
      if (options.length > 0) {
        showChoiceModal(
          '🔥 ออโต้: ดราโกนิค เบลดมาสเตอร์ "โคเอ็น"',
          'การ์ดใบนี้ถูกทิ้งลงนรก! เลือกผลความสามารถ 1 อย่าง:',
          options
        );
      }
    }
  }

  // 🐻 THE TRAPPER (KL04): ออโต้ : เมื่อถูกทิ้งสามารถอัญเชิญการ์ดใบนี้ลงสนาม
  if (card.id === 'KL04' || (card.name && card.name.includes('THE TRAPPER'))) {
    const emptySlot = contestant.board.findIndex(m => m === null);
    const getSummonedCard = () => {
      let summoned = null;
      const graveIdx = contestant.graveyard.findIndex(c => c && c.uid === card.uid);
      if (graveIdx !== -1) {
        summoned = contestant.graveyard.splice(graveIdx, 1)[0];
      } else {
        const hIdx = contestant.hand.findIndex(c => c && c.uid === card.uid);
        if (hIdx !== -1) {
          summoned = contestant.hand.splice(hIdx, 1)[0];
        } else {
          summoned = card;
        }
      }
      return summoned;
    };

    if (emptySlot !== -1) {
      const summoned = getSummonedCard();
      if (summoned) {
        resetCardStateForZoneChange(summoned);
        summoned.state = 'Stand';
        contestant.board[emptySlot] = summoned;
        showCardShowcaseBanner(summoned, 'ออโต้: THE TRAPPER!', `🐻 ถูกทิ้ง -> อัญเชิญลงสนามช่องที่ ${emptySlot + 1} ทันที!`, '#dc2626', 1200);
        setLog(`🐻 [ออโต้ - THE TRAPPER] ถูกทิ้ง -> อัญเชิญลงสนามช่องที่ ${emptySlot + 1} ทันที!`);
        if (typeof notifyUnitCalledFromGrave === 'function') {
          notifyUnitCalledFromGrave(summoned, contestant);
        }
        renderGame();
      }
    } else {
      // เมื่อสนามเต็ม 3 ช่อง: ให้เลือกยูนิทบนสนาม 1 ตัวส่งลงนรกเพื่อวางแทนที่
      if (contestant === gameState.player) {
        const replaceChoices = contestant.board.map((m, sIdx) => ({
          label: `💀 ส่ง "${m ? m.name : 'ช่องที่ ' + (sIdx + 1)}" ลงนรก และวาง THE TRAPPER แทนที่`,
          color: '#dc2626',
          card: m,
          onSelect: () => {
            const summoned = getSummonedCard();
            if (!summoned) return;
            const replaced = contestant.board[sIdx];
            if (replaced) {
              resetCardStateForZoneChange(replaced);
              contestant.graveyard.push(replaced);
              setLog(`🐻 [ออโต้ - THE TRAPPER] ส่ง "${replaced.name}" ลงนรก เพื่อวาง THE TRAPPER แทนที่`);
            }
            resetCardStateForZoneChange(summoned);
            summoned.state = 'Stand';
            contestant.board[sIdx] = summoned;
            showCardShowcaseBanner(summoned, 'ออโต้: THE TRAPPER!', `🐻 ถูกทิ้ง -> วางแทนที่ช่องที่ ${sIdx + 1} ทันที!`, '#dc2626', 1200);
            setLog(`🐻 [ออโต้ - THE TRAPPER] วางลงสนามช่องที่ ${sIdx + 1} สำเร็จ!`);
            if (typeof notifyUnitCalledFromGrave === 'function') {
              notifyUnitCalledFromGrave(summoned, contestant);
            }
            renderGame();
          }
        }));
        replaceChoices.push({
          label: 'ไม่ใช้อัญเชิญ (เก็บไว้ในนรก)',
          color: '#475569',
          onSelect: () => {}
        });
        showChoiceModal(
          '🐻 THE TRAPPER: สนามเต็ม 3 ช่อง',
          'ยูนิท "THE TRAPPER" ถูกทิ้ง แต่สนามของคุณเต็ม 3 ช่องแล้ว ต้องการเลือกยูนิทบนสนาม 1 ตัวส่งลงนรกเพื่อวางแทนที่หรือไม่?',
          replaceChoices
        );
      } else {
        let minPowerSlot = -1, minP = 999;
        contestant.board.forEach((m, sIdx) => {
          if (m) {
            const p = getEffectivePower(m, contestant);
            if (p < minP) { minP = p; minPowerSlot = sIdx; }
          }
        });
        if (minPowerSlot !== -1 && minP < 3) {
          const summoned = getSummonedCard();
          if (summoned) {
            const replaced = contestant.board[minPowerSlot];
            if (replaced) {
              resetCardStateForZoneChange(replaced);
              contestant.graveyard.push(replaced);
            }
            resetCardStateForZoneChange(summoned);
            summoned.state = 'Stand';
            contestant.board[minPowerSlot] = summoned;
            showCardShowcaseBanner(summoned, 'AI ออโต้: THE TRAPPER!', `🐻 ถูกทิ้ง -> AI วางแทนที่ช่องที่ ${minPowerSlot + 1}!`, '#dc2626', 1200);
            setLog(`🐻 [AI ออโต้ - THE TRAPPER] ถูกทิ้ง -> วางแทนที่ช่องที่ ${minPowerSlot + 1}!`);
            if (typeof notifyUnitCalledFromGrave === 'function') {
              notifyUnitCalledFromGrave(summoned, contestant);
            }
            renderGame();
          }
        }
      }
    }
  }

  // 👁️ ONE-EYED TERROR (KL13): ออโต้ : เมื่อการ์ดใบนี้ถูกทิ้ง ลีดเดอร์ทั้ง 2 ฝั่ง เสียพลังชีวิต 1 หน่วย
  if (card.id === 'KL13' || (card.name && card.name.includes('ONE-EYED TERROR'))) {
    showCardShowcaseBanner(card, 'ออโต้: ONE-EYED TERROR!', '👁️ ถูกทิ้ง -> ลีดเดอร์ทั้ง 2 ฝั่งเสียพลังชีวิต 1 หน่วย!', '#dc2626', 1300);
    applyLeaderEffectDamage(contestant, 1, `👁️ [ออโต้ - ONE-EYED TERROR] ถูกทิ้ง -> ลีดเดอร์ของ ${contestant.name} เสียพลังชีวิต 1 หน่วย!`);
    applyLeaderEffectDamage(other, 1, `👁️ [ออโต้ - ONE-EYED TERROR] ถูกทิ้ง -> ลีดเดอร์ของ ${other.name} เสียพลังชีวิต 1 หน่วย!`);
    renderGame();
  }

  // BT01_10 (นักเรียนใหม่ โฮมุระ): ออโต้ : เมื่อมีการทิ้งการ์ดบนมือ ทำลายยูนิทฝั่งตรงข้าม 1 ใบ
  const pContestant = gameState.player;
  const aiContestant = gameState.ai;
  if (pContestant && aiContestant) {
    const playerSilenced = !isUnknownProtectingAbilities(pContestant) && Array.isArray(aiContestant.board) && aiContestant.board.some(m => m && m.id === 'BT01_08');
    const aiSilenced = !isUnknownProtectingAbilities(aiContestant) && Array.isArray(pContestant.board) && pContestant.board.some(m => m && m.id === 'BT01_08');

    // ตรวจสอบฝั่ง Player
    if (!playerSilenced && Array.isArray(pContestant.board)) {
      const homuraCount = pContestant.board.filter(m => m && m.id === 'BT01_10').length;
      for (let h = 0; h < homuraCount; h++) {
        const enemyUnits = aiContestant.board.map((m, idx) => ({ m, idx })).filter(item => item.m !== null);
        if (enemyUnits.length > 0) {
          const targetOptions = enemyUnits.map(item => ({
            label: `ทำลาย "${item.m.name}" (ช่อง ${item.idx + 1}, Power ${getEffectivePower(item.m, aiContestant)})`,
            color: '#dc2626',
            onSelect: () => {
              setLog(`🔫 [ออโต้ - นักเรียนใหม่ โฮมุระ] มีการทิ้งการ์ดบนมือ -> ทำลายยูนิท "${item.m.name}" ของฝ่ายตรงข้าม!`);
              destroyBoardMonster(aiContestant, item.idx, false, true);
              renderGame();
            }
          }));
          showChoiceModal(
            '🔫 นักเรียนใหม่ โฮมุระ',
            'มีการทิ้งการ์ดบนมือ! สกิลของ "นักเรียนใหม่ โฮมุระ" ทำงาน:\nเลือกยูนิทของฝ่ายตรงข้ามเพื่อทำลาย:',
            targetOptions
          );
        }
      }
    }

    // ตรวจสอบฝั่ง AI
    if (!aiSilenced && Array.isArray(aiContestant.board)) {
      const homuraCount = aiContestant.board.filter(m => m && m.id === 'BT01_10').length;
      for (let h = 0; h < homuraCount; h++) {
        const playerUnits = pContestant.board.map((m, idx) => ({ m, idx })).filter(item => item.m !== null);
        if (playerUnits.length > 0) {
          let bestSlot = -1, maxP = -1;
          playerUnits.forEach(item => {
            const p = getEffectivePower(item.m, pContestant);
            if (p > maxP) { maxP = p; bestSlot = item.idx; }
          });
          if (bestSlot !== -1) {
            const target = pContestant.board[bestSlot];
            setLog(`🔫 [AI ออโต้ - นักเรียนใหม่ โฮมุระ] มีการทิ้งการ์ดบนมือ -> ทำลายยูนิท "${target.name}" ของคุณ!`);
            destroyBoardMonster(pContestant, bestSlot, false, true);
            renderGame();
          }
        }
      }
    }
  }
}

function isGraveyardSkillLockedByOpponent(contestant) {
  if (!contestant || typeof gameState === 'undefined') return false;
  const opp = (contestant === gameState.player) ? gameState.ai : gameState.player;
  if (!opp || !Array.isArray(opp.board)) return false;

  const oppHandLen = Array.isArray(opp.hand) ? opp.hand.length : 0;
  const myHandLen = Array.isArray(contestant.hand) ? contestant.hand.length : 0;

  // THE LICH (BT02_10): ถ้ามีการ์ดบนมือน้อยกว่าฝั่งตรงข้าม อีกฝั่งไม่สามารถใช้ความสามารถของการ์ดในนรกได้
  if (opp.board.some(m => m && m.id === 'BT02_10') && oppHandLen < myHandLen) {
    return true;
  }

  // THE NEMESIS (BT02_13): ถ้ามีการ์ดบนมือมากกว่าฝั่งตรงข้าม อีกฝั่งไม่สามารถใช้ความสามารถของการ์ดในนรกได้
  if (opp.board.some(m => m && m.id === 'BT02_13') && oppHandLen > myHandLen) {
    return true;
  }

  return false;
}

function isBoardSkillLockedByOpponent(contestant) {
  if (!contestant || typeof gameState === 'undefined') return false;
  if (isUnknownProtectingAbilities(contestant)) return false;
  const opp = (contestant === gameState.player) ? gameState.ai : gameState.player;
  if (!opp || !Array.isArray(opp.board)) return false;
  const oppHandLen = Array.isArray(opp.hand) ? opp.hand.length : 0;
  const myHandLen = Array.isArray(contestant.hand) ? contestant.hand.length : 0;

  // THE LICH (BT02_10): ถ้ามีการ์ดบนมือมากกว่าฝั่งตรงข้าม อีกฝั่งไม่สามารถใช้ความสามารถของการ์ดบนสนามได้
  if (opp.board.some(m => m && m.id === 'BT02_10') && oppHandLen > myHandLen) {
    return true;
  }
  return false;
}

// 🛰️ HIMEKO (RD05): ออโต้ เมื่อเราร่ายเวทมนตร์ ยูนิทนี้พลังโจมตีเพิ่ม 2 หน่วยจนจบเทิร์น
function triggerHimekoSpellBuff(caster) {
  if (!caster || !Array.isArray(caster.board)) return;
  caster.board.forEach(m => {
    if (m && m.id === 'RD05') {
      m.tempPowerMod = (m.tempPowerMod || 0) + 2;
      setLog(`🛰️ [ออโต้ - HIMEKO] ร่ายเวทมนตร์ -> "${m.name}" พลังโจมตี +2 จนจบเทิร์น!`);
    }
  });
}

// 🌌 TRAILBLAZER (RD01): สั่งใช้งาน / 1 เทิร์น : นำการ์ดจากนรกเราไม่เกิน 2 ใบ กลับเข้ากอง
function handleTrailblazerBoardActivation(caster, slotIndex) {
  const monster = caster.board[slotIndex];
  if (!monster) return;
  if (monster.usedSkills && monster.usedSkills.trailblazerActivatedThisTurn) {
    setLog('⚠️ "TRAILBLAZER" ใช้สกิลในเทิร์นนี้ไปแล้ว (ใช้ได้ 1 ครั้ง/เทิร์น)!');
    return;
  }
  const myGrave = Array.isArray(caster.graveyard) ? caster.graveyard : [];
  if (myGrave.length === 0) {
    setLog('⚠️ ไม่มีนรกให้เลือกการ์ดนำกลับเข้ากอง!');
    return false;
  }
  const isAI = (caster !== gameState.player);
  if (isAI) {
    const toReturnCount = Math.min(2, myGrave.length);
    const returnedNames = [];
    for (let i = 0; i < toReturnCount; i++) {
      const picked = myGrave.pop();
      resetCardStateForZoneChange(picked);
      caster.deck.push(picked);
      returnedNames.push(picked.name);
    }
    caster.deck = shuffleDeck(caster.deck);
    if (!monster.usedSkills) monster.usedSkills = {};
    monster.usedSkills.trailblazerActivatedThisTurn = true;
    showCardShowcaseBanner(monster, 'AI ใช้สกิล TRAILBLAZER!', `🌌 นำการ์ดจากนรก (${returnedNames.join(', ')}) กลับเข้ากอง!`, '#2563eb', 1200);
    setLog(`🌌 [AI TRAILBLAZER] นำการ์ดจากนรก (${returnedNames.join(', ')}) กลับเข้ากอง!`);
    renderGame();
    return true;
  }

  // Player selection (up to 2 cards)
  const finishTrailblazer = (selectedCards) => {
    selectedCards.forEach(c => {
      const idx = myGrave.indexOf(c);
      if (idx !== -1) myGrave.splice(idx, 1);
      resetCardStateForZoneChange(c);
      caster.deck.push(c);
    });
    caster.deck = shuffleDeck(caster.deck);
    if (!monster.usedSkills) monster.usedSkills = {};
    monster.usedSkills.trailblazerActivatedThisTurn = true;
    const names = selectedCards.map(c => `"${c.name}"`).join(', ');
    setLog(`🌌 [TRAILBLAZER] นำการ์ดจากนรก ${names} (${selectedCards.length} ใบ) กลับเข้ากองและสับกองเรียบร้อย!`);
    renderGame();
  };

  const pickCardStep = (selectedSoFar = []) => {
    const remainingGrave = myGrave.filter(c => !selectedSoFar.includes(c));
    const choices = remainingGrave.map((c) => ({
      label: `นำ "${c.name}" (${c.type}) กลับเข้ากอง`,
      color: '#2563eb',
      card: c,
      cardId: c.id,
      onSelect: () => {
        selectedSoFar.push(c);
        if (selectedSoFar.length < 2 && remainingGrave.length > 1) {
          showChoiceModal(
            '🌌 TRAILBLAZER: เลือกใบที่ 2 หรือเสร็จสิ้น',
            `เลือกแล้ว 1 ใบ: "${c.name}"\nต้องการเลือกการ์ดจากนรกเพิ่มอีก 1 ใบ หรือนำกลับเข้ากองทันที?`,
            [
              {
                label: '➕ เลือกการ์ดใบที่ 2 เพิ่ม',
                color: '#2563eb',
                onSelect: () => pickCardStep(selectedSoFar)
              },
              {
                label: '✅ พอแล้ว นำ 1 ใบนี้กลับเข้ากองและสับกอง',
                color: '#16a34a',
                onSelect: () => finishTrailblazer(selectedSoFar)
              }
            ]
          );
        } else {
          finishTrailblazer(selectedSoFar);
        }
      }
    }));
    if (selectedSoFar.length === 0) {
      choices.push({
        label: '❌ ยกเลิก (ไม่ใช้สกิล)',
        color: '#6b7280',
        onSelect: () => {
          setLog('ยกเลิกการใช้สกิล TRAILBLAZER');
        }
      });
    }
    showChoiceModal(
      `🌌 TRAILBLAZER: เลือกการ์ดจากนรก (ใบที่ ${selectedSoFar.length + 1}/2)`,
      'เลือกการ์ด 1 ใบจากนรกเพื่อนำกลับเข้ากอง:',
      choices
    );
  };

  pickCardStep([]);
  return true;
}

// 🌌 ลีดเดอร์ รางดาว (L08): สั่งใช้งาน / 1 เทิร์น : นำการ์ดเวทมนตร์ไม่เกิน 1 ใบ จากกองหรือนรกขึ้นมือ
function handleRangdaoLeaderActivation(caster) {
  if (gameState.phase !== 'Main Phase') {
    setLog('⚠️ สกิลลีดเดอร์ รางดาว กดใช้ได้ใน Main Phase เท่านั้น!');
    return false;
  }
  if (caster.leader.abilityUsedThisTurn) {
    setLog('⚠️ ลีดเดอร์ "รางดาว" ใช้ความสามารถในเทิร์นนี้ไปแล้ว (ใช้ได้ 1 ครั้ง/เทิร์น)!');
    return false;
  }

  const isSpell = (c) => c && (c.type === 'NormalSpell' || c.type === 'ReactionSpell' || c.type === 'NSpell' || c.type === 'RSpell');
  const deckSpells = (caster.deck || []).filter(isSpell);
  const graveSpells = (caster.graveyard || []).filter(isSpell);

  if (deckSpells.length === 0 && graveSpells.length === 0) {
    setLog('⚠️ ไม่มีเวทมนตร์ในกองการ์ดหรือนรกที่จะนำขึ้นมือ!');
    return false;
  }

  const isAI = (caster !== gameState.player);
  if (isAI) {
    if (graveSpells.length > 0) {
      const picked = graveSpells[0];
      const gIdx = caster.graveyard.indexOf(picked);
      if (gIdx !== -1) caster.graveyard.splice(gIdx, 1);
      resetCardStateForZoneChange(picked);
      caster.hand.push(picked);
      caster.leader.abilityUsedThisTurn = true;
      showCardShowcaseBanner(caster.leader, 'AI ใช้สกิล Leader รางดาว!', `🌌 นำเวท "${picked.name}" จากนรกขึ้นมือ!`, '#8b5cf6', 1200);
      setLog(`🌌 [AI ลีดเดอร์ รางดาว] นำการ์ดเวทมนตร์ "${picked.name}" จากนรกขึ้นมือ!`);
      renderGame();
      return true;
    } else if (deckSpells.length > 0) {
      const picked = deckSpells[0];
      const dIdx = caster.deck.indexOf(picked);
      if (dIdx !== -1) caster.deck.splice(dIdx, 1);
      resetCardStateForZoneChange(picked);
      caster.hand.push(picked);
      caster.deck = shuffleDeck(caster.deck);
      caster.leader.abilityUsedThisTurn = true;
      showCardShowcaseBanner(caster.leader, 'AI ใช้สกิล Leader รางดาว!', `🌌 นำเวท "${picked.name}" จากกองการ์ดขึ้นมือ!`, '#8b5cf6', 1200);
      setLog(`🌌 [AI ลีดเดอร์ รางดาว] นำการ์ดเวทมนตร์ "${picked.name}" จากกองการ์ดขึ้นมือ และสับกองเรียบร้อย!`);
      renderGame();
      return true;
    }
    return false;
  }

  const pickFromDeck = () => {
    const choices = deckSpells.map((c) => ({
      label: `นำ "${c.name}" (${c.type === 'ReactionSpell' ? 'เวทรีแอค' : 'เวทปกติ'}) ขึ้นมือ`,
      color: '#8b5cf6',
      card: c,
      cardId: c.id,
      onSelect: () => {
        const dIdx = caster.deck.indexOf(c);
        if (dIdx !== -1) caster.deck.splice(dIdx, 1);
        resetCardStateForZoneChange(c);
        caster.hand.push(c);
        caster.deck = shuffleDeck(caster.deck);
        caster.leader.abilityUsedThisTurn = true;
        setLog(`🌌 [ลีดเดอร์ รางดาว] นำการ์ดเวทมนตร์ "${c.name}" จากกองการ์ดขึ้นมือ และสับกองเรียบร้อย!`);
        renderGame();
      }
    }));
    choices.push({
      label: '❌ ยกเลิก (ไม่นำการ์ดขึ้นมือ)',
      color: '#475569',
      onSelect: () => {}
    });
    showChoiceModal('🌌 ลีดเดอร์ รางดาว: เลือกเวทมนตร์จากกองการ์ด', 'เลือกการ์ดเวทมนตร์ 1 ใบจากกองการ์ดเพื่อนำขึ้นมือ:', choices);
  };

  const pickFromGrave = () => {
    const choices = graveSpells.map((c) => ({
      label: `นำ "${c.name}" (${c.type === 'ReactionSpell' ? 'เวทรีแอค' : 'เวทปกติ'}) ขึ้นมือ`,
      color: '#8b5cf6',
      card: c,
      cardId: c.id,
      onSelect: () => {
        const gIdx = caster.graveyard.indexOf(c);
        if (gIdx !== -1) caster.graveyard.splice(gIdx, 1);
        resetCardStateForZoneChange(c);
        caster.hand.push(c);
        caster.leader.abilityUsedThisTurn = true;
        setLog(`🌌 [ลีดเดอร์ รางดาว] นำการ์ดเวทมนตร์ "${c.name}" จากนรกขึ้นมือ!`);
        renderGame();
      }
    }));
    choices.push({
      label: '❌ ยกเลิก (ไม่นำการ์ดขึ้นมือ)',
      color: '#475569',
      onSelect: () => {}
    });
    showChoiceModal('🌌 ลีดเดอร์ รางดาว: เลือกเวทมนตร์จากนรก', 'เลือกการ์ดเวทมนตร์ 1 ใบจากนรกเพื่อนำขึ้นมือ:', choices);
  };

  if (deckSpells.length > 0 && graveSpells.length > 0) {
    showChoiceModal(
      '🌌 สกิลลีดเดอร์ รางดาว',
      'ต้องการนำการ์ดเวทมนตร์จากโซนใดขึ้นมือ (ไม่เกิน 1 ใบ)?',
      [
        {
          label: `🎴 ค้นหาจากกองการ์ด (${deckSpells.length} ใบ)`,
          color: '#8b5cf6',
          onSelect: pickFromDeck
        },
        {
          label: `🪦 เลือกจากกองนรก (${graveSpells.length} ใบ)`,
          color: '#ec4899',
          onSelect: pickFromGrave
        },
        {
          label: '❌ ยกเลิก',
          color: '#475569',
          onSelect: () => {}
        }
      ]
    );
  } else if (deckSpells.length > 0) {
    pickFromDeck();
  } else {
    pickFromGrave();
  }
  return true;
}

// 📖 มารอน (RP08): สั่งใช้งานบนสนาม 1/เทิร์น นำการ์ดจากนรกฝั่งใดก็ได้ 1 ใบกลับเข้ากอง แล้วเจ้าของจั่ว 1 ใบ
function handleMarronBoardActivation(caster, slotIndex) {
  const monster = caster.board[slotIndex];
  if (!monster) return;
  if (monster.usedSkills && monster.usedSkills.marronActivatedThisTurn) {
    setLog('⚠️ "นักวางแผนน้อย มารอน" ใช้สกิลในเทิร์นนี้ไปแล้ว (ใช้ได้ 1 ครั้ง/เทิร์น)!');
    return;
  }

  const opp = (caster === gameState.player) ? gameState.ai : gameState.player;
  const myGrave = Array.isArray(caster.graveyard) ? caster.graveyard : [];
  const oppGrave = Array.isArray(opp.graveyard) ? opp.graveyard : [];

  if (myGrave.length === 0 && oppGrave.length === 0) {
    setLog('⚠️ ไม่มีนรกของฝั่งใดให้เลือกการ์ดนำกลับเข้ากอง!');
    return false;
  }

  const isAI = (caster !== gameState.player);
  if (isAI) {
    if (myGrave.length > 0) {
      const picked = myGrave.pop();
      resetCardStateForZoneChange(picked);
      caster.deck.push(picked);
      caster.deck = shuffleDeck(caster.deck);
      drawCards(caster, 1);
      if (!monster.usedSkills) monster.usedSkills = {};
      monster.usedSkills.marronActivatedThisTurn = true;
      showCardShowcaseBanner(monster, 'AI ใช้สกิลมารอน!', `📖 นำ "${picked.name}" จากนรกกลับเข้ากอง แล้วจั่ว 1 ใบ!`, '#2563eb', 1200);
      setLog(`📖 [AI มารอน] นำ "${picked.name}" จากนรกกลับเข้ากอง และได้จั่วการ์ด 1 ใบ!`);
      renderGame();
      return true;
    }
    return false;
  }

  const zoneChoices = [];
  if (myGrave.length > 0) {
    zoneChoices.push({
      label: `🪦 เลือกการ์ดจากนรกของเรา (${myGrave.length} ใบ) -> นำกลับกองเรา แล้วเราจั่ว 1 ใบ`,
      color: '#2563eb',
      onSelect: () => {
        const cardChoices = myGrave.map((c, idx) => ({
          label: `นำ "${c.name}" (${c.type}) กลับเข้ากอง`,
          color: '#2563eb',
          onSelect: () => {
            const picked = myGrave.splice(idx, 1)[0];
            resetCardStateForZoneChange(picked);
            caster.deck.push(picked);
            caster.deck = shuffleDeck(caster.deck);
            drawCards(caster, 1);
            if (!monster.usedSkills) monster.usedSkills = {};
            monster.usedSkills.marronActivatedThisTurn = true;
            setLog(`📖 [มารอน] นำ "${picked.name}" จากนรกเรากลับเข้ากอง และเราได้จั่วการ์ด 1 ใบ!`);
            renderGame();
          }
        }));
        showChoiceModal('📖 มารอน: เลือกการ์ดจากนรกเรา', 'เลือกการ์ด 1 ใบที่จะนำกลับเข้ากอง:', cardChoices);
      }
    });
  }

  if (oppGrave.length > 0) {
    zoneChoices.push({
      label: `💀 เลือกการ์ดจากนรกอีกฝ่าย (${oppGrave.length} ใบ) -> นำกลับกองอีกฝ่าย แล้วอีกฝ่ายจั่ว 1 ใบ`,
      color: '#dc2626',
      onSelect: () => {
        const cardChoices = oppGrave.map((c, idx) => ({
          label: `นำ "${c.name}" (${c.type}) กลับเข้ากอง`,
          color: '#dc2626',
          onSelect: () => {
            const picked = oppGrave.splice(idx, 1)[0];
            resetCardStateForZoneChange(picked);
            opp.deck.push(picked);
            opp.deck = shuffleDeck(opp.deck);
            drawCards(opp, 1);
            if (!monster.usedSkills) monster.usedSkills = {};
            monster.usedSkills.marronActivatedThisTurn = true;
            setLog(`📖 [มารอน] นำ "${picked.name}" จากนรกอีกฝ่ายกลับเข้ากอง และอีกฝ่ายได้จั่วการ์ด 1 ใบ!`);
            renderGame();
          }
        }));
        showChoiceModal('📖 มารอน: เลือกการ์ดจากนรกอีกฝ่าย', 'เลือกการ์ด 1 ใบที่จะนำกลับเข้ากอง:', cardChoices);
      }
    });
  }

  zoneChoices.push({ label: '❌ ยกเลิก', color: '#475569', onSelect: () => renderGame() });
  showChoiceModal('📖 นักวางแผนน้อย มารอน: สั่งใช้งาน/1 เทิร์น', 'เลือกนรกฝั่งที่ต้องการนำการ์ด 1 ใบกลับเข้ากอง:', zoneChoices);
}

// 🍀 เอโพน่า (RP10): ร่ายปกติจากมือ ทิ้งการ์ดจากกอง 1 ใบ เลือกยูนิทเรา 1 ใบ พลัง +2
function executeEponaHandSkill(caster, spellCard, handIndex) {
  if (caster.deck.length === 0) {
    setLog('❌ กองการ์ดของคุณหมดแล้ว ไม่สามารถทิ้งการ์ดจากกองได้!');
    return;
  }
  const friendlyMonsters = [];
  caster.board.forEach((m, idx) => {
    if (m !== null) friendlyMonsters.push(idx);
  });
  if (friendlyMonsters.length === 0) {
    setLog('❌ ไม่มีมอนสเตอร์บนสนามของคุณให้เลือกเพิ่มพลัง!');
    return;
  }

  const isAI = (caster !== gameState.player);
  if (isAI) {
    const spell = caster.hand.splice(handIndex, 1)[0];
    caster.spellQuota.normalUsed += 1;
    triggerHimekoSpellBuff(caster);
    resetCardStateForZoneChange(spell);
    caster.graveyard.push(spell);

    const milled = caster.deck.pop();
    resetCardStateForZoneChange(milled);
    caster.graveyard.push(milled);

    let bestSlot = friendlyMonsters[0];
    let maxP = -1;
    friendlyMonsters.forEach(s => {
      const p = getEffectivePower(caster.board[s], caster);
      if (p > maxP) { maxP = p; bestSlot = s; }
    });
    const targetM = caster.board[bestSlot];
    targetM.permPowerMod = (targetM.permPowerMod || 0) + 2;
    showCardShowcaseBanner(spell, 'AI ร่ายเวทมนตร์ เอโพน่า!', `🍀 ทิ้ง "${milled.name}" -> บัฟ "${targetM.name}" พลัง +2!`, '#2563eb', 1300);
    setLog(`🍀 [AI เอโพน่า] ทิ้ง "${milled.name}" จากกองลงนรก -> "${targetM.name}" พลังโจมตีเพิ่ม +2 (เป็น ${getEffectivePower(targetM, caster)})!`);
    renderGame();
    return;
  }

  const choices = friendlyMonsters.map(s => ({
    label: `เลือก "${caster.board[s].name}" (ช่อง ${s + 1}) พลัง +2`,
    color: '#2563eb',
    onSelect: () => {
      const curIdx = caster.hand.findIndex(c => c.uid === spellCard.uid);
      if (curIdx === -1) return;
      const spell = caster.hand.splice(curIdx, 1)[0];
      caster.spellQuota.normalUsed += 1;
      resetCardStateForZoneChange(spell);
      caster.graveyard.push(spell);

      const milled = caster.deck.pop();
      resetCardStateForZoneChange(milled);
      caster.graveyard.push(milled);

      const targetM = caster.board[s];
      targetM.permPowerMod = (targetM.permPowerMod || 0) + 2;
      showCardShowcaseBanner(spell, 'ร่ายเวทมนตร์ เอโพน่า!', `🍀 ทิ้ง "${milled.name}" -> บัฟ "${targetM.name}" พลัง +2!`, '#2563eb', 1300);
      setLog(`🍀 [เอโพน่า] ทิ้ง "${milled.name}" จากกองลงนรก -> "${targetM.name}" พลังโจมตีเพิ่ม +2 (เป็น ${getEffectivePower(targetM, caster)})!`);
      renderGame();
    }
  }));

  showChoiceModal('🍀 ผู้นำพาความโชคดี เอโพน่า: เลือกยูนิทเป้าหมาย', 'เลือกยูนิทบนสนามของคุณ 1 ใบที่จะเพิ่มพลังโจมตี +2:', choices);
}

// 🍀 เอโพน่า (RP10): สั่งใช้งานในนรก / 1 เกม เมื่อเลือด <= 3 ส่งไปมิติมืด เพื่อจั่ว 2 ใบ
function executeEponaGraveSkill(contestant, card) {
  if (isGraveyardSkillLockedByOpponent(contestant)) {
    setLog('🔒 ไม่สามารถใช้ความสามารถของการ์ดในนรกได้ (ฝ่ายตรงข้ามมี บลาสเตอร์ เบลด และมือมากกว่า)!');
    return;
  }
  const curIdx = contestant.graveyard.findIndex(c => c && c.uid === card.uid);
  if (curIdx === -1 || contestant.eponaUsedThisGame) return;
  contestant.eponaUsedThisGame = true;
  const epona = contestant.graveyard.splice(curIdx, 1)[0];
  resetCardStateForZoneChange(epona);
  contestant.darkDimension.push(epona);
  drawCards(contestant, 2);
  showCardShowcaseBanner(epona, 'เอโพน่า สั่งใช้งานจากนรก!', '🌌 นำเข้ามิติมืด เพื่อจั่วการ์ด 2 ใบ!', '#2563eb', 1300);
  setLog(`🍀 [เอโพน่า - ในนรก] ส่ง "เอโพน่า" ไปมิติมืด -> จั่วการ์ด 2 ใบ สำเร็จ!`);
  renderGame();
}

// 🌿 มิโกะต้นไม้แห่งชีวิต เอเลน (RP11): เลือกการ์ดจากนรกเรากลับเข้ากองเรา 2 ใบ สลับกอง จากนั้นจั่วการ์ด 2 ใบ แล้วทิ้งการ์ดบนมือ 1 ใบ
function executeElenHandSkill(caster, spellCard, handIndex) {
  if (!Array.isArray(caster.graveyard)) caster.graveyard = [];

  const isAI = (caster !== gameState.player);
  if (isAI) {
    if (caster.graveyard.length < 2) {
      setLog('❌ ต้องมีการ์ดในกองนรกของคุณอย่างน้อย 2 ใบเพื่อนำกลับเข้ากอง!');
      return;
    }
    const curIdx = caster.hand.findIndex(c => c.uid === spellCard.uid);
    const spell = curIdx !== -1 ? caster.hand.splice(curIdx, 1)[0] : spellCard;
    caster.spellQuota.normalUsed += 1;
    triggerHimekoSpellBuff(caster);
    resetCardStateForZoneChange(spell);
    caster.graveyard.push(spell);

    const candidates = caster.graveyard.filter(c => c !== spell);
    if (candidates.length >= 2) {
      const c1 = candidates[0];
      const idx1 = caster.graveyard.indexOf(c1);
      if (idx1 !== -1) {
        caster.graveyard.splice(idx1, 1);
        resetCardStateForZoneChange(c1);
        caster.deck.push(c1);
      }
      const rem = caster.graveyard.filter(c => c !== spell);
      const c2 = rem[0];
      const idx2 = caster.graveyard.indexOf(c2);
      if (idx2 !== -1) {
        caster.graveyard.splice(idx2, 1);
        resetCardStateForZoneChange(c2);
        caster.deck.push(c2);
      }
    }
    caster.deck = shuffleDeck(caster.deck);
    triggerHimekoSpellBuff(caster);
    drawCards(caster, 2);
    if (caster.hand.length > 0) {
      const discarded = (typeof isHardAI === 'function' && isHardAI())
        ? spliceBestAIDiscard(caster)
        : caster.hand.pop();
      if (discarded) {
        resetCardStateForZoneChange(discarded);
        caster.graveyard.push(discarded);
        checkDiscardTriggers(caster, discarded);
      }
    }
    showCardShowcaseBanner(spell, 'AI ร่ายเวทมนตร์ เอเลน!', '🌿 เลือกการ์ดจากนรก 2 ใบกลับเข้ากอง จั่ว 2 และทิ้ง 1!', '#2563eb', 1300);
    setLog(`🌿 [AI เอเลน] เลือกการ์ดจากนรก 2 ใบกลับเข้ากอง สลับกอง แล้วจั่ว 2 ใบ จากนั้นทิ้งมือ 1 ใบ!`);
    renderGame();
    return;
  }

  // Player
  const curIdx = caster.hand.findIndex(c => c.uid === spellCard.uid);
  if (curIdx === -1) return;
  const spell = caster.hand.splice(curIdx, 1)[0];
  caster.spellQuota.normalUsed += 1;
  resetCardStateForZoneChange(spell);
  caster.graveyard.push(spell);

  // ดึงการ์ดในนรกที่ไม่ใช่ใบที่เพิ่งร่าย
  const eligibleGrave = caster.graveyard.filter(c => c && c !== spell && c.uid !== spell.uid);
  if (eligibleGrave.length < 2) {
    setLog('❌ ต้องมีการ์ดในกองนรกของคุณอย่างน้อย 2 ใบเพื่อนำกลับเข้ากอง!');
    // คืนการ์ดกลับมือหากไม่พอ
    const spellIdx = caster.graveyard.indexOf(spell);
    if (spellIdx !== -1) caster.graveyard.splice(spellIdx, 1);
    caster.hand.splice(curIdx, 0, spell);
    caster.spellQuota.normalUsed = Math.max(0, caster.spellQuota.normalUsed - 1);
    renderGame();
    return;
  }

  showGraveRecycleModal(caster, 2, (selectedUids) => {
    const selectedCards = [];
    const uidSet = new Set(selectedUids.map(String));
    for (let i = caster.graveyard.length - 1; i >= 0 && selectedCards.length < 2; i--) {
      const c = caster.graveyard[i];
      if (c && uidSet.has(String(c.uid)) && c !== spell && c.uid !== spell.uid) {
        caster.graveyard.splice(i, 1);
        resetCardStateForZoneChange(c);
        caster.deck.push(c);
        selectedCards.push(c);
      }
    }
    caster.deck = shuffleDeck(caster.deck);
    triggerHimekoSpellBuff(caster);
    drawCards(caster, 2);
    setLog(`🌿 [เอเลน] นำ ${selectedCards.map(c => `"${c.name}"`).join(' และ ')} จากนรกกลับเข้ากอง สลับกอง และได้จั่ว 2 ใบ!`);
    renderGame();

    // จากนั้นทิ้งการ์ดบนมือ 1 ใบ
    if (caster.hand.length > 0) {
      const isSoulSaverTutorial = (window.BOFTutorial && typeof window.BOFTutorial.getSession === 'function' && window.BOFTutorial.getSession()?.id === 'royal_hand_advantage_soulsaver') || (typeof guidedSession !== 'undefined' && guidedSession && guidedSession.id === 'royal_hand_advantage_soulsaver');
      const discardChoices = caster.hand.map((card, idx) => ({
        label: `ทิ้ง "${card.name}"` + (isSoulSaverTutorial && card.id === 'RP01' ? ' ❌ (ห้ามทิ้งในบทเรียน)' : ''),
        color: (isSoulSaverTutorial && card.id === 'RP01') ? '#475569' : '#dc2626',
        disabled: !!(isSoulSaverTutorial && card.id === 'RP01'),
        card: card,
        cardId: card.id,
        onSelect: () => {
          const discarded = caster.hand.splice(idx, 1)[0];
          resetCardStateForZoneChange(discarded);
          caster.graveyard.push(discarded);
          setLog(`🌿 [เอเลน] ทิ้ง "${discarded.name}" 1 ใบจากมือลงนรกเรียบร้อย!`);
          checkDiscardTriggers(caster, discarded);
          if (typeof showCardShowcaseBanner === 'function') {
            showCardShowcaseBanner(spell, 'ร่ายเวทมนตร์ เอเลน สำเร็จ!', `🌿 นำการ์ด 2 ใบกลับเข้ากอง จั่ว 2 ใบ และทิ้ง "${discarded.name}" 1 ใบ!`, '#2563eb', 1300);
          }
          renderGame();
        }
      }));
      showChoiceModal(
        '🌿 มิโกะต้นไม้แห่งชีวิต เอเลน: เลือกการ์ดที่จะทิ้ง',
        'หลังจากจั่วการ์ด 2 ใบแล้ว คุณต้องเลือกทิ้งการ์ดบนมือ 1 ใบลงสู่สุสาน:',
        discardChoices
      );
    } else {
      renderGame();
    }
  }, spell.uid, spell, {
    title: '🌿 มิโกะต้นไม้แห่งชีวิต เอเลน',
    exactCount: 2,
    titleColor: '#38bdf8'
  });
}

function executeStartPhase(contestant, onStartEffectsComplete = null) {
  contestant.turnsTaken += 1;
  contestant.attacksThisTurn = 0;
  contestant.unitsDestroyedThisTurn = 0;
  contestant.futureUsedThisTurn = false;
  contestant.lapineUsedThisTurn = false;
  contestant.leader.abilityUsedThisTurn = false;
  contestant.spellQuota.normalUsed = 0;
  contestant.spellQuota.reactionUsed = 0;
  if (typeof gameState !== 'undefined' && gameState) {
    if (gameState.player && gameState.player.spellQuota) gameState.player.spellQuota.reactionUsed = 0;
    if (gameState.ai && gameState.ai.spellQuota) gameState.ai.spellQuota.reactionUsed = 0;
  }
  contestant.theEndRevivedThisTurn = false;
  contestant.slasherRevivedThisTurn = false;
  contestant.xenomorphRevivedThisTurn = false;
  contestant.executionerRevivedThisTurn = false;
  contestant.homuraUsedThisTurn = false;
  contestant.madokaProtectUsedThisTurn = false;
  contestant.momoGraveUsedThisTurn = false;
  contestant.aceRevivedThisTurn = false;
  contestant.maskHibanaUsedThisTurn = false;
  contestant.hibanaMaskAttackUsedThisTurn = false;
  contestant.chaosDuoGraveUsedThisTurn = false;
  contestant.harmonyGraveUsedThisTurn = false;
  contestant.azazelBattleSaveUsedThisTurn = false;
  contestant.mephistoReactionUsedThisTurn = false;
  contestant.bt03_11GraveUsedThisTurn = false;
  if (typeof gameState !== 'undefined' && gameState) {
    if (gameState.player) {
      gameState.player.azazelBattleSaveUsedThisTurn = false;
      gameState.player.mephistoReactionUsedThisTurn = false;
      gameState.player.bt03_11GraveUsedThisTurn = false;
    }
    if (gameState.ai) {
      gameState.ai.azazelBattleSaveUsedThisTurn = false;
      gameState.ai.mephistoReactionUsedThisTurn = false;
      gameState.ai.bt03_11GraveUsedThisTurn = false;
    }
  }

  drawCards(contestant, 1);

  contestant.board.forEach(m => {
    if (m) {
      m.state = 'Stand';
      m.usedSkills = {};
      m.indestructibleUntilNextTurn = false;
      m.oatShieldUsedThisTurn = false;
      m.beelzebubBuffThisTurn = false;
      m.revivedThisTurn = false;
      m.tokoyaRestUsedThisTurn = false;
      m.tokoyaStandUsedThisTurn = false;
      m.taitenBattleUsedThisTurn = false;
      m.burnLeaderOnKill = false;
      m.tauntedByLeviathanUid = null;
      m.hanabiUsedThisTurn = false;
      m.sparkconBounceTriggerCountThisTurn = 0;
      m.sparkconNegateUsedThisTurn = false;
      m.slasherDrawBurnUsedThisTurn = false;
      m.ghoulDestroyUsedThisTurn = false;
      m.isSilencedUntilEndOfTurn = false;
      m.kirishiReviveUsedThisTurn = false;
      // ล้างบัฟ "จนจบเทิร์นอีกฝั่ง" ของฝ่ายตรงข้ามเมื่อจบเทิร์นอีกฝั่งแล้วเข้าเทิร์นเรา
      m.untilEnemyEndPowerMod = 0;
    }
  });

  if (contestant.leader && contestant.leader.id === 'L01') {
    triggerDejitLeaderStartTurn(contestant, () => {
      triggerDoomsdayStartTurnQueue(contestant, onStartEffectsComplete);
    });
    return;
  }

  if (contestant.leader && contestant.leader.id === 'L02') {
    triggerKhunNueaStartTurn(contestant, () => {
      triggerDoomsdayStartTurnQueue(contestant, onStartEffectsComplete);
    });
    return;
  }

  if (contestant.leader && contestant.leader.id === 'L06') {
    triggerOatLeaderStartTurn(contestant, () => {
      triggerDoomsdayStartTurnQueue(contestant, onStartEffectsComplete);
    });
    return;
  }

  if (contestant.leader && contestant.leader.id === 'L09') {
    triggerEntityLeaderStartTurn(contestant, () => {
      triggerDoomsdayStartTurnQueue(contestant, onStartEffectsComplete);
    });
    return;
  }


  triggerDoomsdayStartTurnQueue(contestant, onStartEffectsComplete);
}

function executeEndPhaseCleanup(activeContestant, onDone = null) {
  // เคลียร์การ์ดใน castingZone ที่อาจตกค้างให้ลงนรกเสมอ
  flushCastingZone(activeContestant);

  const finishCleanup = () => {
    // มิกิ ซายากะ (MD02): ถ้ามี ซากุระ เคียวโกะ (MD05) บนสนาม เมื่อจบเทิร์น สแตร์นการ์ดใบนี้
    if (Array.isArray(activeContestant.board)) {
      const hasKyoko = activeContestant.board.some(m => m && (m.id === 'MD05' || (m.name && m.name.includes('ซากุระ เคียวโกะ'))));
      if (hasKyoko) {
        activeContestant.board.forEach(m => {
          if (m && (m.id === 'MD02' || (m.name && m.name.includes('มิกิ ซายากะ'))) && m.state === 'Rest') {
            m.state = 'Stand';
            setLog(`🗡️ [ออโต้จบเทิร์น - มิกิ ซายากะ] มี "ซากุระ เคียวโกะ" อยู่บนสนาม -> เปลี่ยนเป็นสภาพ Stand!`);
          }
        });
      }

      // 🐉 DAN HENG จ้าวทรนงคงปฐพี (RD04): ออโต้จบเทิร์นเรา สแตร์นยูนิทนี้
      activeContestant.board.forEach(m => {
        if (m && m.id === 'RD04' && m.state === 'Rest') {
          m.state = 'Stand';
          setLog(`🐉 [ออโต้จบเทิร์น - DAN HENG จ้าวทรนงคงปฐพี] สแตร์นตัวเองบนสนาม!`);
        }
      });
    }

    activeContestant.board.forEach((m, idx) => {
      if (!m) return;
      m.beelzebubBuffThisTurn = false;

      if (m.returnFromDarkDimensionId) {
        const baseId = m.returnFromDarkDimensionId;
        const futureName = m.name;
        fxCardDestroyed(activeContestant, idx, m);
        activeContestant.board[idx] = null;
        resetCardStateForZoneChange(m);
        activeContestant.graveyard.push(m);

        const darkIdx = activeContestant.darkDimension.findIndex(d => d.id === baseId);
        if (darkIdx !== -1) {
          const returnedUnit = activeContestant.darkDimension.splice(darkIdx, 1)[0];
          resetCardStateForZoneChange(returnedUnit);
          returnedUnit.state = 'Stand';
          activeContestant.board[idx] = returnedUnit;
          setLog(`🌌 [จบเทิร์นอนาคต] นำ "${futureName}" ลงนรก และคอล "${returnedUnit.name}" จากมิติมืดกลับลงสนาม!`);
        }
        return;
      }

      if (m.destroyAtEndOfTurn) {
        destroyBoardMonster(activeContestant, idx);
        setLog(`🔥 "${m.name}" ถูกทำลายเมื่อจบเทิร์นตามเงื่อนไขความสามารถ!`);
      }
    });

    [gameState.player, gameState.ai].forEach(side => {
      side.board.forEach(m => {
        if (m) {
          m.tempPowerMod = 0;
          m.immuneToEnemyEffectsUntilEndOfTurn = false;
          m.revivedThisTurn = false;
          m.burnLeaderOnKill = false;
          m.tokoyaRestUsedThisTurn = false;
          m.tokoyaStandUsedThisTurn = false;
          m.taitenBattleUsedThisTurn = false;
          m.krasueUsedThisTurn = false;
          m.krasueUsedSideThisTurn = { player: false, ai: false };
          m.uroborosAttackedTwice = false;
        }
      });
    });

    if (onDone) onDone();
  };

  // แลนด์สเปล "สัญญาปีศาจ" (DMS01) ในมิติมืด: เมื่อจบเทิร์น เลือกการ์ดจากดรอป 1 ใบขึ้นมือ
  if (
    Array.isArray(activeContestant.darkDimension) &&
    activeContestant.darkDimension.some(d => d && d.id === 'DMS01') &&
    activeContestant.graveyard.length > 0
  ) {
    if (activeContestant === gameState.player && activeContestant.graveyard.length > 1) {
      const uniqueMap = new Map();
      activeContestant.graveyard.forEach(c => { if (c && !uniqueMap.has(c.id)) uniqueMap.set(c.id, c); });
      const options = Array.from(uniqueMap.values()).map(targetCard => ({
        label: `นำ "${targetCard.name}" ขึ้นมือ`,
        color: '#7c3aed',
        onSelect: () => {
          gameState.isWaitingForChoice = false;
          const gIdx = activeContestant.graveyard.findIndex(c => c && c.id === targetCard.id);
          if (gIdx !== -1) {
            const recovered = activeContestant.graveyard.splice(gIdx, 1)[0];
            resetCardStateForZoneChange(recovered);
            activeContestant.hand.push(recovered);
            setLog(`📜 [สัญญาปีศาจ - มิติมืด] เมื่อจบเทิร์น นำ "${recovered.name}" จากดรอปขึ้นมือสำเร็จ!`);
            renderGame();
          }
          finishCleanup();
        }
      }));
      gameState.isWaitingForChoice = true;
      showChoiceModal('📜 สัญญาปีศาจ (มิติมืด)', 'เมื่อจบเทิร์น เลือกการ์ด 1 ใบจากกองดรอป (นรก) เพื่อนำกลับขึ้นมือ:', options);
      return;
    } else {
      const recovered = activeContestant.graveyard.pop();
      resetCardStateForZoneChange(recovered);
      activeContestant.hand.push(recovered);
      setLog(`📜 [สัญญาปีศาจ - มิติมืด] เมื่อจบเทิร์น นำ "${recovered.name}" 1 ใบจากดรอปขึ้นมือของ ${activeContestant.name}!`);
      renderGame();
    }
  }

  finishCleanup();
}

// 🪄 คิวเบย์ (BT01_11): สั่งใช้งานจากบนมือ : ทิ้งการ์ดใบนี้ ค้นหาการ์ดยูนิทเผ่า “สาวน้อยเวทมนตร์” จากกอง 2 ใบ ขึ้นมือ
function activateKyubeyHandSkill(contestant, handIndex) {
  if (!contestant || !Array.isArray(contestant.hand) || handIndex < 0 || handIndex >= contestant.hand.length) return;
  const kyubey = contestant.hand.splice(handIndex, 1)[0];
  resetCardStateForZoneChange(kyubey);
  contestant.graveyard.push(kyubey);
  setLog(`🪄 [สั่งใช้งานจากบนมือ] ทิ้ง "${kyubey.name}" ลงนรก`);
  if (typeof checkDiscardTriggers === 'function') {
    checkDiscardTriggers(contestant, kyubey);
  }

  const isAI = (contestant !== gameState.player);
  const filterStep = { targetType: 'Monster', targetTribe: 'สาวน้อยเวทมนตร์' };
  const maxPick = 2;
  const pickedNames = [];

  const finishSearch = () => {
    contestant.deck = shuffleDeck(contestant.deck);
    if (pickedNames.length > 0) {
      setLog(`🪄 [คิวเบย์] ค้นหายูนิทเผ่า "สาวน้อยเวทมนตร์" ("${pickedNames.join(', ')}") จากกองการ์ดขึ้นมือ พร้อมสับกอง!`);
    } else {
      setLog(`🪄 [คิวเบย์] ไม่พบยูนิทเผ่า "สาวน้อยเวทมนตร์" ในกองการ์ด (สับกองเรียบร้อย)`);
    }
    renderGame();
  };

  if (isAI) {
    for (let i = 0; i < maxPick; i++) {
      const matches = EffectEngine.filterCards(contestant.deck, filterStep);
      if (matches.length === 0) break;
      const dIdx = contestant.deck.findIndex(c => c.uid === matches[0].uid);
      if (dIdx !== -1) {
        const picked = contestant.deck.splice(dIdx, 1)[0];
        resetCardStateForZoneChange(picked);
        contestant.hand.push(picked);
        pickedNames.push(picked.name);
      }
    }
    finishSearch();
    return;
  }

  const promptNextPick = (pickNumber) => {
    const matches = EffectEngine.filterCards(contestant.deck, filterStep);
    if (matches.length === 0 || pickNumber > maxPick) {
      finishSearch();
      return;
    }

    const uniqueMap = new Map();
    matches.forEach(c => { if (!uniqueMap.has(c.id)) uniqueMap.set(c.id, c); });
    const options = Array.from(uniqueMap.values()).map(targetCard => ({
      label: `นำ "${targetCard.name}" (Power ${targetCard.power}) ขึ้นมือ [ใบที่ ${pickNumber}/${maxPick}]`,
      color: '#16a34a',
      onSelect: () => {
        const dIdx = contestant.deck.findIndex(c => c.id === targetCard.id);
        if (dIdx !== -1) {
          const picked = contestant.deck.splice(dIdx, 1)[0];
          resetCardStateForZoneChange(picked);
          contestant.hand.push(picked);
          pickedNames.push(picked.name);
        }
        promptNextPick(pickNumber + 1);
      }
    }));

    options.push({
      label: pickNumber === 1 ? '❌ ไม่ค้นหา (สับกองการ์ด)' : `✅ พอแล้ว (นำขึ้นมือ ${pickedNames.length} ใบ)`,
      color: '#475569',
      onSelect: () => finishSearch()
    });

    showChoiceModal(
      '🪄 คิวเบย์ - ค้นหากองการ์ด',
      `เลือกการ์ดยูนิทเผ่า "สาวน้อยเวทมนตร์" จากกองการ์ดขึ้นมือ (เลือกได้สูงสุด 2 ใบ):\nกำลังเลือกใบที่ ${pickNumber}/${maxPick}`,
      options
    );
  };

  promptNextPick(1);
}

// เมื่อผู้เล่นคลิกที่การ์ดบนมือตัวเอง
function handleHandCardClick(handIndex) {
  const player = gameState.player;
  const ai = gameState.ai;
  const clickedCard = player ? player.hand[handIndex] : null;
  if (!clickedCard) return;

  const isAshilaReadyInBattle = (clickedCard.id === 'DM07' && player.unitsDestroyedThisTurn >= 2 && gameState.phase === 'Battle Phase');
  const isHomuraReadyInBattle = (clickedCard.id === 'MD08' && player.attacksThisTurn >= 2 && player.attacksThisTurn <= 3 && gameState.phase === 'Battle Phase' && player.board.some(m => m !== null));
  const awaitingHandTarget = gameState.pendingAction && gameState.pendingAction.type === 'MODULAR_SELECT_TARGET' && gameState.pendingAction.targetZone === 'PLAYER_HAND';

  if (!awaitingHandTarget) {
    if (gameState.gameOver || gameState.isRollingDice || gameState.activeTurn !== 'player' || (gameState.phase !== 'Main Phase' && !isAshilaReadyInBattle && !isHomuraReadyInBattle)) {
      setLog('⚠️ ลงการ์ดหรือใช้เวทมนตร์จากมือได้เฉพาะใน Main Phase ของคุณเท่านั้น!');
      return;
    }
    if (isInteractionBlocked()) {
      setLog('⏳ กรุณารอและดำเนินการเลือกของความสามารถให้เสร็จสิ้นก่อน!');
      return;
    }
  }

  // กรณีที่ 1: อยู่ระหว่างรอคลิกเลือกการ์ดบนมือจาก Modular EffectEngine
  if (gameState.pendingAction) {
    const action = gameState.pendingAction;
    if (action.type === 'MODULAR_SELECT_TARGET' && action.targetZone === 'PLAYER_HAND') {
      if (action.excludeHandUid && clickedCard.uid === action.excludeHandUid) {
        setLog('⚠️ กรุณาคลิกเลือกการ์ดใบอื่นบนมือเพื่อใช้ทิ้ง!');
        return;
      }
      if (action.onSelectHand) action.onSelectHand(handIndex);
      action.remainingCount -= 1;
      if (action.remainingCount <= 0) {
        const doneCb = action.onAllSelected;
        gameState.pendingAction = null;
        if (doneCb) doneCb();
      } else {
        renderGame();
      }
      return;
    }

    setLog('⚠️ กรุณาคลิกเลือกเป้าหมายบนสนามตามที่ระบบแจ้งเตือนอยู่!');
    return;
  }

  if (gameState.selectedHandIndex === handIndex) {
    gameState.selectedHandIndex = null;
    setLog('ยกเลิกการเลือกการ์ดบนมือ');
    renderGame();
    return;
  }

  // กรณีที่ 2: คลิกการ์ด Monster บนมือ
  if (clickedCard.type === 'Monster') {
    // 1. ไฮบริดเด็คไดโน (อินโดมินัสเร็กซ์ DN06 / อินโดแรปเตอร์ DN07)
    if (Array.isArray(clickedCard.hybridMaterials)) {
      handleDinoHybridHandMenu(handIndex);
      return;
    }

    // 2. เด็ควันสิ้นโลก: ฟิวเจอร์ไดรฟ์ / แอชชี่ล่า
    if (clickedCard.id === 'DM07' || clickedCard.futureBaseId) {
      handleDoomsdayHandMenu(handIndex);
      return;
    }

    // 3. อาคุมะ โฮมุระ (MD08)
    if (clickedCard.id === 'MD08') {
      const canTriggerSpecial = (player.attacksThisTurn >= 2 && player.attacksThisTurn <= 3 && player.board.some(m => m !== null));
      if (gameState.phase === 'Battle Phase') {
        if (canTriggerSpecial) {
          checkAkumaHomuraHandTrigger(player);
        } else {
          setLog('⚠️ "อาคุมะ โฮมุระ" สั่งใช้งานใน Battle Phase ได้เมื่อทำการโจมตีครบ 2-3 ครั้งในเทิร์นนี้และมียูนิตสังเวยบนสนาม!');
        }
        return;
      }
      if (canTriggerSpecial) {
        showChoiceModal(
          '👿 อาคุมะ โฮมุระ',
          'เลือกรูปแบบการใช้งาน "อาคุมะ โฮมุระ":',
          [
            {
              label: '👿 สั่งใช้งานจากบนมือ (สังเวยยูนิตเรา 1 ใบเพื่ออัญเชิญ และทำลายยูนิตอีกฝ่าย 1 ใบ)',
              color: '#7c3aed',
              onSelect: () => checkAkumaHomuraHandTrigger(player)
            },
            {
              label: '👤 อัญเชิญแบบปกติ (วางลงช่องสนามตามปกติ)',
              color: '#16a34a',
              onSelect: () => {
                askCardUseConfirmation(clickedCard, 'อัญเชิญยูนิตใบนี้ลงสู่สนามของคุณ', () => {
                  gameState.selectedAttackerSlot = null;
                  gameState.selectedHandIndex = handIndex;
                  setLog(`เลือก "${clickedCard.name}" แล้ว — คลิกที่ช่องบนสนามของคุณเพื่อวาง Monster`);
                  renderGame();
                }, true);
              }
            }
          ]
        );
        return;
      }
    }

    // 3.5 คิวเบย์ (BT01_11)
    if (clickedCard.id === 'BT01_11') {
      showChoiceModal(
        '🪄 คิวเบย์',
        'เลือกรูปแบบการใช้งาน "คิวเบย์":',
        [
          {
            label: '✨ สั่งใช้งานจากบนมือ (ทิ้งการ์ดใบนี้ ค้นหาการ์ดยูนิทเผ่า "สาวน้อยเวทมนตร์" จากกอง 2 ใบ ขึ้นมือ)',
            color: '#7c3aed',
            onSelect: () => activateKyubeyHandSkill(player, handIndex)
          },
          {
            label: '👤 อัญเชิญแบบปกติ (วางลงช่องสนามตามปกติ)',
            color: '#16a34a',
            onSelect: () => {
              askCardUseConfirmation(clickedCard, 'อัญเชิญยูนิตใบนี้ลงสู่สนามของคุณ', () => {
                gameState.selectedAttackerSlot = null;
                gameState.selectedHandIndex = handIndex;
                setLog(`เลือก "${clickedCard.name}" แล้ว — คลิกที่ช่องบนสนามของคุณเพื่อวาง Monster`);
                renderGame();
              }, true);
            }
          },
          { label: '❌ ยกเลิก', color: '#475569', onSelect: () => renderGame() }
        ]
      );
      return;
    }

    // 3.6 ฮิบานะหน้ากากมายา (BT02_05)
    if (clickedCard.id === 'BT02_05') {
      const opp = ai;
      const canSilence = !player.maskHibanaUsedThisTurn && opp.board.some(m => m !== null);
      showChoiceModal(
        '🎭 ฮิบานะหน้ากากมายา',
        'เลือกรูปแบบการใช้งาน "ฮิบานะหน้ากากมายา":',
        [
          {
            label: player.maskHibanaUsedThisTurn
              ? '🔒 สั่งใช้งานจากบนมือ (ความสามารถนี้ใช้งานการ์ดชื่อเดียวกันได้เพียงแค่เทิร์นละ 1 ครั้งเท่านั้น)'
              : '🎭 สั่งใช้งานจากบนมือ (ทิ้งการ์ดนี้ลงนรก ยกเลิกความสามารถยูนิทฝั่งตรงข้าม 1 ใบจนจบเทิร์น และลีดเดอร์เสีย HP 1)',
            disabled: !canSilence,
            color: '#7c3aed',
            onSelect: () => activateMaskHibanaHandSkill(player, handIndex)
          },
          {
            label: '👤 อัญเชิญแบบปกติ (วางลงช่องสนามตามปกติ)',
            color: '#16a34a',
            onSelect: () => {
              askCardUseConfirmation(clickedCard, 'อัญเชิญยูนิตใบนี้ลงสู่สนามของคุณ', () => {
                gameState.selectedAttackerSlot = null;
                gameState.selectedHandIndex = handIndex;
                setLog(`เลือก "${clickedCard.name}" แล้ว — คลิกที่ช่องบนสนามของคุณเพื่อวาง Monster`);
                renderGame();
              }, true);
            }
          },
          { label: '❌ ยกเลิก', color: '#475569', onSelect: () => renderGame() }
        ]
      );
      return;
    }

    // 3.7 THE PROJECT UROBOROS-NE (BT02_11)
    if (clickedCard.id === 'BT02_11') {
      const hasMastermind = player.graveyard.some(c => c && (c.id === 'BT02_12' || (c.name && c.name.includes('THE MASTERMIND'))));
      const hasNemesis = player.graveyard.some(c => c && (c.id === 'BT02_13' || (c.name && c.name.includes('THE NEMESIS'))));
      const hasEmptySlot = player.board.some(m => m === null);
      const canSpecialSummon = hasMastermind && hasNemesis && hasEmptySlot;

      if (canSpecialSummon) {
        showChoiceModal(
          '🧬 THE PROJECT UROBOROS-NE',
          'เลือกรูปแบบการใช้งาน "THE PROJECT UROBOROS-NE":',
          [
            {
              label: '🧬 สั่งใช้งานจากบนมือ (นำ THE MASTERMIND และ THE NEMESIS จากนรกเข้ามิติมืด เพื่ออัญเชิญยูนิทนี้)',
              color: '#dc2626',
              onSelect: () => activateUroborosSpecialSummon(player, handIndex)
            },
            { label: '❌ ยกเลิก', color: '#475569', onSelect: () => renderGame() }
          ]
        );
        return;
      } else {
        setLog('🚫 "THE PROJECT UROBOROS-NE" ไม่สามารถอัญเชิญแบบปกติได้! (ต้องมี "THE MASTERMIND" และ "THE NEMESIS" ในนรก และสนามมีช่องว่าง เพื่อสั่งใช้งานจากบนมือ)');
        return;
      }
    }

    // 3.8 THE JUDGMENT (KL01)
    if (clickedCard.id === 'KL01') {
      const entityUnitsInGrave = (player.graveyard || []).filter(c => c && c.type === 'Monster' && (hasCardTribe(c, 'ENTITY') || c.tribe === 'ENTITY' || /^KL/i.test(c.id) || /^BT02_(09|1[0-3])$/.test(c.id)));
      const hasEmptySlot = player.board.some(m => m === null);
      if (entityUnitsInGrave.length >= 5 && hasEmptySlot) {
        showChoiceModal(
          '⚖️ THE JUDGMENT',
          'สั่งใช้งานจากบนมือ:\nนำยูนิทเผ่า "ENTITY" จากนรกกลับเข้ากอง 5 ใบ จากนั้นสลับกองการ์ด เพื่ออัญเชิญยูนิทนี้',
          [
            {
              label: `⚖️ สั่งใช้งาน: นำ ENTITY ${entityUnitsInGrave.length >= 5 ? 5 : entityUnitsInGrave.length} ใบจากนรกกลับกองเพื่ออัญเชิญ!`,
              color: '#dc2626',
              onSelect: () => activateJudgmentSpecialSummon(player, handIndex)
            },
            { label: '❌ ยกเลิก', color: '#475569', onSelect: () => renderGame() }
          ]
        );
        return;
      } else {
        setLog(`🚫 "THE JUDGMENT" ไม่สามารถอัญเชิญแบบปกติได้! (ต้องมียูนิทเผ่า "ENTITY" ในนรกอย่างน้อย 5 ใบ [ปัจจุบันมี ${entityUnitsInGrave.length} ใบ] และสนามต้องมีช่องว่าง)`);
        return;
      }
    }

    // 4. เด็คขุนเหนือ (NM01, NM02, NM03)
    if (clickedCard.id === 'NM01' || clickedCard.id === 'NM02' || clickedCard.id === 'NM03') {
      handleNueaHandAbilityMenu(handIndex);
      return;
    }

    // 5. สายลับไพร่เหนือ (NM05 / isSpy)
    if (clickedCard.id === 'NM05' || clickedCard.isSpy) {
      if (!ai.board.some(m => m === null)) {
        setLog('⚠️ สนามของฝ่ายตรงข้ามเต็มทั้ง 3 ช่อง จึงไม่สามารถส่งสายลับไปลงได้!');
        return;
      }
      askCardUseConfirmation(clickedCard, 'ส่งสายลับใบนี้ลงบนสนามของฝ่ายตรงข้าม', () => {
        gameState.selectedAttackerSlot = null;
        gameState.selectedHandIndex = handIndex;
        setLog('🕵️ เลือก "สายลับไพร่เหนือ" แล้ว — คลิกที่ช่องว่างบนสนามของฝ่ายตรงข้าม (ด้านบน) เพื่อวางสายลับ!');
        renderGame();
      });
      return;
    }

    // 5.5 โซลเซฟเวอร์ ดราก้อน (RP01)
    if (clickedCard.id === 'RP01') {
      const myGrave = player.graveyard ? player.graveyard.length : 0;
      const oppGrave = ai.graveyard ? ai.graveyard.length : 0;
      const canCast = myGrave >= 8 && oppGrave >= 8 && player.board.some(m => m === null);
      showChoiceModal(
        '🐉 โซลเซฟเวอร์ ดราก้อน',
        `การ์ดใบนี้ไม่สามารถอัญเชิญแบบปกติได้\nสั่งใช้งานจากบนมือ: นำการ์ดจากนรกของแต่ละฝั่ง 8 ใบกลับเข้ากองแล้วสลับกองการ์ด เพื่ออัญเชิญยูนิทนี้\n(ปัจจุบัน: นรกเรา ${myGrave}/8 ใบ, นรกอีกฝ่าย ${oppGrave}/8 ใบ)`,
        [
          {
            label: `🐉 สั่งใช้งานจากบนมือ (นำการ์ดจากนรกแต่ละฝั่ง 8 ใบกลับเข้ากอง เพื่ออัญเชิญ)`,
            disabled: !canCast,
            color: '#2563eb',
            onSelect: () => activateSoulSaverDragonHand(player, handIndex)
          },
          { label: '❌ ยกเลิก', color: '#475569', onSelect: () => renderGame() }
        ]
      );
      return;
    }

    // 6. การ์ดที่ห้ามอัญเชิญแบบปกติ (ที่ไม่มีเงื่อนไขสั่งใช้งานจากบนมือ)
    if (clickedCard.id === 'M04' || clickedCard.id === 'MD09' || clickedCard.cannotNormalSummon) {
      setLog(`🚫 "${clickedCard.name}" ไม่สามารถอัญเชิญแบบปกติได้! (ต้องสั่งใช้งานจากมิติมืดหรือเงื่อนไขพิเศษเท่านั้น)`);
      return;
    }

    askCardUseConfirmation(clickedCard, 'อัญเชิญยูนิตใบนี้ลงสู่สนามของคุณ', () => {
      gameState.selectedAttackerSlot = null;
      gameState.selectedHandIndex = handIndex;
      setLog(`👉 ยืนยันเลือก "${clickedCard.name}" แล้ว — คลิกที่ช่องบนสนามของคุณเพื่อลงสนาม (วางทับช่องที่มีมอนสเตอร์ได้)!`);
      renderGame();
    }, true);
    return;
  }

  // กรณีที่ 3: คลิกการ์ดเวทมนตร์
  if (isSpellCard(clickedCard)) {
    initiatePlayerSpell(handIndex);
  }
}

// เมื่อผู้เล่นคลิกที่ช่องบนสนามฝั่งตัวเอง
function handlePlayerSlotClick(slotIndex) {
  if (gameState.gameOver || gameState.isRollingDice) return;
  const awaitingBoardTarget = gameState.pendingAction && (
    (gameState.pendingAction.type === 'MODULAR_SELECT_TARGET' && ['PLAYER_BOARD', 'ANY_BOARD'].includes(gameState.pendingAction.targetZone)) ||
    gameState.pendingAction.type === 'CALL_FROM_EFFECT_SELECT_SLOT' ||
    gameState.pendingAction.type === 'JUTI_SELECT_SLOT'
  );
  if (gameState.activeTurn !== 'player' && !awaitingBoardTarget) return;

  const player = gameState.player;

  if (slotIndex === 'leader') {
    if (isInteractionBlocked()) {
      setLog('⏳ กรุณารอและดำเนินการเลือกของความสามารถให้เสร็จสิ้นก่อน!');
      return;
    }
    activateLeaderSkillPlayer();
    return;
  }

  if (isInteractionBlocked() && !awaitingBoardTarget) {
    setLog('⏳ กรุณารอและดำเนินการเลือกของความสามารถให้เสร็จสิ้นก่อน!');
    return;
  }

  const slotMonster = player.board[slotIndex];

  // --- ส่วนที่ 1: หากกำลังรอเลือกเป้าหมายจาก EffectEngine หรือการวางการ์ดพิเศษ ---
  if (gameState.pendingAction) {
    const action = gameState.pendingAction;

    if (action.type === 'MODULAR_SELECT_TARGET') {
      let accepted = false;
      if (action.targetZone === 'PLAYER_BOARD' && action.onSelectSlot) {
        accepted = action.onSelectSlot(slotIndex);
      } else if (action.targetZone === 'ANY_BOARD' && action.onSelectAnyBoardSlot) {
        accepted = action.onSelectAnyBoardSlot('PLAYER', slotIndex);
      }
      if (accepted) {
        action.remainingCount -= 1;
        if (action.remainingCount <= 0) {
          const doneCb = action.onAllSelected;
          gameState.pendingAction = null;
          if (doneCb) doneCb();
        } else {
          renderGame();
        }
      }
      return;
    }

    if (action.type === 'CALL_FROM_EFFECT_SELECT_SLOT') {
      const targetSide = action.targetContestant || player;
      if (targetSide !== player && (!targetSide.ownerPrefix || targetSide.ownerPrefix !== player.ownerPrefix)) {
        // ถ้าเป็นของ AI ไม่ให้คลิกช่องของผู้เล่น
        return;
      }
      const cardToPlace = action.cardToPlace;
      const callback = action.onAfterPlace;
      const skipDefaultOnSummon = !!action.skipDefaultOnSummon;
      let overwriteMsg = '';
      if (slotMonster !== null) {
        const overwritten = sendOverwrittenMonsterToGrave(player, slotIndex);
        overwriteMsg = ` (วางทับ "${overwritten.name}" ส่งลงนรกโดยไม่ถือว่าถูกทำลาย)`;
      }
      player.board[slotIndex] = cardToPlace;
      gameState.pendingAction = null;
      setLog(`✨ คอล "${cardToPlace.name}" ลงช่องที่ ${slotIndex + 1} สำเร็จ!${overwriteMsg}`);
      if (skipDefaultOnSummon) {
        renderGame();
        if (callback) callback(slotIndex);
      } else {
        EffectEngine.triggerCardEffects(cardToPlace, 'ON_SUMMON', {
          caster: player, opponent: gameState.ai, sourceCard: cardToPlace, sourceSlot: slotIndex, isAI: false, isEffectSummon: true
        }, () => {
          renderGame();
          if (callback) callback(slotIndex);
        });
      }
      return;
    }

    if (action.type === 'JUTI_SELECT_SLOT') {
      const summonIdx = action.summonHandIndex;
      const peasantIdx = player.hand.findIndex((c, idx) => idx !== summonIdx && c.id === 'NM01');
      if (peasantIdx === -1) {
        gameState.pendingAction = null;
        renderGame();
        return;
      }

      const summonedCard = player.hand[summonIdx];
      const peasantCard = player.hand[peasantIdx];
      [summonIdx, peasantIdx].sort((a, b) => b - a).forEach(idx => player.hand.splice(idx, 1));

      resetCardStateForZoneChange(peasantCard);
      player.graveyard.push(peasantCard);

      let overwriteMsg = '';
      if (slotMonster !== null) {
        const overwritten = sendOverwrittenMonsterToGrave(player, slotIndex);
        overwriteMsg = ` (วางทับ "${overwritten.name}" ส่งลงนรกโดยไม่ถือว่าถูกทำลาย)`;
      }

      resetCardStateForZoneChange(summonedCard);
      summonedCard.state = 'Stand';
      summonedCard.permPowerMod += 1;
      player.board[slotIndex] = summonedCard;
      gameState.pendingAction = null;

      setLog(`🔥 อัญเชิญจุติ "${summonedCard.name}" (พลัง +1 เป็น ${getEffectivePower(summonedCard, player)}) สำเร็จ!${overwriteMsg}`);
      if (summonedCard.id === 'NM02') triggerRoyalGuardJutiBonus(player);
      renderGame();
      return;
    }

    return;
  }

  // --- ส่วนที่ 2: การวาง Monster จากมือลงสนามตัวเอง (รันบล็อก ON_SUMMON อัตโนมัติ) ---
  if (gameState.phase === 'Main Phase' && gameState.selectedHandIndex !== null) {
    const selectedCard = player.hand[gameState.selectedHandIndex];
    if (!selectedCard || selectedCard.type !== 'Monster') return;

    if (selectedCard.cannotNormalSummon || selectedCard.id === 'MD09') {
      setLog(`🚫 "${selectedCard.name}" ไม่สามารถอัญเชิญแบบปกติได้! (ต้องสั่งใช้งานจากมิติมืดเท่านั้น)`);
      gameState.selectedHandIndex = null;
      renderGame();
      return;
    }

    if (selectedCard.id === 'NM05' || selectedCard.isSpy) {
      setLog('🕵️ "สายลับไพร่เหนือ" ต้องคลิกวางลงบนช่องว่างของสนามฝ่ายตรงข้าม (ด้านบน)!');
      return;
    }

    let overwriteMsg = '';
    if (player.board[slotIndex] !== null) {
      const overwritten = sendOverwrittenMonsterToGrave(player, slotIndex);
      overwriteMsg = ` (วางทับ "${overwritten.name}" ส่งลงนรกโดยไม่ถือว่าถูกทำลาย)`;
    }

    const summoned = player.hand.splice(gameState.selectedHandIndex, 1)[0];
    resetCardStateForZoneChange(summoned);
    summoned.state = 'Stand';
    player.board[slotIndex] = summoned;
    gameState.selectedHandIndex = null;

    setLog(`✅ อัญเชิญ "${summoned.name}" ลงช่องที่ ${slotIndex + 1} สำเร็จ!${overwriteMsg}`);


    EffectEngine.triggerCardEffects(summoned, 'ON_SUMMON', {
      caster: player,
      opponent: gameState.ai,
      sourceCard: summoned,
      sourceSlot: slotIndex,
      isAI: false,
      isNormalSummon: true
    }, () => {
      if (summoned.id === 'BT02_02') checkSparkconCancelBeforeAction(player, summoned, () => triggerHibanaSummonSkill(player));
      if (summoned.id === 'BT02_03') checkSparkconCancelBeforeAction(player, summoned, () => triggerMeganeHanabiSummonSkill(player));
      if (summoned.id === 'BT02_11') checkSparkconCancelBeforeAction(player, summoned, () => triggerUroborosSummonHeal(player, summoned));
      if (summoned.id === 'BT02_12') checkSparkconCancelBeforeAction(player, summoned, () => triggerMastermindSummonNemesis(player));
      if (summoned.id === 'BT02_13') checkSparkconCancelBeforeAction(player, summoned, () => triggerNemesisSummonDestroy(player));
      if (summoned.id === 'KL05' || (summoned.name && summoned.name.includes('THE BLIGHT'))) checkSparkconCancelBeforeAction(player, summoned, () => triggerBlightSummonSkill(player));
      if (summoned.id === 'KL06' || (summoned.name && summoned.name.includes('THE GHOST FACE'))) checkSparkconCancelBeforeAction(player, summoned, () => triggerGhostFaceSummonSkill(player));
      if (summoned.id === 'KL07' || (summoned.name && summoned.name.includes('THE XENOMORPH'))) checkSparkconCancelBeforeAction(player, summoned, () => triggerXenomorphSummonSkill(player, summoned));
      if (summoned.id === 'KL08' || (summoned.name && summoned.name.includes('THE EXECUTIONER'))) checkSparkconCancelBeforeAction(player, summoned, () => triggerExecutionerSummonSkill(player, summoned));
      if (summoned.id === 'BT03_07') checkSparkconCancelBeforeAction(player, summoned, () => triggerAzazelSummonSkill(player));
      renderGame();
    });
    return;
  }

  // --- ส่วนที่ 3: คลิกยูนิทบนสนามตัวเองใน Main Phase (ใช้สกิล) หรือ Battle Phase (สั่งโจมตี) ---
  if (gameState.phase === 'Main Phase' && gameState.selectedHandIndex === null) {
    if (slotMonster) {
      activateMonsterOnBoardPlayer(slotIndex);
    }
    return;
  }

  if (gameState.phase === 'Battle Phase') {
    if (!slotMonster) return;

    if (slotMonster.id === 'DM08' && slotMonster.state === 'Rest') {
      const hasDebirun = player.board.some(m => m !== null && m.id === 'DM04');
      if (hasDebirun && player.hand.length >= 3 && !slotMonster.usedSkills.emiReattack) {
        showChoiceModal(
          '⚡ สกิลออโต้ของ เอมิ (โจมตีอีกครั้ง)',
          'บนสนามเรามี "เดบิรุน" อยู่! ต้องการทิ้งการ์ดบนมือ 3 ใบ เพื่อเปลี่ยน เอมิ เป็น Stand และโจมตีอีกครั้งหรือไม่?',
          [
            {
              label: '🔥 ทิ้งการ์ดบนมือ 3 ใบ -> Stand เอมิเพื่อโจมตีอีกครั้ง!',
              color: '#dc2626',
              onSelect: () => {
                for (let i = 0; i < 3; i++) {
                  const d = player.hand.pop();
                  resetCardStateForZoneChange(d);
                  player.graveyard.push(d);
                }
                slotMonster.state = 'Stand';
                slotMonster.usedSkills.emiReattack = true;
                setLog('⚡ [เอมิ] ทิ้งการ์ดบนมือ 3 ใบ และลุกขึ้น Stand พร้อมโจมตีอีกครั้ง!');
                renderGame();
              }
            },
            { label: '❌ ยกเลิก', color: '#475569', onSelect: () => renderGame() }
          ]
        );
        return;
      }
    }

    const check = canContestantAttack(player, slotMonster);
    if (!check.allowed) {
      setLog(`🚫 โจมตีไม่ได้: ${check.reason}`);
      return;
    }

    gameState.selectedAttackerSlot = (gameState.selectedAttackerSlot === slotIndex) ? null : slotIndex;
    setLog(gameState.selectedAttackerSlot !== null
      ? `⚔️ เลือก "${slotMonster.name}" (Power ${getEffectivePower(slotMonster, player)}) โจมตี — คลิกที่ยูนิทหรือ Leader ของฝ่ายตรงข้าม!`
      : 'ยกเลิกการเลือกโจมตี');
    renderGame();
  }
}

function handleAISlotClick(aiSlotIndex) {
  if (gameState.gameOver) return;
  // สกิลของเราที่ทำงานในเทิร์นอีกฝ่าย (เช่น ทีเร็กซ์ชนะตอนป้องกัน) ยังรอให้เลือกเป้าหมาย → ต้องคลิกได้ ไม่งั้นเทิร์นอีกฝ่ายค้าง
  const awaitingOurTarget = gameState.pendingAction && gameState.pendingAction.type === 'MODULAR_SELECT_TARGET' && ['OPPONENT_BOARD', 'ANY_BOARD'].includes(gameState.pendingAction.targetZone);
  if (gameState.activeTurn !== 'player' && !awaitingOurTarget) return;

  if (isInteractionBlocked() && !awaitingOurTarget) {
    setLog('⏳ กรุณารอและดำเนินการเลือกของความสามารถให้เสร็จสิ้นก่อน!');
    return;
  }
  const player = gameState.player;
  const ai = gameState.ai;
  const targetMonster = ai.board[aiSlotIndex];

  if (gameState.phase === 'Main Phase' && gameState.selectedHandIndex !== null && !gameState.pendingAction) {
    const selectedCard = player.hand[gameState.selectedHandIndex];
    if (selectedCard && (selectedCard.id === 'NM05' || selectedCard.isSpy)) {
      if (targetMonster !== null) {
        setLog('⚠️ ช่องนี้ของฝ่ายตรงข้ามมียูนิทอยู่แล้ว กรุณาคลิกเลือกช่องว่าง!');
        return;
      }
      const spy = player.hand.splice(gameState.selectedHandIndex, 1)[0];
      resetCardStateForZoneChange(spy);
      spy.state = 'Stand';
      spy.originalOwner = player;
      ai.board[aiSlotIndex] = spy;
      gameState.selectedHandIndex = null;
      setLog(`🕵️ อัญเชิญ "สายลับไพร่เหนือ" ลงไปยึดช่องที่ ${aiSlotIndex + 1} บนสนามของฝ่ายตรงข้ามสำเร็จ!`);
      renderGame();
      return;
    }
  }

  // รับการคลิกเลือกเป้าหมายฝั่งตรงข้ามจาก EffectEngine
  if (gameState.pendingAction) {
    const action = gameState.pendingAction;
    if (action.type === 'MODULAR_SELECT_TARGET') {
      let accepted = false;
      if (action.targetZone === 'OPPONENT_BOARD' && action.onSelectSlot) {
        accepted = action.onSelectSlot(aiSlotIndex);
      } else if (action.targetZone === 'ANY_BOARD' && action.onSelectAnyBoardSlot) {
        accepted = action.onSelectAnyBoardSlot('OPPONENT', aiSlotIndex);
      }
      if (accepted) {
        action.remainingCount -= 1;
        const stillHasValidEnemy = ai.board.some(m => m !== null);
        if (action.remainingCount <= 0 || !stillHasValidEnemy) {
          const doneCb = action.onAllSelected;
          gameState.pendingAction = null;
          if (doneCb) doneCb();
        } else {
          setLog(`👉 เลือกเป้าหมายต่อไป (เหลืออีก ${action.remainingCount} ใบ)!`);
          renderGame();
        }
      }
      return;
    }
    return;
  }

  // โจมตีใส่ Monster ของฝ่ายตรงข้าม (ใน Battle Phase)
  if (gameState.phase !== 'Battle Phase' || gameState.selectedAttackerSlot === null) {
    return;
  }
  if (!targetMonster) {
    setLog('⚠️ ช่องนี้ไม่มีมอนสเตอร์ให้โจมตี!');
    return;
  }

  if (targetMonster.id === 'DM03' && ai.board.some(m => m !== null && m.id === 'DM05')) {
    setLog('🛡️ "มายอา" ไม่ตกเป็นเป้าหมายการโจมตีตราบเท่าที่มี "ซึรุรุ" อยู่บนสนาม!');
    return;
  }

  executeAttack(player, ai, gameState.selectedAttackerSlot, 'monster', aiSlotIndex);
}

const aiLeaderBoxEl = document.getElementById('ai-leader-box');
if (aiLeaderBoxEl) {
  aiLeaderBoxEl.addEventListener('click', () => {
    if (gameState.gameOver || gameState.activeTurn !== 'player' || gameState.phase !== 'Battle Phase') return;
    if (gameState.pendingAction || gameState.selectedAttackerSlot === null) return;

    if (Array.isArray(gameState.ai.board)) {
      const unknownCard = gameState.ai.board.find(m => m !== null && (m.id === 'KL10' || (m.name && m.name.includes('THE UNKNOWN'))));
      if (unknownCard && gameState.ai.board.some(m => m !== null)) {
        setLog(`⚠️ [ออโต้ - THE UNKNOWN] เมื่อฝ่ายตรงข้ามจะโจมตี ต้องเลือกยูนิทเป็นเป้าหมายก่อนเสมอ!`);
        showCardShowcaseBanner(unknownCard, 'ออโต้ THE UNKNOWN!', 'ต้องเลือกยูนิทเป็นเป้าหมายก่อนเสมอ!', '#dc2626', 1300);
        return;
      }
    }

    executeAttack(gameState.player, gameState.ai, gameState.selectedAttackerSlot, 'leader', null);
  });
}

/* ============================================================================
   หมวดที่ 7: ระบบเอฟเฟกต์แอนิเมชัน (Visual FX) และระบบการต่อสู้ / INTERCEPT
   ============================================================================ */

// 🎨 สร้าง CSS Animation สำหรับเอฟเฟกต์การลงการ์ด โชว์สกิล และการพุ่งโจมตีอัตโนมัติ
function ensureVisualEffectsStyles() {
  if (document.getElementById('tcg-visual-fx-styles')) return;
  const style = document.createElement('style');
  style.id = 'tcg-visual-fx-styles';
  style.textContent = `
    /* เอฟเฟกต์ตอนใช้สกิลบัฟพลัง */
    @keyframes skillGlowPulse {
      0% { transform: scale(1); box-shadow: 0 0 5px #38bdf8; }
      50% { transform: scale(1.12); box-shadow: 0 0 30px #38bdf8, 0 0 15px #4ade80; filter: brightness(1.5); }
      100% { transform: scale(1); box-shadow: 0 0 5px #38bdf8; }
    }
    .fx-skill-glow {
      animation: skillGlowPulse 0.65s ease-in-out !important;
      z-index: 25 !important;
    }

    /* เอฟเฟกต์พุ่งโจมตี (ฝั่ง AI พุ่งลงล่าง / ฝั่ง Player พุ่งขึ้นบน) */
    @keyframes lungeDownAI {
      0% { transform: translateY(0) scale(1); }
      45% { transform: translateY(42px) scale(1.15); box-shadow: 0 0 30px #ef4444; }
      100% { transform: translateY(0) scale(1); }
    }
    @keyframes lungeUpPlayer {
      0% { transform: translateY(0) scale(1); }
      45% { transform: translateY(-42px) scale(1.15); box-shadow: 0 0 30px #f59e0b; }
      100% { transform: translateY(0) scale(1); }
    }
    .fx-attack-ai {
      animation: lungeDownAI 0.55s ease-in-out !important;
      z-index: 30 !important;
    }
    .fx-attack-player {
      animation: lungeUpPlayer 0.55s ease-in-out !important;
      z-index: 30 !important;
    }

    /* เอฟเฟกต์เป้าหมายถูกโจมตีหรือถูกทำลาย */
    @keyframes targetHitShake {
      0%, 100% { transform: translateX(0); }
      20% { transform: translateX(-10px) rotate(-3deg); filter: brightness(2) sepia(1) hue-rotate(-50deg) saturate(5); }
      40% { transform: translateX(10px) rotate(3deg); }
      60% { transform: translateX(-8px); }
      80% { transform: translateX(8px); }
    }
    .fx-target-hit {
      animation: targetHitShake 0.55s ease-in-out !important;
      box-shadow: 0 0 32px #dc2626 !important;
    }

    /* แบนเนอร์โชว์การ์ด/สกิลกลางจอ (Cut-in Showcase) */
    #fx-card-cutin-banner {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) scale(0.85);
      z-index: 350;
      background: linear-gradient(135deg, rgba(15, 23, 42, 0.96), rgba(30, 41, 59, 0.96));
      border: 2px solid #fbbf24;
      border-radius: 16px;
      padding: 14px 22px;
      display: none;
      align-items: center;
      gap: 16px;
      box-shadow: 0 15px 40px rgba(0, 0, 0, 0.85), 0 0 30px rgba(251, 191, 36, 0.5);
      pointer-events: none;
      transition: opacity 0.25s ease, transform 0.25s ease;
      opacity: 0;
      min-width: 290px;
      max-width: 90vw;
    }
    #fx-card-cutin-banner.show {
      display: flex;
      opacity: 1;
      transform: translate(-50%, -50%) scale(1);
    }
    #fx-card-cutin-banner img {
      width: 72px;
      height: 100px;
      object-fit: cover;
      border-radius: 8px;
      border: 2px solid #38bdf8;
      flex-shrink: 0;
    }
    .cutin-info-actor {
      font-size: 11px;
      font-weight: bold;
      color: #38bdf8;
      letter-spacing: 0.5px;
      margin-bottom: 2px;
    }
    .cutin-info-title {
      font-size: 17px;
      font-weight: 900;
      color: #fbbf24;
      margin-bottom: 4px;
    }
    .cutin-info-sub {
      font-size: 13px;
      color: #f8fafc;
      line-height: 1.35;
    }
  `;
  document.head.appendChild(style);

  if (!document.getElementById('fx-card-cutin-banner')) {
    const banner = document.createElement('div');
    banner.id = 'fx-card-cutin-banner';
    banner.innerHTML = `
      <img id="cutin-img" src="" alt="Card">
      <div style="flex:1; min-width:0;">
        <div class="cutin-badge-row">
          <span class="cutin-info-actor" id="cutin-actor">⚡ ACTION</span>
          <span class="cutin-turn-badge" id="cutin-turn" style="font-size:11px; color:#f3c969; font-weight:700;">TURN 1</span>
        </div>
        <div class="cutin-info-title" id="cutin-title">Card Name</div>
        <div class="cutin-info-sub" id="cutin-sub">Effect description</div>
      </div>
    `;
    document.body.appendChild(banner);
  }
}

let cutinTimeoutId = null;
function showCardShowcaseBanner(card, actorName, actionSubText, borderColor = '#fbbf24', duration = 1400) {
  if (!card) return;
  const isAIActor = String(actorName || '').includes('AI') || String(actorName || '').includes('ฝ่ายตรงข้าม') || String(actorName || '').includes('คู่แข่ง');
  gameState._pendingBannerCard = {
    card,
    actorName,
    actionSubText,
    isAI: isAIActor,
    ts: Date.now()
  };
  gameState.lastPlayedCardInfo = {
    card,
    actorName: actorName || (isAIActor ? '🤖 ฝ่ายตรงข้าม' : '👤 ฝั่งเรา'),
    actionSubText: actionSubText || '',
    message: `${actorName}: ${actionSubText}`,
    turn: gameState.turnCount || 1,
    isAI: isAIActor,
    category: 'SPELL',
    time: new Date().toLocaleTimeString('th-TH', { hour12: false })
  };
  updateLastPlayedCardWidget(gameState.lastPlayedCardInfo);
  updateCardDetailPanel(card);

  ensureVisualEffectsStyles();
  const banner = document.getElementById('fx-card-cutin-banner');
  if (!banner) return;

  const cutinImg = document.getElementById('cutin-img');
  if (cutinImg) cutinImg.src = card.image || '';
  const cutinActor = document.getElementById('cutin-actor');
  if (cutinActor) {
    const rawActor = String(actorName || '');
    const ct = window.BOFCardText;
    const kwM = ct && rawActor.match(/^(AI\s+)?(ออโต้(?:\s*\/\s*\d+\s*เทิร์น)?|ต่อเนื่อง|สั่งใช้(?:งาน)?(?:\s*(?:จากบนมือ|จากนรก|ในนรก))?|คำสั่งเสีย|เมื่อถูกทำลาย|เวทมนตร์รีแอค(?:ชั่น)?|เวทรีแอค(?:ชั่น)?|รีแอคชั่น|แลนด์สเปล)(?:\s*[:：-]?\s*(.*))?$/);
    if (kwM) {
      const sidePrefix = kwM[1] ? `<span style="opacity:.85;margin-right:4px;">${ct.esc(kwM[1].trim())}</span>` : '';
      const restTxt = kwM[3] ? `<span>${ct.esc(kwM[3].trim())}</span>` : '';
      cutinActor.innerHTML = `${sidePrefix}${ct.renderKeywordBadge(kwM[2].trim())}${restTxt}`;
    } else {
      cutinActor.textContent = rawActor;
    }
  }
  const cutinTitle = document.getElementById('cutin-title');
  if (cutinTitle) cutinTitle.textContent = card.name;
  const cutinSub = document.getElementById('cutin-sub');
  if (cutinSub) {
    if (window.BOFCardText) cutinSub.innerHTML = window.BOFCardText.formatPromptHTML(actionSubText);
    else cutinSub.textContent = actionSubText;
  }
  const cutinTurn = document.getElementById('cutin-turn');
  if (cutinTurn) cutinTurn.textContent = `TURN ${gameState.turnCount || 1}`;

  banner.style.setProperty('--banner-theme', borderColor);
  banner.style.setProperty('--banner-theme-bg', `${borderColor}33`);
  banner.style.borderColor = borderColor;

  if (cutinTimeoutId) clearTimeout(cutinTimeoutId);
  banner.classList.remove('show');
  void banner.offsetWidth; // Force reflow to replay animation
  banner.classList.add('show');
  cutinTimeoutId = setTimeout(() => {
    banner.classList.remove('show');
  }, duration);
}

function getSlotElement(isPlayerSide, slotIndex) {
  if (slotIndex === 'leader' || slotIndex === null) {
    return document.getElementById(isPlayerSide ? 'player-leader-box' : 'ai-leader-box');
  }
  const boardId = isPlayerSide ? 'player-board' : 'ai-board';
  const boardEl = document.getElementById(boardId);
  if (!boardEl) return null;
  const slots = boardEl.querySelectorAll('.slot');
  return slots[slotIndex] || null;
}

function playSlotAnimation(isPlayerSide, slotIndex, cssClass, duration = 650) {
  ensureVisualEffectsStyles();
  const slotEl = getSlotElement(isPlayerSide, slotIndex);
  if (!slotEl) return;
  const targetEl = (slotIndex !== 'leader' && slotIndex !== null && slotEl.querySelector('.card'))
    ? slotEl.querySelector('.card')
    : slotEl;

  targetEl.classList.remove(cssClass);
  void targetEl.offsetWidth; // รีเซ็ตแอนิเมชันให้เล่นซ้ำได้ทันที
  targetEl.classList.add(cssClass);
  setTimeout(() => {
    targetEl.classList.remove(cssClass);
  }, duration);
}

function playAttackVisualAnimation(attacker, defender, attackerSlot, targetType, targetSlot, onAnimDone) {
  ensureVisualEffectsStyles();
  const isAttackerPlayer = (attacker === gameState.player);
  const isDefenderPlayer = (defender === gameState.player);
  const attackerMonster = attacker.board[attackerSlot];

  if (attackerMonster) {
    const targetName = targetType === 'leader'
      ? `Leader (${defender.leader.name})`
      : (defender.board[targetSlot] ? defender.board[targetSlot].name : 'เป้าหมาย');
    showCardShowcaseBanner(
      attackerMonster,
      `${attacker.name} ประกาศโจมตี!`,
      `⚔️ "${attackerMonster.name}" โจมตีใส่ ${targetName}!`,
      '#ef4444',
      800
    );
  }

  // 680/700 แทน 600: เผื่อเวลา hit-stop ของ BOFFX.impact ไม่ให้คลาสโดนถอดก่อนแอนิเมชันจบ
  playSlotAnimation(isAttackerPlayer, attackerSlot, isAttackerPlayer ? 'fx-attack-player' : 'fx-attack-ai', 680);
  const defTargetSlot = (targetType === 'leader') ? 'leader' : targetSlot;
  setTimeout(() => {
    playSlotAnimation(isDefenderPlayer, defTargetSlot, 'fx-target-hit', 700);
  }, 200);
  // ปะทะตอนการ์ดพุ่งสุด (~250ms): เส้นพุ่ง 100ms เริ่มที่ 150ms
  setTimeout(() => {
    if (!window.BOFFX || !BOFFX.impact) return;
    const animEl = (side, slot) => { const s = getSlotElement(side, slot); return s && slot !== 'leader' && s.querySelector('.card') || s; };
    const deck = attackerMonster && window.BOFDissolve ? BOFDissolve.deckOf(attackerMonster, attacker) : null;
    BOFFX.impact(animEl(isAttackerPlayer, attackerSlot), animEl(isDefenderPlayer, defTargetSlot), { heavy: targetType === 'leader', ai: !isAttackerPlayer, deck });
  }, 150);

  setTimeout(() => {
    if (onAnimDone) onAnimDone();
  }, 680);
}

// หน้าตาเท่านั้น: ตัวเลขดาเมจเด้งที่ Leader ของฝั่งที่เสีย HP (เรียกหลังบรรทัดที่ลด hp)
function fxLeaderDamage(side, amount = 1) {
  if (window.BOFFX && BOFFX.damage) BOFFX.damage(getSlotElement(side === gameState.player, 'leader'), '-' + amount);
}

// หน้าตาเท่านั้น: การ์ดกำลังออกจากสนามไปสุสาน → ฉากทำลายตามธีมเด็ค (js/card-dissolve.js)
// เรียกก่อนเอาการ์ดออกจากกระดาน: พลังปัจจุบัน (รวมบัฟ) ยังคำนวณได้ · การ์ดยังอยู่ใน DOM จนกว่าจะวาดกระดานใหม่
// หน้าตาเท่านั้น: การ์ด/Leader ที่ใช้สกิลเรืองสีเด็ค (js/deck-fx.js) · เวทจากมือไม่มีบนสนาม = เล่นที่ Leader ผู้ร่าย
function fxSkillActivated(card, caster) {
  if (!window.DeckFx || !window.BOFDissolve || !card || !caster) return;
  const isP = caster === gameState.player;
  const slotIdx = caster.board.findIndex(m => m && m.uid === card.uid);
  const slot = slotIdx !== -1 ? getSlotElement(isP, slotIdx) : null;
  const el = (slot && (slot.querySelector('.card') || slot)) || getSlotElement(isP, 'leader');
  const deck = BOFDissolve.deckOf(card, caster);
  fxLastKiller = { side: caster, deck, ts: Date.now() };
  DeckFx.skill(el, deck);
}

// หน้าตาเท่านั้น: ฉากการ์ดถูกทำลายใช้ธีมเด็คของ "ผู้ทำลาย" (การ์ดที่ชนะในการต่อสู้ / สกิลล่าสุด / Leader ฝ่ายตรงข้าม)
let fxBattle = null, fxLastKiller = null;
function fxSetBattle(a, monA, b, monB) {
  if (!window.BOFDissolve) return;
  fxBattle = { a, deckA: BOFDissolve.deckOf(monA, a), deckB: BOFDissolve.deckOf(monB, b), ts: Date.now() };
}
function fxKillerDeck(side, isFromBattle, isByEnemyEffect) {
  const fresh = (x, ms) => x && Date.now() - x.ts < ms;
  if (isFromBattle && fresh(fxBattle, 3000)) return side === fxBattle.a ? fxBattle.deckB : fxBattle.deckA;
  if (fresh(fxLastKiller, 6000)) return fxLastKiller.deck;
  if (isByEnemyEffect) {
    const other = side === gameState.player ? gameState.ai : gameState.player;
    return other && other.leader ? BOFDissolve.deckOf(other.leader, other) : null;
  }
  return null; // ไม่รู้ผู้ทำลาย: ใช้เด็คของการ์ดเอง
}

function fxCardDestroyed(side, slotIndex, card, isFromBattle = false, isByEnemyEffect = false) {
  if (!window.BOFDissolve) return;
  const slot = getSlotElement(side === gameState.player, slotIndex);
  const el = slot && slot.querySelector('.card');
  if (el) window.BOFDissolve.play(el, card, side, getEffectivePower(card, side), fxKillerDeck(side, isFromBattle, isByEnemyEffect));
}

function triggerBelphegorAttackSuccess(attacker, defender, attackingMonster) {
  if (!attackingMonster || attackingMonster.id !== 'DMM07') return;
  let movedMsg = [];
  if (attacker.deck.length > 0) {
    const c = attacker.deck.pop();
    resetCardStateForZoneChange(c);
    attacker.darkDimension.push(c);
    movedMsg.push(`${attacker.name}: "${c.name}"`);
  }
  if (defender.deck.length > 0) {
    const c = defender.deck.pop();
    resetCardStateForZoneChange(c);
    defender.darkDimension.push(c);
    movedMsg.push(`${defender.name}: "${c.name}"`);
  }
  if (movedMsg.length > 0) {
    setLog(`💤 [ออโต้ - เบลเฟกอร์ บาปเกียจคร้าน] โจมตีสำเร็จ! นำการ์ดใบบนสุดของทั้ง 2 ฝั่งเข้ามิติมืดของตน (${movedMsg.join(' | ')})!`);
    checkGameOver();
  }
}

function checkAkumaHomuraHandTrigger(contestant, onDone = null) {
  if (!contestant || gameState.gameOver) {
    if (onDone) onDone();
    return;
  }
  const attacks = contestant.attacksThisTurn || 0;
  if (attacks < 2 || attacks > 3) {
    if (onDone) onDone();
    return;
  }
  const homuraIdx = contestant.hand.findIndex(c => c && c.id === 'MD08');
  if (homuraIdx === -1) {
    if (onDone) onDone();
    return;
  }
  const hasBoardMonster = contestant.board.some(m => m !== null);
  if (!hasBoardMonster) {
    if (onDone) onDone();
    return;
  }

  const opponent = (contestant === gameState.player) ? gameState.ai : gameState.player;
  const isLocalPlayer = (contestant === gameState.player);

  const activateHomuraSkill = (sacrificeSlot, doneCallback) => {
    const homuraCard = contestant.hand.splice(homuraIdx, 1)[0];
    resetCardStateForZoneChange(homuraCard);
    homuraCard.state = 'Stand';

    const sacrificed = contestant.board[sacrificeSlot];
    sendOverwrittenMonsterToGrave(contestant, sacrificeSlot);
    contestant.board[sacrificeSlot] = homuraCard;

    showCardShowcaseBanner(homuraCard, `${contestant.name} อัญเชิญ อาคุมะ โฮมุระ!`, `👿 สั่งใช้งานจากบนมือหลังโจมตีครบ ${attacks} ครั้ง!`, '#7c3aed', 1200);
    setLog(`👿 [อาคุมะ โฮมุระ] บนสนามทำการโจมตีครบ ${attacks} ครั้งในเทิร์นนี้! สั่งใช้งานจากบนมือ ส่ง "${sacrificed ? sacrificed.name : 'ยูนิต'}" ลงนรก และอัญเชิญ "อาคุมะ โฮมุระ" ลงสู่สนามสำเร็จ!`);
    renderGame();

    const oppUnits = [];
    opponent.board.forEach((m, s) => {
      if (m) {
        oppUnits.push({
          label: `💥 ทำลาย "${m.name}" (ช่อง ${s + 1})`,
          color: '#dc2626',
          slot: s,
          monster: m,
          onSelect: () => {
            destroyBoardMonster(opponent, s, false, true);
            setLog(`👿 [สกิลอาคุมะ โฮมุระ] ทำลาย "${m.name}" ของฝ่ายตรงข้ามสำเร็จ!`);
            renderGame();
            checkGameOver();
            if (doneCallback) doneCallback();
          }
        });
      }
    });

    if (oppUnits.length > 0) {
      if (isLocalPlayer) {
        showChoiceModal('👿 อาคุมะ โฮมุระ: ทำลายการ์ดบนสนามอีกฝ่าย', 'เลือกยูนิทฝ่ายตรงข้าม 1 ใบที่จะทำลาย:', oppUnits);
      } else {
        let bestTarget = oppUnits[0];
        let maxP = -1;
        oppUnits.forEach(opt => {
          const p = getEffectivePower(opt.monster, opponent);
          if (p > maxP) { maxP = p; bestTarget = opt; }
        });
        bestTarget.onSelect();
      }
    } else {
      if (doneCallback) doneCallback();
    }
  };

  if (!isLocalPlayer) {
    if (aiConfig.difficulty === 'EASY') {
      if (onDone) onDone();
      return;
    }
    let sacrificeSlot = -1;
    let minKeepVal = Infinity;
    contestant.board.forEach((m, s) => {
      if (m) {
        let keepVal = getEffectivePower(m, contestant);
        if (typeof isHardAI === 'function' && isHardAI() && m.state === 'Stand') {
          keepVal += 100; // สังเวยตัวที่ตีไปแล้ว (Rest) ก่อนเสมอ!
        }
        if (keepVal < minKeepVal) { minKeepVal = keepVal; sacrificeSlot = s; }
      }
    });
    if (sacrificeSlot !== -1) {
      activateHomuraSkill(sacrificeSlot, onDone);
    } else {
      if (onDone) onDone();
    }
    return;
  }

  showChoiceModal(
    '👿 สั่งใช้งานจากบนมือ: อาคุมะ โฮมุระ',
    `บนสนามของคุณทำการโจมตีครบ ${attacks} ครั้งในเทิร์นนี้!\nต้องการสั่งใช้งานความสามารถของ "อาคุมะ โฮมุระ" จากบนมือหรือไม่?\n(ส่งยูนิตเรา 1 ใบลงนรก เพื่ออัญเชิญอาคุมะ โฮมุระ ลงสนาม แล้วทำลายการ์ดบนสนามอีกฝ่าย 1 ใบ)`,
    [
      {
        label: '👿 สั่งใช้งาน: เลือกยูนิตเรา 1 ใบส่งลงนรกเพื่ออัญเชิญ!',
        color: '#7c3aed',
        onSelect: () => {
          const sacChoices = [];
          contestant.board.forEach((m, s) => {
            if (m) {
              sacChoices.push({
                label: `💀 ส่ง "${m.name}" (ช่อง ${s + 1}) ลงนรก`,
                color: '#7c3aed',
                onSelect: () => activateHomuraSkill(s, onDone)
              });
            }
          });
          showChoiceModal('👿 อาคุมะ โฮมุระ: เลือกยูนิตสังเวย', 'เลือกยูนิตบนสนามฝั่งเรา 1 ใบที่จะส่งลงนรก:', sacChoices);
        }
      },
      {
        label: 'ไม่ใช้ความสามารถ (เก็บไว้บนมือ)',
        color: '#475569',
        onSelect: () => {
          if (onDone) onDone();
        }
      }
    ]
  );
}

// ⏳ ผู้หวนคืน ลาพิเน่ (BT01_07): ออโต้ / 1 เทิร์น : หลังจากจบโจมตีครั้งที่ 3 ในเทิร์นนี้ ทิ้งการ์ดบนมือ 1 ใบใช้ความสามารถ “อนาคต” จากนรกหรือกองได้
function checkLapineAttackTrigger(attacker, onDone = null) {
  const finish = () => {
    if (onDone) onDone();
  };

  if (!attacker || gameState.gameOver || attacker.attacksThisTurn !== 3 || attacker.lapineUsedThisTurn) {
    finish();
    return;
  }

  const hasLapine = Array.isArray(attacker.board) && attacker.board.some(m => m && m.id === 'BT01_07');
  if (!hasLapine) {
    finish();
    return;
  }

  const opp = (attacker === gameState.player) ? gameState.ai : gameState.player;
  const isSilenced = !isUnknownProtectingAbilities(attacker) && opp && Array.isArray(opp.board) && opp.board.some(m => m && m.id === 'BT01_08');
  if (isSilenced) {
    setLog('⚠️ [ผู้หวนคืน ลาพิเน่] สกิลไม่ทำงาน เนื่องจากอีกฝ่ายมี "ผู้บัญชาการ เอล่า" บนสนาม!');
    finish();
    return;
  }

  if (!Array.isArray(attacker.hand) || attacker.hand.length === 0) {
    setLog('ℹ️ [ผู้หวนคืน ลาพิเน่] โจมตีครั้งที่ 3 ในเทิร์นนี้ แต่ไม่มีการ์ดบนมือสำหรับทิ้ง');
    finish();
    return;
  }

  // ค้นหาการ์ดอนาคตในนรกและกองที่มียูนิตร่างต้นบนสนาม
  const graveCandidates = Array.isArray(attacker.graveyard)
    ? attacker.graveyard.filter(c => c && c.futureBaseId && attacker.board.some(m => m && m.id === c.futureBaseId))
    : [];
  const deckCandidates = Array.isArray(attacker.deck)
    ? attacker.deck.filter(c => c && c.futureBaseId && attacker.board.some(m => m && m.id === c.futureBaseId))
    : [];

  if (graveCandidates.length === 0 && deckCandidates.length === 0) {
    setLog('ℹ️ [ผู้หวนคืน ลาพิเน่] โจมตีครั้งที่ 3 ในเทิร์นนี้ แต่ไม่มียูนิตร่างต้นบนสนามที่ตรงกับการ์ดอนาคตในนรกหรือกอง');
    finish();
    return;
  }

  const isPlayer = (attacker === gameState.player);

  const executeFutureSummonFromSource = (chosenCard, sourceZone, chosenHandIdx) => {
    // 1. ทิ้งการ์ดบนมือ
    const discarded = attacker.hand.splice(chosenHandIdx, 1)[0];
    resetCardStateForZoneChange(discarded);
    attacker.graveyard.push(discarded);
    attacker.lapineUsedThisTurn = true;
    setLog(`⏳ [ผู้หวนคืน ลาพิเน่] ทิ้ง "${discarded.name}" ลงนรก เพื่อใช้ความสามารถ "อนาคต"!`);
    if (typeof checkDiscardTriggers === 'function') {
      checkDiscardTriggers(attacker, discarded);
    }

    // 2. ดึง chosenCard จาก sourceZone
    let futureCard = null;
    if (sourceZone === 'graveyard') {
      const gIdx = attacker.graveyard.findIndex(c => c.uid === chosenCard.uid);
      if (gIdx !== -1) futureCard = attacker.graveyard.splice(gIdx, 1)[0];
    } else if (sourceZone === 'deck') {
      const dIdx = attacker.deck.findIndex(c => c.uid === chosenCard.uid);
      if (dIdx !== -1) {
        futureCard = attacker.deck.splice(dIdx, 1)[0];
        attacker.deck = shuffleDeck(attacker.deck);
      }
    }

    if (!futureCard) {
      renderGame();
      finish();
      return;
    }

    // 3. วางลงสนามทับร่างต้น แล้วส่งร่างต้นไปมิติมืด
    const baseSlotIdx = attacker.board.findIndex(m => m && m.id === futureCard.futureBaseId);
    if (baseSlotIdx === -1) {
      attacker.graveyard.push(futureCard);
      renderGame();
      finish();
      return;
    }

    const baseUnit = attacker.board[baseSlotIdx];
    resetCardStateForZoneChange(baseUnit);
    attacker.darkDimension.push(baseUnit);

    resetCardStateForZoneChange(futureCard);
    futureCard.state = 'Stand';
    futureCard.returnFromDarkDimensionId = baseUnit.id;
    attacker.board[baseSlotIdx] = futureCard;

    setLog(`🌌 [ผู้หวนคืน ลาพิเน่] ส่ง "${baseUnit.name}" เข้ามิติมืด และใช้ความสามารถอนาคตเรียก "${futureCard.name}" จาก${sourceZone === 'graveyard' ? 'นรก' : 'กองการ์ด'} ลงสนาม!`);

    if (sourceZone === 'graveyard' && typeof notifyUnitCalledFromGrave === 'function') {
      notifyUnitCalledFromGrave(futureCard, attacker);
    }

    if (Array.isArray(futureCard.effects) && futureCard.effects.some(e => e.trigger === 'ON_SUMMON')) {
      EffectEngine.triggerCardEffects(futureCard, 'ON_SUMMON', {
        caster: attacker, opponent: opp, sourceCard: futureCard, sourceSlot: baseSlotIdx, isAI: !isPlayer
      }, () => {
        renderGame();
        finish();
      });
    } else {
      renderGame();
      finish();
    }
  };

  if (!isPlayer) {
    let bestHandIdx = 0, minP = 999;
    attacker.hand.forEach((c, i) => {
      const p = (c.type === 'Monster') ? (c.power || 0) : 1;
      if (p < minP) { minP = p; bestHandIdx = i; }
    });
    const allCandidates = [
      ...graveCandidates.map(c => ({ card: c, source: 'graveyard' })),
      ...deckCandidates.map(c => ({ card: c, source: 'deck' }))
    ];
    let bestCandidate = allCandidates[0];
    let maxPower = -1;
    allCandidates.forEach(cand => {
      const p = cand.card.power || 0;
      if (p > maxPower) { maxPower = p; bestCandidate = cand; }
    });
    executeFutureSummonFromSource(bestCandidate.card, bestCandidate.source, bestHandIdx);
    return;
  }

  showChoiceModal(
    '⏳ ผู้หวนคืน ลาพิเน่',
    'หลังจากจบการโจมตีครั้งที่ 3 ในเทิร์นนี้!\nต้องการทิ้งการ์ดบนมือ 1 ใบเพื่อใช้ความสามารถ "อนาคต" จากนรกหรือกองหรือไม่?',
    [
      {
        label: '✅ ใช้งานสกิล: เลือกการ์ดบนมือที่จะทิ้ง',
        color: '#7c3aed',
        onSelect: () => {
          const discardOptions = attacker.hand.map((c, hIdx) => ({
            label: `ทิ้ง "${c.name}"`,
            color: '#dc2626',
            onSelect: () => {
              const candidateOptions = [];
              const addedGraveIds = new Set();
              graveCandidates.forEach(cand => {
                if (!addedGraveIds.has(cand.id)) {
                  addedGraveIds.add(cand.id);
                  candidateOptions.push({
                    label: `💀 [จากนรก] "${cand.name}" (ทับ "${cand.futureBaseName}")`,
                    color: '#dc2626',
                    onSelect: () => executeFutureSummonFromSource(cand, 'graveyard', hIdx)
                  });
                }
              });
              const addedDeckIds = new Set();
              deckCandidates.forEach(cand => {
                if (!addedDeckIds.has(cand.id)) {
                  addedDeckIds.add(cand.id);
                  candidateOptions.push({
                    label: `📦 [จากกอง] "${cand.name}" (ทับ "${cand.futureBaseName}")`,
                    color: '#2563eb',
                    onSelect: () => executeFutureSummonFromSource(cand, 'deck', hIdx)
                  });
                }
              });
              candidateOptions.push({
                label: '❌ ยกเลิก',
                color: '#475569',
                onSelect: () => { renderGame(); finish(); }
              });

              showChoiceModal(
                '🌌 เลือกการ์ดอนาคตที่จะอัญเชิญ',
                'เลือกการ์ดอนาคตจากนรกหรือกองการ์ดเพื่อนำมาคอลทับร่างต้นบนสนาม:',
                candidateOptions
              );
            }
          }));

          discardOptions.push({
            label: '❌ ยกเลิก',
            color: '#475569',
            onSelect: () => { renderGame(); finish(); }
          });

          showChoiceModal(
            '🗑️ เลือกการ์ดบนมือเพื่อทิ้ง',
            'เลือกการ์ดบนมือ 1 ใบที่จะทิ้งลงนรก เพื่อใช้งานความสามารถของลาพิเน่:',
            discardOptions
          );
        }
      },
      {
        label: '❌ ไม่ใช้',
        color: '#475569',
        onSelect: () => { renderGame(); finish(); }
      }
    ]
  );
}

// ฟังก์ชันหลักเมื่อสั่งโจมตี (เพิ่มแอนิเมชันพุ่งโจมตีก่อนประมวลผล)
function executeAttack(attacker, defender, attackerSlot, targetType, targetSlot, onCompleteCallback = null) {
  if (gameState.isAttacking) {
    setLog('⏳ ยูนิตกำลังทำการโจมตีอยู่ กรุณารอให้การโจมตีนี้เสร็จสิ้นก่อน!');
    if (onCompleteCallback) onCompleteCallback();
    return;
  }
  const attackingMonster = attacker.board[attackerSlot];
  const check = canContestantAttack(attacker, attackingMonster);
  if (!check.allowed) {
    if (onCompleteCallback) onCompleteCallback();
    return;
  }

  gameState.isAttacking = true;
  if (gameState._attackingTimeout) clearTimeout(gameState._attackingTimeout);
  gameState._attackingTimeout = setTimeout(() => {
    if (gameState.isAttacking && !(typeof pvpState !== 'undefined' && pvpState.waitingForDefense)) {
      gameState.isAttacking = false;
      renderGame();
    }
  }, 15000);

  const wrappedOnComplete = () => {
    gameState.isAttacking = false;
    if (gameState._attackingTimeout) {
      clearTimeout(gameState._attackingTimeout);
      gameState._attackingTimeout = null;
    }
    // 🧬 THE PROJECT UROBOROS-NE (BT02_11): ต่อเนื่อง : ถ้าเรามีการ์ดบนมือน้อยกว่าฝั่งตรงข้าม ยูนิทนี้สามารถโจมตีได้ 2 ครั้ง
    if (!gameState.gameOver && attackingMonster && attackingMonster.id === 'BT02_11' && attacker.board[attackerSlot] === attackingMonster) {
      if (attacker.hand.length < defender.hand.length && !attackingMonster.uroborosAttackedTwice) {
        attackingMonster.uroborosAttackedTwice = true;
        attackingMonster.state = 'Stand';
        showCardShowcaseBanner(attackingMonster, 'สกิล Uroboros สแตนด์!', '🧬 การ์ดบนมือน้อยกว่าอีกฝ่าย -> สแตนด์ตัวเองพร้อมโจมตีครั้งที่ 2!', '#dc2626', 1200);
        setLog(`🧬 [THE PROJECT UROBOROS-NE] การ์ดบนมือน้อยกว่าอีกฝ่าย -> สแตนด์ตัวเองพร้อมโจมตีครั้งที่ 2!`);
      }
    }
    renderGame();
    const afterLapine = () => {
      if (!gameState.gameOver && typeof checkLapineAttackTrigger === 'function') {
        checkLapineAttackTrigger(attacker, () => {
          if (onCompleteCallback) onCompleteCallback();
        });
      } else {
        if (onCompleteCallback) onCompleteCallback();
      }
    };
    const afterHibanaMask = () => {
      if (!gameState.gameOver && typeof checkHibanaMaskAfterAttack === 'function') {
        checkHibanaMaskAfterAttack(attacker, attackingMonster, attackerSlot, afterLapine);
      } else {
        afterLapine();
      }
    };
    if (!gameState.gameOver && typeof checkAkumaHomuraHandTrigger === 'function') {
      checkAkumaHomuraHandTrigger(attacker, afterHibanaMask);
    } else {
      afterHibanaMask();
    }
  };

  // 🐍 ตรวจสอบว่ายูนิทที่สั่งโจมตีถูกสกิลของ "ลิเวียธาน บาปความริษยา" (DMM03) ล็อกเป้าไว้หรือไม่
  if (attackingMonster.tauntedByLeviathanUid) {
    const leviSlot = defender.board.findIndex(m => m && m.uid === attackingMonster.tauntedByLeviathanUid);
    if (leviSlot !== -1) {
      targetType = 'monster';
      targetSlot = leviSlot;
      setLog(`🐍 [สกิลลิเวียธาน บาปความริษยา] เปลี่ยนเป้าหมายการโจมตีของ "${attackingMonster.name}" มาที่ "ลิเวียธาน บาปความริษยา" แทน!`);
    }
    attackingMonster.tauntedByLeviathanUid = null;
  }

  // 👻 ตรวจสอบว่าฝ่ายป้องกันมี "THE UNKNOWN" (KL10) บนสนามหรือไม่: เมื่อฝั่งตรงข้ามจะโจมตีต้องเลือกยูนิทเป็นเป้าหมายก่อนเสมอ
  if (targetType === 'leader' && Array.isArray(defender.board)) {
    const unknownCard = defender.board.find(m => m !== null && (m.id === 'KL10' || (m.name && m.name.includes('THE UNKNOWN'))));
    const hasMonsters = defender.board.some(m => m !== null);
    if (unknownCard && hasMonsters) {
      setLog(`⚠️ [ออโต้ - THE UNKNOWN] เมื่อฝ่ายตรงข้ามจะโจมตี ต้องเลือกยูนิทเป็นเป้าหมายก่อนเสมอ! ไม่สามารถโจมตีลีดเดอร์ได้!`);
      showCardShowcaseBanner(unknownCard, 'ออโต้ THE UNKNOWN!', 'ต้องเลือกยูนิทเป็นเป้าหมายก่อนเสมอ!', '#dc2626', 1300);
      gameState.isAttacking = false;
      if (gameState._attackingTimeout) {
        clearTimeout(gameState._attackingTimeout);
        gameState._attackingTimeout = null;
      }
      gameState.selectedAttackerSlot = null;
      renderGame();
      if (onCompleteCallback) onCompleteCallback();
      return;
    }
  }

  attackingMonster.state = 'Rest';
  attacker.attacksThisTurn += 1;
  gameState.selectedAttackerSlot = null;

  const proceedWithAttackExecution = (unblockableAttack = false) => {
    attackingMonster.unblockableThisAttack = unblockableAttack;
    playAttackVisualAnimation(attacker, defender, attackerSlot, targetType, targetSlot, () => {
      // 🌐 กรณีโหมด PvP และเราเป็นคนสั่งโจมตี: ส่งคำสั่งไปให้เครื่องของเพื่อนเป็นคนเลือกป้องกันเอง
      if (typeof pvpState !== 'undefined' && pvpState.isMultiplayer && attacker === gameState.player) {
        if (gameState._attackingTimeout) {
          clearTimeout(gameState._attackingTimeout);
          gameState._attackingTimeout = null;
        }
        pvpState.waitingForDefense = true;
        disableControls();
        _originalSetLog(`⚔️ สั่ง "${attackingMonster.name}" โจมตีแล้ว — ⏳ รอฝ่ายตรงข้ามตัดสินใจป้องกัน...`);
        _originalRenderGame();

        sendPvpPacket({
          type: 'DECLARE_ATTACK',
          attackerSlot,
          targetType,
          targetSlot,
          senderData: gameState.player,
          receiverData: gameState.ai
        });
        return;
      }

      checkDefenderAttackReactions(attacker, defender, attackerSlot, targetType, targetSlot, wrappedOnComplete);
    });
  };

  // ⚡ ตรวจสอบเวทรีแอคฝ่ายบุก: "เร็วขึ้นอีก!!!!!!" (OS03) เมื่อ "ไอแบงค์บ้าเกม" (OM02) โจมตี
  const os03Idx = attacker.hand.findIndex(c => c && c.id === 'OS03');
  if (attackingMonster.id === 'OM02' && os03Idx !== -1 && attacker.spellQuota.reactionUsed < 1 && targetType === 'leader') {
    if (attacker !== gameState.player) {
      if (aiConfig.difficulty !== 'EASY') {
        const spell = attacker.hand.splice(os03Idx, 1)[0];
        attacker.spellQuota.reactionUsed += 1;
        resetCardStateForZoneChange(spell);
        attacker.graveyard.push(spell);
        checkSparkconCancelBeforeAction(attacker, spell, () => {
          showCardShowcaseBanner(spell, 'AI ใช้เวทรีแอค เร็วขึ้นอีก!!!!!!', '⚔️ การโจมตีของ "ไอแบงค์บ้าเกม" ไม่สามารถนำยูนิทมาป้องกันได้!', '#38bdf8', 1100);
          setLog('⚡ [AI - เร็วขึ้นอีก!!!!!!] เมื่อ "ไอแบงค์บ้าเกม" โจมตี ฝ่ายตรงข้ามไม่สามารถนำยูนิทมาป้องกันการโจมตีนี้ได้!');
          proceedWithAttackExecution(true);
        }, () => {
          proceedWithAttackExecution(false);
        });
        return;
      }
    } else {
      showChoiceModal(
        '⚡ สั่งใช้งานเวทรีแอค: เร็วขึ้นอีก!!!!!!',
        '"ไอแบงค์บ้าเกม" กำลังประกาศโจมตี! คุณต้องการร่าย "เร็วขึ้นอีก!!!!!!" จากบนมือ เพื่อให้ฝ่ายตรงข้ามไม่สามารถนำยูนิทมาป้องกัน (Intercept) การโจมตีนี้ได้หรือไม่?',
        [
          {
            label: '⚡ ร่าย "เร็วขึ้นอีก!!!!!!" (ห้ามอีกฝ่ายนำยูนิทมาป้องกันการโจมตีนี้!)',
            color: '#0284c7',
            onSelect: () => {
              const idx = attacker.hand.findIndex(c => c && c.id === 'OS03');
              if (idx !== -1) {
                const spell = attacker.hand.splice(idx, 1)[0];
                attacker.spellQuota.reactionUsed += 1;
                resetCardStateForZoneChange(spell);
                attacker.graveyard.push(spell);
                checkSparkconCancelBeforeAction(attacker, spell, () => {
                  if (typeof showCardShowcaseBanner === 'function') {
                    showCardShowcaseBanner(spell, 'ร่ายเวทรีแอค เร็วขึ้นอีก!!!!!!', '⚔️ การโจมตีของ "ไอแบงค์บ้าเกม" ไม่สามารถนำยูนิทมาป้องกันได้!', '#38bdf8', 1300);
                  }
                  setLog('⚡ [เร็วขึ้นอีก!!!!!!] ร่ายเวทรีแอคสำเร็จ — ฝ่ายตรงข้ามไม่สามารถนำยูนิทมาป้องกันการโจมตีของ "ไอแบงค์บ้าเกม" ได้!');
                  proceedWithAttackExecution(true);
                }, () => {
                  proceedWithAttackExecution(false);
                });
                return;
              }
              proceedWithAttackExecution(false);
            }
          },
          {
            label: 'ไม่ใช้ (โจมตีตามปกติ)',
            color: '#475569',
            onSelect: () => proceedWithAttackExecution(false)
          }
        ]
      );
      return;
    }
  }

  // 🐉 ออโต้ของ "ดราโกนิค โอเวอร์ลอร์ด The end" (KG02): เมื่อยูนิทนี้โจมตี สามารถทิ้งการ์ดบนมือ 1 ใบ สแตร์นยูนิทนี้
  if (attackingMonster.id === 'KG02' && attacker.hand.length > 0) {
    if (attacker !== gameState.player) {
      if (aiConfig.difficulty !== 'EASY') {
        checkSparkconCancelBeforeAction(attacker, attackingMonster, () => {
          const discarded = (typeof isHardAI === 'function' && isHardAI())
            ? (spliceBestAIDiscard(attacker) || attacker.hand.pop())
            : attacker.hand.pop();
          if (discarded) {
            resetCardStateForZoneChange(discarded);
            attacker.graveyard.push(discarded);
            attackingMonster.state = 'Stand';
            showCardShowcaseBanner(attackingMonster, 'AI ใช้สกิล The End!', `🔥 ทิ้ง "${discarded.name}" 1 ใบ สแตร์น The End ทันที!`, '#ef4444', 1100);
            setLog(`🔥 [AI The End] ทิ้งการ์ด "${discarded.name}" 1 ใบ -> สแตร์น "ดราโกนิค โอเวอร์ลอร์ด The end" พร้อมโจมตีต่อ!`);
            if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(attacker, discarded);
          }
          proceedWithAttackExecution(false);
        }, () => {
          wrappedOnComplete();
        });
        return;
      }
    } else {
      const discardOptions = attacker.hand.map((c, hIdx) => ({
        label: `ทิ้ง "${c.name}" (${c.rarity}) เพื่อสแตร์น The End`,
        color: '#ef4444',
        onSelect: () => {
          checkSparkconCancelBeforeAction(attacker, attackingMonster, () => {
            const actualIdx = attacker.hand.findIndex(x => x.uid === c.uid);
            if (actualIdx !== -1) {
              const discarded = attacker.hand.splice(actualIdx, 1)[0];
              resetCardStateForZoneChange(discarded);
              attacker.graveyard.push(discarded);
              attackingMonster.state = 'Stand';
              setLog(`🔥 [ออโต้ The End] ทิ้งการ์ด "${discarded.name}" 1 ใบ -> สแตร์น "ดราโกนิค โอเวอร์ลอร์ด The end" สำเร็จ!`);
              if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(attacker, discarded);
              renderGame();
            }
            proceedWithAttackExecution(false);
          }, () => {
            wrappedOnComplete();
          });
        }
      }));
      discardOptions.push({
        label: 'ไม่ใช้สกิล (คงสภาพ Rest)',
        color: '#475569',
        onSelect: () => proceedWithAttackExecution(false)
      });
      showChoiceModal(
        '🔥 ออโต้: ดราโกนิค โอเวอร์ลอร์ด The end',
        '"The End" กำลังประกาศโจมตี! คุณต้องการทิ้งการ์ดบนมือ 1 ใบเพื่อสแตร์นยูนิทนี้หรือไม่?',
        discardOptions
      );
      return;
    }
  }

  // 🍎 ออโต้ของ "ซากุระ เคียวโกะ" (MD05): เมื่อยูนิทนี้โจมตี สามารถนำการ์ดจากนรกเรา 1 ใบ กลับเข้ากองแล้วพลังโจมตียูนิทนี้เพิ่มขึ้น 1 หน่วย
  if (attackingMonster.id === 'MD05' && attacker.graveyard.length > 0) {
    if (attacker !== gameState.player) {
      if (aiConfig.difficulty !== 'EASY') {
        checkSparkconCancelBeforeAction(attacker, attackingMonster, () => {
          const returned = attacker.graveyard.pop();
          if (returned) {
            resetCardStateForZoneChange(returned);
            attacker.deck.push(returned);
            attacker.deck = shuffleDeck(attacker.deck);
            attackingMonster.permPowerMod = (attackingMonster.permPowerMod || 0) + 1;
            showCardShowcaseBanner(attackingMonster, 'AI ใช้สกิล เคียวโกะ!', `🍎 นำ "${returned.name}" จากนรกกลับเข้ากอง พลัง +1 (ถาวร)!`, '#ef4444', 1100);
            setLog(`🍎 [AI ซากุระ เคียวโกะ] นำ "${returned.name}" จากนรกกลับเข้ากอง สับกอง และได้รับพลังโจมตี +1 หน่วย (คงอยู่จนกว่าจะออกจากสนาม, พลังรวม: ${getEffectivePower(attackingMonster, attacker)})!`);
          }
          proceedWithAttackExecution(false);
        }, () => {
          wrappedOnComplete();
        });
        return;
      }
    } else {
      const graveOptions = attacker.graveyard.map((c, gIdx) => ({
        label: `นำ "${c.name}" (${c.rarity}) กลับเข้ากอง (+1 พลัง)`,
        color: '#ef4444',
        onSelect: () => {
          checkSparkconCancelBeforeAction(attacker, attackingMonster, () => {
            const actualIdx = attacker.graveyard.findIndex(x => x.uid === c.uid);
            if (actualIdx !== -1) {
              const returned = attacker.graveyard.splice(actualIdx, 1)[0];
              resetCardStateForZoneChange(returned);
              attacker.deck.push(returned);
              attacker.deck = shuffleDeck(attacker.deck);
              attackingMonster.permPowerMod = (attackingMonster.permPowerMod || 0) + 1;
              setLog(`🍎 [ออโต้ ซากุระ เคียวโกะ] นำ "${returned.name}" จากนรกเรากลับเข้ากอง สับกอง และได้รับพลังโจมตี +1 หน่วย (คงอยู่จนกว่าจะออกจากสนาม, พลังรวม: ${getEffectivePower(attackingMonster, attacker)})!`);
              renderGame();
            }
            proceedWithAttackExecution(false);
          }, () => {
            wrappedOnComplete();
          });
        }
      }));
      graveOptions.push({
        label: 'ไม่ใช้สกิล (โจมตีด้วยพลังเดิม)',
        color: '#475569',
        onSelect: () => proceedWithAttackExecution(false)
      });
      showChoiceModal(
        '🍎 ออโต้: ซากุระ เคียวโกะ',
        '"ซากุระ เคียวโกะ" กำลังประกาศโจมตี! คุณต้องการนำการ์ดจากนรกเรา 1 ใบกลับเข้ากอง เพื่อเพิ่มพลังโจมตี +1 หน่วยหรือไม่?',
        graveOptions
      );
      return;
    }
  }

  // 🩸 THE GHOUL (KL03): ออโต้ / 1 เทิร์น : เมื่อยูนิทนี้โจมตีสามารถทิ้งการ์ดบนมือ 1 ใบ ทำลายยูนิทฝั่งตรงข้าม 1 ใบ
  if ((attackingMonster.id === 'KL03' || (attackingMonster.name && attackingMonster.name.includes('THE GHOUL'))) && !attackingMonster.ghoulDestroyUsedThisTurn && attacker.hand.length > 0 && defender.board.some(m => m !== null)) {
    checkGhoulAttackSkill(attacker, attackingMonster, defender, (cancelledBySparkcon) => {
      if (cancelledBySparkcon) {
        wrappedOnComplete();
        return;
      }
      proceedWithAttackExecution(false);
    });
    return;
  }

  proceedWithAttackExecution(false);
}

function checkDefenderAttackReactions(attacker, defender, attackerSlot, targetType, targetSlot, onCompleteCallback) {
  const attackingMonster = attacker.board[attackerSlot];
  if (!attackingMonster) {
    if (onCompleteCallback) onCompleteCallback();
    return;
  }

  const isLocalDefender = (defender === gameState.player);

  const continueNormalAttackFlow = () => {
    if (targetType === 'monster') {
      compareAndDestroyMonsters(attacker, attackerSlot, defender, targetSlot, (msg) => {
        setLog(`⚔️ [${attacker.name}] สั่ง "${attackingMonster.name}" โจมตี! -> ${msg}`);
        renderGame();
        checkGameOver();
        if (onCompleteCallback) onCompleteCallback();
      });
    } else {
      checkWhenLeaderAttacked(attacker, defender, attackerSlot, onCompleteCallback);
    }
  };

  const canUseMayaOnce = defender.board.some(m => m !== null && m.id === 'DM03')
    && !defender.mayaOncePerGameUsed
    && defender.deck.length > 0;

  const nonSpellsInGrave = defender.graveyard.filter(c => c.type === 'Monster');
  const ds02InHandIdx = defender.hand.findIndex(c => c.id === 'DS02');
  const canUseWeWillHelp = (ds02InHandIdx !== -1)
    && (nonSpellsInGrave.length >= 5)
    && (defender.spellQuota.reactionUsed < 1);

  const dinoCountOnDefenderBoard = defender.board.filter(m => m !== null && hasCardTribe(m, 'ไดโน')).length;
  const dns03InHandIdx = defender.hand.findIndex(c => c.id === 'DNS03');
  const canUseMeteor = (dns03InHandIdx !== -1)
    && (dinoCountOnDefenderBoard >= 2)
    && (defender.spellQuota.reactionUsed < 1);

  const demonCountOnDefenderBoard = defender.board.filter(m => m !== null && hasCardTribe(m, 'ปีศาจ')).length;
  const dms02InHandIdx = defender.hand.findIndex(c => c.id === 'DMS02');
  const canUseForbiddenWarning = (dms02InHandIdx !== -1)
    && (demonCountOnDefenderBoard >= 1)
    && (defender.spellQuota.reactionUsed < 1);

  const canUseTheXInGrave = !isGraveyardSkillLockedByOpponent(defender)
    && defender.graveyard.some(c => c && c.id === 'KG04' && isDragonicOverlordTheX(c))
    && !defender.kg04UsedThisGame;

  const canUseNagisa = defender.hand.some(c => c && c.id === 'MD07')
    && attacker.attacksThisTurn === 2
    && defender.board.some(m => m === null);

  const canUseHomura = defender.board.some(m => m && m.id === 'MD04')
    && !defender.homuraUsedThisTurn
    && defender.hand.length > 0;

  const md12InHandIdx = defender.hand.findIndex(c => c && c.id === 'MD12');
  const canUseLawOfCycles = (md12InHandIdx !== -1)
    && defender.board.some(m => m !== null)
    && (defender.spellQuota.reactionUsed < 1);

  const kg09InHandIdx = defender.hand.findIndex(c => c && c.id === 'KG09');
  const canUseBarry = (kg09InHandIdx !== -1)
    && (defender.spellQuota.reactionUsed < 1);

  const rd10InHandIdx = defender.hand.findIndex(c => c && c.id === 'RD10');
  const canUsePomPom = (rd10InHandIdx !== -1)
    && (defender.hand.length >= 2)
    && (defender.spellQuota.reactionUsed < 1);

  const bt02_14InHandIdx = defender.hand.findIndex(c => c && (c.id === 'BT02_14' || c.id === 'BT03_05'));
  const canUseBookOfVile = (bt02_14InHandIdx !== -1)
    && (defender.spellQuota.reactionUsed < 1);

  const canUseOjiJit = !isGraveyardSkillLockedByOpponent(defender)
    && !defender.bt03_02UsedThisGame
    && defender.graveyard.some(c => c && c.id === 'BT03_02')
    && defender.board.some(m => m === null);

  const kl11InHandIdx = defender.hand.findIndex(c => c && c.id === 'KL11');
  const canUseDivineLight = (kl11InHandIdx !== -1)
    && (defender.hand.length >= 2)
    && (defender.spellQuota.reactionUsed < 1);

  const canUseMephisto = defender.board.some(m => m !== null && m.id === 'BT03_10')
    && !defender.mephistoReactionUsedThisTurn
    && defender.board.some(m => m !== null && hasCardTribe(m, 'ปีศาจ'));

  // 🤖 กรณีฝ่ายตั้งรับเป็น AI: ให้ AI ตัดสินใจใช้สกิลเองพร้อมโชว์แบนเนอร์ให้ผู้เล่นเห็นชัดๆ (ระดับ EASY จะไม่ใช้เวทรีแอคซับซ้อน)
  if (!isLocalDefender) {
    if (aiConfig.difficulty === 'EASY') {
      continueNormalAttackFlow();
      return;
    }

    if (canUseMephisto && (targetType === 'leader' || attackingMonster.power >= 2)) {
      defender.mephistoReactionUsedThisTurn = true;
      const mephistoCard = defender.board.find(m => m && m.id === 'BT03_10');
      checkSparkconCancelBeforeAction(defender, mephistoCard, () => {
        let millMsg = '';
        if (Array.isArray(defender.deck) && defender.deck.length > 0) {
          if (!Array.isArray(defender.darkDimension)) defender.darkDimension = [];
          const top = defender.deck.pop();
          if (top) {
            resetCardStateForZoneChange(top);
            defender.darkDimension.push(top);
            millMsg = ` และส่ง "${top.name}" จากบนสุดของกองเข้ามิติมืด 1 ใบ`;
          }
        }
        showCardShowcaseBanner(mephistoCard, 'AI สั่งใช้งาน เมฟิสโต!', '🌌 ยกเลิกการโจมตี และส่งใบบนสุดของกองเข้ามิติมืด!', '#8b5cf6', 1300);
        setLog(`🌌 [AI - เมฟิสโต] ออโต้ / 1 เทิร์น: ยกเลิกการโจมตีของ "${attackingMonster.name}"${millMsg}!`);
        renderGame();
        if (onCompleteCallback) onCompleteCallback();
      }, () => {
        continueNormalAttackFlow();
      });
      return;
    }

    if (canUseDivineLight && (targetType === 'leader' || attackingMonster.power >= 2)) {
      const curIdx = defender.hand.findIndex(c => c && c.id === 'KL11');
      if (curIdx !== -1) {
        const spellCard = defender.hand.splice(curIdx, 1)[0];
        defender.spellQuota.reactionUsed += 1;
        resetCardStateForZoneChange(spellCard);
        defender.graveyard.push(spellCard);

        checkSparkconCancelBeforeAction(defender, spellCard, () => {
          const discardIdx = isHardAI()
            ? pickBestAIDiscardIndex(defender, { preferTribe: 'ENTITY' })
            : (defender.hand.findIndex(c => c && (hasCardTribe(c, 'ENTITY') || c.tribe === 'ENTITY' || /^KL/i.test(c.id))) !== -1
              ? defender.hand.findIndex(c => c && (hasCardTribe(c, 'ENTITY') || c.tribe === 'ENTITY' || /^KL/i.test(c.id)))
              : 0);
          const discarded = defender.hand.splice(discardIdx !== -1 ? discardIdx : 0, 1)[0];
          resetCardStateForZoneChange(discarded);
          defender.graveyard.push(discarded);
          checkDiscardTriggers(defender, discarded);

          showCardShowcaseBanner(spellCard, 'AI ร่าย DIVINE LIGHT!', '🕯️ ทิ้งการ์ด 1 ใบ -> ยกเลิกการโจมตี!', '#dc2626', 1300);
          setLog(`🕯️ [AI - DIVINE LIGHT] ทิ้ง "${discarded.name}" -> ยกเลิกการโจมตีของ "${attackingMonster.name}" สำเร็จ!`);

          const isEntity = discarded && (hasCardTribe(discarded, 'ENTITY') || discarded.tribe === 'ENTITY' || /^KL/i.test(discarded.id) || /^BT02_(09|1[0-5])$/.test(discarded.id));
          if (isEntity) {
            applyLeaderEffectDamage(attacker, 1, `🕯️ [AI - DIVINE LIGHT] การ์ดที่ถูกทิ้งเป็นเผ่า ENTITY -> ลีดเดอร์ของ ${attacker.name} เสียพลังชีวิต 1 หน่วย!`);
          }
          renderGame();
          if (onCompleteCallback) onCompleteCallback();
        }, () => {
          continueNormalAttackFlow();
        });
        return;
      }
    }

    if (canUseOjiJit && (targetType === 'leader' || attackingMonster.power >= 2)) {
      defender.bt03_02UsedThisGame = true;
      const gIdx = defender.graveyard.findIndex(c => c && c.id === 'BT03_02');
      if (gIdx !== -1) {
        const ojiCard = defender.graveyard.splice(gIdx, 1)[0];
        resetCardStateForZoneChange(ojiCard);
        ojiCard.state = 'Stand';
        const emptySlot = defender.board.findIndex(m => m === null);
        if (emptySlot !== -1) defender.board[emptySlot] = ojiCard;
        showCardShowcaseBanner(ojiCard, 'AI สั่งใช้งาน โอจิจิต!', `⚡ ทำลาย "${attackingMonster.name}" และอัญเชิญลงสนาม!`, '#eab308', 1300);
        setLog(`⚡ [AI - โอจิจิต] สั่งใช้งานจากนรก (1 เกม)! ทำลาย "${attackingMonster.name}", ยกเลิกการโจมตี และอัญเชิญ "โอจิจิต" ลงสนามสำเร็จ!`);
        destroyBoardMonster(attacker, attackerSlot, false, true);
        if (typeof notifyUnitCalledFromGrave === 'function') {
          notifyUnitCalledFromGrave(ojiCard, defender);
        }
        renderGame();
        if (onCompleteCallback) onCompleteCallback();
        return;
      }
    }

    if (canUseBookOfVile && (targetType === 'leader' || attackingMonster.power >= 2)) {
      const curIdx = defender.hand.findIndex(c => c && (c.id === 'BT02_14' || c.id === 'BT03_05'));
      if (curIdx !== -1) {
        const spellCard = defender.hand.splice(curIdx, 1)[0];
        defender.spellQuota.reactionUsed += 1;
        resetCardStateForZoneChange(spellCard);
        defender.graveyard.push(spellCard);

        checkSparkconCancelBeforeAction(defender, spellCard, () => {
          showCardShowcaseBanner(spellCard, `AI ร่าย ${spellCard.name}!`, '📖 เปลี่ยนเป้าหมายการโจมตีไปที่ฝ่ายตรงข้าม!', '#dc2626', 1300);

          const retargetSlot = attacker.board.findIndex((m, s) => m && s !== attackerSlot);
          if (retargetSlot !== -1) {
            const retargetMonster = attacker.board[retargetSlot];
            compareAndDestroyMonsters(attacker, attackerSlot, attacker, retargetSlot, (msg) => {
              setLog(`📖 [AI - ${spellCard.name}] เปลี่ยนเป้าหมายโจมตีไปที่ "${retargetMonster.name}"! -> ${msg}`);
              renderGame();
              if (onCompleteCallback) onCompleteCallback();
            });
            return;
          } else if (defender.hand.length > 0) {
            const discarded = isHardAI() ? (spliceBestAIDiscard(defender) || defender.hand.pop()) : defender.hand.pop();
            resetCardStateForZoneChange(discarded);
            defender.graveyard.push(discarded);
            checkDiscardTriggers(defender, discarded);
            attacker.leader.hp = Math.max(0, attacker.leader.hp - 1);
            fxLeaderDamage(attacker);
            setLog(`📖 [AI - ${spellCard.name}] ทิ้ง "${discarded.name}" 1 ใบ -> เปลี่ยนเป้าหมายโจมตีใส่ Leader ของ ${attacker.name} โดยตรง (เหลือ ${attacker.leader.hp}/6)!`);
            if (typeof checkLeaderDamagedTriggers === 'function') checkLeaderDamagedTriggers(attacker);
            checkGameOver();
            renderGame();
            if (onCompleteCallback) onCompleteCallback();
            return;
          }
        }, () => {
          continueNormalAttackFlow();
        });
        return;
      }
    }

    if (canUsePomPom && (targetType === 'leader' || attackingMonster.power >= 2)) {
      const curIdx = defender.hand.findIndex(c => c && c.id === 'RD10');
      if (curIdx !== -1) {
        const spellCard = defender.hand.splice(curIdx, 1)[0];
        defender.spellQuota.reactionUsed += 1;
        resetCardStateForZoneChange(spellCard);
        defender.graveyard.push(spellCard);

        checkSparkconCancelBeforeAction(defender, spellCard, () => {
          triggerHimekoSpellBuff(defender);

          let minPIdx = 0;
          if (isHardAI()) {
            const idx = pickBestAIDiscardIndex(defender, { preferTribe: 'รางดาว' });
            if (idx !== -1) minPIdx = idx;
          } else {
            let minP = 999;
            defender.hand.forEach((c, i) => {
              const p = c.type === 'Monster' ? (c.power || 0) : 1;
              if (p < minP) { minP = p; minPIdx = i; }
            });
          }
          const discarded = defender.hand.splice(minPIdx, 1)[0];
          resetCardStateForZoneChange(discarded);
          defender.graveyard.push(discarded);
          checkDiscardTriggers(defender, discarded);

          const isRD = hasCardTribe(discarded, 'รางดาว') || (discarded.id && discarded.id.startsWith('RD'));
          if (isRD) {
            const oldHp = defender.leader.hp;
            defender.leader.hp = Math.min(defender.leader.maxHp, defender.leader.hp + 1);
            showCardShowcaseBanner(spellCard, 'AI ร่ายเวท POM POM!', `🚂 ทิ้ง "${discarded.name}" (เผ่ารางดาว) -> ยกเลิกการโจมตี และฟื้นฟู HP ลีดเดอร์ +1!`, '#ec4899', 1300);
            setLog(`🚂 [AI POM POM] ทิ้ง "${discarded.name}" (เผ่ารางดาว) -> ยกเลิกการโจมตี และฟื้นฟู HP ลีดเดอร์ +1 (${oldHp} -> ${defender.leader.hp})!`);
          } else {
            showCardShowcaseBanner(spellCard, 'AI ร่ายเวท POM POM!', `🚂 ทิ้ง "${discarded.name}" -> ยกเลิกการโจมตี!`, '#ec4899', 1300);
            setLog(`🚂 [AI POM POM] ทิ้ง "${discarded.name}" -> ยกเลิกการโจมตีสำเร็จ!`);
          }
          renderGame();
          if (onCompleteCallback) onCompleteCallback();
        }, () => {
          continueNormalAttackFlow();
        });
        return;
      }
    }

    if (canUseTheXInGrave && (targetType === 'leader' || attackingMonster.power >= 2)) {
      const xIdx = defender.graveyard.findIndex(c => c && c.id === 'KG04' && isDragonicOverlordTheX(c));
      if (xIdx !== -1) {
        const xCardRef = defender.graveyard[xIdx];
        defender.kg04UsedThisGame = true;
        checkSparkconCancelBeforeAction(defender, xCardRef, () => {
          const curXIdx = defender.graveyard.findIndex(c => c && c.id === 'KG04' && isDragonicOverlordTheX(c));
          if (curXIdx === -1) {
            continueNormalAttackFlow();
            return;
          }
          const xCard = defender.graveyard.splice(curXIdx, 1)[0];
          resetCardStateForZoneChange(xCard);
          xCard.state = 'Stand';
          const emptySlot = defender.board.findIndex(m => m === null);
          if (emptySlot !== -1) {
            defender.board[emptySlot] = xCard;
          } else {
            let replaceSlot = 0;
            let minPow = Infinity;
            defender.board.forEach((m, sIdx) => {
              if (m) {
                const p = getEffectivePower(m, defender);
                if (p < minPow) { minPow = p; replaceSlot = sIdx; }
              }
            });
            sendOverwrittenMonsterToGrave(defender, replaceSlot);
            defender.board[replaceSlot] = xCard;
          }
          destroyBoardMonster(attacker, attackerSlot, false, true);
          showCardShowcaseBanner(xCard, 'AI ใช้สกิล The X จากนรก!', `🔥 ทำลาย "${attackingMonster.name}" และอัญเชิญ The X ลงสนาม!`, '#ef4444', 1200);
          setLog(`🔥 [AI The X] สั่งใช้งานจากนรก -> ทำลาย "${attackingMonster.name}" และอัญเชิญ "ดราโกนิค โอเวอร์ลอร์ด The X" ลงสนาม! (ยกเลิกการโจมตี)`);
          renderGame();
          if (onCompleteCallback) onCompleteCallback();
        }, () => {
          continueNormalAttackFlow();
        });
        return;
      }
    }

    if (canUseNagisa) {
      const nIdx = defender.hand.findIndex(c => c && c.id === 'MD07');
      const emptySlot = defender.board.findIndex(m => m === null);
      if (nIdx !== -1 && emptySlot !== -1) {
        const nCardRef = defender.hand[nIdx];
        checkSparkconCancelBeforeAction(defender, nCardRef, () => {
          const curNIdx = defender.hand.findIndex(c => c && c.id === 'MD07');
          const curEmpty = defender.board.findIndex(m => m === null);
          if (curNIdx !== -1 && curEmpty !== -1) {
            const nCard = defender.hand.splice(curNIdx, 1)[0];
            resetCardStateForZoneChange(nCard);
            nCard.state = 'Stand';
            defender.board[curEmpty] = nCard;
            attacker.board.forEach(m => { if (m && m.state === 'Stand') m.state = 'Rest'; });
            showCardShowcaseBanner(nCard, 'AI สั่งใช้นางิสะจากบนมือ!', '🧀 อัญเชิญลงสนาม และเรสยูนิททั้งหมดของฝ่ายตรงข้าม!', '#f472b6', 1200);
            setLog(`🧀 [AI นางิสะ] อัญเชิญลงสนามช่องที่ ${curEmpty + 1} และเปลี่ยนยูนิทของอีกฝ่ายที่ Stand ทั้งหมดเป็น Rest!`);
            renderGame();
          }
          continueNormalAttackFlow();
        }, () => {
          continueNormalAttackFlow();
        });
        return;
      }
    }
    if (canUseForbiddenWarning && (targetType === 'leader' || defender.leader.hp <= 4)) {
      const spellCard = defender.hand.splice(dms02InHandIdx, 1)[0];
      defender.spellQuota.reactionUsed += 1;
      defender.graveyard.push(spellCard);

      checkSparkconCancelBeforeAction(defender, spellCard, () => {
        showCardShowcaseBanner(spellCard, 'AI ใช้เวทรีแอค คำเตือนต้องห้าม!', '🌌 ทั้งสองฝ่ายนำการ์ดบนมือตนเอง 1 ใบเข้ามิติมืด และยกเลิกการโจมตี!', '#7c3aed', 1200);

        if (attackingMonster.id === 'DM06') {
          const atkRoll = Math.floor(Math.random() * 6) + 1;
          const defRoll = Math.floor(Math.random() * 6) + 1;
          if (atkRoll < defRoll) {
            setLog(`🎲 [ออโต้ - โซเนบุ] โซเนบุทอยได้ [${atkRoll}] ชนะ AI [${defRoll}] -> เวทย์ "คำเตือนต้องห้าม" ของ AI ไร้ผล!`);
            renderGame();
            continueNormalAttackFlow();
            return;
          }
        }

        if (defender.hand.length > 0) {
          const landIdx = defender.hand.findIndex(c => c.type === 'LandSpell');
          const c = defender.hand.splice(landIdx !== -1 ? landIdx : 0, 1)[0];
          resetCardStateForZoneChange(c);
          defender.darkDimension.push(c);
        }

        if (attacker.hand.length > 0) {
          gameState.pendingAction = {
            type: 'MODULAR_SELECT_TARGET',
            targetZone: 'PLAYER_HAND',
            remainingCount: 1,
            promptText: '🌌 [AI ใช้คำเตือนต้องห้าม] คลิกเลือกการ์ดบนมือของคุณ 1 ใบเพื่อนำเข้าสู่ "มิติมืด" (การโจมตีถูกยกเลิก):',
            onSelectHand: (hIdx) => {
              const c = attacker.hand.splice(hIdx, 1)[0];
              resetCardStateForZoneChange(c);
              attacker.darkDimension.push(c);
              setLog(`🌌 [AI - คำเตือนต้องห้าม] ทั้งสองฝ่ายนำการ์ดบนมือ 1 ใบเข้ามิติมืด และยกเลิกการโจมตี!`);
              checkGameOver();
            },
            onAllSelected: () => {
              renderGame();
              if (onCompleteCallback) onCompleteCallback();
            }
          };
          setLog(gameState.pendingAction.promptText);
          renderGame();
          return;
        }

        setLog('🌌 [AI - คำเตือนต้องห้าม] ทั้งสองฝ่ายนำการ์ดบนมือ 1 ใบเข้ามิติมืด และยกเลิกการโจมตี!');
        checkGameOver();
        renderGame();
        if (onCompleteCallback) onCompleteCallback();
      }, () => {
        continueNormalAttackFlow();
      });
      return;
    }

    if (canUseMeteor && (targetType === 'leader' || defender.leader.hp <= 4)) {
      const spellCard = defender.hand.splice(dns03InHandIdx, 1)[0];
      defender.spellQuota.reactionUsed += 1;
      defender.graveyard.push(spellCard);

      checkSparkconCancelBeforeAction(defender, spellCard, () => {
        showCardShowcaseBanner(spellCard, 'AI ใช้เวทรีแอค เมเทโอ!', '☄️ ทำลายการ์ดทั้งหมดบนสนามทั้ง 2 ฝั่ง!', '#dc2626', 1200);

        if (attackingMonster.id === 'DM06') {
          const atkRoll = Math.floor(Math.random() * 6) + 1;
          const defRoll = Math.floor(Math.random() * 6) + 1;
          if (atkRoll < defRoll) {
            setLog(`🎲 [ออโต้ - โซเนบุ] โซเนบุทอยได้ [${atkRoll}] ชนะ AI [${defRoll}] -> เวทย์ "เมเทโอ" ของ AI ไร้ผล!`);
            renderGame();
            continueNormalAttackFlow();
            return;
          }
        }

        for (let i = 0; i < 3; i++) {
          if (defender.board[i]) destroyBoardMonster(defender, i, false, false);
          if (attacker.board[i]) destroyBoardMonster(attacker, i, false, true);
        }
        setLog('☄️ [AI - เมเทโอ] AI สั่งใช้งาน "เมเทโอ"! ทำลายการ์ดทั้งหมดบนสนามทั้ง 2 ฝั่งและหยุดการโจมตี!');
        renderGame();
        if (onCompleteCallback) onCompleteCallback();
      }, () => {
        continueNormalAttackFlow();
      });
      return;
    }

    if (canUseWeWillHelp && (targetType === 'leader' || defender.leader.hp <= 3)) {
      const spellCard = defender.hand.splice(ds02InHandIdx, 1)[0];
      defender.spellQuota.reactionUsed += 1;

      checkSparkconCancelBeforeAction(defender, spellCard, () => {
        let returnedCount = 0;
        for (let i = defender.graveyard.length - 1; i >= 0 && returnedCount < 5; i--) {
          if (defender.graveyard[i].type === 'Monster') {
            const unit = defender.graveyard.splice(i, 1)[0];
            resetCardStateForZoneChange(unit);
            defender.deck.push(unit);
            returnedCount += 1;
          }
        }
        defender.deck = shuffleDeck(defender.deck);
        defender.graveyard.push(spellCard);

        showCardShowcaseBanner(spellCard, 'AI ใช้เวทย์ป้องกัน!', 'นำยูนิต 5 ใบในนรกเข้ากอง และยกเลิกการโจมตี!', '#a855f7', 1200);

        if (attackingMonster.id === 'DM06') {
          const atkRoll = Math.floor(Math.random() * 6) + 1;
          const defRoll = Math.floor(Math.random() * 6) + 1;
          if (atkRoll < defRoll) {
            setLog(`🎲 [ออโต้ - โซเนบุ] โซเนบุทอยได้ [${atkRoll}] ชนะ AI [${defRoll}] -> เวทย์ "พวกเราจะช่วยเอง" ของ AI ไร้ผล!`);
            renderGame();
            continueNormalAttackFlow();
            return;
          }
        }
        setLog(`🛡️ [AI - พวกเราจะช่วยเอง] AI นำยูนิต 5 ใบในนรกกลับเข้ากอง — ยกเลิกการโจมตีของคุณ!`);
        renderGame();
        if (onCompleteCallback) onCompleteCallback();
      }, () => {
        defender.graveyard.push(spellCard);
        continueNormalAttackFlow();
      });
      return;
    }

    if (canUseMayaOnce && targetType === 'leader' && defender.leader.hp <= 2) {
      const mayaCard = defender.board.find(m => m && m.id === 'DM03');
      defender.mayaOncePerGameUsed = true;
      checkSparkconCancelBeforeAction(defender, mayaCard, () => {
        const topCard = defender.deck[defender.deck.length - 1];
        showCardShowcaseBanner(mayaCard, 'AI สั่งใช้สกิล 1 เกม!', `เปิดท็อปกองได้ "${topCard ? topCard.name : '-'}"`, '#7c3aed', 1200);

        if (topCard && topCard.id === 'DM06') {
          setLog(`🔮 [AI มายอา - 1 เกม] เปิดท็อปกองพบ "โซเนบุ"! บังคับจบเทิร์นของคุณทันที!`);
          renderGame();
          triggerPlayerPassTurn();
          return;
        } else {
          setLog(`🔮 [AI มายอา - 1 เกม] AI เปิดท็อปกองได้ "${topCard ? topCard.name : '-'}" (ไม่ใช่โซเนบุ การโจมตีดำเนินต่อ)`);
          renderGame();
          continueNormalAttackFlow();
        }
      }, () => {
        continueNormalAttackFlow();
      });
      return;
    }

    // 🛡️ (ระดับ HARD) กฎแห่งวัฏจักร (MD12): สแตร์นยูนิทเรา 1 ใบ ได้รับเกราะไม่ออกจากสนาม 1 ครั้ง และบังคับผู้โจมตีมาสู้กับยูนิทนั้น!
    if (isHardAI() && canUseLawOfCycles) {
      const atkPwr = getEffectivePower(attackingMonster, attacker);
      const isDangerousAttack = (targetType === 'leader' && (defender.leader.hp <= 4 || atkPwr >= 2))
        || (targetType === 'monster' && defender.board[targetSlot] && getEffectivePower(defender.board[targetSlot], defender) <= atkPwr);
      if (isDangerousAttack) {
        const curMd12Idx = defender.hand.findIndex(c => c && c.id === 'MD12');
        if (curMd12Idx !== -1) {
          const spellCard = defender.hand.splice(curMd12Idx, 1)[0];
          defender.spellQuota.reactionUsed += 1;
          resetCardStateForZoneChange(spellCard);
          defender.graveyard.push(spellCard);
          checkSparkconCancelBeforeAction(defender, spellCard, () => {
            let bestAllySlot = -1, bestAllyPwr = -999;
            defender.board.forEach((m, sIdx) => {
              if (m && m.id !== 'NM05') {
                const p = getEffectivePower(m, defender);
                if (p > bestAllyPwr) { bestAllyPwr = p; bestAllySlot = sIdx; }
              }
            });
            if (bestAllySlot === -1) bestAllySlot = defender.board.findIndex(m => m !== null);
            if (bestAllySlot !== -1 && defender.board[bestAllySlot]) {
              const ally = defender.board[bestAllySlot];
              ally.state = 'Stand';
              ally.protectedOnce = true;
              targetType = 'monster';
              targetSlot = bestAllySlot;
              showCardShowcaseBanner(spellCard, 'AI ร่ายเวทรีแอค กฎแห่งวัฏจักร!', `🛡️ สแตร์น "${ally.name}" รับเกราะอมตะ 1 ครั้ง และดึงการโจมตีมาที่ใบนี้!`, '#ec4899', 1300);
              setLog(`🛡️ [AI - กฎแห่งวัฏจักร] สแตร์น "${ally.name}" ได้รับเกราะป้องกันไม่ออกจากสนาม 1 ครั้ง และบังคับ "${attackingMonster.name}" โจมตีมาที่ "${ally.name}"!`);
              renderGame();
            }
            continueNormalAttackFlow();
          }, () => {
            continueNormalAttackFlow();
          });
          return;
        }
      }
    }

    // ⏳ (ระดับ HARD) อาเคมิ โฮมุระ (MD04): เมื่ออีกฝ่ายโจมตี ทิ้งการ์ดบนมือเพื่อลดพลังตัวโจมตีให้พลิกชนะหรือรอดจากการต่อสู้
    if (isHardAI() && canUseHomura && !isMonsterImmuneToEnemyEffects(attackingMonster, attacker)) {
      const atkPwr = getEffectivePower(attackingMonster, attacker);
      let targetDefenderUnit = null;
      if (targetType === 'monster' && defender.board[targetSlot]) {
        targetDefenderUnit = defender.board[targetSlot];
      } else if (targetType === 'leader') {
        // หาตัวที่ Stand อยู่และพลังสูงสุดที่จะเอาไป Intercept ได้
        let maxStandP = -999;
        defender.board.forEach(m => {
          if (m && m.state === 'Stand' && m.id !== 'NM05') {
            const p = getEffectivePower(m, defender);
            if (p > maxStandP) { maxStandP = p; targetDefenderUnit = m; }
          }
        });
      }
      if (targetDefenderUnit) {
        const defPwr = getEffectivePower(targetDefenderUnit, defender);
        const neededReduction = (atkPwr - defPwr) + 1; // ลดให้ต่ำกว่าตัวรับ 1 หน่วยเพื่อชนะสวนกลับ!
        if (neededReduction >= 1 && neededReduction <= 2 && defender.hand.length >= neededReduction) {
          const homuraCard = defender.board.find(m => m && m.id === 'MD04');
          defender.homuraUsedThisTurn = true;
          checkSparkconCancelBeforeAction(defender, homuraCard, () => {
            const discardedNames = [];
            for (let k = 0; k < neededReduction && defender.hand.length > 0; k++) {
              const d = spliceBestAIDiscard(defender) || defender.hand.pop();
              if (d) {
                resetCardStateForZoneChange(d);
                defender.graveyard.push(d);
                attackingMonster.tempPowerMod -= 1;
                discardedNames.push(d.name);
                if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(defender, d);
              }
            }
            if (discardedNames.length > 0) {
              showCardShowcaseBanner(homuraCard, 'AI ใช้สกิล อาเคมิ โฮมุระ!', `⏳ ทิ้งการ์ด ${discardedNames.length} ใบ -> ลดพลัง "${attackingMonster.name}" -${discardedNames.length}!`, '#6366f1', 1200);
              setLog(`⏳ [AI อาเคมิ โฮมุระ] ทิ้ง "${discardedNames.join(', ')}" -> ลดพลัง "${attackingMonster.name}" ลง ${discardedNames.length} หน่วย!`);
              renderGame();
            }
            continueNormalAttackFlow();
          }, () => {
            continueNormalAttackFlow();
          });
          return;
        }
      }
    }

    continueNormalAttackFlow();
    return;
  }

  // 👤 กรณีเราเป็นฝ่ายถูกโจมตี: เด้งถามเฉพาะการ์ดของเราเอง
  if (canUseMayaOnce || canUseWeWillHelp || canUseMeteor || canUseForbiddenWarning || canUseTheXInGrave || canUseNagisa || canUseHomura || canUseLawOfCycles || canUseBarry || canUsePomPom || canUseBookOfVile || canUseDivineLight || canUseMephisto) {
    const options = [];

    if (canUseMephisto) {
      options.push({
        cardId: 'BT03_10',
        label: '🌌 สกิลออโต้ "เมฟิสโต": ยกเลิกการโจมตี และนำใบบนสุดของกองเข้ามิติมืด 1 ใบ!',
        color: '#8b5cf6',
        onSelect: () => {
          defender.mephistoReactionUsedThisTurn = true;
          const mephistoCard = defender.board.find(m => m && m.id === 'BT03_10');
          checkSparkconCancelBeforeAction(defender, mephistoCard, () => {
            let millMsg = '';
            if (Array.isArray(defender.deck) && defender.deck.length > 0) {
              if (!Array.isArray(defender.darkDimension)) defender.darkDimension = [];
              const top = defender.deck.pop();
              if (top) {
                resetCardStateForZoneChange(top);
                defender.darkDimension.push(top);
                millMsg = ` และส่ง "${top.name}" จากบนสุดของกองเข้ามิติมืด 1 ใบ`;
              }
            }
            if (typeof showCardShowcaseBanner === 'function') {
              showCardShowcaseBanner(mephistoCard, 'ออโต้ เมฟิสโต!', '🌌 ยกเลิกการโจมตี และส่งใบบนสุดของกองเข้ามิติมืด!', '#8b5cf6', 1300);
            }
            setLog(`🌌 [เมฟิสโต] ออโต้ / 1 เทิร์น: ยกเลิกการโจมตีของ "${attackingMonster.name}"${millMsg}!`);
            renderGame();
            if (onCompleteCallback) onCompleteCallback();
          }, () => {
            continueNormalAttackFlow();
          });
        }
      });
    }

    if (canUseForbiddenWarning) {
      options.push({
        cardId: 'DMS02',
        label: '🌌 ใช้การ์ด "คำเตือนต้องห้าม": เราและฝ่ายตรงข้ามนำการ์ดบนมือตนเอง 1 ใบเข้ามิติมืด และยกเลิกการโจมตี!',
        color: '#7c3aed',
        onSelect: () => {
          const spellCard = defender.hand.splice(dms02InHandIdx, 1)[0];
          defender.spellQuota.reactionUsed += 1;
          defender.graveyard.push(spellCard);
          if (typeof showCardShowcaseBanner === 'function') {
            showCardShowcaseBanner(spellCard, 'ร่ายเวทรีแอค คำเตือนต้องห้าม!', '🌌 ทั้งสองฝ่ายนำการ์ดบนมือตนเอง 1 ใบเข้ามิติมืด และยกเลิกการโจมตี!', '#7c3aed', 1300);
          }

          if (attackingMonster.id === 'DM06') {
            const atkRoll = Math.floor(Math.random() * 6) + 1;
            const defRoll = Math.floor(Math.random() * 6) + 1;
            if (atkRoll < defRoll) {
              setLog(`🎲 [ออโต้ - โซเนบุ] โซเนบุทอยได้ [${atkRoll}] น้อยกว่าคุณ [${defRoll}] -> โซเนบุชนะ! เวทย์ "คำเตือนต้องห้าม" ไร้ผล!`);
              renderGame();
              continueNormalAttackFlow();
              return;
            }
          }

          // ฝ่ายตรงข้าม (AI) นำการ์ดบนมือ 1 ใบเข้ามิติมืด
          if (attacker.hand.length > 0) {
            const oppCard = attacker.hand.pop();
            resetCardStateForZoneChange(oppCard);
            attacker.darkDimension.push(oppCard);
          }

          // หากเรามีการ์ดบนมือเหลืออยู่ ให้คลิกเลือก 1 ใบเข้ามิติมืด
          if (defender.hand.length > 0) {
            gameState.pendingAction = {
              type: 'MODULAR_SELECT_TARGET',
              targetZone: 'PLAYER_HAND',
              remainingCount: 1,
              promptText: '🌌 [คำเตือนต้องห้าม] คลิกเลือกการ์ดบนมือของคุณ 1 ใบเพื่อนำเข้าสู่ "มิติมืด" (การโจมตีถูกยกเลิกแล้ว!):',
              onSelectHand: (hIdx) => {
                const myCard = defender.hand.splice(hIdx, 1)[0];
                resetCardStateForZoneChange(myCard);
                defender.darkDimension.push(myCard);
                setLog(`🌌 [คำเตือนต้องห้าม] นำ "${myCard.name}" และการ์ดบนมืออีกฝั่ง 1 ใบเข้ามิติมืด — ยกเลิกการโจมตีสำเร็จ!`);
                checkGameOver();
              },
              onAllSelected: () => {
                renderGame();
                if (onCompleteCallback) onCompleteCallback();
              }
            };
            setLog(gameState.pendingAction.promptText);
            renderGame();
            return;
          }

          setLog('🌌 [คำเตือนต้องห้าม] นำการ์ดบนมือเข้ามิติมืด และยกเลิกการโจมตีสำเร็จ!');
          checkGameOver();
          renderGame();
          if (onCompleteCallback) onCompleteCallback();
        }
      });
    }

    if (canUseMeteor) {
      options.push({
        cardId: 'DNS03',
        label: '☄️ ใช้การ์ด "เมเทโอ": ทำลายการ์ดทั้งหมดบนสนามทั้ง 2 ฝั่ง (เมื่อเรามียูนิทเผ่าไดโน 2 ใบขึ้นไป)!',
        color: '#dc2626',
        onSelect: () => {
          const spellCard = defender.hand.splice(dns03InHandIdx, 1)[0];
          defender.spellQuota.reactionUsed += 1;
          defender.graveyard.push(spellCard);
          if (typeof showCardShowcaseBanner === 'function') {
            showCardShowcaseBanner(spellCard, 'ร่ายเวทรีแอค เมเทโอ!', '☄️ ทำลายการ์ดทั้งหมดบนสนามทั้ง 2 ฝั่ง!', '#dc2626', 1300);
          }

          if (attackingMonster.id === 'DM06') {
            const atkRoll = Math.floor(Math.random() * 6) + 1;
            const defRoll = Math.floor(Math.random() * 6) + 1;
            if (atkRoll < defRoll) {
              setLog(`🎲 [ออโต้ - โซเนบุ] โซเนบุทอยได้ [${atkRoll}] น้อยกว่าคุณ [${defRoll}] -> โซเนบุชนะ! เวทย์ "เมเทโอ" ไร้ผล!`);
              renderGame();
              continueNormalAttackFlow();
              return;
            }
          }

          for (let i = 0; i < 3; i++) {
            if (defender.board[i]) destroyBoardMonster(defender, i, false, false);
            if (attacker.board[i]) destroyBoardMonster(attacker, i, false, true);
          }
          setLog('☄️ [เมเทโอ] มียูนิทเผ่าไดโน 2 ใบขึ้นไปบนสนาม — ทำลายการ์ดทั้งหมดบนสนามทั้ง 2 ฝั่งสำเร็จ!');
          renderGame();
          if (onCompleteCallback) onCompleteCallback();
        }
      });
    }

    if (canUseMayaOnce) {
      options.push({
        cardId: 'DM03',
        label: '🔮 สั่งใช้สกิล 1 เกมของ "มายอา": เปิดท็อปกอง 1 ใบ ถ้าเป็น "โซเนบุ" อีกฝ่ายจบเทิร์นทันที!',
        color: '#7c3aed',
        onSelect: () => {
          defender.mayaOncePerGameUsed = true;
          const topCard = defender.deck[defender.deck.length - 1];
          if (topCard && topCard.id === 'DM06') {
            setLog(`🔮 [มายอา - 1 เกม] เปิดท็อปกองพบ "${topCard.name}"! บังคับให้ฝ่ายตรงข้ามจบเทิร์นทันที!`);
            renderGame();
            if (typeof pvpState !== 'undefined' && pvpState.isMultiplayer) {
              if (onCompleteCallback) onCompleteCallback('FORCE_END_TURN');
            } else {
              endAITurn();
            }
          } else {
            setLog(`🔮 [มายอา - 1 เกม] เปิดท็อปกองได้ "${topCard ? topCard.name : '-'}" (ไม่ใช่โซเนบุ การโจมตีดำเนินต่อ)`);
            renderGame();
            continueNormalAttackFlow();
          }
        }
      });
    }

    if (canUseWeWillHelp) {
      options.push({
        cardId: 'DS02',
        label: '🛡️ ใช้การ์ด "พวกเราจะช่วยเอง": นำยูนิต 5 ใบในนรกกลับเข้ากอง แล้วยกเลิกการโจมตี!',
        color: '#0284c7',
        onSelect: () => {
          const spellCard = defender.hand.splice(ds02InHandIdx, 1)[0];
          defender.spellQuota.reactionUsed += 1;
          if (typeof showCardShowcaseBanner === 'function') {
            showCardShowcaseBanner(spellCard, 'ร่ายเวทรีแอค พวกเราจะช่วยเอง!', '🛡️ นำยูนิต 5 ใบในนรกกลับเข้ากอง แล้วยกเลิกการโจมตี!', '#0284c7', 1300);
          }

          let returnedCount = 0;
          for (let i = defender.graveyard.length - 1; i >= 0 && returnedCount < 5; i--) {
            if (defender.graveyard[i].type === 'Monster') {
              const unit = defender.graveyard.splice(i, 1)[0];
              resetCardStateForZoneChange(unit);
              defender.deck.push(unit);
              returnedCount += 1;
            }
          }
          defender.deck = shuffleDeck(defender.deck);
          defender.graveyard.push(spellCard);

          if (attackingMonster.id === 'DM06') {
            const atkRoll = Math.floor(Math.random() * 6) + 1;
            const defRoll = Math.floor(Math.random() * 6) + 1;
            if (atkRoll < defRoll) {
              setLog(`🎲 [ออโต้ - โซเนบุ] โซเนบุทอยได้ [${atkRoll}] น้อยกว่าคุณ [${defRoll}] -> โซเนบุชนะ! เวทย์ "พวกเราจะช่วยเอง" ไร้ผล!`);
              renderGame();
              continueNormalAttackFlow();
              return;
            }
            setLog(`🎲 [ออโต้ - โซเนบุ] คุณทอยได้ [${defRoll}] น้อยกว่าหรือเท่ากับโซเนบุ [${atkRoll}] -> ยกเลิกการโจมตีสำเร็จ!`);
          } else {
            setLog('🛡️ [พวกเราจะช่วยเอง] นำยูนิต 5 ใบในนรกกลับเข้ากองและสับกอง — ยกเลิกการโจมตีสำเร็จ!');
          }
          renderGame();
          if (onCompleteCallback) onCompleteCallback();
        }
      });
    }

    if (canUseTheXInGrave) {
      options.push({
        cardId: 'KG04',
        label: '🔥 สั่งใช้ "ดราโกนิค โอเวอร์ลอร์ด THE X" จากนรก: ทำลายยูนิทที่โจมตี และอัญเชิญ THE X ลงสนาม!',
        color: '#ef4444',
        onSelect: () => {
          defender.kg04UsedThisGame = true;
          const xIdx = defender.graveyard.findIndex(c => c && c.id === 'KG04' && isDragonicOverlordTheX(c));
          if (xIdx === -1) {
            continueNormalAttackFlow();
            return;
          }
          const xCard = defender.graveyard.splice(xIdx, 1)[0];
          resetCardStateForZoneChange(xCard);
          xCard.state = 'Stand';

          const finishTheXEffect = (slotToPlace) => {
            defender.board[slotToPlace] = xCard;
            destroyBoardMonster(attacker, attackerSlot, false, true);
            showCardShowcaseBanner(xCard, 'สั่งใช้สกิล The X จากนรก!', `🔥 ทำลาย "${attackingMonster.name}" และอัญเชิญ The X ลงสนาม!`, '#ef4444', 1200);
            setLog(`🔥 [The X - ในนรก] ทำลาย "${attackingMonster.name}" และอัญเชิญ "ดราโกนิค โอเวอร์ลอร์ด The X" ลงสนามสำเร็จ! (ยกเลิกการโจมตี)`);
            renderGame();
            if (onCompleteCallback) onCompleteCallback();
          };

          const emptySlot = defender.board.findIndex(m => m === null);
          if (emptySlot !== -1) {
            finishTheXEffect(emptySlot);
          } else {
            const replaceChoices = defender.board.map((m, sIdx) => ({
              label: `💀 ส่ง "${m ? m.name : 'ช่องที่ ' + (sIdx + 1)}" ลงนรก และวาง The X ทับ`,
              color: '#ef4444',
              card: m,
              cardId: m ? m.id : null,
              onSelect: () => {
                sendOverwrittenMonsterToGrave(defender, sIdx);
                finishTheXEffect(sIdx);
              }
            }));
            replaceChoices.push({
              label: 'ยกเลิก (ไม่ใช้ The X และดำเนินการป้องกันตามปกติ)',
              color: '#475569',
              onSelect: () => {
                defender.kg04UsedThisGame = false;
                defender.graveyard.push(xCard);
                continueNormalAttackFlow();
              }
            });
            showChoiceModal(
              '🔥 สนามเต็ม 3 ช่อง: เลือกยูนิทที่จะวาง The X ทับ',
              'เลือกยูนิทบนสนามของคุณ 1 ตัวเพื่อส่งลงนรก แล้วอัญเชิญ "ดราโกนิค โอเวอร์ลอร์ด The X" ลงแทนที่:',
              replaceChoices
            );
          }
        }
      });
    }

    if (canUseNagisa) {
      options.push({
        cardId: 'MD07',
        label: '🧀 สั่งใช้ "โมโมเอะ นางิสะ" จากบนมือ: อัญเชิญลงสนาม และเรสยูนิทที่ Stand ของอีกฝ่ายทั้งหมด!',
        color: '#f472b6',
        onSelect: () => {
          const nIdx = defender.hand.findIndex(c => c && c.id === 'MD07');
          const emptySlot = defender.board.findIndex(m => m === null);
          if (nIdx !== -1 && emptySlot !== -1) {
            const nCard = defender.hand.splice(nIdx, 1)[0];
            resetCardStateForZoneChange(nCard);
            nCard.state = 'Stand';
            defender.board[emptySlot] = nCard;
            attacker.board.forEach(m => { if (m && m.state === 'Stand') m.state = 'Rest'; });
            if (typeof showCardShowcaseBanner === 'function') {
              showCardShowcaseBanner(nCard, 'สั่งใช้นางิสะจากบนมือ!', '🧀 อัญเชิญลงสนาม และเรสยูนิททั้งหมดของฝ่ายตรงข้าม!', '#f472b6', 1300);
            }
            setLog(`🧀 [โมโมเอะ นางิสะ] อัญเชิญลงสนามช่องที่ ${emptySlot + 1} และเปลี่ยนยูนิทของอีกฝ่ายที่ Stand ทั้งหมดเป็น Rest!`);
            renderGame();
            continueNormalAttackFlow();
          }
        }
      });
    }

    if (canUseHomura) {
      options.push({
        cardId: 'MD04',
        label: '⏳ สั่งใช้ "อาเคมิ โฮมุระ": ทิ้งการ์ดบนมือเพื่อลดพลังยูนิทที่โจมตี',
        color: '#6366f1',
        onSelect: () => {
          defender.homuraUsedThisTurn = true;
          const discardChoices = defender.hand.map((card, idx) => ({
            label: `ทิ้ง "${card.name}" (ลดพลัง 1 หน่วย)`,
            color: '#6366f1',
            card: card,
            cardId: card.id,
            onSelect: () => {
              const discarded = defender.hand.splice(idx, 1)[0];
              resetCardStateForZoneChange(discarded);
              defender.graveyard.push(discarded);
              if (isMonsterImmuneToEnemyEffects(attackingMonster, attacker)) {
                setLog(`🛡️ [ต่อเนื่อง] "${attackingMonster.name}" ไม่รับผลความสามารถของฝั่งตรงข้าม -> ไม่ถูกลดพลังโจมตี!`);
              } else {
                attackingMonster.tempPowerMod -= 1;
              }
              const homuraCard = defender.board.find(m => m && m.id === 'MD04') || (typeof CARD_DATABASE !== 'undefined' ? CARD_DATABASE.find(c => c.id === 'MD04') : null);
              if (typeof showCardShowcaseBanner === 'function' && homuraCard) {
                showCardShowcaseBanner(homuraCard, 'สกิล อาเคมิ โฮมุระ ทำงาน!', `⏳ ทิ้ง "${discarded.name}" -> ลดพลัง "${attackingMonster.name}" 1 หน่วย!`, '#6366f1', 1300);
              }
              setLog(`⏳ [อาเคมิ โฮมุระ] ทิ้ง "${discarded.name}" 1 ใบ -> ลดพลัง "${attackingMonster.name}" 1 หน่วย!`);
              if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(defender, discarded);
              renderGame();
              continueNormalAttackFlow();
            }
          }));
          discardChoices.push({
            label: '❌ ยกเลิก (ไม่ใช้สกิลโฮมุระ)',
            color: '#475569',
            onSelect: () => {
              defender.homuraUsedThisTurn = false;
              setLog('⏳ [อาเคมิ โฮมุระ] ยกเลิกการใช้สกิล');
              renderGame();
              continueNormalAttackFlow();
            }
          });
          showChoiceModal('⏳ อาเคมิ โฮมุระ: เลือกการ์ดที่จะทิ้ง', 'ทิ้งการ์ด 1 ใบเพื่อลดพลังตัวโจมตี 1 หน่วย:', discardChoices);
        }
      });
    }

    if (canUseLawOfCycles) {
      options.push({
        cardId: 'MD12',
        label: '🛡️ ร่าย "กฎแห่งวัฏจักร": สแตร์นยูนิทเรา 1 ใบ ได้รับเกราะไม่ออกจากสนาม 1 ครั้ง และดำเนินการต่อสู้/ป้องกัน!',
        color: '#ec4899',
        onSelect: () => {
          const spellCard = defender.hand.splice(md12InHandIdx, 1)[0];
          defender.spellQuota.reactionUsed += 1;
          resetCardStateForZoneChange(spellCard);
          defender.graveyard.push(spellCard);
          if (typeof showCardShowcaseBanner === 'function') {
            showCardShowcaseBanner(spellCard, 'ร่ายเวทรีแอค กฎแห่งวัฏจักร!', '🛡️ สแตร์นยูนิทเรา 1 ใบ ได้รับเกราะไม่ออกจากสนาม 1 ครั้ง!', '#ec4899', 1300);
          }

          const allyChoices = [];
          defender.board.forEach((m, s) => {
            if (m) {
              allyChoices.push({
                label: `🛡️ เลือก "${m.name}" (ช่อง ${s + 1})`,
                color: '#ec4899',
                card: m,
                cardId: m.id,
                onSelect: () => {
                  m.state = 'Stand';
                  m.protectedOnce = true;
                  setLog(`🛡️ [กฎแห่งวัฏจักร] สแตร์น "${m.name}" และได้รับเกราะป้องกันไม่ออกจากสนาม 1 ครั้งในเทิร์นนี้!`);
                  renderGame();
                  continueNormalAttackFlow();
                }
              });
            }
          });
          allyChoices.push({
            label: '❌ ยกเลิก (ไม่ร่ายกฎแห่งวัฏจักร)',
            color: '#475569',
            onSelect: () => {
              const gIdx = defender.graveyard.lastIndexOf(spellCard);
              if (gIdx !== -1) defender.graveyard.splice(gIdx, 1);
              defender.hand.splice(md12InHandIdx, 0, spellCard);
              defender.spellQuota.reactionUsed = Math.max(0, defender.spellQuota.reactionUsed - 1);
              setLog('🛡️ [กฎแห่งวัฏจักร] ยกเลิกการร่ายเวทมนตร์ -> คืนการ์ดกลับขึ้นมือ');
              renderGame();
              continueNormalAttackFlow();
            }
          });
          showChoiceModal('🛡️ กฎแห่งวัฏจักร: เลือกยูนิทเป้าหมาย', 'เลือกยูนิทฝั่งเราที่จะสแตร์นและได้รับเกราะป้องกัน 1 ครั้ง:', allyChoices);
        }
      });
    }

    if (canUseBarry) {
      options.push({
        cardId: 'KG09',
        label: '🐉 ร่าย "ไวเวอร์นการ์ด บาร์รี่": เปลี่ยนเป้าหมายการโจมตีไปที่ยูนิทหรือลีดเดอร์ของฝ่ายตรงข้าม!',
        color: '#ef4444',
        onSelect: () => {
          const spellCard = defender.hand.splice(kg09InHandIdx, 1)[0];
          defender.spellQuota.reactionUsed += 1;
          resetCardStateForZoneChange(spellCard);
          defender.graveyard.push(spellCard);
          if (typeof showCardShowcaseBanner === 'function') {
            showCardShowcaseBanner(spellCard, 'ร่ายเวทมนตร์ ไวเวอร์นการ์ด บาร์รี่!', '🐉 เปลี่ยนเป้าหมายการโจมตีไปที่ฝ่ายตรงข้าม!', '#ef4444', 1300);
          }

          const retargetChoices = [];
          attacker.board.forEach((m, s) => {
            if (m && s !== attackerSlot) {
              retargetChoices.push({
                label: `🎯 เปลี่ยนเป้าหมายไปที่ "${m.name}" (ช่อง ${s + 1})`,
                color: '#ef4444',
                card: m,
                cardId: m.id,
                onSelect: () => {
                  compareAndDestroyMonsters(attacker, attackerSlot, attacker, s, (msg) => {
                    setLog(`🐉 [บาร์รี่] เปลี่ยนเป้าหมายโจมตีไปที่ "${m.name}"! -> ${msg}`);
                    renderGame();
                    if (onCompleteCallback) onCompleteCallback();
                  });
                }
              });
            }
          });
          if (defender.hand.length > 0) {
            retargetChoices.push({
              label: '👑 เปลี่ยนเป้าหมายไปที่ Leader ของฝ่ายตรงข้าม (ต้องทิ้งการ์ดบนมือ 1 ใบ)',
              color: '#dc2626',
              onSelect: () => {
                const discardChoices = defender.hand.map((card, idx) => ({
                  label: `ทิ้ง "${card.name}"`,
                  color: '#dc2626',
                  card: card,
                  cardId: card.id,
                  onSelect: () => {
                    const discarded = defender.hand.splice(idx, 1)[0];
                    resetCardStateForZoneChange(discarded);
                    defender.graveyard.push(discarded);
                    attacker.leader.hp = Math.max(0, attacker.leader.hp - 1);
                    setLog(`🐉 [บาร์รี่] ทิ้ง "${discarded.name}" 1 ใบ -> เปลี่ยนเป้าหมายโจมตีใส่ Leader ของ ${attacker.name} โดยตรง (เหลือ ${attacker.leader.hp}/6)!`);
                    if (typeof checkLeaderDamagedTriggers === 'function') checkLeaderDamagedTriggers(attacker);
                    checkGameOver();
                    renderGame();
                    if (onCompleteCallback) onCompleteCallback();
                  }
                }));

                discardChoices.push({
                  label: '❌ ยกเลิก (กลับไปเลือกเป้าหมายใหม่)',
                  color: '#475569',
                  onSelect: () => {
                    showChoiceModal('🐉 ไวเวอร์นการ์ด บาร์รี่: เลือกเป้าหมายใหม่', 'เลือกเป้าหมายที่จะเปลี่ยนการโจมตีไปหา:', retargetChoices);
                  }
                });

                showChoiceModal('🐉 บาร์รี่: เลือกการ์ดที่จะทิ้ง', 'เลือกการ์ด 1 ใบที่จะทิ้งลงนรก:', discardChoices);
              }
            });
          }

          retargetChoices.push({
            label: '❌ ยกเลิก (ไม่ร่ายบาร์รี่)',
            color: '#475569',
            onSelect: () => {
              const gIdx = defender.graveyard.lastIndexOf(spellCard);
              if (gIdx !== -1) defender.graveyard.splice(gIdx, 1);
              defender.hand.splice(kg09InHandIdx, 0, spellCard);
              defender.spellQuota.reactionUsed = Math.max(0, defender.spellQuota.reactionUsed - 1);
              setLog('🐉 [บาร์รี่] ยกเลิกการร่ายเวทมนตร์ -> คืนการ์ดกลับขึ้นมือ');
              renderGame();
              continueNormalAttackFlow();
            }
          });

          showChoiceModal('🐉 ไวเวอร์นการ์ด บาร์รี่: เลือกเป้าหมายใหม่', 'เลือกเป้าหมายที่จะเปลี่ยนการโจมตีไปหา:', retargetChoices);
        }
      });
    }

    if (canUsePomPom) {
      options.push({
        cardId: 'RD10',
        label: '🚂 ร่าย "POM POM": ทิ้งการ์ด 1 ใบ ยกเลิกการโจมตี (ถ้าเป็นการ์ดเผ่ารางดาว ฟื้นฟู HP ลีดเดอร์ +1!)',
        color: '#ec4899',
        onSelect: () => {
          const curIdx = defender.hand.findIndex(c => c && c.id === 'RD10');
          if (curIdx === -1) {
            continueNormalAttackFlow();
            return;
          }
          const spellCard = defender.hand.splice(curIdx, 1)[0];
          defender.spellQuota.reactionUsed += 1;
          resetCardStateForZoneChange(spellCard);
          defender.graveyard.push(spellCard);
          triggerHimekoSpellBuff(defender);

          const discardChoices = defender.hand.map((card, idx) => ({
            label: `ทิ้ง "${card.name}" ${hasCardTribe(card, 'รางดาว') || card.id.startsWith('RD') ? '(🚂 เผ่ารางดาว -> ฟื้นฟู HP ลีดเดอร์ +1!)' : ''}`,
            color: '#ec4899',
            card: card,
            cardId: card.id,
            onSelect: () => {
              const discarded = defender.hand.splice(idx, 1)[0];
              resetCardStateForZoneChange(discarded);
              defender.graveyard.push(discarded);
              checkDiscardTriggers(defender, discarded);

              const isRD = hasCardTribe(discarded, 'รางดาว') || (discarded.id && discarded.id.startsWith('RD'));
              if (isRD) {
                const oldHp = defender.leader.hp;
                defender.leader.hp = Math.min(defender.leader.maxHp, defender.leader.hp + 1);
                showCardShowcaseBanner(spellCard, 'ร่ายเวท POM POM!', `🚂 ทิ้ง "${discarded.name}" (เผ่ารางดาว) -> ยกเลิกการโจมตี และฟื้นฟู HP ลีดเดอร์ +1!`, '#ec4899', 1300);
                setLog(`🚂 [POM POM] ทิ้ง "${discarded.name}" (เผ่ารางดาว) -> ยกเลิกการโจมตี และฟื้นฟู HP ลีดเดอร์ +1 (${oldHp} -> ${defender.leader.hp})!`);
              } else {
                showCardShowcaseBanner(spellCard, 'ร่ายเวท POM POM!', `🚂 ทิ้ง "${discarded.name}" -> ยกเลิกการโจมตี!`, '#ec4899', 1300);
                setLog(`🚂 [POM POM] ทิ้ง "${discarded.name}" -> ยกเลิกการโจมตีสำเร็จ!`);
              }
              renderGame();
              if (onCompleteCallback) onCompleteCallback();
            }
          }));

          discardChoices.push({
            label: '❌ ยกเลิก (ไม่ร่าย POM POM)',
            color: '#475569',
            onSelect: () => {
              const gIdx = defender.graveyard.lastIndexOf(spellCard);
              if (gIdx !== -1) defender.graveyard.splice(gIdx, 1);
              defender.hand.splice(curIdx, 0, spellCard);
              defender.spellQuota.reactionUsed = Math.max(0, defender.spellQuota.reactionUsed - 1);
              setLog('🚂 [POM POM] ยกเลิกการร่ายเวทมนตร์ -> คืนการ์ดกลับขึ้นมือ');
              renderGame();
              continueNormalAttackFlow();
            }
          });

          showChoiceModal('🚂 POM POM: เลือกการ์ดที่จะทิ้ง', 'เลือกการ์ดบนมือของคุณ 1 ใบเพื่อทิ้งลงนรก:', discardChoices);
        }
      });
    }

    if (canUseBookOfVile) {
      const curCard = defender.hand.find(c => c && (c.id === 'BT02_14' || c.id === 'BT03_05'));
      const spellName = curCard ? curCard.name : 'THE BOOK OF VILE DARKNESS';
      options.push({
        cardId: curCard ? curCard.id : 'BT02_14',
        label: `📖 ร่าย "${spellName}": เปลี่ยนเป้าหมายการโจมตีไปที่ยูนิทหรือลีดเดอร์ของฝ่ายตรงข้าม!`,
        color: '#dc2626',
        onSelect: () => {
          const curIdx = defender.hand.findIndex(c => c && (c.id === 'BT02_14' || c.id === 'BT03_05'));
          if (curIdx === -1) {
            continueNormalAttackFlow();
            return;
          }
          const spellCard = defender.hand.splice(curIdx, 1)[0];
          defender.spellQuota.reactionUsed += 1;
          resetCardStateForZoneChange(spellCard);
          defender.graveyard.push(spellCard);
          if (typeof showCardShowcaseBanner === 'function') {
            showCardShowcaseBanner(spellCard, `ร่ายเวทมนตร์ ${spellCard.name}!`, '📖 เปลี่ยนเป้าหมายการโจมตีไปที่ฝ่ายตรงข้าม!', '#dc2626', 1300);
          }

          const retargetChoices = [];
          attacker.board.forEach((m, s) => {
            if (m && s !== attackerSlot) {
              retargetChoices.push({
                label: `🎯 เปลี่ยนเป้าหมายไปที่ "${m.name}" (ช่อง ${s + 1})`,
                color: '#ef4444',
                card: m,
                cardId: m.id,
                onSelect: () => {
                  compareAndDestroyMonsters(attacker, attackerSlot, attacker, s, (msg) => {
                    setLog(`📖 [${spellCard.name}] เปลี่ยนเป้าหมายโจมตีไปที่ "${m.name}"! -> ${msg}`);
                    renderGame();
                    if (onCompleteCallback) onCompleteCallback();
                  });
                }
              });
            }
          });
          if (defender.hand.length > 0) {
            retargetChoices.push({
              label: '👑 เปลี่ยนเป้าหมายไปที่ Leader ของฝ่ายตรงข้าม (ต้องทิ้งการ์ดบนมือ 1 ใบ)',
              color: '#dc2626',
              onSelect: () => {
                const discardChoices = defender.hand.map((card, idx) => ({
                  label: `ทิ้ง "${card.name}"`,
                  color: '#dc2626',
                  card: card,
                  cardId: card.id,
                  onSelect: () => {
                    const discarded = defender.hand.splice(idx, 1)[0];
                    resetCardStateForZoneChange(discarded);
                    defender.graveyard.push(discarded);
                    attacker.leader.hp = Math.max(0, attacker.leader.hp - 1);
                    fxLeaderDamage(attacker);
                    setLog(`📖 [${spellCard.name}] ทิ้ง "${discarded.name}" 1 ใบ -> เปลี่ยนเป้าหมายโจมตีใส่ Leader ของ ${attacker.name} โดยตรง (เหลือ ${attacker.leader.hp}/6)!`);
                    if (typeof checkLeaderDamagedTriggers === 'function') checkLeaderDamagedTriggers(attacker);
                    checkGameOver();
                    renderGame();
                    if (onCompleteCallback) onCompleteCallback();
                  }
                }));

                discardChoices.push({
                  label: '❌ ยกเลิก (กลับไปเลือกเป้าหมายใหม่)',
                  color: '#475569',
                  onSelect: () => {
                    showChoiceModal(`📖 ${spellCard.name}: เลือกเป้าหมายใหม่`, 'เลือกเป้าหมายที่จะเปลี่ยนการโจมตีไปหา:', retargetChoices);
                  }
                });

                showChoiceModal(`📖 ${spellCard.name}: เลือกการ์ดที่จะทิ้ง`, 'เลือกการ์ด 1 ใบที่จะทิ้งลงนรก:', discardChoices);
              }
            });
          }

          retargetChoices.push({
            label: `❌ ยกเลิก (ไม่ร่าย ${spellCard.name})`,
            color: '#475569',
            onSelect: () => {
              const gIdx = defender.graveyard.lastIndexOf(spellCard);
              if (gIdx !== -1) defender.graveyard.splice(gIdx, 1);
              defender.hand.splice(curIdx, 0, spellCard);
              defender.spellQuota.reactionUsed = Math.max(0, defender.spellQuota.reactionUsed - 1);
              setLog(`📖 [${spellCard.name}] ยกเลิกการร่ายเวทมนตร์ -> คืนการ์ดกลับขึ้นมือ`);
              renderGame();
              continueNormalAttackFlow();
            }
          });

          showChoiceModal(`📖 ${spellCard.name}: เลือกเป้าหมายใหม่`, 'เลือกเป้าหมายที่จะเปลี่ยนการโจมตีไปหา:', retargetChoices);
        }
      });
    }

    if (canUseOjiJit) {
      options.push({
        cardId: 'BT03_02',
        label: `⚡ สั่งใช้งานจากนรก: "โอจิจิต" (1 เกม): ทำลาย "${attackingMonster.name}", ยกเลิกการโจมตี และอัญเชิญโอจิจิตลงสนาม!`,
        color: '#eab308',
        onSelect: () => {
          defender.bt03_02UsedThisGame = true;
          const gIdx = defender.graveyard.findIndex(c => c && c.id === 'BT03_02');
          if (gIdx === -1) {
            continueNormalAttackFlow();
            return;
          }
          const ojiCard = defender.graveyard.splice(gIdx, 1)[0];
          resetCardStateForZoneChange(ojiCard);
          ojiCard.state = 'Stand';
          const emptySlot = defender.board.findIndex(m => m === null);
          if (emptySlot !== -1) {
            defender.board[emptySlot] = ojiCard;
          }
          showCardShowcaseBanner(ojiCard, 'สั่งใช้งานจากนรก: โอจิจิต!', `⚡ ทำลาย "${attackingMonster.name}" และอัญเชิญลงสนาม!`, '#eab308', 1300);
          setLog(`⚡ [${defender.name}] สั่งใช้งาน "โอจิจิต" จากนรก (1 เกม)! ทำลาย "${attackingMonster.name}", ยกเลิกการโจมตี และอัญเชิญ "โอจิจิต" ลงสนามสำเร็จ!`);
          destroyBoardMonster(attacker, attackerSlot, false, true);
          if (typeof notifyUnitCalledFromGrave === 'function') {
            notifyUnitCalledFromGrave(ojiCard, defender);
          }
          renderGame();
          if (onCompleteCallback) onCompleteCallback();
        }
      });
    }

    if (canUseDivineLight) {
      options.push({
        cardId: 'KL11',
        label: '🕯️ ร่าย "DIVINE LIGHT": ทิ้งการ์ด 1 ใบเพื่อยกเลิกการโจมตี (ถ้าเป็น ENTITY อีกฝ่ายเสีย 1 HP)',
        color: '#dc2626',
        onSelect: () => {
          const curIdx = defender.hand.findIndex(c => c && c.id === 'KL11');
          if (curIdx === -1) {
            continueNormalAttackFlow();
            return;
          }
          const spellCard = defender.hand.splice(curIdx, 1)[0];
          defender.spellQuota.reactionUsed += 1;
          resetCardStateForZoneChange(spellCard);
          defender.graveyard.push(spellCard);

          const discardChoices = defender.hand.map((c, hIdx) => {
            const isEntity = hasCardTribe(c, 'ENTITY') || c.tribe === 'ENTITY' || /^KL/i.test(c.id) || /^BT02_(09|1[0-5])$/.test(c.id);
            return {
              label: `ทิ้ง "${c.name}"${isEntity ? ' [เผ่า ENTITY - ลีดเดอร์อีกฝ่ายเสีย 1 HP]' : ''}`,
              color: '#dc2626',
              onSelect: () => {
                const discarded = defender.hand.splice(hIdx, 1)[0];
                resetCardStateForZoneChange(discarded);
                defender.graveyard.push(discarded);
                checkDiscardTriggers(defender, discarded);

                showCardShowcaseBanner(spellCard, 'ร่าย DIVINE LIGHT!', '🕯️ ยกเลิกการโจมตี!', '#dc2626', 1300);
                setLog(`🕯️ [DIVINE LIGHT] ทิ้ง "${discarded.name}" -> ยกเลิกการโจมตีของ "${attackingMonster.name}" สำเร็จ!`);

                if (isEntity) {
                  applyLeaderEffectDamage(attacker, 1, `🕯️ [DIVINE LIGHT] การ์ดที่ถูกทิ้งเป็นเผ่า ENTITY -> ลีดเดอร์ของ ${attacker.name} เสียพลังชีวิต 1 หน่วย!`);
                }
                renderGame();
                if (onCompleteCallback) onCompleteCallback();
              }
            };
          });

          discardChoices.push({
            label: '❌ ยกเลิก (ไม่ร่าย DIVINE LIGHT)',
            color: '#475569',
            onSelect: () => {
              const gIdx = defender.graveyard.lastIndexOf(spellCard);
              if (gIdx !== -1) defender.graveyard.splice(gIdx, 1);
              defender.hand.splice(curIdx, 0, spellCard);
              defender.spellQuota.reactionUsed = Math.max(0, defender.spellQuota.reactionUsed - 1);
              setLog('🕯️ [DIVINE LIGHT] ยกเลิกการร่ายเวทมนตร์ -> คืนการ์ดกลับขึ้นมือ');
              renderGame();
              continueNormalAttackFlow();
            }
          });

          showChoiceModal('🕯️ DIVINE LIGHT: เลือกการ์ดที่จะทิ้ง', 'เลือกการ์ด 1 ใบจากบนมือเพื่อทิ้งและยกเลิกการโจมตี:', discardChoices);
        }
      });
    }

    options.push({
      label: 'ไม่ใช้ (ดำเนินการป้องกันตามปกติ)',
      color: '#475569',
      onSelect: () => continueNormalAttackFlow()
    });

    showChoiceModal(
      '⚡ ฝ่ายตรงข้ามประกาศโจมตี!',
      `"${attackingMonster.name}" กำลังโจมตีเข้ามา! คุณต้องการเปิดใช้ความสามารถการ์ดของคุณเพื่อตอบโต้หรือไม่?`,
      options
    );
    return;
  }

  continueNormalAttackFlow();
}

function checkLeaderDamagedTriggers(damagedContestant) {
  if (!damagedContestant || !damagedContestant.graveyard) return;

  // 🐉 ดราโกนิค โอเวอร์ลอร์ด The end (KG02): สั่งใช้งานในนรก/1 เทิร์น: เมื่อลีดเดอร์สูญเสียพลังชีวิต สามารถอัญเชิญยูนิทนี้ลงบนสนามได้
  const theEndIdx = damagedContestant.graveyard.findIndex(c => c && c.id === 'KG02');
  if (theEndIdx !== -1 && !damagedContestant.theEndRevivedThisTurn && !isGraveyardSkillLockedByOpponent(damagedContestant)) {
    const isPvpRemoteDamaged = (typeof pvpState !== 'undefined' && pvpState.isMultiplayer && pvpState.conn && pvpState.conn.open && damagedContestant !== gameState.player);
    if (isPvpRemoteDamaged) {
      requestPvpChoice(
        '🔥 สั่งใช้งานในนรก: ดราโกนิค โอเวอร์ลอร์ด The end',
        'ลีดเดอร์ของคุณสูญเสียพลังชีวิต!\nต้องการสั่งใช้งาน "The End" จากนรก เพื่ออัญเชิญลงบนสนาม (1 ครั้ง/เทิร์น) หรือไม่?',
        [
          { label: '🔥 สั่งใช้งาน: อัญเชิญ "The End" ลงสนาม!', color: '#ef4444' },
          { label: 'ไม่ใช้ (เก็บไว้ในนรกก่อน)', color: '#475569' }
        ],
        (optIdx) => {
          if (optIdx !== 0) {
            renderGame();
            return;
          }
          const curIdx = damagedContestant.graveyard.findIndex(c => c && c.id === 'KG02');
          if (curIdx === -1 || damagedContestant.theEndRevivedThisTurn) return;
          const emptySlot = damagedContestant.board.findIndex(m => m === null);
          if (emptySlot !== -1) {
            damagedContestant.theEndRevivedThisTurn = true;
            const theEnd = damagedContestant.graveyard.splice(curIdx, 1)[0];
            resetCardStateForZoneChange(theEnd);
            theEnd.state = 'Stand';
            damagedContestant.board[emptySlot] = theEnd;
            setLog(`🔥 [The End - ในนรก] ฝ่ายตรง้ามอัญเชิญ "ดราโกนิค โอเวอร์ลอร์ด The end" ลงช่องที่ ${emptySlot + 1} สำเร็จ!`);
            renderGame();
          } else {
            const slotOpts = damagedContestant.board.map((m, sIdx) => ({
              label: `💀 วางทับ "${m ? m.name : 'ช่องที่ ' + (sIdx + 1)}" (ช่อง ${sIdx + 1})`,
              color: '#ef4444'
            }));
            requestPvpChoice(
              '🔥 สนามเต็ม 3 ช่อง: เลือกช่องที่จะวาง "The End" ทับ',
              'เลือกช่องบนสนามของคุณ 1 ช่องเพื่อวาง "ดราโกนิค โอเวอร์ลอร์ด The end" ทับ:',
              slotOpts,
              (slotChoice) => {
                const idx2 = damagedContestant.graveyard.findIndex(c => c && c.id === 'KG02');
                if (idx2 === -1 || damagedContestant.theEndRevivedThisTurn) return;
                const targetS = (slotChoice >= 0 && slotChoice < 3) ? slotChoice : 0;
                damagedContestant.theEndRevivedThisTurn = true;
                const theEnd = damagedContestant.graveyard.splice(idx2, 1)[0];
                resetCardStateForZoneChange(theEnd);
                theEnd.state = 'Stand';
                if (damagedContestant.board[targetS]) sendOverwrittenMonsterToGrave(damagedContestant, targetS);
                damagedContestant.board[targetS] = theEnd;
                setLog(`🔥 [The End - ในนรก] ฝ่ายตรง้ามอัญเชิญ "The End" ลงช่องที่ ${targetS + 1}!`);
                renderGame();
              }
            );
          }
        }
      );
    } else if (damagedContestant !== gameState.player) {
      if (aiConfig.difficulty !== 'EASY') {
        const emptySlot = damagedContestant.board.findIndex(m => m === null);
        if (emptySlot !== -1) {
          damagedContestant.theEndRevivedThisTurn = true;
          const theEnd = damagedContestant.graveyard.splice(theEndIdx, 1)[0];
          resetCardStateForZoneChange(theEnd);
          theEnd.state = 'Stand';
          damagedContestant.board[emptySlot] = theEnd;
          showCardShowcaseBanner(theEnd, 'AI ใช้สกิล The End จากนรก!', '🔥 ลีดเดอร์เสีย HP -> อัญเชิญ The End ลงสนาม!', '#ef4444', 1100);
          setLog(`🔥 [AI The End - ในนรก] ลีดเดอร์สูญเสียพลังชีวิต -> อัญเชิญ "ดราโกนิค โอเวอร์ลอร์ด The end" ลงสนามช่องที่ ${emptySlot + 1}!`);
          renderGame();
        } else {
          const ovSlot = (typeof pickBestAIOverwriteSlot === 'function') ? pickBestAIOverwriteSlot(damagedContestant) : 0;
          damagedContestant.theEndRevivedThisTurn = true;
          const theEnd = damagedContestant.graveyard.splice(theEndIdx, 1)[0];
          resetCardStateForZoneChange(theEnd);
          theEnd.state = 'Stand';
          const overwritten = sendOverwrittenMonsterToGrave(damagedContestant, ovSlot);
          damagedContestant.board[ovSlot] = theEnd;
          showCardShowcaseBanner(theEnd, 'AI ใช้สกิล The End จากนรก!', `🔥 ลีดเดอร์เสีย HP -> อัญเชิญ The End วางทับ "${overwritten.name}"!`, '#ef4444', 1100);
          setLog(`🔥 [AI The End - ในนรก] ลีดเดอร์สูญเสียพลังชีวิต -> อัญเชิญ "ดราโกนิค โอเวอร์ลอร์ด The end" วางทับ "${overwritten.name}"!`);
          renderGame();
        }
      }
    } else {
      const theEndCard = damagedContestant.graveyard[theEndIdx];
      showChoiceModal(
        '🔥 สั่งใช้งานในนรก: ดราโกนิค โอเวอร์ลอร์ด The end',
        'ลีดเดอร์ของคุณสูญเสียพลังชีวิต!\nต้องการสั่งใช้งาน "The End" จากนรก เพื่ออัญเชิญลงบนสนาม (1 ครั้ง/เทิร์น) หรือไม่?',
        [
          {
            label: '🔥 สั่งใช้งาน: อัญเชิญ "The End" ลงสนาม!',
            color: '#ef4444',
            card: theEndCard,
            cardId: 'KG02',
            onSelect: () => {
              const curIdx = damagedContestant.graveyard.findIndex(c => c && c.id === 'KG02');
              if (curIdx === -1 || damagedContestant.theEndRevivedThisTurn) return;
              const emptySlot = damagedContestant.board.findIndex(m => m === null);
              if (emptySlot !== -1) {
                damagedContestant.theEndRevivedThisTurn = true;
                const theEnd = damagedContestant.graveyard.splice(curIdx, 1)[0];
                resetCardStateForZoneChange(theEnd);
                theEnd.state = 'Stand';
                damagedContestant.board[emptySlot] = theEnd;
                setLog(`🔥 [The End - ในนรก] อัญเชิญ "ดราโกนิค โอเวอร์ลอร์ด The end" ลงช่องที่ ${emptySlot + 1} สำเร็จ!`);
                renderGame();
              } else {
                const replaceChoices = damagedContestant.board.map((m, sIdx) => ({
                  label: `💀 วางทับ "${m ? m.name : 'ช่องที่ ' + (sIdx + 1)}" (ช่อง ${sIdx + 1})`,
                  color: '#ef4444',
                  onSelect: () => {
                    const idx2 = damagedContestant.graveyard.findIndex(c => c && c.id === 'KG02');
                    if (idx2 === -1 || damagedContestant.theEndRevivedThisTurn) return;
                    damagedContestant.theEndRevivedThisTurn = true;
                    const theEnd = damagedContestant.graveyard.splice(idx2, 1)[0];
                    resetCardStateForZoneChange(theEnd);
                    theEnd.state = 'Stand';
                    if (damagedContestant.board[sIdx]) sendOverwrittenMonsterToGrave(damagedContestant, sIdx);
                    damagedContestant.board[sIdx] = theEnd;
                    setLog(`🔥 [The End - ในนรก] อัญเชิญ "ดราโกนิค โอเวอร์ลอร์ด The end" ลงช่องที่ ${sIdx + 1} สำเร็จ!`);
                    renderGame();
                  }
                }));
                replaceChoices.push({
                  label: 'ยกเลิก (เก็บไว้ในนรกก่อน)',
                  color: '#475569',
                  onSelect: () => renderGame()
                });
                showChoiceModal(
                  '🔥 สนามเต็ม 3 ช่อง: เลือกช่องที่จะวาง "The End" ทับ',
                  'เลือกยูนิทบนสนามของคุณ 1 ตัวเพื่อส่งลงนรก แล้วอัญเชิญ "The End" ลงแทนที่:',
                  replaceChoices
                );
              }
            }
          },
          {
            label: 'ไม่ใช้ (เก็บไว้ในนรกก่อน)',
            color: '#475569',
            onSelect: () => renderGame()
          }
        ],
        { previewCards: theEndCard ? [theEndCard] : [] }
      );
    }
  }

  // 🛡️ อัศวินแห่งความจริง กอร์ดอน (RP07): สั่งใช้งานในนรก / 1 เกม: เมื่อลีดเดอร์สูญเสียพลังชีวิต สามารถอัญเชิญยูนิทนี้ลงบนสนามฝั่งเรา และฟื้นฟูพลังชีวิตลีดเดอร์ 1 หน่วย
  const rp07Idx = damagedContestant.graveyard.findIndex(c => c && c.id === 'RP07');
  if (rp07Idx !== -1 && !damagedContestant.rp07RevivedThisGame) {
    if (isGraveyardSkillLockedByOpponent(damagedContestant)) {
      setLog('🔒 ไม่สามารถสั่งใช้งานกอร์ดอนจากนรกได้ (ฝ่ายตรงข้ามมี บลาสเตอร์ เบลด และมือมากกว่า)!');
    } else {
      const isPvpRemoteDamaged = (typeof pvpState !== 'undefined' && pvpState.isMultiplayer && pvpState.conn && pvpState.conn.open && damagedContestant !== gameState.player);
      if (isPvpRemoteDamaged) {
        requestPvpChoice(
          '🛡️ สั่งใช้งานในนรก: อัศวินแห่งความจริง กอร์ดอน',
          'ลีดเดอร์ของคุณสูญเสียพลังชีวิต!\nต้องการสั่งใช้งาน "กอร์ดอน" จากนรก เพื่ออัญเชิญลงสนาม และฮีลเลือด 1 หน่วย (1 ครั้ง/เกม) หรือไม่?',
          [
            { label: '🛡️ สั่งใช้งาน: อัญเชิญ "กอร์ดอน" + ฮีล 1 HP', color: '#2563eb' },
            { label: 'ไม่ใช้ (เก็บไว้ในนรกก่อน)', color: '#475569' }
          ],
          (optIdx) => {
            if (optIdx !== 0) {
              renderGame();
              return;
            }
            const curIdx = damagedContestant.graveyard.findIndex(c => c && c.id === 'RP07');
            if (curIdx === -1 || damagedContestant.rp07RevivedThisGame) return;
            const emptySlot = damagedContestant.board.findIndex(m => m === null);
            if (emptySlot !== -1) {
              damagedContestant.rp07RevivedThisGame = true;
              const gordon = damagedContestant.graveyard.splice(curIdx, 1)[0];
              resetCardStateForZoneChange(gordon);
              gordon.state = 'Stand';
              damagedContestant.board[emptySlot] = gordon;
              damagedContestant.leader.hp = Math.min(6, damagedContestant.leader.hp + 1);
              setLog(`🛡️ [กอร์ดอน - ในนรก] ฝ่ายตรงข้ามอัญเชิญ "กอร์ดอน" ลงช่องที่ ${emptySlot + 1} และฟื้นฟูเลือด 1 หน่วย (เหลือ ${damagedContestant.leader.hp}/6)!`);
              renderGame();
            } else {
              const slotOpts = damagedContestant.board.map((m, sIdx) => ({
                label: `💀 วางทับ "${m ? m.name : 'ช่องที่ ' + (sIdx + 1)}" (ช่อง ${sIdx + 1})`,
                color: '#2563eb'
              }));
              requestPvpChoice(
                '🛡️ สนามเต็ม 3 ช่อง: เลือกช่องที่จะวาง "กอร์ดอน" ทับ',
                'เลือกช่องบนสนามของคุณ 1 ช่องเพื่อวาง "กอร์ดอน" ทับ:',
                slotOpts,
                (slotChoice) => {
                  const idx2 = damagedContestant.graveyard.findIndex(c => c && c.id === 'RP07');
                  if (idx2 === -1 || damagedContestant.rp07RevivedThisGame) return;
                  const targetS = (slotChoice >= 0 && slotChoice < 3) ? slotChoice : 0;
                  damagedContestant.rp07RevivedThisGame = true;
                  const gordon = damagedContestant.graveyard.splice(idx2, 1)[0];
                  resetCardStateForZoneChange(gordon);
                  gordon.state = 'Stand';
                  if (damagedContestant.board[targetS]) sendOverwrittenMonsterToGrave(damagedContestant, targetS);
                  damagedContestant.board[targetS] = gordon;
                  damagedContestant.leader.hp = Math.min(6, damagedContestant.leader.hp + 1);
                  setLog(`🛡️ [กอร์ดอน - ในนรก] ฝ่ายตรงข้ามอัญเชิญ "กอร์ดอน" ลงช่องที่ ${targetS + 1} และฟื้นฟูเลือด 1 หน่วย (เหลือ ${damagedContestant.leader.hp}/6)!`);
                  renderGame();
                }
              );
            }
          }
        );
      } else if (damagedContestant !== gameState.player) {
        if (aiConfig.difficulty !== 'EASY') {
          const emptySlot = damagedContestant.board.findIndex(m => m === null);
          if (emptySlot !== -1) {
            damagedContestant.rp07RevivedThisGame = true;
            const gordon = damagedContestant.graveyard.splice(rp07Idx, 1)[0];
            resetCardStateForZoneChange(gordon);
            gordon.state = 'Stand';
            damagedContestant.board[emptySlot] = gordon;
            damagedContestant.leader.hp = Math.min(6, damagedContestant.leader.hp + 1);
            showCardShowcaseBanner(gordon, 'AI ใช้สกิลกอร์ดอนจากนรก!', '🛡️ ลีดเดอร์เสีย HP -> อัญเชิญกอร์ดอน & ฮีล 1 HP!', '#2563eb', 1200);
            setLog(`🛡️ [AI กอร์ดอน - ในนรก] ลีดเดอร์สูญเสีย HP -> อัญเชิญ "อัศวินแห่งความจริง กอร์ดอน" ลงช่องที่ ${emptySlot + 1} และฟื้นฟู 1 HP (เหลือ ${damagedContestant.leader.hp}/6)!`);
            renderGame();
          } else {
            const ovSlot = (typeof pickBestAIOverwriteSlot === 'function') ? pickBestAIOverwriteSlot(damagedContestant) : 0;
            damagedContestant.rp07RevivedThisGame = true;
            const gordon = damagedContestant.graveyard.splice(rp07Idx, 1)[0];
            resetCardStateForZoneChange(gordon);
            gordon.state = 'Stand';
            const overwritten = sendOverwrittenMonsterToGrave(damagedContestant, ovSlot);
            damagedContestant.board[ovSlot] = gordon;
            damagedContestant.leader.hp = Math.min(6, damagedContestant.leader.hp + 1);
            showCardShowcaseBanner(gordon, 'AI ใช้สกิลกอร์ดอนจากนรก!', `🛡️ ลีดเดอร์เสีย HP -> อัญเชิญกอร์ดอน วางทับ "${overwritten.name}" & ฮีล 1 HP!`, '#2563eb', 1200);
            setLog(`🛡️ [AI กอร์ดอน - ในนรก] ลีดเดอร์สูญเสีย HP -> อัญเชิญ "อัศวินแห่งความจริง กอร์ดอน" วางทับ "${overwritten.name}" และฟื้นฟู 1 HP (เหลือ ${damagedContestant.leader.hp}/6)!`);
            renderGame();
          }
        }
      } else {
        const gordonCard = damagedContestant.graveyard[rp07Idx];
        showChoiceModal(
          '🛡️ สั่งใช้งานในนรก: อัศวินแห่งความจริง กอร์ดอน',
          'ลีดเดอร์ของคุณสูญเสียพลังชีวิต!\nต้องการสั่งใช้งาน "กอร์ดอน" จากนรก เพื่ออัญเชิญลงสนาม และฟื้นฟูพลังชีวิต 1 หน่วย (1 ครั้ง/เกม) หรือไม่?',
          [
            {
              label: '🛡️ สั่งใช้งาน: อัญเชิญ "กอร์ดอน" + ฮีล 1 HP!',
              color: '#2563eb',
              card: gordonCard,
              cardId: 'RP07',
              onSelect: () => {
                const curIdx = damagedContestant.graveyard.findIndex(c => c && c.id === 'RP07');
                if (curIdx === -1 || damagedContestant.rp07RevivedThisGame) return;
                const emptySlot = damagedContestant.board.findIndex(m => m === null);
                if (emptySlot !== -1) {
                  damagedContestant.rp07RevivedThisGame = true;
                  const gordon = damagedContestant.graveyard.splice(curIdx, 1)[0];
                  resetCardStateForZoneChange(gordon);
                  gordon.state = 'Stand';
                  damagedContestant.board[emptySlot] = gordon;
                  damagedContestant.leader.hp = Math.min(6, damagedContestant.leader.hp + 1);
                  setLog(`🛡️ [กอร์ดอน - ในนรก] อัญเชิญ "อัศวินแห่งความจริง กอร์ดอน" ลงช่องที่ ${emptySlot + 1} และฟื้นฟู 1 HP (เหลือ ${damagedContestant.leader.hp}/6)!`);
                  renderGame();
                } else {
                  const replaceChoices = damagedContestant.board.map((m, sIdx) => ({
                    label: `💀 วางทับ "${m ? m.name : 'ช่องที่ ' + (sIdx + 1)}" (ช่อง ${sIdx + 1})`,
                    color: '#2563eb',
                    onSelect: () => {
                      const idx2 = damagedContestant.graveyard.findIndex(c => c && c.id === 'RP07');
                      if (idx2 === -1 || damagedContestant.rp07RevivedThisGame) return;
                      damagedContestant.rp07RevivedThisGame = true;
                      const gordon = damagedContestant.graveyard.splice(idx2, 1)[0];
                      resetCardStateForZoneChange(gordon);
                      gordon.state = 'Stand';
                      if (damagedContestant.board[sIdx]) sendOverwrittenMonsterToGrave(damagedContestant, sIdx);
                      damagedContestant.board[sIdx] = gordon;
                      damagedContestant.leader.hp = Math.min(6, damagedContestant.leader.hp + 1);
                      setLog(`🛡️ [กอร์ดอน - ในนรก] อัญเชิญ "อัศวินแห่งความจริง กอร์ดอน" วางทับช่องที่ ${sIdx + 1} และฟื้นฟู 1 HP (เหลือ ${damagedContestant.leader.hp}/6)!`);
                      renderGame();
                    }
                  }));
                  replaceChoices.push({
                    label: 'ยกเลิก (เก็บไว้ในนรกก่อน)',
                    color: '#475569',
                    onSelect: () => renderGame()
                  });
                  showChoiceModal(
                    '🛡️ สนามเต็ม 3 ช่อง: เลือกช่องที่จะวาง "กอร์ดอน" ทับ',
                    'เลือกยูนิทบนสนามของคุณ 1 ตัวเพื่อส่งลงนรก แล้วอัญเชิญ "กอร์ดอน" ลงแทนที่:',
                    replaceChoices
                  );
                }
              }
            },
            {
              label: 'ไม่ใช้ (เก็บไว้ในนรกก่อน)',
              color: '#475569',
              onSelect: () => renderGame()
            }
          ],
          { previewCards: gordonCard ? [gordonCard] : [] }
        );
      }
    }
  }

  // 💀 เด็คคิลเลอร์ (ENTITY): THE XENOMORPH (KL07), THE EXECUTIONER (KL08), THE SLASHER (KL02) ฟื้นจากนรกเมื่อลีดเดอร์เสีย HP
  checkEntityGraveReviveOnLeaderDamage(damagedContestant);
}

function checkWhenLeaderAttacked(attacker, defender, attackerSlot, onCompleteCallback) {
  const attackingMonster = attacker.board[attackerSlot];
  if (!attackingMonster) {
    if (onCompleteCallback) onCompleteCallback();
    return;
  }

  const isLocalDefender = (defender === gameState.player);

  const canUseAllForJit = defender.leader.hp <= 2
    && !defender.allForJitUsed
    && defender.graveyard.some(c => c.id === 'M04');

  const canUseAllJit = defender.hand.some(c => c.id === 'M03')
    && defender.board.some(m => m === null);

  if (!isLocalDefender) {
    if (canUseAllForJit) {
      const m04Card = defender.graveyard.find(c => c && c.id === 'M04');
      checkSparkconCancelBeforeAction(defender, m04Card, () => {
        resolveAllForJitTrigger(attacker, defender, attackerSlot, onCompleteCallback);
      }, () => {
        defender.allForJitUsed = true;
        proceedToStandardIntercept(attacker, defender, attackerSlot, onCompleteCallback);
      });
      return;
    }
    if (canUseAllJit) {
      const m03Card = defender.hand.find(c => c && c.id === 'M03');
      checkSparkconCancelBeforeAction(defender, m03Card, () => {
        resolveAllJitFromHand(attacker, defender, attackerSlot, onCompleteCallback);
      }, () => {
        proceedToStandardIntercept(attacker, defender, attackerSlot, onCompleteCallback);
      });
      return;
    }
    proceedToStandardIntercept(attacker, defender, attackerSlot, onCompleteCallback);
    return;
  }

  if (canUseAllForJit || canUseAllJit) {
    const options = [];
    if (canUseAllForJit) {
      const m04Card = defender.graveyard.find(c => c && c.id === 'M04');
      options.push({
        cardId: 'M04',
        label: '💀 สั่งใช้ "ออลฟอจิต" จากนรก (1 ครั้ง/เกม: ล้างกระดานทุกฝ่ายและอัญเชิญออลฟอจิตลงสนาม!)',
        color: '#dc2626',
        onSelect: () => {
          checkSparkconCancelBeforeAction(defender, m04Card, () => {
            resolveAllForJitTrigger(attacker, defender, attackerSlot, onCompleteCallback);
          }, () => {
            defender.allForJitUsed = true;
            proceedToStandardIntercept(attacker, defender, attackerSlot, onCompleteCallback);
          });
        }
      });
    }
    if (canUseAllJit) {
      const m03Card = defender.hand.find(c => c && c.id === 'M03');
      options.push({
        cardId: 'M03',
        label: '🛡️ สั่งใช้ "ออลจิต" จากบนมือ (อัญเชิญลงสนามและเปลี่ยนเป้าหมายโจมตีมาที่ออลจิต)',
        color: '#0284c7',
        onSelect: () => {
          checkSparkconCancelBeforeAction(defender, m03Card, () => {
            resolveAllJitFromHand(attacker, defender, attackerSlot, onCompleteCallback);
          }, () => {
            proceedToStandardIntercept(attacker, defender, attackerSlot, onCompleteCallback);
          });
        }
      });
    }
    options.push({
      label: 'ไม่ใช้ความสามารถพิเศษ (ไปสู่ขั้นตอนเลือก Intercept ตามปกติ)',
      color: '#475569',
      onSelect: () => proceedToStandardIntercept(attacker, defender, attackerSlot, onCompleteCallback)
    });

    showChoiceModal(
      '⚠️ ลีดเดอร์ของคุณกำลังถูกโจมตี!',
      `"${attackingMonster.name}" (Power ${getEffectivePower(attackingMonster, attacker)}) กำลังโจมตีลีดเดอร์ของคุณ! ต้องการสั่งใช้ความสามารถการ์ดของคุณหรือไม่?`,
      options
    );
    return;
  }

  proceedToStandardIntercept(attacker, defender, attackerSlot, onCompleteCallback);
}

function resolveAllForJitTrigger(attacker, defender, attackerSlot, onCompleteCallback) {
  const idx = defender.graveyard.findIndex(c => c.id === 'M04');
  if (idx === -1) {
    proceedToStandardIntercept(attacker, defender, attackerSlot, onCompleteCallback);
    return;
  }

  defender.allForJitUsed = true;
  const allForJitCard = defender.graveyard.splice(idx, 1)[0];
  resetCardStateForZoneChange(allForJitCard);
  allForJitCard.state = 'Stand';

  showCardShowcaseBanner(allForJitCard, `${defender.name} ปลุกออลฟอจิตจากนรก!`, '💀 ทำลายยูนิตทุกใบบนสนามและอัญเชิญลงสนาม!', '#dc2626', 1300);

  for (let i = 0; i < 3; i++) {
    if (defender.board[i]) destroyBoardMonster(defender, i, false, true);
    if (attacker.board[i]) destroyBoardMonster(attacker, i, false, true);
  }

  const emptySlot = defender.board.findIndex(m => m === null);
  if (emptySlot !== -1) {
    defender.board[emptySlot] = allForJitCard;
  }

  setLog(`💀 [${defender.name}] สั่งใช้งาน "ออลฟอจิต" จากนรก! ทำลายการ์ดบนสนามและอัญเชิญ "ออลฟอจิต" (Power 3) ลงสู่สนามสำเร็จ!`);
  renderGame();
  checkGameOver();
  if (onCompleteCallback) onCompleteCallback();
}

function resolveAllJitFromHand(attacker, defender, attackerSlot, onCompleteCallback) {
  const handIdx = defender.hand.findIndex(c => c.id === 'M03');
  const emptySlot = defender.board.findIndex(m => m === null);
  if (handIdx === -1 || emptySlot === -1) {
    proceedToStandardIntercept(attacker, defender, attackerSlot, onCompleteCallback);
    return;
  }

  const allJitCard = defender.hand.splice(handIdx, 1)[0];
  resetCardStateForZoneChange(allJitCard);
  allJitCard.state = 'Stand';
  defender.board[emptySlot] = allJitCard;

  showCardShowcaseBanner(allJitCard, `${defender.name} ส่งออลจิตโดดบัง!`, '🛡️ อัญเชิญจากมือลงมารับการโจมตีแทน Leader!', '#0284c7', 1100);

  compareAndDestroyMonsters(attacker, attackerSlot, defender, emptySlot, (combatMsg) => {
    setLog(`🛡️ [${defender.name}] อัญเชิญ "ออลจิต" จากบนมือลงสนามและเปลี่ยนเป้าหมายการโจมตีมาที่ตัวเอง! -> ${combatMsg}`);
    renderGame();
    checkGameOver();
    if (onCompleteCallback) onCompleteCallback();
  });
}

function applyInterceptSkillAndBattle(attacker, attackerSlot, defender, chosenSlot, onBattleDone) {
  const blocker = defender.board[chosenSlot];
  if (!blocker) {
    if (onBattleDone) onBattleDone('');
    return;
  }

  blocker.state = 'Rest';
  const hasStandOnSurvive = (Array.isArray(blocker.effects) && blocker.effects.some(e => e.trigger === 'ON_INTERCEPT' && e.standOnSurvive))
    || blocker.id === 'KG07';

  EffectEngine.triggerCardEffects(blocker, 'ON_INTERCEPT', {
    caster: defender,
    opponent: attacker,
    sourceCard: blocker,
    sourceSlot: chosenSlot,
    isAI: defender !== gameState.player
  }, () => {
    compareAndDestroyMonsters(attacker, attackerSlot, defender, chosenSlot, (msg) => {
      let extraStandMsg = '';
      if (hasStandOnSurvive && defender.board[chosenSlot] && defender.board[chosenSlot].uid === blocker.uid) {
        blocker.state = 'Stand';
        extraStandMsg = ` (🛡️ "${blocker.name}" ป้องกันสำเร็จและลุกขึ้น Stand!)`;
      }
      if (onBattleDone) onBattleDone(msg + extraStandMsg);
    });
  });
}

function proceedToStandardIntercept(attacker, defender, attackerSlot, onCompleteCallback) {
  const attackingMonster = attacker.board[attackerSlot];
  if (!attackingMonster) {
    if (onCompleteCallback) onCompleteCallback();
    return;
  }

  const isLocalDefender = (defender === gameState.player);

  const standBlockerSlots = defender.board
    .map((m, idx) => (m && m.state === 'Stand' ? idx : null))
    .filter(idx => idx !== null);

  const handleDirectLeaderHit = (logText) => {
    defender.leader.hp = Math.max(0, defender.leader.hp - 1);
    fxLeaderDamage(defender);
    setLog(logText);
    if (typeof checkLeaderDamagedTriggers === 'function') checkLeaderDamagedTriggers(defender);
    renderGame();
    playSlotAnimation(isLocalDefender, 'leader', 'fx-target-hit');
    if (checkGameOver()) {
      if (attackingMonster.isUltimateMadoka && typeof handleUltimateMadokaBattleEnd === 'function') {
        handleUltimateMadokaBattleEnd(attacker);
      }
      if (onCompleteCallback) onCompleteCallback();
      return;
    }
    // 💤 ออโต้ของ "เบลเฟกอร์ บาปเกียจคร้าน" (DMM07): เมื่อโจมตีสำเร็จ นำการ์ดบนสุดของทั้ง 2 ฝั่งเข้ามิติมืดของตน
    triggerBelphegorAttackSuccess(attacker, defender, attackingMonster);

    // 🏹 ออโต้ของ "คานาเมะ มาโดกะ" (MD03): ถ้ามี Soul Gem ในมิติมืด เมื่อโจมตีสำเร็จ บังคับอีกฝ่ายทิ้งการ์ดบนมือ 1 ใบ
    if (attackingMonster.id === 'MD03' && Array.isArray(attacker.darkDimension) && attacker.darkDimension.some(c => c && (c.id === 'MD11' || (c.name && c.name.includes('Soul Gem')))) && defender.hand.length > 0) {
      const oppD = defender.hand.pop();
      resetCardStateForZoneChange(oppD);
      defender.graveyard.push(oppD);
      setLog(`🏹 [ออโต้ - คานาเมะ มาโดกะ] มี "Soul Gem" ในมิติมืด -> บังคับ ${defender.name} ทิ้งการ์ด "${oppD.name}" 1 ใบ!`);
      if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(defender, oppD);
    }

    // 🩸 ออโต้ของ "THE GHOUL" (KL03): เมื่อยูนิทนี้โจมตีลีดเดอร์ของฝั่งตรงข้ามสำเร็จ ลีดเดอร์ของเราได้รับพลังชีวิต 1 หน่วย
    if (attackingMonster && (attackingMonster.id === 'KL03' || (attackingMonster.name && attackingMonster.name.includes('THE GHOUL')))) {
      const oldHp = attacker.leader.hp;
      attacker.leader.hp = Math.min(attacker.leader.maxHp || 6, attacker.leader.hp + 1);
      setLog(`🩸 [THE GHOUL] โจมตีลีดเดอร์สำเร็จ -> ฟื้นฟู HP ลีดเดอร์เรา +1 (${oldHp} -> ${attacker.leader.hp}/${attacker.leader.maxHp || 6})!`);
    }

    if (gameState.gameOver) {
      if (attackingMonster.isUltimateMadoka && typeof handleUltimateMadokaBattleEnd === 'function') {
        handleUltimateMadokaBattleEnd(attacker);
      }
      if (onCompleteCallback) onCompleteCallback();
      return;
    }
    // รันสกิลออโต้เมื่อโจมตีลีดเดอร์สำเร็จ (เช่น ไฮบริด — อินโดแรปเตอร์ ON_HIT_LEADER)
    EffectEngine.triggerCardEffects(attackingMonster, 'ON_HIT_LEADER', {
      caster: attacker,
      opponent: defender,
      sourceCard: attackingMonster,
      sourceSlot: attackerSlot,
      isAI: attacker !== gameState.player
    }, () => {
      if (attackingMonster.isUltimateMadoka && typeof handleUltimateMadokaBattleEnd === 'function') {
        handleUltimateMadokaBattleEnd(attacker);
      }
      renderGame();
      checkGameOver();
      if (onCompleteCallback) onCompleteCallback();
    });
  };

  // ⚡ หากมีเอฟเฟกต์ "เร็วขึ้นอีก!!!!!!" (OS03) ฝ่ายตรงข้ามไม่สามารถนำยูนิทมาป้องกันการโจมตีนี้ได้
  if (attackingMonster.unblockableThisAttack) {
    attackingMonster.unblockableThisAttack = false;
    handleDirectLeaderHit(`⚡ [เร็วขึ้นอีก!!!!!!] ฝ่ายตรงข้ามไม่สามารถนำยูนิทมาป้องกันได้! "${attackingMonster.name}" โจมตีเข้าใส่ Leader ของ ${defender.name} โดยตรง! (เสีย 1 HP เหลือ ${Math.max(0, defender.leader.hp - 1)}/6)`);
    return;
  }

  // 💉 THE NURSE (KL09): เมื่ออีกฝั่งจะป้องกันต้องใช้ยูนิท 2 ใบ แทน 1 ใบ ถ้าทำไม่ได้จะป้องกันไม่ได้
  const isAttackingNurse = (attackingMonster.id === 'KL09' || (attackingMonster.name && attackingMonster.name.includes('THE NURSE')));
  if (isAttackingNurse && standBlockerSlots.length < 2) {
    handleDirectLeaderHit(`💉 [THE NURSE] ต้องใช้ยูนิท 2 ใบในการป้องกัน แต่ ${defender.name} มียูนิท Stand ไม่ถึง 2 ใบ จึงไม่สามารถป้องกันได้! "${attackingMonster.name}" โจมตีเข้าใส่ Leader ของ ${defender.name} โดยตรง! (เสีย 1 HP เหลือ ${Math.max(0, defender.leader.hp - 1)}/6)`);
    return;
  }

  if (standBlockerSlots.length === 0) {
    handleDirectLeaderHit(`💥 "${attackingMonster.name}" โจมตีเข้าใส่ Leader ของ ${defender.name} โดยตรง! (เสีย 1 HP เหลือ ${defender.leader.hp - 1 >= 0 ? defender.leader.hp - 1 : 0}/6)`);
    return;
  }

  if (!isLocalDefender) {
    const atkPower = getEffectivePower(attackingMonster, attacker);
    const validAiBlockers = standBlockerSlots.filter(idx => defender.board[idx].id !== 'NM05');
    let chosenSlot;
    if (isHardAI()) {
      // 1. หาตัวที่ชนะการป้องกันหรือมีเกราะไม่ตาย (เช่น ไทรเซราทอปส์, เกราะอมตะ, เบลเซบับ, ลูซิเฟอร์ลดพลัง)
      const hasDemonRealm = Array.isArray(defender.darkDimension) && defender.darkDimension.some(d => d && d.id === 'DMS03');
      const hasMuten = defender.board.some(m => m && m.id === 'BT01_09');
      const hasDanHengIL = defender.board.some(m => m && m.id === 'RD04');
      let bestScore = -999;
      validAiBlockers.forEach(idx => {
        const b = defender.board[idx];
        const interceptBonus = (Array.isArray(b.effects) && b.effects.some(e => e.trigger === 'ON_INTERCEPT')) ? 2 : 0;
        const luciferBonus = (b.id === 'DMM01' && hasDemonRealm) ? 1 : 0;
        const effDefPower = getEffectivePower(b, defender) + interceptBonus + luciferBonus;
        const hasShield = b.indestructibleUntilNextTurn || b.protectedOnce || (b.oatShieldAvailable && !b.oatShieldUsedThisTurn) || (b.id === 'RP07' && defender.hand.length > attacker.hand.length);
        let sc = -999;
        if (effDefPower > atkPower) {
          // ชนะและฆ่าตัวตีได้! เลือกตัวที่ใช้พลังคุ้มที่สุดหรือไทรเซราทอปส์ที่ลุกขึ้น Stand ฟรี
          sc = 200 - effDefPower + (interceptBonus > 0 ? 50 : 0);
        } else if (effDefPower === atkPower && hasShield) {
          sc = 180;
        } else if (hasShield && defender.leader.hp <= 4) {
          sc = 150;
        } else if (effDefPower === atkPower) {
          // แลก 1-1: ถ้ายูนิตอีกฝ่ายเก่ง (พลัง >= 3) หรือเลือดลีดเดอร์เรา <= 4 ให้บล็อกแลกเลย
          if (atkPower >= 3 || defender.leader.hp <= 4) {
            sc = 120 - getEffectivePower(b, defender);
          }
        } else if (defender.leader.hp <= 2 || (defender.leader.hp <= 3 && validAiBlockers.length >= 2)) {
          // เลือดน้อย ต้องเอาตัวเล็กที่สุดโดดบังชีวิตลีดเดอร์
          sc = 60 - getEffectivePower(b, defender) * 10 + (b.id === 'KL10' || b.id === 'DM02' || b.id === 'NM04' ? 15 : 0);
        }
        if (sc > bestScore && sc > 0) {
          bestScore = sc;
          chosenSlot = idx;
        }
      });
    } else {
      chosenSlot = validAiBlockers.find(idx => {
        const b = defender.board[idx];
        const interceptBonus = (Array.isArray(b.effects) && b.effects.some(e => e.trigger === 'ON_INTERCEPT')) ? 2 : 0;
        return (getEffectivePower(b, defender) + interceptBonus) >= atkPower;
      });
      if (chosenSlot === undefined && defender.leader.hp <= 2 && validAiBlockers.length > 0) {
        chosenSlot = validAiBlockers[0];
      }
    }

    if (chosenSlot !== undefined) {
      const blocker = defender.board[chosenSlot];
      if (isAttackingNurse) {
        const otherSlot = validAiBlockers.find(idx => idx !== chosenSlot);
        if (otherSlot !== undefined && defender.board[otherSlot]) {
          defender.board[otherSlot].state = 'Rest';
          setLog(`💉 [THE NURSE] ต้องใช้ 2 ยูนิทป้องกัน -> AI ส่ง "${defender.board[otherSlot].name}" มาร่วมป้องกันด้วย (เข้าสู่สภาพ Rest)!`);
        }
      }
      showCardShowcaseBanner(blocker, 'AI สั่งป้องกัน (Intercept)!', `🛡️ ส่ง "${blocker.name}" เข้ารับการโจมตีแทน Leader!`, '#38bdf8', 950);
      applyInterceptSkillAndBattle(attacker, attackerSlot, defender, chosenSlot, (msg) => {
        setLog(`🛡️ AI สั่ง "${blocker.name}" เข้ามา Intercept! -> ${msg}`);
        renderGame();
        checkGameOver();
        if (onCompleteCallback) onCompleteCallback();
      });
    } else {
      handleDirectLeaderHit(`💥 AI เลือกไม่ป้องกัน! Leader ของ AI เสีย 1 HP (เหลือ ${Math.max(0, defender.leader.hp - 1)}/6)`);
    }
  } else {
    openInterceptModal(attacker, attackerSlot, defender, standBlockerSlots, onCompleteCallback);
  }
}

function compareAndDestroyMonsters(contestantA, slotA, contestantB, slotB, onAfterCombat = null) {
  const monsterA = contestantA.board[slotA];
  const monsterB = contestantB.board[slotB];
  if (monsterA && monsterB) fxSetBattle(contestantA, monsterA, contestantB, monsterB);
  if (!monsterA || !monsterB) {
    if (onAfterCombat) onAfterCombat('');
    return '';
  }

  let totalA = getEffectivePower(monsterA, contestantA);
  let totalB = getEffectivePower(monsterB, contestantB);

  // 😈 ออโต้ของ "ลูซิเฟอร์ บาปความหยิ่งผยอง" (DMM01):
  // เมื่อเข้าเทิร์นฝ่ายตรงข้าม ถ้าในมิติมืดเรามี "ดินแดนปีศาจ" (DMS03) การ์ดที่ต่อสู้กับลูซิเฟอร์พลังโจมตีลด 1 หน่วย
  let luciferNote = '';
  if (
    monsterB.id === 'DMM01' &&
    Array.isArray(contestantB.darkDimension) &&
    contestantB.darkDimension.some(d => d && d.id === 'DMS03')
  ) {
    totalA = Math.max(0, totalA - 1);
    luciferNote = ` [😈 สกิลลูซิเฟอร์ลดพลัง "${monsterA.name}" -1 เหลือ ${totalA}]`;
  }
  if (
    monsterA.id === 'DMM01' &&
    Array.isArray(contestantA.darkDimension) &&
    contestantA.darkDimension.some(d => d && d.id === 'DMS03') &&
    gameState.activeTurn !== (contestantA === gameState.player ? 'player' : 'ai')
  ) {
    totalB = Math.max(0, totalB - 1);
    luciferNote = ` [😈 สกิลลูซิเฟอร์ลดพลัง "${monsterB.name}" -1 เหลือ ${totalB}]`;
  }

  if (totalA > totalB) {
    const hadBurn = !!monsterA.burnLeaderOnKill;
    gameState._battleKillerCard = monsterA;
    const resB = destroyBoardMonster(contestantB, slotB, true, false);
    gameState._battleKillerCard = null;

    let burnMsg = '';
    if (resB.destroyed && hadBurn) {
      contestantB.leader.hp = Math.max(0, contestantB.leader.hp - 1);
      fxLeaderDamage(contestantB);
      burnMsg = ` และสกิลออโต้ของ "${monsterA.name}" ทำดาเมจใส่ Leader อีกฝ่าย 1 หน่วย (เหลือ ${contestantB.leader.hp}/6)!`;
      if (typeof checkLeaderDamagedTriggers === 'function') checkLeaderDamagedTriggers(contestantB);
    }
    const msg = resB.destroyed
      ? `"${monsterA.name}" (${totalA}) ชนะและทำลาย "${monsterB.name}" (${totalB})!${luciferNote}${burnMsg}`
      : `"${monsterA.name}" (${totalA}) ชนะการต่อสู้ แต่ "${monsterB.name}" (${totalB}) ได้รับการปกป้อง ไม่ออกจากสนาม!${luciferNote}`;

    // 💤 ออโต้ของ "เบลเฟกอร์ บาปเกียจคร้าน" (DMM07): เมื่อโจมตีชนะสำเร็จ นำการ์ดใบบนสุดของทั้ง 2 ฝั่งเข้ามิติมืดของตน
    triggerBelphegorAttackSuccess(contestantA, contestantB, monsterA);

    // 🏹 ออโต้ของ "คานาเมะ มาโดกะ" (MD03): ถ้ามี Soul Gem ในมิติมืด เมื่อโจมตีสำเร็จ บังคับอีกฝ่ายทิ้งการ์ดบนมือ 1 ใบ
    if (monsterA.id === 'MD03' && Array.isArray(contestantA.darkDimension) && contestantA.darkDimension.some(c => c && (c.id === 'MD11' || (c.name && c.name.includes('Soul Gem')))) && contestantB.hand.length > 0) {
      const oppD = contestantB.hand.pop();
      resetCardStateForZoneChange(oppD);
      contestantB.graveyard.push(oppD);
      setLog(`🏹 [ออโต้ - คานาเมะ มาโดกะ] มี "Soul Gem" ในมิติมืด -> บังคับ ${contestantB.name} ทิ้งการ์ด "${oppD.name}" 1 ใบ!`);
      if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(contestantB, oppD);
    }

    // 🔥 ออโต้ของ "ดราโกนิค โอเวอร์ลอร์ด The X" (KG04): เมื่อทำลายยูนิทฝ่ายตรงข้ามได้ ทำลายยูนิทฝ่ายตรงข้ามที่พลัง <= The X สูงสุด 2 ใบ
    if (monsterA.id === 'KG04' && resB.destroyed) {
      const powerX = getEffectivePower(monsterA, contestantA);
      const validTargets = [];
      contestantB.board.forEach((m, s) => {
        if (m && getEffectivePower(m, contestantB) <= powerX) {
          validTargets.push(s);
        }
      });
      const targetsToDestroy = validTargets.slice(0, 2);
      targetsToDestroy.forEach(s => {
        const destroyed = destroyBoardMonster(contestantB, s, false, true);
        if (destroyed.destroyed) {
          setLog(`🔥 [ออโต้ The X] ทำลาย "${destroyed.monster.name}" (พลัง <= ${powerX}) สำเร็จ!`);
        }
      });
    }

    // 🔥 ออโต้ / 1 เทิร์น ของ "ดราโกนิค เบลดมาสเตอร์ไทเท็น" (BT01_04): เมื่อโจมตีและทำลายยูนิทสำเร็จ ฝั่งตรงข้ามทิ้งการ์ด 1 ใบ และเราเพิ่ม HP 1
    if (monsterA.id === 'BT01_04' && resB.destroyed && !monsterA.taitenBattleUsedThisTurn) {
      monsterA.taitenBattleUsedThisTurn = true;
      const oldHp = contestantA.leader.hp;
      contestantA.leader.hp = Math.min(contestantA.leader.maxHp, contestantA.leader.hp + 1);
      fxLeaderHeal(contestantA);
      setLog(`🔥 [ออโต้/1 เทิร์น - ไทเท็น] โจมตีทำลายยูนิทสำเร็จ! ฟื้นฟู HP Leader (${oldHp} -> ${contestantA.leader.hp}) และฝ่ายตรงข้ามต้องทิ้งการ์ดบนมือ 1 ใบ!`);
      if (contestantB.hand && contestantB.hand.length > 0) {
        promptOpponentDiscard(contestantB, 1, '🔥 ไทเท็น โจมตีทำลายยูนิทสำเร็จ! คุณต้องเลือกทิ้งการ์ดบนมือ 1 ใบ:');
      }
    }

    // 🔥 ออโต้ของ "ดราโกนิค โอเวอร์ลอร์ด THE ACE" (BT01_05): เมื่อยูนิทนี้ทำลายยูนิทฝั่งตรงข้ามได้จากการต่อสู้ ทำลายยูนิทฝั่งตรงข้าม 1 ใบ
    if (monsterA.id === 'BT01_05' && resB.destroyed) {
      const remainingEnemies = [];
      contestantB.board.forEach((m, s) => {
        if (m) remainingEnemies.push({ m, slot: s });
      });
      if (remainingEnemies.length > 0) {
        if (contestantA === gameState.player) {
          const destroyChoices = remainingEnemies.map(x => ({
            label: `💥 ทำลาย "${x.m.name}" (พลัง ${getEffectivePower(x.m, contestantB)}) ช่องที่ ${x.slot + 1}`,
            color: '#ef4444',
            onSelect: () => {
              const res = destroyBoardMonster(contestantB, x.slot, false, true);
              if (res.destroyed) {
                setLog(`🔥 [ออโต้ THE ACE] ทำลาย "${res.monster.name}" ของอีกฝ่ายสำเร็จ!`);
                renderGame();
              }
            }
          }));
          showChoiceModal(
            '🔥 ออโต้: ดราโกนิค โอเวอร์ลอร์ด THE ACE',
            'ทำลายยูนิทจากการต่อสู้สำเร็จ! เลือกทำลายยูนิทฝั่งตรงข้ามอีก 1 ใบ:',
            destroyChoices
          );
        } else {
          remainingEnemies.sort((a, b) => getEffectivePower(b.m, contestantB) - getEffectivePower(a.m, contestantB));
          const targetSlot = remainingEnemies[0].slot;
          const res = destroyBoardMonster(contestantB, targetSlot, false, true);
          if (res.destroyed) {
            setLog(`🔥 [ออโต้ THE ACE] AI ทำลาย "${res.monster.name}" สำเร็จ!`);
          }
        }
      }
    }

    if (monsterA.isUltimateMadoka && typeof handleUltimateMadokaBattleEnd === 'function') {
      handleUltimateMadokaBattleEnd(contestantA);
    }

    if (resB.destroyed) {
      const proceedKillA = () => {
        EffectEngine.triggerCardEffects(monsterA, 'ON_KILL_UNIT', {
          caster: contestantA,
          opponent: contestantB,
          sourceCard: monsterA,
          sourceSlot: slotA,
          isAI: contestantA !== gameState.player
        }, () => {
          if (onAfterCombat) onAfterCombat(msg);
        });
      };
      if (monsterA && (monsterA.id === 'KL05' || (monsterA.name && monsterA.name.includes('THE BLIGHT')))) {
        triggerBlightKillSkill(contestantA, monsterA, contestantB, proceedKillA);
      } else {
        proceedKillA();
      }
    } else if (onAfterCombat) {
      onAfterCombat(msg);
    }
    return msg;
  } else if (totalA < totalB) {
    gameState._battleKillerCard = monsterB;
    const resA = destroyBoardMonster(contestantA, slotA, true, false);
    gameState._battleKillerCard = null;
    const msg = resA.destroyed
      ? `"${monsterB.name}" (${totalB}) พลังสูงกว่า! สวนกลับทำลาย "${monsterA.name}" (${totalA})!${luciferNote}`
      : `"${monsterB.name}" (${totalB}) พลังสูงกว่า! แต่ "${monsterA.name}" (${totalA}) ได้รับการปกป้อง ไม่ออกจากสนาม!${luciferNote}`;

    if (resA.destroyed) {
      const proceedKillB = () => {
        EffectEngine.triggerCardEffects(monsterB, 'ON_KILL_UNIT', {
          caster: contestantB,
          opponent: contestantA,
          sourceCard: monsterB,
          sourceSlot: slotB,
          isAI: contestantB !== gameState.player
        }, () => {
          if (onAfterCombat) onAfterCombat(msg);
        });
      };
      if (monsterB && (monsterB.id === 'KL05' || (monsterB.name && monsterB.name.includes('THE BLIGHT')))) {
        triggerBlightKillSkill(contestantB, monsterB, contestantA, proceedKillB);
      } else {
        proceedKillB();
      }
    } else if (onAfterCombat) {
      onAfterCombat(msg);
    }
    return msg;
  } else {
    // 🍔 ตรวจสอบสกิลของ "เบลเซบับ บาปตะกละ" (DMM06):
    // ถ้าเปิดใช้งานสกิลในเทิร์นนี้ เมื่อต่อสู้กับการ์ดที่มีพลังโจมตีเท่ากัน จะชนะการต่อสู้นั้นทันทีและไม่ออกจากสนามจนจบเทิร์นเรา!
    if (monsterA.beelzebubBuffThisTurn && !monsterB.beelzebubBuffThisTurn) {
      const resB = destroyBoardMonster(contestantB, slotB, true, false);
      const msg = `🍔 [สกิลเบลเซบับ บาปตะกละ] พลังเท่ากัน (${totalA}) แต่ "${monsterA.name}" ชนะการต่อสู้ทันทีและไม่ออกจากสนาม!${luciferNote}`;
      if (resB.destroyed) {
        const proceedKillA = () => {
          EffectEngine.triggerCardEffects(monsterA, 'ON_KILL_UNIT', {
            caster: contestantA, opponent: contestantB, sourceCard: monsterA, sourceSlot: slotA, isAI: contestantA !== gameState.player
          }, () => { if (onAfterCombat) onAfterCombat(msg); });
        };
        if (monsterA && (monsterA.id === 'KL05' || (monsterA.name && monsterA.name.includes('THE BLIGHT')))) {
          triggerBlightKillSkill(contestantA, monsterA, contestantB, proceedKillA);
        } else {
          proceedKillA();
        }
      } else if (onAfterCombat) {
        onAfterCombat(msg);
      }
      return msg;
    }
    if (monsterB.beelzebubBuffThisTurn && !monsterA.beelzebubBuffThisTurn) {
      const resA = destroyBoardMonster(contestantA, slotA, true, false);
      const msg = `🍔 [สกิลเบลเซบับ บาปตะกละ] พลังเท่ากัน (${totalB}) แต่ "${monsterB.name}" ชนะการต่อสู้ทันทีและไม่ออกจากสนาม!${luciferNote}`;
      if (resA.destroyed) {
        const proceedKillB = () => {
          EffectEngine.triggerCardEffects(monsterB, 'ON_KILL_UNIT', {
            caster: contestantB, opponent: contestantA, sourceCard: monsterB, sourceSlot: slotB, isAI: contestantB !== gameState.player
          }, () => { if (onAfterCombat) onAfterCombat(msg); });
        };
        if (monsterB && (monsterB.id === 'KL05' || (monsterB.name && monsterB.name.includes('THE BLIGHT')))) {
          triggerBlightKillSkill(contestantB, monsterB, contestantA, proceedKillB);
        } else {
          proceedKillB();
        }
      } else if (onAfterCombat) {
        onAfterCombat(msg);
      }
      return msg;
    }

    const hadBurn = !!monsterA.burnLeaderOnKill;
    destroyBoardMonster(contestantA, slotA, true, false);
    const resB = destroyBoardMonster(contestantB, slotB, true, false);

    let burnMsg = '';
    if (resB.destroyed && hadBurn) {
      contestantB.leader.hp = Math.max(0, contestantB.leader.hp - 1);
      fxLeaderDamage(contestantB);
      burnMsg = ` (สกิลออโต้ของ "${monsterA.name}" ทำดาเมจใส่ Leader อีกฝ่าย 1 หน่วย!)`;
    }
    const msg = `พลังเท่ากัน (${totalA})! ปะทะกันทั้งสองฝ่าย!${luciferNote}${burnMsg}`;
    if (onAfterCombat) onAfterCombat(msg);
    return msg;
  }
}

function openInterceptModal(attacker, attackerSlot, defender, standBlockerSlots, onCompleteCallback) {
  gameState.pendingAttack = { attacker, attackerSlot, defender, onCompleteCallback };
  const attackerMonster = attacker.board[attackerSlot];
  const atkPwr = getEffectivePower(attackerMonster, attacker);

  const interceptDescEl = document.getElementById('intercept-desc');
  const interceptMsg = `⚠️ "${attackerMonster.name}" (Power ${atkPwr}) กำลังโจมตี Leader ของคุณ! คลิกเลือก Monster ที่ Stand อยู่ฝั่งคุณเพื่อรับการโจมตีแทน:`;
  if (window.BOFCardText) interceptDescEl.innerHTML = window.BOFCardText.formatPromptHTML(interceptMsg);
  else interceptDescEl.textContent = interceptMsg;

  const listEl = document.getElementById('intercept-card-list');
  listEl.innerHTML = '';

  standBlockerSlots.forEach(slotIdx => {
    const blocker = defender.board[slotIdx];
    const cardEl = createCardElement(blocker, defender);
    cardEl.addEventListener('click', () => resolvePlayerIntercept(slotIdx));
    listEl.appendChild(cardEl);
  });

  document.getElementById('intercept-modal').style.display = 'flex';
}

function resolvePlayerIntercept(chosenSlotIndex) {
  document.getElementById('intercept-modal').style.display = 'none';
  const pending = gameState.pendingAttack;
  if (!pending) return;
  gameState.pendingAttack = null;

  const { attacker, attackerSlot, defender, onCompleteCallback } = pending;
  const attackingMonster = attacker.board[attackerSlot];

  if (chosenSlotIndex !== null) {
    const isNurse = attackingMonster && (attackingMonster.id === 'KL09' || (attackingMonster.name && attackingMonster.name.includes('THE NURSE')));
    if (isNurse) {
      const otherStandSlot = defender.board.findIndex((m, s) => s !== chosenSlotIndex && m && m.state === 'Stand');
      if (otherStandSlot !== -1 && defender.board[otherStandSlot]) {
        defender.board[otherStandSlot].state = 'Rest';
        setLog(`💉 [THE NURSE] ต้องใช้ 2 ยูนิทป้องกัน -> "${defender.board[otherStandSlot].name}" มาร่วมป้องกันด้วย (เข้าสู่สภาพ Rest)!`);
      }
    }
    const blocker = defender.board[chosenSlotIndex];
    applyInterceptSkillAndBattle(attacker, attackerSlot, defender, chosenSlotIndex, (msg) => {
      setLog(`🛡️ คุณส่ง "${blocker.name}" เข้า Intercept! -> ${msg}`);
      renderGame();
      checkGameOver();
      if (onCompleteCallback) onCompleteCallback();
    });
  } else {
    defender.leader.hp = Math.max(0, defender.leader.hp - 1);
    fxLeaderDamage(defender);
    setLog(`💥 คุณเลือกไม่ป้องกัน! Leader ของคุณเสีย 1 HP (เหลือ ${defender.leader.hp}/6)`);
    if (typeof checkLeaderDamagedTriggers === 'function') checkLeaderDamagedTriggers(defender);
    playSlotAnimation(true, 'leader', 'fx-target-hit');
    triggerBelphegorAttackSuccess(attacker, defender, attackingMonster);
    if (attackingMonster && (attackingMonster.id === 'KL03' || (attackingMonster.name && attackingMonster.name.includes('THE GHOUL')))) {
      const oldHp = attacker.leader.hp;
      attacker.leader.hp = Math.min(attacker.leader.maxHp || 6, attacker.leader.hp + 1);
      setLog(`🩸 [THE GHOUL] โจมตีลีดเดอร์สำเร็จ -> ฟื้นฟู HP ลีดเดอร์เรา +1 (${oldHp} -> ${attacker.leader.hp}/${attacker.leader.maxHp || 6})!`);
    }
    renderGame();
    if (checkGameOver()) {
      if (onCompleteCallback) onCompleteCallback();
      return;
    }
    if (attackingMonster) {
      EffectEngine.triggerCardEffects(attackingMonster, 'ON_HIT_LEADER', {
        caster: attacker,
        opponent: defender,
        sourceCard: attackingMonster,
        sourceSlot: attackerSlot,
        isAI: attacker !== gameState.player
      }, () => {
        renderGame();
        checkGameOver();
        if (onCompleteCallback) onCompleteCallback();
      });
    } else if (onCompleteCallback) {
      onCompleteCallback();
    }
  }
}

const btnSkipInterceptEl = document.getElementById('btn-skip-intercept');
if (btnSkipInterceptEl) {
  btnSkipInterceptEl.addEventListener('click', () => {
    resolvePlayerIntercept(null);
  });
}


/* ============================================================================
   หมวดที่ 8: ระบบตั้งค่า AI และระบบคิวการเล่นทีละจังหวะของ AI (Step-by-Step Pacing)
   ============================================================================ */
const AI_CONFIG_STORAGE_KEY = 'bof_ai_config_v1';

const aiConfig = (function () {
  const defaults = {
    deckChoice: 'RANDOM', // 'RANDOM' | 'L01' | 'L02' | 'L03' | 'L04' | 'L05' | 'L06' | 'L07' | 'L08' | 'L09'
    difficulty: 'NORMAL', // 'EASY' | 'NORMAL' | 'HARD'
    stepDelayMs: 1150
  };
  try {
    const saved = JSON.parse(localStorage.getItem(AI_CONFIG_STORAGE_KEY));
    if (saved) {
      if (['RANDOM', 'L01', 'L02', 'L03', 'L04', 'L05', 'L06', 'L07', 'L08', 'L09'].includes(saved.deckChoice)) {
        defaults.deckChoice = saved.deckChoice;
      }
      if (['EASY', 'NORMAL', 'HARD'].includes(saved.difficulty)) {
        defaults.difficulty = saved.difficulty;
      }
    }
  } catch (e) {}
  defaults.stepDelayMs = defaults.difficulty === 'EASY' ? 1300 : (defaults.difficulty === 'HARD' ? 1050 : 1150);
  return defaults;
})();

function isHardAI() {
  return typeof aiConfig !== 'undefined' && aiConfig.difficulty === 'HARD';
}

// 🔥 เด็คจัดเต็มสำหรับ AI ระดับ HARD (20 ใบเป๊ะ ผสมการ์ดบูสเตอร์ BT01 & BT02 คอมโบเมต้าโหดสุดของแต่ละสาย)
const HARD_AI_BT_DECK_LISTS = {
  // L01 เด็คจิต + BT01 (โมโมจิต จั่ว 2 & ชุบตัวเอง, โทโคยาจิต ลุกฟรี, จิตไนท์อาย รีไซเคิลนรกจั่ว 2)
  L01: [
    'M01', 'M01', 'M02', 'M02', 'M03', 'M04', 'M05', 'M05', 'M06', 'M06',
    'BT01_01', 'BT01_01', 'BT01_02', 'BT01_02', 'BT01_03',
    'S01', 'S01', 'S02', 'S02', 'S03'
  ],
  // L02 เด็คขุนเหนือ
  L02: DECK_LISTS.L02,
  // L03 เด็ควันสิ้นโลก + BT01 (ผู้บัญชาการ เอล่า ใบ้บอร์ดอีกฝ่าย, มิวเท็น กันทำลายยกทีม + บัฟโอนามิ, ลาพิเน่ เรียกอนาคตฟรี)
  L03: [
    'DM01', 'DM01', 'DM02', 'DM02', 'DM03', 'DM04', 'DM05', 'DM06', 'DM07',
    'BT01_07', 'BT01_08', 'BT01_08', 'BT01_09', 'BT01_09',
    'DM09', 'DM12', 'DM13', 'DS01', 'DS01', 'DS02'
  ],
  // L04 เด็คไดโน
  L04: DECK_LISTS.L04,
  // L05 เด็คปีศาจ
  L05: DECK_LISTS.L05,
  // L06 เด็คโอ๊ต
  L06: DECK_LISTS.L06,
  // L07 เด็คมาโดกะ + BT01 (คิวเบย์ ทิ้งหาสาวน้อยเวทมนตร์ 2 ใบ, นักเรียนใหม่ โฮมุระ ทิ้งมือยิงบอร์ด, ความรักที่แท้จริง อมตะจากสกิลทั้งเกม)
  L07: [
    'MD01', 'MD01', 'MD02', 'MD02', 'MD03', 'MD04', 'MD05', 'MD06', 'MD07',
    'MD08', 'MD09', 'BT01_10', 'BT01_10', 'BT01_11', 'BT01_11', 'BT01_12',
    'MD10', 'MD11', 'MD12', 'MD12'
  ],
  // L08 เด็ครางดาว + BT02 (ฮานาบิ & ฮิบานะ & ฟิวชั่นบอส สปาร์กซี่คอน Power 4 ยกเลิกสกิล+ยิงบอร์ดรัวๆ)
  L08: [
    'BT02_01', 'BT02_01', 'BT02_02', 'BT02_02', 'BT02_03', 'BT02_03', 'BT02_04',
    'BT02_05', 'BT02_05', 'BT02_06', 'BT02_06', 'BT02_07', 'BT02_07', 'BT02_08',
    'RD01', 'RD03', 'RD05', 'RD07', 'RD08', 'RD10'
  ],
  // L09 เด็คคิลเลอร์ ENTITY + BT02 (THE KRASUE เบิร์น x2 + กันสกิล, THE LICH ล็อกสนาม/นรก, MASTERMIND + NEMESIS -> UROBOROS-NE, UNBODIED FLESH, BOOK OF VILE DARKNESS)
  L09: [
    'KL01', 'KL02', 'KL04', 'KL04', 'KL05', 'KL05', 'KL09', 'KL10',
    'BT02_09', 'BT02_10', 'BT02_11', 'BT02_12', 'BT02_12', 'BT02_13', 'BT02_13',
    'BT02_14', 'BT02_15', 'KL11', 'KL11', 'KL12'
  ]
};

function getAIDeckListForLeader(leaderId, difficulty) {
  if (difficulty === 'HARD' && HARD_AI_BT_DECK_LISTS[leaderId] && HARD_AI_BT_DECK_LISTS[leaderId].length === 20) {
    return [...HARD_AI_BT_DECK_LISTS[leaderId]];
  }
  return getDefaultDeckForLeader(leaderId);
}

// 🧠 ระบบ Mulligan อัจฉริยะสำหรับ AI ระดับ HARD (เปลี่ยนการ์ดที่ค้างมือตอนเริ่มเกมออก เพื่อหาตัวเปิดเกมและคอมโบ BT)
function performAIMulligan(ai) {
  if (!ai || !Array.isArray(ai.hand) || !isHardAI()) return;
  const indicesToMulligan = [];
  const seenIds = new Set();

  ai.hand.forEach((card, idx) => {
    if (!card) return;
    let shouldReplace = false;
    // 1. การ์ดบอสที่ลงเทิร์นแรกไม่ได้ หรือควรอยู่ในกอง/นรกมากกว่า
    if (card.id === 'BT02_04' || card.id === 'MD09' || card.id === 'KL01' || card.id === 'BT02_11' || card.id === 'RP01' || card.id === 'M04' || card.id === 'OM07') {
      shouldReplace = true;
    }
    // 2. การ์ดอนาคตที่ยังไม่มีร่างต้นในมือ หรือ LandSpell ที่ควรเปิดจากกอง
    else if (card.futureBaseId && !ai.hand.some(c => c && c.id === card.futureBaseId)) {
      shouldReplace = true;
    }
    else if (card.type === 'LandSpell') {
      shouldReplace = true;
    }
    // 3. การ์ดที่อยากให้ถูกโม่หรือเรียกจากกองมากกว่าค้างมือ (เช่น เบเบ้ MD06, THE NEMESIS ตอนมี MASTERMIND ในมือแล้ว)
    else if (card.id === 'MD06' || (card.id === 'BT02_13' && ai.hand.some(c => c && c.id === 'BT02_12'))) {
      shouldReplace = true;
    }
    // 4. เวทรีแอคหรือการ์ดซ้ำเกินไปในมือเริ่มต้น
    else if (seenIds.has(card.id) && (card.type !== 'Monster' || card.cannotNormalSummon)) {
      shouldReplace = true;
    }
    seenIds.add(card.id);
    if (shouldReplace) indicesToMulligan.push(idx);
  });

  if (indicesToMulligan.length > 0) {
    performMulligan(ai, indicesToMulligan);
  }
}

// 🧠 ประเมินคุณค่าของการ์ดในการทิ้งจากมือสำหรับ AI ระดับ HARD (คะแนนยิ่งสูง ยิ่งควรเลือกทิ้งก่อน)
function getAIDiscardScore(contestant, card, opts = {}) {
  if (!card) return -999;
  const opp = (contestant === gameState.player) ? gameState.ai : gameState.player;
  let score = 0;

  // 1. การ์ดที่ได้ประโยชน์ทันทีเมื่อถูกทิ้งลงนรก
  if (card.id === 'KL04' || card.id === 'KG01') score += 100; // ถูกทิ้งแล้วอัญเชิญลงสนามฟรี!
  if (card.id === 'KG06') score += 95; // โคเอ็น: ถูกทิ้งแล้วทำลายยูนิตหรือตัดมืออีกฝ่าย
  if (card.id === 'RD07') score += 90; // SUNDAY: ถูกทิ้งแล้วเก็บยูนิตจากนรก + อยู่ในนรกบัฟทีม +1
  if (opts.isFromOnami && card.id === 'DM05') score += 110; // ซึรุรุถูกโอนามิทิ้ง -> บังคับอีกฝ่ายทิ้งมือ
  if (card.id === 'KL13') {
    // ONE-EYED TERROR: ถูกทิ้งทำดาเมจลีดเดอร์ทั้ง 2 ฝั่ง 1 หน่วย (คุ้มมากถ้าเราไม่ตายหรือปิดเกมได้)
    if (opp && opp.leader && opp.leader.hp <= 1 && contestant.leader.hp > 1) score += 200;
    else if (contestant.leader && contestant.leader.hp > 2) score += 75;
    else score -= 80;
  }

  // 2. การ์ดที่มีสกิลสั่งใช้จากนรก หรือต้องสะสมในนรก
  if (card.id === 'KL10' || card.id === 'KL02' || card.id === 'KL07' || card.id === 'KL08') score += 55;
  if (card.id === 'BT01_01' || card.id === 'M04' || card.id === 'KG02' || card.id === 'KG04' || card.id === 'RP07' || card.id === 'RP10') score += 45;
  if (card.id === 'BT02_06' || card.id === 'BT02_07') score += 40;
  if (card.id === 'BT02_12' || card.id === 'BT02_13') score += 35; // วัตถุดิบ Uroboros ในนรก
  if (contestant.leader && contestant.leader.id === 'L07' && hasCardTribe(card, 'สาวน้อยเวทมนตร์')) {
    const alreadyInGrave = (contestant.graveyard || []).some(g => g && g.id === card.id);
    if (!alreadyInGrave) score += 30; // สะสมชื่อสาวน้อยเวทมนตร์ต่างกัน 6 ใบในนรกเพื่อ Ultimate Madoka
  }
  if (opts.preferTribe && hasCardTribe(card, opts.preferTribe)) score += 65;

  // 3. การ์ดที่ลงปกติไม่ได้และเงื่อนไขยังไม่ครบ หรือแลนด์สเปลที่ค้างมือ
  if (card.type === 'LandSpell') score += 50;
  if (card.cannotNormalSummon && card.id !== 'KL01' && card.id !== 'BT02_11' && card.id !== 'RP01' && !Array.isArray(card.hybridMaterials)) {
    if (card.futureBaseId && !contestant.board.some(m => m && m.id === card.futureBaseId)) score += 30;
  }

  // 4. การ์ดซ้ำบนมือ หรือมอนสเตอร์พลังต่ำ
  const copiesInHand = (contestant.hand || []).filter(c => c && c.id === card.id).length;
  if (copiesInHand >= 2) score += 20;
  if (card.type === 'Monster') {
    score += Math.max(0, 15 - (card.power || 0) * 4);
  } else if (card.type === 'ReactionSpell') {
    score -= 25; // เก็บเวทรีแอคไว้ป้องกัน
  } else {
    score += 5;
  }

  // 5. ห้ามทิ้งคีย์การ์ดสำคัญที่พร้อมเล่น
  if (card.id === 'MD11' || card.id === 'BT01_12') score -= 80;
  if ((card.id === 'KL01' || card.id === 'BT02_11' || card.id === 'RP01') && copiesInHand === 1) score -= 50;

  return score;
}

function pickBestAIDiscardIndex(contestant, opts = {}) {
  if (!contestant || !Array.isArray(contestant.hand) || contestant.hand.length === 0) return -1;
  if (!isHardAI()) return contestant.hand.length - 1;
  let bestIdx = -1;
  let bestScore = -Infinity;
  contestant.hand.forEach((c, idx) => {
    if (!c) return;
    if (opts.excludeUid && c.uid === opts.excludeUid) return;
    if (opts.excludeIndex !== undefined && idx === opts.excludeIndex) return;
    const sc = getAIDiscardScore(contestant, c, opts);
    if (sc > bestScore) {
      bestScore = sc;
      bestIdx = idx;
    }
  });
  return bestIdx !== -1 ? bestIdx : 0;
}

function spliceBestAIDiscard(contestant, opts = {}) {
  if (!contestant || !Array.isArray(contestant.hand) || contestant.hand.length === 0) return null;
  const idx = pickBestAIDiscardIndex(contestant, opts);
  if (idx === -1) return null;
  return contestant.hand.splice(idx, 1)[0];
}

// 🧠 เลือกช่องที่จะวางทับบนสนาม AI เมื่อสนามเต็ม 3 ช่อง (เลือกตัวที่ Rest แล้ว หรือตัวที่พลังต่ำสุด/เป็นสายลับ)
function pickBestAIOverwriteSlot(contestant) {
  if (!contestant || !Array.isArray(contestant.board)) return 0;
  const empty = contestant.board.findIndex(m => m === null);
  if (empty !== -1) return empty;
  if (!isHardAI()) return 0;

  let bestSlot = 0;
  let lowestKeepValue = Infinity;
  contestant.board.forEach((m, idx) => {
    if (!m) return;
    let keepVal = getEffectivePower(m, contestant) * 10;
    if (m.id === 'NM05' || m.isSpy) keepVal = -100;
    if (m.state === 'Stand') keepVal += 15;
    if (m.destroyAtEndOfTurn || m.returnFromDarkDimensionId) keepVal -= 12;
    if (m.id === 'BT02_04' || m.id === 'MD09' || m.isUltimateMadoka) keepVal += 200;
    if (keepVal < lowestKeepValue) {
      lowestKeepValue = keepVal;
      bestSlot = idx;
    }
  });
  return bestSlot;
}

// 🧠 ประเมินความน่าอัญเชิญของ Monster บนมือในระดับ HARD
function getAIMonsterSummonPriority(ai, player, card) {
  if (!card || card.type !== 'Monster') return -999;
  let score = (card.power || 0) * 10;
  const enemyUnits = player.board.filter(m => m !== null && m.id !== 'NM05' && !isMonsterImmuneToEnemyEffects(m, player));

  // ยูนิตทำลายบอร์ดเมื่อลงสนาม
  if ((card.id === 'M01' || card.id === 'RD03' || card.id === 'MD02' || card.id === 'BT02_13') && enemyUnits.length > 0) {
    score += 45;
  }
  // ยูนิตจั่วการ์ด / เรียกพวก / คอมโบสำคัญเมื่อลงสนาม
  if (card.id === 'BT01_01' || card.id === 'RD01') score += 42; // จั่ว 2
  if (card.id === 'BT02_12') score += 48; // Mastermind เรียก Nemesis
  if (card.id === 'OM02') score += 44; // ไอแบงค์บ้าเกม เปิดท็อป 2 คอลฟรี
  if (card.id === 'BT02_02' && (ai.graveyard || []).some(c => c && c.type === 'Monster' && isHanabiCard(c))) score += 43;
  if (card.id === 'BT02_01' || card.id === 'BT02_03') score += 32;
  if (card.id === 'KL05') score += 38; // THE BLIGHT ถม THE ลงนรก 2 ใบ
  if (card.id === 'KL06') {
    const oppGraveBonus = Math.floor(((player.graveyard || []).length) / 2);
    score += oppGraveBonus * 10 + (player.hand.length > 0 ? 25 : 0);
  }
  if (card.id === 'DN05') {
    const myGraveBonus = Math.floor(((ai.graveyard || []).length) / 3);
    score += myGraveBonus * 10;
  }
  if (card.id === 'DMM02' || card.id === 'DMM05' || card.id === 'OM05') score += 28;
  if (card.id === 'OM04') {
    if (ai.board.some(m => m && (m.id === 'OM01' || m.id === 'OM02' || m.id === 'OM03'))) score += 35;
  }
  if (card.id === 'DM01' && (ai.graveyard.some(c => c.id === 'DM02') || ai.deck.some(c => c.id === 'DM02'))) score += 36;
  if (card.id === 'MD01' && ai.hand.length >= 2) score += 34;
  if (card.id === 'BT01_08' || card.id === 'BT01_09' || card.id === 'BT01_10' || card.id === 'RD04' || card.id === 'RD05' || card.id === 'RD06') score += 25;
  if (card.id === 'NM04') score += 25;

  // เก็บการ์ดที่มีสกิลป้องกันจากมือไว้ก่อนถ้าไม่จำเป็น
  if (card.id === 'M03' || card.id === 'MD07') score -= 22;
  // คิวเบย์ควรใช้สกิลค้นหาจากมือก่อน ไม่ควรลงสดถ้าในกองยังมีสาวน้อยเวทมนตร์
  if (card.id === 'BT01_11') score -= 30;
  // แอชชี่ล่า / อาคุมะ โฮมุระ เก็บไว้ใช้สกิลพิเศษ
  if (card.id === 'MD08') score -= 15;

  return score;
}

function saveAIConfigToStorage() {
  aiConfig.stepDelayMs = aiConfig.difficulty === 'EASY' ? 1300 : (aiConfig.difficulty === 'HARD' ? 1050 : 1150);
  try {
    localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify({
      deckChoice: aiConfig.deckChoice,
      difficulty: aiConfig.difficulty
    }));
  } catch (e) {}
}

function getAIDifficultyLabel(diff) {
  if (diff === 'EASY') return '🟢 ง่าย (ฝึกหัด)';
  if (diff === 'NORMAL') return '🟡 ปกติ (มาตรฐาน)';
  return '🔴 โหด (จัดเต็ม)';
}

const AI_DECK_CATALOG = [
  { id: 'L01', name: 'เด็คจิต (ฮีโร่)', leader: 'มายฮีโร่ เดจิต', desc: 'บัฟพลังฮีโร่แล้วบุกทะลวงในเทิร์นเดียว', color: '#3ee08f', img: 'images/เด็คจิต/1.png' },
  { id: 'L02', name: 'เด็คเหนือ (สยาม)', leader: 'ขุนเหนือ', desc: 'ส่งทัพไพร่-ทหารลงสนามและชุบจากนรก', color: '#f0a347', img: 'images/เด็คเหนือ/1.png' },
  { id: 'L03', name: 'เด็ควันสิ้นโลก', leader: 'วันสิ้นโลก', desc: 'คู่หูประสานพลังและวิวัฒน์สู่ร่างอนาคต', color: '#5fd0ff', img: 'images/วันสิ้นโลก/1.png' },
  { id: 'L04', name: 'เด็คไดโน', leader: 'ศูนย์วิจัยไดโน', desc: 'สะสมเผ่าไดโนและผสานร่างไฮบริดสุดแกร่ง', color: '#a3e635', img: 'images/ไดโน/1.png' },
  { id: 'L05', name: 'เด็คปีศาจ', leader: 'ปีศาจ', desc: 'สะสมมิติมืดและใช้พลังบาปทั้ง 7 พิชิตชัย', color: '#c084fc', img: 'images/เด็คปีศาจ/1.png' },
  { id: 'L06', name: 'เด็คโอ็ต', leader: 'ไอโอ๊ตบ้าทุกสิ่ง', desc: 'เปิดท็อปกองคอลพรรคพวกสายบ้าลงสนาม', color: '#fb923c', img: 'images/เด็คโอ๊ต/1.png' },
  { id: 'L07', name: 'เด็คมาโดกะ', leader: 'มาโดกะ', desc: 'ค้นหา Soul Gem และอัญเชิญสาวน้อยเวทมนตร์', color: '#f472b6', img: 'images/มาโดกะ/1.png' },
  { id: 'L08', name: 'เด็ครางดาว', leader: 'รางดาว', desc: 'พลังสามัคคีขบวนรถไฟ เสริมพลังตามเผ่ารางดาว และใช้เวทมนตร์บุกตะลุย', color: '#4fa3e3', img: 'images/รางดาว/1.png' },
  { id: 'L09', name: 'เด็คคิลเลอร์', leader: 'ENTITY', desc: 'ส่งการ์ดคู่ต่อสู้ลงนรก อัญเชิญฆาตกรจากขุมนรก', color: '#dc2626', img: 'images/Killer/1.png' }
];

function openAISetupModal() {
  let modal = document.getElementById('ai-setup-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'ai-setup-modal';
    modal.className = 'modal-overlay';
    modal.style.display = 'none';
    modal.style.zIndex = '240';
    modal.innerHTML = `
      <div class="modal-box ai-setup-box">
        <div class="ai-setup-header">
          <div>
            <h2>🤖 ตั้งค่าคู่ซ้อม AI <span class="m-hide">(AI Battle Setup)</span></h2>
            <p>เลือกระดับความยากและเด็คของบอทที่ต้องการฝึกซ้อมแก้ทาง</p>
          </div>
          <button type="button" id="btn-close-ai-setup-x" class="bof-auth-close-x" aria-label="ปิด">✕</button>
        </div>

        <div class="ai-setup-section">
          <div class="ai-setup-sec-title">🧠 1. เลือกระดับความยากของ AI:</div>
          <div class="ai-diff-grid" id="ai-diff-buttons">
            <button type="button" class="ai-diff-card ai-diff-btn" data-diff="EASY">
              <div class="ai-diff-top">
                <span class="ai-diff-badge is-easy">🟢 ง่าย</span>
                <span class="ai-diff-reward">ชนะ +250 🪙</span>
              </div>
              <div class="ai-diff-desc">ลงยูนิตและโจมตีพื้นฐาน ไม่ใช้คอมโบหรือเวทสวนกลับ เหมาะสำหรับหัดเล่นเด็คใหม่</div>
            </button>
            <button type="button" class="ai-diff-card ai-diff-btn" data-diff="NORMAL">
              <div class="ai-diff-top">
                <span class="ai-diff-badge is-normal">🟡 ปกติ</span>
                <span class="ai-diff-reward">ชนะ +300 🪙</span>
              </div>
              <div class="ai-diff-desc">ใช้สกิลยูนิต สกิลลีดเดอร์ และเวทมนตร์ตามจังหวะมาตรฐาน เหมาะซ้อมมือทั่วไป</div>
            </button>
            <button type="button" class="ai-diff-card ai-diff-btn" data-diff="HARD">
              <div class="ai-diff-top">
                <span class="ai-diff-badge is-hard">🔴 โหด</span>
                <span class="ai-diff-reward">ชนะ +400 🪙</span>
              </div>
              <div class="ai-diff-desc">จัดเต็มทุกคอมโบ (จุติ/ไฮบริด/อนาคต/มิติมืด) เล็งเป้าคุ้มสุดและกางเวทสวนกลับ</div>
            </button>
          </div>
        </div>

        <div class="ai-setup-section">
          <div class="ai-setup-sec-title">🃏 2. เลือกเด็คให้ AI <span class="m-hide">(ซ้อมมือแก้ทางเด็คเฉพาะ)</span>:</div>
          <div class="ai-deck-grid" id="ai-deck-buttons">
            <button type="button" class="ai-deck-card ai-deck-btn is-random-card" data-deck="RANDOM">
              <div class="ai-deck-random-ico">🎲</div>
              <div class="ai-deck-meta">
                <strong>สุ่มเด็คอัตโนมัติ <span class="m-hide">(Random Deck)</span></strong>
                <span>สุ่มเจอลีดเดอร์จากทุกสายเด็คที่มีทั้งหมด (${AI_DECK_CATALOG.length} เด็ค)</span>
              </div>
            </button>
            ${AI_DECK_CATALOG.map(d => `
              <button type="button" class="ai-deck-card ai-deck-btn" data-deck="${d.id}" style="--ai-deck-accent:${d.color};">
                <img class="ai-deck-thumb" src="${d.img}" alt="${d.name}" onerror="this.onerror=null;if(this.src.includes('/thumbs/')){this.src=this.src.replace('/thumbs/','/').replace('.webp','.png');}">
                <div class="ai-deck-meta">
                  <strong>${d.name}</strong>
                  <small>👑 ${d.leader}</small>
                  <span>${d.desc}</span>
                </div>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="ai-setup-footer">
          <button type="button" class="btn ai-start-btn" id="btn-start-ai-match">⚔️ เริ่มดวลกับ AI เลย!</button>
          <button type="button" class="btn ai-cancel-btn" id="btn-cancel-ai-setup">ยกเลิก</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelectorAll('.ai-diff-btn').forEach(btn => {
      btn.onclick = () => {
        aiConfig.difficulty = btn.getAttribute('data-diff');
        saveAIConfigToStorage();
        refreshAISetupModalUI();
      };
    });

    modal.querySelectorAll('.ai-deck-btn').forEach(btn => {
      btn.onclick = () => {
        aiConfig.deckChoice = btn.getAttribute('data-deck');
        saveAIConfigToStorage();
        refreshAISetupModalUI();
      };
    });

    const closeSetup = () => { modal.style.display = 'none'; };
    document.getElementById('btn-cancel-ai-setup').onclick = closeSetup;
    document.getElementById('btn-close-ai-setup-x').onclick = closeSetup;
    modal.addEventListener('click', e => {
      if (e.target === modal) closeSetup();
    });

    document.getElementById('btn-start-ai-match').onclick = () => {
      saveAIConfigToStorage();
      modal.style.display = 'none';
      pvpState.isMultiplayer = false;
      pvpState.waitingForDefense = false;
      document.getElementById('lobby-screen').style.display = 'none';
      document.querySelector('.game-container').style.display = 'flex';
      initGame();
    };
  }

  refreshAISetupModalUI();
  modal.style.display = 'flex';
}

function refreshAISetupModalUI() {
  const modal = document.getElementById('ai-setup-modal');
  if (!modal) return;

  modal.querySelectorAll('.ai-diff-btn').forEach(btn => {
    const isSelected = btn.getAttribute('data-diff') === aiConfig.difficulty;
    btn.classList.toggle('is-selected', isSelected);
  });

  modal.querySelectorAll('.ai-deck-btn').forEach(btn => {
    const isSelected = btn.getAttribute('data-deck') === aiConfig.deckChoice;
    btn.classList.toggle('is-selected', isSelected);
  });
}

function setupInGameControlBar() {
  ['btn-next-phase', 'btn-end-turn', 'btn-open-deck', 'btn-back-lobby', 'btn-open-combat-log'].forEach(btnId => {
    const el = document.getElementById(btnId);
    if (el) el.style.display = 'none';
  });

  const parentGroup = document.getElementById('btn-open-deck')?.parentElement;
  if (!parentGroup) return;

  const ticker = document.getElementById('live-battle-ticker');

  // 1. ปุ่มยอมแพ้ (ฝั่งซ้าย ข้างปุ่มเสียง)
  let surrenderBtn = document.getElementById('btn-surrender-match');
  if (!surrenderBtn) {
    surrenderBtn = document.createElement('button');
    surrenderBtn.id = 'btn-surrender-match';
    surrenderBtn.className = 'btn';
    surrenderBtn.title = 'ยอมแพ้';
    surrenderBtn.setAttribute('aria-label', 'ยอมแพ้');
    surrenderBtn.innerHTML = `${hudIcon('flag')}<span class="sr-label">ยอมแพ้</span>`;
    surrenderBtn.onclick = () => handlePlayerSurrender();
    if (ticker) parentGroup.insertBefore(surrenderBtn, ticker);
    else parentGroup.appendChild(surrenderBtn);
  }

  // 2. ป้ายการ์ดล่าสุดที่ทำงาน (คลิกเพื่อเปิดประวัติ)
  let lastCardBtn = document.getElementById('btn-last-card-pill');
  if (!lastCardBtn) {
    lastCardBtn = document.createElement('button');
    lastCardBtn.type = 'button';
    lastCardBtn.id = 'btn-last-card-pill';
    lastCardBtn.className = 'btn last-card-pill-btn';
    lastCardBtn.title = 'คลิกดูการ์ดและสกิลใบล่าสุดที่เพิ่งทำงาน';
    lastCardBtn.style.display = 'none';
    lastCardBtn.innerHTML = `
      <img class="last-card-pill-img" src="" alt="" style="display:none;">
      <span class="last-card-pill-meta">
        <small class="last-card-pill-side">⚡ ล่าสุด</small>
        <b class="last-card-pill-name">-</b>
      </span>
    `;
    lastCardBtn.onclick = () => {
      const logModal = document.getElementById('combat-log-modal');
      if (logModal) {
        if (gameState.lastPlayedCardInfo && gameState.lastPlayedCardInfo.card) {
          selectedLogSpotlight = gameState.lastPlayedCardInfo;
        }
        renderCombatLogModal(true);
        logModal.style.display = 'flex';
      }
    };
    if (ticker) parentGroup.insertBefore(lastCardBtn, ticker);
    else parentGroup.appendChild(lastCardBtn);
  }

  // 3. ปุ่มทดสอบสกิล (แอดมิน/Sandbox)
  let sandboxBtn = document.getElementById('btn-open-sandbox');
  if (!sandboxBtn) {
    sandboxBtn = document.createElement('button');
    sandboxBtn.type = 'button';
    sandboxBtn.id = 'btn-open-sandbox';
    sandboxBtn.className = 'btn';
    sandboxBtn.title = 'เปิดห้องทดลองสกิลการ์ด & ตรวจเช็กการ์ด 72 ใบ';
    sandboxBtn.textContent = '🧪 ทดสอบสกิล';
    sandboxBtn.style.display = 'none';
    sandboxBtn.onclick = () => {
      if (window.BOFSandbox && typeof window.BOFSandbox.openModal === 'function') {
        window.BOFSandbox.openModal();
      }
    };
    if (ticker) parentGroup.insertBefore(sandboxBtn, ticker);
    else parentGroup.appendChild(sandboxBtn);
  }

  // 4. ตรวจสอบให้ ticker อยู่ใน parentGroup ก่อนปุ่มเฟส
  if (ticker && ticker.parentElement !== parentGroup) {
    parentGroup.appendChild(ticker);
  }

  // 5. ปุ่มหลักเปลี่ยนเฟส/จบเทิร์น (ฝั่งขวาสุด เด่นชัด)
  let nextPhaseBtn = document.getElementById('btn-pass-turn-inline');
  if (!nextPhaseBtn) {
    nextPhaseBtn = document.createElement('button');
    nextPhaseBtn.id = 'btn-pass-turn-inline';
    nextPhaseBtn.className = 'btn';
    nextPhaseBtn.textContent = '⚔️ เฟสถัดไป (Battle Phase)';
    nextPhaseBtn.onclick = () => handleNextPhaseButtonClick();
    parentGroup.appendChild(nextPhaseBtn);
  } else {
    // ให้มั่นใจว่าอยู่หลัง ticker เสมอ
    parentGroup.appendChild(nextPhaseBtn);
  }

  const sbBtn = document.getElementById('btn-open-sandbox');
  if (sbBtn) {
    const isPvp = (typeof pvpState !== 'undefined' && pvpState.isMultiplayer);
    const isAdmin = (typeof window.BOFSandbox !== 'undefined' && typeof window.BOFSandbox.isAdminUnlocked === 'function' && window.BOFSandbox.isAdminUnlocked());
    sbBtn.style.display = (!isPvp && isAdmin) ? '' : 'none';
  }
}

function handleNextPhaseButtonClick() {
  if (gameState.activeTurn !== 'player' || gameState.gameOver || gameState.isRollingDice) return;
  if (typeof pvpState !== 'undefined' && pvpState.waitingForDefense) {
    setLog('⏳ กรุณารอฝ่ายตรงข้ามเลือกการป้องกันให้เสร็จก่อน!');
    return;
  }
  if (gameState.isAttacking && !gameState.pendingAction && !gameState.isWaitingForChoice && !isChoiceModalOpen()) {
    gameState.isAttacking = false;
    if (gameState._attackingTimeout) {
      clearTimeout(gameState._attackingTimeout);
      gameState._attackingTimeout = null;
    }
  }
  if (isInteractionBlocked()) {
    setLog('⚠️ กรุณารอและดำเนินการเลือกของความสามารถที่ค้างอยู่ให้เสร็จก่อนเปลี่ยนเฟส!');
    return;
  }

  if (gameState.phase === 'Main Phase') {
    checkEnterBattlePhaseHibana(gameState.player, () => {
      gameState.phase = 'Battle Phase';
      gameState.selectedHandIndex = null;
      gameState.selectedAttackerSlot = null;

      if (gameState.player.isFirstPlayer && gameState.player.turnsTaken === 1) {
        setLog('⚔️ เข้าสู่ Battle Phase (Turn 1 ของผู้เล่นคนแรกไม่สามารถโจมตีได้ — กด "เฟสถัดไป (จบเทิร์น)" ได้เลย)');
      } else {
        setLog('⚔️ เข้าสู่ Battle Phase: คลิกเลือกยูนิตที่ Stand ของคุณเพื่อสั่งโจมตี หรือกด "เฟสถัดไป (จบเทิร์น)"!');
      }
      renderGame();
    });
    return;
  }

  if (gameState.phase === 'Battle Phase') {
    triggerPlayerPassTurn();
  }
}

function handlePlayerSurrender() {
  if (gameState.gameOver) {
    returnToLobbyScreen();
    return;
  }

  showChoiceModal(
    '🏳️ ยืนยันการยอมแพ้',
    'คุณต้องการยอมแพ้ในแมตช์นี้และออกจากกระดานใช่หรือไม่?',
    [
      {
        label: '🏳️ ยืนยันยอมแพ้',
        color: '#dc2626',
        onSelect: () => {
          if (window.BOFTutorial && typeof window.BOFTutorial.abortSession === 'function') {
            window.BOFTutorial.abortSession();
          }
          gameState.player.leader.hp = 0;
          gameState.player.surrendered = true; // ส่งไปกับ senderData ให้อีกฝั่งรู้ว่าแพ้เพราะยอมแพ้
          gameState.gameOver = true;
          gameState.pendingAction = null;
          disableControls();
          setLog('🏳️ คุณประกาศยอมแพ้ในแมตช์นี้!');
          renderGame();
          if (typeof pvpState !== 'undefined' && pvpState.isMultiplayer) {
            sendPvpPacket({
              type: 'PLAYER_SURRENDER',
              senderData: gameState.player,
              receiverData: gameState.ai
            });
            syncBoardToOpponent('🏳️ ฝ่ายตรงข้ามประกาศยอมแพ้! คุณเป็นฝ่ายชนะ!');
          }
          if (typeof playSoundEffect === 'function') {
            playSoundEffect('defeat');
          } else if (window.BOF_AUDIO) {
            window.BOF_AUDIO.playDefeat();
          }
          setTimeout(() => {
            showEndMatchModal('💀 คุณพ่ายแพ้!', 'คุณได้กดยืนยันยอมแพ้ในแมตช์นี้');
          }, 300);
        }
      },
      {
        label: '❌ เล่นต่อ',
        color: '#475569',
        onSelect: () => renderGame()
      }
    ]
  );
}

function triggerPlayerPassTurn() {
  if (gameState.activeTurn !== 'player' || gameState.gameOver || gameState.isRollingDice) return;
  if (typeof pvpState !== 'undefined' && pvpState.waitingForDefense) {
    setLog('⏳ กรุณารอฝ่ายตรงข้ามเลือกการป้องกันให้เสร็จก่อน!');
    return;
  }
  if (gameState.pendingAction) {
    setLog('⚠️ กรุณาเลือกเป้าหมายของความสามารถที่ค้างอยู่ให้เสร็จก่อน!');
    return;
  }

  gameState.phase = 'End Phase';
  gameState.isAttacking = false;
  if (gameState._attackingTimeout) {
    clearTimeout(gameState._attackingTimeout);
    gameState._attackingTimeout = null;
  }
  gameState.selectedHandIndex = null;
  gameState.selectedAttackerSlot = null;
  disableControls();

  executeEndPhaseCleanup(gameState.player, () => {
    if (typeof pvpState !== 'undefined' && pvpState.isMultiplayer) {
      gameState.activeTurn = 'ai';
      _originalSetLog('⏭️ จบเทิร์น — ส่งเทิร์นให้เพื่อนของคุณ!');
      _originalRenderGame();

      sendPvpPacket({
        type: 'PASS_TURN',
        nextTurnCount: gameState.turnCount + 1,
        senderData: gameState.player,
        receiverData: gameState.ai
      });
      return;
    }

    renderGame();
    setTimeout(startAITurn, 800);
  });
}

// เทิร์น AI เดินด้วย setTimeout ต่อกันเป็นทอด: ถ้าเริ่มเกม/โหมดฝึกใหม่ระหว่างนั้น (activeTurn กลับเป็น player)
// ทอดที่ค้างอยู่ต้องหยุด ไม่งั้น AI เกมเก่าจะลงมือบนกระดานใหม่ (เช่นตียูนิตของบทฝึกถัดไป)
function aiTurnAborted() {
  return gameState.gameOver || gameState.activeTurn !== 'ai';
}

let _aiStartTurnBlockedCount = 0;
function startAITurn() {
  if (gameState.gameOver) return;
  flushAllCastingZones();
  if (!isChoiceModalOpen() && !isInterceptModalOpen()) {
    if (gameState.isAttacking) {
      gameState.isAttacking = false;
      if (gameState._attackingTimeout) {
        clearTimeout(gameState._attackingTimeout);
        gameState._attackingTimeout = null;
      }
    }
  }
  if (isInteractionBlocked()) {
    _aiStartTurnBlockedCount++;
    if (_aiStartTurnBlockedCount > 8 && !isChoiceModalOpen() && !isInterceptModalOpen()) {
      gameState.isAttacking = false;
      gameState.pendingAction = null;
      gameState.isWaitingForChoice = false;
      _aiStartTurnBlockedCount = 0;
    }
    setTimeout(startAITurn, 400);
    return;
  }
  _aiStartTurnBlockedCount = 0;
  if (window.BOFSandbox && window.BOFSandbox.isDummyAIEnabled()) {
    gameState.activeTurn = 'player';
    gameState.turnCount += 1;
    setLog('🧪 [โหมดทดสอบสกิล: หุ่นซ้อม AI] ข้ามเทิร์น AI อัตโนมัติและเริ่มเทิร์นใหม่ของคุณทันที!');
    startPlayerTurn();
    return;
  }
  gameState.activeTurn = 'ai';
  gameState.turnCount += 1;
  gameState.phase = 'Start Phase';

  setLog(`🤖 เทิร์นของ ${gameState.ai.name}: จั่วการ์ด 1 ใบ และเปลี่ยนยูนิททั้งหมดเป็น Stand`);
  executeStartPhase(gameState.ai, () => {
    renderGame();
    setTimeout(() => {
      if (aiTurnAborted()) return;
      gameState.phase = 'Main Phase';
      renderGame();
      // เริ่มรันแอ็กชันใน Main Phase ของ AI ทีละ 1 สเต็ป
      setTimeout(() => aiPlayMainPhase(onAIMainPhaseDone), 900);
    }, 1000);
  });
}

function onAIMainPhaseDone() {
  if (aiTurnAborted()) return;
  setTimeout(() => {
    if (aiTurnAborted()) return;
    checkEnterBattlePhaseHibana(gameState.ai, () => {
      gameState.phase = 'Battle Phase';
      setLog('⚔️ AI เข้าสู่ Battle Phase เตรียมสั่งยูนิตโจมตี!');
      renderGame();
      setTimeout(() => aiPlayBattlePhase(0), 1000);
    });
  }, 900);
}

// ⏳ สมองกล AI ช่วง Main Phase แบบทีละสเต็ป (ทำ 1 อย่าง -> แสดงเอฟเฟกต์ -> รอ 1.2 วินาที -> ทำอย่างถัดไป)
let _aiMainPhaseBlockedCount = 0;
function aiPlayMainPhase(onMainComplete, _stepCount = 0) {
  if (aiTurnAborted()) {
    _aiMainPhaseBlockedCount = 0;
    return;
  }
  if (_stepCount >= 24) {
    onMainComplete();
    return;
  }
  // ถ้ามีหน้าต่างคำถาม หรือกำลังรอผู้เล่นเลือกผลของสกิล (เช่น แมมมอน บาปความโลภ) ให้ AI หยุดรอจนกว่าจะเลือกเสร็จสิ้น
  if (isInteractionBlocked()) {
    _aiMainPhaseBlockedCount++;
    if (_aiMainPhaseBlockedCount > 10 && !isChoiceModalOpen() && !isInterceptModalOpen()) {
      gameState.isAttacking = false;
      gameState.pendingAction = null;
      gameState.isWaitingForChoice = false;
      _aiMainPhaseBlockedCount = 0;
    }
    setTimeout(() => {
      aiPlayMainPhase(onMainComplete, _stepCount);
    }, 400);
    return;
  }
  _aiMainPhaseBlockedCount = 0;
  let didAction = false;
  try {
    didAction = performSingleAIMainAction();
  } catch (err) {
    console.error('[AI Error in performSingleAIMainAction]', err);
    didAction = false;
  }
  if (didAction) {
    setTimeout(() => {
      aiPlayMainPhase(onMainComplete, _stepCount + 1);
    }, aiConfig.stepDelayMs);
  } else {
    onMainComplete();
  }
}

// ค้นหาและลงมือทำแอ็กชันของ AI เพียง 1 อย่างต่อครั้ง (คืนค่า true ถ้าทำสำเร็จ, คืนค่า false ถ้าไม่มีอะไรทำต่อแล้ว)
function performSingleAIMainAction() {
  const ai = gameState.ai;
  const player = gameState.player;
  const diff = aiConfig.difficulty;

  // ==================== สเต็ปที่ 1: สกิลจากมือ (ไพร่ชาวนาเหนือ / สายลับ / จุติ / ไฮบริดไดโน) ====================
  if (diff !== 'EASY') {
    // 0.9 สั่งใช้งาน Ultimate Madoka จากมิติมืด (MD09)
    if (typeof canActivateUltimateMadoka === 'function' && canActivateUltimateMadoka(ai)) {
      const md09Card = ai.darkDimension.find(c => c && c.id === 'MD09');
      if (md09Card) {
        checkSparkconCancelBeforeAction(ai, md09Card, () => {
          executeSummonUltimateMadoka(ai);
        });
        return true;
      }
    }

    // 1.0 สั่งใช้งานโมโมจิตจากนรก (BT01_01)
    if (!ai.momoGraveUsedThisTurn && !isGraveyardSkillLockedByOpponent(ai) && ai.hand.length >= 1 && Array.isArray(ai.graveyard)) {
      const momoGraveCard = ai.graveyard.find(c => c && c.id === 'BT01_01');
      if (momoGraveCard) {
        checkSparkconCancelBeforeAction(ai, momoGraveCard, () => {
          executeMomoCallFromGrave(ai, momoGraveCard);
        }, () => {
          ai.momoGraveUsedThisTurn = true;
        });
        return true;
      }
    }

    // 1.05 สั่งใช้งานคิวเบย์จากมือ (BT01_11)
    const kyubeyHandIdx = ai.hand.findIndex(c => c && c.id === 'BT01_11');
    if (kyubeyHandIdx !== -1 && Array.isArray(ai.deck) && ai.deck.some(c => c && c.type === 'Monster' && hasCardTribe(c, 'สาวน้อยเวทมนตร์'))) {
      const kyubeyCard = ai.hand[kyubeyHandIdx];
      checkSparkconCancelBeforeAction(ai, kyubeyCard, () => {
        const curIdx = ai.hand.findIndex(c => c && (c.uid === kyubeyCard.uid || c === kyubeyCard));
        if (curIdx !== -1) activateKyubeyHandSkill(ai, curIdx);
      });
      return true;
    }

    // 1.055 สั่งใช้งานฮิบานะหน้ากากมายาจากมือ (BT02_05)
    const maskHibanaIdx = ai.hand.findIndex(c => c && c.id === 'BT02_05');
    if (maskHibanaIdx !== -1 && !ai.maskHibanaUsedThisTurn && player.board.some(m => m && !isMonsterImmuneToEnemyEffects(m, player))) {
      activateMaskHibanaHandSkill(ai, maskHibanaIdx);
      return true;
    }

    // 1.06 อัญเชิญ โซลเซฟเวอร์ ดราก้อน จากมือ (RP01)
    const soulSaverIdx = ai.hand.findIndex(c => c && c.id === 'RP01');
    if (soulSaverIdx !== -1 && ai.board.some(m => m === null) && (ai.graveyard || []).length >= 8 && (player.graveyard || []).length >= 8 && typeof activateSoulSaverDragonHand === 'function') {
      const ssCard = ai.hand[soulSaverIdx];
      checkSparkconCancelBeforeAction(ai, ssCard, () => {
        const curIdx = ai.hand.findIndex(c => c && (c.uid === ssCard.uid || c === ssCard));
        if (curIdx !== -1) activateSoulSaverDragonHand(ai, curIdx);
      });
      return true;
    }

    // 1.07 สั่งใช้งาน เอโพน่า จากนรก (RP10)
    if (!ai.eponaUsedThisGame && ai.leader.hp <= 3 && !isGraveyardSkillLockedByOpponent(ai) && Array.isArray(ai.graveyard)) {
      const eponaGraveCard = ai.graveyard.find(c => c && c.id === 'RP10');
      if (eponaGraveCard) {
        checkSparkconCancelBeforeAction(ai, eponaGraveCard, () => {
          executeEponaGraveSkill(ai, eponaGraveCard);
        }, () => {
          ai.eponaUsedThisGame = true;
        });
        return true;
      }
    }

    // 1.08 (ระดับ HARD) สั่งใช้งานในนรก: สองตัวป่วน (BT02_06) นำออกจากเกมเรียก ฮานาบิ/ฮิบานะ จากนรกลงสนาม
    if (diff === 'HARD' && !ai.chaosDuoGraveUsedThisTurn && !isGraveyardSkillLockedByOpponent(ai) && ai.board.some(m => m === null) && Array.isArray(ai.graveyard)) {
      const cdCard = ai.graveyard.find(c => c && c.id === 'BT02_06');
      const hasTarget = ai.graveyard.some(c => c && c.type === 'Monster' && isHanabiOrHibanaCard(c));
      if (cdCard && hasTarget) {
        checkSparkconCancelBeforeAction(ai, cdCard, () => {
          executeChaosDuoGraveSkill(ai, cdCard);
        }, () => {
          ai.chaosDuoGraveUsedThisTurn = true;
        });
        return true;
      }
    }

    // 1.09 (ระดับ HARD) สั่งใช้งานในนรก: การประสานแห่งปีติสุข (BT02_07)
    // ใช้เมื่อมี สปาร์กซี่คอน (BT02_04) บนสนาม (เพื่อทริกเกอร์ออโต้ทำลายการ์ดอีกฝ่าย 1 ใบ) หรือดึงตัวที่ Rest/ใช้สกิลไปแล้วขึ้นมือพร้อมรีไซเคิลเวทฟิวชั่นกลับกอง
    if (diff === 'HARD' && !ai.harmonyGraveUsedThisTurn && !isGraveyardSkillLockedByOpponent(ai) && Array.isArray(ai.graveyard)) {
      const hmCard = ai.graveyard.find(c => c && c.id === 'BT02_07');
      const hasHanabiOrHibanaOnBoard = ai.board.some(m => m && isHanabiOrHibanaCard(m));
      const hasSparkcon = ai.board.some(m => m && m.id === 'BT02_04' && (m.sparkconBounceTriggerCountThisTurn || 0) < 2);
      const hasUsedHanabi = ai.board.some(m => m && isHanabiOrHibanaCard(m) && (m.hanabiUsedThisTurn || m.state === 'Rest'));
      if (hmCard && hasHanabiOrHibanaOnBoard && (hasSparkcon || hasUsedHanabi)) {
        checkSparkconCancelBeforeAction(ai, hmCard, () => {
          executeHarmonyGraveSkill(ai, hmCard);
        }, () => {
          ai.harmonyGraveUsedThisTurn = true;
        });
        return true;
      }
    }

    // 1.0 อัญเชิญไฮบริดไดโนจากมือ (DN06 / DN07)
    const emptySlotForHybrid = ai.board.findIndex(m => m === null);
    if (emptySlotForHybrid !== -1) {
      const hybridIdx = ai.hand.findIndex(c => Array.isArray(c.hybridMaterials) && canSummonHybridCard(ai, c));
      if (hybridIdx !== -1) {
        const hybridCard = ai.hand[hybridIdx];
        const [matA, matB] = hybridCard.hybridMaterials;
        const listA = getHybridMaterialCandidates(ai, matA, new Set([hybridCard.uid]));
        let chosenA = null;
        let chosenB = null;
        for (const itemA of listA) {
          const listB = getHybridMaterialCandidates(ai, matB, new Set([hybridCard.uid, itemA.card.uid]));
          if (listB.length > 0) {
            chosenA = itemA;
            chosenB = listB[0];
            break;
          }
        }
        if (chosenA && chosenB) {
          checkSparkconCancelBeforeAction(ai, hybridCard, () => {
            showCardShowcaseBanner(hybridCard, 'AI อัญเชิญไฮบริด!', `🦖 ส่ง "${chosenA.card.name}" และ "${chosenB.card.name}" ไปมิติมืด!`, '#dc2626');
            executeHybridSummon(ai, hybridCard.uid, chosenA, chosenB);
          });
          return true;
        }
      }
    }

    const peasantIdx = ai.hand.findIndex(c => c.id === 'NM01');
    const jutiInHand = ai.hand.some(c => c.id === 'NM02' || c.id === 'NM03');
    const peasantCount = ai.hand.filter(c => c.id === 'NM01').length;

    if (peasantIdx !== -1 && (!jutiInHand || peasantCount >= 2)) {
      const peasantCard = ai.hand[peasantIdx];
      const spyAvailable = ai.deck.some(c => c.id === 'NM05') || ai.graveyard.some(c => c.id === 'NM05');
      const emptyPlayerSlot = player.board.findIndex(m => m === null);
      if (diff === 'HARD' && spyAvailable && emptyPlayerSlot !== -1) {
        checkSparkconCancelBeforeAction(ai, peasantCard, () => {
          const curPIdx = ai.hand.findIndex(c => c && (c.uid === peasantCard.uid || c === peasantCard));
          if (curPIdx === -1) return;
          const discarded = ai.hand.splice(curPIdx, 1)[0];
          resetCardStateForZoneChange(discarded);
          ai.graveyard.push(discarded);
          let spy = null;
          const gIdx = ai.graveyard.findIndex(c => c.id === 'NM05');
          if (gIdx !== -1) spy = ai.graveyard.splice(gIdx, 1)[0];
          else {
            const dIdx = ai.deck.findIndex(c => c.id === 'NM05');
            if (dIdx !== -1) { spy = ai.deck.splice(dIdx, 1)[0]; ai.deck = shuffleDeck(ai.deck); }
          }
          if (spy) {
            resetCardStateForZoneChange(spy);
            player.board[emptyPlayerSlot] = spy;
            showCardShowcaseBanner(spy, 'AI ใช้สกิลไพร่ชาวนาเหนือ!', '🕵️ ส่ง "สายลับไพร่เหนือ" มายึดช่องสนามของคุณ!', '#7c3aed');
            setLog('🕵️ [AI ไพร่ชาวนาเหนือ] ส่งตัวเองลงนรก และส่ง "สายลับไพร่เหนือ" มายึดช่องสนามของคุณ!');
            renderGame();
          }
        });
        return true;
      } else if (ai.deck.some(c => isSoldierCard(c))) {
        checkSparkconCancelBeforeAction(ai, peasantCard, () => {
          const curPIdx = ai.hand.findIndex(c => c && (c.uid === peasantCard.uid || c === peasantCard));
          if (curPIdx === -1) return;
          const discarded = ai.hand.splice(curPIdx, 1)[0];
          resetCardStateForZoneChange(discarded);
          ai.graveyard.push(discarded);
          const sIdx = ai.deck.findIndex(c => isSoldierCard(c));
          if (sIdx !== -1) {
            const soldier = ai.deck.splice(sIdx, 1)[0];
            resetCardStateForZoneChange(soldier);
            ai.hand.push(soldier);
            ai.deck = shuffleDeck(ai.deck);
            showCardShowcaseBanner(discarded, 'AI ใช้สกิลไพร่ชาวนาเหนือ!', `🛡️ ค้นหา "${soldier.name}" จากกองขึ้นมือ!`, '#0284c7');
            setLog(`🛡️ [AI ไพร่ชาวนาเหนือ] ทิ้งตัวเองลงนรกและดึง "${soldier.name}" จากกองขึ้นมือ!`);
            renderGame();
          }
        });
        return true;
      }
    }

    // ส่งสายลับไพร่เหนือ (NM05) จากมือไปยึดช่องว่างของผู้เล่นทีละใบ
    const spyHandIdx = ai.hand.findIndex(c => c.id === 'NM05' || c.isSpy);
    const targetPlayerSlot = player.board.findIndex(m => m === null);
    if (spyHandIdx !== -1 && targetPlayerSlot !== -1) {
      const spyRef = ai.hand[spyHandIdx];
      checkSparkconCancelBeforeAction(ai, spyRef, () => {
        const curIdx = ai.hand.findIndex(c => c && (c.uid === spyRef.uid || c === spyRef));
        if (curIdx === -1) return;
        const spyCard = ai.hand.splice(curIdx, 1)[0];
        resetCardStateForZoneChange(spyCard);
        spyCard.originalOwner = ai;
        player.board[targetPlayerSlot] = spyCard;
        showCardShowcaseBanner(spyCard, 'AI ส่งสายลับ!', `🕵️ ยึดช่องที่ ${targetPlayerSlot + 1} บนสนามของคุณ!`, '#7c3aed');
        setLog(`🕵️ AI ส่ง "สายลับไพร่เหนือ" ลงไปยึดช่องที่ ${targetPlayerSlot + 1} บนสนามของคุณ!`);
        renderGame();
      });
      return true;
    }

    // อัญเชิญจุติ (เฉพาะระดับ HARD) ทีละใบ
    if (diff === 'HARD') {
      const emptyAiSlot = ai.board.findIndex(m => m === null);
      if (emptyAiSlot !== -1) {
        const jutiIdx = ai.hand.findIndex(c => c.id === 'NM02' || c.id === 'NM03');
        const pIdx = ai.hand.findIndex((c, idx) => idx !== jutiIdx && c.id === 'NM01');
        if (jutiIdx !== -1 && pIdx !== -1) {
          const summoned = ai.hand[jutiIdx];
          const fodder = ai.hand[pIdx];
          checkSparkconCancelBeforeAction(ai, summoned, () => {
            const cJIdx = ai.hand.findIndex(c => c && (c.uid === summoned.uid || c === summoned));
            const cPIdx = ai.hand.findIndex(c => c && (c.uid === fodder.uid || c === fodder));
            if (cJIdx === -1 || cPIdx === -1) return;
            [cJIdx, cPIdx].sort((a, b) => b - a).forEach(i => ai.hand.splice(i, 1));
            resetCardStateForZoneChange(fodder);
            ai.graveyard.push(fodder);
            resetCardStateForZoneChange(summoned);
            summoned.permPowerMod += 1;
            ai.board[emptyAiSlot] = summoned;
            showCardShowcaseBanner(summoned, 'AI อัญเชิญจุติ!', `🔥 ทิ้งไพร่ชาวนาเหนือ คอล "${summoned.name}" พลัง +1!`, '#dc2626');
            setLog(`🔥 [AI อัญเชิญจุติ] ทิ้งไพร่ชาวนาเหนือ อัญเชิญ "${summoned.name}" (พลัง +1)!`);
            if (summoned.id === 'NM02') triggerRoyalGuardJutiBonus(ai);
            renderGame();
          });
          return true;
        }
      }
    }
  }

  // ==================== สเต็ปที่ 2: อัญเชิญมอนสเตอร์ลงสนามทีละ 1 ใบ ====================
  const emptySlot = ai.board.findIndex(m => m === null);
  if (emptySlot !== -1) {
    // พิเศษ: THE JUDGMENT (KL01) อัญเชิญพิเศษจากบนมือ
    const kl01HandIdx = ai.hand.findIndex(c => c && (c.id === 'KL01' || (c.name && c.name.includes('THE JUDGMENT'))));
    if (kl01HandIdx !== -1) {
      const entityCount = (ai.graveyard || []).filter(c => c && c.type === 'Monster' && (hasCardTribe(c, 'ENTITY') || c.tribe === 'ENTITY' || /^KL/i.test(c.id) || /^BT02_(09|1[0-3])$/.test(c.id))).length;
      if (entityCount >= 5) {
        const kl01Card = ai.hand[kl01HandIdx];
        checkSparkconCancelBeforeAction(ai, kl01Card, () => {
          const curIdx = ai.hand.findIndex(c => c && (c.uid === kl01Card.uid || c === kl01Card));
          if (curIdx !== -1) activateJudgmentSpecialSummon(ai, curIdx);
        });
        return true;
      }
    }

    // พิเศษ: PROJECT UROBOROS-NE (BT02_11) อัญเชิญพิเศษจากบนมือ
    const uroHandIdx = ai.hand.findIndex(c => c && (c.id === 'BT02_11' || (c.name && c.name.includes('PROJECT UROBOROS-NE'))));
    if (uroHandIdx !== -1) {
      const hasMm = (ai.graveyard || []).some(c => c && (c.id === 'BT02_12' || (c.name && c.name.includes('THE MASTERMIND'))));
      const hasNem = (ai.graveyard || []).some(c => c && (c.id === 'BT02_13' || (c.name && c.name.includes('THE NEMESIS'))));
      if (hasMm && hasNem) {
        const uroCard = ai.hand[uroHandIdx];
        checkSparkconCancelBeforeAction(ai, uroCard, () => {
          const curIdx = ai.hand.findIndex(c => c && (c.uid === uroCard.uid || c === uroCard));
          if (curIdx !== -1) activateUroborosSpecialSummon(ai, curIdx);
        });
        return true;
      }
    }

    let summonIdx = -1;
    if (diff === 'HARD') {
      let bestScore = -999;
      ai.hand.forEach((c, idx) => {
        if (c && c.type === 'Monster' && !c.cannotNormalSummon && !c.isSpy && c.id !== 'M04') {
          const sc = getAIMonsterSummonPriority(ai, player, c);
          if (sc > bestScore) {
            bestScore = sc;
            summonIdx = idx;
          }
        }
      });
    } else if (diff !== 'EASY') {
      summonIdx = ai.hand.findIndex(c =>
        c.type === 'Monster' && !c.cannotNormalSummon && !c.isSpy && c.id !== 'M04' && c.id !== 'M03'
      );
    }
    if (summonIdx === -1) {
      summonIdx = ai.hand.findIndex(c =>
        c.type === 'Monster' && !c.cannotNormalSummon && !c.isSpy && c.id !== 'M04'
      );
    }

    if (summonIdx !== -1) {
      const summoned = ai.hand.splice(summonIdx, 1)[0];
      resetCardStateForZoneChange(summoned);
      summoned.state = 'Stand';
      if (summoned.id === 'NM04') summoned.permPowerMod += 1;
      ai.board[emptySlot] = summoned;

      showCardShowcaseBanner(summoned, 'AI อัญเชิญยูนิต!', `ลงช่องที่ ${emptySlot + 1} (Power ${getEffectivePower(summoned, ai)})`, '#f59e0b');
      setLog(`🤖 AI อัญเชิญ "${summoned.name}" ลงช่องที่ ${emptySlot + 1}!`);

      if (summoned.id === 'M01') {
        let bestTarget = -1;
        let maxPwr = -1;
        player.board.forEach((m, idx) => {
          if (m && m.id !== 'NM05' && !m.immuneToEnemyEffectsUntilEndOfTurn && getEffectivePower(m, player) > maxPwr) {
            maxPwr = getEffectivePower(m, player);
            bestTarget = idx;
          }
        });
        if (bestTarget !== -1) {
          checkSparkconCancelBeforeAction(ai, summoned, () => {
            destroyBoardMonster(player, bestTarget, false, true);
            setLog(`💥 [AI บาคุจิต] อัญเชิญลงสนามและทำลายมอนสเตอร์ช่องที่ ${bestTarget + 1} ของคุณ!`);
            playSlotAnimation(true, bestTarget, 'fx-target-hit');
            renderGame();
          });
        }
      } else if (summoned.id !== 'NM04' && ((summoned.id && summoned.id.startsWith('RP')) || (Array.isArray(summoned.effects) && summoned.effects.some(e => e.trigger === 'ON_SUMMON')))) {
        EffectEngine.triggerCardEffects(summoned, 'ON_SUMMON', {
          caster: ai,
          opponent: player,
          sourceCard: summoned,
          sourceSlot: emptySlot,
          isAI: true,
          isNormalSummon: true
        });
      }

      if (summoned.id === 'BT02_02') checkSparkconCancelBeforeAction(ai, summoned, () => triggerHibanaSummonSkill(ai));
      if (summoned.id === 'BT02_03') checkSparkconCancelBeforeAction(ai, summoned, () => triggerMeganeHanabiSummonSkill(ai));
      if (summoned.id === 'BT02_11') checkSparkconCancelBeforeAction(ai, summoned, () => triggerUroborosSummonHeal(ai, summoned));
      if (summoned.id === 'BT02_12') checkSparkconCancelBeforeAction(ai, summoned, () => triggerMastermindSummonNemesis(ai));
      if (summoned.id === 'BT02_13') checkSparkconCancelBeforeAction(ai, summoned, () => triggerNemesisSummonDestroy(ai));
      if (summoned.id === 'KL05' || (summoned.name && summoned.name.includes('THE BLIGHT'))) checkSparkconCancelBeforeAction(ai, summoned, () => triggerBlightSummonSkill(ai));
      if (summoned.id === 'KL06' || (summoned.name && summoned.name.includes('THE GHOST FACE'))) checkSparkconCancelBeforeAction(ai, summoned, () => triggerGhostFaceSummonSkill(ai));
      if (summoned.id === 'KL07' || (summoned.name && summoned.name.includes('THE XENOMORPH'))) checkSparkconCancelBeforeAction(ai, summoned, () => triggerXenomorphSummonSkill(ai, summoned));
      if (summoned.id === 'KL08' || (summoned.name && summoned.name.includes('THE EXECUTIONER'))) checkSparkconCancelBeforeAction(ai, summoned, () => triggerExecutionerSummonSkill(ai, summoned));
      if (summoned.id === 'BT03_07') checkSparkconCancelBeforeAction(ai, summoned, () => triggerAzazelSummonSkill(ai));

      renderGame();
      return true;
    }
  }

  if (diff === 'EASY') return false;

  // ==================== สเต็ปที่ 3: กดใช้สกิลของมอนสเตอร์บนสนามทีละ 1 สกิล ====================
  for (let slotIdx = 0; slotIdx < 3; slotIdx++) {
    const m = ai.board[slotIdx];
    if (!m) continue;

    // 3.0 พเทอราโนดอน (DN04) โม่กองตัวเอง 2 ใบแล้วจั่ว 1 ใบ
    if (m.id === 'DN04' && !m.usedSkills.pteranodon_mill_draw && ai.deck.length >= 3) {
      const eff = (m.effects || []).find(e => e.id === 'pteranodon_mill_draw');
      if (eff && EffectEngine.canActivateEffect(eff, { caster: ai, opponent: player, sourceCard: m, sourceSlot: slotIdx, isAI: true }).ok) {
        m.usedSkills.pteranodon_mill_draw = true;
        showCardShowcaseBanner(m, 'AI ใช้สกิลพเทอราโนดอน!', '🦖 โม่กองการ์ด 2 ใบลงนรก แล้วจั่วการ์ด 1 ใบ!', '#16a34a');
        EffectEngine.activateSpecificEffect(eff, { caster: ai, opponent: player, sourceCard: m, sourceSlot: slotIdx, isAI: true });
        playSlotAnimation(false, slotIdx, 'fx-skill-glow');
        return true;
      }
    }

    // 3.0.2 เวโลซิแรปเตอร์ (DN02) Rest ตัวเองเพื่อบัฟไดโนตัวอื่นบนสนาม +2
    if (m.id === 'DN02' && m.state === 'Stand' && !m.usedSkills.raptor_buff) {
      const otherDino = ai.board.find((ally, idx) => ally && idx !== slotIdx && hasCardTribe(ally, 'ไดโน') && ally.state === 'Stand');
      if (otherDino) {
        checkSparkconCancelBeforeAction(ai, m, () => {
          m.state = 'Rest';
          m.usedSkills.raptor_buff = true;
          otherDino.tempPowerMod += 2;
          showCardShowcaseBanner(m, 'AI ใช้สกิลเวโลซิแรปเตอร์!', `🦖 Rest ตัวเอง บัฟพลังให้ "${otherDino.name}" +2 จนจบเทิร์น!`, '#16a34a');
          setLog(`🦖 [AI เวโลซิแรปเตอร์] Rest ตัวเองเพื่อเพิ่มพลังให้ "${otherDino.name}" +2 จนจบเทิร์น!`);
          renderGame();
          playSlotAnimation(false, slotIdx, 'fx-skill-glow');
        });
        return true;
      }
    }

    // 3.0.3 นักวางแผนน้อย มารอน (RP08) สั่งใช้งานบนสนาม (1 ครั้ง/เทิร์น)
    if (m.id === 'RP08' && (!m.usedSkills || !m.usedSkills.marronActivatedThisTurn) && Array.isArray(ai.graveyard) && ai.graveyard.length > 0) {
      checkSparkconCancelBeforeAction(ai, m, () => {
        handleMarronBoardActivation(ai, slotIdx);
        playSlotAnimation(false, slotIdx, 'fx-skill-glow');
      });
      return true;
    }

    // 3.0.4 TRAILBLAZER (RD01) สั่งใช้งานบนสนาม (1 ครั้ง/เทิร์น)
    if (m.id === 'RD01' && (!m.usedSkills || !m.usedSkills.trailblazerActivatedThisTurn) && Array.isArray(ai.graveyard) && ai.graveyard.length > 0) {
      // ระดับ HARD: ถ้ามี SUNDAY (RD07) อยู่ในนรกเพียงใบเดียว อย่าเพิ่งเอาการ์ดในนรกกลับเข้ากองจน SUNDAY หาย
      const nonSundayGraveCount = (ai.graveyard || []).filter(c => c && c.id !== 'RD07').length;
      if (diff !== 'HARD' || nonSundayGraveCount > 0 || ai.deck.length <= 3) {
        checkSparkconCancelBeforeAction(ai, m, () => {
          handleTrailblazerBoardActivation(ai, slotIdx);
          playSlotAnimation(false, slotIdx, 'fx-skill-glow');
        });
        return true;
      }
    }

    // 3.0.5 (ระดับ HARD) น้องฮานาบิจาง (BT02_01): สั่งใช้งานบนสนาม 1/เทิร์น นำตัวเองกลับขึ้นมือและเก็บ ฮิบานะ หรือ การประสานแห่งปีติสุข จากนรกขึ้นมือ
    if (diff === 'HARD' && m.id === 'BT02_01' && !m.hanabiUsedThisTurn) {
      const hasRecoverTarget = (ai.graveyard || []).some(c =>
        c && ((c.name && (c.name.includes('ฮิบานะ') || c.name.includes('การประสานแห่ง'))) || c.id === 'BT02_07' || c.id === 'BT02_02' || c.id === 'BT02_05')
      );
      const hasSparkcon = ai.board.some(ally => ally && ally.id === 'BT02_04' && (ally.sparkconBounceTriggerCountThisTurn || 0) < 2);
      if (hasRecoverTarget || hasSparkcon) {
        checkSparkconCancelBeforeAction(ai, m, () => {
          handleHanabiBoardActivation(ai, slotIdx);
          playSlotAnimation(false, slotIdx, 'fx-skill-glow');
        });
        return true;
      }
    }

    // 3.0.6 ลิลิธ (BT03_08): นำการ์ดจากนรกเข้ามิติมืด 1 ใบ
    if (m.id === 'BT03_08' && (!m.usedSkills || !m.usedSkills.lilithUsedThisTurn) && Array.isArray(ai.graveyard) && ai.graveyard.length > 0) {
      handleLilithBoardActivation(ai, slotIdx);
      playSlotAnimation(false, slotIdx, 'fx-skill-glow');
      return true;
    }

    // 3.0.7 แอสตารอธ (BT03_09): นำการ์ดจากกอง/นรกเข้ามิติมืด และจั่ว 1 ใบ
    if (m.id === 'BT03_09' && (!m.usedSkills || !m.usedSkills.astarothUsedThisTurn) && (ai.deck.length > 0 || ai.graveyard.length > 0)) {
      handleAstarothBoardActivation(ai, slotIdx);
      playSlotAnimation(false, slotIdx, 'fx-skill-glow');
      return true;
    }

    // 3.1 โทโดโรจิต (M02) เก็บบาคุจิต
    if (m.id === 'M02' && !m.usedSkills.todoroRecover) {
      const bakuIdx = ai.graveyard.findIndex(c => c.id === 'M01');
      if (bakuIdx !== -1) {
        checkSparkconCancelBeforeAction(ai, m, () => {
          const curBakuIdx = ai.graveyard.findIndex(c => c.id === 'M01');
          if (curBakuIdx !== -1) {
            const baku = ai.graveyard.splice(curBakuIdx, 1)[0];
            resetCardStateForZoneChange(baku);
            ai.hand.push(baku);
            m.usedSkills.todoroRecover = true;
            showCardShowcaseBanner(m, 'AI ใช้สกิลยูนิต!', '❄️ นำ "บาคุจิต" จากกองนรกกลับขึ้นมือ!', '#38bdf8');
            setLog('🤖 [AI โทโดโรจิต] นำ "บาคุจิต" จากกองนรกขึ้นมือ!');
            renderGame();
            playSlotAnimation(false, slotIdx, 'fx-skill-glow');
          }
        });
        return true;
      }
    }

    // 3.2 โทโดโรจิต (M02) โม่กองผู้เล่น
    if (diff === 'HARD' && m.id === 'M02' && !m.usedSkills.todoroMill && ai.hand.length >= 3 && player.deck.length > 0) {
      checkSparkconCancelBeforeAction(ai, m, () => {
        const discarded = spliceBestAIDiscard(ai) || ai.hand.pop();
        if (!discarded) return;
        resetCardStateForZoneChange(discarded);
        ai.graveyard.push(discarded);
        if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(ai, discarded);
        const milled = player.deck.pop();
        resetCardStateForZoneChange(milled);
        player.graveyard.push(milled);
        m.usedSkills.todoroMill = true;
        showCardShowcaseBanner(m, 'AI ใช้สกิลยูนิต!', `❄️ โม่การ์ด "${milled.name}" จากกองคุณลงนรก!`, '#38bdf8');
        setLog(`❄️ [AI โทโดโรจิต] ทิ้ง "${discarded.name}" และโม่ "${milled.name}" จากกองคุณลงนรก!`);
        renderGame();
        playSlotAnimation(false, slotIdx, 'fx-skill-glow');
      });
      return true;
    }

    // 3.3 ฮออ์กส์ฟีม (M06) ค้นหาเอ็นเดจิต
    const hasEndeInHand = ai.hand.some(c => c.id === 'M05');
    if (m.id === 'M06' && !m.usedSkills.hawksSearch && !hasEndeInHand && getEffectivePower(m, ai) >= 2) {
      if (ai.graveyard.some(c => c.id === 'M05') || ai.deck.some(c => c.id === 'M05')) {
        const zone = ai.graveyard.some(c => c.id === 'M05') ? 'grave' : 'deck';
        checkSparkconCancelBeforeAction(ai, m, () => {
          showCardShowcaseBanner(m, 'AI ใช้สกิลยูนิต!', '🦅 ลดพลัง -2 ค้นหา "เอ็นเดจิต" ขึ้นมือ!', '#38bdf8');
          executeHawksSearch(ai, slotIdx, zone);
          playSlotAnimation(false, slotIdx, 'fx-skill-glow');
        });
        return true;
      }
    }

    // 3.4 ทหารพรานเหนือ (NM03)
    if (m.id === 'NM03' && !m.usedSkills.rangerTarget) {
      checkSparkconCancelBeforeAction(ai, m, () => {
        let enemySlotIdx = -1;
        if (diff === 'HARD') {
          let maxP = -999;
          player.board.forEach((em, idx) => {
            if (em && em.id !== 'NM05' && !isMonsterImmuneToEnemyEffects(em, player)) {
              const p = getEffectivePower(em, player);
              if (p > maxP) { maxP = p; enemySlotIdx = idx; }
            }
          });
        } else {
          enemySlotIdx = player.board.findIndex(em => em && em.id !== 'NM05' && !em.immuneToEnemyEffectsUntilEndOfTurn);
        }
        if (enemySlotIdx !== -1) {
          const enemyTarget = player.board[enemySlotIdx];
          enemyTarget.permPowerMod -= 1;
          m.usedSkills.rangerTarget = true;
          showCardShowcaseBanner(m, 'AI ใช้สกิลทหารพรานเหนือ!', `🏹 ลดพลังของ "${enemyTarget.name}" ลง 1!`, '#16a34a');
          setLog(`🏹 [AI ทหารพรานเหนือ] ลดพลังโจมตีของ "${enemyTarget.name}" ลง 1!`);
          renderGame();
          playSlotAnimation(false, slotIdx, 'fx-skill-glow');
          playSlotAnimation(true, enemySlotIdx, 'fx-target-hit');
        } else {
          m.permPowerMod += 1;
          m.usedSkills.rangerTarget = true;
          showCardShowcaseBanner(m, 'AI ใช้สกิลทหารพรานเหนือ!', '🏹 เพิ่มพลังโจมตีให้ตัวเอง +1!', '#16a34a');
          setLog('🏹 [AI ทหารพรานเหนือ] เพิ่มพลังโจมตีให้ตัวเอง +1!');
          renderGame();
          playSlotAnimation(false, slotIdx, 'fx-skill-glow');
        }
      });
      return true;
    }

    // 3.5 โอนามิ ผู้ทำลายโลก (DM01) เรียกโรเซเลีย
    if (m.id === 'DM01' && !m.usedSkills.onamiSummon && ai.hand.length > 0 && ai.board.some(s => s === null)) {
      const roseliaInGrave = ai.graveyard.findIndex(c => c.id === 'DM02');
      const roseliaInDeck = ai.deck.findIndex(c => c.id === 'DM02');
      if (roseliaInGrave !== -1 || roseliaInDeck !== -1) {
        checkSparkconCancelBeforeAction(ai, m, () => {
          let discardIdx = ai.hand.findIndex(c => c.id === 'DM05');
          if (discardIdx === -1) discardIdx = 0;
          const discarded = ai.hand.splice(discardIdx, 1)[0];
          resetCardStateForZoneChange(discarded);
          ai.graveyard.push(discarded);

          if (discarded.id === 'DM05' && player.hand.length > 0) {
            if (typeof showCardShowcaseBanner === 'function') {
              showCardShowcaseBanner(discarded, 'สกิลซึรุรุทำงาน!', '🍬 ถูกทิ้งจากสกิลโอนามิ -> บังคับคุณเลือกทิ้งการ์ดบนมือ 1 ใบ!', '#a855f7', 1300);
            }
            promptOpponentDiscard(player, 1, '🍬 ซึรุรุของฝ่ายตรงข้ามทำงาน: เลือกการ์ดบนมือของคุณ 1 ใบเพื่อทิ้งลงนรก');
          }

          const rGrave = ai.graveyard.findIndex(c => c.id === 'DM02');
          const rDeck = ai.deck.findIndex(c => c.id === 'DM02');
          if (rGrave === -1 && rDeck === -1) return;
          const roselia = rGrave !== -1
            ? ai.graveyard.splice(rGrave, 1)[0]
            : ai.deck.splice(rDeck, 1)[0];
          if (rGrave === -1) ai.deck = shuffleDeck(ai.deck);
          resetCardStateForZoneChange(roselia);
          roselia.immuneToEnemyEffectsUntilEndOfTurn = true;
          const targetEmpty = ai.board.findIndex(s => s === null);
          if (targetEmpty !== -1) {
            ai.board[targetEmpty] = roselia;
            m.usedSkills.onamiSummon = true;
            showCardShowcaseBanner(roselia, 'AI สกิลคู่หูโอนามิ!', '🌊 อัญเชิญ "โรเซเลีย" ลงสนามเข้าสู่สถานะคู่หู!', '#ec4899');
            setLog('🌊 [AI โอนามิ] อัญเชิญ "โรเซเลีย" ลงสนามเข้าสู่สถานะคู่หู!');
            renderGame();
          }
        });
        return true;
      }
    }

    // 3.6 โรเซเลีย (DM02) Rest จั่วการ์ด
    if (m.id === 'DM02' && m.state === 'Stand' && isPartnerActive(ai) && ai.hand.length <= 2) {
      checkSparkconCancelBeforeAction(ai, m, () => {
        m.state = 'Rest';
        drawCards(ai, 1);
        showCardShowcaseBanner(m, 'AI สกิลคู่หูโรเซเลีย!', '🌹 เปลี่ยนเป็น Rest เพื่อจั่วการ์ด 1 ใบ!', '#ec4899');
        setLog('🌹 [AI คู่หู - โรเซเลีย] เปลี่ยนเป็น Rest เพื่อจั่วการ์ด 1 ใบ!');
        renderGame();
        playSlotAnimation(false, slotIdx, 'fx-skill-glow');
      });
      return true;
    }

    // 3.7 เอ็นเดจิต (M05) กดบัฟพลัง +2
    if (m.id === 'M05' && !m.usedSkills.endeBoost && canContestantAttack(ai, m).allowed) {
      const hasHawksOnBoard = ai.board.some(ally => ally && ally.id === 'M06');
      const curPwr = getEffectivePower(m, ai);
      const needBoostToKill = player.board.some(em => em && em.id !== 'NM05' && getEffectivePower(em, player) >= curPwr && getEffectivePower(em, player) < curPwr + 2);
      if (diff !== 'HARD' || hasHawksOnBoard || needBoostToKill) {
        showCardShowcaseBanner(m, 'AI ใช้สกิลเอ็นเดจิต!', '🔥 เพิ่มพลังโจมตี +2 จนจบเทิร์น!', '#dc2626');
        triggerEndeSkill(ai, slotIdx);
        renderGame();
        playSlotAnimation(false, slotIdx, 'fx-skill-glow');
        return true;
      }
    }

    // 3.8 สกิล ACTIVATE_MAIN ของยูนิต (รองรับทั้งเด็คปีศาจ, เด็คโอ็ต และยูนิตทุกใบที่มีสกิลสั่งใช้)
    if (Array.isArray(m.effects)) {
      if (m.id === 'OM02' && (m.usedSkills && m.usedSkills.aiBankUsedThisTurn || ai.hand.length < 2)) continue;
      const eff = m.effects.find(e =>
        e.trigger === 'ACTIVATE_MAIN' &&
        (!m.usedSkills || !m.usedSkills[e.id]) &&
        EffectEngine.canActivateEffect(e, { caster: ai, opponent: player, sourceCard: m, sourceSlot: slotIdx, isAI: true }).ok
      );
      if (eff) {
        m.usedSkills = m.usedSkills || {};
        m.usedSkills[eff.id] = true;
        if (m.id === 'OM02') m.usedSkills.aiBankUsedThisTurn = true;
        showCardShowcaseBanner(m, 'AI ใช้สกิลยูนิต!', `⚡ ${eff.label || m.name}`, '#a855f7');
        EffectEngine.activateSpecificEffect(eff, { caster: ai, opponent: player, sourceCard: m, sourceSlot: slotIdx, isAI: true });
        playSlotAnimation(false, slotIdx, 'fx-skill-glow');
        return true;
      }
    }
  }

      // ==================== สเต็ปที่ 4: การ์ดอนาคต (DM09 - DM14) ทีละใบ ====================
  if (diff === 'HARD' && !ai.futureUsedThisTurn) {
    const futureHandIdx = ai.hand.findIndex(c =>
      c.futureBaseId && ai.board.some(m => m !== null && m.id === c.futureBaseId)
    );
    if (futureHandIdx !== -1) {
      const futureCard = ai.hand[futureHandIdx];
      const baseSlotIdx = ai.board.findIndex(m => m !== null && m.id === futureCard.futureBaseId);
      if (baseSlotIdx !== -1) {
        checkSparkconCancelBeforeAction(ai, futureCard, () => {
          const curHIdx = ai.hand.findIndex(c => c && (c.uid === futureCard.uid || c === futureCard));
          const curSlotIdx = ai.board.findIndex(m => m !== null && m.id === futureCard.futureBaseId);
          if (curHIdx !== -1 && curSlotIdx !== -1) {
            showCardShowcaseBanner(futureCard, 'AI อัญเชิญการ์ดอนาคต!', `🌌 ส่ง "${futureCard.futureBaseName}" ไปมิติมืด!`, '#6366f1');
            executeFutureSummon(ai, player, curHIdx, curSlotIdx);
          }
        }, () => {
          ai.futureUsedThisTurn = true;
        });
        return true;
      }
    }
  }

  // ==================== สเต็ปที่ 5: สกิล Leader (L01 มายฮีโร่ เดจิต / L04 ศูนย์วิจัยไดโน) ====================
  if (ai.leader.id === 'L01' && !ai.leader.abilityUsedThisTurn) {
    const targetSlot = ai.board.findIndex(m => m !== null && m.state === 'Stand' && m.id !== 'NM05');
    if (targetSlot !== -1) {
      const targetAlly = ai.board[targetSlot];
      if (targetAlly) {
        targetAlly.tempPowerMod += 1;
        ai.leader.abilityUsedThisTurn = true;
        showCardShowcaseBanner(ai.leader, 'AI ใช้สกิล Leader!', `👑 เพิ่มพลังให้ "${targetAlly.name}" +1!`, '#ec4899');
        setLog(`👑 [AI มายฮีโร่ เดจิต] เพิ่มพลังให้ "${targetAlly.name}" +1 จนจบเทิร์น!`);
        renderGame();
        playSlotAnimation(false, targetSlot, 'fx-skill-glow');
      }
      return true;
    }
  }

  if (ai.leader.id === 'L04' && !ai.leader.abilityUsedThisTurn) {
    const dinoGraveIdx = ai.graveyard.findIndex(c => c && c.type === 'Monster' && hasCardTribe(c, 'ไดโน'));
    if (dinoGraveIdx !== -1) {
      const recovered = ai.graveyard.splice(dinoGraveIdx, 1)[0];
      resetCardStateForZoneChange(recovered);
      ai.hand.push(recovered);
      ai.leader.abilityUsedThisTurn = true;
      showCardShowcaseBanner(ai.leader, 'AI ใช้สกิลศูนย์วิจัยไดโน!', `🦖 นำ "${recovered.name}" จากนรกขึ้นมือ!`, '#10b981');
      setLog(`👑 [AI ศูนย์วิจัยไดโน] นำ "${recovered.name}" จากนรกขึ้นมือ!`);
      renderGame();
      return true;
    }
  }

  if (ai.leader.id === 'L08' && !ai.leader.abilityUsedThisTurn) {
    const isSpell = (c) => c && (c.type === 'NormalSpell' || c.type === 'ReactionSpell' || c.type === 'NSpell' || c.type === 'RSpell');
    if ((ai.deck || []).some(isSpell) || (ai.graveyard || []).some(isSpell)) {
      if (handleRangdaoLeaderActivation(ai)) {
        playSlotAnimation(false, 'leader', 'fx-skill-glow');
        return true;
      }
    }
  }

  // ==================== สเต็ปที่ 6: การ์ดเวทมนตร์ของ AI ====================
  if (ai.spellQuota.normalUsed < 1) {
    const casted = aiCastBestNormalSpell(ai, player, diff);
    if (casted) return true;
  }

  return false;
}

function executeAISpellCast(ai, spellIdx, applySpellEffect, sendToDarkDimension = false) {
  const spell = ai.hand.splice(spellIdx, 1)[0];
  ai.spellQuota.normalUsed += 1;
  resetCardStateForZoneChange(spell);
  if (sendToDarkDimension) {
    if (!ai.darkDimension) ai.darkDimension = [];
    ai.darkDimension.push(spell);
  } else {
    ai.graveyard.push(spell);
  }
  checkSparkconCancelBeforeAction(ai, spell, () => {
    applySpellEffect(spell);
  });
  return true;
}

function aiCastBestNormalSpell(ai, player, diff) {
  // 0.1 DNA กลายพันธุ์ (DNS01)
  const dns01Idx = ai.hand.findIndex(c => c.id === 'DNS01');
  if (dns01Idx !== -1 && ai.deck.some(c => c && c.type === 'Monster' && hasCardTribe(c, 'ไดโน'))) {
    return executeAISpellCast(ai, dns01Idx, (spell) => {
      const picked = [];
      for (let i = 0; i < 2; i++) {
        const dIdx = ai.deck.findIndex(c => c && c.type === 'Monster' && hasCardTribe(c, 'ไดโน'));
        if (dIdx === -1) break;
        const card = ai.deck.splice(dIdx, 1)[0];
        resetCardStateForZoneChange(card);
        ai.hand.push(card);
        picked.push(card.name);
      }
      ai.deck = shuffleDeck(ai.deck);
      showCardShowcaseBanner(spell, 'AI ใช้การ์ดเวทมนตร์!', `🧬 ค้นหา "${picked.join(', ')}" ขึ้นมือ!`, '#10b981');
      setLog(`🧬 AI ใช้เวทย์ "DNA กลายพันธุ์" ค้นหา "${picked.join(', ')}" จากกองขึ้นมือ!`);
      renderGame();
    });
  }

  // 0.2 ระบบกรงกักกันล้มเหลว (DNS02)
  const dns02Idx = ai.hand.findIndex(c => c.id === 'DNS02');
  if (dns02Idx !== -1 && ai.board.some(m => m !== null && hasCardTribe(m, 'ไดโน'))) {
    return executeAISpellCast(ai, dns02Idx, (spell) => {
      ai.board.forEach(m => { if (m && hasCardTribe(m, 'ไดโน')) m.tempPowerMod += 1; });
      showCardShowcaseBanner(spell, 'AI ใช้การ์ดเวทมนตร์!', '🦖 ยูนิทเผ่าไดโนทุกใบพลัง +1 จนจบเทิร์น!', '#10b981');
      setLog('🦖 AI ใช้เวทย์ "ระบบกรงกักกันล้มเหลว" เพิ่มพลังให้เผ่าไดโนทุกใบ +1 จนจบเทิร์น!');
      renderGame();
    });
  }

  // 1. เชี่ย หุ้นตก (S02)
  const s02Idx = ai.hand.findIndex(c => c.id === 'S02');
  if (s02Idx !== -1 && player.board.some(m => m !== null && m.id !== 'NM05' && !isMonsterImmuneToEnemyEffects(m, player))) {
    return executeAISpellCast(ai, s02Idx, (spell) => {
      player.board.forEach(m => { if (m && !isMonsterImmuneToEnemyEffects(m, player)) m.tempPowerMod -= 3; });
      showCardShowcaseBanner(spell, 'AI ใช้การ์ดเวทมนตร์!', '📉 ลดพลังยูนิทของคุณทุกใบลง 3 จนจบเทิร์น!', '#10b981');
      setLog('📉 AI ใช้เวทย์ "เชี่ย หุ้นตก" ลดพลังยูนิทของคุณทุกใบลง 3 จนจบเทิร์น!');
      renderGame();
    });
  }

  // 2. เบิกเนตรแห่งแสง (DS01)
  const ds01Idx = ai.hand.findIndex(c => c.id === 'DS01');
  if (ds01Idx !== -1) {
    return executeAISpellCast(ai, ds01Idx, (spell) => {
      const drawCnt = ai.graveyard.length >= 5 ? 2 : 1;
      drawCards(ai, drawCnt);
      const ally = ai.board.find(m => m !== null && m.id !== 'NM05');
      if (ally) ally.tempPowerMod += 1;
      showCardShowcaseBanner(spell, 'AI ใช้การ์ดเวทมนตร์!', `✨ จั่วการ์ด ${drawCnt} ใบ และบัฟพลัง +1!`, '#10b981');
      setLog(`✨ AI ใช้เวทย์ "เบิกเนตรแห่งแสง" จั่วการ์ด ${drawCnt} ใบ และบัฟพลัง +1!`);
      renderGame();
    });
  }

  if (diff !== 'HARD') return false;

  // 3. โอ็ยใครเหยียบตีน!!! (S01)
  const s01Idx = ai.hand.findIndex(c => c.id === 'S01');
  let enemySlot = -1;
  let maxEnemyPwr = -999;
  player.board.forEach((m, idx) => {
    if (m !== null && m.id !== 'NM05' && !isMonsterImmuneToEnemyEffects(m, player)) {
      const p = getEffectivePower(m, player);
      if (p > maxEnemyPwr) { maxEnemyPwr = p; enemySlot = idx; }
    }
  });
  if (s01Idx !== -1 && ai.hand.length >= 2 && enemySlot !== -1) {
    return executeAISpellCast(ai, s01Idx, (spell) => {
      const discarded = spliceBestAIDiscard(ai, { excludeUid: spell.uid }) || ai.hand.pop();
      if (discarded) {
        resetCardStateForZoneChange(discarded);
        ai.graveyard.push(discarded);
        if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(ai, discarded);
      }
      showCardShowcaseBanner(spell, 'AI ใช้การ์ดเวทมนตร์!', `🦶 ทิ้ง "${discarded ? discarded.name : ''}" ทำลายยูนิตช่องที่ ${enemySlot + 1}!`, '#10b981');
      destroyBoardMonster(player, enemySlot, false, true);
      setLog(`🦶 AI ใช้เวทย์ "โอ็ยใครเหยียบตีน!!!" ทิ้ง "${discarded ? discarded.name : ''}" เพื่อทำลายมอนสเตอร์ของคุณ!`);
      renderGame();
      playSlotAnimation(true, enemySlot, 'fx-target-hit');
    });
  }

  // 4. ระเบิดปูพรม (NS03)
  const ns03Idx = ai.hand.findIndex(c => c.id === 'NS03');
  const hasSoldiers = ai.board.some(m => m && (m.id === 'NM02' || m.id === 'NM03' || m.id === 'NM04'));
  if (ns03Idx !== -1 && hasSoldiers) {
    return executeAISpellCast(ai, ns03Idx, (spell) => {
      const cCount = ai.board.filter(m => m && m.id === 'NM04').length;
      const rCount = ai.board.filter(m => m && m.id === 'NM03').length;
      const lCount = ai.board.filter(m => m && m.id === 'NM02').length;
      if (cCount > 0) ai.board.forEach(m => { if (m && isNueaCard(m)) m.tempPowerMod += cCount; });
      if (lCount > 0) ai.board.forEach(m => { if (m) m.indestructibleUntilNextTurn = true; });
      for (let k = 0; k < rCount; k++) {
        let targetIdx = -1, bestP = -999;
        player.board.forEach((m, idx) => {
          if (m !== null && m.id !== 'NM05' && !isMonsterImmuneToEnemyEffects(m, player)) {
            const p = getEffectivePower(m, player);
            if (p > bestP) { bestP = p; targetIdx = idx; }
          }
        });
        if (targetIdx !== -1) destroyBoardMonster(player, targetIdx, false, true);
      }
      showCardShowcaseBanner(spell, 'AI ใช้การ์ดเวทมนตร์!', '💣 แสดงผลระเบิดปูพรมตามทหารบนสนาม!', '#10b981');
      setLog('💣 AI ใช้เวทย์ "ระเบิดปูพรม" แสดงผลตามยูนิตทหารบนสนาม!');
      renderGame();
    });
  }

  // 5. จีวรบิน (NS05)
  const ns05Idx = ai.hand.findIndex(c => c.id === 'NS05');
  if (ns05Idx !== -1 && enemySlot !== -1 && !isMonsterImmuneToEnemyEffects(player.board[enemySlot], player)) {
    return executeAISpellCast(ai, ns05Idx, (spell) => {
      let curEnemySlot = -1, bestP = -999;
      player.board.forEach((m, idx) => {
        if (m !== null && m.id !== 'NM05' && !isMonsterImmuneToEnemyEffects(m, player) && !m.isUltimateMadoka && m.id !== 'MD09') {
          const p = getEffectivePower(m, player) + (m.state === 'Stand' ? 2 : 0);
          if (p > bestP) { bestP = p; curEnemySlot = idx; }
        }
      });
      if (curEnemySlot !== -1) {
        const bounced = player.board[curEnemySlot];
        player.board[curEnemySlot] = null;
        resetCardStateForZoneChange(bounced);
        player.hand.push(bounced);
        showCardShowcaseBanner(spell, 'AI ใช้การ์ดเวทมนตร์!', `🌪️ ส่ง "${bounced.name}" ของคุณกลับขึ้นมือ!`, '#10b981');
        setLog(`🌪️ AI ใช้เวทย์ "จีวรบิน" ดีด "${bounced.name}" ของคุณกลับขึ้นมือ!`);
      }
      renderGame();
    });
  }

  // 5.5 🎭 การประสานแห่งปีติสุข (BT02_07) - อัญเชิญฟิวชั่น สปาร์กซี่คอน (BT02_04)
  const bt02_07Idx = ai.hand.findIndex(c => c && c.id === 'BT02_07');
  if (bt02_07Idx !== -1) {
    const isFusionTarget = c => c && (c.id === 'BT02_04' || isFusionMonster(c));
    const hasFusionInPool = ai.hand.some(isFusionTarget) || ai.deck.some(isFusionTarget) || ai.graveyard.some(isFusionTarget);
    if (hasFusionInPool) {
      const hanabiMats = [];
      const hibanaMats = [];
      ai.hand.forEach((c, idx) => {
        if (c && idx !== bt02_07Idx && c.type === 'Monster') {
          if (isHanabiCard(c)) hanabiMats.push({ card: c, zone: 'hand' });
          if (isHibanaCard(c)) hibanaMats.push({ card: c, zone: 'hand' });
        }
      });
      ai.board.forEach((m, idx) => {
        if (m && m.type === 'Monster') {
          if (isHanabiCard(m)) hanabiMats.push({ card: m, zone: 'board', slot: idx });
          if (isHibanaCard(m)) hibanaMats.push({ card: m, zone: 'board', slot: idx });
        }
      });
      let chosenH = null, chosenB = null;
      for (const h of hanabiMats) {
        const b = hibanaMats.find(x => x.card.uid !== h.card.uid);
        if (b) { chosenH = h; chosenB = b; break; }
      }
      if (chosenH && chosenB) {
        return executeAISpellCast(ai, bt02_07Idx, (spell) => {
          triggerHimekoSpellBuff(ai);
          [chosenH, chosenB].forEach(mat => {
            if (mat.zone === 'hand') {
              const idx = ai.hand.findIndex(c => c && c.uid === mat.card.uid);
              if (idx !== -1) {
                const d = ai.hand.splice(idx, 1)[0];
                resetCardStateForZoneChange(d);
                ai.graveyard.push(d);
              }
            } else {
              const m = ai.board[mat.slot];
              if (m && m.uid === mat.card.uid) {
                ai.board[mat.slot] = null;
                resetCardStateForZoneChange(m);
                ai.graveyard.push(m);
              }
            }
          });
          let summonedFusion = null;
          let fIdx = ai.hand.findIndex(isFusionTarget);
          if (fIdx !== -1) summonedFusion = ai.hand.splice(fIdx, 1)[0];
          else {
            fIdx = ai.deck.findIndex(isFusionTarget);
            if (fIdx !== -1) {
              summonedFusion = ai.deck.splice(fIdx, 1)[0];
              ai.deck = shuffleDeck(ai.deck);
            } else {
              fIdx = ai.graveyard.findIndex(isFusionTarget);
              if (fIdx !== -1) summonedFusion = ai.graveyard.splice(fIdx, 1)[0];
            }
          }
          if (summonedFusion) {
            resetCardStateForZoneChange(summonedFusion);
            summonedFusion.state = 'Stand';
            let targetSlot = ai.board.findIndex(s => s === null);
            if (targetSlot === -1) {
              targetSlot = pickBestAIOverwriteSlot(ai);
              sendOverwrittenMonsterToGrave(ai, targetSlot);
            }
            ai.board[targetSlot] = summonedFusion;
            summonedFusion._fusionFxPlayed = true;
            if (window.SummonFx && typeof SummonFx.playFusion === 'function') {
              SummonFx.playFusion({
                fusionCard: summonedFusion,
                materials: [chosenH.card, chosenB.card],
                side: 'ai',
                slotIndex: targetSlot
              });
            } else {
              showCardShowcaseBanner(summonedFusion, '🎭 AI อัญเชิญฟิวชั่น!', 'รวมร่าง "ฮานาบิ" + "ฮิบานะ" -> อัญเชิญ "สปาร์กซี่คอน"!', '#a855f7', 1500);
            }
            setLog(`🎭 [AI การประสานแห่งปีติสุข] ส่ง "${chosenH.card.name}" และ "${chosenB.card.name}" ลงนรก -> อัญเชิญฟิวชั่น "${summonedFusion.name}" ลงช่องที่ ${targetSlot + 1}!`);
          }
          renderGame();
        });
      }
    }
  }

  // 5.6 💥 สองตัวป่วน (BT02_06) - ยก ฮานาบิ/ฮิบานะ ฝั่งเรา 1 ใบ และดีดการ์ดฝั่งตรงข้าม 1 ใบขึ้นมือ
  const bt02_06Idx = ai.hand.findIndex(c => c && c.id === 'BT02_06');
  if (bt02_06Idx !== -1) {
    const ourAllies = ai.board.map((m, idx) => (m && isHanabiOrHibanaCard(m) && m.id !== 'BT02_04' ? { m, slot: idx } : null)).filter(Boolean);
    const oppUnits = player.board.map((m, idx) => (m && m.id !== 'NM05' && !isMonsterImmuneToEnemyEffects(m, player) && !m.isUltimateMadoka && m.id !== 'MD09' ? { m, slot: idx } : null)).filter(Boolean);
    if (ourAllies.length > 0 && oppUnits.length > 0) {
      return executeAISpellCast(ai, bt02_06Idx, (spell) => {
        triggerHimekoSpellBuff(ai);
        const allyTarget = ourAllies.find(a => a.m.state === 'Rest' || a.m.hanabiUsedThisTurn) || ourAllies[0];
        oppUnits.sort((a, b) => getEffectivePower(b.m, player) - getEffectivePower(a.m, player));
        const oppTarget = oppUnits[0];
        if (allyTarget && ai.board[allyTarget.slot]) {
          const bAlly = ai.board[allyTarget.slot];
          ai.board[allyTarget.slot] = null;
          resetCardStateForZoneChange(bAlly);
          ai.hand.push(bAlly);
          notifyCardReturnedToHand(ai, bAlly);
        }
        if (oppTarget && player.board[oppTarget.slot]) {
          const bOpp = player.board[oppTarget.slot];
          player.board[oppTarget.slot] = null;
          resetCardStateForZoneChange(bOpp);
          player.hand.push(bOpp);
          showCardShowcaseBanner(spell, 'AI ใช้เวทมนตร์ สองตัวป่วน!', `🌪️ ยก "${allyTarget.m.name}" & ดีด "${bOpp.name}" ของคุณกลับขึ้นมือ!`, '#a855f7');
          setLog(`🌪️ [AI สองตัวป่วน] ยก "${allyTarget.m.name}" และดีด "${bOpp.name}" ของคุณกลับขึ้นมือ!`);
        }
        renderGame();
      });
    }
  }

  // 5.7 💣 ระเบิดฮานาบิ (BT02_08) - จ่าย 1 HP ยก ฮานาบิ/ฮิบานะ กลับมือ + โม่ 1 (ใช้เมื่อมี สปาร์กซี่คอน บนสนามเพื่อยิงทำลายฟรี หรือรีเซ็ตตัวที่ Rest)
  const bt02_08Idx = ai.hand.findIndex(c => c && c.id === 'BT02_08');
  if (bt02_08Idx !== -1 && ai.leader.hp >= 3) {
    const hasSparkcon = ai.board.some(m => m && m.id === 'BT02_04' && (m.sparkconBounceTriggerCountThisTurn || 0) < 2);
    const bounceCandidates = ai.board.map((m, idx) => (m && isHanabiOrHibanaCard(m) && m.id !== 'BT02_04' ? { m, slot: idx } : null)).filter(Boolean);
    if (bounceCandidates.length > 0 && (hasSparkcon || bounceCandidates.some(a => a.m.hanabiUsedThisTurn))) {
      return executeAISpellCast(ai, bt02_08Idx, (spell) => {
        triggerHimekoSpellBuff(ai);
        ai.leader.hp = Math.max(1, ai.leader.hp - 1);
        if (typeof fxLeaderDamage === 'function') fxLeaderDamage(ai);
        const pick = bounceCandidates.find(a => a.m.hanabiUsedThisTurn || a.m.state === 'Rest') || bounceCandidates[0];
        if (pick && ai.board[pick.slot]) {
          const bAlly = ai.board[pick.slot];
          ai.board[pick.slot] = null;
          resetCardStateForZoneChange(bAlly);
          ai.hand.push(bAlly);
          notifyCardReturnedToHand(ai, bAlly);
          if (ai.deck.length > 0) {
            const milled = ai.deck.pop();
            resetCardStateForZoneChange(milled);
            ai.graveyard.push(milled);
          }
          showCardShowcaseBanner(spell, 'AI ใช้เวทมนตร์ ระเบิดฮานาบิ!', `💣 จ่าย 1 HP ยก "${bAlly.name}" กลับขึ้นมือ และโม่กอง 1 ใบ!`, '#a855f7');
          setLog(`💣 [AI ระเบิดฮานาบิ] จ่าย 1 HP นำ "${bAlly.name}" กลับขึ้นมือ และส่งใบบนสุดของกองลงนรก!`);
        }
        renderGame();
      });
    }
  }

  // 6. หมอสนามเหนือ (NS02) / หมอไพร่เหนือ (NS01)
  const ns02Idx = ai.hand.findIndex(c => c.id === 'NS02');
  if (ns02Idx !== -1 && ai.graveyard.some(c => isSoldierCard(c))) {
    return executeAISpellCast(ai, ns02Idx, (spell) => {
      const gIdx = ai.graveyard.findIndex(c => isSoldierCard(c));
      if (gIdx !== -1) {
        const rec = ai.graveyard.splice(gIdx, 1)[0];
        resetCardStateForZoneChange(rec);
        ai.hand.push(rec);
        showCardShowcaseBanner(spell, 'AI ใช้การ์ดเวทมนตร์!', `✨ เก็บ "${rec.name}" จากนรกขึ้นมือ!`, '#10b981');
        setLog(`✨ AI ใช้ "หมอสนามเหนือ" เก็บ "${rec.name}" จากนรกขึ้นมือ!`);
      }
      renderGame();
    });
  }

  const ns01Idx = ai.hand.findIndex(c => c.id === 'NS01');
  if (ns01Idx !== -1 && ai.graveyard.some(c => isPhraiCard(c))) {
    return executeAISpellCast(ai, ns01Idx, (spell) => {
      const gIdx = ai.graveyard.findIndex(c => isPhraiCard(c));
      if (gIdx !== -1) {
        const rec = ai.graveyard.splice(gIdx, 1)[0];
        resetCardStateForZoneChange(rec);
        ai.hand.push(rec);
        showCardShowcaseBanner(spell, 'AI ใช้การ์ดเวทมนตร์!', `✨ เก็บ "${rec.name}" จากนรกขึ้นมือ!`, '#10b981');
        setLog(`✨ AI ใช้ "หมอไพร่เหนือ" เก็บ "${rec.name}" จากนรกขึ้นมือ!`);
      }
      renderGame();
    });
  }

  // 7. เวทเด็คโอ็ต (OS01 ท่าไม้ตาย(มั้ง) / OS02 โดนแน่มึง)
  const osIdx = ai.hand.findIndex(c => c.id === 'OS01' || c.id === 'OS02');
  if (osIdx !== -1) {
    const spell = ai.hand[osIdx];
    const eff = (spell.effects || []).find(e => e.trigger === 'CAST_SPELL' || e.trigger === 'ON_CAST');
    if (eff && EffectEngine.canActivateEffect(eff, { caster: ai, opponent: player, sourceCard: spell, isAI: true }).ok) {
      return executeAISpellCast(ai, osIdx, (sp) => {
        showCardShowcaseBanner(sp, 'AI ใช้การ์ดเวทมนตร์!', `🤪 ${sp.name}!`, '#f97316');
        EffectEngine.activateSpecificEffect(eff, { caster: ai, opponent: player, sourceCard: sp, isAI: true });
      });
    }
  }

  // 8. เวทเด็คมาโดกะ: Soul Gem (MD11)
  const md11Idx = ai.hand.findIndex(c => c.id === 'MD11');
  if (md11Idx !== -1) {
    return executeAISpellCast(ai, md11Idx, (spell) => {
      let ultimateCard = null;
      let fromHand = false;
      const hIdx = ai.hand.findIndex(c => c && (c.id === 'MD09' || (c.name && c.name.toLowerCase().includes('ultimate madoka'))));
      if (hIdx !== -1) {
        ultimateCard = ai.hand.splice(hIdx, 1)[0];
        fromHand = true;
      } else {
        const dIdx = ai.deck.findIndex(c => c && (c.id === 'MD09' || (c.name && c.name.toLowerCase().includes('ultimate madoka'))));
        if (dIdx !== -1) {
          ultimateCard = ai.deck.splice(dIdx, 1)[0];
          ai.deck = shuffleDeck(ai.deck);
        } else {
          const gIdx = ai.graveyard.findIndex(c => c && (c.id === 'MD09' || (c.name && c.name.toLowerCase().includes('ultimate madoka'))));
          if (gIdx !== -1) {
            ultimateCard = ai.graveyard.splice(gIdx, 1)[0];
          }
        }
      }
      if (ultimateCard) {
        resetCardStateForZoneChange(ultimateCard);
        ai.darkDimension.push(ultimateCard);
        if (fromHand) {
          drawCards(ai, 1);
          setLog('✨ [AI Soul Gem] ส่ง Soul Gem และ Ultimate Madoka จากมือไปมิติมืด -> จั่วการ์ด 1 ใบ!');
        } else {
          setLog('✨ [AI Soul Gem] ส่ง Soul Gem และ Ultimate Madoka จากกอง/นรกไปมิติมืดเรียบร้อย!');
        }
      } else {
        setLog('✨ [AI Soul Gem] ส่ง Soul Gem เข้าสู่มิติมืดเรียบร้อย!');
      }
      showCardShowcaseBanner(spell, 'AI ใช้การ์ดเวทมนตร์!', '✨ ส่ง Soul Gem และ Ultimate Madoka เข้าสู่มิติมืด!', '#f472b6');
      renderGame();
    }, true);
  }

  // 8.1 เวทเด็คมาโดกะ: ความรักที่แท้จริง (BT01_12)
  const bt12Idx = ai.hand.findIndex(c => c && c.id === 'BT01_12');
  if (bt12Idx !== -1) {
    return executeAISpellCast(ai, bt12Idx, (spell) => {
      setLog('💖 [AI ความรักที่แท้จริง] นำเข้าสู่มิติมืด! ยูนิท AI ไม่ถูกทำลายจากความสามารถของอีกฝ่าย!');
      if (typeof showCardShowcaseBanner === 'function') {
        showCardShowcaseBanner(spell, 'AI ใช้การ์ดเวทมนตร์!', '💖 ความรักที่แท้จริง เข้าสู่มิติมืด!', '#ec4899');
      }
      renderGame();
    }, true);
  }

  // 9. เวทเด็คมาโดกะ: หัวใจของสาวน้อยเวทมนตร์ (MD10)
  const md10Idx = ai.hand.findIndex(c => c.id === 'MD10');
  if (md10Idx !== -1 && ai.deck.length > 0) {
    return executeAISpellCast(ai, md10Idx, (spell) => {
      const sentNames = [];
      for (let k = 0; k < 2 && ai.deck.length > 0; k++) {
        const mgIdx = ai.deck.findIndex(c => c && hasCardTribe(c, 'สาวน้อยเวทมนตร์') && !ai.graveyard.some(g => g.name === c.name));
        const pickIdx = mgIdx !== -1 ? mgIdx : 0;
        const sent = ai.deck.splice(pickIdx, 1)[0];
        resetCardStateForZoneChange(sent);
        ai.graveyard.push(sent);
        sentNames.push(sent.name);
      }
      ai.deck = shuffleDeck(ai.deck);
      drawCards(ai, 1);
      showCardShowcaseBanner(spell, 'AI ใช้การ์ดเวทมนตร์!', `💖 ส่ง "${sentNames.join(', ')}" ลงนรก & จั่ว 1 ใบ!`, '#f472b6');
      setLog(`💖 AI ใช้เวทย์ "หัวใจของสาวน้อยเวทมนตร์" ส่ง "${sentNames.join(', ')}" ลงนรก สับกอง แล้วจั่ว 1 ใบ!`);
      renderGame();
    });
  }

  // 10. ผู้นำพาความโชคดี เอโพน่า (RP10)
  const rp10Idx = ai.hand.findIndex(c => c && c.id === 'RP10');
  if (rp10Idx !== -1 && ai.deck.length > 0 && ai.board.some(m => m !== null)) {
    return executeAISpellCast(ai, rp10Idx, (spell) => {
      const milled = ai.deck.shift();
      if (milled) {
        resetCardStateForZoneChange(milled);
        ai.graveyard.push(milled);
      }

      let bestTarget = null;
      let maxP = -1;
      ai.board.forEach(m => {
        if (m) {
          const p = getEffectivePower(m, ai);
          if (p > maxP) { maxP = p; bestTarget = m; }
        }
      });
      if (bestTarget) {
        bestTarget.tempPowerMod += 2;
      }
      showCardShowcaseBanner(spell, 'AI ใช้การ์ดเวทมนตร์ เอโพน่า!', `🍀 โม่การ์ด 1 ใบ และเพิ่มพลังให้ "${bestTarget ? bestTarget.name : 'ยูนิท'}" +2 จนจบเทิร์น!`, '#2563eb');
      setLog(`🍀 [AI เอโพน่า] ทิ้งท็อปกอง 1 ใบ ("${milled ? milled.name : '-'}") -> เพิ่มพลังให้ "${bestTarget ? bestTarget.name : 'ยูนิท'}" +2 หน่วยจนจบเทิร์น!`);
      renderGame();
    });
  }

  // 11. มิโกะต้นไม้แห่งชีวิต เอเลน (RP11)
  const rp11Idx = ai.hand.findIndex(c => c && c.id === 'RP11');
  if (rp11Idx !== -1 && (ai.graveyard || []).length >= 2) {
    executeElenHandSkill(ai, ai.hand[rp11Idx], rp11Idx);
    return true;
  }

  // 12. WARP TRACKER (RD08)
  const rd08Idx = ai.hand.findIndex(c => c && c.id === 'RD08');
  if (rd08Idx !== -1 && ai.deck.some(c => c && c.type === 'Monster' && hasCardTribe(c, 'รางดาว'))) {
    return executeAISpellCast(ai, rd08Idx, (spell) => {
      triggerHimekoSpellBuff(ai);
      const picked = [];
      for (let i = 0; i < 2; i++) {
        const dIdx = ai.deck.findIndex(c => c && c.type === 'Monster' && hasCardTribe(c, 'รางดาว'));
        if (dIdx === -1) break;
        const card = ai.deck.splice(dIdx, 1)[0];
        resetCardStateForZoneChange(card);
        ai.hand.push(card);
        picked.push(card.name);
      }
      ai.deck = shuffleDeck(ai.deck);
      showCardShowcaseBanner(spell, 'AI ใช้เวทมนตร์ WARP TRACKER!', `🌌 ค้นหายูนิทรางดาว (${picked.join(', ')}) ขึ้นมือ!`, '#38bdf8');
      setLog(`🌌 [AI WARP TRACKER] ค้นหายูนิทรางดาว (${picked.join(', ')}) จากกองขึ้นมือ!`);
      renderGame();
    });
  }

  // 13. ASTRAL EXPRESS (RD09)
  const rd09Idx = ai.hand.findIndex(c => c && c.id === 'RD09');
  if (rd09Idx !== -1 && ai.board.some(m => m !== null && hasCardTribe(m, 'รางดาว'))) {
    return executeAISpellCast(ai, rd09Idx, (spell) => {
      triggerHimekoSpellBuff(ai);
      ai.board.forEach(m => {
        if (m && hasCardTribe(m, 'รางดาว')) m.tempPowerMod += 1;
      });
      showCardShowcaseBanner(spell, 'AI ใช้เวทมนตร์ ASTRAL EXPRESS!', '🚂 ยูนิทเผ่ารางดาวทุกใบพลัง +1 จนจบเทิร์น!', '#38bdf8');
      setLog('🚂 [AI ASTRAL EXPRESS] ยูนิทเผ่ารางดาวบนสนามทุกใบพลังโจมตี +1 จนจบเทิร์น!');
      renderGame();
    });
  }

  // 14. OMNIPRESENT EVIL (KL12)
  const kl12Idx = ai.hand.findIndex(c => c && (c.id === 'KL12' || (c.name && c.name.includes('OMNIPRESENT EVIL'))));
  if (kl12Idx !== -1) {
    return executeAISpellCast(ai, kl12Idx, (spell) => {
      drawCards(player, 2);
      applyLeaderEffectDamage(player, 1, '😈 [AI OMNIPRESENT EVIL] เมื่อใช้งาน -> ลีดเดอร์ของคุณเสีย HP 1 หน่วย!');
      showCardShowcaseBanner(spell, 'AI ใช้เวทมนตร์ OMNIPRESENT EVIL!', '😈 คุณจั่วการ์ด 2 ใบ และลีดเดอร์ของคุณเสีย HP 1 หน่วย!', '#dc2626');
      setLog('😈 [AI OMNIPRESENT EVIL] คุณจั่วการ์ด 2 ใบ และลีดเดอร์ของคุณเสีย HP 1 หน่วย!');
      renderGame();
    });
  }

  // 15. (ระดับ HARD) จิตไนท์อาย รู้อนาคต (BT01_03) / หน่วยข่าวกรอง (NS04) / หนึ่งเดียวเพื่อทุกสิ่ง (S03) / ทุกสิ่งเพื่อหนึ่งเดียว (S04) และเวททั่วไปที่มี CAST_SPELL
  for (let hIdx = 0; hIdx < ai.hand.length; hIdx++) {
    const sp = ai.hand[hIdx];
    if (!sp || sp.type !== 'NormalSpell') continue;
    // S03 (Rest 1 ฮีล 1): ใช้เฉพาะตอนเลือดลีดเดอร์ลด หรือมี โทโคยาจิต (BT01_02) ที่ลุกฟรีได้
    if (sp.id === 'S03') {
      const hasTokoya = ai.board.some(m => m && m.id === 'BT01_02' && m.state === 'Stand' && !m.tokoyaRestUsedThisTurn);
      if (ai.leader.hp >= ai.leader.maxHp && !hasTokoya) continue;
      if (!hasTokoya && ai.leader.hp > 3) continue;
    }
    // S04 (Rest 2 มอบตียูนิตตายแล้วเบิร์นลีดเดอร์ 1): ใช้เฉพาะเมื่อมีตัวโจมตีตัวที่ 3 หรือมี โทโคยาจิต
    if (sp.id === 'S04') {
      const standCount = ai.board.filter(m => m && m.state === 'Stand' && m.id !== 'NM05').length;
      const hasTokoya = ai.board.some(m => m && m.id === 'BT01_02' && m.state === 'Stand' && !m.tokoyaRestUsedThisTurn);
      if (standCount < 3 && !hasTokoya) continue;
      if (!player.board.some(m => m !== null)) continue;
    }
    const eff = (sp.effects || []).find(e => e.trigger === 'CAST_SPELL' || e.trigger === 'ON_CAST');
    if (eff && EffectEngine.canActivateEffect(eff, { caster: ai, opponent: player, sourceCard: sp, spellHandIndex: hIdx, excludeHandIndex: hIdx, isAI: true }).ok) {
      return executeAISpellCast(ai, hIdx, (usedSp) => {
        showCardShowcaseBanner(usedSp, 'AI ใช้การ์ดเวทมนตร์!', `✨ ${usedSp.name}!`, '#38bdf8');
        EffectEngine.activateSpecificEffect(eff, { caster: ai, opponent: player, sourceCard: usedSp, isAI: true });
      });
    }
  }

  return false;
}

// 🧠 สมองกล AI ช่วง Battle Phase (เว้นจังหวะการตีแต่ละตัวให้ผู้เล่นมองเห็นชัดเจน)
let _aiBattlePhaseBlockedCount = 0;
function aiPlayBattlePhase(slotIndex) {
  if (aiTurnAborted()) {
    _aiBattlePhaseBlockedCount = 0;
    return;
  }
  // ถ้ามีหน้าต่างคำถาม หรือกำลังรอผลของสกิล ให้ AI หยุดรอก่อนโจมตี
  if (isInteractionBlocked()) {
    _aiBattlePhaseBlockedCount++;
    if (_aiBattlePhaseBlockedCount > 10 && !isChoiceModalOpen() && !isInterceptModalOpen()) {
      gameState.isAttacking = false;
      gameState.pendingAction = null;
      gameState.isWaitingForChoice = false;
      _aiBattlePhaseBlockedCount = 0;
    }
    setTimeout(() => {
      aiPlayBattlePhase(slotIndex);
    }, 400);
    return;
  }
  _aiBattlePhaseBlockedCount = 0;
  const ai = gameState.ai;
  const player = gameState.player;
  const diff = aiConfig.difficulty;

  if (slotIndex >= 3) {
    // ตรวจสอบว่ามียูนิตที่ลุกขึ้น Stand จากสกิลออโต้ (เช่น อินโดมินัสเร็กซ์ / อินโดแรปเตอร์) หรือไม่
    const reStandSlot = ai.board.findIndex(m => m && m.state === 'Stand' && m.id !== 'NM05' && canContestantAttack(ai, m).allowed);
    if (reStandSlot !== -1) {
      setTimeout(() => aiPlayBattlePhase(reStandSlot), 900);
      return;
    }

    if (diff === 'HARD') {
      const emiSlot = ai.board.findIndex(m => m && m.id === 'DM08' && m.state === 'Rest' && !m.usedSkills.emiReattack);
      const hasDebirun = ai.board.some(m => m && m.id === 'DM04');
      if (emiSlot !== -1 && hasDebirun && ai.hand.length >= 3) {
        for (let i = 0; i < 3; i++) {
          const d = spliceBestAIDiscard(ai) || ai.hand.pop();
          if (d) {
            resetCardStateForZoneChange(d);
            ai.graveyard.push(d);
            if (typeof checkDiscardTriggers === 'function') checkDiscardTriggers(ai, d);
          }
        }
        ai.board[emiSlot].state = 'Stand';
        ai.board[emiSlot].usedSkills.emiReattack = true;
        showCardShowcaseBanner(ai.board[emiSlot], 'AI สกิลออโต้เอมิ!', '⚡ ทิ้งมือ 3 ใบ ลุกขึ้น Stand โจมตีอีกครั้ง!', '#f59e0b');
        setLog('⚡ [AI เอมิ] ทิ้งมือ 3 ใบเพื่อ Stand ลุกขึ้นมาโจมตีอีกครั้ง!');
        renderGame();
        playSlotAnimation(false, emiSlot, 'fx-skill-glow');
        setTimeout(() => aiPlayBattlePhase(emiSlot), 1100);
        return;
      }
    }
    setTimeout(endAITurn, 900);
    return;
  }

  // 🧠 ระดับ HARD: เลือกลำดับยูนิตที่จะโจมตีอย่างมีกลยุทธ์ แทนการไล่ช่อง 0 -> 1 -> 2 เสมอ
  if (diff === 'HARD') {
    const readySlots = [];
    for (let s = 0; s < 3; s++) {
      const m = ai.board[s];
      if (m && m.id !== 'NM05' && canContestantAttack(ai, m).allowed) {
        readySlots.push(s);
      }
    }
    if (readySlots.length === 0) {
      aiPlayBattlePhase(3);
      return;
    }
    // จัดลำดับตัวตี:
    // 1. ยูนิตที่มีสกิลทำลายยูนิตแล้วได้โบนัสก้อนโต/ลุกขึ้นตีซ้ำ (DN01 ทีเร็กซ์, DN06 อินโดมินัส, RD03 DAN HENG, KL05 THE BLIGHT, BT01_04, BT01_05, KG04) หรือยูนิตที่ลุกเองได้ (KG02, BT02_11)
    // 2. ยูนิตที่มีสกิลโจมตีลีดเดอร์สำเร็จ (DN07 อินโดแรปเตอร์, KL03 THE GHOUL, KL09 THE NURSE, DMM07, MD03)
    // 3. หากผู้เล่นมีตัวบล็อก Stand อยู่ ให้เอาตัวเล็ก/ตัวเคลียร์บอร์ดตีก่อนเพื่อเปิดทางให้ตัวใหญ่
    readySlots.sort((slotA, slotB) => {
      const mA = ai.board[slotA];
      const mB = ai.board[slotB];
      const scoreAttacker = (m) => {
        let sc = 0;
        const p = getEffectivePower(m, ai);
        const canKillSomeone = player.board.some(em => em && em.id !== 'NM05' && p > getEffectivePower(em, player));
        if (canKillSomeone && (m.id === 'DN01' || m.id === 'DN06' || m.id === 'RD03' || m.id === 'KL05' || m.id === 'BT01_04' || m.id === 'BT01_05' || m.id === 'KG04' || m.burnLeaderOnKill)) {
          sc += 80;
        }
        if (m.id === 'KL03' && ai.hand.length > 0 && player.board.some(em => em !== null)) sc += 90; // THE GHOUL ตีพร้อมทิ้งมือระเบิดตัวบล็อกก่อน!
        if (m.id === 'BT02_11' && !m.uroborosAttackedTwice && ai.hand.length < player.hand.length) sc += 75;
        if (m.id === 'KG02' && ai.hand.length > 0) sc += 70;
        if (m.id === 'MD05' && ai.graveyard.length > 0) sc += 50;
        if (m.beelzebubBuffThisTurn) sc += 65;
        return sc + p;
      };
      return scoreAttacker(mB) - scoreAttacker(mA);
    });
    slotIndex = readySlots[0];
  }

  const monster = ai.board[slotIndex];
  const check = canContestantAttack(ai, monster);
  if (!check.allowed || (monster && monster.id === 'NM05')) {
    aiPlayBattlePhase(diff === 'HARD' ? 0 : slotIndex + 1);
    return;
  }

  const nextStepSlot = (diff === 'HARD') ? 0 : (slotIndex + 1);
  const aiPower = getEffectivePower(monster, ai);
  const playerHasTsururu = player.board.some(m => m !== null && m.id === 'DM05');
  const playerHasUnknown = player.board.some(m => m !== null && (m.id === 'KL10' || (m.name && m.name.includes('THE UNKNOWN'))));
  const playerHasLucifer = Array.isArray(player.darkDimension) && player.darkDimension.some(d => d && d.id === 'DMS03');

  // ตรวจสอบจำนวนตัวบล็อกที่ Stand อยู่ของผู้เล่น และจำนวนตัวตีที่พร้อมโจมตีของ AI
  const playerStandBlockers = player.board.filter(m => m !== null && m.state === 'Stand' && m.id !== 'NM05');
  const aiReadyAttackersCount = ai.board.filter(m => m !== null && m.id !== 'NM05' && canContestantAttack(ai, m).allowed).length;
  const isNurseAttacker = (monster.id === 'KL09' || (monster.name && monster.name.includes('THE NURSE')));
  const isUnblockableBank = (monster.id === 'OM02' && ai.hand.some(c => c && c.id === 'OS03') && ai.spellQuota.reactionUsed < 1);
  const effectiveBlockerCount = isUnblockableBank ? 0 : (isNurseAttacker ? (playerStandBlockers.length >= 2 ? 1 : 0) : playerStandBlockers.length);

  // 🎯 1. เช็ก Lethal (ปิดเกมตบหน้าลีดเดอร์ผู้เล่นจน HP = 0 ทันที!)
  if (!playerHasUnknown && diff === 'HARD') {
    if (effectiveBlockerCount === 0 && player.leader.hp <= 1) {
      executeAttack(ai, player, slotIndex, 'leader', null, () => {
        setTimeout(() => aiPlayBattlePhase(nextStepSlot), 1150);
      });
      return;
    }
    // ถ้าจำนวนตัวตีของเรามากกว่าจำนวนตัวบล็อกของผู้เล่น + เลือดผู้เล่น ให้รุมตบหน้าลีดเดอร์เพื่อบังคับบล็อกและปิดเกม!
    if (aiReadyAttackersCount >= playerStandBlockers.length + player.leader.hp && (isUnblockableBank || isNurseAttacker || aiPower >= 2)) {
      executeAttack(ai, player, slotIndex, 'leader', null, () => {
        setTimeout(() => aiPlayBattlePhase(nextStepSlot), 1150);
      });
      return;
    }
    // ถ้าเป็น THE NURSE (เมื่อผู้เล่นมีตัว Stand แค่ 1 ใบ บล็อกไม่ได้) หรือ ไอแบงค์+เร็วขึ้นอีก หรือ อินโดแรปเตอร์ (ตบหน้าลีดเดอร์แล้วลุกฟรี)
    if ((isNurseAttacker && playerStandBlockers.length < 2) || isUnblockableBank || (monster.id === 'DN07' && (!monster.usedSkills || !monster.usedSkills.indoraptor_on_hit_leader) && effectiveBlockerCount === 0)) {
      executeAttack(ai, player, slotIndex, 'leader', null, () => {
        setTimeout(() => aiPlayBattlePhase(nextStepSlot), 1150);
      });
      return;
    }
  }

  let bestTargetSlot = -1;
  let bestTargetScore = -1;

  if (diff !== 'EASY') {
    player.board.forEach((m, idx) => {
      if (m && m.id !== 'NM05') {
        if (m.id === 'DM03' && playerHasTsururu) return;
        let pPower = getEffectivePower(m, player);
        const effAiPwr = (m.id === 'DMM01' && playerHasLucifer) ? Math.max(0, aiPower - 1) : aiPower;

        // ตรวจสอบว่า AI ชนะการต่อสู้นี้หรือไม่ (รวมสกิล เบลเซบับ บาปตะกละ ที่ชนะเมื่อพลังเท่ากัน)
        const canWinCleanly = (effAiPwr > pPower) || (effAiPwr === pPower && monster.beelzebubBuffThisTurn && !m.beelzebubBuffThisTurn);
        // ในระดับ HARD: หากตัวยืนของผู้เล่นเป็นภัยคุกคามสูง (พลัง >= 3 หรือเป็นคีย์การ์ดสำคัญ) และเรามีตัวตีเท่ากัน ให้ยอมแลก 1-1 ได้ถ้าคุ้ม
        const isHighThreat = pPower >= 3 || ['BT01_08', 'BT01_09', 'BT01_10', 'BT02_04', 'BT02_09', 'BT02_10', 'KL10', 'RD04', 'RD05', 'RD06'].includes(m.id);
        const canTradeWorthwhile = (diff === 'HARD' && effAiPwr === pPower && isHighThreat && !m.indestructibleUntilNextTurn && !m.protectedOnce && !(m.oatShieldAvailable && !m.oatShieldUsedThisTurn));

        if (canWinCleanly || canTradeWorthwhile) {
          let targetScore = pPower * 10;
          if (canWinCleanly) targetScore += 50;
          if (diff === 'HARD') {
            if (m.state === 'Stand') targetScore += 12; // ตัดตัวบล็อกที่ Stand อยู่ของผู้เล่น
            if (isHighThreat) targetScore += 25;
            if (m.indestructibleUntilNextTurn || m.protectedOnce || (m.oatShieldAvailable && !m.oatShieldUsedThisTurn)) {
              // ถ้าตีไปเขามีโล่กันตาย 1 ครั้ง ให้ลดความสำคัญลง ยกเว้นเรามี WELT (RD06) ยกเลิกอมตะ
              const weHaveWelt = ai.board.some(ally => ally && ally.id === 'RD06');
              if (!weHaveWelt) targetScore -= 45;
            }
          }
          if (targetScore > bestTargetScore) {
            bestTargetScore = targetScore;
            bestTargetSlot = idx;
          }
        }
      }
    });
  }

  if (bestTargetSlot !== -1) {
    executeAttack(ai, player, slotIndex, 'monster', bestTargetSlot, () => {
      setTimeout(() => aiPlayBattlePhase(nextStepSlot), 1150);
    });
  } else if (playerHasUnknown && player.board.some(m => m !== null)) {
    // บังคับตีมอนสเตอร์เพราะผู้เล่นมี THE UNKNOWN: ในระดับ HARD ให้เลือกตีตัวที่พลังต่ำสุดหรือตีตัว THE UNKNOWN เองถ้าสู้ไหว
    let targetSlot = player.board.findIndex(m => m !== null);
    if (diff === 'HARD') {
      let minP = 999;
      player.board.forEach((m, idx) => {
        if (m) {
          const p = getEffectivePower(m, player);
          if (p < minP) { minP = p; targetSlot = idx; }
        }
      });
    }
    if (targetSlot !== -1) {
      executeAttack(ai, player, slotIndex, 'monster', targetSlot, () => {
        setTimeout(() => aiPlayBattlePhase(nextStepSlot), 1150);
      });
    }
  } else {
    executeAttack(ai, player, slotIndex, 'leader', null, () => {
      setTimeout(() => aiPlayBattlePhase(nextStepSlot), 1150);
    });
  }
}

function endAITurn() {
  if (aiTurnAborted()) return;
  executeEndPhaseCleanup(gameState.ai);
  gameState.phase = 'End Phase';
  renderGame();

  setTimeout(() => {
    if (aiTurnAborted()) return; // มายอาจบเทิร์นไปแล้ว หรือเริ่มเกมใหม่ระหว่างรอ: ห้ามเริ่มเทิร์นผู้เล่นซ้ำ
    gameState.activeTurn = 'player';
    gameState.turnCount += 1;
    startPlayerTurn();
  }, 750);
}


/* ============================================================================
   หมวดที่ 9: ระบบแสดงคำอธิบายการ์ด (TOOLTIP + แตะค้างบนมือถือ) และ RENDER UI
   (พร้อมตรวจจับการ์ดที่เพิ่งลงสนามเพื่อเล่นแอนิเมชันอัตโนมัติ)
   ============================================================================ */
let previousBoardUids = {
  player: [null, null, null],
  ai: [null, null, null]
};

function getOrCreateTooltipElement() {
  let tooltip = document.getElementById('card-hover-tooltip');
  if (!tooltip) {
    tooltip = document.createElement('div');
    tooltip.id = 'card-hover-tooltip';
    tooltip.className = 'card-tooltip';
    document.body.appendChild(tooltip);
  }
  return tooltip;
}

function showCardTooltip(event, card, ownerContestant = null) {
  if (!card) return;
  const tooltip = getOrCreateTooltipElement();
  const ct = window.BOFCardText;
  const esc = ct ? ct.esc : (s => String(s || ''));
  const tone = ct ? ct.toneOf(card) : 'monster';
  tooltip.dataset.tone = tone;

  const chips = [];
  if (card.type === 'Monster') {
    const currentPwr = getEffectivePower(card, ownerContestant);
    const basePwr = card.basePower !== undefined ? card.basePower : card.power;
    const diff = currentPwr - basePwr;
    const diffCls = diff > 0 ? ' is-buffed' : (diff < 0 ? ' is-debuffed' : '');
    const diffTxt = diff !== 0 ? ` (${diff > 0 ? '+' : ''}${diff})` : '';
    chips.push(`<span class="um-stat${diffCls}">⚔ พลังโจมตี ${currentPwr}${diffTxt}</span>`);
  } else if (card.type === 'Leader') {
    const currentHp = card.hp !== undefined ? card.hp : (card.maxHp || 6);
    chips.push(`<span class="um-stat is-hp">❤️ HP ${currentHp}/${card.maxHp || 6}</span>`);
  }
  const typeTxt = ct ? ct.typeLabel(card.type) : (card.type || '');
  if (typeTxt) chips.push(`<span class="um-meta-chip is-type">${esc(typeTxt)}</span>`);
  if (card.tribe) chips.push(`<span class="um-meta-chip is-tribe">เผ่า ${esc(card.tribe)}</span>`);
  if (card.rarity) chips.push(`<span class="um-meta-chip is-rar rar-${esc(card.rarity)}">${esc(card.rarity)}</span>`);

  // แสดงสถานะ Stand/Rest เฉพาะการ์ดที่ยืนอยู่บนสนามจริงเท่านั้น (ไม่โผล่บนการ์ดในมือหรือหน้าจัดเด็ค)
  const isOnBoard = !!(ownerContestant && Array.isArray(ownerContestant.board) && ownerContestant.board.includes(card));
  if (card.type === 'Monster' && isOnBoard) {
    const st = card.state || 'Stand';
    chips.push(`<span class="um-meta-chip is-state${st === 'Rest' ? ' is-rest' : ''}">${st}</span>`);
  }

  const rawDesc = typeof getCardDescription === 'function' ? getCardDescription(card) : (card.desc || '');
  const descHtml = ct
    ? ct.formatAbilityHTML(rawDesc)
    : `<div class="um-ab-line"><span class="um-ab-txt">${esc(rawDesc || 'ไม่มีความสามารถพิเศษ')}</span></div>`;

  tooltip.innerHTML = `
    <div class="tooltip-header">
      <span class="tooltip-name">${esc(card.name)}</span>
    </div>
    <div class="um-meta-chips tooltip-chips">${chips.join('')}</div>
    <div class="um-ability-body tooltip-desc">${descHtml}</div>
  `;

  tooltip.style.display = 'block';
  moveCardTooltip(event);
}

function moveCardTooltip(event) {
  const tooltip = document.getElementById('card-hover-tooltip');
  if (!tooltip || tooltip.style.display === 'none') return;

  const offset = 16;
  let left = event.clientX + offset;
  let top = event.clientY + offset;

  const rect = tooltip.getBoundingClientRect();
  if (left + rect.width > window.innerWidth - 10) {
    left = event.clientX - rect.width - offset;
  }
  if (top + rect.height > window.innerHeight - 10) {
    top = event.clientY - rect.height - offset;
  }

  tooltip.style.left = `${Math.max(10, left)}px`;
  tooltip.style.top = `${Math.max(10, top)}px`;
}

function hideCardTooltip() {
  const tooltip = document.getElementById('card-hover-tooltip');
  if (tooltip) tooltip.style.display = 'none';
}

function attachCardTooltipEvents(element, card, ownerContestant = null) {
  element.addEventListener('mouseenter', (e) => {
    if (window.innerWidth > 768) showCardTooltip(e, card, ownerContestant);
  });
  element.addEventListener('mousemove', (e) => {
    if (window.innerWidth > 768) moveCardTooltip(e);
  });
  element.addEventListener('mouseleave', () => hideCardTooltip());
  element.addEventListener('click', () => hideCardTooltip());

  let touchTimer = null;
  element.addEventListener('touchstart', () => {
    touchTimer = setTimeout(() => {
      openCardDetailModal(card, ownerContestant);
    }, 450);
  }, { passive: true });

  element.addEventListener('touchend', () => {
    if (touchTimer) clearTimeout(touchTimer);
  });

  element.addEventListener('touchmove', () => {
    if (touchTimer) clearTimeout(touchTimer);
  });
}

function createCardElement(card, ownerContestant = null) {
  if (!card) {
    const emptyDiv = document.createElement('div');
    emptyDiv.className = 'card';
    return emptyDiv;
  }
  const effectivePower = getEffectivePower(card, ownerContestant);
  const div = document.createElement('div');
  div.className = `card ${card.type} ${card.state || ''}`;

  let statusTag = '';
  if (card.type === 'Monster') {
    if (card.burnLeaderOnKill) statusTag += '🔥';
    if (card.destroyAtEndOfTurn || card.returnFromDarkDimensionId) statusTag += '⏳';
    if (card.indestructibleUntilNextTurn || card.immuneToEnemyEffectsUntilEndOfTurn) statusTag += '🛡️';
  }

  const headerTypeText = card.tribe ? `${card.type} (${card.tribe}) ${statusTag}` : `${card.type} ${statusTag}`;

  const basePower = typeof card.power === 'number' ? card.power : effectivePower;
  const powerDiffCls = effectivePower > basePower ? ' is-buffed' : (effectivePower < basePower ? ' is-debuffed' : '');

  div.innerHTML = `
    <div class="card-art">
      <img src="${card.image}" alt="${card.name}">
    </div>
    <div class="card-name">${card.name} ${statusTag}</div>
    ${card.type === 'Monster'
      ? `<div class="card-power${powerDiffCls}"><span class="atk-ico" aria-hidden="true">⚔</span><span class="atk-val">${effectivePower}</span></div>`
      : ''
    }
  `;
  div.addEventListener('mouseenter', () => updateCardDetailPanel(card));
  div.addEventListener('click', () => updateCardDetailPanel(card));

  attachCardTooltipEvents(div, card, ownerContestant);
  return div;
}

function renderBoardSlots(containerId, contestant, isPlayerBoard) {
  ensureVisualEffectsStyles();
  const container = document.getElementById(containerId);
  const slots = container.querySelectorAll('.slot');
  const pendingAction = gameState.pendingAction;
  const pendingType = pendingAction ? pendingAction.type : null;
  const selectedHandCard = (gameState.selectedHandIndex !== null && gameState.player)
    ? gameState.player.hand[gameState.selectedHandIndex]
    : null;
  const sideKey = isPlayerBoard ? 'player' : 'ai';

  slots.forEach((slotEl, idx) => {
    slotEl.innerHTML = '';
    slotEl.classList.remove('valid-target', 'attack-target');

    const monster = contestant.board[idx];
    const prevUid = previousBoardUids[sideKey][idx];

    if (monster) {
      const cardEl = createCardElement(monster, contestant);
      if (isPlayerBoard && gameState.selectedAttackerSlot === idx) {
        cardEl.classList.add('selected-attacker');
      }
      if (isPlayerBoard && gameState.activeTurn === 'player' && !gameState.gameOver && !pendingType) {
        if (gameState.phase === 'Battle Phase' && typeof canContestantAttack === 'function' && canContestantAttack(contestant, monster).allowed) {
          cardEl.classList.add('is-ready-attack');
        } else if (
          gameState.phase === 'Main Phase' &&
          Array.isArray(monster.effects) &&
          typeof EffectEngine !== 'undefined' &&
          monster.effects.some(e =>
            e.trigger === 'ACTIVATE_MAIN' &&
            (!monster.usedSkills || !monster.usedSkills[e.id]) &&
            EffectEngine.canActivateEffect(e, { caster: contestant, opponent: gameState.ai, sourceCard: monster, sourceSlot: idx, isAI: false }).ok
          )
        ) {
          cardEl.classList.add('has-active-skill');
          const skillDot = document.createElement('span');
          skillDot.className = 'skill-ready-dot';
          skillDot.setAttribute('aria-hidden', 'true');
          skillDot.textContent = '⚡';
          cardEl.appendChild(skillDot);
        }
      }
      slotEl.appendChild(cardEl);
      // การ์ดใบใหม่ในช่องนี้ (ลงด้วยวิธีไหนก็ตาม) → เอฟเฟคโฮโลแตกตามระดับ (และคัตอินฟิวชั่นสำหรับตัวฟิวชั่น)
      if (monster.uid !== prevUid && window.SummonFx) {
        SummonFx.play(slotEl, cardEl);
        if (isFusionMonster(monster) && !monster._fusionFxPlayed && typeof SummonFx.playFusion === 'function') {
          SummonFx.playFusion({ fusionCard: monster, targetSlotEl: slotEl });
        }
        delete monster._fusionFxPlayed;
      }
      previousBoardUids[sideKey][idx] = monster.uid;

      if (isPlayerBoard) {
        const matchesModularPlayerTarget = pendingType === 'MODULAR_SELECT_TARGET' &&
          (pendingAction.targetZone === 'PLAYER_BOARD' || pendingAction.targetZone === 'ANY_BOARD') &&
          (!pendingAction.requireStand || monster.state === 'Stand') &&
          (!pendingAction.filterTribe || hasCardTribe(monster, pendingAction.filterTribe)) &&
          (!pendingAction.filterName || hasCardName(monster, pendingAction.filterName));

        if (
          (gameState.phase === 'Main Phase' && selectedHandCard && !selectedHandCard.isSpy && !pendingType) ||
          pendingType === 'JUTI_SELECT_SLOT' ||
          pendingType === 'CALL_FROM_EFFECT_SELECT_SLOT' ||
          matchesModularPlayerTarget
        ) {
          slotEl.classList.add('valid-target');
        }
      }

      if (!isPlayerBoard) {
        const matchesModularEnemyTarget = pendingType === 'MODULAR_SELECT_TARGET' &&
          (pendingAction.targetZone === 'OPPONENT_BOARD' || pendingAction.targetZone === 'ANY_BOARD');

        if (
          gameState.selectedAttackerSlot !== null ||
          matchesModularEnemyTarget
        ) {
          slotEl.classList.add('attack-target');
        }
      }
    } else {
      previousBoardUids[sideKey][idx] = null;
      slotEl.textContent = `ช่อง ${idx + 1}`;
      if (isPlayerBoard && gameState.activeTurn === 'player' && gameState.phase === 'Main Phase') {
        if (
          (selectedHandCard && !selectedHandCard.isSpy && !pendingType) ||
          pendingType === 'JUTI_SELECT_SLOT' ||
          pendingType === 'CALL_FROM_EFFECT_SELECT_SLOT'
        ) {
          slotEl.classList.add('valid-target');
        }
      }
      if (!isPlayerBoard && gameState.activeTurn === 'player' && gameState.phase === 'Main Phase' && selectedHandCard && selectedHandCard.isSpy && !pendingType) {
        slotEl.classList.add('attack-target');
      }
    }

    slotEl.onclick = () => isPlayerBoard ? handlePlayerSlotClick(idx) : handleAISlotClick(idx);
  });
}

// วางทับฟังก์ชัน renderGame เดิมในหมวดที่ 9 ของ game.js (ปรับข้อความโควตาและชื่อ Leader ให้กระชับบนมือถือ)
function renderGame() {
  const { player, ai } = gameState;
  if (!player || !ai) return;

  ensureZoneUIAndViewers();
  setupInGameControlBar();

  const isMobileView = window.isMobileUI ? window.isMobileUI() : window.innerWidth <= 768;

  document.getElementById('ai-deck-count').textContent = ai.deck.length;
  document.getElementById('ai-grave-count').textContent = ai.graveyard.length;
  document.getElementById('ai-hand-count').textContent = ai.hand.length;
  const aiHandVisual = document.getElementById('ai-hand-visual');
  if (aiHandVisual && aiHandVisual.dataset.count !== String(ai.hand.length)) {
    aiHandVisual.dataset.count = String(ai.hand.length);
    const visCount = Math.min(ai.hand.length, 10);
    aiHandVisual.innerHTML = '';
    for (let i = 0; i < visCount; i++) {
      const d = i - (visCount - 1) / 2;
      const backEl = document.createElement('span');
      backEl.className = 'ai-hand-card';
      backEl.style.setProperty('--ai-rot', `${(d * -3.2).toFixed(1)}deg`);
      backEl.style.setProperty('--ai-y', `${(Math.abs(d) * -1.1).toFixed(1)}px`);
      aiHandVisual.appendChild(backEl);
    }
  }
  const aiDarkCountEl = document.getElementById('ai-dark-count');
  if (aiDarkCountEl) aiDarkCountEl.textContent = ai.darkDimension.length;

  const renderHpPips = (hp, maxHp = 6) => {
    let html = '<span class="hp-pips" aria-hidden="true">';
    for (let i = 0; i < maxHp; i++) html += `<i${i >= hp ? ' class="is-lost"' : ''}></i>`;
    return html + '</span>';
  };

  // แสดงตัวการ์ดลีดเดอร์ของ AI เต็มใบ พร้อมหลอดเลือด ❤️ มุมซ้ายบน
  const aiLeaderBox = document.getElementById('ai-leader-box');
  if (aiLeaderBox) {
    aiLeaderBox.innerHTML = '';
    const aiLeaderCard = createCardElement(ai.leader, ai);
    const aiMaxHp = ai.leader.maxHp || 6;
    const aiHpBadge = document.createElement('div');
    aiHpBadge.className = 'leader-hp-badge' + (ai.leader.hp <= 2 ? ' is-low-hp' : '');
    aiHpBadge.innerHTML = `❤️ <span id="ai-leader-hp">${ai.leader.hp}</span>/${aiMaxHp}${renderHpPips(ai.leader.hp, aiMaxHp)}`;
    aiLeaderBox.appendChild(aiHpBadge);
    aiLeaderBox.appendChild(aiLeaderCard);

    if (gameState.selectedAttackerSlot !== null && !gameState.pendingAction) {
      aiLeaderBox.classList.add('attack-target');
    } else {
      aiLeaderBox.classList.remove('attack-target');
    }
    aiLeaderBox.onclick = null;
    aiLeaderBox.oncontextmenu = (e) => {
      e.preventDefault();
      hideCardTooltip();
      openCardDetailModal(ai.leader, ai, aiLeaderBox);
    };
    aiLeaderBox.onmouseenter = (e) => showCardTooltip(e, ai.leader, ai);
    aiLeaderBox.onmousemove = (e) => moveCardTooltip(e);
    aiLeaderBox.onmouseleave = () => hideCardTooltip();
  }

  const hasActiveLeaderSkill = Array.isArray(player.leader.effects) && player.leader.effects.some(e => e.trigger === 'ACTIVATE_LEADER');

  document.getElementById('player-deck-count').textContent = player.deck.length;
  document.getElementById('player-grave-count').textContent = player.graveyard.length;
  const playerDarkCountEl = document.getElementById('player-dark-count');
  if (playerDarkCountEl) playerDarkCountEl.textContent = player.darkDimension.length;

  const playerDarkBox = document.getElementById('player-dark-box');
  if (playerDarkBox) {
    if (typeof canActivateUltimateMadoka === 'function' && canActivateUltimateMadoka(player) && gameState.phase === 'Main Phase' && gameState.activeTurn === 'player') {
      playerDarkBox.style.boxShadow = '0 0 16px #ec4899';
      playerDarkBox.style.borderColor = '#ec4899';
      playerDarkBox.title = '✨ มิติมืด: มี "Ultimate Madoka" พร้อมสั่งใช้งานอัญเชิญลงสนาม! คลิกเพื่อเปิด';
    } else {
      playerDarkBox.style.boxShadow = '';
      playerDarkBox.style.borderColor = '';
      playerDarkBox.title = 'คลิกดูการ์ดในมิติมืดของคุณ';
    }
  }

  const playerGraveBox = document.getElementById('player-grave-box');
  if (playerGraveBox) {
    const canMomo = player.graveyard && player.graveyard.some(c => c && c.id === 'BT01_01') && !player.momoGraveUsedThisTurn && player.hand.length >= 1 && gameState.phase === 'Main Phase' && gameState.activeTurn === 'player';
    const canMosa = player.graveyard && player.graveyard.some(c => c && c.id === 'BT03_13') && player.hand.length >= 1 && gameState.phase === 'Main Phase' && gameState.activeTurn === 'player';
    if (canMomo || canMosa) {
      playerGraveBox.style.boxShadow = canMomo ? '0 0 16px #3ee08f' : '0 0 16px #0ea5e9';
      playerGraveBox.style.borderColor = canMomo ? '#3ee08f' : '#0ea5e9';
      playerGraveBox.title = canMomo
        ? '⚡ ดรอปโซน: มี "โมโมจิต" พร้อมสั่งใช้งานจากนรก! คลิกเพื่อเปิด'
        : '🌊 ดรอปโซน: มี "โมซาซอรัส" พร้อมสั่งใช้งานจากนรก! คลิกเพื่อเปิด';
    } else {
      playerGraveBox.style.boxShadow = '';
      playerGraveBox.style.borderColor = '';
      playerGraveBox.title = 'คลิกดูการ์ดในดรอปโซนของคุณ';
    }
  }

  // แสดงตัวการ์ดลีดเดอร์ของผู้เล่นเต็มใบ พร้อมหลอดเลือด ❤️ มุมซ้ายบน
  const playerLeaderBox = document.getElementById('player-leader-box');
  if (playerLeaderBox) {
    playerLeaderBox.innerHTML = '';
    const playerLeaderCard = createCardElement(player.leader, player);
    if (hasActiveLeaderSkill) {
      if (player.leader.abilityUsedThisTurn) {
        playerLeaderCard.style.filter = 'grayscale(0.4)';
      } else {
        playerLeaderCard.style.boxShadow = '0 0 16px rgba(250, 204, 21, 0.9)';
      }
    }
    const playerMaxHp = player.leader.maxHp || 6;
    const playerHpBadge = document.createElement('div');
    playerHpBadge.className = 'leader-hp-badge' + (player.leader.hp <= 2 ? ' is-low-hp' : '');
    playerHpBadge.innerHTML = `❤️ <span id="player-leader-hp">${player.leader.hp}</span>/${playerMaxHp}${renderHpPips(player.leader.hp, playerMaxHp)}`;
    playerLeaderBox.appendChild(playerHpBadge);
    playerLeaderBox.appendChild(playerLeaderCard);

    playerLeaderBox.style.cursor = 'pointer';
    playerLeaderBox.onclick = () => {
      hideCardTooltip();
      handlePlayerSlotClick('leader');
    };
    playerLeaderBox.oncontextmenu = (e) => {
      e.preventDefault();
      hideCardTooltip();
      openCardDetailModal(player.leader, player, playerLeaderBox);
    };
    playerLeaderBox.onmouseenter = (e) => showCardTooltip(e, player.leader, player);
    playerLeaderBox.onmousemove = (e) => moveCardTooltip(e);
    playerLeaderBox.onmouseleave = () => hideCardTooltip();
  }

  // แถบควบคุม (หน้าตา): ไอคอนเส้นจาก js/bof-icons.js + คลาสสถานะให้ css/hud.css ทำสี/โมชั่น
  // hudHtml เขียนใหม่เฉพาะเมื่อเนื้อหาเปลี่ยน ไม่งั้นโมชั่นของไอคอนเริ่มใหม่ทุกครั้งที่วาดกระดาน
  const myTurn = gameState.activeTurn === 'player';
  const turnEl = document.getElementById('turn-indicator');
  turnEl.textContent = isMobileView
    ? `${myTurn ? 'ตาคุณ' : 'ตาคู่แข่ง'} · T${gameState.turnCount}`
    : `Turn ${gameState.turnCount} (${myTurn ? 'ตาคุณ' : 'ตาอีกฝ่าย'})`;
  turnEl.parentElement.classList.toggle('is-my-turn', myTurn && !gameState.gameOver);
  const phaseEl = document.getElementById('phase-indicator');
  const phaseKey = gameState.phase === 'Main Phase' ? 'main' : gameState.phase === 'Battle Phase' ? 'battle' : 'other';
  phaseEl.dataset.phase = phaseKey;
  hudHtml(phaseEl, hudIcon(phaseKey === 'main' ? 'bolt' : phaseKey === 'battle' ? 'sword' : 'hourglass') + `<span>${gameState.phase}</span>`);

  const normalQuotaEl = document.getElementById('normal-spell-quota');
  const reactionQuotaEl = document.getElementById('reaction-spell-quota');
  const quotaHtml = (icon, used, label) => hudIcon(icon) + `<small class="q-label">${label}</small><b>${used}/1</b>`;
  hudHtml(normalQuotaEl, quotaHtml('spark', player.spellQuota.normalUsed, isMobileView ? '' : 'Normal Spell'));
  hudHtml(reactionQuotaEl, quotaHtml('shield', player.spellQuota.reactionUsed, isMobileView ? '' : 'Reaction Spell'));
  normalQuotaEl.classList.toggle('is-spent', player.spellQuota.normalUsed >= 1);
  reactionQuotaEl.classList.toggle('is-spent', player.spellQuota.reactionUsed >= 1);
  normalQuotaEl.title = `Normal Spell ที่ใช้ในเทิร์นนี้: ${player.spellQuota.normalUsed}/1`;
  reactionQuotaEl.title = `Reaction Spell ที่ใช้ในเทิร์นนี้: ${player.spellQuota.reactionUsed}/1`;

  const passBtn = document.getElementById('btn-pass-turn-inline');
  if (passBtn) {
    const isWaitingDefense = (typeof pvpState !== 'undefined' && pvpState.waitingForDefense);
    passBtn.disabled = (gameState.activeTurn !== 'player' || gameState.gameOver || isWaitingDefense);
    // มือถือ: ข้อความสั้นลงแต่ยังขึ้นต้น "เฟสถัดไป" ให้ตรงกับโหมดฝึกสอน · Main = ปุ่มสีฟ้า (โหมดฝึกอ้างถึงสีนี้)
    let state, icon, label;
    if (isWaitingDefense) {
      state = 'wait'; icon = 'hourglass'; label = isMobileView ? 'รออีกฝ่ายป้องกัน' : 'รออีกฝ่ายป้องกัน...';
    } else if (gameState.phase === 'Main Phase') {
      state = 'main'; icon = 'sword'; label = isMobileView ? 'เฟสถัดไป · ต่อสู้' : 'เฟสถัดไป (Battle Phase)';
    } else if (gameState.phase === 'Battle Phase') {
      state = 'battle'; icon = 'skip'; label = isMobileView ? 'เฟสถัดไป · จบเทิร์น' : 'เฟสถัดไป (จบเทิร์น)';
    } else {
      state = 'wait'; icon = 'hourglass'; label = isMobileView ? 'รอคู่แข่ง' : 'รอเทิร์นฝ่ายตรงข้าม...';
    }
    passBtn.style.background = '';
    passBtn.dataset.state = state;
    const battleExhausted = myTurn && !gameState.gameOver && !gameState.pendingAction && gameState.phase === 'Battle Phase' &&
      typeof canContestantAttack === 'function' && !player.board.some(m => m && canContestantAttack(player, m).allowed);
    passBtn.classList.toggle('is-turn-done', battleExhausted);
    hudHtml(passBtn, `<span class="pb-ico">${hudIcon(icon)}</span><span class="pb-label">${label}</span><span class="pb-shine" aria-hidden="true"></span>`);
  }

  renderBoardSlots('ai-board', ai, false);
  renderBoardSlots('player-board', player, true);

  const handContainer = document.getElementById('player-hand');
  handContainer.innerHTML = '';
  const pendingAction = gameState.pendingAction;
  const pendingType = pendingAction ? pendingAction.type : null;

  const shuffleBtn = document.getElementById('btn-shuffle-hand');
  if (shuffleBtn) shuffleBtn.disabled = gameState.activeTurn !== 'player' || !canShuffleHandNow();

  const handLen = player.hand.length;
  handContainer.dataset.handTight = handLen >= 9 ? '3' : handLen >= 7 ? '2' : handLen >= 5 ? '1' : '0';
  const fanStepDeg = Math.min(2.8, 14 / Math.max(handLen, 1));
  const fanArcY = handLen > 6 ? 1.1 : 1.9;
  const showPlayableCues = myTurn && !gameState.gameOver && !pendingType;

  player.hand.forEach((card, idx) => {
    const cardEl = createCardElement(card, player);
    const fanDelta = idx - (handLen - 1) / 2;
    cardEl.style.setProperty('--fan-rot', `${(fanDelta * fanStepDeg).toFixed(2)}deg`);
    cardEl.style.setProperty('--fan-y', `${(fanDelta * fanDelta * fanArcY).toFixed(1)}px`);

    if (gameState.selectedHandIndex === idx) {
      cardEl.classList.add('selected-hand');
    }
    if (
      pendingType === 'MODULAR_SELECT_TARGET' &&
      pendingAction.targetZone === 'PLAYER_HAND' &&
      (!pendingAction.excludeHandUid || card.uid !== pendingAction.excludeHandUid)
    ) {
      cardEl.classList.add('selected-mulligan');
    }
    const isDM07Ready = card.id === 'DM07' && player.unitsDestroyedThisTurn >= 2;
    const isMD08Ready = card.id === 'MD08' && player.attacksThisTurn >= 2 && player.attacksThisTurn <= 3 && player.board.some(m => m !== null);
    const isHybridReady = Array.isArray(card.hybridMaterials) && canSummonHybridCard(player, card);
    if (isDM07Ready) {
      cardEl.style.outline = '3px solid #f59e0b';
      cardEl.style.boxShadow = '0 0 16px rgba(245, 158, 11, 0.9)';
    }
    if (isMD08Ready) {
      cardEl.style.outline = '3px solid #a855f7';
      cardEl.style.boxShadow = '0 0 16px rgba(168, 85, 247, 0.9)';
    }
    if (isHybridReady) {
      cardEl.style.outline = '3px solid #10b981';
      cardEl.style.boxShadow = '0 0 16px rgba(16, 185, 129, 0.9)';
    }
    if (showPlayableCues) {
      let isPlayable = false;
      if (gameState.phase === 'Main Phase') {
        const canNormalMonster = card.type === 'Monster' && !card.cannotNormalSummon && !card.futureBaseId && card.id !== 'M04' && card.id !== 'MD09';
        const canCastSpell = (card.type === 'NormalSpell' || card.type === 'LandSpell') && player.spellQuota.normalUsed < 1;
        isPlayable = canNormalMonster || canCastSpell || isDM07Ready || isHybridReady;
      } else if (gameState.phase === 'Battle Phase') {
        isPlayable = isMD08Ready;
      }
      cardEl.classList.toggle('is-playable', isPlayable);
      cardEl.classList.toggle('is-dimmed', !isPlayable);
    }
    cardEl.addEventListener('click', () => handleHandCardClick(idx));
    handContainer.appendChild(cardEl);
  });
  if (window.AimFx) AimFx.refresh(); // ลูกศรเล็ง + ป้ายพรีวิวผล (js/aim-fx.js)
  if (window.DeckFx) DeckFx.diff(); // พลังขึ้นลง / ฟื้น HP (js/deck-fx.js)
}
// หน้าตาเท่านั้น: ไอคอนเส้นของเกม (ไม่มี js/bof-icons.js = ไม่มีไอคอน ข้อความยังอยู่)
function hudIcon(name) { return window.BOFIcon ? window.BOFIcon(name) : ''; }
function hudHtml(el, html) { if (el && el._hudHtml !== html) { el._hudHtml = html; el.innerHTML = html; } }

function renderMulliganModal() {
  const listEl = document.getElementById('mulligan-card-list');
  listEl.innerHTML = '';
  gameState.player.hand.forEach((card, index) => {
    const cardEl = createCardElement(card, gameState.player);
    if (gameState.mulliganSelected.includes(index)) {
      cardEl.classList.add('selected-mulligan');
    }
    cardEl.addEventListener('click', () => {
      const pos = gameState.mulliganSelected.indexOf(index);
      if (pos !== -1) gameState.mulliganSelected.splice(pos, 1);
      else if (gameState.mulliganSelected.length < 2) gameState.mulliganSelected.push(index);
      renderMulliganModal();
    });
    listEl.appendChild(cardEl);
  });

  const mulliganTextEl = document.getElementById('mulligan-selected-text');
  if (mulliganTextEl) {
    mulliganTextEl.textContent = `เลือกแล้ว: ${gameState.mulliganSelected.length} / 2 ใบ`;
  }
}

// 😈 สกิลออโต้เมื่อเริ่มเกมของหลีดเดอร์ "ปีศาจ" (L05):
// "ออโต้ : เมื่อเริ่มเกม นำการ์ด 'ดินแดนปีศาจ' ในกองไปที่มิติมืด จากนั้นจั่วการ์ด 2 ใบ และสับกอง"
function applyStartOfGameLeaderEffects(contestant) {
  if (!contestant || !contestant.leader) return;
  if (contestant.leader.id === 'L05' && !contestant.demonStartOfGameTriggered) {
    contestant.demonStartOfGameTriggered = true;
    let realmCard = null;
    const deckIdx = contestant.deck.findIndex(c => c && (c.id === 'DMS03' || c.name === 'ดินแดนปีศาจ'));
    if (deckIdx !== -1) {
      realmCard = contestant.deck.splice(deckIdx, 1)[0];
    } else {
      const handIdx = contestant.hand.findIndex(c => c && (c.id === 'DMS03' || c.name === 'ดินแดนปีศาจ'));
      if (handIdx !== -1) {
        realmCard = contestant.hand.splice(handIdx, 1)[0];
      }
    }
    if (realmCard) {
      resetCardStateForZoneChange(realmCard);
      contestant.darkDimension.push(realmCard);
    }
    contestant.deck = shuffleDeck(contestant.deck);
    drawCards(contestant, 2);
    setLog(`😈 [ออโต้เริ่มเกม - ${contestant.leader.name}] (${contestant.name}) นำ "ดินแดนปีศาจ" ไปยังมิติมืด จั่วการ์ด 2 ใบ และสับกอง!`);
  }

  // ✨ สกิลออโต้เมื่อเริ่มเกมของลีดเดอร์ "มาโดกะ" (L07):
  // "ออโต้: เมื่อเริ่มเกมค้นหา 'Soul Gem' จากกองขึ้นมือ"
  if (contestant.leader.id === 'L07' && !contestant.madokaStartOfGameTriggered) {
    contestant.madokaStartOfGameTriggered = true;
    const gemIdx = contestant.deck.findIndex(c => c && (c.id === 'MD11' || (c.name && c.name.includes('Soul Gem'))));
    if (gemIdx !== -1) {
      const gemCard = contestant.deck.splice(gemIdx, 1)[0];
      resetCardStateForZoneChange(gemCard);
      contestant.hand.push(gemCard);
      contestant.deck = shuffleDeck(contestant.deck);
      setLog(`✨ [ออโต้เริ่มเกม - ${contestant.leader.name}] (${contestant.name}) ค้นหา "Soul Gem" จากกองการ์ดขึ้นมือและสับกอง!`);
    }
  }
}

function startAIFirstTurn() {
  if (gameState.gameOver) return;
  gameState.activeTurn = 'ai';
  gameState.turnCount = 1;
  gameState.phase = 'Start Phase';

  setLog(`🤖 ตาของ ${gameState.ai.name} (เริ่มก่อน): จั่วการ์ด 1 ใบและเตรียมพร้อมยูนิต`);
  executeStartPhase(gameState.ai, () => {
    renderGame();
    setTimeout(() => {
      if (aiTurnAborted()) return;
      gameState.phase = 'Main Phase';
      setLog(`🤖 ${gameState.ai.name} เข้าสู่ Main Phase...`);
      renderGame();
      setTimeout(() => aiPlayMainPhase(onAIMainPhaseDone), 900);
    }, 1000);
  });
}

const btnConfirmMulliganEl = document.getElementById('btn-confirm-mulligan');
if (btnConfirmMulliganEl) {
  btnConfirmMulliganEl.addEventListener('click', () => {
    performMulligan(gameState.player, gameState.mulliganSelected);
    if (typeof performAIMulligan === 'function') performAIMulligan(gameState.ai);
    applyStartOfGameLeaderEffects(gameState.player);
    applyStartOfGameLeaderEffects(gameState.ai);
    const mulliganModalEl = document.getElementById('mulligan-modal');
    if (mulliganModalEl) mulliganModalEl.style.display = 'none';

    if (gameState.activeTurn === 'ai') {
      startAIFirstTurn();
    } else {
      startPlayerTurn();
    }
  });
}


function startPlayerTurn() {
  if (gameState.gameOver) return;
  flushAllCastingZones();
  gameState.isAttacking = false;
  if (gameState._attackingTimeout) {
    clearTimeout(gameState._attackingTimeout);
    gameState._attackingTimeout = null;
  }
  gameState.phase = 'Main Phase';
  gameState.pendingAction = null;

  executeStartPhase(gameState.player, () => {
    setLog(`🟢 เทิร์นของคุณ (ครั้งที่ ${gameState.player.turnsTaken}): ลงการ์ด/ใช้สกิลใน Main Phase หรือกด "⚔️ เฟสถัดไป (Battle Phase)" เพื่อโจมตี!`);
    renderGame();
    if (typeof HandShuffle !== 'undefined' && HandShuffle.enabled() && canShuffleHandNow()) HandShuffle.run(gameState.player.hand).catch(e => console.warn('HandShuffle', e));
  });
}

// สับมือได้เฉพาะตอนไม่มีอะไรค้าง (pendingAction บางตัวจำดัชนีการ์ดในมือไว้ / กำลังลากการ์ดอยู่)
function canShuffleHandNow() {
  return !gameState.pendingAction && !gameState.gameOver && gameState.player.hand.length >= 2 && !isChoiceModalOpen()
    && !(window.CardDrag && CardDrag.isBusy());
}

// ปุ่ม 🔀 สับเล่นๆ: ทำงานแม้ปิดการสับทุกเทิร์นในตั้งค่า, เฉพาะเทิร์นเรา (เทิร์น AI วาดมือใหม่บ่อยจนแอนิเมชันถูกตัด)
document.getElementById('btn-shuffle-hand')?.addEventListener('click', () => {
  if (typeof HandShuffle === 'undefined' || HandShuffle.isBusy()) return;
  if (gameState.activeTurn !== 'player' || !canShuffleHandNow()) return;
  HandShuffle.run(gameState.player.hand).catch(e => console.warn('HandShuffle', e));
});


/* ============================================================================
   หมวดที่ 10: ระบบหน้าต่างจัดเด็ค (5 สล็อต + แชร์ Deck Code) และการสร้างเกม
   ============================================================================ */
const DECK_SLOTS_STORAGE_KEY = 'bof_deck_slots_v1';
const TOTAL_DECK_SLOTS = 5;

function createDefaultDeckSlotsState() {
  let firstSlot = { name: 'เด็คจัดเอง #1', leaderId: 'L01', mainDeck: [...DEFAULT_DECK_LIST] };
  try {
    const legacy = JSON.parse(localStorage.getItem('my_card_game_deck'));
    if (legacy && legacy.leaderId && Array.isArray(legacy.mainDeck) && legacy.mainDeck.length === 20) {
      firstSlot = {
        name: legacy.name || 'เด็คจัดเอง #1',
        leaderId: legacy.leaderId,
        mainDeck: [...legacy.mainDeck]
      };
    }
  } catch (e) {}

  const presets = [
    firstSlot,
    { name: 'เด็คจัดเอง #2', leaderId: 'L02', mainDeck: [...DEFAULT_NUEA_DECK_LIST] },
    { name: 'เด็คจัดเอง #3', leaderId: 'L03', mainDeck: [...DEFAULT_DOOMSDAY_DECK_LIST] },
    { name: 'เด็คจัดเอง #4', leaderId: 'L04', mainDeck: [...DEFAULT_DINO_DECK_LIST] },
    { name: 'เด็คจัดเอง #5', leaderId: 'L05', mainDeck: [...DEFAULT_DEMON_DECK_LIST] }
  ];
  return { activeSlot: 0, slots: presets };
}

function loadDeckSlotsState() {
  try {
    const raw = JSON.parse(localStorage.getItem(DECK_SLOTS_STORAGE_KEY));
    if (raw && Array.isArray(raw.slots) && raw.slots.length === TOTAL_DECK_SLOTS) {
      const idx = Math.max(0, Math.min(TOTAL_DECK_SLOTS - 1, Number(raw.activeSlot || 0)));
      return {
        activeSlot: idx,
        slots: raw.slots.map((s, i) => ({
          name: String((s && s.name) || `เด็คจัดเอง #${i + 1}`).slice(0, 24),
          leaderId: (s && s.leaderId) || 'L01',
          mainDeck: Array.isArray(s && s.mainDeck) ? [...s.mainDeck] : [...DEFAULT_DECK_LIST]
        }))
      };
    }
  } catch (e) {}
  return createDefaultDeckSlotsState();
}

let deckSlotsState = loadDeckSlotsState();

function persistDeckSlotsState() {
  try {
    localStorage.setItem(DECK_SLOTS_STORAGE_KEY, JSON.stringify(deckSlotsState));
    const active = deckSlotsState.slots[deckSlotsState.activeSlot];
    if (active && active.leaderId && Array.isArray(active.mainDeck) && active.mainDeck.length === 20) {
      localStorage.setItem('my_card_game_deck', JSON.stringify(active));
    }
  } catch (e) {}
}

function encodeDeckCode(cfg) {
  if (!cfg || !cfg.leaderId || !Array.isArray(cfg.mainDeck)) return '';
  const counts = {};
  cfg.mainDeck.forEach(id => {
    counts[id] = (counts[id] || 0) + 1;
  });
  const body = Object.entries(counts).map(([id, n]) => `${id}.${n}`).join('_');
  return `BOF1-${cfg.leaderId}-${body}`;
}

// ตรวจสอบเงื่อนไขการล็อกการ์ดตาม Leader
function getCardLeaderLock(card) {
  if (!card) return null;
  const id = String(card.futureBaseId || card.id || '');
  // เด็คคิลเลอร์ (L09): การ์ด KL01-KL13 และ BT02_09-BT02_15 ล็อกใช้ได้เฉพาะลีดเดอร์ ENTITY
  if (/^KL/i.test(id) || card.leaderLock === 'L09' || /^BT02_(09|1[0-5])$/.test(id)) {
    return {
      leaderId: 'L09',
      leaderName: 'ENTITY',
      badgeText: '🔒 เฉพาะ ENTITY',
      alertMsg: `การ์ด "${card.name}" สามารถใส่ได้เฉพาะในเด็คของลีดเดอร์ "ENTITY" เท่านั้น!`
    };
  }
  // เด็คจิต (L01): ล็อกใช้ได้เฉพาะลีดเดอร์ มายฮีโร่ เดจิต
  if (card.leaderLock === 'L01' || /^BT03_0[1-6]$/.test(id)) {
    return {
      leaderId: 'L01',
      leaderName: 'มายฮีโร่ เดจิต',
      badgeText: '🔒 เฉพาะ มายฮีโร่ เดจิต',
      alertMsg: `การ์ด "${card.name}" สามารถใส่ได้เฉพาะในเด็คของลีดเดอร์ "มายฮีโร่ เดจิต" เท่านั้น!`
    };
  }
  return null;
}

function isCardRestrictedForCurrentLeader(card, leaderId) {
  const lock = getCardLeaderLock(card);
  if (!lock) return false;
  return lock.leaderId !== leaderId;
}

function decodeDeckCode(rawCode) {
  const code = String(rawCode || '').trim();
  if (!code) throw new Error('กรุณาวางรหัสเด็ค (Deck Code) ก่อนกดนำเข้า');

  let leaderId = '';
  let mainDeck = [];
  let customName = '';

  if (/^BOF1-/i.test(code)) {
    const parts = code.split('-');
    if (parts.length < 3) throw new Error('รูปแบบรหัสเด็คไม่ถูกต้อง (ต้องขึ้นต้นด้วย BOF1-...)');
    leaderId = parts[1].trim().toUpperCase();
    const pairs = parts.slice(2).join('-').split('_').filter(Boolean);
    pairs.forEach(p => {
      const [cidRaw, cntRaw] = p.split('.');
      const cid = String(cidRaw || '').trim().toUpperCase();
      const cnt = Math.max(1, Math.min(4, Number(cntRaw || 1)));
      for (let i = 0; i < cnt; i++) mainDeck.push(cid);
    });
  } else {
    try {
      const parsed = JSON.parse(decodeURIComponent(atob(code)));
      leaderId = parsed.leaderId;
      mainDeck = Array.isArray(parsed.mainDeck) ? parsed.mainDeck : [];
      customName = parsed.name || '';
    } catch (e) {
      throw new Error('รหัสเด็คไม่ถูกต้อง! ตัวอย่างรหัสที่รองรับ: BOF1-L01-M01.2_M02.2...');
    }
  }

  const leaderCard = CARD_DATABASE.find(c => c.id === leaderId && c.type === 'Leader');
  if (!leaderCard) throw new Error(`ไม่พบการ์ด Leader รหัส "${leaderId}"`);

  if (mainDeck.length !== 20) {
    throw new Error(`รหัสเด็คนี้มีการ์ด ${mainDeck.length} ใบ (กติกาต้องครบ 20 ใบพอดี)`);
  }

  const copyCheck = {};
  for (const cid of mainDeck) {
    const card = CARD_DATABASE.find(c => c.id === cid && c.type !== 'Leader');
    if (!card) throw new Error(`ไม่พบการ์ดรหัส "${cid}" ในฐานข้อมูล`);
    const lock = getCardLeaderLock(card);
    if (lock && lock.leaderId !== leaderId) {
      throw new Error(lock.alertMsg || `การ์ด "${card.name}" ไม่สามารถใส่ในเด็คของลีดเดอร์นี้ได้`);
    }
    copyCheck[cid] = (copyCheck[cid] || 0) + 1;
    const maxAllowed = getCardMaxCopies(card);
    if (copyCheck[cid] > maxAllowed) {
      throw new Error(`การ์ด "${card.name}" ใส่เกินจำนวนสูงสุดที่กำหนด (${maxAllowed} ใบ)`);
    }
  }

  // ตรวจสอบจำนวนการ์ดในคลังหากผู้เล่นล็อกอินอยู่
  if (window.BOFAuth && typeof window.BOFAuth.currentUser === 'function' && window.BOFAuth.currentUser() && window.BOFShop && typeof window.BOFShop.getEconomy === 'function') {
    const eco = window.BOFShop.getEconomy();
    const owned = (eco && eco.ownedCards) || {};
    if ((owned[leaderId] || 0) < 1) {
      throw new Error(`คุณยังไม่มี Leader "${leaderCard.name}" ในคลังการ์ด`);
    }
    for (const [cid, need] of Object.entries(copyCheck)) {
      const have = Number(owned[cid] || 0);
      if (have < need) {
        const cObj = CARD_DATABASE.find(c => c.id === cid);
        throw new Error(`การ์ด "${cObj ? cObj.name : cid}" ในคลังมี ${have}/${need} ใบ (สุ่มซองหรือหลอมการ์ดเพิ่มก่อน)`);
      }
    }
  }

  return { leaderId, mainDeck, name: customName };
}

let currentDeckConfig = loadSavedDeck();

function loadSavedDeck() {
  try {
    deckSlotsState = loadDeckSlotsState();
    const active = deckSlotsState.slots[deckSlotsState.activeSlot];
    if (active && active.leaderId && Array.isArray(active.mainDeck) && active.mainDeck.length === 20) {
      return {
        name: active.name || `เด็คจัดเอง #${deckSlotsState.activeSlot + 1}`,
        leaderId: active.leaderId,
        mainDeck: [...active.mainDeck]
      };
    }
    const saved = localStorage.getItem('my_card_game_deck');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.leaderId && Array.isArray(parsed.mainDeck) && parsed.mainDeck.length === 20) {
        return {
          name: parsed.name || 'เด็คของฉัน',
          leaderId: parsed.leaderId,
          mainDeck: [...parsed.mainDeck]
        };
      }
    }
  } catch (e) {
    console.warn('โหลดเด็คไม่สำเร็จ ใช้เด็คมาตรฐานแทน');
  }
  return { name: 'เด็คจัดเอง #1', leaderId: 'L01', mainDeck: [...DEFAULT_DECK_LIST] };
}

window.BOFDeckSlots = {
  getState: () => deckSlotsState,
  getActiveSlotIndex: () => deckSlotsState.activeSlot,
  getActiveDeck: () => {
    const s = deckSlotsState.slots[deckSlotsState.activeSlot];
    return s ? { ...s, mainDeck: [...s.mainDeck] } : loadSavedDeck();
  },
  selectSlot: (idx) => {
    const validIdx = Math.max(0, Math.min(TOTAL_DECK_SLOTS - 1, Number(idx || 0)));
    deckSlotsState.activeSlot = validIdx;
    const slot = deckSlotsState.slots[validIdx];
    currentDeckConfig = {
      name: slot.name || `เด็คจัดเอง #${validIdx + 1}`,
      leaderId: slot.leaderId,
      mainDeck: [...slot.mainDeck]
    };
    persistDeckSlotsState();
    if (window.LobbyView && typeof window.LobbyView.refreshMine === 'function') {
      window.LobbyView.refreshMine();
    }
    return currentDeckConfig;
  },
  encodeDeckCode,
  decodeDeckCode,
  exportState: () => JSON.parse(JSON.stringify(deckSlotsState)),
  importState: (state) => {
    if (!state || !Array.isArray(state.slots)) return;
    deckSlotsState = {
      activeSlot: Math.max(0, Math.min(TOTAL_DECK_SLOTS - 1, Number(state.activeSlot || 0))),
      slots: state.slots.slice(0, TOTAL_DECK_SLOTS).map((s, i) => ({
        name: String((s && s.name) || `เด็คจัดเอง #${i + 1}`).slice(0, 24),
        leaderId: (s && s.leaderId) || 'L01',
        mainDeck: Array.isArray(s && s.mainDeck) ? [...s.mainDeck] : [...DEFAULT_DECK_LIST]
      }))
    };
    persistDeckSlotsState();
  }
};

function showDeckBuilderFeedback(msg, isError = false) {
  const fb = document.getElementById('deck-code-feedback');
  if (!fb) return;
  fb.textContent = msg;
  fb.className = 'deck-code-feedback ' + (isError ? 'is-error' : 'is-ok');
  fb.style.display = 'block';
  if (window._deckFbTimer) clearTimeout(window._deckFbTimer);
  window._deckFbTimer = setTimeout(() => {
    if (fb) fb.style.display = 'none';
  }, 4000);
}

function autoBuildDeckForLeader(leaderId) {
  const targetLeaderId = leaderId || currentDeckConfig.leaderId || 'L01';
  const presetList = typeof getDefaultDeckForLeader === 'function'
    ? [...getDefaultDeckForLeader(targetLeaderId)]
    : [...DEFAULT_DECK_LIST];

  const isLogged = window.BOFAuth && typeof window.BOFAuth.currentUser === 'function' && !!window.BOFAuth.currentUser();
  if (!isLogged || !window.BOFShop || typeof window.BOFShop.getEconomy !== 'function') {
    return presetList;
  }

  const eco = window.BOFShop.getEconomy();
  const owned = (eco && eco.ownedCards) || {};
  const result = [];
  const usedCounts = {};

  // 1. ใส่การ์ดจากชุดมาตรฐานของ Leader นั้นตามจำนวนที่มีจริงในคลังก่อน
  for (const cid of presetList) {
    const cardObj = CARD_DATABASE.find(c => c.id === cid && c.type !== 'Leader');
    if (!cardObj) continue;
    if (isCardRestrictedForCurrentLeader(cardObj, targetLeaderId)) continue;
    const ruleMax = getCardMaxCopies(cardObj);
    const have = Number(owned[cid] || 0);
    const allowed = Math.min(ruleMax, have);
    const curr = usedCounts[cid] || 0;
    if (curr < allowed && result.length < 20) {
      result.push(cid);
      usedCounts[cid] = curr + 1;
    }
  }

  // 2. หากการ์ดในคลังของสายนั้นยังไม่ครบ 20 ใบ ให้เติมการ์ดใบอื่นที่มีในคลังให้อัตโนมัติจนครบ 20 ใบ
  if (result.length < 20) {
    const leaderCard = CARD_DATABASE.find(c => c.id === targetLeaderId);
    const preferredTribe = leaderCard && leaderCard.tribe ? leaderCard.tribe : null;
    const allMain = CARD_DATABASE.filter(c => c.type !== 'Leader' && Number(owned[c.id] || 0) > 0);
    allMain.sort((a, b) => {
      const aMatch = preferredTribe && hasCardTribe(a, preferredTribe) ? 1 : 0;
      const bMatch = preferredTribe && hasCardTribe(b, preferredTribe) ? 1 : 0;
      if (aMatch !== bMatch) return bMatch - aMatch;
      return (b.power || 0) - (a.power || 0);
    });
    for (const cardObj of allMain) {
      if (result.length >= 20) break;
      if (isCardRestrictedForCurrentLeader(cardObj, targetLeaderId)) continue;
      const ruleMax = getCardMaxCopies(cardObj);
      const have = Number(owned[cardObj.id] || 0);
      const allowed = Math.min(ruleMax, have);
      while ((usedCounts[cardObj.id] || 0) < allowed && result.length < 20) {
        result.push(cardObj.id);
        usedCounts[cardObj.id] = (usedCounts[cardObj.id] || 0) + 1;
      }
    }
  }

  return result;
}

function ensureDeckSlotsToolbar() {
  const modalBox = document.querySelector('#deck-builder-modal .deck-builder-box');
  const header = document.querySelector('#deck-builder-modal .deck-builder-header');
  if (!modalBox || !header) return;

  // เพิ่มปุ่มปิดหน้าต่างจัดเด็คถ้ายังไม่มี
  const headerBtnRow = header.querySelector('div:last-child');
  if (headerBtnRow && !document.getElementById('btn-close-deck-builder')) {
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.id = 'btn-close-deck-builder';
    closeBtn.className = 'btn db-btn-close';
    closeBtn.textContent = '✕ ปิด';
    closeBtn.onclick = () => {
      document.getElementById('deck-builder-modal').style.display = 'none';
    };
    headerBtnRow.appendChild(closeBtn);
  }

  let toolbar = document.getElementById('bof-deck-slots-toolbar');
  if (!toolbar) {
    toolbar = document.createElement('div');
    toolbar.id = 'bof-deck-slots-toolbar';
    toolbar.className = 'deck-slots-toolbar';
    header.insertAdjacentElement('afterend', toolbar);
  }

  const activeIdx = deckSlotsState.activeSlot;
  const activeSlot = deckSlotsState.slots[activeIdx] || {};
  const deckNameVal = currentDeckConfig.name || activeSlot.name || `เด็คจัดเอง #${activeIdx + 1}`;
  const currentCode = encodeDeckCode(currentDeckConfig);

  toolbar.innerHTML = `
    <div class="deck-code-actions-row">
      <div class="deck-slot-choice-group">
        <label for="select-builder-deck-slot">🗂️ สล็อตที่กำลังแก้ไข:</label>
        <select id="select-builder-deck-slot" class="deck-slot-choice-select">
          ${deckSlotsState.slots.map((slot, idx) => {
            const lId = idx === activeIdx ? currentDeckConfig.leaderId : slot.leaderId;
            const leader = CARD_DATABASE.find(c => c.id === lId);
            const count = idx === activeIdx ? currentDeckConfig.mainDeck.length : (slot.mainDeck ? slot.mainDeck.length : 0);
            const name = idx === activeIdx ? deckNameVal : (slot.name || `เด็คจัดเอง #${idx + 1}`);
            return `<option value="${idx}" ${idx === activeIdx ? 'selected' : ''}>สล็อต #${idx + 1}: ${name} (👑 ${leader ? leader.name : lId} · ${count}/20 ใบ)</option>`;
          }).join('')}
        </select>
        <button type="button" class="btn deck-slot-switch-modal-btn" id="btn-reopen-slot-picker" title="กลับไปหน้าเลือกสล็อตทั้งหมด">🔄 เปลี่ยนสล็อต</button>
      </div>

      <div class="deck-name-edit-group">
        <label for="input-deck-slot-name">✏️ ชื่อเด็ค:</label>
        <input type="text" id="input-deck-slot-name" maxlength="22" value="${deckNameVal.replace(/"/g, '&quot;')}" placeholder="ตั้งชื่อเด็คของคุณ...">
      </div>

      <div class="deck-code-share-group">
        <input type="text" id="input-deck-share-code" value="${currentCode}" placeholder="วางรหัสเด็ค (Deck Code) เช่น BOF1-L01-...">
        <button type="button" class="btn deck-code-btn is-copy" id="btn-copy-deck-code" title="คัดลอกรหัสเด็คส่งให้เพื่อน">📋 คัดลอกโค้ด</button>
        <button type="button" class="btn deck-code-btn is-import" id="btn-import-deck-code" title="นำเข้าเด็คจากรหัสที่วาง">📥 นำเข้าโค้ด</button>
      </div>
    </div>
    <p id="deck-code-feedback" class="deck-code-feedback" style="display:none;"></p>
  `;

  const slotSelect = document.getElementById('select-builder-deck-slot');
  if (slotSelect) {
    slotSelect.onchange = () => {
      const targetIdx = Number(slotSelect.value || 0);
      if (targetIdx === deckSlotsState.activeSlot) return;
      deckSlotsState.slots[deckSlotsState.activeSlot] = {
        name: currentDeckConfig.name || `เด็คจัดเอง #${deckSlotsState.activeSlot + 1}`,
        leaderId: currentDeckConfig.leaderId,
        mainDeck: [...currentDeckConfig.mainDeck]
      };
      deckSlotsState.activeSlot = targetIdx;
      const nextSlot = deckSlotsState.slots[targetIdx];
      currentDeckConfig = {
        name: nextSlot.name || `เด็คจัดเอง #${targetIdx + 1}`,
        leaderId: nextSlot.leaderId,
        mainDeck: [...nextSlot.mainDeck]
      };
      persistDeckSlotsState();
      window.renderDeckBuilder();
      showDeckBuilderFeedback(`🗂️ สลับมาแก้ไข "สล็อต #${targetIdx + 1}: ${currentDeckConfig.name}" แล้ว`);
    };
  }

  const reopenBtn = document.getElementById('btn-reopen-slot-picker');
  if (reopenBtn) {
    reopenBtn.onclick = () => {
      deckSlotsState.slots[deckSlotsState.activeSlot] = {
        name: currentDeckConfig.name || `เด็คจัดเอง #${deckSlotsState.activeSlot + 1}`,
        leaderId: currentDeckConfig.leaderId,
        mainDeck: [...currentDeckConfig.mainDeck]
      };
      persistDeckSlotsState();
      document.getElementById('deck-builder-modal').style.display = 'none';
      openDeckSlotPickerModal();
    };
  }

  const nameInput = document.getElementById('input-deck-slot-name');
  if (nameInput) {
    nameInput.oninput = () => {
      const val = nameInput.value.trim() || `เด็คจัดเอง #${deckSlotsState.activeSlot + 1}`;
      currentDeckConfig.name = val;
      deckSlotsState.slots[deckSlotsState.activeSlot].name = val;
      if (slotSelect && slotSelect.options[deckSlotsState.activeSlot]) {
        const leader = CARD_DATABASE.find(c => c.id === currentDeckConfig.leaderId);
        slotSelect.options[deckSlotsState.activeSlot].textContent =
          `สล็อต #${deckSlotsState.activeSlot + 1}: ${val} (👑 ${leader ? leader.name : currentDeckConfig.leaderId} · ${currentDeckConfig.mainDeck.length}/20 ใบ)`;
      }
    };
  }

  const copyBtn = document.getElementById('btn-copy-deck-code');
  if (copyBtn) {
    copyBtn.onclick = () => {
      const codeStr = encodeDeckCode(currentDeckConfig);
      const codeInput = document.getElementById('input-deck-share-code');
      if (codeInput) codeInput.value = codeStr;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(codeStr).then(() => {
          showDeckBuilderFeedback(`✅ คัดลอก Deck Code "${codeStr}" แล้ว! ส่งให้เพื่อนวางในช่องนำเข้าได้เลย`);
        }).catch(() => {
          if (codeInput) { codeInput.select(); document.execCommand('copy'); }
          showDeckBuilderFeedback(`✅ คัดลอก Deck Code แล้ว!`);
        });
      } else {
        if (codeInput) { codeInput.select(); document.execCommand('copy'); }
        showDeckBuilderFeedback(`✅ คัดลอก Deck Code แล้ว!`);
      }
    };
  }

  const importBtn = document.getElementById('btn-import-deck-code');
  if (importBtn) {
    importBtn.onclick = () => {
      const codeInput = document.getElementById('input-deck-share-code');
      const raw = codeInput ? codeInput.value.trim() : '';
      try {
        const decoded = decodeDeckCode(raw);
        currentDeckConfig.leaderId = decoded.leaderId;
        currentDeckConfig.mainDeck = [...decoded.mainDeck];
        if (decoded.name) currentDeckConfig.name = decoded.name;
        deckSlotsState.slots[deckSlotsState.activeSlot] = {
          name: currentDeckConfig.name || `เด็คจัดเอง #${deckSlotsState.activeSlot + 1}`,
          leaderId: currentDeckConfig.leaderId,
          mainDeck: [...currentDeckConfig.mainDeck]
        };
        persistDeckSlotsState();
        window.renderDeckBuilder();
        showDeckBuilderFeedback('🎉 นำเข้า Deck Code สำเร็จ! โหลดการ์ดทั้ง 21 ใบเข้าสู่สล็อตนี้แล้ว');
      } catch (err) {
        showDeckBuilderFeedback(`❌ ${err.message || 'รหัสเด็คไม่ถูกต้อง'}`, true);
      }
    };
  }
}

function openDeckBuilderEditorForSlot(slotIdx) {
  deckSlotsState = loadDeckSlotsState();
  const validIdx = Math.max(0, Math.min(TOTAL_DECK_SLOTS - 1, Number(slotIdx ?? deckSlotsState.activeSlot ?? 0)));
  deckSlotsState.activeSlot = validIdx;
  const active = deckSlotsState.slots[validIdx];
  if (active) {
    currentDeckConfig = {
      name: active.name || `เด็คจัดเอง #${validIdx + 1}`,
      leaderId: active.leaderId,
      mainDeck: [...active.mainDeck]
    };
  }
  persistDeckSlotsState();
  document.getElementById('mulligan-modal').style.display = 'none';
  const pickerModal = document.getElementById('deck-slot-picker-modal');
  if (pickerModal) pickerModal.style.display = 'none';
  document.getElementById('deck-builder-modal').style.display = 'flex';
  if (typeof resetDeckBuilderFilter === 'function') resetDeckBuilderFilter();
  if (typeof switchDeckBuilderMobileTab === 'function') switchDeckBuilderMobileTab('collection');
  window.renderDeckBuilder();
}

function openDeckSlotPickerModal() {
  deckSlotsState = loadDeckSlotsState();
  let modal = document.getElementById('deck-slot-picker-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'deck-slot-picker-modal';
    modal.className = 'modal-overlay';
    modal.style.display = 'none';
    modal.style.zIndex = '260';
    document.body.appendChild(modal);
  }

  const activeIdx = deckSlotsState.activeSlot || 0;
  const LV = window.LobbyView || {};
  const colourOf = id => (LV.colours && LV.colours[id]) || '#f3c969';
  const thumbOf = img => String(img || 'images/เด็คจิต/1.png').replace(/^images\//, 'images/thumbs/').replace(/\.png$/, '.webp');
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const info = deckSlotsState.slots.map((s, idx) => {
    const l = CARD_DATABASE.find(c => c.id === s.leaderId);
    const cnt = Array.isArray(s.mainDeck) ? s.mainDeck.length : 0;
    return {
      idx, cnt, ready: !!l && cnt === 20,
      name: esc(s.name || `เด็คจัดเอง #${idx + 1}`),
      leader: esc(l ? l.name : s.leaderId),
      img: l ? l.image : 'images/เด็คจิต/1.png',
      c: colourOf(s.leaderId)
    };
  });
  const inUse = idx => idx === deckSlotsState.activeSlot && typeof LV.selectedDeck === 'function' && LV.selectedDeck() === 'mine';
  let sel = activeIdx;

  // แบบ A "ชั้นวาง + รายละเอียด": รายการสล็อตย่อทางซ้าย · สล็อตที่เลือกแสดงเต็มทางขวา พร้อมปุ่มแก้ไข / ใช้ดวล
  modal.innerHTML = `
    <div class="modal-box deck-slot-picker-box sp-box" role="dialog" aria-modal="true" aria-labelledby="sp-title">
      <div class="sp-head">
        <div><h2 id="sp-title">เด็คของฉัน</h2><p>เลือกสล็อต แล้วแก้ไขหรือใช้ดวลได้ทันที</p></div>
        <button type="button" id="btn-close-slot-picker-x" class="sp-x" aria-label="ปิด"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </div>
      <div class="sp-body">
        <div class="sp-list" role="tablist" aria-label="สล็อตเด็ค">
          ${info.map(s => `
            <button type="button" class="sp-row" role="tab" data-slot="${s.idx}" aria-selected="${s.idx === sel}" style="--c:${s.c}">
              <span class="sp-num">${s.idx + 1}</span>
              <img src="${thumbOf(s.img)}" alt="" loading="lazy">
              <span class="sp-row-meta"><strong>${s.name}</strong><small class="${s.cnt < 20 ? 'sp-warn' : ''}">${s.cnt}/20 ใบ${s.cnt < 20 ? ' · ยังไม่ครบ' : ''}</small></span>
            </button>`).join('')}
        </div>
        <div class="sp-detail" role="tabpanel" aria-live="polite"></div>
      </div>
    </div>
  `;

  const detail = modal.querySelector('.sp-detail');
  const renderDetail = () => {
    const s = info[sel];
    detail.style.setProperty('--c', s.c);
    detail.innerHTML = `
      <div class="sp-art"><img src="${s.img}" alt="${s.leader}"></div>
      <div class="sp-info">
        ${inUse(s.idx) ? '<span class="sp-tag">ใช้ดวลอยู่</span>' : `<span class="sp-slot-label">สล็อต ${s.idx + 1}</span>`}
        <h3>${s.name}</h3>
        <span class="sp-leader">ลีดเดอร์ ${s.leader}</span>
        <div class="sp-count">
          <div><span>การ์ดในเด็ค</span><b class="${s.cnt < 20 ? 'sp-warn' : ''}">${s.cnt} / 20</b></div>
          <div class="sp-meter"><i style="width:${Math.min(100, s.cnt * 5)}%"></i></div>
        </div>
        <div class="sp-acts">
          <button type="button" class="sp-btn sp-btn-gold" data-act="edit"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/></svg>แก้ไขเด็ค</button>
          ${inUse(s.idx) ? '' : `<button type="button" class="sp-btn sp-btn-ghost" data-act="use" ${s.ready ? '' : 'disabled title="ต้องมีการ์ดครบ 20 ใบ"'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4l9 9M4 4h4M4 4v4M20 4l-9 9M20 4h-4M20 4v4M7 13l4 4M17 13l-4 4"/></svg>ใช้เด็คนี้ดวล</button>`}
        </div>
      </div>`;
  };
  renderDetail();

  const closePicker = () => { modal.style.display = 'none'; };
  modal.querySelector('#btn-close-slot-picker-x').onclick = closePicker;
  modal.onclick = (e) => { if (e.target === modal) closePicker(); };
  modal.onkeydown = (e) => {
    if (e.key === 'Escape') { closePicker(); return; }
    const row = e.target.closest && e.target.closest('.sp-row');
    if (!row || !['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const step = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : -1;
    modal.querySelectorAll('.sp-row')[(sel + step + info.length) % info.length].click();
  };

  const rows = [...modal.querySelectorAll('.sp-row')];
  rows.forEach(row => {
    row.onclick = () => {
      const idx = Number(row.dataset.slot);
      if (idx === sel) return;
      sel = idx;
      rows.forEach(r => r.setAttribute('aria-selected', String(r === row)));
      row.focus();
      renderDetail();
      modal.dispatchEvent(new CustomEvent('sp:select', { detail: { index: idx } }));
    };
  });

  detail.onclick = (e) => {
    const btn = e.target.closest('[data-act]'); if (!btn || btn.disabled) return;
    if (btn.dataset.act === 'edit') { openDeckBuilderEditorForSlot(sel); return; }
    window.BOFDeckSlots.selectSlot(sel);
    if (typeof LV.selectDeck === 'function') LV.selectDeck('mine', true);
    renderDetail();
    modal.dispatchEvent(new CustomEvent('sp:use', { detail: { index: sel } }));
  };

  modal.style.display = 'flex';
}

function openDeckBuilder() {
  openDeckSlotPickerModal();
}

/* ==================== DECK BUILDER FILTER & UI STATE ==================== */
const DECK_BUILDER_LEADER_THEMES = {
  L01: 'jit',
  L02: 'nuea',
  L03: 'doom',
  L04: 'dino',
  L05: 'demon',
  L06: 'oat',
  L07: 'madoka',
  L08: 'rangdao',
  L09: 'killer'
};

const deckBuilderFilterState = {
  theme: 'ALL',
  type: 'ALL',
  status: 'ALL',
  searchQuery: ''
};

let isDeckBuilderControlsBound = false;

function resetDeckBuilderFilter() {
  deckBuilderFilterState.theme = 'ALL';
  deckBuilderFilterState.type = 'ALL';
  deckBuilderFilterState.status = 'ALL';
  deckBuilderFilterState.searchQuery = '';
  const searchInput = document.getElementById('input-deck-search');
  const clearBtn = document.getElementById('btn-clear-deck-search');
  if (searchInput) searchInput.value = '';
  if (clearBtn) clearBtn.style.display = 'none';
}

function cardMatchesDeckTheme(card, themeKey, currentLeaderId) {
  if (!card) return false;
  if (themeKey === 'ALL') return true;
  if (themeKey === 'MATCH_LEADER') {
    const leaderTheme = DECK_BUILDER_LEADER_THEMES[currentLeaderId] || 'jit';
    return cardMatchesDeckTheme(card, leaderTheme, currentLeaderId);
  }

  const id = String(card.futureBaseId || card.id || '');
  if (themeKey === 'killer') return /^KL/i.test(id) || id === 'L09' || hasCardTribe(card, 'ENTITY');
  if (themeKey === 'rangdao') return /^RD/i.test(id) || id === 'L08' || hasCardTribe(card, 'รางดาว');
  if (themeKey === 'madoka') return /^MD/i.test(id) || hasCardTribe(card, 'สาวน้อยเวทมนตร์');
  if (themeKey === 'dino') return /^DN/i.test(id) || hasCardTribe(card, 'ไดโน');
  if (themeKey === 'doom') return /^D[MS]\d/i.test(id) || hasCardTribe(card, 'วันสิ้นโลก');
  if (themeKey === 'demon') return /^DM[MS]/i.test(id) || hasCardTribe(card, 'ปีศาจ');
  if (themeKey === 'nuea') return /^N[MS]\d/i.test(id) || hasCardTribe(card, 'ไทย');
  if (themeKey === 'oat') return /^O[MS]\d/i.test(id) || hasCardTribe(card, 'บ้า');
  if (themeKey === 'jit') return /^[MS]\d/i.test(id) || hasCardTribe(card, 'ฮีโร่');
  if (themeKey === 'bt01') return /^BT01/i.test(id);
  if (themeKey === 'bt02') return /^BT02/i.test(id);
  return true;
}

let deckBuilderMobileTab = 'collection';

function switchDeckBuilderMobileTab(tab) {
  deckBuilderMobileTab = tab;
  const splitLayout = document.querySelector('.deck-builder-split-layout');
  const btnCol = document.getElementById('btn-mobile-tab-collection');
  const btnDeck = document.getElementById('btn-mobile-tab-deck');
  const bottomBar = document.getElementById('deck-mobile-bottom-bar');

  if (splitLayout) {
    splitLayout.setAttribute('data-mobile-tab', tab);
  }
  if (btnCol) btnCol.classList.toggle('active', tab === 'collection');
  if (btnDeck) btnDeck.classList.toggle('active', tab === 'deck');

  if (bottomBar) {
    if (window.isMobileUI && window.isMobileUI()) {
      bottomBar.style.display = (tab === 'collection') ? 'flex' : 'none';
    } else {
      bottomBar.style.display = 'none';
    }
  }
}

function ensureDeckBuilderFilterControls() {
  if (isDeckBuilderControlsBound) return;
  isDeckBuilderControlsBound = true;

  // Mobile nav tabs
  const tabColBtn = document.getElementById('btn-mobile-tab-collection');
  const tabDeckBtn = document.getElementById('btn-mobile-tab-deck');
  const goColBtn = document.getElementById('btn-mobile-go-collection');
  const bottomViewBtn = document.getElementById('dmbb-btn-view-deck');
  const bottomSaveBtn = document.getElementById('dmbb-btn-save-deck');
  const mobileLeaderBar = document.getElementById('mobile-current-leader-bar');

  if (tabColBtn) tabColBtn.onclick = () => switchDeckBuilderMobileTab('collection');
  if (tabDeckBtn) tabDeckBtn.onclick = () => switchDeckBuilderMobileTab('deck');
  if (goColBtn) goColBtn.onclick = () => switchDeckBuilderMobileTab('collection');
  if (bottomViewBtn) bottomViewBtn.onclick = () => switchDeckBuilderMobileTab('deck');
  if (bottomSaveBtn) {
    bottomSaveBtn.onclick = () => {
      const mainSaveBtn = document.getElementById('btn-save-start');
      if (mainSaveBtn) mainSaveBtn.click();
    };
  }
  if (mobileLeaderBar) {
    mobileLeaderBar.onclick = () => {
      switchDeckBuilderMobileTab('deck');
      const dropdown = document.getElementById('leader-picker-dropdown');
      if (dropdown) dropdown.style.display = 'block';
    };
  }

  // Theme buttons
  const themeContainer = document.getElementById('deck-filter-themes-row');
  if (themeContainer) {
    themeContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('.deck-theme-btn');
      if (!btn) return;
      themeContainer.querySelectorAll('.deck-theme-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      deckBuilderFilterState.theme = btn.dataset.theme || 'ALL';
      if (typeof playButtonClick === 'function') playButtonClick();
      renderDeckBuilder();
    });
  }

  // Quick 1-click Match Leader toggle
  const quickMatchBtn = document.getElementById('btn-quick-match-leader');
  if (quickMatchBtn) {
    quickMatchBtn.onclick = () => {
      deckBuilderFilterState.theme = (deckBuilderFilterState.theme === 'MATCH_LEADER') ? 'ALL' : 'MATCH_LEADER';
      if (typeof playButtonClick === 'function') playButtonClick();
      renderDeckBuilder();
    };
  }

  // Type pills
  const typeContainer = document.getElementById('deck-filter-type-group');
  if (typeContainer) {
    typeContainer.addEventListener('click', (e) => {
      const pill = e.target.closest('.deck-sub-pill');
      if (!pill) return;
      typeContainer.querySelectorAll('.deck-sub-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      deckBuilderFilterState.type = pill.dataset.type || 'ALL';
      if (typeof playButtonClick === 'function') playButtonClick();
      renderDeckBuilder();
    });
  }

  // Status pills
  const statusContainer = document.getElementById('deck-filter-status-group');
  if (statusContainer) {
    statusContainer.addEventListener('click', (e) => {
      const pill = e.target.closest('.deck-sub-pill');
      if (!pill) return;
      statusContainer.querySelectorAll('.deck-sub-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      deckBuilderFilterState.status = pill.dataset.status || 'ALL';
      if (typeof playButtonClick === 'function') playButtonClick();
      renderDeckBuilder();
    });
  }

  // Search input
  const searchInput = document.getElementById('input-deck-search');
  const clearBtn = document.getElementById('btn-clear-deck-search');
  if (searchInput) {
    searchInput.oninput = () => {
      const val = searchInput.value;
      deckBuilderFilterState.searchQuery = val;
      if (clearBtn) clearBtn.style.display = val ? 'block' : 'none';
      renderDeckBuilder();
    };
  }
  if (clearBtn && searchInput) {
    clearBtn.onclick = () => {
      searchInput.value = '';
      deckBuilderFilterState.searchQuery = '';
      clearBtn.style.display = 'none';
      if (typeof playButtonClick === 'function') playButtonClick();
      renderDeckBuilder();
    };
  }

  // Toggle leader dropdown picker
  const toggleLeaderBtn = document.getElementById('btn-toggle-leader-picker');
  const activeLeaderBox = document.getElementById('active-leader-preview-box');
  const toggleLeaderDropdown = () => {
    const dropdown = document.getElementById('leader-picker-dropdown');
    if (dropdown) {
      const isHidden = (dropdown.style.display === 'none' || !dropdown.style.display);
      dropdown.style.display = isHidden ? 'block' : 'none';
      const toggleText = document.getElementById('leader-toggle-text');
      if (toggleText) toggleText.textContent = isHidden ? '▲ ปิดรายการ' : '🔄 เปลี่ยนลีดเดอร์';
    }
  };
  if (toggleLeaderBtn) toggleLeaderBtn.onclick = toggleLeaderDropdown;
  if (activeLeaderBox) activeLeaderBox.onclick = toggleLeaderDropdown;
}

function syncFilterControlsUI() {
  const themeContainer = document.getElementById('deck-filter-themes-row');
  if (themeContainer) {
    themeContainer.querySelectorAll('.deck-theme-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.theme === deckBuilderFilterState.theme);
    });
  }
  const quickMatchBtn = document.getElementById('btn-quick-match-leader');
  if (quickMatchBtn) {
    quickMatchBtn.classList.toggle('active', deckBuilderFilterState.theme === 'MATCH_LEADER');
  }
  const typeContainer = document.getElementById('deck-filter-type-group');
  if (typeContainer) {
    typeContainer.querySelectorAll('.deck-sub-pill').forEach(pill => {
      pill.classList.toggle('active', pill.dataset.type === deckBuilderFilterState.type);
    });
  }
  const statusContainer = document.getElementById('deck-filter-status-group');
  if (statusContainer) {
    statusContainer.querySelectorAll('.deck-sub-pill').forEach(pill => {
      pill.classList.toggle('active', pill.dataset.status === deckBuilderFilterState.status);
    });
  }
}

function deckBuilderTryAddCard(card, customMax) {
  if (!card) return false;
  const currentLeaderId = currentDeckConfig.leaderId;
  const lock = getCardLeaderLock(card);
  const isRestricted = lock && (lock.leaderId !== currentLeaderId);
  if (isRestricted) {
    showDeckBuilderFeedback(lock.alertMsg || `🔒 การ์ด "${card.name}" ไม่สามารถใส่ในเด็คของลีดเดอร์นี้ได้`, true);
    return false;
  }
  const limit = customMax !== undefined ? Number(customMax) : getCardMaxCopies(card);
  const countInDeck = currentDeckConfig.mainDeck.filter(id => id === card.id).length;
  if (countInDeck >= limit) {
    showDeckBuilderFeedback(`⚠️ ใส่ "${card.name}" ครบสูงสุด ${limit} ใบแล้ว`, true);
    return false;
  }
  if (currentDeckConfig.mainDeck.length >= 20) {
    showDeckBuilderFeedback('⚠️ การ์ดในเด็คครบ 20 ใบแล้ว! กดปุ่ม − เพื่อนำใบอื่นออกก่อน', true);
    return false;
  }
  currentDeckConfig.mainDeck.push(card.id);
  if (typeof playCardDraw === 'function') playCardDraw();
  return true;
}

function deckBuilderTryRemoveOne(cardId) {
  const removeIdx = currentDeckConfig.mainDeck.lastIndexOf(cardId);
  if (removeIdx === -1) return false;
  currentDeckConfig.mainDeck.splice(removeIdx, 1);
  if (typeof playButtonClick === 'function') playButtonClick();
  return true;
}

function renderDeckCurrentTray() {
  // 1. Render Active Leader Preview + Tint Deck Builder by Leader Theme
  const activeLeaderBox = document.getElementById('active-leader-preview-box');
  const currentLeaderId = currentDeckConfig.leaderId;
  const currentLeader = CARD_DATABASE.find(c => c.id === currentLeaderId && c.type === 'Leader') || CARD_DATABASE.find(c => c.type === 'Leader');
  const LEADER_ACCENTS = { L01: '#3ee08f', L02: '#f0a347', L03: '#e8c977', L04: '#a3e635', L05: '#c084fc', L06: '#fb923c', L07: '#f472b6', L08: '#38bdf8', L09: '#ef4444' };
  const builderBox = document.querySelector('#deck-builder-modal .deck-builder-box');
  if (builderBox && currentLeader) {
    builderBox.style.setProperty('--db-accent', LEADER_ACCENTS[currentLeader.id] || '#f3c969');
  }
  if (activeLeaderBox && currentLeader) {
    const rawDesc = typeof getCardDescription === 'function' ? getCardDescription(currentLeader) : (currentLeader.desc || '');
    const skillHTML = (window.BOFCardText && typeof window.BOFCardText.formatAbilityHTML === 'function')
      ? window.BOFCardText.formatAbilityHTML(rawDesc)
      : String(rawDesc).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])).replace(/\n/g, '<br>');
    activeLeaderBox.innerHTML = `
      <div class="alp-top">
        <img src="${currentLeader.image}" alt="${currentLeader.name}" class="alp-thumb">
        <div class="alp-info">
          <div class="alp-name">${currentLeader.name}</div>
          <div class="alp-meta-row">
            <span class="alp-hp">👑 HP ${currentLeader.maxHp || 6}</span>
            ${currentLeader.tribe ? `<span class="alp-tribe">เผ่า ${currentLeader.tribe}</span>` : ''}
          </div>
        </div>
        <span class="alp-change-pill">เปลี่ยน ▾</span>
      </div>
      ${rawDesc ? `<div class="alp-skill um-ability-body">${skillHTML}</div>` : ''}
    `;
    activeLeaderBox.title = 'คลิกเพื่อเลือก Leader อื่น · ชี้เมาส์เพื่อดูรายละเอียดเต็ม';
    if (typeof attachCardTooltipEvents === 'function') {
      attachCardTooltipEvents(activeLeaderBox, currentLeader, null);
    }
  }

  // อัปเดตแถบลีดเดอร์บนมือถือ (Mobile Leader Bar)
  const mclbThumb = document.getElementById('mclb-thumb');
  const mclbName = document.getElementById('mclb-name');
  if (mclbThumb && currentLeader) mclbThumb.src = currentLeader.image;
  if (mclbName && currentLeader) mclbName.textContent = currentLeader.name;

  // 2. Render Deck Cards List (Left Column) + Live Analytics
  const trayList = document.getElementById('deck-current-tray-list');
  const countSummary = document.getElementById('deck-tray-count-summary');
  const typeBreakdown = document.getElementById('deck-tray-type-breakdown');
  const badgeInDeck = document.getElementById('badge-in-deck-count');
  if (!trayList) return;

  trayList.innerHTML = '';
  const mainDeck = currentDeckConfig.mainDeck || [];
  const count = mainDeck.length;

  if (countSummary) {
    countSummary.textContent = `${count}/20 ใบ`;
    countSummary.className = `deck-tray-count-badge ${count === 20 ? '' : 'is-incomplete'}`;
  }

  // อัปเดตตัวนับบนแท็บมือถือและแถบลอยล่างจอ
  const mobileTabBadge = document.getElementById('dmt-deck-count-badge');
  if (mobileTabBadge) {
    mobileTabBadge.textContent = `${count}/20`;
    mobileTabBadge.className = `dmt-badge ${count === 20 ? 'is-complete' : 'is-incomplete'}`;
  }
  const mobileBottomCount = document.getElementById('dmbb-count');
  const mobileBottomHint = document.getElementById('dmbb-hint');
  const mobileBottomSave = document.getElementById('dmbb-btn-save-deck');
  if (mobileBottomCount) {
    mobileBottomCount.textContent = `🃏 ${count}/20 ใบ`;
    mobileBottomCount.style.color = (count === 20) ? '#4ade80' : '#f87171';
  }
  if (mobileBottomHint) {
    mobileBottomHint.textContent = (count === 20) ? 'เด็คครบพร้อมดวล' : `(ต้องการอีก ${20 - count} ใบ)`;
  }
  if (mobileBottomSave) {
    mobileBottomSave.disabled = (count !== 20);
  }

  let monsterCount = 0;
  let normalSpellCount = 0;
  let reactionSpellCount = 0;
  let landSpellCount = 0;
  let atkSum = 0;
  const atkBins = [0, 0, 0, 0];
  const cardCounts = {};
  mainDeck.forEach(id => {
    cardCounts[id] = (cardCounts[id] || 0) + 1;
    const card = CARD_DATABASE.find(c => c.id === id);
    if (card) {
      if (card.type === 'Monster') {
        monsterCount++;
        const p = Number(card.power || 0);
        atkSum += p;
        const binIdx = p <= 1 ? 0 : (p === 2 ? 1 : (p === 3 ? 2 : 3));
        atkBins[binIdx]++;
      } else if (card.type === 'ReactionSpell') {
        reactionSpellCount++;
      } else if (card.type === 'LandSpell') {
        landSpellCount++;
      } else {
        normalSpellCount++;
      }
    }
  });

  const spellTotal = normalSpellCount + reactionSpellCount + landSpellCount;
  if (typeBreakdown) {
    typeBreakdown.textContent = `⚔️ ${monsterCount} · 📜 ${spellTotal}`;
  }
  if (badgeInDeck) {
    badgeInDeck.textContent = Object.keys(cardCounts).length;
  }

  // อัปเดตแถบสัดส่วนเด็ค + กราฟ ATK Curve
  const denom = Math.max(1, count);
  const setW = (id, n) => { const el = document.getElementById(id); if (el) el.style.width = `${(n / denom) * 100}%`; };
  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setW('dba-seg-unit', monsterCount);
  setW('dba-seg-normal', normalSpellCount);
  setW('dba-seg-react', reactionSpellCount);
  setW('dba-seg-land', landSpellCount);
  setT('dba-cnt-unit', monsterCount);
  setT('dba-cnt-normal', normalSpellCount);
  setT('dba-cnt-react', reactionSpellCount);
  setT('dba-cnt-land', landSpellCount);
  setT('dba-avg-atk', `ATK เฉลี่ย ${monsterCount ? (atkSum / monsterCount).toFixed(1) : '0.0'}`);
  const maxBin = Math.max(1, ...atkBins);
  atkBins.forEach((v, i) => {
    setT(`dba-atk${i + 1}-n`, v);
    const bar = document.getElementById(`dba-atk${i + 1}-b`);
    if (bar) bar.style.height = `${v ? Math.max(14, Math.round((v / maxBin) * 100)) : 0}%`;
  });

  if (count === 0) {
    trayList.innerHTML = '<div class="deck-tray-empty-hint">ยังไม่มีการ์ดในเด็ค — กด + หรือคลิกการ์ดจากคลังด้านขวาเพื่อเพิ่มเข้าเด็ค</div>';
    return;
  }

  // เรียงลำดับในเด็คให้ดูง่าย: ยูนิต (พลังมากไปน้อย) -> เวทปกติ -> รีแอคชั่น -> แลนด์สเปล
  const TYPE_ORDER = { Monster: 0, NormalSpell: 1, ReactionSpell: 2, LandSpell: 3 };
  const sortedIds = Object.keys(cardCounts).sort((a, b) => {
    const cardA = CARD_DATABASE.find(c => c.id === a);
    const cardB = CARD_DATABASE.find(c => c.id === b);
    if (!cardA || !cardB) return 0;
    const oA = TYPE_ORDER[cardA.type] ?? 4;
    const oB = TYPE_ORDER[cardB.type] ?? 4;
    if (oA !== oB) return oA - oB;
    if (cardA.type === 'Monster') {
      const pd = (cardB.power || 0) - (cardA.power || 0);
      if (pd !== 0) return pd;
    }
    return (cardA.name || '').localeCompare(cardB.name || '');
  });

  sortedIds.forEach(id => {
    const card = CARD_DATABASE.find(c => c.id === id);
    if (!card) return;
    const num = cardCounts[id];
    const maxAllowed = getCardMaxCopies(card);
    const row = document.createElement('div');
    row.className = 'deck-list-row-item';
    row.dataset.cardType = card.type;
    row.title = `ชี้ดูสกิล · คลิกขวาดูใบใหญ่ · กด − / + ปรับจำนวน`;

    const typeText = card.type === 'Monster'
      ? `⚔️ พลัง ${card.power !== undefined ? card.power : 0}`
      : (card.type === 'ReactionSpell' ? '⚡ รีแอคชั่น' : (card.type === 'LandSpell' ? '🗺️ แลนด์สเปล' : '🔮 เวทปกติ'));

    row.innerHTML = `
      <div class="dlr-left">
        <img src="${card.image}" alt="${card.name}" class="dlr-thumb">
        <div class="dlr-meta">
          <div class="dlr-name">${card.name}</div>
          <div class="dlr-type-power">
            <span>${typeText}</span>
            ${card.rarity ? `<span class="dlr-rar r-${card.rarity}">${card.rarity}</span>` : ''}
          </div>
        </div>
      </div>
      <div class="dlr-right">
        <button type="button" class="dlr-step-btn is-minus" title="นำออก 1 ใบ" aria-label="นำ ${card.name} ออก 1 ใบ">−</button>
        <span class="dlr-count-badge ${num >= maxAllowed ? 'maxed' : ''}">×${num}</span>
        <button type="button" class="dlr-step-btn is-plus" title="เพิ่มอีก 1 ใบ" aria-label="เพิ่ม ${card.name} อีก 1 ใบ" ${(num >= maxAllowed || count >= 20) ? 'disabled' : ''}>+</button>
      </div>
    `;

    if (typeof attachCardTooltipEvents === 'function') {
      attachCardTooltipEvents(row, card, null);
    }
    row.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (typeof hideCardTooltip === 'function') hideCardTooltip();
      if (typeof window.openCardDetailModal === 'function') {
        window.openCardDetailModal(card, null, row.querySelector('.dlr-thumb'));
      }
    });

    const minusBtn = row.querySelector('.dlr-step-btn.is-minus');
    const plusBtn = row.querySelector('.dlr-step-btn.is-plus');
    if (minusBtn) {
      minusBtn.onclick = (e) => {
        e.stopPropagation();
        if (deckBuilderTryRemoveOne(id)) renderDeckBuilder();
      };
    }
    if (plusBtn) {
      plusBtn.onclick = (e) => {
        e.stopPropagation();
        if (deckBuilderTryAddCard(card, maxAllowed)) renderDeckBuilder();
      };
    }
    row.onclick = (e) => {
      e.stopPropagation();
      if (deckBuilderTryRemoveOne(id)) renderDeckBuilder();
    };

    trayList.appendChild(row);
  });
}

function renderDeckBuilder() {
  ensureDeckSlotsToolbar();
  ensureDeckBuilderFilterControls();
  syncFilterControlsUI();
  switchDeckBuilderMobileTab(deckBuilderMobileTab);

  const leaderContainer = document.getElementById('leader-pool-list');
  const mainContainer = document.getElementById('main-pool-list');
  if (leaderContainer) leaderContainer.innerHTML = '';
  if (mainContainer) mainContainer.innerHTML = '';

  const saveBtn = document.getElementById('btn-save-start');
  if (saveBtn) saveBtn.textContent = `✅ บันทึกสล็อต ${deckSlotsState.activeSlot + 1}`;

  // 1. Leader Selection Pool (Rendered inside leader-picker-dropdown)
  if (leaderContainer) {
    CARD_DATABASE.filter(c => c.type === 'Leader').forEach(leader => {
      const item = document.createElement('div');
      item.className = 'pool-item';
      item.dataset.cardId = leader.id;
      const isSelected = (currentDeckConfig.leaderId === leader.id);
      const cardEl = document.createElement('div');
      cardEl.className = `card Leader ${isSelected ? 'selected-leader' : ''}`;
      cardEl.innerHTML = `
        <div>
          <div class="card-header"><span class="card-type">LEADER</span></div>
          <div class="card-art"><img src="${leader.image}" alt="${leader.name}"></div>
          <div class="card-name">${leader.name}</div>
        </div>
        <div class="card-power" style="background:#be185d;">👑 HP: ${leader.maxHp}</div>
      `;
      attachCardTooltipEvents(cardEl, leader, null);
      cardEl.addEventListener('click', () => {
        if (currentDeckConfig.leaderId !== leader.id) {
          currentDeckConfig.leaderId = leader.id;
          // ตรวจสอบและคัดการ์ดที่ล็อกลีดเดอร์อื่นออกจากเด็คอัตโนมัติ
          const restrictedInDeck = currentDeckConfig.mainDeck.filter(cid => {
            const cObj = CARD_DATABASE.find(c => c.id === cid);
            return cObj && isCardRestrictedForCurrentLeader(cObj, leader.id);
          });
          if (restrictedInDeck.length > 0) {
            currentDeckConfig.mainDeck = currentDeckConfig.mainDeck.filter(cid => {
              const cObj = CARD_DATABASE.find(c => c.id === cid);
              return !cObj || !isCardRestrictedForCurrentLeader(cObj, leader.id);
            });
            showDeckBuilderFeedback(`⚠️ สลับลีดเดอร์เป็น "${leader.name}" และนำการ์ดที่ไม่ตรงเงื่อนไขลีดเดอร์ออก ${restrictedInDeck.length} ใบ`);
          }
        }
        const dropdown = document.getElementById('leader-picker-dropdown');
        if (dropdown) dropdown.style.display = 'none';
        const toggleText = document.getElementById('leader-toggle-text');
        if (toggleText) toggleText.textContent = '🔄 เปลี่ยนลีดเดอร์';
        if (typeof playButtonClick === 'function') playButtonClick();
        renderDeckBuilder();
      });
      item.appendChild(cardEl);

      if (isSelected) {
        const tag = document.createElement('div');
        tag.className = 'leader-selected-tag';
        tag.textContent = '✓ เลือกอยู่';
        item.appendChild(tag);
      }

      leaderContainer.appendChild(item);
    });
  }

  // 2. Render Left Column Deck Tray Summary & Cards
  renderDeckCurrentTray();

  // 3. Right Column: Main Deck Cards Pool with Category & Search Filters
  const allCards = CARD_DATABASE.filter(c => c.type !== 'Leader');
  const totalCountEl = document.getElementById('deck-cards-total-count');
  const visibleCountEl = document.getElementById('deck-cards-visible-count');
  if (totalCountEl) totalCountEl.textContent = allCards.length;

  const currentLeaderId = currentDeckConfig.leaderId;
  const currentLeader = CARD_DATABASE.find(c => c.id === currentLeaderId);
  const matchLeaderBtn = document.getElementById('btn-filter-match-leader');
  if (matchLeaderBtn && currentLeader) {
    matchLeaderBtn.innerHTML = `<span class="dtb-icon">👑</span> ตรงกับลีดเดอร์ (${currentLeader.name})`;
  }

  const query = (deckBuilderFilterState.searchQuery || '').trim().toLowerCase();

  const filteredCards = allCards.filter(card => {
    // 3.1 Theme Filter
    if (!cardMatchesDeckTheme(card, deckBuilderFilterState.theme, currentLeaderId)) {
      return false;
    }

    // 3.2 Type Filter (รองรับแยกประเภทย่อย เวทปกติ / รีแอคชั่น / แลนด์สเปล)
    const fType = deckBuilderFilterState.type;
    if (fType === 'Monster' && card.type !== 'Monster') return false;
    if (fType === 'Spell' && card.type === 'Monster') return false;
    if (fType === 'NormalSpell' && card.type !== 'NormalSpell') return false;
    if (fType === 'ReactionSpell' && card.type !== 'ReactionSpell') return false;
    if (fType === 'LandSpell' && card.type !== 'LandSpell') return false;

    // 3.3 Status Filter
    const countInDeck = currentDeckConfig.mainDeck.filter(id => id === card.id).length;
    if (deckBuilderFilterState.status === 'IN_DECK' && countInDeck === 0) {
      return false;
    }

    // 3.4 Search Query
    if (query) {
      const matchName = (card.name || '').toLowerCase().includes(query);
      const matchDesc = (card.desc || '').toLowerCase().includes(query);
      const matchTribe = (card.tribe || '').toLowerCase().includes(query);
      const matchPower = (card.power !== undefined && String(card.power) === query);
      if (!matchName && !matchDesc && !matchTribe && !matchPower) {
        return false;
      }
    }

    return true;
  });

  if (visibleCountEl) visibleCountEl.textContent = filteredCards.length;

  if (mainContainer) {
    if (filteredCards.length === 0) {
      const emptyState = document.createElement('div');
      emptyState.className = 'card-pool-empty-state';
      emptyState.innerHTML = `
        <p>🔍 ไม่พบการ์ดที่ตรงกับเงื่อนไขตัวกรองหรือคำค้นหานี้</p>
        <button type="button" class="btn" style="background:#0284c7;" id="btn-reset-deck-filter">🔄 รีเซ็ตตัวกรองทั้งหมด</button>
      `;
      mainContainer.appendChild(emptyState);
      const resetBtn = document.getElementById('btn-reset-deck-filter');
      if (resetBtn) {
        resetBtn.onclick = () => {
          resetDeckBuilderFilter();
          syncFilterControlsUI();
          renderDeckBuilder();
        };
      }
    } else {
      filteredCards.forEach(card => {
        const maxAllowed = getCardMaxCopies(card);
        const countInDeck = currentDeckConfig.mainDeck.filter(id => id === card.id).length;
        const lock = getCardLeaderLock(card);
        const isRestricted = lock && (lock.leaderId !== currentLeaderId);

        const item = document.createElement('div');
        item.className = `pool-item ${isRestricted ? 'is-restricted' : ''} ${countInDeck > 0 ? 'in-deck' : ''} ${countInDeck >= maxAllowed ? 'is-maxed' : ''}`;
        item.dataset.cardId = card.id;
        const cardEl = createCardElement(card, null);

        const getLimit = () => (cardEl.dataset.allowedMax !== undefined ? Number(cardEl.dataset.allowedMax) : maxAllowed);

        cardEl.addEventListener('click', () => {
          const limit = getLimit();
          if (countInDeck < limit) {
            if (deckBuilderTryAddCard(card, limit)) renderDeckBuilder();
          } else {
            if (deckBuilderTryRemoveOne(card.id)) renderDeckBuilder();
          }
        });

        const stepper = document.createElement('div');
        stepper.className = 'pool-stepper';

        const minusBtn = document.createElement('button');
        minusBtn.type = 'button';
        minusBtn.className = 'pool-step-btn is-minus';
        minusBtn.textContent = '−';
        minusBtn.title = `นำ "${card.name}" ออก 1 ใบ`;
        minusBtn.disabled = countInDeck <= 0;
        minusBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (deckBuilderTryRemoveOne(card.id)) renderDeckBuilder();
        });

        const badge = document.createElement('div');
        badge.className = `count-badge ${countInDeck >= maxAllowed ? 'maxed' : ''}`;
        badge.textContent = `${countInDeck}/${maxAllowed}`;
        badge.title = `ใส่ในเด็ค ${countInDeck} / ${maxAllowed} ใบ`;

        const plusBtn = document.createElement('button');
        plusBtn.type = 'button';
        plusBtn.className = 'pool-step-btn is-plus';
        plusBtn.textContent = '+';
        plusBtn.title = `เพิ่ม "${card.name}" เข้าเด็ค 1 ใบ`;
        plusBtn.disabled = isRestricted || countInDeck >= maxAllowed || currentDeckConfig.mainDeck.length >= 20;
        plusBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (deckBuilderTryAddCard(card, getLimit())) renderDeckBuilder();
        });

        stepper.appendChild(minusBtn);
        stepper.appendChild(badge);
        stepper.appendChild(plusBtn);

        item.appendChild(cardEl);
        item.appendChild(stepper);

        if (isRestricted) {
          const lockTag = document.createElement('div');
          lockTag.className = 'restricted-badge';
          lockTag.textContent = lock.badgeText || '🔒 ติดเงื่อนไขลีดเดอร์';
          item.appendChild(lockTag);
        }

        mainContainer.appendChild(item);
      });
    }
  }

  const count = currentDeckConfig.mainDeck.length;
  const statusEl = document.getElementById('deck-status-text');
  if (statusEl) {
    const isComplete = (count === 20);
    statusEl.className = `db-status-pill ${isComplete ? 'is-ready' : 'is-incomplete'}`;
    statusEl.textContent = isComplete
      ? `✅ พร้อมดวล · 20/20 ใบ`
      : `⚠️ ขาดอีก ${20 - count} ใบ · ${count}/20`;
  }
  if (saveBtn) saveBtn.disabled = (count !== 20);
}

document.getElementById('btn-open-deck')?.addEventListener('click', openDeckBuilder);
document.getElementById('btn-reset-deck')?.addEventListener('click', () => {
  currentDeckConfig.mainDeck = [];
  renderDeckBuilder();
});

document.getElementById('btn-default-deck')?.addEventListener('click', () => {
  const chosenLeaderId = currentDeckConfig.leaderId || 'L01';
  const leaderCard = CARD_DATABASE.find(c => c.id === chosenLeaderId);
  const autoList = autoBuildDeckForLeader(chosenLeaderId);
  currentDeckConfig.leaderId = chosenLeaderId;
  currentDeckConfig.mainDeck = [...autoList];
  renderDeckBuilder();
  showDeckBuilderFeedback(`⚡ จัดเด็คอัตโนมัติตามลีดเดอร์ "${leaderCard ? leaderCard.name : chosenLeaderId}" (${autoList.length}/20 ใบ) เรียบร้อยแล้ว!`);
});

document.getElementById('btn-save-start')?.addEventListener('click', () => {
  if (currentDeckConfig.mainDeck.length !== 20) return;
  // ตรวจสอบความถูกต้องของการ์ดที่ล็อกลีดเดอร์ก่อนบันทึก
  const invalidCardId = currentDeckConfig.mainDeck.find(cid => {
    const cObj = CARD_DATABASE.find(c => c.id === cid);
    return cObj && isCardRestrictedForCurrentLeader(cObj, currentDeckConfig.leaderId);
  });
  if (invalidCardId) {
    const badCard = CARD_DATABASE.find(c => c.id === invalidCardId);
    const lock = getCardLeaderLock(badCard);
    alert(lock ? lock.alertMsg : `การ์ด "${badCard ? badCard.name : invalidCardId}" ไม่สามารถใส่ในเด็คนี้ได้`);
    return;
  }
  const activeIdx = deckSlotsState.activeSlot;
  const nameInput = document.getElementById('input-deck-slot-name');
  const slotName = (nameInput && nameInput.value.trim()) || currentDeckConfig.name || `เด็คจัดเอง #${activeIdx + 1}`;
  currentDeckConfig.name = slotName;
  deckSlotsState.slots[activeIdx] = {
    name: slotName,
    leaderId: currentDeckConfig.leaderId,
    mainDeck: [...currentDeckConfig.mainDeck]
  };
  persistDeckSlotsState();
  document.getElementById('deck-builder-modal').style.display = 'none';
  setLog(`✅ บันทึกเด็ค "${slotName}" (สล็อต ${activeIdx + 1}) เรียบร้อยแล้ว!`);
});

function initGame() {
  if (window.BOFTutorial && typeof window.BOFTutorial.abortSession === 'function') {
    window.BOFTutorial.abortSession();
  }
  if (window.BOFComboReplay && typeof window.BOFComboReplay.stopAll === 'function') {
    window.BOFComboReplay.stopAll();
  }
  if (window.BOFSandbox && typeof window.BOFSandbox.setDummyAIEnabled === 'function') {
    window.BOFSandbox.setDummyAIEnabled(false);
  }
  gameState.turnCount = 1;
  gameState.activeTurn = 'player';
  gameState.phase = 'Mulligan';
  gameState.mulliganSelected = [];
  gameState.selectedHandIndex = null;
  gameState.selectedAttackerSlot = null;
  gameState.pendingAttack = null;
  gameState.pendingAction = null;
  gameState.isRollingDice = false;
  gameState.isWaitingForChoice = false;
  gameState.isAttacking = false;
  if (gameState._attackingTimeout) {
    clearTimeout(gameState._attackingTimeout);
    gameState._attackingTimeout = null;
  }
  gameState.gameOver = false;
  resetMatchLogs();

  previousBoardUids = {
    player: [null, null, null],
    ai: [null, null, null]
  };

  const scrollbox = document.getElementById('action-log-scrollbox');
  if (scrollbox) scrollbox.innerHTML = '';

  const allLeaderIds = ['L01', 'L02', 'L03', 'L04', 'L05', 'L06', 'L07', 'L08', 'L09'];
  const chosenAiLeaderId = (aiConfig.deckChoice === 'RANDOM')
    ? allLeaderIds[Math.floor(Math.random() * allLeaderIds.length)]
    : aiConfig.deckChoice;
  const chosenAiDeckList = getAIDeckListForLeader(chosenAiLeaderId, aiConfig.difficulty);

  gameState.player = createContestant('Player', true, 'P1', currentDeckConfig.leaderId, currentDeckConfig.mainDeck);
  gameState.ai = createContestant('AI', false, 'AI', chosenAiLeaderId, chosenAiDeckList);

  const aiHeaderTitle = document.querySelector('.ai-mat-half .side-header-bar > span:first-child');
  if (aiHeaderTitle && gameState.ai && gameState.ai.leader) {
    const diffShort = aiConfig.difficulty === 'EASY' ? '🟢ง่าย' : (aiConfig.difficulty === 'HARD' ? '🔴โหด' : '🟡ปกติ');
    aiHeaderTitle.innerHTML = `🤖 <b>${gameState.ai.leader.name}</b> <span class="ai-header-diff-pill is-${aiConfig.difficulty.toLowerCase()}">${diffShort}</span>`;
  }

  ensureZoneUIAndViewers();
  setupInGameControlBar();
  initArenaCustomBackground();
  if (window.BOFShop && typeof window.BOFShop.applyEquippedCosmetics === 'function') {
    window.BOFShop.applyEquippedCosmetics();
  }
  renderGame();

  const mulliganModal = document.getElementById('mulligan-modal');
  if (mulliganModal) mulliganModal.style.display = 'none';

  setLog(`⚔️ การประลองเริ่มต้น! AI ใช้ลีดเดอร์ [${gameState.ai.leader.name}] ระดับความยาก [${getAIDifficultyLabel(aiConfig.difficulty)}]`);

  // ทอยเหรียญตัดสินว่าใครเริ่มก่อน แล้วสับกองการ์ด
  startCoinToss({
    onComplete: (isPlayerFirst) => {
      gameState.activeTurn = isPlayerFirst ? 'player' : 'ai';
      gameState.player.isFirstPlayer = isPlayerFirst;
      gameState.ai.isFirstPlayer = !isPlayerFirst;
      setLog(`🪙 ผลการทอยเหรียญ: ${isPlayerFirst ? 'ผู้เล่นเริ่มก่อน (หัว)' : 'AI เริ่มก่อน (ก้อย)'}! กำลังสับกองการ์ด...`);
      
      playDeckShuffleAnimation(() => {
        drawCards(gameState.player, 5);
        drawCards(gameState.ai, 5);
        if (mulliganModal) mulliganModal.style.display = 'flex';
        setLog(`🃏 จั่วการ์ดเริ่มต้น 5 ใบ! เข้าสู่ช่วง Mulligan (เปลี่ยนการ์ดเริ่มต้น)`);
        renderGame();
        renderMulliganModal();
      });
    }
  });
}


/* ============================================================================
   หมวดที่ 11: ระบบล็อบบี้ และระบบดวลกับเพื่อนออนไลน์ (PeerJS PvP)
   ============================================================================ */
const pvpState = {
  isMultiplayer: false,
  role: null,
  peer: null,
  conn: null,
  roomCode: null,
  localMulliganDone: false,
  remoteMulliganDone: false,
  isApplyingRemote: false,
  waitingForDefense: false,
  isResolvingAttack: false,
  pendingChoiceResolver: null
};

function sendPvpPacket(packet) {
  if (pvpState.isMultiplayer && pvpState.conn && pvpState.conn.open) {
    pvpState.conn.send(packet);
  }
}

function syncBoardToOpponent(latestLogMessage = null) {
  if (!pvpState.isMultiplayer || !pvpState.conn || !pvpState.conn.open || pvpState.isApplyingRemote) return;
  if (pvpState.waitingForDefense || pvpState.isResolvingAttack) return;
  sendPvpPacket({
    type: 'SYNC_BOARD',
    turnCount: gameState.turnCount,
    activeTurnOnReceiver: gameState.activeTurn === 'player' ? 'ai' : 'player',
    phase: gameState.phase,
    gameOver: gameState.gameOver,
    senderData: gameState.player,
    receiverData: gameState.ai,
    logMessage: latestLogMessage
  });
}

// ⏳ รอจนกว่าหน้าต่างตัวเลือก (Choice Modal), การเลือกเป้าหมายบนสนาม และตัวเลือก PvP ทั้งหมดจะเสร็จสมบูรณ์
function waitForAllDecisionsDone(callback) {
  const check = () => {
    const modalOpen = (typeof isChoiceModalOpen === 'function') && isChoiceModalOpen();
    const interceptEl = document.getElementById('intercept-modal');
    const interceptOpen = !!(interceptEl && interceptEl.style.display !== 'none' && interceptEl.style.display !== '');
    const waiting = !!(
      modalOpen ||
      interceptOpen ||
      gameState.isWaitingForChoice ||
      gameState.pendingAction ||
      (typeof pvpState !== 'undefined' && pvpState.pendingChoiceResolver)
    );
    if (!waiting) {
      if (callback) callback();
    } else {
      setTimeout(check, 80);
    }
  };
  setTimeout(check, 30);
}

// 🌐 ส่งตัวเลือกไปให้ฝ่ายตรงข้ามในโหมด PvP และล็อกหน้าจอฝั่งเราจนกว่าฝ่ายตรงข้ามจะเลือกเสร็จ
function requestPvpChoice(title, description, options, onResolve) {
  if (!pvpState.isMultiplayer || !pvpState.conn || !pvpState.conn.open) {
    if (onResolve) onResolve(0);
    return;
  }
  gameState.isWaitingForChoice = true;
  _originalSetLog('⏳ รอฝ่ายตรงข้ามตัดสินใจเลือก...');
  _originalRenderGame();
  const choiceId = 'pvp_choice_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
  pvpState.pendingChoiceResolver = (optIdx) => {
    gameState.isWaitingForChoice = false;
    if (onResolve) onResolve(optIdx);
  };
  sendPvpPacket({
    type: 'REQUEST_PVP_CHOICE',
    choiceId,
    title,
    description,
    options: (options || []).map(o => ({ label: o.label, color: o.color || '#3b82f6' }))
  });
}

const _originalRenderGame = renderGame;
renderGame = function () {
  _originalRenderGame();
  if (pvpState.isMultiplayer && !pvpState.isApplyingRemote && pvpState.localMulliganDone && pvpState.remoteMulliganDone) {
    syncBoardToOpponent();
  }
};

const _originalSetLog = setLog;
setLog = function (message) {
  _originalSetLog(message);
  if (pvpState.isMultiplayer && !pvpState.isApplyingRemote) {
    sendPvpPacket({
      type: 'LOG_ONLY',
      message: message.replace('ของคุณ', 'ของฝ่ายตรงข้าม').replace('คุณ', 'ฝ่ายตรงข้าม')
    });
  }
};

function bindMultiplayerButtons() {
  const confirmMulliganBtn = document.getElementById('btn-confirm-mulligan');
  if (confirmMulliganBtn) {
    const newMulliganBtn = confirmMulliganBtn.cloneNode(true);
    confirmMulliganBtn.parentNode.replaceChild(newMulliganBtn, confirmMulliganBtn);

    newMulliganBtn.addEventListener('click', () => {
      performMulligan(gameState.player, gameState.mulliganSelected);
      applyStartOfGameLeaderEffects(gameState.player);
      document.getElementById('mulligan-modal').style.display = 'none';

      if (!pvpState.isMultiplayer) {
        if (typeof performAIMulligan === 'function') performAIMulligan(gameState.ai);
        applyStartOfGameLeaderEffects(gameState.ai);
        if (gameState.activeTurn === 'ai') {
          startAIFirstTurn();
        } else {
          startPlayerTurn();
        }
        return;
      }

      pvpState.localMulliganDone = true;
      sendPvpPacket({
        type: 'MULLIGAN_READY',
        playerData: gameState.player
      });
      checkBothPlayersMulliganReady();
    });
  }
}

function checkBothPlayersMulliganReady() {
  if (!pvpState.localMulliganDone) return;
  if (!pvpState.remoteMulliganDone) {
    disableControls();
    _originalSetLog('⏳ รอเพื่อนเลือกการ์ด Mulligan...');
    _originalRenderGame();
    return;
  }
  if (pvpState.role === 'host') {
    gameState.activeTurn = 'player';
    startPlayerTurn();
    syncBoardToOpponent('🎲 พร้อมแล้ว! เจ้าของห้องเริ่มเทิร์นที่ 1');
  } else {
    gameState.activeTurn = 'ai';
    disableControls();
    _originalSetLog('🎲 พร้อมแล้ว! รอเจ้าของห้องเล่นเทิร์นที่ 1');
    _originalRenderGame();
  }
}

function handleIncomingPvpData(data) {
  if (!data || !data.type) return;

  if (data.type === 'PLAYER_SURRENDER') {
    // SYNC_BOARD ที่มี surrendered มักมาถึงก่อนและจบแมตช์ไปแล้ว: ห้ามเด้งผลซ้ำ (รางวัล/เควสต์จะนับสองรอบ)
    if (gameState.gameOver) return;
    pvpState.isApplyingRemote = true;
    gameState.gameOver = true;
    gameState.pendingAction = null;
    if (data.senderData) gameState.ai = data.senderData;
    if (data.receiverData) gameState.player = data.receiverData;
    gameState.ai.name = 'ฝ่ายตรงข้าม';
    gameState.player.name = 'Player';
    disableControls();
    _originalSetLog('🏳️ ฝ่ายตรงข้ามประกาศยอมแพ้! คุณเป็นฝ่ายชนะ!');
    _originalRenderGame();
    if (window.BOF_AUDIO && typeof window.BOF_AUDIO.playVictory === 'function') {
      try { window.BOF_AUDIO.playVictory(); } catch (e) {}
    }
    showEndMatchModal('🏆 คุณชนะ!', 'ฝ่ายตรงข้ามกดยอมแพ้ในแมตช์นี้');
    pvpState.isApplyingRemote = false;
    return;
  }

  if (data.type === 'DECLARE_ATTACK') {
    pvpState.isApplyingRemote = true;
    pvpState.isResolvingAttack = true;
    gameState.ai = data.senderData;
    gameState.player = data.receiverData;
    gameState.ai.name = 'ฝ่ายตรงข้าม';
    gameState.player.name = 'Player';
    _originalRenderGame();
    pvpState.isApplyingRemote = false;

    playAttackVisualAnimation(gameState.ai, gameState.player, data.attackerSlot, data.targetType, data.targetSlot, () => {
      checkDefenderAttackReactions(
        gameState.ai,
        gameState.player,
        data.attackerSlot,
        data.targetType,
        data.targetSlot,
        (specialResult) => {
          waitForAllDecisionsDone(() => {
            pvpState.isResolvingAttack = false;
            gameState.isAttacking = false;
            if (gameState._attackingTimeout) {
              clearTimeout(gameState._attackingTimeout);
              gameState._attackingTimeout = null;
            }
            if (specialResult === 'FORCE_END_TURN') {
              executeEndPhaseCleanup(gameState.ai);
              sendPvpPacket({
                type: 'ATTACK_RESOLVED',
                forceEndTurn: true,
                nextTurnCount: gameState.turnCount + 1,
                senderData: gameState.player,
                receiverData: gameState.ai
              });
              gameState.turnCount += 1;
              gameState.activeTurn = 'player';
              startPlayerTurn();
              syncBoardToOpponent();
            } else {
              sendPvpPacket({
                type: 'ATTACK_RESOLVED',
                forceEndTurn: false,
                gameOver: gameState.gameOver,
                attackerSlot: data.attackerSlot,
                senderData: gameState.player,
                receiverData: gameState.ai
              });
              _originalRenderGame();
              checkGameOver();
            }
          });
        }
      );
    });
    return;
  }

  if (data.type === 'ATTACK_RESOLVED') {
    pvpState.isApplyingRemote = true;
    pvpState.waitingForDefense = false;
    pvpState.isResolvingAttack = false;
    gameState.isAttacking = false;
    if (gameState._attackingTimeout) {
      clearTimeout(gameState._attackingTimeout);
      gameState._attackingTimeout = null;
    }
    gameState.ai = data.senderData;
    gameState.player = data.receiverData;
    gameState.ai.name = 'ฝ่ายตรงข้าม';
    gameState.player.name = 'Player';

    if (data.forceEndTurn) {
      gameState.turnCount = data.nextTurnCount;
      gameState.activeTurn = 'ai';
      gameState.phase = 'Main Phase';
      disableControls();
      _originalSetLog('🔮 ฝ่ายตรงข้ามเปิดใช้สกิล "มายอา" พบโซเนบุ — เทิร์นของคุณถูกบังคับจบทันที!');
    }
    const isRemoteOver = !!data.gameOver;
    _originalRenderGame();
    if (!checkGameOver() && isRemoteOver) {
      gameState.gameOver = true;
      disableControls();
    }
    pvpState.isApplyingRemote = false;

    if (!data.forceEndTurn && !gameState.gameOver && data.attackerSlot != null) {
      const attackingM = gameState.player.board[data.attackerSlot];
      if (attackingM && (attackingM.id === 'BT02_05' || (attackingM.name && attackingM.name.includes('ฮิบานะหน้ากากมายา')))) {
        checkHibanaMaskAfterAttack(gameState.player, attackingM, data.attackerSlot, () => {
          syncBoardToOpponent();
        });
      }
    }
    return;
  }

  pvpState.isApplyingRemote = true;
  try {
    if (data.type === 'START_PVP_MATCH') {
      pvpState.isApplyingRemote = false;
      startPvpMatchBoard(pvpState.role);
    } else if (data.type === 'MULLIGAN_READY') {
      pvpState.remoteMulliganDone = true;
      gameState.ai = data.playerData;
      gameState.ai.name = 'ฝ่ายตรงข้าม';
      _originalRenderGame();
      pvpState.isApplyingRemote = false;
      checkBothPlayersMulliganReady();
    } else if (data.type === 'SYNC_BOARD') {
      if (pvpState.isResolvingAttack) return;
      const wasGameOver = gameState.gameOver;
      gameState.turnCount = data.turnCount;
      gameState.activeTurn = data.activeTurnOnReceiver;
      gameState.phase = data.phase;
      gameState.ai = data.senderData;
      gameState.player = data.receiverData;
      gameState.ai.name = 'ฝ่ายตรงข้าม';
      gameState.player.name = 'Player';
      if (data.logMessage) _originalSetLog(data.logMessage);
      _originalRenderGame();
      if (!wasGameOver && gameState.ai.surrendered) {
        // อีกฝั่งกดยอมแพ้ -> แจ้งเตือนและจบแมตช์ฝั่งนี้ทันที
        gameState.gameOver = true;
        gameState.pendingAction = null;
        disableControls();
        _originalSetLog('🏳️ ฝ่ายตรงข้ามประกาศยอมแพ้! คุณเป็นฝ่ายชนะ!');
        if (window.BOF_AUDIO && typeof window.BOF_AUDIO.playVictory === 'function') window.BOF_AUDIO.playVictory();
        setTimeout(() => showEndMatchModal('🏆 คุณชนะ! (ฝ่ายตรงข้ามยอมแพ้)', 'ฝ่ายตรงข้ามกดยอมแพ้ในแมตช์นี้'), 300);
      } else if (!wasGameOver) {
        // ห้ามตั้ง gameOver ก่อน checkGameOver ไม่งั้นจะ return ทันทีและไม่เด้งหน้าต่างผลแมตช์
        if (!checkGameOver() && data.gameOver) {
          gameState.gameOver = true;
          disableControls();
        }
      }
    } else if (data.type === 'PASS_TURN') {
      pvpState.waitingForDefense = false;
      pvpState.isResolvingAttack = false;
      gameState.isAttacking = false;
      if (gameState._attackingTimeout) {
        clearTimeout(gameState._attackingTimeout);
        gameState._attackingTimeout = null;
      }
      gameState.turnCount = data.nextTurnCount;
      gameState.ai = data.senderData;
      gameState.player = data.receiverData;
      gameState.ai.name = 'ฝ่ายตรงข้าม';
      gameState.player.name = 'Player';
      gameState.activeTurn = 'player';
      pvpState.isApplyingRemote = false;
      _originalSetLog('🟢 ตาของคุณ!');
      startPlayerTurn();
      syncBoardToOpponent();
    } else if (data.type === 'LOG_ONLY') {
      _originalSetLog(`🌐 [เพื่อน] ${data.message}`);
    } else if (data.type === 'REQUEST_PVP_CHOICE') {
      pvpState.isApplyingRemote = false;
      const opts = (data.options || []).map((o, idx) => ({
        label: o.label,
        color: o.color || '#3b82f6',
        onSelect: () => {
          sendPvpPacket({
            type: 'SUBMIT_PVP_CHOICE',
            choiceId: data.choiceId,
            optionIndex: idx
          });
        }
      }));
      showChoiceModal(data.title || '❓ ฝ่ายตรงข้ามขอการตัดสินใจ', data.description || 'กรุณาเลือก 1 อย่าง:', opts);
    } else if (data.type === 'SUBMIT_PVP_CHOICE') {
      pvpState.isApplyingRemote = false;
      if (typeof pvpState.pendingChoiceResolver === 'function') {
        const resolver = pvpState.pendingChoiceResolver;
        pvpState.pendingChoiceResolver = null;
        resolver(data.optionIndex);
      }
    }
  } finally {
    pvpState.isApplyingRemote = false;
  }
}

function startPvpMatchBoard(role) {
  document.getElementById('lobby-screen').style.display = 'none';
  document.getElementById('pvp-room-modal').style.display = 'none';
  document.querySelector('.game-container').style.display = 'flex';

  pvpState.isMultiplayer = true;
  pvpState.role = role;
  pvpState.localMulliganDone = false;
  pvpState.remoteMulliganDone = false;
  pvpState.waitingForDefense = false;

  previousBoardUids = {
    player: [null, null, null],
    ai: [null, null, null]
  };

  gameState.turnCount = 1;
  gameState.activeTurn = (role === 'host') ? 'player' : 'ai';
  gameState.phase = 'Mulligan';
  gameState.gameOver = false;

  const scrollbox = document.getElementById('action-log-scrollbox');
  if (scrollbox) scrollbox.innerHTML = '';

  const isFirst = (role === 'host');
  gameState.player = createContestant('Player', isFirst, isFirst ? 'P1' : 'P2', currentDeckConfig.leaderId, currentDeckConfig.mainDeck);
  gameState.ai = createContestant('ฝ่ายตรงข้าม', !isFirst, isFirst ? 'P2' : 'P1', 'L01', DEFAULT_DECK_LIST);

  ensureZoneUIAndViewers();
  initArenaCustomBackground();
  _originalRenderGame();

  const mulliganModal = document.getElementById('mulligan-modal');
  if (mulliganModal) mulliganModal.style.display = 'none';

  startCoinToss({
    forcedResult: isFirst,
    onComplete: () => {
      playDeckShuffleAnimation(() => {
        drawCards(gameState.player, 5);
        if (mulliganModal) mulliganModal.style.display = 'flex';
        _originalSetLog(`🎉 เริ่มการดวลออนไลน์! (${isFirst ? 'คุณได้เริ่มก่อน' : 'เพื่อนได้เริ่มก่อน'}) เข้าสู่ช่วง Mulligan`);
        _originalRenderGame();
        renderMulliganModal();
      });
    }
  });
}

function createPvpRoomAsHost() {
  if (typeof Peer === 'undefined') { alert('ไม่พบ PeerJS'); return; }
  const randomCode = Math.floor(1000 + Math.random() * 9000).toString();
  if (pvpState.peer) pvpState.peer.destroy();
  pvpState.peer = new Peer(`my-tcg-room-${randomCode}`);
  pvpState.roomCode = randomCode;

  document.getElementById('my-room-code').textContent = 'กำลังสร้าง...';
  document.getElementById('room-code-display').style.display = 'block';

  pvpState.peer.on('open', () => { document.getElementById('my-room-code').textContent = randomCode; });
  pvpState.peer.on('connection', (conn) => {
    pvpState.conn = conn;
    conn.on('open', () => { conn.send({ type: 'START_PVP_MATCH' }); startPvpMatchBoard('host'); });
    conn.on('data', handleIncomingPvpData);
    conn.on('close', () => {
      if (pvpState.isMultiplayer && !gameState.gameOver) {
        gameState.gameOver = true;
        disableControls();
        _originalSetLog('🔌 ฝ่ายตรงข้ามออกจากการเชื่อมต่อ!');
        showEndMatchModal('🏆 คุณชนะ!', 'ฝ่ายตรงข้ามตัดการเชื่อมต่อไป');
      }
    });
  });
}

function joinPvpRoomAsGuest(codeInput) {
  const code = codeInput.trim();
  if (!code) { alert('กรุณากรอกรหัสห้อง'); return; }
  pvpState.role = 'guest';
  if (pvpState.peer) pvpState.peer.destroy();
  pvpState.peer = new Peer();
  pvpState.peer.on('open', () => {
    pvpState.conn = pvpState.peer.connect(`my-tcg-room-${code}`);
    pvpState.conn.on('data', handleIncomingPvpData);
    pvpState.conn.on('close', () => {
      if (pvpState.isMultiplayer && !gameState.gameOver) {
        gameState.gameOver = true;
        disableControls();
        _originalSetLog('🔌 ฝ่ายตรงข้ามออกจากการเชื่อมต่อ!');
        showEndMatchModal('🏆 คุณชนะ!', 'ฝ่ายตรงข้ามตัดการเชื่อมต่อไป');
      }
    });
  });
  pvpState.peer.on('error', () => { alert('ไม่พบห้องนี้'); });
}

function setupLobbyEvents() {
  ensureVisualEffectsStyles();
  bindMultiplayerButtons();
  setupInGameControlBar();

  const lobbyScreen = document.getElementById('lobby-screen');
  const gameBoard = document.querySelector('.game-container');
  const mull = document.getElementById('mulligan-modal');
  if (!lobbyScreen || !gameBoard) return;

  gameBoard.style.display = 'none';
  if (mull) mull.style.display = 'none';

  document.getElementById('btn-lobby-bot')?.addEventListener('click', () => {
    openAISetupModal();
  });

  document.getElementById('btn-lobby-pvp')?.addEventListener('click', () => {
    document.getElementById('pvp-room-modal').style.display = 'flex';
    if (window.BOFAuth && typeof window.BOFAuth.onOpenMultiplayerModal === 'function') {
      window.BOFAuth.onOpenMultiplayerModal();
    }
  });
  const closePvpFn = () => {
    document.getElementById('pvp-room-modal').style.display = 'none';
    if (window.BOFAuth && typeof window.BOFAuth.onCloseMultiplayerModal === 'function') {
      window.BOFAuth.onCloseMultiplayerModal();
    }
  };
  document.getElementById('btn-close-pvp-modal')?.addEventListener('click', closePvpFn);
  document.getElementById('btn-close-pvp-x')?.addEventListener('click', closePvpFn);
  document.getElementById('btn-create-room')?.addEventListener('click', () => {
    (window.createPvpRoomAsHost || createPvpRoomAsHost)();
  });
  document.getElementById('btn-join-room')?.addEventListener('click', () => {
    (window.joinPvpRoomAsGuest || joinPvpRoomAsGuest)(document.getElementById('input-join-code').value);
  });
  window.handleIncomingPvpData = handleIncomingPvpData;
  if (!window.createPvpRoomAsHost) window.createPvpRoomAsHost = createPvpRoomAsHost;
  if (!window.joinPvpRoomAsGuest) window.joinPvpRoomAsGuest = joinPvpRoomAsGuest;

  const openDeckFn = (e) => { if (e) e.preventDefault(); openDeckBuilder(); };
  const openCardsFn = (e) => {
    if (e) e.preventDefault();
    if (window.BOFCollection) { window.BOFCollection.open(); return; } // คลังการ์ดแบบแฟ้มสะสม (js/collection.js)
    openZoneViewerModal('🔍 คลังการ์ดทั้งหมด (คลิกขวาที่การ์ดเพื่อดูรายละเอียด)', CARD_DATABASE, null);
  };

  document.getElementById('nav-deck')?.addEventListener('click', openDeckFn);
  document.getElementById('nav-cards')?.addEventListener('click', openCardsFn);
}

setupLobbyEvents();

/* ============================================================================
   COMBAT LOG DRAWER & SOUND CONTROLS BINDING
   ============================================================================ */
let activeCombatLogFilter = 'ALL';
let selectedLogSpotlight = null;

function ensureCombatLogSpotlightContainer() {
  let spot = document.getElementById('combat-log-spotlight');
  if (spot) return spot;
  const layout = document.querySelector('#combat-log-modal .cl-layout');
  if (layout) {
    spot = document.createElement('div');
    spot.id = 'combat-log-spotlight';
    spot.className = 'combat-log-spotlight cl-left-col';
    layout.insertBefore(spot, layout.firstChild);
    return spot;
  }
  const modalBox = document.querySelector('#combat-log-modal .combat-log-box');
  const filterRow = document.querySelector('#combat-log-modal .combat-log-filters');
  if (!modalBox || !filterRow) return null;
  spot = document.createElement('div');
  spot.id = 'combat-log-spotlight';
  spot.className = 'combat-log-spotlight cl-left-col';
  modalBox.insertBefore(spot, filterRow);
  return spot;
}

// ประวัติการต่อสู้ (หน้าตา): การ์ดเด่นแบบย่อ + รายการแบ่งตามเทิร์น · สไตล์อยู่ที่ css/hud.css
const CL_CAT_ICON = { ATTACK: 'sword', SPELL: 'spark', SUMMON: 'summon' };
const CL_CAT_LABEL = {
  ATTACK: '⚔️ โจมตี',
  SPELL: '🔮 เวทมนตร์',
  SUMMON: '🌟 ลงสนาม',
  OTHER: '⚡ สกิล'
};
const CL_LEAD_EMOJI = /^\s*(?:\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*\s*)+/u;

function formatLogMessageHtml(msg) {
  if (!msg) return '';
  const ct = window.BOFCardText;
  let clean = String(msg).replace(CL_LEAD_EMOJI, '');
  if (ct) clean = ct.esc(clean);
  // Safe replacement avoiding nested attribute collision
  clean = clean.replace(/\[([^\]]+)\]/g, '\u0001$1\u0002');
  clean = clean.replace(/(?:&quot;|")([^"&]+)(?:&quot;|")/g, '\u0003$1\u0004');
  clean = clean.replace(/\u0001([^\u0002]+)\u0002/g, (_, inner) => {
    if (ct) {
      const km = inner.trim().match(/^(AI\s+)?(ออโต้[^-]*|ต่อเนื่อง[^-]*|สั่งใช้(?:งาน)?[^-]*|คำสั่งเสีย|เมื่อถูกทำลาย|เวทมนตร์(?:รีแอค(?:ชั่น)?)?|เวทรีแอค(?:ชั่น)?|รีแอคชั่น|แลนด์สเปล)(?:\s*-\s*(.+))?$/);
      if (km) {
        const aiTag = km[1] ? `<b class="cl-card-hl">${km[1].trim()}</b> ` : '';
        const kwHtml = ct.renderKeywordBadge(km[2].trim());
        const tail = km[3] ? `<b class="cl-card-hl">${km[3].trim()}</b>` : '';
        return `${aiTag}${kwHtml}${tail}`;
      }
    }
    return `<b class="cl-card-hl">[${inner.trim()}]</b>`;
  });
  if (ct) {
    clean = clean.replace(/(:\s*)(ออโต้(?:\s*\/\s*\d+\s*เทิร์น)?|ต่อเนื่อง|สั่งใช้(?:งาน)?(?:\s*(?:จากบนมือ|จากนรก|ในนรก))?|คำสั่งเสีย|เมื่อถูกทำลาย|เวทมนตร์รีแอค(?:ชั่น)?|รีแอคชั่น|แลนด์สเปล)\s*[:：]/g,
      (_, sep, kw) => `${sep}${ct.renderKeywordBadge(kw.trim())}`);
  }
  clean = clean.replace(/\u0003([^\u0004]+)\u0004/g, '<b class="cl-card-hl">“$1”</b>');
  return clean;
}

function renderCombatLogSpotlight(spotEl, pop = false) {
  if (!spotEl) return;
  let info = selectedLogSpotlight;
  if (!info || !info.card) {
    info = gameState.lastPlayedCardInfo;
  }
  if (!info || !info.card) {
    const history = Array.isArray(gameState.matchLogHistory) ? gameState.matchLogHistory : [];
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].cardId && typeof CARD_DATABASE !== 'undefined') {
        const found = CARD_DATABASE.find(c => c.id === history[i].cardId);
        if (found) {
          info = {
            card: found,
            actorName: history[i].actorTitle,
            actionSubText: history[i].actionSubText || history[i].message,
            message: history[i].message,
            turn: history[i].turn,
            isAI: history[i].isAI,
            category: history[i].category,
            time: history[i].time
          };
          break;
        }
      }
    }
  }

  if (!info || !info.card) {
    spotEl.innerHTML = `
      <div class="cl-spot-placeholder">
        <span class="cl-spot-ph-icon">🎴</span>
        <p>คลิกที่การ์ดในประวัติ<br>เพื่อดูรายละเอียดที่นี่</p>
      </div>
    `;
    return;
  }

  const c = info.card;
  const desc = c.desc || (typeof getCardDescription === 'function' ? getCardDescription(c) : 'ไม่มีความสามารถ');
  const sideCls = info.isAI ? 'is-ai' : 'is-player';
  const statText = c.type === 'Monster'
    ? `${hudIcon('sword')}<span>Power <b>${c.power}</b>${c.tribe ? ` · ${c.tribe}` : ''}</span>`
    : (c.type === 'Leader' ? `${hudIcon('crown')}<span>Leader · HP <b>${c.maxHp}</b></span>` : `${hudIcon('spark')}<span>${c.type}</span>`);

  spotEl.innerHTML = `
    <div class="cl-spot ${sideCls}">
      <button type="button" class="cl-spot-art" title="ดูการ์ดใบใหญ่">
        <img src="${c.image || ''}" alt="${c.name || ''}">
        <span class="cl-spot-zoom">${hudIcon('eye')}</span>
      </button>
      <div class="cl-spot-body">
        <div class="cl-spot-top">
          <span class="cl-side ${sideCls}">${info.isAI ? 'คู่แข่ง' : 'ฝั่งเรา'} · เทิร์น ${info.turn || 1}</span>
          <span class="cl-rarity rarity-${c.rarity || 'N'}">${c.rarity || 'N'}</span>
        </div>
        <strong class="cl-spot-name">${c.name}</strong>
        <div class="cl-spot-stat">${statText}</div>
        <div class="cl-spot-skill um-ability-body">${window.BOFCardText ? window.BOFCardText.formatAbilityHTML(desc) : desc}</div>
      </div>
    </div>
  `;

  const artTrigger = spotEl.querySelector('.cl-spot-art');
  if (artTrigger && typeof window.openCardDetailModal === 'function') {
    artTrigger.onclick = () => window.openCardDetailModal(c, null, artTrigger);
  }
  if (pop && window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    gsap.fromTo(spotEl.firstElementChild, { scale: .96, opacity: .4 }, { scale: 1, opacity: 1, duration: .25, ease: 'back.out(1.8)', clearProps: 'transform,opacity' });
  }
}

function renderCombatLogModal(animate = false) {
  const listEl = document.getElementById('combat-log-list');
  if (!listEl) return;
  listEl.innerHTML = '';

  const spotEl = ensureCombatLogSpotlightContainer();
  renderCombatLogSpotlight(spotEl);

  const history = Array.isArray(gameState.matchLogHistory) ? gameState.matchLogHistory : [];
  // ตัวนับบนปุ่มกรอง + บรรทัดสรุปใต้หัวข้อ
  document.querySelectorAll('.combat-filter-btn').forEach(btn => {
    const f = btn.dataset.filter || 'ALL';
    const n = f === 'ALL' ? history.length : history.filter(item => item.category === f).length;
    let cnt = btn.querySelector('.cl-count');
    if (!cnt) { cnt = document.createElement('b'); cnt.className = 'cl-count'; btn.appendChild(cnt); }
    cnt.textContent = n;
    btn.classList.toggle('is-empty', n === 0);
  });
  const sub = document.getElementById('combat-log-sub');
  if (sub) sub.textContent = `${history.length} เหตุการณ์ · เทิร์นปัจจุบัน ${gameState.turnCount || 1}`;

  const filtered = activeCombatLogFilter === 'ALL'
    ? history
    : history.filter(item => item.category === activeCombatLogFilter);

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="cl-empty">${hudIcon('scroll')}<span>ยังไม่มีเหตุการณ์ในหมวดนี้</span></div>`;
    return;
  }

  // เรียงจากใหม่ไปเก่า (เทิร์นปัจจุบันและเหตุการณ์ล่าสุดอยู่บนสุด)
  const displayList = [...filtered].reverse();

  let lastTurn = null;
  const rows = [];
  displayList.forEach(item => {
    if (item.turn !== lastTurn) {
      lastTurn = item.turn;
      const sep = document.createElement('div');
      sep.className = 'cl-turn';
      sep.innerHTML = `<span>เทิร์น ${item.turn}</span>`;
      listEl.appendChild(sep);
    }
    const cardObj = item.cardId && typeof CARD_DATABASE !== 'undefined'
      ? CARD_DATABASE.find(c => c.id === item.cardId)
      : null;
    const cat = CL_CAT_ICON[item.category] ? item.category.toLowerCase() : 'other';

    const row = document.createElement(cardObj ? 'button' : 'div');
    if (cardObj) row.type = 'button';
    row.className = `cl-row ${item.isAI ? 'is-ai' : 'is-player'} cat-${cat}${cardObj ? ' has-card' : ''}`;
    const catLabel = CL_CAT_LABEL[item.category] || '⚡ สกิล';
    const sidePillText = item.isAI ? '🤖 คู่แข่ง' : '👤 ฝั่งเรา';
    const thumbHtml = cardObj
      ? `<img class="cl-thumb" src="${cardObj.image || ''}" alt="${cardObj.name || ''}" title="คลิกเพื่อดูการ์ด">`
      : `<div class="cl-thumb-fallback">${hudIcon(CL_CAT_ICON[item.category] || 'bell')}</div>`;

    row.innerHTML = `
      ${thumbHtml}
      <div class="cl-row-body">
        <div class="cl-row-meta">
          <span class="cl-side-pill ${item.isAI ? 'is-ai' : 'is-player'}">${sidePillText}</span>
          <span class="cl-cat-pill cat-${cat}">${catLabel}</span>
          <span class="cl-time">${item.time || ''}</span>
        </div>
        <div class="cl-msg">${formatLogMessageHtml(item.message)}</div>
      </div>
    `;
    row.title = `${item.isAI ? 'คู่แข่ง' : 'ฝั่งเรา'} · ${item.time || ''}`;

    if (cardObj) {
      row.onclick = () => {
        selectedLogSpotlight = {
          card: cardObj,
          actorName: item.actorTitle,
          actionSubText: item.actionSubText || item.message,
          message: item.message,
          turn: item.turn,
          isAI: item.isAI,
          category: item.category,
          time: item.time
        };
        listEl.querySelectorAll('.cl-row.is-selected').forEach(r => r.classList.remove('is-selected'));
        row.classList.add('is-selected');
        renderCombatLogSpotlight(spotEl, true);
      };
    }
    listEl.appendChild(row);
    rows.push(row);
  });

  listEl.scrollTop = 0;
  // เปิดหน้าต่าง: แถวบนสุดที่เป็นเหตุการณ์ล่าสุดไหลเข้าทีละแถว
  if (animate && window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    gsap.from(rows.slice(0, 10), { y: -10, opacity: 0, duration: .25, stagger: .03, ease: 'power2.out', clearProps: 'transform,opacity' });
  }
}

function initCombatLogAndAudioControls() {
  const btnOpenLog = document.getElementById('btn-open-combat-log');
  const btnCloseLog = document.getElementById('btn-close-combat-log');
  const liveTicker = document.getElementById('live-battle-ticker');
  const logModal = document.getElementById('combat-log-modal');
  if (btnOpenLog && logModal) {
    btnOpenLog.onclick = () => {
      renderCombatLogModal(true);
      logModal.style.display = 'flex';
    };
  }
  if (liveTicker && logModal) {
    liveTicker.onclick = () => {
      renderCombatLogModal(true);
      logModal.style.display = 'flex';
    };
  }
  if (btnCloseLog && logModal) {
    btnCloseLog.onclick = () => {
      logModal.style.display = 'none';
    };
  }

  // ไอคอนของหน้าต่างประวัติ (data-ico ใน index.html)
  document.querySelectorAll('#combat-log-modal [data-ico]').forEach(el => el.insertAdjacentHTML('afterbegin', hudIcon(el.dataset.ico)));

  // Filter buttons
  document.querySelectorAll('.combat-filter-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('.combat-filter-btn').forEach(b => {
        b.classList.remove('is-active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-selected', 'true');
      activeCombatLogFilter = btn.dataset.filter || 'ALL';
      renderCombatLogModal();
    };
  });

  // Sound toggle button in game board
  const btnSound = document.getElementById('btn-toggle-sound');
  const syncBoardSoundBtn = () => {
    if (!btnSound || !window.BOF_AUDIO) return;
    const on = typeof window.BOF_AUDIO.isAnyAudioEnabled === 'function'
      ? window.BOF_AUDIO.isAnyAudioEnabled()
      : window.BOF_AUDIO.isSoundEnabled();
    btnSound.innerHTML = window.BOFIcon ? hudIcon(on ? 'sound' : 'mute') : (on ? '🔊' : '🔇');
    btnSound.title = on ? 'เสียง: เปิด (คลิกเพื่อปิดทั้งหมด)' : 'เสียง: ปิด (คลิกเพื่อเปิด)';
    btnSound.setAttribute('aria-label', btnSound.title);
    btnSound.style.background = '';
    btnSound.classList.toggle('is-muted', !on);
  };
  if (btnSound && window.BOF_AUDIO) {
    btnSound.onclick = () => {
      window.BOF_AUDIO.toggleSound();
      syncBoardSoundBtn();
      const sw = document.getElementById('lb-setting-sound');
      if (sw) { sw.checked = window.BOF_AUDIO.isSoundEnabled(); }
      syncVolumeRow();
    };
    syncBoardSoundBtn();
  }

  // Sound settings in Lobby settings dialog
  const soundSwitch = document.getElementById('lb-setting-sound');
  const volumeSlider = document.getElementById('lb-setting-volume');
  const volumeOut = document.getElementById('lb-setting-volume-val');
  // ปิดเสียงแล้ว แถบระดับเสียงใช้ไม่ได้ (จางลง) — เปิดกลับก็ใช้ได้ทันที
  const syncVolumeRow = () => {
    if (!volumeSlider || !soundSwitch) return;
    volumeSlider.disabled = !soundSwitch.checked;
    volumeSlider.closest('.st-vol')?.classList.toggle('is-off', !soundSwitch.checked);
    if (volumeOut) volumeOut.textContent = Math.round(Number(volumeSlider.value) * 100) + '%';
  };
  if (soundSwitch && window.BOF_AUDIO) {
    soundSwitch.checked = window.BOF_AUDIO.isSoundEnabled();
    soundSwitch.onchange = () => {
      window.BOF_AUDIO.setSoundEnabled(soundSwitch.checked);
      syncVolumeRow();
      syncBoardSoundBtn();
    };
  }
  if (volumeSlider && window.BOF_AUDIO) {
    volumeSlider.value = localStorage.getItem('bof_sound_volume') || '0.7';
    volumeSlider.oninput = () => {
      window.BOF_AUDIO.setVolume(volumeSlider.value);
      syncVolumeRow();
    };
  }
  const bgmSwitch = document.getElementById('lb-setting-bgm');
  if (bgmSwitch && window.BOF_AUDIO) {
    bgmSwitch.addEventListener('change', () => syncBoardSoundBtn());
  }
  syncVolumeRow();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCombatLogAndAudioControls);
  } else {
    initCombatLogAndAudioControls();
  }
}


function updateCardDetailPanel(card) {
  if (!card) return;
  const desc = card.desc || (typeof getCardDescription === 'function' ? getCardDescription(card) : '');
  let powerText = '';
  if (card.power !== undefined) {
    const curPwr = (typeof getEffectivePower === 'function') ? getEffectivePower(card) : card.power;
    powerText = (curPwr !== card.power) ? `⚔️ ${curPwr} (พื้นฐาน ${card.power})` : `⚔️ ${card.power}`;
  } else {
    powerText = card.type || '';
  }
  const descHtml = window.BOFCardText
    ? `<div class="um-ability-body" style="margin-top:5px;max-height:110px;overflow-y:auto;">${window.BOFCardText.formatAbilityHTML(desc || 'ไม่มีความสามารถ')}</div>`
    : `<div style="font-size:10px;color:#e2e8f0;margin-top:4px;line-height:1.35;max-height:92px;overflow-y:auto;white-space:pre-line;">${desc || 'ไม่มีความสามารถ'}</div>`;
  const html = `
    <div style="display:flex;gap:6px;align-items:flex-start;">
      <img src="${card.image || ''}" style="width:38px;aspect-ratio:750/1050;border-radius:4px;border:1px solid #64748b;object-fit:cover;" alt="">
      <div style="flex:1;min-width:0;">
        <div style="font-size:11.5px;font-weight:bold;color:#fde047;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${card.name}</div>
        <div style="font-size:10px;color:#94a3b8;">${card.tribe ? `[${card.tribe}]` : ''} ${powerText}</div>
      </div>
    </div>
    ${descHtml}
  `;
  const pBox = document.getElementById('player-detail-content');
  if (pBox) pBox.innerHTML = html;
  const aBox = document.getElementById('ai-detail-content');
  if (aBox) aBox.innerHTML = html;
}

function initArenaCustomBackground() {
  const arenaEl = document.getElementById('bof-game-arena') || document.querySelector('.game-container');
  const lobbyInput = document.getElementById('lobby-arena-bg-input');
  const lobbyResetBtn = document.getElementById('btn-lobby-reset-arena-bg');
  const statusEl = document.getElementById('lobby-arena-bg-status');
  const previewEl = document.getElementById('lobby-arena-bg-preview');

  const updateStatus = () => {
    const savedBg = localStorage.getItem('bof_arena_bg');
    if (statusEl) {
      statusEl.style.display = savedBg ? 'block' : 'none';
    }
    if (previewEl) {
      previewEl.style.backgroundImage = savedBg ? 'url("' + savedBg + '")' : '';
      previewEl.classList.toggle('has-img', !!savedBg);
    }
    if (savedBg && arenaEl) {
      arenaEl.style.backgroundImage = `url("${savedBg}")`;
      arenaEl.style.backgroundSize = 'cover';
      arenaEl.style.backgroundPosition = 'center';
    } else if (arenaEl) {
      arenaEl.style.backgroundImage = '';
    }
  };

  updateStatus();

  if (lobbyInput && !lobbyInput._bofBound) {
    lobbyInput._bofBound = true;
    lobbyInput.addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = evt => {
        const dataUrl = evt.target.result;
        try {
          localStorage.setItem('bof_arena_bg', dataUrl);
          updateStatus();
          alert('🖼️ บันทึกภาพพื้นหลังสนามประลองใหม่เรียบร้อยแล้ว!');
        } catch (err) {
          alert('ขนาดไฟล์ภาพใหญ่เกินไป กรุณาเลือกไฟล์ภาพที่มีขนาดเล็กลง');
        }
      };
      reader.readAsDataURL(file);
    });
  }

  if (lobbyResetBtn && !lobbyResetBtn._bofBound) {
    lobbyResetBtn._bofBound = true;
    lobbyResetBtn.addEventListener('click', () => {
      localStorage.removeItem('bof_arena_bg');
      updateStatus();
      alert('🔄 รีเซ็ตภาพพื้นหลังสนามกลับเป็นค่าเริ่มต้นเรียบร้อยแล้ว');
    });
  }
}

document.addEventListener('DOMContentLoaded', () => initArenaCustomBackground());

/* ============================================================================
   หมวดที่ 12: ห้องทดลองสกิลการ์ด (CARD SKILL SANDBOX) & ระบบสแกนตรวจบั๊ก 72 ใบอัตโนมัติ
   ============================================================================ */
(function initBOFSandboxSystem() {
  const ADMIN_SESSION_KEY = 'bof_admin_unlocked_v1';
  const ADMIN_PASSCODES = ['bofadmin', '9999'];

  let dummyAIEnabled = false;
  let selectedDeckFilter = 'ALL';
  let selectedCardId = 'L01';
  let searchKeyword = '';

  function isAdminUnlocked() {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1' || localStorage.getItem(ADMIN_SESSION_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function setAdminUnlocked(unlocked) {
    try {
      if (unlocked) {
        sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
        localStorage.setItem(ADMIN_SESSION_KEY, '1');
      } else {
        sessionStorage.removeItem(ADMIN_SESSION_KEY);
        localStorage.removeItem(ADMIN_SESSION_KEY);
        dummyAIEnabled = false;
        closeSandboxModal();
      }
    } catch (e) {}
    syncAdminSandboxVisibility();
  }

  function syncAdminSandboxVisibility() {
    const unlocked = isAdminUnlocked();
    const lobbySection = document.getElementById('lobby-admin-sandbox-section');
    const authBox = document.getElementById('lobby-admin-auth-box');
    const showAuthBtn = document.getElementById('btn-show-admin-passcode');
    const sbBtn = document.getElementById('btn-open-sandbox');
    const isPvp = (typeof pvpState !== 'undefined' && pvpState.isMultiplayer);

    if (lobbySection) {
      lobbySection.style.display = unlocked ? 'block' : 'none';
    }
    if (authBox && unlocked) {
      authBox.style.display = 'none';
    }
    if (showAuthBtn) {
      showAuthBtn.style.display = unlocked ? 'none' : 'inline-block';
    }
    if (sbBtn) {
      sbBtn.style.display = (unlocked && !isPvp) ? '' : 'none';
    }
  }

  function getCardDeckCategory(card) {
    if (!card) return 'OTHER';
    if (card.type === 'Leader') return 'LEADER';
    const id = card.id || '';
    if (/^(M0|S0)/.test(id)) return 'JIT';
    if (/^(NM|NS)/.test(id)) return 'NUEA';
    if (/^(DM\d|DS)/.test(id)) return 'DOOM';
    if (/^(DN\d|DNS)/.test(id)) return 'DINO';
    if (/^(DMM|DMS)/.test(id)) return 'DEMON';
    if (/^(OM|OS)/.test(id)) return 'OAT';
    if (/^MD/.test(id)) return 'MADOKA';
    if (/^RD/.test(id)) return 'RANGDAO';
    if (/^KL/.test(id)) return 'KILLER';
    if (/^BT01_/.test(id)) return 'BT01';
    if (/^BT02_/.test(id)) return 'BT02';
    if (/^BT03_/.test(id)) return 'BT03';
    return 'OTHER';
  }

  let sandboxCardSeq = 0;
  function makeSandboxCard(cardId) {
    const tpl = CARD_DATABASE.find(c => c.id === cardId);
    if (!tpl) return null;
    const inst = createCardInstance(tpl, `SBX-${cardId}-${++sandboxCardSeq}`);
    resetCardStateForZoneChange(inst);
    return inst;
  }

  function ensureSandboxMatchReady() {
    if (typeof pvpState !== 'undefined' && pvpState.isMultiplayer) {
      alert('ไม่สามารถใช้ห้องทดลองสกิลในโหมดดวลออนไลน์กับเพื่อนได้');
      return false;
    }

    const lobbyScreen = document.getElementById('lobby-screen');
    const gameBoard = document.querySelector('.game-container');
    const mullModal = document.getElementById('mulligan-modal');
    const coinModal = document.getElementById('coin-toss-overlay');
    const settingsDialog = document.getElementById('lb-settings-dialog');

    if (settingsDialog && typeof settingsDialog.close === 'function' && settingsDialog.open) {
      settingsDialog.close();
    }
    if (lobbyScreen && lobbyScreen.style.display !== 'none') {
      lobbyScreen.style.display = 'none';
    }
    if (gameBoard && gameBoard.style.display === 'none') {
      gameBoard.style.display = 'flex';
    }
    if (mullModal) mullModal.style.display = 'none';
    if (coinModal) coinModal.style.display = 'none';

    if (!gameState.player || !gameState.ai || gameState.gameOver || gameState.phase === 'Mulligan') {
      gameState.turnCount = 2;
      gameState.activeTurn = 'player';
      gameState.phase = 'Main Phase';
      gameState.mulliganSelected = [];
      gameState.selectedHandIndex = null;
      gameState.selectedAttackerSlot = null;
      gameState.pendingAttack = null;
      gameState.pendingAction = null;
      gameState.isRollingDice = false;
      gameState.isWaitingForChoice = false;
      gameState.gameOver = false;

      gameState.player = createContestant('Player', true, 'P1', currentDeckConfig.leaderId || 'L01', currentDeckConfig.mainDeck || DEFAULT_DECK_LIST);
      gameState.ai = createContestant('AI (หุ่นซ้อม)', false, 'AI', 'L01', DEFAULT_DECK_LIST);
      gameState.player.turnsTaken = 2;
      gameState.ai.turnsTaken = 2;
      drawCards(gameState.player, 5);
      drawCards(gameState.ai, 5);
      ensureZoneUIAndViewers();
      setupInGameControlBar();
      initArenaCustomBackground();
    }

    gameState.gameOver = false;
    gameState.isRollingDice = false;
    gameState.isWaitingForChoice = false;
    gameState.pendingAction = null;
    gameState.pendingAttack = null;
    gameState.selectedHandIndex = null;
    gameState.selectedAttackerSlot = null;
    gameState.activeTurn = 'player';
    if (gameState.phase !== 'Main Phase' && gameState.phase !== 'Battle Phase') {
      gameState.phase = 'Main Phase';
    }
    if (gameState.player.turnsTaken < 2) gameState.player.turnsTaken = 2;
    return true;
  }

  function resetQuotasAndSkills() {
    if (!ensureSandboxMatchReady()) return;
    const p = gameState.player;
    const a = gameState.ai;
    [p, a].forEach(side => {
      if (!side) return;
      side.attacksThisTurn = 0;
      side.futureUsedThisTurn = false;
      if (side.leader) side.leader.abilityUsedThisTurn = false;
      if (side.spellQuota) {
        side.spellQuota.normalUsed = 0;
        side.spellQuota.reactionUsed = 0;
      }
      side.board.forEach(m => {
        if (m) {
          m.state = 'Stand';
          m.usedSkills = {};
          m.oatShieldUsedThisTurn = false;
          m.beelzebubBuffThisTurn = false;
        }
      });
    });
    gameState.activeTurn = 'player';
    gameState.phase = 'Main Phase';
    gameState.pendingAction = null;
    setLog('🧪 [ห้องทดลอง] รีเซ็ตสกิล 1/เทิร์น, โควต้าเวทมนตร์ และจับยูนิตทุกใบลุกขึ้น Stand เรียบร้อย!');
    renderGame();
  }

  function forceAIAttackPlayer(targetType = 'leader', targetSlot = null) {
    if (!ensureSandboxMatchReady()) return;
    const ai = gameState.ai;
    const player = gameState.player;
    let attackerSlot = ai.board.findIndex(m => m !== null && m.id !== 'NM05');
    if (attackerSlot === -1) {
      attackerSlot = 0;
      ai.board[0] = makeSandboxCard('M01');
    }
    ai.board[attackerSlot].state = 'Stand';
    ai.turnsTaken = Math.max(2, ai.turnsTaken || 2);
    player.spellQuota.reactionUsed = 0;

    closeSandboxModal();
    setLog(`🧪 [ห้องทดลอง] สั่งให้ "${ai.board[attackerSlot].name}" ของ AI โจมตี${targetType === 'leader' ? 'ลีดเดอร์ของคุณ' : 'ยูนิตช่องที่ ' + (targetSlot + 1)} ทันที เพื่อทดสอบการป้องกัน/เวทรีแอค!`);
    renderGame();
    setTimeout(() => {
      executeAttack(ai, player, attackerSlot, targetType, targetSlot, () => {
        gameState.activeTurn = 'player';
        gameState.phase = 'Main Phase';
        renderGame();
      });
    }, 250);
  }

  function getScenarioGuideForCard(cardId) {
    const card = CARD_DATABASE.find(c => c.id === cardId);
    if (!card) return 'เลือกการ์ดที่ต้องการทดสอบ';

    const guides = {
      L01: 'ตั้งลีดเดอร์เราเป็น "มายฮีโร่ เดจิต", วางยูนิตบนสนามเรา + เติมการ์ดบนมือ 2 ใบ -> คลิกที่การ์ด Leader ของเราเพื่อกดใช้สกิลทิ้งมือ 1 ใบบัฟพลัง +1!',
      L02: 'ตั้งลีดเดอร์เราเป็น "ขุนเหนือ", ใส่ "ไพร่ชาวนาเหนือ" ในกองและนรก -> รันสกิลเข้าเทิร์นให้เลือกดึงขึ้นมือทันที และใส่ยูนิตบนมือพร้อมเทสต์สกิลต่อเนื่อง!',
      L03: 'ตั้งลีดเดอร์เราเป็น "วันสิ้นโลก", ใส่ยูนิตพลัง ≤ 2 ในนรก -> เปิดหน้าต่างเลือกคอลยูนิตจากนรกลงสนามเมื่อเริ่มเทิร์นทันที!',
      L04: 'ตั้งลีดเดอร์เราเป็น "ศูนย์วิจัยไดโน", เติมการ์ดบนมือและกองการ์ด -> คลิกที่การ์ด Leader ของเราเพื่อทิ้งมือ 1 ใบ โม่กอง 1 ใบ และจั่ว 1 ใบ!',
      L05: 'ตั้งลีดเดอร์เราเป็น "ปีศาจ", รันออโต้เริ่มเกมนำ "ดินแดนปีศาจ" ไปมิติมืด + จั่ว 2 ใบ และใส่ยูนิตบนสนามอีกฝ่าย -> คลิกที่ Leader เราเพื่อทดสอบสกิลลดพลัง!',
      L06: 'ตั้งลีดเดอร์เราเป็น "ไอโอ๊ตบ้าทุกสิ่ง", เรียงเวทมนตร์ + ไอโอ๊ตบ้าการ์ตูนไว้ 2 ใบบนสุดของกอง -> เปิดหน้าต่างสกิลเข้าเทิร์นให้เลือกหยิบเวทและเรียงกองทันที!',
      M03: 'ตั้ง HP ลีดเดอร์เรา = 2, ใส่ "ออลจิต" บนมือเรา และสั่ง AI โจมตีลีดเดอร์เราทันที -> หน้าต่างถามส่งออลจิตจากมือลงมารับดาเมจแทนจะเด้งขึ้นมาทันที!',
      M04: 'ตั้ง HP ลีดเดอร์เรา = 1, ใส่ "ออลฟอจิต" บนมือเรา, ใส่ บาคุจิต/โทโดจิต/ออลจิต ในนรกครบ และสั่ง AI โจมตีลีดเดอร์เราทันที -> กดอัญเชิญออลฟอจิตลงมารับดาเมจและทำลายทั้งสนามได้เลย!',
      M05: 'ใส่ "เอ็นเดจิต" บนสนามเรา (Stand) -> คลิกที่เอ็นเดจิตบนสนามเพื่อกดใช้สกิลแลกเลือดลีดเดอร์ 1 HP บัฟพลัง +1 และทริกเกอร์เผาลีดเดอร์เมื่อตีมอนสเตอร์ตาย!',
      M06: 'ใส่ "ฮออ์กส์ฟีม" บนสนามเรา และใส่ "เอ็นเดจิต" ไว้ทั้งในกองและนรก -> คลิกที่ฮออ์กส์ฟีมบนสนามเพื่อกดใช้สกิลลดพลัง -2 ค้นหาเอ็นเดจิตขึ้นมือ!',
      NM01: 'ใส่ "ไพร่ชาวนาเหนือ" บนมือเรา, ใส่ "สายลับไพร่เหนือ" และทหารในกอง/นรก -> คลิกที่ไพร่ชาวนาเหนือบนมือเพื่อเลือกทั้ง 3 โหมด (ลงปกติ / ส่งสายลับยึดช่อง AI / ค้นหาทหาร)!',
      NM02: 'ใส่ "ทหารหลวงเหนือ" + "ไพร่ชาวนาเหนือ" บนมือเรา, วาง "ทหารเกณฑ์เหนือ" บนสนามเรา และใส่ทหารในกอง/นรก -> คลิกทหารหลวงเหนือบนมือเพื่อทดสอบ "อัญเชิญจุติ" และคอลทหารเพิ่มฟรี!',
      NM03: 'ใส่ "ทหารม้าเหนือ" + "ไพร่ชาวนาเหนือ" บนมือเรา และวางยูนิตบนสนาม AI -> คลิกทหารม้าเหนือบนมือเพื่อทดสอบ "อัญเชิญจุติ"!',
      NM05: 'ใส่ "สายลับไพร่เหนือ" บนมือเรา และเปิดช่องว่างบนสนาม AI -> คลิกสายลับไพร่เหนือบนมือแล้วคลิกช่องว่างฝั่ง AI เพื่อส่งไปยึดช่อง!',
      NS01: 'ใส่ "กองทัพหลวงเหนือ" บนมือเรา, วางทหาร 3 ใบบนสนามเรา และวางยูนิต 3 ใบบนสนาม AI -> คลิกร่ายเวทเพื่อทดสอบเงื่อนไขทหาร 1+ / 2+ / 3+ ใบครบทุกขั้น!',
      DM03: 'วาง "มายอา" (Stand) + "ซึรุรุ" บนสนามเรา, เรียง "โซเนบุ" ไว้ใบบนสุดของกองเรา และสั่ง AI โจมตีทันที -> คลิกเลือกมายอาเข้ารับการโจมตี (Intercept) เพื่อเปิดท็อปกองเจอมอนสเตอร์โซเนบุและบังคับจบเทิร์น AI!',
      DM04: 'วาง "เดบิรุน" บนสนามเรา, ใส่เวท "เบิกเนตรแห่งแสง" และยูนิตในนรก -> เปิดหน้าต่างสกิลเข้าเทิร์นของเดบิรุนให้เลือกค้นหาเวทหรือชุบยูนิตทันที!',
      DM07: 'ตั้งค่าจำนวนยูนิตฝั่งเราที่ถูกทำลายในเทิร์นนี้ = 2 ใบ และใส่ "แอชชี่ล่า" บนมือเรา (ขอบการ์ดเรืองแสงสีส้ม) -> คลิกที่แอชชี่ล่าบนมือเพื่อคอลพิเศษพลัง +2 ได้เลย!',
      DM08: 'วาง "เอมิ" (Rest) คู่กับ "เดบิรุน" บนสนามเรา, เติมการ์ดบนมือ 3 ใบ และเข้าสู่ Battle Phase -> คลิกที่เอมิบนสนามเพื่อกดใช้สกิลทิ้งมือ 3 ใบลุกขึ้น Stand โจมตีซ้ำ!',
      DM09: 'วาง "มายอา" บนสนามเรา, ใส่ "อนาคต - ผู้รักษาความฝัน มายอา" บนมือเรา และวางเวทไว้ใบบนสุดของกอง -> คลิกการ์ดอนาคตบนมือเพื่อส่งมายอาไปมิติมืดและคอลลงสนาม!',
      DM10: 'วาง "เดบิรุน" + ยูนิตอีกใบบนสนามเรา, ใส่ "อนาคต - เดบิรุน เดอะ ฟิวเจอร์" บนมือเรา -> คลิกการ์ดอนาคตบนมือเพื่อทดสอบยกเพื่อนขึ้นมือและเปิดท็อปกองคอลลงสนาม!',
      DM11: 'วาง "ซึรุรุ" บนสนามเรา, ใส่ "มายอา" ในนรก และใส่ "อนาคต - เด็กสาวขนมหวาน ซึรุรุ" บนมือ -> คลิกการ์ดอนาคตบนมือเพื่อชุบมายอาพลัง +1!',
      DM12: 'วาง "โซเนบุ" บนสนามเรา, ใส่ "อนาคต - นักล่าปีศาจ โซเนบุ" บนมือเรา -> คลิกการ์ดอนาคตบนมือเพื่อบังคับอีกฝ่ายทิ้งมือ/ทำลายยูนิต หรือรับพลัง +1!',
      DM13: 'วาง "แอชชี่ล่า" บนสนามเรา, วางยูนิตบนสนาม AI และใส่ "อนาคต - แอชชี่ล่า ร่างสมบูรณ์" บนมือ -> คลิกการ์ดอนาคตบนมือเพื่อทำลายยูนิตอีกฝ่ายและรับบัฟพลัง!',
      DM14: 'วาง "เอมิ" บนสนามเรา, วางยูนิตบนสนาม AI + มอนสเตอร์บนมือ AI และใส่ "อนาคต - สุดยอดเอไอ เอมิ" บนมือ -> คลิกการ์ดอนาคตบนมือเพื่อบังคับ AI สลับยูนิต!',
      DS02: 'ใส่เวทรีแอค "ร่างโคลนของเอมิ" บนมือเรา, วาง "เอมิ" บนสนามเรา และสั่ง AI โจมตีทันที -> กดใช้เวทรีแอคในหน้าต่างป้องกันเพื่อหยุดการโจมตีและชุบยูนิต!',
      DN06: 'ใส่ "อินโดมินัสเร็กซ์" บนมือเรา (ขอบเรืองแสงสีเขียว) พร้อมวัตถุดิบ "ทีเร็กซ์" + "เวโลซิแรปเตอร์" -> คลิกที่อินโดมินัสเร็กซ์บนมือเพื่ออัญเชิญไฮบริดส่งวัตถุดิบไปมิติมืด!',
      DN07: 'ใส่ "อินโดแรปเตอร์" บนมือเรา (ขอบเรืองแสงสีเขียว) พร้อมวัตถุดิบ "อินโดมินัสเร็กซ์" + "เวโลซิแรปเตอร์" -> คลิกที่อินโดแรปเตอร์บนมือเพื่ออัญเชิญไฮบริด!',
      DNS03: 'ใส่เวทรีแอค "ไดโนคำราม" บนมือเรา, วางไดโนพลัง ≥ 4 และไดโนตัวอื่นบนสนามเรา แล้วสั่ง AI โจมตีทันที -> กดใช้เวทรีแอคเพื่อลดดาเมจเป็น 0 และทำลายผู้โจมตี!',
      DMM04: 'ใส่ "ซาตาน บาปแห่งความโกรธ" บนมือเรา, เติมมิติมืด 15 ใบ (พร้อมดินแดนปีศาจ) และใส่ปีศาจ 7 บาปอีก 6 ตนครบในสนาม/นรก -> อัญเชิญซาตานลงสนามเพื่อดูสกิลทำลายล้างหรือชนะเกมทันที (Alternate Win)!',
      DMS01: 'ใส่แลนด์สเปล "สัญญาปีศาจ" บนมือเรา และใส่การ์ดในนรก 3 ใบ -> คลิกร่ายสัญญาปีศาจเพื่อส่งไปมิติมืด จั่ว 1 ทิ้ง 1 (และเมื่อกดจบเทิร์นจะได้เลือกเก็บการ์ดจากนรกขึ้นมือ)!',
      DMS02: 'ใส่เวทรีแอค "บาปแห่งปีศาจ" บนมือเรา, วาง "ดินแดนปีศาจ" ในมิติมืด, ใส่ปีศาจ 2 ใบในนรก และสั่ง AI โจมตีทันที -> กดใช้เวทรีแอคเพื่อหยุดการโจมตีและนำปีศาจกลับเข้ากอง!',
      OM02: 'ใส่ "ไอแบงค์บ้าเกม" บนมือเรา และเรียง "ไอโอ๊ตบ้าการ์ตูน (OM01)" กับ "ไอดีนบ้าHee (OM07)" ไว้ 2 ใบบนสุดของกอง -> อัญเชิญไอแบงค์บ้าเกมลงสนามเพื่อเปิด 2 ใบบนสุดคอลลงสนามพร้อมติดบัฟพิเศษ!',
      OM04: 'วาง "ไอโอ๊ตบ้าการ์ตูน (OM01)", "ไอแบงค์บ้าเกม (OM02)", และ "ไอจิตบ้ากาม (OM03)" บนสนามเรา + ใส่การ์ดในนรก และใส่ "ไออาร์มบ้าการ์ดเกม (OM04)" บนมือ -> อัญเชิญลงสนามเพื่อทริกเกอร์ครบทั้ง 3 เงื่อนไขพร้อมกัน!',
      OM05: 'ใส่ "ไอเหนือผู้มีคลิปแปลก" บนมือเรา, เรียงเวทไว้ 3 ใบบนสุดของกอง และใส่ Normal Spell บนมือ -> อัญเชิญลงสนามเพื่อหยิบเวทจากท็อป 3 แล้วคลิกที่ตัวมันบนสนามเพื่อร่ายเวทฟรีไม่เสียโควต้า!',
      OS03: 'ใส่เวทรีแอค "บิดไม่ได้แต่ช่วยได้" บนมือเรา, วาง "ไอเจย์นักบิด (OM08)" บนสนามเรา, ใส่การ์ดในนรก 3 ใบ และสั่ง AI โจมตีทันที -> กดใช้เวทรีแอคเพื่อป้องกันและนำการ์ดกลับเข้ากอง!'
    };

    if (guides[cardId]) return guides[cardId];
    if (card.type === 'ReactionSpell') {
      return `ใส่เวทรีแอค "${card.name}" บนมือเรา พร้อมจัดเงื่อนไขสนามให้ครบ และสั่ง AI โจมตีทันทีเพื่อให้หน้าต่างกดใช้ Reaction Spell เด้งขึ้นมาให้ทดสอบทันที!`;
    }
    if (card.type === 'NormalSpell') {
      return `ใส่เวทมนตร์ "${card.name}" บนมือเรา, รีเซ็ตโควต้าเวทเป็น 0/1 และจัดเตรียมเป้าหมายบนสนาม/นรก/มือให้พร้อม -> คลิกที่การ์ด "${card.name}" บนมือเพื่อร่ายทดสอบสกิลได้ทันที!`;
    }
    return `ใส่ยูนิต "${card.name}" บนมือเรา (พร้อมเปิดช่องว่างบนสนามและจัดเงื่อนไขเผ่า/นรก/มิติมืด/ยูนิตฝั่ง AI ให้ครบ) -> คลิกที่ "${card.name}" บนมือเพื่ออัญเชิญลงสนาม หรือคลิกที่ตัวมันบนสนามเพื่อกดใช้สกิลได้ทันที!`;
  }

  function syncDummyAIButtonUI() {
    const dummyBtn = document.getElementById('btn-toggle-dummy-ai');
    if (dummyBtn) {
      dummyBtn.classList.toggle('is-on', dummyAIEnabled);
      dummyBtn.textContent = `🛑 หุ่นซ้อม AI (ไม่เดินเอง): ${dummyAIEnabled ? 'เปิดอยู่ ✅' : 'ปิดอยู่ ❌'}`;
    }
  }

  function setupScenarioForCard(cardId) {
    if (!ensureSandboxMatchReady()) return;
    const cardTpl = CARD_DATABASE.find(c => c.id === cardId);
    if (!cardTpl) return;

    dummyAIEnabled = true;
    syncDummyAIButtonUI();

    const p = gameState.player;
    const a = gameState.ai;

    // เคลียร์สถานะพื้นฐานให้สะอาดและพร้อมเทสต์
    gameState.gameOver = false;
    gameState.isWaitingForChoice = false;
    gameState.pendingAction = null;
    gameState.pendingAttack = null;
    gameState.selectedHandIndex = null;
    gameState.selectedAttackerSlot = null;
    gameState.activeTurn = 'player';
    gameState.phase = 'Main Phase';
    gameState.turnCount = 2;

    p.turnsTaken = 2;
    p.attacksThisTurn = 0;
    p.unitsDestroyedThisTurn = 0;
    p.futureUsedThisTurn = false;
    p.jitCrazyUpgraded = false;
    p.spellQuota = { normalUsed: 0, reactionUsed: 0 };
    p.leader.hp = 6;
    p.leader.abilityUsedThisTurn = false;
    p.board = [null, null, null];
    p.hand = [];
    p.graveyard = [];
    p.darkDimension = [];
    p.deck = DEFAULT_DECK_LIST.map(cid => makeSandboxCard(cid)).filter(Boolean);

    a.turnsTaken = 2;
    a.attacksThisTurn = 0;
    a.leader.hp = 6;
    a.board = [makeSandboxCard('M01'), makeSandboxCard('M02'), null];
    a.hand = [makeSandboxCard('M01'), makeSandboxCard('M02')];
    a.graveyard = [makeSandboxCard('M07'), makeSandboxCard('S01')];
    a.darkDimension = [];
    a.deck = DEFAULT_DECK_LIST.map(cid => makeSandboxCard(cid)).filter(Boolean);

    // เติมของพื้นฐานในนรกและกองฝั่งเราเผื่อสกิลขุด/ค้นหา
    p.graveyard.push(makeSandboxCard('M01'), makeSandboxCard('M02'), makeSandboxCard('S01'));

    // กรณีที่ 1: การ์ดประเภท Leader (L01 - L06)
    if (cardTpl.type === 'Leader') {
      const newLeader = makeSandboxCard(cardId);
      newLeader.hp = newLeader.maxHp || 6;
      newLeader.abilityUsedThisTurn = false;
      p.leader = newLeader;
      p.deck = getDefaultDeckForLeader(cardId).map(cid => makeSandboxCard(cid)).filter(Boolean);

      if (cardId === 'L01') {
        p.board[0] = makeSandboxCard('M01');
        p.hand.push(makeSandboxCard('M02'), makeSandboxCard('M07'));
      } else if (cardId === 'L02') {
        p.graveyard.push(makeSandboxCard('NM01'));
        p.deck.push(makeSandboxCard('NM01'));
        p.hand.push(makeSandboxCard('NM02'), makeSandboxCard('NM04'));
        closeSandboxModal();
        renderGame();
        setLog('🧪 [จัดฉาก L02 ขุนเหนือ] ทดสอบสกิลออโต้เข้าเทิร์นของขุนเหนือทันที!');
        triggerKhunNueaStartTurn(p);
        return;
      } else if (cardId === 'L03') {
        p.graveyard.push(makeSandboxCard('DM01'), makeSandboxCard('DM03'));
        p.hand.push(makeSandboxCard('DM04'), makeSandboxCard('DS01'));
        closeSandboxModal();
        renderGame();
        setLog('🧪 [จัดฉาก L03 วันสิ้นโลก] ทดสอบสกิลออโต้เข้าเทิร์นคอลยูนิตพลัง ≤ 2 จากนรกทันที!');
        triggerDoomsdayStartTurnQueue(p);
        return;
      } else if (cardId === 'L04') {
        p.board[0] = makeSandboxCard('DN01');
        p.hand.push(makeSandboxCard('DN02'), makeSandboxCard('DN05'));
      } else if (cardId === 'L05') {
        p.demonStartOfGameTriggered = false;
        applyStartOfGameLeaderEffects(p);
        p.board[0] = makeSandboxCard('DMM01');
      } else if (cardId === 'L06') {
        p.deck.push(makeSandboxCard('OM01'), makeSandboxCard('OS01'));
        p.hand.push(makeSandboxCard('OM02'));
        closeSandboxModal();
        renderGame();
        setLog('🧪 [จัดฉาก L06 ไอโอ๊ตบ้าทุกสิ่ง] ทดสอบสกิลออโต้เข้าเทิร์นเปิดการ์ด 2 ใบบนสุดของกองทันที!');
        triggerOatLeaderStartTurn(p);
        return;
      }

      closeSandboxModal();
      setLog(`🧪 [จัดฉากทดสอบ ${cardTpl.name}] ตั้งเป็น Leader ฝั่งเราเรียบร้อย — คลิกที่การ์ด Leader ของเราเพื่อกดใช้สกิลได้เลย!`);
      renderGame();
      return;
    }

    // กรณีที่ 2: การ์ดป้องกันจากมือ / บนสนาม และ Reaction Spells ที่ต้องให้ AI โจมตีเข้ามา
    if (cardId === 'M03') {
      p.leader.hp = 2;
      p.hand.push(makeSandboxCard('M03'), makeSandboxCard('M01'));
      forceAIAttackPlayer('leader', null);
      return;
    }
    if (cardId === 'M04') {
      p.leader.hp = 1;
      p.graveyard = [makeSandboxCard('M01'), makeSandboxCard('M02'), makeSandboxCard('M03')];
      p.hand.push(makeSandboxCard('M04'));
      forceAIAttackPlayer('leader', null);
      return;
    }
    if (cardId === 'DM03') {
      p.board[0] = makeSandboxCard('DM03');
      p.board[1] = makeSandboxCard('DM05');
      p.deck.push(makeSandboxCard('DM06')); // โซเนบุอยู่ใบบนสุดของกอง
      forceAIAttackPlayer('leader', null);
      return;
    }
    if (cardId === 'DN03') {
      p.board[0] = makeSandboxCard('DN03');
      a.board[0] = makeSandboxCard('M02'); // Power 1 ตีเข้ามาไม่เข้ากระดองไทรเซราทอปส์
      forceAIAttackPlayer('leader', null);
      return;
    }
    if (cardTpl.type === 'ReactionSpell') {
      p.hand.push(makeSandboxCard(cardId));
      if (cardId === 'BT02_15') {
        p.spellQuota.reactionUsed = 0;
        a.hand.push(makeSandboxCard('S01'));
        a.spellQuota.normalUsed = 0;
        setLog('🎯 [โหมดทดสอบ] จำลองให้ AI สั่งร่ายเวทมนตร์ "วันฟอจิต" เพื่อทดสอบการเด้งป๊อปอัปของ UNBODIED FLESH!');
        setTimeout(() => {
          executeAISpellCast(a, a.hand.length - 1, (sp) => {
            setLog(`✨ AI ร่ายเวท "${sp.name}" สำเร็จ (หากไม่ถูกยกเลิก)`);
            renderGame();
          });
        }, 500);
        return;
      }
      if (cardId === 'DS02') {
        p.board[0] = makeSandboxCard('DM08'); // เอมิบนสนาม
        p.graveyard.push(makeSandboxCard('DM01'), makeSandboxCard('DM02'), makeSandboxCard('DM03'), makeSandboxCard('DM04'), makeSandboxCard('DM05'));
      } else if (cardId === 'DNS03') {
        p.board[0] = makeSandboxCard('DN05'); // ทีเร็กซ์ Power 4
        p.board[1] = makeSandboxCard('DN01'); // สเตโกซอรัส Power 2
      } else if (cardId === 'DMS02') {
        p.board[0] = makeSandboxCard('DMM01');
        p.darkDimension.push(makeSandboxCard('DMS03')); // ดินแดนปีศาจในมิติมืด
        p.graveyard.push(makeSandboxCard('DMM01'), makeSandboxCard('DMM02'));
      } else if (cardId === 'OS03') {
        p.board[0] = makeSandboxCard('OM02'); // ไอแบงค์บ้าเกมบนสนาม
        p.graveyard.push(makeSandboxCard('OM01'), makeSandboxCard('OM02'), makeSandboxCard('OS01'));
      } else if (cardId === 'KL11' || cardId === 'RD10') {
        p.hand.push(makeSandboxCard(cardId === 'KL11' ? 'KL02' : 'RD01'));
      }
      forceAIAttackPlayer('leader', null);
      return;
    }

    // กรณีที่ 3: การ์ดที่มีเงื่อนไขเฉพาะตัว
    switch (cardId) {
      case 'M02': // โทโดจิต (ต้องการบาคุจิตบนสนาม)
        p.board[0] = makeSandboxCard('M01');
        p.hand.push(makeSandboxCard('M02'));
        break;
      case 'M05': // เอ็นเดจิต
        p.board[0] = makeSandboxCard('M05');
        p.hand.push(makeSandboxCard('M05'));
        break;
      case 'M06': // ฮออ์กส์ฟีม (ค้นหาเอ็นเดจิตจากกอง/นรก)
        p.board[0] = makeSandboxCard('M06');
        p.graveyard.push(makeSandboxCard('M05'));
        p.deck.push(makeSandboxCard('M05'));
        p.hand.push(makeSandboxCard('M06'));
        break;
      case 'S01': // วันฟอจิต (ต้องการออลจิตบนสนามจะได้ +3 แทน +2)
        p.board[0] = makeSandboxCard('M03');
        p.board[1] = makeSandboxCard('M01');
        p.hand.push(makeSandboxCard('S01'));
        break;
      case 'S02': // เชี่ย หุ้นตก
        p.hand.push(makeSandboxCard('S02'), makeSandboxCard('M02'));
        break;
      case 'S03': // หนึ่งเดียวเพื่อทุกสิ่ง
        p.leader.hp = 4;
        p.board[0] = makeSandboxCard('M01');
        p.hand.push(makeSandboxCard('S03'), makeSandboxCard('M02'), makeSandboxCard('M01'));
        break;
      case 'S04': // ทุกสิ่งเพื่อหนึ่งเดียว (ต้องมียูนิต Stand บนสนามเรา >= 2 ใบ)
        p.board[0] = makeSandboxCard('M01');
        p.board[1] = makeSandboxCard('M02');
        p.hand.push(makeSandboxCard('S04'));
        break;
      case 'S05': // พลังสืบทอด (ชุบจากนรก)
        p.graveyard = [makeSandboxCard('M01'), makeSandboxCard('M05'), makeSandboxCard('S01')];
        p.hand.push(makeSandboxCard('S05'));
        break;

      // --- เด็คเหนือ ---
      case 'NM01': // ไพร่ชาวนาเหนือ
        p.leader = makeSandboxCard('L02');
        p.deck.push(makeSandboxCard('NM05'), makeSandboxCard('NM02'), makeSandboxCard('NM04'));
        p.graveyard.push(makeSandboxCard('NM05'));
        p.hand.push(makeSandboxCard('NM01'), makeSandboxCard('NM01'));
        break;
      case 'NM02': // ทหารหลวงเหนือ (จุติ + โบนัสเมื่อมีทหารเกณฑ์เหนือ)
      case 'NM03': // ทหารม้าเหนือ
        p.leader = makeSandboxCard('L02');
        p.board[0] = makeSandboxCard('NM04');
        p.graveyard.push(makeSandboxCard('NM03'), makeSandboxCard('NM04'));
        p.deck.push(makeSandboxCard('NM02'), makeSandboxCard('NM04'));
        p.hand.push(makeSandboxCard(cardId), makeSandboxCard('NM01'));
        break;
      case 'NM04': // ทหารเกณฑ์เหนือ
        p.board[0] = makeSandboxCard('NM02');
        p.hand.push(makeSandboxCard('NM04'));
        break;
      case 'NM05': // สายลับไพร่เหนือ
        a.board = [makeSandboxCard('M01'), null, null];
        p.hand.push(makeSandboxCard('NM05'));
        break;
      case 'NS01': // หมอไพร่เหนือ
        p.board = [makeSandboxCard('NM02'), makeSandboxCard('NM03'), makeSandboxCard('NM04')];
        a.board = [makeSandboxCard('M01'), makeSandboxCard('M02'), makeSandboxCard('M03')];
        p.graveyard = [makeSandboxCard('NM01')];
        p.hand.push(makeSandboxCard('NS01'));
        break;
      case 'NS02': // สั่งประหาร
        a.board[0] = makeSandboxCard('NM05'); // มีสายลับบนสนามอีกฝ่าย
        p.hand.push(makeSandboxCard('NS02'), makeSandboxCard('NM01'));
        break;
      case 'NS03': // หมอไพร่เหนือ
        p.graveyard = [makeSandboxCard('NM01'), makeSandboxCard('NM02'), makeSandboxCard('NS01')];
        p.hand.push(makeSandboxCard('NS03'));
        break;

      // --- เด็ควันสิ้นโลก ---
      case 'DM01': // โซระ (ทิ้งมือ 1 คอลยูนิตพลัง <= 2 จากนรก)
        p.graveyard = [makeSandboxCard('DM03'), makeSandboxCard('DM05')];
        p.hand.push(makeSandboxCard('DM01'), makeSandboxCard('DM02'));
        break;
      case 'DM02': // ยูอิ (เปิดท็อป 3 หยิบมอนสเตอร์พลัง <= 2)
        p.deck.push(makeSandboxCard('DS01'), makeSandboxCard('DM03'), makeSandboxCard('DM01'));
        p.hand.push(makeSandboxCard('DM02'));
        break;
      case 'DM04': // เดบิรุน
        p.board[0] = makeSandboxCard('DM04');
        p.graveyard.push(makeSandboxCard('DS01'), makeSandboxCard('DM01'));
        p.deck.push(makeSandboxCard('DS01'));
        p.hand.push(makeSandboxCard('DM04'));
        closeSandboxModal();
        renderGame();
        setLog('🧪 [จัดฉาก DM04 เดบิรุน] เปิดหน้าต่างสกิลออโต้เข้าเทิร์นของเดบิรุนทันที!');
        triggerDebirunStartTurn(p, () => renderGame());
        return;
      case 'DM05': // ซึรุรุ (ปกป้องมายอา + ตายแล้วดึงมายอาขึ้นมือ)
        p.board[0] = makeSandboxCard('DM03');
        p.deck.push(makeSandboxCard('DM03'));
        p.hand.push(makeSandboxCard('DM05'));
        break;
      case 'DM06': // โซเนบุ (ต้องมียูนิตใบอื่นบนสนามอีก 2 ใบถึงจะตีได้ และได้ +1)
        p.board[0] = makeSandboxCard('DM01');
        p.board[1] = makeSandboxCard('DM03');
        p.hand.push(makeSandboxCard('DM06'));
        break;
      case 'DM07': // แอชชี่ล่า (ยูนิตฝั่งเราถูกทำลาย >= 2 ใบในเทิร์นนี้)
        p.unitsDestroyedThisTurn = 2;
        p.hand.push(makeSandboxCard('DM07'));
        break;
      case 'DM08': // เอมิ (เมื่อจบการต่อสู้และมีเดบิรุน ทิ้งมือ 3 ใบลุกขึ้น Stand)
        p.board[0] = makeSandboxCard('DM08');
        p.board[0].state = 'Rest';
        p.board[1] = makeSandboxCard('DM04');
        p.hand.push(makeSandboxCard('DM01'), makeSandboxCard('DM02'), makeSandboxCard('DM03'));
        gameState.phase = 'Battle Phase';
        break;
      case 'DM09': // อนาคต - ผู้รักษาความฝัน มายอา
        p.board[0] = makeSandboxCard('DM03');
        p.deck.push(makeSandboxCard('DS01')); // ท็อปกองเป็นเวท
        p.hand.push(makeSandboxCard('DM09'));
        break;
      case 'DM10': // อนาคต - เดบิรุน เดอะ ฟิวเจอร์
        p.board[0] = makeSandboxCard('DM04');
        p.board[1] = makeSandboxCard('DM01');
        p.deck.push(makeSandboxCard('DM06'));
        p.hand.push(makeSandboxCard('DM10'));
        break;
      case 'DM11': // อนาคต - เด็กสาวขนมหวาน ซึรุรุ
        p.board[0] = makeSandboxCard('DM05');
        p.graveyard.push(makeSandboxCard('DM03'));
        p.hand.push(makeSandboxCard('DM11'));
        break;
      case 'DM12': // อนาคต - นักล่าปีศาจ โซเนบุ
        p.board[0] = makeSandboxCard('DM06');
        p.hand.push(makeSandboxCard('DM12'));
        break;
      case 'DM13': // อนาคต - แอชชี่ล่า ร่างสมบูรณ์
        p.board[0] = makeSandboxCard('DM07');
        p.hand.push(makeSandboxCard('DM13'));
        break;
      case 'DM14': // อนาคต - สุดยอดเอไอ เอมิ
        p.board[0] = makeSandboxCard('DM08');
        a.board[0] = makeSandboxCard('M01');
        a.hand = [makeSandboxCard('M02')];
        p.hand.push(makeSandboxCard('DM14'));
        break;
      case 'DS01': // เบิกเนตรแห่งแสง (มีของในนรก >= 5 ใบจะจั่ว 2 แทน 1)
        p.board[0] = makeSandboxCard('DM01');
        p.graveyard = ['DM01', 'DM02', 'DM03', 'DM04', 'DM05'].map(cid => makeSandboxCard(cid));
        p.hand.push(makeSandboxCard('DS01'));
        break;
      case 'DS03': // ประตูสู่มิติอนาคต
        p.board[0] = makeSandboxCard('DM03');
        p.deck.push(makeSandboxCard('DM09'), makeSandboxCard('DM10'));
        p.graveyard.push(makeSandboxCard('DM11'));
        p.hand.push(makeSandboxCard('DS03'), makeSandboxCard('DM01'));
        break;

      // --- เด็คไดโน ---
      case 'DN01': // สเตโกซอรัส
      case 'DN02': // เวโลซิแรปเตอร์
      case 'DN04': // พเทอราโนดอน
      case 'DN05': // ทีเร็กซ์
        p.board[0] = makeSandboxCard('DN01');
        p.board[1] = makeSandboxCard('DN02');
        p.graveyard = [makeSandboxCard('DN03'), makeSandboxCard('DN04'), makeSandboxCard('DN05')];
        p.hand.push(makeSandboxCard(cardId));
        break;
      case 'DN06': // อินโดมินัสเร็กซ์ (ไฮบริด: ทีเร็กซ์ + เวโลซิแรปเตอร์)
        p.board[0] = makeSandboxCard('DN05');
        p.graveyard.push(makeSandboxCard('DN02'));
        p.hand.push(makeSandboxCard('DN06'), makeSandboxCard('DN02'));
        break;
      case 'DN07': // อินโดแรปเตอร์ (ไฮบริด: อินโดมินัสเร็กซ์ + เวโลซิแรปเตอร์)
        p.board[0] = makeSandboxCard('DN06');
        p.graveyard.push(makeSandboxCard('DN02'));
        p.hand.push(makeSandboxCard('DN07'), makeSandboxCard('DN02'));
        break;
      case 'DNS01': // ฟอสซิลคืนชีพ
        p.graveyard = [makeSandboxCard('DN05'), makeSandboxCard('DN02'), makeSandboxCard('DN06')];
        p.hand.push(makeSandboxCard('DNS01'));
        break;
      case 'DNS02': // กองทัพไดโนบุก
        p.board = [makeSandboxCard('DN05'), makeSandboxCard('DN02'), null];
        p.hand.push(makeSandboxCard('DNS02'));
        break;

      // --- เด็คปีศาจ ---
      case 'DMM01': // แอสโมเดียส
      case 'DMM02': // ลูซิเฟอร์
      case 'DMM03': // เบลเซบับ
      case 'DMM05': // ลิเวียธาน
      case 'DMM06': // เบลเฟกอร์
      case 'DMM07': // แมมมอน
      case 'DMS01': // สัญญาปีศาจ
      case 'DMS03': // ดินแดนปีศาจ
        p.leader = makeSandboxCard('L05');
        p.darkDimension = [
          makeSandboxCard('DMS03'),
          makeSandboxCard('DMS01'),
          ...['DMM01', 'DMM02', 'DMM03', 'DMM04', 'DMM05', 'DMM06', 'DMM07', 'DMM01', 'DMM02', 'DMM03', 'DMM05', 'DMM06', 'DMM07'].map(cid => makeSandboxCard(cid))
        ]; // 15 ใบในมิติมืด
        p.graveyard = [makeSandboxCard('DMM01'), makeSandboxCard('DMM02'), makeSandboxCard('DMM04')];
        p.board[0] = makeSandboxCard('DMM03');
        p.hand.push(makeSandboxCard(cardId), makeSandboxCard('DMM01'));
        break;
      case 'DMM04': // ซาตาน บาปโทสะ
        p.leader = makeSandboxCard('L05');
        p.leader.hp = 1;
        p.darkDimension = [
          makeSandboxCard('DMS03'),
          ...Array.from({ length: 14 }, () => makeSandboxCard('DMS01'))
        ]; // 15 ใบในมิติมืด
        p.board = [makeSandboxCard('DMM04'), makeSandboxCard('DMM02'), null];
        p.graveyard = ['DMM03', 'DMM05', 'DMM06', 'DMM07'].map(cid => makeSandboxCard(cid));
        p.hand.push(makeSandboxCard('DMM01'), makeSandboxCard('DMM02'), makeSandboxCard('DMM03'), makeSandboxCard('DMM05'), makeSandboxCard('DMM06'));
        break;

      // --- เด็คโอ๊ต ---
      case 'OM01': // ไอโอ๊ตบ้าการ์ตูน
      case 'OM03': // ไอจิตบ้ากาม
      case 'OM07': // ไอดีนบ้าHee
      case 'OS01': // ท่าไม้ตาย(มั้ง)
      case 'OS02': // สงครามความบ้า
        p.leader = makeSandboxCard('L06');
        p.board = [makeSandboxCard('OM01'), makeSandboxCard('OM02'), null];
        p.graveyard = [makeSandboxCard('OM01'), makeSandboxCard('OM02'), makeSandboxCard('OM03'), makeSandboxCard('OS01')];
        p.hand.push(makeSandboxCard(cardId), makeSandboxCard('OS01'), makeSandboxCard('OM01'), makeSandboxCard('OM02'));
        break;
      case 'OM02': // ไอแบงค์บ้าเกม (เปิด 2 ใบบนสุดคอล OM01 / OM07)
        p.leader = makeSandboxCard('L06');
        p.deck.push(makeSandboxCard('OM07'), makeSandboxCard('OM01'));
        p.hand.push(makeSandboxCard('OM02'));
        break;
      case 'OM04': // ไออาร์มบ้าการ์ดเกม (เช็ก OM01 + OM02 + OM03 บนสนาม)
        p.leader = makeSandboxCard('L06');
        p.board = [makeSandboxCard('OM01'), makeSandboxCard('OM02'), makeSandboxCard('OM03')];
        p.graveyard = [makeSandboxCard('OS01'), makeSandboxCard('OM07')];
        p.hand.push(makeSandboxCard('OM04'));
        break;
      case 'OM05': // ไอเหนือผู้มีคลิปแปลก (เปิดท็อป 3 หยิบเวท + กดใช้ร่ายเวทฟรี)
        p.leader = makeSandboxCard('L06');
        p.deck.push(makeSandboxCard('OS01'), makeSandboxCard('OS02'), makeSandboxCard('OM01'));
        p.hand.push(makeSandboxCard('OM05'), makeSandboxCard('OS01'));
        break;
      case 'OM06': // ไอเอิร์ธบ้าพลัง (มี OM01 + OM02 ในนรกได้พลัง +1)
        p.leader = makeSandboxCard('L06');
        p.graveyard = [makeSandboxCard('OM01'), makeSandboxCard('OM02')];
        p.hand.push(makeSandboxCard('OM06'));
        break;
      case 'BT02_04': // สปาร์กซี่คอน
        p.leader = makeSandboxCard('L08');
        p.board = [makeSandboxCard('BT02_04'), makeSandboxCard('BT02_01'), null];
        p.hand.push(makeSandboxCard('BT02_06'), makeSandboxCard('BT02_02'));
        a.hand.push(makeSandboxCard('S01'));
        a.spellQuota.normalUsed = 0;
        closeSandboxModal();
        renderGame();
        setLog('🧪 [จัดฉาก BT02_04 สปาร์กซี่คอน] จำลองให้ AI สั่งร่ายเวทเพื่อทดสอบป๊อปอัปขัดขวางของสปาร์กซี่คอน!');
        setTimeout(() => {
          executeAISpellCast(a, a.hand.length - 1, (sp) => {
            setLog(`✨ AI ร่ายเวท "${sp.name}" สำเร็จ (หากไม่ถูกยกเลิก)`);
            renderGame();
          });
        }, 400);
        return;

      default:
        p.hand.push(makeSandboxCard(cardId));
        break;
    }

    closeSandboxModal();
    setLog(`🧪 [จัดฉากพร้อมเทสต์: ${cardTpl.name} (${cardTpl.id})] — ${getScenarioGuideForCard(cardId)}`);
    renderGame();
  }

  function spawnCardToZone(cardId, zone) {
    if (!ensureSandboxMatchReady()) return;
    const inst = makeSandboxCard(cardId);
    if (!inst) return;
    const p = gameState.player;
    const a = gameState.ai;

    if (inst.type === 'Leader') {
      if (zone === 'AI_BOARD') {
        a.leader = inst;
        a.leader.hp = inst.maxHp || 6;
        setLog(`🧪 [ห้องทดลอง] เปลี่ยน Leader ของ AI เป็น "${inst.name}"!`);
      } else {
        p.leader = inst;
        p.leader.hp = inst.maxHp || 6;
        setLog(`🧪 [ห้องทดลอง] เปลี่ยน Leader ของเราเป็น "${inst.name}"!`);
      }
      renderGame();
      return;
    }

    switch (zone) {
      case 'PLAYER_HAND':
        p.hand.push(inst);
        setLog(`🧪 เสก "${inst.name}" เข้ามือเราเรียบร้อย!`);
        break;
      case 'PLAYER_BOARD': {
        if (inst.type !== 'Monster') {
          p.hand.push(inst);
          setLog(`🧪 "${inst.name}" เป็นการ์ดเวท จึงเสกเข้ามือเราแทน!`);
          break;
        }
        let slot = p.board.findIndex(m => m === null);
        if (slot === -1) slot = 0;
        p.board[slot] = inst;
        setLog(`🧪 เสก "${inst.name}" ลงช่องที่ ${slot + 1} บนสนามเราเรียบร้อย!`);
        break;
      }
      case 'PLAYER_GRAVE':
        p.graveyard.push(inst);
        setLog(`🧪 เสก "${inst.name}" ลงกองนรกเราเรียบร้อย!`);
        break;
      case 'PLAYER_DARK':
        p.darkDimension.push(inst);
        setLog(`🧪 เสก "${inst.name}" ไปยังมิติมืดเราเรียบร้อย!`);
        break;
      case 'PLAYER_DECK_TOP':
        p.deck.push(inst);
        setLog(`🧪 วาง "${inst.name}" ไว้ใบบนสุดของกองการ์ดเราเรียบร้อย!`);
        break;
      case 'AI_BOARD': {
        if (inst.type !== 'Monster') {
          a.hand.push(inst);
          setLog(`🧪 เสก "${inst.name}" เข้ามือ AI เรียบร้อย!`);
          break;
        }
        let aiSlot = a.board.findIndex(m => m === null);
        if (aiSlot === -1) aiSlot = 0;
        a.board[aiSlot] = inst;
        setLog(`🧪 เสก "${inst.name}" ลงช่องที่ ${aiSlot + 1} บนสนาม AI เรียบร้อย!`);
        break;
      }
      case 'AI_HAND':
        a.hand.push(inst);
        setLog(`🧪 เสก "${inst.name}" เข้ามือ AI เรียบร้อย!`);
        break;
    }
    renderGame();
  }

  // 🤖 ฟังก์ชันรันตรวจเช็กสกิลการ์ดทั้ง 72 ใบแบบอัตโนมัติ (ไม่กระทบกระดานหลัก)
  async function runAllCardDiagnostics() {
    const outBox = document.getElementById('bof-sandbox-diag-results');
    if (outBox) {
      outBox.style.display = 'block';
      outBox.innerHTML = `<div style="padding:12px;color:#38bdf8;font-weight:bold;">⏳ กำลังรันตรวจเช็กสกิลการ์ดทั้ง ${CARD_DATABASE.length} ใบ (Schema + รูปภาพ + เงื่อนไขสกิล + จำลองการทำงาน Player/AI)...</div>`;
    }

    const rawSchema = typeof validateCards === 'function' ? validateCards() : [];
    const schemaIssues = Array.isArray(rawSchema) ? rawSchema : (Array.isArray(rawSchema?.issues) ? rawSchema.issues : []);
    const schemaReport = { ok: schemaIssues.length === 0, issues: schemaIssues };

    // 1. ตรวจสอบการโหลดรูปภาพของการ์ดทั้ง 72 ใบ
    const checkImage = (src) => new Promise(resolve => {
      if (!src) { resolve(false); return; }
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = src;
    });

    // สำรองสถานะเกมไว้ก่อนจำลองรันสกิล
    const backupState = {
      turnCount: gameState.turnCount,
      activeTurn: gameState.activeTurn,
      phase: gameState.phase,
      player: gameState.player,
      ai: gameState.ai,
      pendingAction: gameState.pendingAction,
      pendingAttack: gameState.pendingAttack,
      isWaitingForChoice: gameState.isWaitingForChoice,
      gameOver: gameState.gameOver,
      matchLogHistory: Array.isArray(gameState.matchLogHistory) ? [...gameState.matchLogHistory] : [],
      lastPlayedCardInfo: gameState.lastPlayedCardInfo
    };

    const results = [];
    let passCount = 0;
    let failCount = 0;

    try {
      for (const card of CARD_DATABASE) {
        const cardIssues = [];
        const notes = [];

        // เช็ก 1: รูปภาพ
        const imgOk = await checkImage(card.image);
        if (!imgOk) {
          cardIssues.push(`ไม่พบไฟล์รูปภาพ: ${card.image}`);
        } else {
          notes.push('รูปภาพพร้อม');
        }

        // เช็ก 2: คำอธิบายและข้อมูลพื้นฐาน
        const desc = getCardDescription(card);
        if (!desc || desc.trim().length === 0) {
          cardIssues.push('ไม่มีคำอธิบายความสามารถ (desc)');
        }

        // เช็ก 3: จำลองคำนวณค่าพลังและตรวจสอบสกิลในสภาพแวดล้อมจำลอง
        try {
          const mockP = createContestant('DiagPlayer', true, 'DP', 'L01', DEFAULT_DECK_LIST);
          const mockA = createContestant('DiagAI', false, 'DA', 'L01', DEFAULT_DECK_LIST);
          mockP.turnsTaken = 2;
          mockA.turnsTaken = 2;
          mockP.unitsDestroyedThisTurn = 2;
          mockP.board = [makeSandboxCard('M01'), makeSandboxCard('NM04'), makeSandboxCard('OM01')];
          mockA.board = [makeSandboxCard('M01'), makeSandboxCard('M02'), null];
          mockP.hand = [makeSandboxCard('M01'), makeSandboxCard('NM01'), makeSandboxCard('OS01')];
          mockA.hand = [makeSandboxCard('M01'), makeSandboxCard('M02')];
          mockP.graveyard = ['M01', 'M02', 'M03', 'DM03', 'DN02', 'DMM01', 'OM01', 'OM02', 'DS01'].map(cid => makeSandboxCard(cid)).filter(Boolean);
          mockP.darkDimension = [makeSandboxCard('DMS03'), ...Array.from({ length: 14 }, () => makeSandboxCard('DMS01'))];

          gameState.player = mockP;
          gameState.ai = mockA;
          gameState.activeTurn = 'player';
          gameState.phase = 'Main Phase';
          gameState.gameOver = false;
          gameState.pendingAction = null;

          const inst = makeSandboxCard(card.id);
          if (inst.type === 'Monster') {
            const pwr = getEffectivePower(inst, mockP);
            if (typeof pwr !== 'number' || Number.isNaN(pwr)) {
              cardIssues.push(`คำนวณพลังโจมตีผิดพลาด (ได้ค่า ${pwr})`);
            } else {
              notes.push(`Power=${pwr}`);
            }
          }

          if (Array.isArray(inst.effects) && inst.effects.length > 0) {
            for (const eff of inst.effects) {
              const ctxAI = {
                caster: mockP,
                opponent: mockA,
                sourceCard: inst,
                sourceSlot: 0,
                isAI: true
              };
              const checkRes = EffectEngine.canActivateEffect(eff, ctxAI);
              if (typeof checkRes.ok !== 'boolean') {
                cardIssues.push(`canActivateEffect คืนค่าไม่ถูกต้องในเอฟเฟกต์ ${eff.id || eff.trigger}`);
              }
              // จำลองรันสเต็ปของเอฟเฟกต์ในโหมด AI เพื่อเช็กว่าไม่มี exception หรือค้าง
              if (Array.isArray(eff.steps)) {
                EffectEngine.runSteps(eff.steps, 0, ctxAI, () => {});
              }
              notes.push(`Effect[${eff.trigger}] OK`);
            }
          } else {
            notes.push('Special/Passive Handler OK');
          }
        } catch (simErr) {
          cardIssues.push(`จำลองรันสกิลพบข้อผิดพลาด: ${simErr.message || simErr}`);
        }

        const choiceModal = document.getElementById('custom-choice-modal');
        if (choiceModal) choiceModal.style.display = 'none';

        const ok = cardIssues.length === 0;
        if (ok) passCount++;
        else failCount++;

        results.push({
          id: card.id,
          name: card.name,
          type: card.type,
          ok,
          issues: cardIssues,
          notes: notes.join(' · ')
        });
      }
    } finally {
      // คืนค่าสถานะกระดานเดิมกลับมาทั้งหมด
      gameState.turnCount = backupState.turnCount;
      gameState.activeTurn = backupState.activeTurn;
      gameState.phase = backupState.phase;
      gameState.player = backupState.player;
      gameState.ai = backupState.ai;
      gameState.pendingAction = backupState.pendingAction;
      gameState.pendingAttack = backupState.pendingAttack;
      gameState.isWaitingForChoice = backupState.isWaitingForChoice;
      gameState.gameOver = backupState.gameOver;
      gameState.matchLogHistory = backupState.matchLogHistory;
      gameState.lastPlayedCardInfo = backupState.lastPlayedCardInfo;
      if (gameState.player && gameState.ai) {
        _originalRenderGame();
      }
    }

    if (!outBox) return results;

    const allOk = failCount === 0 && schemaReport.ok;
    outBox.innerHTML = `
      <div class="bof-diag-summary ${allOk ? 'is-pass' : 'is-fail'}">
        <div>
          <strong>${allOk ? `✅ ตรวจเช็กการ์ดทั้ง ${CARD_DATABASE.length} ใบผ่านครบ 100%!` : `⚠️ พบจุดต้องตรวจสอบ ${failCount} ใบ`}</strong>
          <div style="font-size:12px;margin-top:2px;color:#cbd5e1;">
            ผ่านการตรวจสอบ: <b>${passCount}/${CARD_DATABASE.length} ใบ</b> · Schema & เด็คมาตรฐาน: <b>${schemaReport.ok ? 'ปกติ (0 issues)' : `พบ ${schemaReport.issues.length} รายการ`}</b>
          </div>
        </div>
        <button type="button" class="btn" style="background:#334155;font-size:11.5px;padding:4px 10px;" id="btn-hide-diag-results">ซ่อนผลลัพธ์</button>
      </div>
      <div class="bof-diag-table-wrap">
        ${results.map(r => `
          <div class="bof-diag-row ${r.ok ? 'is-ok' : 'is-err'}">
            <span class="bof-diag-badge">${r.ok ? '✅ PASS' : '❌ FAIL'}</span>
            <strong class="bof-diag-card-name">[${r.id}] ${r.name}</strong>
            <span class="bof-diag-card-type">${r.type}</span>
            <span class="bof-diag-card-note">${r.ok ? r.notes : r.issues.join(', ')}</span>
            <button type="button" class="btn bof-diag-try-btn" data-diag-try="${r.id}">⚡ เทสต์ใบนี้</button>
          </div>
        `).join('')}
      </div>
    `;

    outBox.querySelector('#btn-hide-diag-results')?.addEventListener('click', () => {
      outBox.style.display = 'none';
    });
    outBox.querySelectorAll('[data-diag-try]').forEach(btn => {
      btn.addEventListener('click', () => {
        const cid = btn.getAttribute('data-diag-try');
        selectedCardId = cid;
        setupScenarioForCard(cid);
      });
    });

    return results;
  }

  function renderSandboxCardDetails() {
    const listEl = document.getElementById('bof-sandbox-card-list');
    const previewEl = document.getElementById('bof-sandbox-card-preview');
    const countBadge = document.getElementById('bof-sb-match-count');
    if (!listEl || !previewEl) return;

    const filteredCards = CARD_DATABASE.filter(c => {
      if (selectedDeckFilter !== 'ALL' && getCardDeckCategory(c) !== selectedDeckFilter) return false;
      if (searchKeyword) {
        const kw = searchKeyword.toLowerCase();
        const matchId = (c.id || '').toLowerCase().includes(kw);
        const matchName = (c.name || '').toLowerCase().includes(kw);
        const matchDesc = (c.desc || '').toLowerCase().includes(kw);
        if (!matchId && !matchName && !matchDesc) return false;
      }
      return true;
    });

    if (countBadge) countBadge.textContent = `${filteredCards.length} ใบ`;

    if (filteredCards.length > 0 && !filteredCards.some(c => c.id === selectedCardId)) {
      selectedCardId = filteredCards[0].id;
    }

    listEl.innerHTML = filteredCards.map(c => {
      const pwrTxt = c.type === 'Monster' ? `⚔️${c.power}` : (c.type === 'Leader' ? `👑${c.maxHp}` : '✨เวท');
      const thumb = (window.BOFDecks && window.BOFDecks.thumbOf) ? window.BOFDecks.thumbOf(c.image) : c.image;
      return `
        <button type="button" class="bof-sb-card-item ${c.id === selectedCardId ? 'is-active' : ''}" data-sb-cid="${c.id}" title="${c.name}">
          <img src="${thumb}" alt="" onerror="this.onerror=null;this.src='${c.image}'" loading="lazy">
          <span class="bof-sb-ci-name">${c.name}</span>
          <small class="bof-sb-ci-meta">${c.id} · ${pwrTxt}</small>
        </button>`;
    }).join('') || '<div class="bof-sb-empty">ไม่พบการ์ดที่ตรงกับคำค้นหา</div>';

    listEl.querySelectorAll('[data-sb-cid]').forEach(btn => {
      btn.onclick = () => {
        selectedCardId = btn.getAttribute('data-sb-cid');
        renderSandboxCardDetails();
      };
    });

    const currentCard = CARD_DATABASE.find(c => c.id === selectedCardId) || filteredCards[0];
    if (!currentCard) {
      previewEl.innerHTML = `<div style="padding:16px;color:#94a3b8;text-align:center;">ไม่พบการ์ดที่ตรงกับคำค้นหา</div>`;
      return;
    }

    const guideTxt = getScenarioGuideForCard(currentCard.id);
    const descTxt = getCardDescription(currentCard);

    previewEl.innerHTML = `
      <div class="bof-sb-preview-card">
        <img class="bof-sb-preview-img" src="${currentCard.image}" alt="${currentCard.name}">
        <div class="bof-sb-preview-info">
          <div class="bof-sb-preview-head">
            <span class="bof-sb-id-badge">${currentCard.id}</span>
            <strong class="bof-sb-title">${currentCard.name}</strong>
            <span class="bof-sb-meta-pill">${currentCard.type}${currentCard.tribe ? ` · เผ่า${currentCard.tribe}` : ''}${currentCard.power !== undefined ? ` · Power ${currentCard.power}` : ''}</span>
          </div>
          <div class="bof-sb-skill-box">
            <b>📜 ความสามารถการ์ด:</b>
            <div>${descTxt}</div>
          </div>
          <div class="bof-sb-guide-box">
            <b>💡 วิธีทดสอบเมื่อกดปุ่ม "จัดฉากพร้อมเทสต์ใบนี้ทันที":</b>
            <div>${guideTxt}</div>
          </div>
        </div>
      </div>
    `;
  }

  function ensureSandboxModal() {
    let modal = document.getElementById('bof-sandbox-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'bof-sandbox-modal';
    modal.className = 'modal-overlay';
    modal.style.display = 'none';
    modal.style.zIndex = '320';

    const totalAll = CARD_DATABASE.length;
    const countCat = key => key === 'ALL' ? totalAll : CARD_DATABASE.filter(c => getCardDeckCategory(c) === key).length;
    const deckTabs = [
      { key: 'ALL', label: `🃏 ทั้งหมด (${countCat('ALL')})` },
      { key: 'LEADER', label: `👑 Leader (${countCat('LEADER')})` },
      { key: 'JIT', label: `⚡ เด็คจิต (${countCat('JIT')})` },
      { key: 'NUEA', label: `🌾 เด็คเหนือ (${countCat('NUEA')})` },
      { key: 'DOOM', label: `⏳ วันสิ้นโลก (${countCat('DOOM')})` },
      { key: 'DINO', label: `🦖 เด็คไดโน (${countCat('DINO')})` },
      { key: 'DEMON', label: `😈 เด็คปีศาจ (${countCat('DEMON')})` },
      { key: 'OAT', label: `🤪 เด็คโอ๊ต (${countCat('OAT')})` },
      { key: 'MADOKA', label: `🎀 มาโดกะ (${countCat('MADOKA')})` },
      { key: 'RANGDAO', label: `🚂 รางดาว (${countCat('RANGDAO')})` },
      { key: 'KILLER', label: `💀 คิลเลอร์ (${countCat('KILLER')})` },
      { key: 'BT01', label: `📦 BT01 (${countCat('BT01')})` },
      { key: 'BT02', label: `📦 BT02 (${countCat('BT02')})` },
      { key: 'BT03', label: `📦 BT03 (${countCat('BT03')})` }
    ];

    modal.innerHTML = `
      <div class="modal-box bof-sandbox-box">
        <div class="ai-setup-header">
          <div>
            <h2>🧪 ห้องทดลองสกิลการ์ด & ตรวจเช็กบั๊ก ${totalAll} ใบ (Skill Lab)</h2>
            <p>เลือกการ์ดที่ต้องการด้านล่าง เพื่อจัดฉากเทสต์สกิลในคลิกเดียวโดยไม่ต้องรอสุ่มจั่วในแมตช์จริง</p>
          </div>
          <button type="button" id="btn-close-sandbox-x" class="bof-auth-close-x" aria-label="ปิด">✕</button>
        </div>

        <!-- แถบที่ 1: ปุ่มสแกนตรวจเช็กอัตโนมัติ + โหมดหุ่นซ้อม AI -->
        <div class="bof-sb-top-bar">
          <button type="button" class="btn bof-sb-diag-btn" id="btn-run-all-diagnostics">
            🤖 สแกนตรวจเช็กสกิลการ์ดทั้ง ${totalAll} ใบอัตโนมัติ (1-Click Audit)
          </button>
          <button type="button" class="btn bof-sb-dummy-btn ${dummyAIEnabled ? 'is-on' : ''}" id="btn-toggle-dummy-ai">
            🛑 หุ่นซ้อม AI (ไม่เดินเอง): ${dummyAIEnabled ? 'เปิดอยู่ ✅' : 'ปิดอยู่ ❌'}
          </button>
        </div>

        <div id="bof-sandbox-diag-results" class="bof-sandbox-diag-results" style="display:none;"></div>

        <!-- แถบที่ 2: เลือกหมวดหมู่เด็ค (Dropdown) + ค้นหา + รายการการ์ดแบบรูป -->
        <div class="bof-sb-filter-section">
          <div class="bof-sb-select-row">
            <div class="fx-select bof-sb-cat-select" id="bof-sb-cat-select" style="--chip-c:#a855f7">
              <button type="button" class="fx-select-btn" aria-haspopup="listbox" aria-expanded="false">
                <span class="fx-select-label">หมวดหมู่:</span>
                <span class="fx-select-val">${(deckTabs.find(t => t.key === selectedDeckFilter) || deckTabs[0]).label}</span>
                <svg class="fx-select-chev" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
              </button>
              <div class="fx-select-menu" role="listbox" hidden>
                ${deckTabs.map(t => `<button type="button" class="fx-select-opt bof-sb-tab-btn ${t.key === selectedDeckFilter ? 'is-active' : ''}" data-sb-tab="${t.key}">${t.label}</button>`).join('')}
              </div>
            </div>
            <input type="text" id="bof-sandbox-search" class="bof-sb-search-input" placeholder="🔍 ค้นหาชื่อการ์ด / รหัส / สกิล...">
            <span class="bof-sb-match-count" id="bof-sb-match-count">${totalAll} ใบ</span>
          </div>
          <div id="bof-sandbox-card-list" class="bof-sb-card-list"></div>
        </div>

        <!-- แถบที่ 3: ข้อมูลการ์ดที่เลือก + ปุ่มจัดฉากพร้อมเทสต์ทันที -->
        <div id="bof-sandbox-card-preview"></div>

        <div class="bof-sb-primary-actions">
          <button type="button" class="btn bof-sb-scenario-btn" id="btn-sb-setup-scenario">
            ⚡ จัดฉากพร้อมเทสต์ใบนี้ทันที! (เซ็ตสนาม/มือ/นรก/มิติมืดให้ครบอัตโนมัติ)
          </button>
        </div>

        <!-- แถบที่ 4: เสกการ์ดใบที่เลือกลงโซนต่างๆ โดยตรง -->
        <div class="bof-sb-zone-bar">
          <span class="bof-sb-bar-label">🃏 เสกใบนี้เพิ่มลงโซน:</span>
          <button type="button" class="btn bof-sb-zone-btn" data-sb-zone="PLAYER_HAND">+ มือเรา</button>
          <button type="button" class="btn bof-sb-zone-btn" data-sb-zone="PLAYER_BOARD">+ สนามเรา</button>
          <button type="button" class="btn bof-sb-zone-btn" data-sb-zone="PLAYER_GRAVE">+ นรกเรา</button>
          <button type="button" class="btn bof-sb-zone-btn" data-sb-zone="PLAYER_DARK">+ มิติมืดเรา</button>
          <button type="button" class="btn bof-sb-zone-btn" data-sb-zone="PLAYER_DECK_TOP">+ ใบบนสุดกองเรา</button>
          <button type="button" class="btn bof-sb-zone-btn is-ai" data-sb-zone="AI_BOARD">+ สนาม AI</button>
          <button type="button" class="btn bof-sb-zone-btn is-ai" data-sb-zone="AI_HAND">+ มือ AI</button>
        </div>

        <!-- แถบที่ 5: ปุ่มควบคุมกระดานด่วน -->
        <div class="bof-sb-quick-tools">
          <span class="bof-sb-bar-label">🎛️ เครื่องมือช่วยเทสต์ด่วน:</span>
          <button type="button" class="btn bof-sb-tool-btn is-attack" id="btn-sb-force-ai-attack">⚔️ สั่ง AI โจมตีเราทันที (เทสต์ป้องกัน/เวทรีแอค)</button>
          <button type="button" class="btn bof-sb-tool-btn" id="btn-sb-reset-quotas">🔄 รีเซ็ตสกิล 1/เทิร์น & โควต้าเวท + Stand ทุกใบ</button>
          <button type="button" class="btn bof-sb-tool-btn" id="btn-sb-trigger-start">🌅 ทดสอบเอฟเฟกต์เข้าเทิร์น (Start Phase)</button>
          <button type="button" class="btn bof-sb-tool-btn" id="btn-sb-trigger-end">🌙 ทดสอบเอฟเฟกต์จบเทิร์น (End Phase)</button>
          <button type="button" class="btn bof-sb-tool-btn" id="btn-sb-hp-1">💔 ตั้ง HP เรา = 1</button>
          <button type="button" class="btn bof-sb-tool-btn" id="btn-sb-hp-full">❤️ ฮีลเต็ม 6 HP ทั้งคู่</button>
          <button type="button" class="btn bof-sb-tool-btn" id="btn-sb-fill-dark">🌌 เติมมิติมืด 15 ใบ</button>
          <button type="button" class="btn bof-sb-tool-btn" id="btn-sb-lock-admin-inline" style="background:#475569 !important;margin-left:auto;">🔒 ล็อกซ่อนโหมดแอดมิน</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector('#btn-close-sandbox-x').onclick = closeSandboxModal;
    modal.querySelector('#btn-sb-lock-admin-inline').onclick = () => {
      setAdminUnlocked(false);
    };
    modal.addEventListener('click', e => {
      if (e.target === modal) closeSandboxModal();
    });

    modal.querySelector('#btn-run-all-diagnostics').onclick = () => {
      runAllCardDiagnostics();
    };

    const dummyBtn = modal.querySelector('#btn-toggle-dummy-ai');
    dummyBtn.onclick = () => {
      dummyAIEnabled = !dummyAIEnabled;
      dummyBtn.classList.toggle('is-on', dummyAIEnabled);
      dummyBtn.textContent = `🛑 หุ่นซ้อม AI (ไม่เดินเอง): ${dummyAIEnabled ? 'เปิดอยู่ ✅' : 'ปิดอยู่ ❌'}`;
    };

    const catWrap = modal.querySelector('#bof-sb-cat-select');
    const catBtn = catWrap?.querySelector('.fx-select-btn');
    const catVal = catWrap?.querySelector('.fx-select-val');
    const catMenu = catWrap?.querySelector('.fx-select-menu');
    const closeCat = () => {
      if (!catWrap || !catBtn || !catMenu) return;
      catWrap.classList.remove('is-open');
      catBtn.setAttribute('aria-expanded', 'false');
      catMenu.hidden = true;
    };
    if (catBtn && catMenu) {
      catBtn.onclick = e => {
        e.stopPropagation();
        const opening = catMenu.hidden;
        catMenu.hidden = !opening;
        catWrap.classList.toggle('is-open', opening);
        catBtn.setAttribute('aria-expanded', String(opening));
      };
      modal.addEventListener('click', e => {
        if (!catWrap.contains(e.target)) closeCat();
      });
    }

    modal.querySelectorAll('[data-sb-tab]').forEach(tabBtn => {
      tabBtn.onclick = () => {
        selectedDeckFilter = tabBtn.getAttribute('data-sb-tab') || 'ALL';
        modal.querySelectorAll('[data-sb-tab]').forEach(b => b.classList.toggle('is-active', b === tabBtn));
        if (catVal) catVal.textContent = tabBtn.textContent;
        closeCat();
        renderSandboxCardDetails();
      };
    });

    const searchInput = modal.querySelector('#bof-sandbox-search');
    searchInput.oninput = () => {
      searchKeyword = searchInput.value.trim();
      renderSandboxCardDetails();
    };

    modal.querySelector('#btn-sb-setup-scenario').onclick = () => {
      setupScenarioForCard(selectedCardId);
    };

    modal.querySelectorAll('[data-sb-zone]').forEach(zBtn => {
      zBtn.onclick = () => {
        const zone = zBtn.getAttribute('data-sb-zone');
        spawnCardToZone(selectedCardId, zone);
      };
    });

    modal.querySelector('#btn-sb-force-ai-attack').onclick = () => {
      forceAIAttackPlayer('leader', null);
    };

    modal.querySelector('#btn-sb-reset-quotas').onclick = () => {
      resetQuotasAndSkills();
      closeSandboxModal();
    };

    modal.querySelector('#btn-sb-trigger-start').onclick = () => {
      if (!ensureSandboxMatchReady()) return;
      closeSandboxModal();
      executeStartPhase(gameState.player, () => renderGame());
    };

    modal.querySelector('#btn-sb-trigger-end').onclick = () => {
      if (!ensureSandboxMatchReady()) return;
      closeSandboxModal();
      executeEndPhaseCleanup(gameState.player);
      renderGame();
    };

    modal.querySelector('#btn-sb-hp-1').onclick = () => {
      if (!ensureSandboxMatchReady()) return;
      gameState.player.leader.hp = 1;
      setLog('🧪 [ห้องทดลอง] ตั้ง HP ลีดเดอร์ของเราเป็น 1 HP เรียบร้อย!');
      renderGame();
      closeSandboxModal();
    };

    modal.querySelector('#btn-sb-hp-full').onclick = () => {
      if (!ensureSandboxMatchReady()) return;
      gameState.player.leader.hp = 6;
      gameState.ai.leader.hp = 6;
      setLog('🧪 [ห้องทดลอง] ฟื้นฟู HP ลีดเดอร์ทั้งสองฝั่งเป็น 6/6 เรียบร้อย!');
      renderGame();
      closeSandboxModal();
    };

    modal.querySelector('#btn-sb-fill-dark').onclick = () => {
      if (!ensureSandboxMatchReady()) return;
      const p = gameState.player;
      p.darkDimension = [
        makeSandboxCard('DMS03'),
        ...Array.from({ length: 14 }, () => makeSandboxCard('DMS01'))
      ];
      setLog('🧪 [ห้องทดลอง] เติมการ์ดในมิติมืดของเราเป็น 15 ใบ (พร้อมดินแดนปีศาจ) เรียบร้อย!');
      renderGame();
      closeSandboxModal();
    };

    return modal;
  }

  function openSandboxModal(autoRunDiag = false) {
    if (!isAdminUnlocked()) return;
    const modal = ensureSandboxModal();
    syncDummyAIButtonUI();
    renderSandboxCardDetails();
    modal.style.display = 'flex';
    if (autoRunDiag) {
      runAllCardDiagnostics();
    }
  }

  function closeSandboxModal() {
    const modal = document.getElementById('bof-sandbox-modal');
    if (modal) modal.style.display = 'none';
  }

  function verifyAdminPasscode(rawInput) {
    const val = String(rawInput || '').trim().toLowerCase();
    return ADMIN_PASSCODES.includes(val);
  }

  function bindAdminAndSandboxEvents() {
    syncAdminSandboxVisibility();

    const openAuthBox = () => {
      if (isAdminUnlocked()) return;
      const authBox = document.getElementById('lobby-admin-auth-box');
      const passInput = document.getElementById('input-admin-passcode');
      if (authBox) {
        authBox.style.display = 'block';
        if (passInput) setTimeout(() => passInput.focus(), 50);
      }
    };

    const showAuthBtn = document.getElementById('btn-show-admin-passcode');
    if (showAuthBtn && !showAuthBtn._bofBound) {
      showAuthBtn._bofBound = true;
      showAuthBtn.addEventListener('click', (e) => {
        e.preventDefault();
        openAuthBox();
      });
    }

    // ทริกเกอร์เสริม: แตะหัวข้อ "ตั้งค่า" ในหน้าต่างตั้งค่าเพื่อเปิดช่องกรอกรหัสแอดมินได้เช่นกัน
    const settingsTitleEl = document.getElementById('lb-settings-title');
    if (settingsTitleEl && !settingsTitleEl._bofBound) {
      settingsTitleEl._bofBound = true;
      settingsTitleEl.addEventListener('click', () => {
        openAuthBox();
      });
    }

    // คีย์ลัดสำหรับแอดมินบน PC: กด Ctrl + Shift + D
    if (!window._bofAdminKeyBound) {
      window._bofAdminKeyBound = true;
      document.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
          e.preventDefault();
          if (isAdminUnlocked()) {
            openSandboxModal(false);
            return;
          }
          const entered = window.prompt('🔐 กรอกรหัสผ่านแอดมินเพื่อเปิดระบบทดสอบสกิลการ์ด:');
          if (entered !== null && verifyAdminPasscode(entered)) {
            setAdminUnlocked(true);
            openSandboxModal(false);
          } else if (entered !== null) {
            alert('❌ รหัสแอดมินไม่ถูกต้อง');
          }
        }
      });
    }

    const verifyBtn = document.getElementById('btn-verify-admin-passcode');
    const passInput = document.getElementById('input-admin-passcode');
    const feedbackEl = document.getElementById('admin-passcode-feedback');

    const handleVerifyClick = () => {
      const val = passInput ? passInput.value : '';
      if (verifyAdminPasscode(val)) {
        if (passInput) passInput.value = '';
        if (feedbackEl) feedbackEl.style.display = 'none';
        setAdminUnlocked(true);
      } else if (feedbackEl) {
        feedbackEl.textContent = '❌ รหัสแอดมินไม่ถูกต้อง';
        feedbackEl.style.display = 'block';
      }
    };

    if (verifyBtn && !verifyBtn._bofBound) {
      verifyBtn._bofBound = true;
      verifyBtn.addEventListener('click', handleVerifyClick);
    }
    if (passInput && !passInput._bofBound) {
      passInput._bofBound = true;
      passInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleVerifyClick();
        }
      });
    }

    const lockBtn = document.getElementById('btn-lobby-lock-admin');
    if (lockBtn && !lockBtn._bofBound) {
      lockBtn._bofBound = true;
      lockBtn.addEventListener('click', () => {
        setAdminUnlocked(false);
      });
    }

    const lobbyOpenBtn = document.getElementById('btn-lobby-open-sandbox');
    if (lobbyOpenBtn && !lobbyOpenBtn._bofBound) {
      lobbyOpenBtn._bofBound = true;
      lobbyOpenBtn.addEventListener('click', () => {
        if (!isAdminUnlocked()) return;
        dummyAIEnabled = true;
        ensureSandboxMatchReady();
        renderGame();
        openSandboxModal(false);
      });
    }
    const lobbyDiagBtn = document.getElementById('btn-lobby-run-diagnostics');
    if (lobbyDiagBtn && !lobbyDiagBtn._bofBound) {
      lobbyDiagBtn._bofBound = true;
      lobbyDiagBtn.addEventListener('click', () => {
        if (!isAdminUnlocked()) return;
        const settingsDialog = document.getElementById('lb-settings-dialog');
        if (settingsDialog && typeof settingsDialog.close === 'function' && settingsDialog.open) {
          settingsDialog.close();
        }
        openSandboxModal(true);
      });
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bindAdminAndSandboxEvents);
    } else {
      bindAdminAndSandboxEvents();
    }
  }

  window.BOFSandbox = {
    openModal: openSandboxModal,
    closeModal: closeSandboxModal,
    setupScenarioForCard,
    spawnCardToZone,
    runAllCardDiagnostics,
    forceAIAttackPlayer,
    resetQuotasAndSkills,
    isAdminUnlocked,
    setAdminUnlocked,
    isDummyAIEnabled: () => (isAdminUnlocked() && dummyAIEnabled) || (window.BOFTutorial && window.BOFTutorial.wantsDummyAI()),
    setDummyAIEnabled: (val) => {
      dummyAIEnabled = !!val;
      syncDummyAIButtonUI();
    }
  };
})();

/* ============================================================================
   หมวดที่ 13: ระบบสอนการเล่นแบบจับมือทำ (HAND-HOLDING TUTORIAL) & ซ้อมคอมโบทั้ง 6 เด็ค
   ============================================================================ */
(function initBOFTutorialAndComboGuide() {
  const DECK_COMBO_GUIDES = [
    {
      leaderId: 'L01',
      deckName: '⚡ เด็คจิต (มายฮีโร่ เดจิต)',
      overview: 'จุดเด่น: บุกทะลวงด้วยยูนิตเผ่าฮีโร่ ทำลายแผงหน้าของคู่แข่งพร้อมเร่งพลังโจมตีปิดเกม และมีไพ่ตายพลิกกระดานเมื่อเลือดเหลือ ≤ 2 HP',
      combos: [
        {
          id: 'jit_duo',
          title: '💥 คอมโบ 1: คู่หูฮีโร่ (โทโดโรจิตเก็บการ์ด + บาคุจิตระเบิดสนาม)',
          cards: ['M02', 'M01'],
          steps: [
            '1. คลิกที่ "โทโดโรจิต" บนสนาม → เลือกหัวข้อที่ 2 เพื่อนำ "บาคุจิต" จากนรกกลับขึ้นมือฟรี!',
            '2. อัญเชิญ "บาคุจิต" จากมือลงสนาม → เลือกทำลายมอนสเตอร์ของอีกฝ่าย 1 ใบทันที และบาคุจิตจะได้พลังโจมตี +1 (กลายเป็น Power 3) เพราะมีโทโดโรจิตอยู่คู่กัน!'
          ]
        },
        {
          id: 'jit_ende',
          title: '🦅 คอมโบ 2: ฮออ์กส์ฟีมเรียกเอ็นเดจิต + เร่งพลังคู่!',
          cards: ['M06', 'M05', 'L01'],
          steps: [
            '1. คลิกที่ "ฮออ์กส์ฟีม" บนสนาม → กดใช้สกิลลดพลังตัวเอง -2 เพื่อค้นหา "เอ็นเดจิต" จากกองการ์ดหรือนรกขึ้นมือ',
            '2. อัญเชิญ "เอ็นเดจิต" ลงสนาม แล้วคลิกที่เอ็นเดจิตเพื่อกดใช้สกิล → เอ็นเดจิตได้พลัง +2 (เป็น Power 4) และฮออ์กส์ฟีมได้พลัง +2 คืนกลับมาทันที!',
            '3. คลิกที่การ์ด Leader "มายฮีโร่ เดจิต" ของเราเพื่อบัฟพลังให้ยูนิตบนสนามเพิ่มอีก +1!'
          ]
        },
        {
          id: 'jit_allforjit',
          title: '👑 คอมโบ 3: ป้อมปราการพลิกนรก (ออลจิต & ออลฟอจิต)',
          cards: ['M03', 'M04'],
          steps: [
            '1. เมื่อเลือด Leader เราเหลือ ≤ 2 HP โดยมี "ออลจิต" บนมือ และ "ออลฟอจิต" อยู่ในนรก ให้กดปุ่มเปลี่ยนเฟสจนจบเทิร์นเพื่อให้ AI โจมตีเข้ามา',
            '2. ทันทีที่ AI โจมตีใส่ Leader เรา จะมีหน้าต่างให้เลือกปลุก "ออลฟอจิต" จากนรกลงมาระเบิดล้างมอนสเตอร์ทุกใบบนสนาม หรือส่ง "ออลจิต" จากมือลงมารับดาเมจแทน!'
          ]
        }
      ]
    },
    {
      leaderId: 'L02',
      deckName: '🌾 เด็คเหนือ (ขุนเหนือ)',
      overview: 'จุดเด่น: ดึง "ไพร่ชาวนาเหนือ" ขึ้นมือทุกเทิร์น ส่งสายลับไปยึดช่องสนามอีกฝ่าย และอัญเชิญ "จุติ" เรียกกองทัพทหารลงสนามรัวๆ',
      combos: [
        {
          id: 'nuea_spy',
          title: '🕵️ คอมโบ 1: ส่งสายลับยึดช่องสนาม + หมอไพร่เหนือวนการ์ด',
          cards: ['NM01', 'NM05', 'NS01'],
          steps: [
            '1. คลิกที่ "ไพร่ชาวนาเหนือ" บนมือ → เลือกหัวข้อที่ 1 (ทิ้งตัวเองลงนรก) เพื่อส่ง "สายลับไพร่เหนือ" จากกอง/นรกไปยึดช่องว่างบนสนามอีกฝ่าย!',
            '2. ร่ายเวท "หมอไพร่เหนือ" จากบนมือ → เลือกเก็บ "ไพร่ชาวนาเหนือ" จากนรกกลับขึ้นมือ',
            '3. คลิกที่ "ไพร่ชาวนาเหนือ" บนมืออีกครั้ง → เลือกหัวข้อที่ 2 เพื่อค้นหาการ์ด "ทหาร" จากกองขึ้นมือฟรี!'
          ]
        },
        {
          id: 'nuea_juti',
          title: '🔥 คอมโบ 2: อัญเชิญจุติ ทหารหลวงเหนือ เรียกพรรคพวกครบ 3 ช่อง!',
          cards: ['NM04', 'NM01', 'NM02'],
          steps: [
            '1. อัญเชิญ "ทหารเกณฑ์เหนือ" จากมือลงสนาม (ได้รับพลัง +1 เมื่อลงสนาม)',
            '2. คลิกที่ "ทหารหลวงเหนือ" บนมือ → เลือก "สั่งใช้จากบนมือ (อัญเชิญจุติ)" โดยทิ้งไพร่ชาวนาเหนือ 1 ใบ แล้วคลิกวางลงช่องว่างบนสนามเรา',
            '3. เพราะมีทหารเกณฑ์เหนืออยู่บนสนาม สกิลจุติของทหารหลวงจะทำงานต่อทันที → เลือกอัญเชิญการ์ด "ทหาร" จากกอง/นรกลงช่องที่ 3 ฟรี (ครบ 3 ใบรับออร่าขุนเหนือ +1 ยกแผง)!'
          ]
        },
        {
          id: 'nuea_army',
          title: '💣 คอมโบ 3: กองทัพ 3 ทหาร + ระเบิดปูพรม ครบ 3 เอฟเฟกต์!',
          cards: ['NM04', 'NM03', 'NM02', 'NS03'],
          steps: [
            '1. บนสนามมี "ทหารเกณฑ์เหนือ" และ "ทหารพรานเหนือ" อยู่แล้ว ให้อัญเชิญ "ทหารหลวงเหนือ" ลงช่องที่ 3 เพื่อรวมครบ 3 ทหาร!',
            '2. คลิกที่ "ทหารพรานเหนือ" บนสนามเพื่อกดใช้สกิล → คลิกเลือกบัฟพลังให้ยูนิตเรา +1 หรือลดพลังยูนิตศัตรู -1',
            '3. ร่ายเวท "ระเบิดปูพรม" บนมือ → แสดงผลครบทั้ง 3 ขั้น: ยูนิตเหนือทุกใบพลัง +1 + ทำลายยูนิตอีกฝ่าย 1 ใบ + ยูนิตเราทุกใบไม่ถูกทำลายจนเริ่มเทิร์นถัดไป!'
          ]
        }
      ]
    },
    {
      leaderId: 'L03',
      deckName: '⏳ เด็ควันสิ้นโลก',
      overview: 'จุดเด่น: ชุบยูนิตพลัง ≤ 2 จากนรกทุกต้นเทิร์น ประสานพลังคู่หู "โอนามิ + โรเซเลีย" เปิดท็อปโซเนบุบังคับจบเทิร์น และวิวัฒน์ร่าง "อนาคต"!',
      combos: [
        {
          id: 'doom_maya_lock',
          title: '🔮 คอมโบ 1: คู่หูโอนามิทิ้งซึรุรุ + มายอาเปิดท็อปโซเนบุบังคับจบเทิร์น!',
          cards: ['DM01', 'DM05', 'DM02', 'DM03'],
          steps: [
            '1. คลิกที่ "โอนามิ ผู้ทำลายโลก" บนสนาม → กดใช้สกิลโดยคลิกทิ้ง "ซึรุรุ" บนมือ (สกิลซึรุรุจะบังคับอีกฝ่ายทิ้งมือ 1 ใบทันที!) แล้วเลือกอัญเชิญ "โรเซเลีย" ลงสนาม',
            '2. คลิกที่ "โรเซเลีย" บนสนาม → กดใช้สกิลคู่หู (Rest โรเซเลียเพื่อจั่วการ์ดฟรี 1 ใบ)!',
            '3. กดเปลี่ยนเฟสจนจบเทิร์น เมื่อ AI โจมตีมา ให้เลือกเปิดใช้สกิล 1 เกมของ "มายอา" เพื่อเปิดท็อปกองเจอ "โซเนบุ" และบังคับจบเทิร์นของ AI ทันที!'
          ]
        },
        {
          id: 'doom_future',
          title: '🌌 คอมโบ 2: วิวัฒน์ร่างอนาคต & ดึงร่างต้นกลับเมื่อจบเทิร์น',
          cards: ['DM07', 'DM13', 'DM04', 'DM10'],
          steps: [
            '1. คลิกที่การ์ดอนาคต "ยอดนักดาบ แอชชี่ล่า" บนมือ → เลือกอัญเชิญร่างอนาคต แล้วคลิกที่ร่างต้น "แอชชี่ล่า" บนสนามเพื่อส่งไปมิติมืดและลดพลังศัตรูทุกใบ -1!',
            '2. กดปุ่มเปลี่ยนเฟสไปสู่ Battle Phase แล้วกดจบเทิร์น → ร่างอนาคตจะลงนรกและดึงร่างต้น "แอชชี่ล่า" จากมิติมืดกลับลงสนามในสถานะ Stand อัตโนมัติ!'
          ]
        },
        {
          id: 'doom_emi',
          title: '⚡ คอมโบ 3: เอมิ + เดบิรุน ทิ้งมือ 3 ใบลุกขึ้น Stand ตีเบิ้ล!',
          cards: ['DS01', 'DM04', 'DM08'],
          steps: [
            '1. ร่ายเวท "เบิกเนตรแห่งแสง" จากบนมือ (เมื่อมีนรก ≥ 5 ใบจะได้จั่ว 2 ใบ!) แล้วคลิกเลือกบัฟพลังให้ "เอมิ" บนสนาม +1',
            '2. กดปุ่มเข้าสู่ Battle Phase แล้วสั่ง "เอมิ" โจมตีใส่ Leader ของอีกฝ่าย 1 ครั้ง',
            '3. คลิกที่ "เอมิ" ที่กำลังนอน Rest อยู่บนสนาม → กดยืนยันทิ้งการ์ดบนมือ 3 ใบเพื่อลุกขึ้น Stand แล้วสั่งโจมตีซ้ำอีกครั้ง!'
          ]
        }
      ]
    },
    {
      leaderId: 'L04',
      deckName: '🦖 เด็คไดโน (ศูนย์วิจัยไดโน)',
      overview: 'จุดเด่น: โม่การ์ดลงนรกเพื่อเร่งพลังให้สไปโนซอรัส และส่ง "ทีเร็กซ์ + เวโลซิแรปเตอร์" ไปมิติมืดเพื่อผสานร่าง "ไฮบริดไดโน" ตีเบิ้ล!',
      combos: [
        {
          id: 'dino_mill',
          title: '🦴 คอมโบ 1: พเทอราโนดอนโม่กองเร่งพลังสไปโนซอรัส + แรปเตอร์บัฟ +2',
          cards: ['DN04', 'L04', 'DN05', 'DN02'],
          steps: [
            '1. คลิกที่ "พเทอราโนดอน" บนสนาม → กดใช้สกิลโม่การ์ด 2 ใบลงนรกแล้วจั่ว 1 ใบ (ทำให้การ์ดในนรกเพิ่มและ "สไปโนซอรัส" ได้พลังโจมตีเพิ่มขึ้นทันที!)',
            '2. คลิกที่การ์ด Leader "ศูนย์วิจัยไดโน" ของเรา → เลือกเก็บการ์ดไดโนจากนรกกลับขึ้นมือ 1 ใบฟรี!',
            '3. คลิกที่ "เวโลซิแรปเตอร์" บนสนามเพื่อ Rest ตัวเอง → แล้วคลิกเลือกบัฟพลังให้ "สไปโนซอรัส" +2 จนจบเทิร์น!'
          ]
        },
        {
          id: 'dino_hybrid',
          title: '🦖 คอมโบ 2: ผสานร่างไฮบริด "อินโดมินัสเร็กซ์" ตีตายแล้วลุกขึ้นตีซ้ำ!',
          cards: ['DN01', 'DN02', 'DN06'],
          steps: [
            '1. คลิกที่ "ไฮบริด — อินโดมินัสเร็กซ์" บนมือ (ขอบเรืองแสงสีเขียว) → กดยืนยันส่งวัตถุดิบ "ทีเร็กซ์" และ "เวโลซิแรปเตอร์" ไปมิติมืดเพื่ออัญเชิญลงสนาม!',
            '2. กดปุ่มเข้าสู่ Battle Phase แล้วสั่ง "อินโดมินัสเร็กซ์" โจมตีทำลายมอนสเตอร์บนสนามของอีกฝ่าย',
            '3. เมื่อทำลายมอนสเตอร์สำเร็จ อินโดมินัสเร็กซ์จะลุกขึ้น Stand อัตโนมัติ → สั่งโจมตีซ้ำใส่ Leader อีกฝ่ายเพื่อปิดเกมได้เลย!'
          ]
        }
      ]
    },
    {
      leaderId: 'L05',
      deckName: '😈 เด็คปีศาจ',
      overview: 'จุดเด่น: เปิดเกมด้วย "ดินแดนปีศาจ" ในมิติมืด ใช้ "สัญญาปีศาจ" บัฟพลังปีศาจทุกตัว +1 และสะสมมิติมืดครบ 15 ใบเพื่อชนะเกมทันที!',
      combos: [
        {
          id: 'demon_dark_engine',
          title: '🌌 คอมโบ 1: แอสโมดิวส์ส่งสัญญาปีศาจเข้ามิติมืด + เบลเฟกอร์ดูดกองชนะเกม!',
          cards: ['DMM05', 'DMS01', 'DMM07', 'DMS03'],
          steps: [
            '1. อัญเชิญ "แอสโมดิวส์ บาปราคะ" จากมือลงสนาม → สกิลเปิดท็อป 3 ใบจะทำงาน ให้เลือก "สัญญาปีศาจ" เพื่อส่งเข้ามิติมืดทันที (ปีศาจทุกตัวบนสนามพลัง +1 ถาวร)!',
            '2. กดปุ่มเข้าสู่ Battle Phase แล้วสั่ง "เบลเฟกอร์ บาปเกียจคร้าน" โจมตีใส่ Leader อีกฝ่าย → สกิลออโต้ของเบลเฟกอร์จะดูดการ์ดใบบนสุดของทั้ง 2 ฝั่งเข้ามิติมืด จนครบ 15 ใบและชนะเกมด้วย "ดินแดนปีศาจ" ทันที!'
          ]
        },
        {
          id: 'demon_satan_win',
          title: '🔥 คอมโบ 2: ซาตาน บาปโทสะ ระเบิดสนามล้างบาง & ทำลายมือคู่แข่ง!',
          cards: ['DMM04', 'DMM06'],
          steps: [
            '1. เมื่อ Leader เราเหลือ 1 HP และมีการ์ดบนมือครบ 5 ใบ ให้คลิกที่ "ซาตาน บาปโทสะ" บนสนาม → กดใช้สกิล [1 เกม] ทิ้งมือ 5 ใบเพื่อทำลายการ์ดใบอื่นบนสนามทั้งหมด และบังคับอีกฝ่ายทิ้งมือ 3 ใบ!',
            '2. กดปุ่มเข้าสู่ Battle Phase แล้วสั่ง "ซาตาน บาปโทสะ" โจมตีใส่ Leader อีกฝ่ายเพื่อคว้าชัยชนะ!'
          ]
        }
      ]
    },
    {
      leaderId: 'L06',
      deckName: '🤪 เด็คโอ๊ต (ไอโอ๊ตบ้าทุกสิ่ง)',
      overview: 'จุดเด่น: จัดเรียงการ์ดใบบนสุดของกองทุกเทิร์น ใช้ "ไอแบงค์บ้าเกม" เปิดท็อปกองคอลพรรคพวกลงสนามพร้อมเกราะอมตะ และรวมแก๊ง 3 ช่าปลดล็อกคอมโบ "ไออาร์มบ้าการ์ดเกม"!',
      combos: [
        {
          id: 'oat_topdeck_bank',
          title: '🎮 คอมโบ 1: เรียงท็อปกอง + ไอแบงค์บ้าเกม เปิดคอลไอโอ๊ตติดเกราะอมตะ!',
          cards: ['L06', 'OM02', 'OM01'],
          steps: [
            '1. เมื่อเริ่มเทิร์น สกิลออโต้ของ "ไอโอ๊ตบ้าทุกสิ่ง" จะเปิดการ์ด 2 ใบบนสุดของกอง → กดเลือกหยิบเวทมนตร์ขึ้นมือ แล้วเลือก "วางไว้บนสุดของกองการ์ด" เพื่อให้ "ไอโอ๊ตบ้าการ์ตูน" อยู่ใบบนสุด!',
            '2. อัญเชิญ "ไอแบงค์บ้าเกม" จากมือลงสนาม → เลือกคอล "ไอโอ๊ตบ้าการ์ตูน" ลงสนามฟรี พร้อมรับพลังโจมตี +2 และเกราะอมตะไม่ถูกทำลายเทิร์นละ 1 ครั้ง!'
          ]
        },
        {
          id: 'oat_arm_triple',
          title: '🃏 คอมโบ 2: โอ๊ต + จิต ปลดล็อกไออาร์ม แล้วไอจิตลดพลังศัตรูทั้งแผง!',
          cards: ['OM01', 'OM03', 'OM04', 'OM03'],
          steps: [
            '1. บนสนามมี "ไอโอ๊ตบ้าการ์ตูน" + "ไอจิตบ้ากาม" และเว้นช่องว่างไว้ 1 ช่อง → ลง "ไออาร์มบ้าการ์ดเกม" ในช่องว่าง (สนาม 3 ช่องจึงปลดได้ 2 ใน 3 ผล)',
            '2. ผล 1 (มีไอโอ๊ต): เลือกเก็บการ์ดจากนรกขึ้นมือ 1 ใบ · ผล 3 (มีไอจิต): ศัตรูทุกใบพลัง -1 และสกิลไอจิตบ้ากามอัปเกรดเป็นลดพลังทุกใบ',
            '3. ลง "ไอจิตบ้ากาม" ใบที่ 2 วางทับใบเดิม → สกิลที่อัปเกรดแล้วลดพลังศัตรูทุกใบอีก -1!'
          ]
        },
        {
          id: 'oat_nuea_clip',
          title: '📹 คอมโบ 3: ไอเหนือผู้มีคลิปแปลก ค้นหาเวท & ร่ายเวทเบิ้ล 2 ใบในเทิร์นเดียว!',
          cards: ['OM05', 'OS02', 'OS01'],
          steps: [
            '1. อัญเชิญ "ไอเหนือผู้มีคลิปแปลก" จากมือลงสนาม → ดูการ์ด 3 ใบบนสุดของกองและเลือกหยิบการ์ดเวทมนตร์ขึ้นมือ 1 ใบฟรี!',
            '2. คลิกที่ "ไอเหนือผู้มีคลิปแปลก" บนสนามเพื่อกดใช้สกิล → คลิกเลือกการ์ดเวท "สงครามความบ้า" บนมือเพื่อร่ายฟรีโดยไม่เสียโควต้า Normal Spell (ดึงโอ๊ต+แบงค์ขึ้นมือ)!',
            '3. เนื่องจากโควต้า Normal Spell ยังเหลือ 0/1 ให้คลิกร่ายเวท "ท่าไม้ตาย(มั้ง)" จากบนมือต่อได้อีกใบ (ทิ้งมือ 3 ใบ ทำลายมอนสเตอร์อีกฝ่ายทั้งหมด)!'
          ]
        }
      ]
    },
    {
      leaderId: 'L07',
      deckName: '🎀 เด็คมาโดกะ',
      overview: 'จุดเด่น: พลังแห่งมิตรภาพของสาวน้อยเวทมนตร์ ใช้โทโมเอะ มามิ เสกเบเบ้ลงสนามพร้อมจั่วการ์ด และปลดล็อกอาคุมะ โฮมุระ บุกจู่โจมฉับพลันเมื่อโจมตีสะสมครบ 2–3 ครั้ง!',
      combos: [
        {
          id: 'madoka_mami_bebe',
          title: '🎀 คอมโบ 1: โทโมเอะ มามิ เสกเบเบ้ + จั่วการ์ด & ซายากะทำลายยูนิตศัตรู!',
          cards: ['MD01', 'MD06', 'MD02'],
          steps: [
            '1. อัญเชิญ "โทโมเอะ มามิ" จากมือลงสนาม -> คลิกที่มามิบนสนามเพื่อใช้สกิล โดยทิ้งการ์ดบนมือ 1 ใบเพื่ออัญเชิญ "เบเบ้" จากกองลงสนามฟรี!',
            '2. เมื่อเบเบ้ลงสนามด้วยสกิล สกิลเบเบ้จะทำงานจั่วการ์ด 1 ใบฟรีทันที และมามิได้รับพลังโจมตี +1 (เป็น Power 3)!',
            '3. อัญเชิญ "มิกิ ซายากะ" ลงสนาม -> สกิลเมื่อลงสนามจะทำลายมอนสเตอร์ของอีกฝ่าย 1 ใบทันที!'
          ]
        },
        {
          id: 'madoka_akuma_homura',
          title: '🖤 คอมโบ 2: อาคุมะ โฮมุระ จู่โจมฉับพลัน ล้างสนาม & ปิดเกม!',
          cards: ['MD05', 'MD03', 'MD08'],
          steps: [
            '1. กดปุ่มเปลี่ยนเฟสเข้าสู่ Battle Phase แล้วสั่งมอนสเตอร์บนสนามเราโจมตีสะสมครบ 2 ครั้งในเทิร์นนี้',
            '2. เมื่อโจมตีครบ 2 ครั้ง "อาคุมะ โฮมุระ" บนมือจะเรืองแสงสีม่วง -> คลิกที่อาคุมะ โฮมุระบนมือ แล้วเลือกส่งมอนสเตอร์เราลงนรก 1 ใบเพื่ออัญเชิญลงสนาม พร้อมเลือกทำลายการ์ดอีกฝ่าย 1 ใบ!',
            '3. สั่ง "อาคุมะ โฮมุระ" พลัง 3 โจมตีใส่ Leader ของอีกฝ่ายเพื่อคว้าชัยชนะ!'
          ]
        }
      ]
    },
    {
      leaderId: 'L08',
      deckName: '🚂 เด็ครางดาว (รถไฟสายอวกาศ)',
      overview: 'จุดเด่น: บุกทะลวงด้วย Dan Heng จ้าวทรนงที่สแตร์นตัวเอง คุ้มกันยูนิตเราไม่ให้ถูกทำลายด้วยสกิล พร้อมเกราะอมตะจาก March 7th ทริกเกอร์การทิ้งการ์ดมือเพื่อสร้างความได้เปรียบ และ Sunday บัฟพลังต่อเนื่องจากในนรก!',
      combos: [
        {
          id: 'rangdao_sunday_himeko',
          title: '🕊️ คอมโบ 1: ทริกเกอร์ทิ้ง SUNDAY คืนชีพยูนิต & ฮิเมโกะทำลายยูนิตศัตรู!',
          cards: ['RD05', 'RD07', 'RD01'],
          steps: [
            '1. มี "HIMEKO" บนสนาม และมี "SUNDAY" บนมือ',
            '2. คลิกที่ "HIMEKO" บนสนามเพื่อใช้สกิล → เลือกทิ้ง "SUNDAY" บนมือ 1 ใบเพื่อทำลายยูนิตฝั่งตรงข้าม 1 ใบ',
            '3. เมื่อ Sunday ถูกทิ้งลงนรก สกิลออโต้จะทำงานทันที! → เลือกนำยูนิตจากนรก 1 ใบกลับขึ้นมือ ทำให้ไม่เสียเปรียบจำนวนการ์ด',
            '4. และขณะที่ Sunday อยู่ในนรก สกิลต่อเนื่องจะมอบพลังโจมตี +1 ให้ยูนิตบนสนามฝั่งเราทุกใบตลอดเวลา!'
          ]
        },
        {
          id: 'rangdao_danheng_protection',
          title: '🛡️ คอมโบ 2: เกราะมาร์ช เซเว่นท์ + DAN HENG จ้าวทรนง ป้องกันสนามยกแผง!',
          cards: ['RD02', 'RD04'],
          steps: [
            '1. อัญเชิญ "DAN HENG จ้าวทรนงคงปฐพี" ลงสนาม → ยูนิตทุกใบฝั่งเราจะไม่ถูกทำลายจากความสามารถการ์ด',
            '2. คลิกใช้สกิลของ "MARCH 7TH" บนสนาม → เลือกมอบเกราะไม่ถูกทำลายจากการต่อสู้ 1 ครั้งให้ DAN HENG',
            '3. เข้าสู่ Battle Phase สั่ง DAN HENG โจมตี → ยูนิตจะเข้าสู่สภาพเรสต์ (Rest)',
            '4. เมื่อจบเทิร์นเรา สกิลออโต้จะทำงานอัตโนมัติ สแตร์น (Stand) DAN HENG ขึ้นมาพร้อมตั้งรับในเทิร์นคู่แข่ง!'
          ]
        },
        {
          id: 'rangdao_pompom_express',
          title: '☕ คอมโบ 3: POM POM ป้องกันฉุกเฉิน & ฮิเมโกะเร่งพลังโจมตีร่ายเวท!',
          cards: ['RD10', 'RD05', 'RD09'],
          steps: [
            '1. เมื่อคู่แข่งประกาศโจมตี ให้กดร่ายเวทรีแอค "POM POM" จากบนมือ → ทิ้งการ์ดเผ่ารางดาว 1 ใบเพื่อยกเลิกการโจมตีนั้น และฟื้นฟู HP ลีดเดอร์เรา +1!',
            '2. เมื่อเข้าเทิร์นเรา ร่ายเวทมนตร์ "ASTRAL EXPRESS" → สกิลของ HIMEKO จะเพิ่มพลังโจมตีตัวเอง +2 ทันที และผลของเวทเพิ่มพลังยูนิตรางดาวอีก +1 (รวม Power 5)',
            '3. เข้าสู่ Battle Phase สั่ง HIMEKO โจมตีปิดเกมคว้าชัยชนะอย่างเด็ดขาด!'
          ]
        },
        {
          id: 'rangdao_sparkcon_fusion',
          title: '⚡ คอมโบ 4: สปาร์กซี่คอน ผสานร่างไร้เทียมทาน ขัดขวางสกิล & ฮิบานะบุกสังหาร!',
          cards: ['BT02_04', 'BT02_08', 'RD05'],
          steps: [
            '1. ผสานร่างอัญเชิญ "สปาร์กซี่คอน" ลงสนาม → ได้รับความสามารถต่อเนื่องไม่รับผลของความสามารถการ์ดฝั่งตรงข้าม!',
            '2. เมื่อฝ่ายตรงข้ามสั่งใช้งานการ์ดหรือความสามารถ สกิลออโต้ของสปาร์กซี่คอนจะขัดขวางและทำลายการ์ดนั้นทันที (1 ครั้ง/เทิร์น)!',
            '3. ร่ายเวท "มีดสั้นฮิบานะ" แล้วสั่งยูนิตโจมตี → หลังการโจมตีจบ สามารถทิ้งการ์ดบนมือ 1 ใบเพื่อทำลายยูนิตของศัตรู 1 ใบทันที!'
          ]
        }
      ]
    },
    {
      leaderId: 'L09',
      deckName: '💀 เด็คคิลเลอร์ (ENTITY)',
      overview: 'จุดเด่น: โจมตีกัดกินพลังชีวิต บดขยี้มอนสเตอร์และกองการ์ดของคู่แข่ง อัญเชิญฆาตกรชุบชีวิตขึ้นมาจากขุมนรกเมื่อลีดเดอร์เสีย HP (Xenomorph, Slasher, Executioner), สังหารกวาดล้างสนามด้วย The Blight และอัญเชิญสูงสุด PROJECT UROBOROS-NE ตีเบิ้ล 2 ครั้ง!',
      combos: [
        {
          id: 'killer_xeno_slasher',
          title: '👽 คอมโบ 1: ฝันร้ายคืนชีพ THE XENOMORPH & THE SLASHER บั่นทอน HP!',
          cards: ['KL07', 'KL02', 'KL12', 'L09'],
          steps: [
            '1. มี "THE SLASHER" บนสนาม และมี "THE XENOMORPH" ในนรก',
            '2. เมื่อจบเทิร์นเราและคู่ต่อสู้สั่งโจมตีลีดเดอร์เราจนเสีย HP (เลือก "ไม่ขัดขวาง" ในหน้าต่างป้องกัน)',
            '3. สกิลสั่งใช้งานจากนรกของ THE XENOMORPH จะทำงานทันที → คลิกอัญเชิญลงสู่สนาม และทิ้งการ์ดบนมือ 1 ใบเพื่อฟื้นฟูเลือดลีดเดอร์เรา +1 HP!',
            '4. เข้าเทิร์นเรา ร่ายเวท "OMNIPRESENT EVIL" สั่งให้อีกฝ่ายจั่ว 2 ใบและเสีย 1 HP → ทริกเกอร์สกิลของ THE SLASHER ยิงซ้ำอีก 1 HP (รวมเป็น 2 HP) พร้อมสั่งโจมตีปิดเกม!'
          ]
        },
        {
          id: 'killer_blight_trapper',
          title: '☣️ คอมโบ 2: THE BLIGHT สังหารต่อเนื่อง & ชุบ THE TRAPPER ฟรีลงสนาม!',
          cards: ['KL05', 'KL04', 'BT02_15'],
          steps: [
            '1. สั่ง "THE BLIGHT" โจมตีทำลายยูนิตฝ่ายตรงข้ามในการต่อสู้',
            '2. เมื่อทำลายสำเร็จ สกิลออโต้ของ The Blight จะทำงาน → เลือกทิ้ง "THE TRAPPER" บนมือ 1 ใบ เพื่อทำลายยูนิตอีกฝ่ายที่พลัง ≤ The Blight เพิ่มอีก 1 ใบทันที!',
            '3. เมื่อ The Trapper ถูกทิ้งลงนรก สกิลออโต้จะทำงานทันที → เลือกอัญเชิญ The Trapper ลงสู่สนามฟรีทันที (ได้ทั้งทำลายศัตรูเพิ่ม และได้ยูนิตลงสนามฟรี)!',
            '4. มีเวทมนตร์รีแอค "UNBODIED FLESH" คอยคุ้มกันบนมือ เมื่อคู่ต่อสู้สั่งร่ายการ์ดเวทมนตร์ ป๊อปอัปจะเด้งขึ้นมาให้กดยกเลิกความสามารถเวทมนตร์นั้นทันที!'
          ]
        },
        {
          id: 'killer_uroboros_nemesis',
          title: '🧬 คอมโบ 3: มิติมืดสังหาร ปลุก PROJECT UROBOROS-NE ตีเบิ้ล 2 ครั้ง!',
          cards: ['BT02_11', 'BT02_12', 'BT02_13'],
          steps: [
            '1. มี "THE MASTERMIND" และ "THE NEMESIS" ในนรก และมี "THE PROJECT UROBOROS-NE" อยู่บนมือ',
            '2. คลิกที่ UROBOROS-NE บนมือ → สั่งใช้งานนำ Mastermind และ Nemesis จากนรกเข้าสู่มิติมืดเพื่ออัญเชิญ UROBOROS-NE ลงสู่สนาม!',
            '3. สกิลเมื่อลงสนามทำงาน → ทิ้งการ์ดบนมือ 1 ใบเพื่อฟื้นฟูเลือดลีดเดอร์เรา +3 HP!',
            '4. ในมิติมืด Mastermind บัฟพลังให้ UROBOROS-NE +1 (เป็น Power 4) และ Nemesis คุ้มกันไม่รับผลสกิลศัตรู พร้อมสกิลต่อเนื่องสั่งโจมตีได้ถึง 2 ครั้งในเทิร์นเดียว!'
          ]
        }
      ]
    }
  ];

  let selectedComboLeaderId = 'L01';

  // สถานะของระบบจับมือสอน (Guided Session)
  let guidedSession = null; // { mode: 'tutorial'|'combo', id: string, title: string, stepIndex: number, steps: Array }

  let makeCardSeq = 0;
  function makeCard(cid) {
    const tpl = CARD_DATABASE.find(c => c.id === cid);
    // uid ต้องไม่ซ้ำ (ไฮบริด/ซาตาน/แอสโมดิวส์ ฯลฯ หาการ์ดด้วย uid) · ไม่มี "_" = เจ้าของตามโซนที่อยู่
    return tpl ? createCardInstance(tpl, `TUT-${cid}-${++makeCardSeq}`) : null;
  }

  function clearGuidedHighlights() {
    document.querySelectorAll('.bof-guided-highlight').forEach(el => {
      el.classList.remove('bof-guided-highlight');
    });
    document.querySelectorAll('.bof-guided-pointer-badge').forEach(el => {
      el.remove();
    });
  }

  // ไอคอนนิ้วแตะ (เส้นแบบ lucide "pointer") ใช้ชี้การ์ด/ช่อง/Leader แทนป้ายข้อความที่บังรูปการ์ด
  const GUIDE_TAP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 14a8 8 0 0 1-8 8"/><path d="M18 11v-1a2 2 0 0 0-4 0"/><path d="M14 10V9a2 2 0 0 0-4 0v1"/><path d="M10 9.5V4a2 2 0 0 0-4 0v10"/><path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>';

  function attachGuidedPointer(targetEl, labelText, placeInside = false) {
    if (!targetEl) return;
    targetEl.classList.add('bof-guided-highlight');
    const badge = document.createElement('div');
    badge.className = 'bof-guided-pointer-badge';
    if (targetEl.tagName === 'BUTTON') {
      // ปุ่ม: ป้ายข้อความ · 'chip' = เกาะขอบบนขวาของปุ่มตัวเลือก ไม่ทับข้อความปุ่ม
      badge.textContent = labelText || '👆 กดตรงนี้!';
      if (placeInside === 'chip') badge.classList.add('is-chip');
    } else {
      // การ์ด/ช่อง/Leader: ไอคอนนิ้วแตะ + วงคลื่น (คำอธิบายเต็มอยู่ในแถบโค้ช) · inside = การ์ดบนมือที่ขอบบนถูกตัด
      badge.classList.add('is-icon');
      if (placeInside) badge.classList.add('is-inside');
      badge.setAttribute('role', 'img');
      badge.setAttribute('aria-label', labelText || 'กดตรงนี้');
      badge.innerHTML = GUIDE_TAP_ICON;
    }
    targetEl.appendChild(badge);
    // แจ้ง js/tutorial-coach.js ให้หลบเป้าทันที (ไม่ต้องรอรอบตรวจ)
    document.dispatchEvent(new CustomEvent('bof:guide-target'));
  }

  // หาปุ่มในหน้าต่างตัวเลือกที่ต้องกด: เทียบคำสำคัญตามลำดับ ถ้าไม่เจอให้เลือกปุ่มแรกที่ไม่ใช่ "ยกเลิก/ไม่ใช้/ดูรายละเอียด"
  function findGuidedChoiceButton(step) {
    const isSkipLabel = (t) => {
      if (!t) return false;
      const s = t.trim();
      return s.includes('❌') || s.includes('🔍') || s.includes('ยกเลิก') || s.includes('ข้าม') || s.startsWith('ไม่');
    };
    const btns = Array.from(document.querySelectorAll('#custom-choice-modal #choice-modal-buttons button'))
      .filter(b => !b.disabled);
    if (btns.length === 0) return null;
    if (step && typeof step.choiceOptionIndex === 'number' && btns[step.choiceOptionIndex]) {
      return btns[step.choiceOptionIndex];
    }
    const keywords = (step && Array.isArray(step.choiceKeywords)) ? step.choiceKeywords : [];
    for (const kw of keywords) {
      const hit = btns.find(b => !isSkipLabel(b.textContent || '') && (b.textContent || '').includes(kw));
      if (hit) return hit;
    }
    return btns.find(b => !isSkipLabel(b.textContent || '')) || btns[0];
  }

  function getHandCardElementByCardId(cardId) {
    if (!gameState.player || !Array.isArray(gameState.player.hand)) return null;
    const handCards = document.querySelectorAll('#player-hand .card');
    for (let i = 0; i < gameState.player.hand.length; i++) {
      const c = gameState.player.hand[i];
      if (c && (!cardId || c.id === cardId) && handCards[i]) {
        return handCards[i];
      }
    }
    return null;
  }

  function getBoardSlotElement(isPlayerBoard, predicateOrSlotIdx) {
    const boardId = isPlayerBoard ? 'player-board' : 'ai-board';
    const slots = document.querySelectorAll(`#${boardId} .slot`);
    const contestant = isPlayerBoard ? gameState.player : gameState.ai;
    if (!contestant || !slots.length) return null;

    if (typeof predicateOrSlotIdx === 'number') {
      return slots[predicateOrSlotIdx] || null;
    }
    for (let i = 0; i < 3; i++) {
      if (predicateOrSlotIdx(contestant.board[i], i) && slots[i]) {
        return slots[i];
      }
    }
    return null;
  }

  function updateGuidedVisualPointer() {
    clearGuidedHighlights();
    if (!guidedSession || !gameState.player || gameState.gameOver) return;

    const step = guidedSession.steps[guidedSession.stepIndex];
    if (!step) return;

    // 1. หากหน้าต่าง Choice Modal เปิดอยู่ ให้ชี้ไปที่ปุ่มตัวเลือกที่ต้องกดทันที
    if (isChoiceModalOpen()) {
      const confirmBtn = document.getElementById('um-card-confirm-btn');
      if (confirmBtn && !confirmBtn.disabled && confirmBtn.offsetParent !== null) {
        attachGuidedPointer(confirmBtn, '👆 คลิกยืนยันตรงนี้!');
        return;
      }
      const targetBtn = findGuidedChoiceButton(step);
      if (targetBtn) {
        // ปุ่มที่ choice-ui แปลงเป็นรูปการ์ดถูกซ่อน: ชี้ที่รูปการ์ดแทน
        const isCardGrid = !!targetBtn._umItem;
        const modalTitle = document.getElementById('choice-modal-title')?.textContent || '';
        let pointerText = step.choicePointerText || '👆 คลิกเลือกหัวข้อนี้!';
        if (isCardGrid) {
          pointerText = modalTitle.includes('ทิ้ง')
            ? '👆 คลิกเลือกการ์ดใบนี้เพื่อทิ้ง!'
            : '👆 คลิกเลือกการ์ดใบนี้!';
        }
        attachGuidedPointer(targetBtn._umItem || targetBtn, pointerText, isCardGrid ? true : 'chip');
      }
      return;
    }

    // 2. หากหน้าต่าง Intercept Modal เปิดอยู่
    const interceptModal = document.getElementById('intercept-modal');
    if (interceptModal && interceptModal.style.display !== 'none') {
      const firstCard = interceptModal.querySelector('#intercept-card-list .card');
      if (firstCard) {
        attachGuidedPointer(firstCard, '👆 คลิกเลือกยูนิตใบนี้เพื่อบัง!');
      }
      return;
    }

    // 3. หากระบบกำลังรอให้ผู้เล่นคลิกเลือกเป้าหมาย (pendingAction)
    if (gameState.pendingAction) {
      const pa = gameState.pendingAction;
      if (pa.targetZone === 'PLAYER_HAND') {
        const handCards = document.querySelectorAll('#player-hand .card');
        let targetEl = null;
        if (step.pendingHandCardId) {
          const idx = gameState.player.hand.findIndex(c => c && c.id === step.pendingHandCardId && c.uid !== pa.excludeHandUid);
          if (idx !== -1 && handCards[idx]) targetEl = handCards[idx];
        }
        if (!targetEl) {
          const idx = gameState.player.hand.findIndex(c => c && c.uid !== pa.excludeHandUid);
          if (idx !== -1 && handCards[idx]) targetEl = handCards[idx];
        }
        attachGuidedPointer(targetEl, step.pendingPointerText || '👆 คลิกเลือกการ์ดใบนี้บนมือ!', true);
        return;
      }
      if (pa.targetZone === 'PLAYER_BOARD' || pa.targetZone === 'ANY_BOARD') {
        const slotEl = getBoardSlotElement(true, (m) => {
          if (!m) return false;
          if (step.pendingBoardCardId) return m.id === step.pendingBoardCardId;
          if (step.cardId && m.id === step.cardId) return false;
          if (pa.filterTribe && !hasCardTribe(m, pa.filterTribe)) return false;
          if (pa.filterName && !hasCardName(m, pa.filterName)) return false;
          return true;
        }) || (step.pendingBoardCardId ? null : getBoardSlotElement(true, (m) => m !== null));
        attachGuidedPointer(slotEl, step.pendingPointerText || '👆 คลิกเลือกยูนิตใบนี้บนสนาม!');
        return;
      }
      if (pa.targetZone === 'OPPONENT_BOARD') {
        const slotEl = getBoardSlotElement(false, (m) => m !== null && m.id !== 'NM05') || getBoardSlotElement(false, (m) => m !== null);
        attachGuidedPointer(slotEl, step.pendingPointerText || '👆 คลิกเลือกเป้าหมายของอีกฝ่ายใบนี้!');
        return;
      }
      if (pa.type === 'JUTI_SELECT_SLOT' || pa.type === 'CALL_FROM_EFFECT_SELECT_SLOT') {
        const slotEl = getBoardSlotElement(true, (m) => m === null) || getBoardSlotElement(true, 0);
        attachGuidedPointer(slotEl, '👆 คลิกวางลงช่องว่างตรงนี้!');
        return;
      }
      return;
    }

    // ระหว่างเทิร์นของ AI ไม่ต้องชี้อะไร (รอให้ AI โจมตีเข้ามาแล้วค่อยชี้ปุ่มในหน้าต่างตอบโต้)
    if (gameState.activeTurn !== 'player') return;

    // 4. ชี้เป้าตามประเภทคำสั่งของสเต็ปปัจจุบัน
    if (step.action === 'SUMMON_HAND' || step.action === 'CLICK_HAND') {
      const selectedCard = (gameState.selectedHandIndex !== null && gameState.player.hand[gameState.selectedHandIndex])
        ? gameState.player.hand[gameState.selectedHandIndex]
        : null;
      if (selectedCard && (!step.cardId || selectedCard.id === step.cardId)) {
        // เลือกการ์ดบนมือแล้ว (ผ่านหน้าต่างยืนยันแล้ว) -> ชี้ช่องบนสนามที่ต้องวาง
        const slotEl = typeof step.targetSlot === 'number'
          ? getBoardSlotElement(true, step.targetSlot)
          : (getBoardSlotElement(true, (m) => m === null) || getBoardSlotElement(true, 0));
        attachGuidedPointer(slotEl, step.slotPointerText || '👆 2. คลิกวางลงช่องนี้บนสนาม!');
      } else {
        const handEl = getHandCardElementByCardId(step.cardId);
        attachGuidedPointer(handEl, step.pointerText || '👆 คลิกเลือกการ์ดใบนี้บนมือ', true);
      }
      return;
    }

    if (step.action === 'CLICK_LEADER') {
      const leaderBox = document.getElementById('player-leader-box');
      attachGuidedPointer(leaderBox, step.pointerText || '👆 คลิกที่ Leader ของเราเพื่อใช้สกิล!');
      return;
    }

    if (step.action === 'CLICK_BOARD_UNIT') {
      const slotEl = getBoardSlotElement(true, (m) => m && (!step.cardId || m.id === step.cardId));
      attachGuidedPointer(slotEl, step.pointerText || '👆 คลิกที่ยูนิตใบนี้บนสนามเพื่อใช้สกิล!');
      return;
    }

    if (step.action === 'NEXT_PHASE') {
      const passBtn = document.getElementById('btn-pass-turn-inline');
      attachGuidedPointer(passBtn, step.pointerText || '👆 กดปุ่มเปลี่ยนเฟสตรงนี้!');
      return;
    }

    if (step.action === 'ATTACK_MONSTER') {
      if (gameState.phase !== 'Battle Phase') {
        const nextPhaseBtn = document.getElementById('btn-pass-turn-inline') || document.getElementById('btn-next-phase');
        attachGuidedPointer(nextPhaseBtn, '👆 เปลี่ยนเฟสเข้าสู่ Battle Phase ก่อนโจมตี!');
        return;
      }
      if (gameState.selectedAttackerSlot === null) {
        const slotEl = getBoardSlotElement(true, (m) => m && m.state === 'Stand' && (!step.cardId || m.id === step.cardId))
          || getBoardSlotElement(true, (m) => m && m.state === 'Stand');
        attachGuidedPointer(slotEl, step.pointerText || '👆 1. คลิกยูนิตที่ตั้งอยู่ (Stand) เพื่อสั่งโจมตี');
      } else {
        const aiSlotEl = getBoardSlotElement(false, (m) => m !== null);
        attachGuidedPointer(aiSlotEl, step.targetPointerText || '👆 2. คลิกโจมตีมอนสเตอร์อีกฝ่ายใบนี้!');
      }
      return;
    }

    if (step.action === 'ATTACK_LEADER') {
      if (gameState.phase !== 'Battle Phase') {
        const nextPhaseBtn = document.getElementById('btn-pass-turn-inline') || document.getElementById('btn-next-phase');
        attachGuidedPointer(nextPhaseBtn, '👆 เปลี่ยนเฟสเข้าสู่ Battle Phase ก่อนโจมตี!');
        return;
      }
      if (gameState.selectedAttackerSlot === null) {
        const slotEl = getBoardSlotElement(true, (m) => m && m.state === 'Stand' && (!step.cardId || m.id === step.cardId))
          || getBoardSlotElement(true, (m) => m && m.state === 'Stand');
        attachGuidedPointer(slotEl, step.pointerText || '👆 1. คลิกยูนิตที่ตั้งอยู่ (Stand) เพื่อสั่งโจมตี');
      } else {
        const aiLeaderBox = document.getElementById('ai-leader-box');
        attachGuidedPointer(aiLeaderBox, step.targetPointerText || '👆 2. คลิกโจมตีที่ Leader ของอีกฝ่าย!');
      }
      return;
    }
  }

  function ensureTutorialCoachBar() {
    let bar = document.getElementById('bof-tutorial-coach-bar');
    if (bar) return bar;
    bar = document.createElement('div');
    bar.id = 'bof-tutorial-coach-bar';
    bar.style.display = 'none';
    document.body.appendChild(bar);
    return bar;
  }

  function hideTutorialCoachBar() {
    clearGuidedHighlights();
    const bar = document.getElementById('bof-tutorial-coach-bar');
    if (bar) bar.style.display = 'none';
  }

  function renderGuidedCoachBar() {
    if (!guidedSession) {
      hideTutorialCoachBar();
      return;
    }
    const bar = ensureTutorialCoachBar();
    const total = guidedSession.steps.length;
    const idx = guidedSession.stepIndex;
    const step = guidedSession.steps[idx];
    const isCompleted = idx >= total;

    const badgeText = isCompleted
      ? `🎉 สำเร็จครบทุกขั้นตอน! (${total}/${total})`
      : `${guidedSession.badgePrefix} • ขั้นที่ ${idx + 1} / ${total}`;
    const titleText = isCompleted
      ? `ยอดเยี่ยมมาก! คุณทำตามขั้นตอน "${guidedSession.title}" สำเร็จครบถ้วนแล้ว!`
      : step.title;
    const descText = isCompleted
      ? (guidedSession.mode === 'combo'
        ? 'ลองเล่นต่อบนกระดานนี้ได้ หรือกด "🔄 เริ่มใหม่" / "📚 คอมโบอื่น" ด้านล่าง'
        : 'ลองเล่นต่อบนกระดานนี้ได้ หรือกด "🔄 เริ่มใหม่" เพื่อฝึกอีกรอบ')
      : step.desc;

    // หัวข้อสั้น: ตัด "สเต็ป 1/3:" / "ขั้นที่ 1:" ออก เพราะป้ายบอกขั้นอยู่แล้ว
    const shortTitle = String(titleText).replace(/^(สเต็ป|ขั้นที่)\s*[\d\s/]+:\s*/, '');
    const pct = Math.round((Math.min(idx, total) / total) * 100);
    bar.classList.toggle('is-complete', isCompleted);
    bar.dataset.step = String(idx);
    bar.innerHTML = `
      <div class="bof-coach-main">
        <div class="bof-coach-head">
          <span class="bof-coach-step-badge">${badgeText}</span>
          <button type="button" class="bof-coach-toggle" aria-label="ย่อ/ขยายคำอธิบาย"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
        </div>
        <div class="bof-coach-prog" aria-hidden="true"><i style="width:${pct}%"></i></div>
        <div class="bof-coach-title">${shortTitle}</div>
        <div class="bof-coach-desc">${descText}</div>
      </div>
      <div class="bof-coach-actions">
        <button type="button" class="btn bof-coach-btn is-restart" id="btn-coach-restart">${COACH_ICONS.restart}<span>เริ่มใหม่</span></button>
        ${guidedSession.mode === 'combo' ? `<button type="button" class="btn bof-coach-btn is-pick" id="btn-coach-pick-combo">${COACH_ICONS.pick}<span>คอมโบอื่น</span></button>` : ''}
        <button type="button" class="btn bof-coach-btn is-exit" id="btn-coach-exit">${COACH_ICONS.exit}<span>ออก</span></button>
      </div>
    `;
    bar.style.display = 'flex';

    bar.querySelector('#btn-coach-restart')?.addEventListener('click', () => {
      if (!guidedSession) return;
      if (guidedSession.mode === 'tutorial') {
        startInteractiveTutorial();
      } else {
        startComboPracticeSession(guidedSession.id);
      }
    });

    // กลับไปหน้าคอมโบ (ล็อบบี้ > วิธีเล่น > แท็บคอมโบ) ที่เด็คเดิม แล้วเลื่อนไปที่คอมโบที่เพิ่งซ้อม
    bar.querySelector('#btn-coach-pick-combo')?.addEventListener('click', () => {
      const comboId = guidedSession && guidedSession.id;
      const deck = DECK_COMBO_GUIDES.find(d => d.combos.some(c => c.id === comboId));
      guidedSession = null;
      hideTutorialCoachBar();
      returnToLobbyScreen();
      if (deck) selectedComboLeaderId = deck.leaderId;
      const howtoDlg = document.getElementById('lb-howto-dialog');
      if (!howtoDlg) return;
      const comboTab = howtoDlg.querySelector('[data-howto-tab="combos"]');
      if (comboTab) comboTab.click(); // วาดแท็บคอมโบใหม่ตามเด็คที่เลือก
      if (!howtoDlg.open) {
        if (typeof howtoDlg.showModal === 'function') howtoDlg.showModal();
        else howtoDlg.setAttribute('open', '');
      }
      if (window.BOFHowto && typeof window.BOFHowto.focusCombo === 'function') window.BOFHowto.focusCombo(comboId);
    });

    bar.querySelector('#btn-coach-exit')?.addEventListener('click', () => {
      guidedSession = null;
      hideTutorialCoachBar();
      returnToLobbyScreen();
    });
  }

  // ไอคอนปุ่มแถบโค้ช (วาดเอง เส้นทอง) · แต่ละส่วนมี class ให้ css ขยับตอนชี้/กด
  const COACH_ICONS = {
    restart: '<svg class="bof-ci" viewBox="0 0 24 24" aria-hidden="true"><g class="ci-spin"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></g><circle class="ci-dot" cx="12" cy="12" r="1.6"/></svg>',
    pick: '<svg class="bof-ci" viewBox="0 0 24 24" aria-hidden="true"><g class="ci-card ci-back"><rect x="3" y="6" width="10" height="14" rx="2" transform="rotate(-14 8 13)"/></g><g class="ci-card ci-front"><rect x="10" y="4" width="10" height="14" rx="2" transform="rotate(8 15 11)"/><path class="ci-star" d="M15 7.6l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z" transform="rotate(8 15 11)"/></g></svg>',
    exit: '<svg class="bof-ci" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><g class="ci-arrow"><path d="M14 8l4 4-4 4"/><path d="M18 12H9"/></g></svg>'
  };

  function checkAndAdvanceGuidedStep() {
    if (!guidedSession || !gameState.player) return;
    // ensure: สเต็ปที่ต้องคงสภาพกระดานไว้ (เช่นการ์ดบนสุดของกอง) ให้จัดใหม่ทุกครั้งที่วาดกระดาน
    const activeStep = guidedSession.steps[guidedSession.stepIndex];
    if (activeStep && typeof activeStep.ensure === 'function') activeStep.ensure();
    if (gameState.pendingAction || isChoiceModalOpen()) {
      updateGuidedVisualPointer();
      return;
    }

    let advanced = false;
    while (guidedSession && guidedSession.stepIndex < guidedSession.steps.length) {
      const step = guidedSession.steps[guidedSession.stepIndex];
      if (typeof step.isDone === 'function' && step.isDone()) {
        if (typeof step.onEnterNext === 'function') {
          step.onEnterNext();
        }
        guidedSession.stepIndex += 1;
        advanced = true;
      } else {
        break;
      }
    }

    if (advanced) {
      // สเต็ปใหม่ที่มี ensure: จัดกระดานทันที ไม่ต้องรอการวาดครั้งถัดไป
      const nextStep = guidedSession && guidedSession.steps[guidedSession.stepIndex];
      if (nextStep && typeof nextStep.ensure === 'function') nextStep.ensure();
      renderGuidedCoachBar();
    }
    updateGuidedVisualPointer();
  }

  function preparePracticeArena(playerLeaderId, aiLeaderId = 'L01', useDummyAI = true) {
    const howtoDlg = document.getElementById('lb-howto-dialog');
    if (howtoDlg && howtoDlg.open) howtoDlg.close();

    const lobbyScreen = document.getElementById('lobby-screen');
    const gameBoard = document.querySelector('.game-container');
    const mullModal = document.getElementById('mulligan-modal');
    if (lobbyScreen) lobbyScreen.style.display = 'none';
    if (gameBoard) gameBoard.style.display = 'flex';
    if (mullModal) mullModal.style.display = 'none';
    // ปิดหน้าต่างตัวเลือก/ผลแมตช์ที่ค้างจากรอบก่อน (กด "เริ่มใหม่" ตอนจบคอมโบ)
    const choiceModal = document.getElementById('custom-choice-modal');
    if (choiceModal) choiceModal.style.display = 'none';

    if (window.BOFSandbox && typeof window.BOFSandbox.setDummyAIEnabled === 'function') {
      window.BOFSandbox.setDummyAIEnabled(useDummyAI);
    }

    gameState.turnCount = 2;
    gameState.activeTurn = 'player';
    gameState.phase = 'Main Phase';
    gameState.pendingAction = null;
    gameState.pendingAttack = null;
    gameState.selectedHandIndex = null;
    gameState.selectedAttackerSlot = null;
    gameState.isRollingDice = false;
    gameState.isWaitingForChoice = false;
    gameState.gameOver = false;

    const pDeck = typeof getDefaultDeckForLeader === 'function' ? getDefaultDeckForLeader(playerLeaderId) : DEFAULT_DECK_LIST;
    const aDeck = typeof getDefaultDeckForLeader === 'function' ? getDefaultDeckForLeader(aiLeaderId) : DEFAULT_DECK_LIST;

    gameState.player = createContestant('ผู้ฝึกสอน', true, 'P1', playerLeaderId, pDeck);
    gameState.ai = createContestant('หุ่นฝึกซ้อม AI', false, 'AI', aiLeaderId, aDeck);
    gameState.player.turnsTaken = 2;
    gameState.ai.turnsTaken = 2;
    gameState.player.board = [null, null, null];
    gameState.ai.board = [null, null, null];
    gameState.player.hand = [];
    gameState.ai.hand = [];
    gameState.player.graveyard = [];
    gameState.ai.graveyard = [];
    gameState.player.darkDimension = [];
    gameState.ai.darkDimension = [];

    ensureZoneUIAndViewers();
    setupInGameControlBar();
  }

  // ============================================================================
  // 🎓 1. โหมดจับมือสอนเล่นพื้นฐาน (7 ขั้นตอน ตั้งแต่ลงการ์ดจนตีชนะ)
  // ============================================================================
  function startInteractiveTutorial() {
    preparePracticeArena('L01', 'L01', true);

    gameState.ai.leader.hp = 1;
    gameState.ai.board = [makeCard('M02'), makeCard('M03'), null]; // มีมอนสเตอร์ 2 ตัวให้ซ้อมทำลายด้วยสกิลและซ้อมสั่งตี
    gameState.player.hand = [
      makeCard('M01'), // บาคุจิต
      makeCard('M02'), // โทโดโรจิต
      makeCard('S01'), // โอ๊ยใครเหยียบตีน!!!
      makeCard('M06')  // การ์ดไว้ทิ้งเป็นค่าร่าย S01
    ];

    guidedSession = {
      mode: 'tutorial',
      id: 'basic_tutorial',
      badgePrefix: '🎓 โหมดจับมือสอนเล่น',
      title: 'พื้นฐานการเล่น Battle of Friends',
      stepIndex: 0,
      steps: [
        {
          action: 'SUMMON_HAND',
          cardId: 'M01',
          pointerText: '👆 1. คลิกเลือก "บาคุจิต" บนมือ',
          slotPointerText: '👆 2. คลิกวางลงช่องว่างบนสนามเรา!',
          pendingPointerText: '👆 3. คลิกทำลายยูนิตของ AI ใบนี้!',
          title: 'ขั้นที่ 1: อัญเชิญยูนิตลงสนาม & สกิลเมื่อลงสนาม (ON_SUMMON)',
          desc: 'คลิกที่การ์ด "บาคุจิต" บนมือด้านล่าง -> คลิกวางลงบนช่องสนามฝั่งเรา -> แล้วคลิกทำลายมอนสเตอร์ของ AI 1 ใบ!',
          isDone: () => gameState.player.board.some(m => m && m.id === 'M01') && !gameState.pendingAction
        },
        {
          action: 'SUMMON_HAND',
          cardId: 'M02',
          pointerText: '👆 1. คลิกเลือก "โทโดโรจิต" บนมือ',
          slotPointerText: '👆 2. คลิกวางลงช่องว่างข้างๆ บาคุจิต!',
          title: 'ขั้นที่ 2: อัญเชิญยูนิตคู่หูเพื่อรับโบนัสพลังต่อเนื่อง!',
          desc: 'คลิกที่การ์ด "โทโดโรจิต" บนมือ แล้ววางลงช่องว่างบนสนามเรา — สังเกตว่าพลังของ "บาคุจิต" จะเพิ่มขึ้น +1 (เป็น Power 3) ทันทีเพราะมีโทโดโรจิตอยู่บนสนาม!',
          isDone: () => gameState.player.board.some(m => m && m.id === 'M02')
        },
        {
          action: 'CLICK_LEADER',
          pointerText: '👆 คลิกที่การ์ด Leader ของเราตรงนี้!',
          pendingBoardCardId: 'M01',
          pendingPointerText: '👆 คลิกเลือกบัฟพลัง +1 ให้ "บาคุจิต"!',
          title: 'ขั้นที่ 3: กดใช้สกิลของ Leader (เทิร์นละ 1 ครั้ง)',
          desc: 'คลิกที่การ์ด "👑 Leader มายฮีโร่ เดจิต" ของเรา (มุมซ้ายล่าง) แล้วคลิกเลือกยูนิตบนสนามเราเพื่อเพิ่มพลังโจมตี +1 จนจบเทิร์น!',
          isDone: () => !!gameState.player.leader.abilityUsedThisTurn && !gameState.pendingAction
        },
        {
          action: 'CLICK_HAND',
          cardId: 'S01',
          pointerText: '👆 คลิกร่ายเวท "โอ๊ยใครเหยียบตีน!!!"',
          pendingHandCardId: 'M06',
          pendingPointerText: '👆 คลิกเลือกเป้าหมายตามที่สกิลระบุ!',
          title: 'ขั้นที่ 4: การร่ายการ์ดเวทมนตร์ Normal Spell (เทิร์นละ 1 ใบ)',
          desc: 'คลิกที่การ์ดเวท "โอ๊ยใครเหยียบตีน!!!" บนมือ -> คลิกทิ้งการ์ดบนมือ 1 ใบ -> แล้วคลิกทำลายมอนสเตอร์ใบสุดท้ายของ AI บนสนาม!',
          isDone: () => gameState.player.spellQuota.normalUsed >= 1 && !gameState.pendingAction
        },
        {
          action: 'NEXT_PHASE',
          pointerText: '👆 กดปุ่มเข้าสู่ Battle Phase ตรงนี้!',
          title: 'ขั้นที่ 5: เปลี่ยนเฟสเข้าสู่ช่วงต่อสู้ (Battle Phase)',
          desc: 'เมื่อลงยูนิตและใช้สกิลใน Main Phase เสร็จแล้ว ให้กดปุ่มสีฟ้า "⚔️ เฟสถัดไป (Battle Phase)" บนแถบตรงกลางสนาม!',
          isDone: () => gameState.phase === 'Battle Phase'
        },
        {
          action: 'ATTACK_LEADER',
          cardId: 'M01',
          pointerText: '👆 1. คลิกเลือกยูนิตที่ตั้งอยู่ (Stand)',
          targetPointerText: '👆 2. คลิกโจมตีที่ Leader ของ AI เพื่อชนะเกม!',
          title: 'ขั้นที่ 6: สั่งยูนิตโจมตี Leader อีกฝ่ายเพื่อคว้าชัยชนะ!',
          desc: 'คลิกที่ยูนิตที่ตั้งอยู่ (Stand) บนสนามเรา แล้วคลิกโจมตีที่การ์ด "👑 Leader" ของ AI ด้านบนสุด (เหลือ 1 HP) เพื่อชนะการประลอง!',
          isDone: () => gameState.gameOver || gameState.ai.leader.hp <= 0
        }
      ]
    };

    renderGame();
    renderGuidedCoachBar();
    updateGuidedVisualPointer();
  }

  // ============================================================================
  // 🎮 2. โหมดจับมือซ้อมคอมโบทั้ง 16 คอมโบ (ตั้งสนามตรงตามบทสอน 100% ทุกสเต็ป)
  // ============================================================================
  function startComboPracticeSession(comboId) {
    let foundCombo = null;
    let foundDeck = null;
    for (const d of DECK_COMBO_GUIDES) {
      const c = d.combos.find(item => item.id === comboId);
      if (c) {
        foundCombo = c;
        foundDeck = d;
        break;
      }
    }
    if (!foundCombo || !foundDeck) return;

    // คอมโบที่ต้องให้ AI โจมตีสวนในเทิร์นถัดไป ต้องเปิด AI จริง (ไม่ข้ามเทิร์น AI)
    const needsAIAttack = (comboId === 'jit_allforjit' || comboId === 'doom_maya_lock' || comboId === 'rangdao_pompom_express' || comboId === 'killer_xeno_slasher');
    const targetAILeaderId = (comboId === 'rangdao_pompom_express' || comboId === 'rangdao_danheng_protection') ? 'L04' : (comboId && comboId.startsWith('killer_') ? 'L01' : 'L01');
    preparePracticeArena(foundDeck.leaderId, targetAILeaderId, !needsAIAttack);

    const p = gameState.player;
    const ai = gameState.ai;
    let steps = [];

    switch (comboId) {
      // ==================== เด็คจิต (L01) ====================
      case 'jit_duo': {
        p.board = [makeCard('M02'), null, null]; // มีโทโดโรจิตบนสนาม
        p.graveyard = [makeCard('M01')];         // มีบาคุจิตในนรก
        p.hand = [makeCard('M06')];
        ai.board = [makeCard('M05'), null, null];
        steps = [
          {
            action: 'CLICK_BOARD_UNIT',
            cardId: 'M02',
            choiceOptionIndex: 1, // หัวข้อที่ 2: นำบาคุจิตจากนรกขึ้นมือ
            pointerText: '👆 1. คลิกที่ "โทโดโรจิต" บนสนาม',
            choicePointerText: '👆 2. คลิกเลือกหัวข้อที่ 2 (นำบาคุจิตจากนรกขึ้นมือ)',
            title: 'สเต็ป 1/2: ใช้สกิลโทโดโรจิต เก็บ "บาคุจิต" จากนรกขึ้นมือ',
            desc: 'คลิกที่ "โทโดโรจิต" บนสนามเรา แล้วเลือกหัวข้อที่ 2 เพื่อนำ "บาคุจิต" จากนรกกลับขึ้นมือฟรี!',
            isDone: () => p.hand.some(c => c && c.id === 'M01')
          },
          {
            action: 'SUMMON_HAND',
            cardId: 'M01',
            pointerText: '👆 1. คลิกเลือก "บาคุจิต" บนมือ',
            slotPointerText: '👆 2. คลิกวางลงช่องว่างบนสนามเรา!',
            pendingPointerText: '👆 3. คลิกทำลายมอนสเตอร์ของอีกฝ่าย!',
            title: 'สเต็ป 2/2: อัญเชิญ "บาคุจิต" ทำลายยูนิตอีกฝ่าย & รับพลังคู่หู +1!',
            desc: 'คลิกเลือก "บาคุจิต" บนมือ -> วางลงช่องว่างบนสนามเรา -> แล้วคลิกทำลายมอนสเตอร์ของ AI! (สังเกตว่าบาคุจิตได้พลัง +1 เป็น Power 3 เพราะมีโทโดโรจิตอยู่คู่กัน)',
            isDone: () => p.board.some(m => m && m.id === 'M01') && !gameState.pendingAction
          }
        ];
        break;
      }

      case 'jit_ende': {
        p.board = [makeCard('M06'), null, null]; // ฮออ์กส์ฟีมบนสนาม
        p.graveyard = [makeCard('M05')];         // เอ็นเดจิตในนรก
        ai.board = [makeCard('M03'), null, null];
        steps = [
          {
            action: 'CLICK_BOARD_UNIT',
            cardId: 'M06',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่ "ฮออ์กส์ฟีม" บนสนาม',
            choicePointerText: '👆 2. กดใช้สกิลค้นหา "เอ็นเดจิต" ขึ้นมือ!',
            title: 'สเต็ป 1/3: ใช้สกิลฮออ์กส์ฟีม ค้นหา "เอ็นเดจิต" ขึ้นมือ',
            desc: 'คลิกที่ "ฮออ์กส์ฟีม" บนสนาม แล้วกดยืนยันใช้สกิล (ลดพลังตัวเอง -2) เพื่อดึง "เอ็นเดจิต" ขึ้นมือทันที!',
            isDone: () => p.hand.some(c => c && c.id === 'M05')
          },
          {
            action: 'SUMMON_HAND',
            cardId: 'M05',
            pointerText: '👆 1. คลิกเลือก "เอ็นเดจิต" บนมือ',
            slotPointerText: '👆 2. คลิกวางลงช่องว่างบนสนามเรา!',
            title: 'สเต็ป 2/3: อัญเชิญ "เอ็นเดจิต" ลงสนาม',
            desc: 'คลิกที่ "เอ็นเดจิต" บนมือ แล้วคลิกวางลงช่องว่างบนสนามเรา',
            isDone: () => p.board.some(m => m && m.id === 'M05')
          },
          {
            action: 'CLICK_BOARD_UNIT',
            cardId: 'M05',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่ "เอ็นเดจิต" บนสนาม',
            choicePointerText: '👆 2. กดใช้สกิลเพิ่มพลัง +2!',
            title: 'สเต็ป 3/3: กดสกิลเอ็นเดจิต พลัง +2 และคืนพลังให้ฮออ์กส์ฟีม +2!',
            desc: 'คลิกที่ "เอ็นเดจิต" บนสนามเพื่อกดใช้สกิล -> เอ็นเดจิตจะได้พลัง +2 (เป็น Power 4) และสกิลออโต้ของฮออ์กส์ฟีมจะทำงานได้พลัง +2 คืนกลับมาทันที!',
            isDone: () => {
              const ende = p.board.find(m => m && m.id === 'M05');
              return !!(ende && ende.usedSkills && ende.usedSkills.endeBoost);
            }
          }
        ];
        break;
      }

      case 'jit_allforjit': {
        p.leader.hp = 2;
        p.hand = [makeCard('M03')]; // ออลจิตบนมือ
        p.graveyard = [makeCard('M04'), makeCard('M01'), makeCard('M02')]; // ออลฟอจิตในนรก
        p.board = [null, null, null];
        ai.board = [makeCard('M05'), makeCard('M01'), null];
        ai.hand = [];
        steps = [
          {
            action: 'NEXT_PHASE',
            pointerText: '👆 กดปุ่มเปลี่ยนเฟสไปจนจบเทิร์น เพื่อให้ AI โจมตีมา!',
            title: 'สเต็ป 1/2: จบเทิร์นเพื่อล่อให้ AI โจมตีใส่ Leader ของเรา (ขณะ HP ≤ 2)',
            desc: 'ตอนนี้เรามี "ออลจิต" บนมือ และมี "ออลฟอจิต" รออยู่ในนรก ขณะที่เลือด Leader เหลือ 2 HP -> กดปุ่มเปลี่ยนเฟส 2 ครั้งเพื่อจบเทิร์นให้ AI โจมตีเข้ามา!',
            isDone: () => gameState.activeTurn === 'ai'
          },
          {
            action: 'WAIT_REACTION',
            choiceOptionIndex: 0,
            choicePointerText: '👆 คลิกปลุก "ออลฟอจิต" จากนรกล้างกระดาน!',
            title: 'สเต็ป 2/2: สั่งปลุก "ออลฟอจิต" จากนรกระเบิดสนามทุกใบ!',
            desc: 'เมื่อ AI โจมตีใส่ Leader ของเรา หน้าต่างตัวเลือกจะเด้งขึ้นมา -> กดเลือกข้อแรกเพื่อปลุก "ออลฟอจิต" จากนรกลงมาทำลายมอนสเตอร์ทุกใบบนสนามทันที!',
            isDone: () => p.allForJitUsed || p.board.some(m => m && (m.id === 'M04' || m.id === 'M03'))
          }
        ];
        break;
      }

      // ==================== เด็คเหนือ (L02) ====================
      case 'nuea_spy': {
        p.hand = [makeCard('NM01'), makeCard('NS01')];
        p.deck.push(makeCard('NM05'), makeCard('NM02'));
        ai.board = [null, null, null];
        steps = [
          {
            action: 'CLICK_HAND',
            cardId: 'NM01',
            choiceKeywords: ['สั่งใช้ 1'], // ปุ่มแรกคือ "อัญเชิญปกติ" จึงต้องหาจากข้อความ
            pointerText: '👆 1. คลิกที่ "ไพร่ชาวนาเหนือ" บนมือ',
            choicePointerText: '👆 2. เลือกข้อ 1: ส่งสายลับไปยึดช่องสนามอีกฝ่าย!',
            title: 'สเต็ป 1/3: ใช้สกิลไพร่ชาวนาเหนือ ส่ง "สายลับไพร่เหนือ" ไปยึดสนาม AI',
            desc: 'คลิกที่ "ไพร่ชาวนาเหนือ" บนมือ -> เลือกหัวข้อที่ 1 (ส่งตัวเองลงนรกและอัญเชิญสายลับไพร่เหนือลงสนามอีกฝ่าย)!',
            isDone: () => ai.board.some(m => m && m.id === 'NM05')
          },
          {
            action: 'CLICK_HAND',
            cardId: 'NS01',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกร่ายเวท "หมอไพร่เหนือ" บนมือ',
            choicePointerText: '👆 2. เลือกเก็บ "ไพร่ชาวนาเหนือ" จากนรกขึ้นมือ!',
            title: 'สเต็ป 2/3: ร่ายเวท "หมอไพร่เหนือ" ดึงไพร่ชาวนาเหนือจากนรกกลับมาใช้ซ้ำ!',
            desc: 'คลิกที่การ์ดเวท "หมอไพร่เหนือ" บนมือ แล้วเลือกเก็บ "ไพร่ชาวนาเหนือ" จากนรกกลับขึ้นมือ!',
            isDone: () => p.spellQuota.normalUsed >= 1 && p.hand.some(c => c && c.id === 'NM01')
          },
          {
            action: 'CLICK_HAND',
            cardId: 'NM01',
            choiceKeywords: ['สั่งใช้ 2'],
            pointerText: '👆 1. คลิกที่ "ไพร่ชาวนาเหนือ" บนมืออีกครั้ง',
            choicePointerText: '👆 2. เลือกข้อ 2: ค้นหาการ์ด "ทหาร" จากกองขึ้นมือ!',
            title: 'สเต็ป 3/3: ใช้ไพร่ชาวนาเหนือใบเดิมค้นหา "ทหารหลวงเหนือ" จากกองขึ้นมือ!',
            desc: 'คลิกที่ "ไพร่ชาวนาเหนือ" บนมืออีกครั้ง แล้วเลือกหัวข้อที่ 2 เพื่อดึงการ์ด "ทหาร" จากกองขึ้นมือฟรี!',
            isDone: () => p.hand.some(c => c && (c.id === 'NM02' || c.id === 'NM03' || c.id === 'NM04'))
          }
        ];
        break;
      }

      case 'nuea_juti': {
        p.hand = [makeCard('NM04'), makeCard('NM02'), makeCard('NM01')];
        p.graveyard = [makeCard('NM03')]; // มีทหารพรานในนรกให้จุติเรียกออกมาฟรี
        ai.board = [makeCard('M02'), null, null];
        steps = [
          {
            action: 'SUMMON_HAND',
            cardId: 'NM04',
            pointerText: '👆 1. คลิกเลือก "ทหารเกณฑ์เหนือ" บนมือ',
            slotPointerText: '👆 2. คลิกวางลงช่องที่ 1 บนสนามเรา!',
            title: 'สเต็ป 1/2: อัญเชิญ "ทหารเกณฑ์เหนือ" ลงสนามเตรียมคอมโบจุติ',
            desc: 'คลิกเลือก "ทหารเกณฑ์เหนือ" บนมือ แล้วคลิกวางลงช่องว่างบนสนามเรา (ได้พลัง +1 เมื่อลงสนาม)',
            isDone: () => p.board.some(m => m && m.id === 'NM04')
          },
          {
            action: 'CLICK_HAND',
            cardId: 'NM02',
            choiceKeywords: ['จุติ', 'ทหารพราน'],
            pointerText: '👆 1. คลิกที่ "ทหารหลวงเหนือ" บนมือ',
            choicePointerText: '👆 2. เลือกอัญเชิญจุติ / เลือกทหารจากนรกลงสนาม!',
            title: 'สเต็ป 2/2: อัญเชิญจุติ "ทหารหลวงเหนือ" เรียกพรรคพวกฟรีครบ 3 ช่อง!',
            desc: 'คลิกที่ "ทหารหลวงเหนือ" บนมือ -> เลือกหัวข้อที่ 1 (อัญเชิญจุติโดยทิ้งไพร่ชาวนาเหนือ) -> คลิกวางลงช่องว่าง -> แล้วเลือกชุบ "ทหารพรานเหนือ" จากนรกลงช่องที่ 3 ฟรี!',
            isDone: () => p.board.some(m => m && m.id === 'NM02') && !gameState.pendingAction && !isChoiceModalOpen()
          }
        ];
        break;
      }

      case 'nuea_army': {
        const c1 = makeCard('NM04');
        c1.permPowerMod = 1;
        const c2 = makeCard('NM03');
        p.board = [c1, c2, null];
        p.hand = [makeCard('NM02'), makeCard('NS03')];
        ai.board = [makeCard('M01'), makeCard('M05'), null];
        steps = [
          {
            action: 'CLICK_HAND',
            cardId: 'NM02',
            choiceOptionIndex: 0, // อัญเชิญแบบปกติลงสนาม (เมื่อไม่มีไพร่บนมือ)
            pointerText: '👆 1. คลิกเลือก "ทหารหลวงเหนือ" บนมือ',
            slotPointerText: '👆 2. คลิกวางลงช่องที่ 3 บนสนามเรา!',
            title: 'สเต็ป 1/3: ลง "ทหารหลวงเหนือ" ให้ครบทั้ง 3 ทหารบนสนาม',
            desc: 'คลิกที่ "ทหารหลวงเหนือ" บนมือ แล้วคลิกวางลงช่องที่ 3 เพื่อให้สนามเรามีครบทั้ง ทหารเกณฑ์ + ทหารพราน + ทหารหลวง!',
            isDone: () => {
              if (gameState.selectedHandIndex !== null && p.hand[gameState.selectedHandIndex]?.id === 'NM02') {
                // ถ้าระบบเลือกการ์ดในมือแล้ว ให้เปลี่ยนเป็นโหมดชี้ช่องสนามทันที
                guidedSession.steps[guidedSession.stepIndex].action = 'SUMMON_HAND';
              }
              return p.board.some(m => m && m.id === 'NM02');
            }
          },
          {
            action: 'CLICK_BOARD_UNIT',
            cardId: 'NM03',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่ "ทหารพรานเหนือ" บนสนาม',
            choicePointerText: '👆 2. กดใช้สกิลของทหารพรานเหนือ!',
            pendingPointerText: '👆 3. คลิกเลือกยูนิตบนสนามเพื่อเพิ่ม/ลดพลัง!',
            title: 'สเต็ป 2/3: กดใช้สกิลของ "ทหารพรานเหนือ"',
            desc: 'คลิกที่ "ทหารพรานเหนือ" บนสนาม -> กดใช้สกิล -> แล้วคลิกเลือกยูนิตฝั่งเราเพื่อเพิ่มพลัง +1 (หรือคลิกยูนิต AI เพื่อลดพลัง -1)!',
            isDone: () => {
              const ranger = p.board.find(m => m && m.id === 'NM03');
              return !!(ranger && ranger.usedSkills && ranger.usedSkills.rangerTarget) && !gameState.pendingAction;
            }
          },
          {
            action: 'CLICK_HAND',
            cardId: 'NS03',
            pointerText: '👆 1. คลิกร่ายเวท "ระเบิดปูพรม" บนมือ!',
            pendingPointerText: '👆 2. คลิกเลือกทำลายมอนสเตอร์ของ AI!',
            title: 'สเต็ป 3/3: ร่ายเวท "ระเบิดปูพรม" แสดงผลครบ 3 ทหารพร้อมกัน!',
            desc: 'คลิกการ์ดเวท "ระเบิดปูพรม" บนมือ แล้วคลิกเลือกทำลายมอนสเตอร์ของ AI 1 ใบ (พร้อมรับบัฟพลัง +1 ยกแผง และเกราะอมตะไม่ถูกทำลายจนเริ่มเทิร์นถัดไป)!',
            isDone: () => p.spellQuota.normalUsed >= 1 && !gameState.pendingAction
          }
        ];
        break;
      }

      // ==================== เด็ควันสิ้นโลก (L03) ====================
      case 'doom_maya_lock': {
        p.board = [makeCard('DM01'), makeCard('DM03'), null]; // โอนามิ + มายอา บนสนาม
        p.hand = [makeCard('DM05')]; // ซึรุรุบนมือ
        p.graveyard = [makeCard('DM02')]; // โรเซเลียในนรก
        p.deck.push(makeCard('DM06')); // โซเนบุอยู่ใบบนสุดของกอง!
        ai.board = [makeCard('M01'), null, null];
        ai.hand = [makeCard('M02'), makeCard('M03')];
        steps = [
          {
            action: 'CLICK_BOARD_UNIT',
            cardId: 'DM01',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่ "โอนามิ ผู้ทำลายโลก" บนสนาม',
            choicePointerText: '👆 2. กดยืนยันใช้สกิล / เลือกโรเซเลียลงสนาม!',
            pendingHandCardId: 'DM05',
            pendingPointerText: '👆 3. คลิกทิ้ง "ซึรุรุ" บนมือ (บังคับอีกฝ่ายทิ้งมือ 1 ใบ)!',
            title: 'สเต็ป 1/3: ใช้สกิลโอนามิ ทิ้ง "ซึรุรุ" เพื่อเรียกคู่หู "โรเซเลีย" ลงสนาม!',
            desc: 'คลิกที่ "โอนามิ ผู้ทำลายโลก" บนสนาม -> คลิกทิ้ง "ซึรุรุ" บนมือ (สกิลซึรุรุจะบังคับ AI ทิ้งมือ 1 ใบทันที!) -> แล้วเลือกอัญเชิญ "โรเซเลีย" ลงสนาม!',
            isDone: () => p.board.some(m => m && m.id === 'DM02') && !gameState.pendingAction
          },
          {
            action: 'CLICK_BOARD_UNIT',
            cardId: 'DM02',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่ "โรเซเลีย" บนสนาม',
            choicePointerText: '👆 2. กดใช้สกิลคู่หู Rest เพื่อจั่วการ์ด 1 ใบ!',
            title: 'สเต็ป 2/3: ใช้สกิลคู่หูของ "โรเซเลีย" จั่วการ์ดฟรี 1 ใบ!',
            desc: 'ตอนนี้โอนามิและโรเซเลียอยู่คู่กันแล้ว (โอนามิได้พลัง +2 เป็น Power 4) -> คลิกที่ "โรเซเลีย" บนสนามเพื่อเปลี่ยนเป็น Rest และจั่วการ์ด 1 ใบ (ต้องเรียงโซเนบุกลับไว้ท็อปกองให้อัตโนมัติหลังจั่ว)!',
            isDone: () => {
              const rose = p.board.find(m => m && m.id === 'DM02');
              return !!(rose && rose.state === 'Rest');
            }
          },
          {
            action: 'NEXT_PHASE',
            choiceOptionIndex: 0,
            pointerText: '👆 กดปุ่มเปลี่ยนเฟสไปจนจบเทิร์น เพื่อให้ AI โจมตีมา!',
            choicePointerText: '👆 กดใช้สกิล 1 เกมของ "มายอา" เปิดท็อปเจอโซเนบุ!',
            // โซเนบุต้องอยู่บนสุดตอนมายอาเปิด: โรเซเลียจั่วไปแล้ว และถ้า AI ไม่ตี Leader ในเทิร์นแรก เราจะจั่วต้นเทิร์นถัดไปอีก
            // จึงจัดให้อยู่บนสุดใหม่ทุกครั้งที่กระดานวาดใหม่ จนกว่าจะใช้สกิลมายอา
            ensure: () => {
              if (p.mayaOncePerGameUsed) return;
              const top = p.deck[p.deck.length - 1];
              if (top && top.id === 'DM06') return;
              const i = p.deck.findIndex(c => c && c.id === 'DM06');
              p.deck.push(i !== -1 ? p.deck.splice(i, 1)[0] : makeCard('DM06'));
            },
            title: 'สเต็ป 3/3: จบเทิร์น แล้วกดสกิล 1 เกมของ "มายอา" เปิดเจอโซเนบุบังคับจบเทิร์น AI!',
            desc: 'กดปุ่มเปลี่ยนเฟส 2 ครั้งเพื่อจบเทิร์น -> เมื่อ AI โจมตีเข้ามา ให้กดเลือก "🔮 สั่งใช้สกิล 1 เกมของ มายอา" เพื่อเปิดท็อปกองพบ "โซเนบุ" และบังคับจบเทิร์นของ AI ทันที!',
            isDone: () => !!p.mayaOncePerGameUsed
          }
        ];
        break;
      }

      case 'doom_future': {
        p.board = [makeCard('DM07'), makeCard('DM04'), null]; // แอชชี่ล่า (ร่างต้น) + เดบิรุน บนสนาม
        p.hand = [makeCard('DM13')]; // ยอดนักดาบ แอชชี่ล่า (ร่างอนาคต)
        ai.board = [makeCard('M01'), makeCard('M05'), null];
        steps = [
          {
            action: 'CLICK_HAND',
            cardId: 'DM13',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกการ์ดอนาคต "ยอดนักดาบ แอชชี่ล่า" บนมือ',
            choicePointerText: '👆 2. กดยืนยันอัญเชิญร่างอนาคต!',
            title: 'สเต็ป 1/2: ส่งร่างต้นไปมิติมืดเพื่ออัญเชิญร่างอนาคต "ยอดนักดาบ แอชชี่ล่า"!',
            desc: 'คลิกที่ "ยอดนักดาบ แอชชี่ล่า" บนมือ -> กดยืนยันอัญเชิญร่างอนาคต -> แล้วคลิกที่ร่างต้น "แอชชี่ล่า" บนสนามเพื่อส่งไปมิติมืดและลดพลังศัตรูทุกใบ -1!',
            isDone: () => p.board.some(m => m && m.id === 'DM13') && !gameState.pendingAction
          },
          {
            action: 'NEXT_PHASE',
            pointerText: '👆 กดปุ่มเปลี่ยนเฟส 2 ครั้งเพื่อจบเทิร์นและดูการสลับร่างกลับ!',
            title: 'สเต็ป 2/2: กดเปลี่ยนเฟสจนจบเทิร์น เพื่อดูร่างต้นกลับมาจากมิติมืดแบบ Stand!',
            desc: 'กดปุ่มเปลี่ยนเฟสเข้าสู่ Battle Phase แล้วกดจบเทิร์น -> สังเกตว่าเมื่อจบเทิร์น ร่างอนาคตจะลงนรกและดึง "แอชชี่ล่า" จากมิติมืดกลับลงสนามในสถานะ Stand พร้อมเล่นเทิร์นใหม่ทันที!',
            isDone: () => p.board.some(m => m && m.id === 'DM07') && p.graveyard.some(c => c && c.id === 'DM13')
          }
        ];
        break;
      }

      case 'doom_emi': {
        p.board = [makeCard('DM04'), makeCard('DM08'), null]; // เดบิรุน + เอมิ บนสนาม
        p.graveyard = [makeCard('DM01'), makeCard('DM02'), makeCard('DM03'), makeCard('DM05'), makeCard('DM06')]; // นรก 5 ใบ
        p.hand = [makeCard('DS01'), makeCard('DM01'), makeCard('DM02')]; // ร่าย DS01 จั่ว 2 ใบจะมีมือครบ 4 ใบพอทิ้ง 3 ใบ!
        ai.leader.hp = 2;
        ai.board = [null, null, null];
        steps = [
          {
            action: 'CLICK_HAND',
            cardId: 'DS01',
            pointerText: '👆 1. คลิกร่ายเวท "เบิกเนตรแห่งแสง" บนมือ',
            pendingBoardCardId: 'DM08',
            pendingPointerText: '👆 2. คลิกเลือกบัฟพลัง +1 ให้ "เอมิ"!',
            title: 'สเต็ป 1/4: ร่ายเวท "เบิกเนตรแห่งแสง" จั่ว 2 ใบ & บัฟพลังให้เอมิ +1!',
            desc: 'เพราะในนรกเรามีการ์ดครบ 5 ใบ เมื่อคลิกร่าย "เบิกเนตรแห่งแสง" จะได้จั่วการ์ดถึง 2 ใบ! จากนั้นคลิกเลือกบัฟพลัง +1 ให้ "เอมิ" บนสนาม!',
            isDone: () => p.spellQuota.normalUsed >= 1 && !gameState.pendingAction
          },
          {
            action: 'NEXT_PHASE',
            pointerText: '👆 กดปุ่มเข้าสู่ Battle Phase ตรงนี้!',
            title: 'สเต็ป 2/4: กดปุ่มเปลี่ยนเฟสเข้าสู่ Battle Phase',
            desc: 'กดปุ่มสีฟ้า "⚔️ เฟสถัดไป (Battle Phase)" บนแถบตรงกลางสนามเพื่อเริ่มการโจมตี',
            isDone: () => gameState.phase === 'Battle Phase'
          },
          {
            action: 'ATTACK_LEADER',
            cardId: 'DM08',
            pointerText: '👆 1. คลิกเลือก "เอมิ" บนสนาม',
            targetPointerText: '👆 2. คลิกโจมตีที่ Leader ของ AI ครั้งที่ 1!',
            title: 'สเต็ป 3/4: สั่ง "เอมิ" โจมตีใส่ Leader ของอีกฝ่ายครั้งที่ 1',
            desc: 'คลิกที่ "เอมิ" บนสนาม แล้วคลิกโจมตีที่การ์ด Leader ของ AI (ทำให้เลือด AI เหลือ 1 HP และเอมินอน Rest)',
            isDone: () => {
              const emi = p.board.find(m => m && m.id === 'DM08');
              return !!(emi && emi.state === 'Rest');
            }
          },
          {
            action: 'CLICK_BOARD_UNIT',
            cardId: 'DM08',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่ "เอมิ" ที่นอน Rest อยู่บนสนาม!',
            choicePointerText: '👆 2. กดยืนยันทิ้งมือ 3 ใบเพื่อลุกขึ้น Stand!',
            title: 'สเต็ป 4/4: คลิกที่ "เอมิ" ที่นอน Rest อยู่เพื่อทิ้งมือ 3 ใบและลุกขึ้น Stand ตีซ้ำ!',
            desc: 'เมื่อมี "เดบิรุน" อยู่บนสนาม ให้คลิกที่ "เอมิ" ที่กำลังนอน Rest อยู่ -> กดยืนยันทิ้งการ์ดบนมือ 3 ใบเพื่อลุกขึ้น Stand พร้อมโจมตีซ้ำปิดเกม!',
            isDone: () => {
              const emi = p.board.find(m => m && m.id === 'DM08');
              return !!(emi && emi.usedSkills && emi.usedSkills.emiReattack);
            }
          }
        ];
        break;
      }

      // ==================== เด็คไดโน (L04) ====================
      case 'dino_mill': {
        p.board = [makeCard('DN04'), makeCard('DN05'), makeCard('DN02')]; // พเทอราโนดอน + สไปโนซอรัส + เวโลซิแรปเตอร์
        p.graveyard = [makeCard('DN01'), makeCard('DN03'), makeCard('DNS01'), makeCard('DNS02')]; // นรก 4 ใบ (โม่เพิ่ม 2 ใบเป็น 6 ใบ -> สไปโนซอรัสได้ +2!)
        ai.board = [makeCard('M01'), null, null];
        steps = [
          {
            action: 'CLICK_BOARD_UNIT',
            cardId: 'DN04',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่ "พเทอราโนดอน" บนสนาม',
            choicePointerText: '👆 2. กดใช้สกิลโม่กอง 2 ใบแล้วจั่ว 1 ใบ!',
            title: 'สเต็ป 1/3: ใช้สกิล "พเทอราโนดอน" โม่กอง 2 ใบเร่งพลังสไปโนซอรัส!',
            desc: 'คลิกที่ "พเทอราโนดอน" บนสนามเพื่อโม่การ์ด 2 ใบลงนรกและจั่ว 1 ใบ — พอในนรกครบ 6 ใบ สกิลต่อเนื่องของ "สไปโนซอรัส" จะเพิ่มพลังโจมตีให้ตัวเองทันที!',
            isDone: () => {
              const ptera = p.board.find(m => m && m.id === 'DN04');
              return !!(ptera && ptera.usedSkills && ptera.usedSkills.pteranodon_mill_draw);
            }
          },
          {
            action: 'CLICK_LEADER',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่การ์ด Leader "ศูนย์วิจัยไดโน" ของเรา!',
            choicePointerText: '👆 2. กดเลือกเก็บการ์ดไดโนจากนรกขึ้นมือ!',
            title: 'สเต็ป 2/3: กดสกิล Leader "ศูนย์วิจัยไดโน" เก็บไดโนจากนรกขึ้นมือ!',
            desc: 'คลิกที่การ์ด "👑 Leader ศูนย์วิจัยไดโน" มุมซ้ายล่าง แล้วเลือกเก็บยูนิตเผ่าไดโนจากนรกกลับขึ้นมือ 1 ใบฟรี!',
            isDone: () => !!p.leader.abilityUsedThisTurn && !isChoiceModalOpen()
          },
          {
            action: 'CLICK_BOARD_UNIT',
            cardId: 'DN02',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่ "เวโลซิแรปเตอร์" บนสนาม',
            choicePointerText: '👆 2. กดใช้สกิล Rest ตัวเองเพื่อบัฟพลัง +2!',
            pendingBoardCardId: 'DN05',
            pendingPointerText: '👆 3. คลิกเลือกบัฟพลัง +2 ให้ "สไปโนซอรัส"!',
            title: 'สเต็ป 3/3: ใช้สกิล "เวโลซิแรปเตอร์" บัฟพลังให้สไปโนซอรัส +2!',
            desc: 'คลิกที่ "เวโลซิแรปเตอร์" บนสนาม -> กดยืนยันใช้สกิล Rest ตัวเอง -> แล้วคลิกเลือก "สไปโนซอรัส" เพื่อเพิ่มพลังโจมตีอีก +2 จนจบเทิร์น!',
            isDone: () => {
              const raptor = p.board.find(m => m && m.id === 'DN02');
              return !!(raptor && raptor.usedSkills && raptor.usedSkills.raptor_buff) && !gameState.pendingAction;
            }
          }
        ];
        break;
      }

      case 'dino_hybrid': {
        p.hand = [makeCard('DN06')]; // ไฮบริด — อินโดมินัสเร็กซ์
        p.graveyard = [makeCard('DN01'), makeCard('DN02')]; // วัตถุดิบ ทีเร็กซ์ + เวโลซิแรปเตอร์ ในนรก
        ai.board = [makeCard('M02'), null, null]; // มอนสเตอร์ AI Power 1
        ai.leader.hp = 1;
        steps = [
          {
            action: 'CLICK_HAND',
            cardId: 'DN06',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่ "ไฮบริด — อินโดมินัสเร็กซ์" (ขอบสีเขียว) บนมือ!',
            choicePointerText: '👆 2. กดยืนยันส่งวัตถุดิบไปมิติมืดเพื่ออัญเชิญไฮบริด!',
            title: 'สเต็ป 1/4: ผสานร่างอัญเชิญ "ไฮบริด — อินโดมินัสเร็กซ์" ลงสนาม!',
            desc: 'คลิกที่ "ไฮบริด — อินโดมินัสเร็กซ์" บนมือ (ขอบเรืองแสงสีเขียว) แล้วกดยืนยันส่ง "ทีเร็กซ์" กับ "เวโลซิแรปเตอร์" จากนรกไปมิติมืดเพื่ออัญเชิญลงสนาม!',
            isDone: () => p.board.some(m => m && m.id === 'DN06')
          },
          {
            action: 'NEXT_PHASE',
            pointerText: '👆 กดปุ่มเข้าสู่ Battle Phase ตรงนี้!',
            title: 'สเต็ป 2/4: กดปุ่มเปลี่ยนเฟสเข้าสู่ Battle Phase',
            desc: 'กดปุ่มสีฟ้า "⚔️ เฟสถัดไป (Battle Phase)" บนแถบตรงกลางสนามเพื่อเริ่มการโจมตี',
            isDone: () => gameState.phase === 'Battle Phase'
          },
          {
            action: 'ATTACK_MONSTER',
            cardId: 'DN06',
            pointerText: '👆 1. คลิกเลือก "อินโดมินัสเร็กซ์" บนสนาม',
            targetPointerText: '👆 2. คลิกโจมตีทำลายมอนสเตอร์ของ AI!',
            title: 'สเต็ป 3/4: สั่ง "อินโดมินัสเร็กซ์" โจมตีทำลายมอนสเตอร์ของ AI (ลุกขึ้น Stand อัตโนมัติ!)',
            desc: 'คลิกที่ "ไฮบริด — อินโดมินัสเร็กซ์" บนสนาม แล้วคลิกโจมตีมอนสเตอร์ของ AI -> เมื่อทำลายมอนสเตอร์สำเร็จ สกิลออโต้จะทำงานทำให้ลุกขึ้น Stand ทันที!',
            isDone: () => p.attacksThisTurn >= 1 && ai.board.every(m => m === null)
          },
          {
            action: 'ATTACK_LEADER',
            cardId: 'DN06',
            pointerText: '👆 1. คลิกเลือก "อินโดมินัสเร็กซ์" ที่ลุกขึ้น Stand อีกครั้ง!',
            targetPointerText: '👆 2. คลิกโจมตีซ้ำใส่ Leader ของ AI เพื่อชนะเกม!',
            title: 'สเต็ป 4/4: สั่ง "อินโดมินัสเร็กซ์" โจมตีซ้ำครั้งที่ 2 ใส่ Leader ของ AI!',
            desc: 'ตอนนี้อินโดมินัสเร็กซ์ลุกขึ้น Stand พร้อมโจมตีต่อแล้ว -> คลิกที่อินโดมินัสเร็กซ์ แล้วคลิกโจมตีที่ Leader ของ AI เพื่อปิดเกมชนะทันที!',
            isDone: () => gameState.gameOver || ai.leader.hp <= 0
          }
        ];
        break;
      }

      // ==================== เด็คปีศาจ (L05) ====================
      case 'demon_dark_engine': {
        p.board = [makeCard('DMM07'), null, null]; // เบลเฟกอร์ บาปเกียจคร้าน บนสนาม
        p.hand = [makeCard('DMM05')]; // แอสโมดิวส์ บาปราคะ บนมือ
        // จัดมิติมืดให้มี 12 ใบ (รวม DMS03 ดินแดนปีศาจ) พอแอสโมดิวส์ส่ง DMS01 เข้ามิติมืดจะเป็น 13 ใบ และเบลเฟกอร์ตีดูดอีก 2 ใบเป็น 15 ใบ ชนะเกมทันที!
        p.darkDimension = [
          makeCard('DMS03'), makeCard('DMM01'), makeCard('DMM02'), makeCard('DMM03'),
          makeCard('DMM04'), makeCard('DMM06'), makeCard('DMS02'), makeCard('DMM01')
        ];
        ai.darkDimension = [makeCard('M01'), makeCard('M02'), makeCard('M03'), makeCard('M05')];
        // เรียง 3 ใบบนสุดของกองให้มี "สัญญาปีศาจ (DMS01)"
        p.deck.push(makeCard('DMM01'), makeCard('DMS02'), makeCard('DMS01'));
        steps = [
          {
            action: 'SUMMON_HAND',
            cardId: 'DMM05',
            choiceKeywords: ['สัญญาปีศาจ', 'ยืนยัน'], // เวทที่เปิดได้เรียงไม่แน่นอน: หาจากชื่อ
            pointerText: '👆 1. คลิกเลือก "แอสโมดิวส์ บาปราคะ" บนมือ',
            slotPointerText: '👆 2. คลิกวางลงช่องว่างบนสนามเรา!',
            choicePointerText: '👆 3. คลิกเลือก "สัญญาปีศาจ" เพื่อส่งเข้ามิติมืด!',
            title: 'สเต็ป 1/3: อัญเชิญ "แอสโมดิวส์" เปิดท็อปส่ง "สัญญาปีศาจ" เข้ามิติมืด!',
            desc: 'คลิกเลือก "แอสโมดิวส์ บาปราคะ" บนมือแล้ววางลงสนาม -> สกิลเปิดท็อป 3 ใบจะทำงาน ให้กดเลือก "สัญญาปีศาจ" เพื่อส่งเข้ามิติมืดทันที (ปีศาจทุกตัวพลัง +1 ถาวร)!',
            isDone: () => p.darkDimension.some(c => c && c.id === 'DMS01') && !isChoiceModalOpen()
          },
          {
            action: 'NEXT_PHASE',
            pointerText: '👆 กดปุ่มเข้าสู่ Battle Phase ตรงนี้!',
            title: 'สเต็ป 2/3: กดปุ่มเปลี่ยนเฟสเข้าสู่ Battle Phase',
            desc: 'ตอนนี้การ์ดในมิติมืดรวมทั้ง 2 ฝั่งมี 13/15 ใบแล้ว! กดปุ่มเข้าสู่ Battle Phase เพื่อสั่งเบลเฟกอร์โจมตีดูดการ์ดเข้ามิติมืดอีก 2 ใบ!',
            isDone: () => gameState.phase === 'Battle Phase'
          },
          {
            action: 'ATTACK_LEADER',
            cardId: 'DMM07',
            pointerText: '👆 1. คลิกเลือก "เบลเฟกอร์ บาปเกียจคร้าน" บนสนาม',
            targetPointerText: '👆 2. คลิกโจมตีใส่ Leader อีกฝ่ายเพื่อดูดการ์ดครบ 15 ใบชนะเกม!',
            title: 'สเต็ป 3/3: สั่ง "เบลเฟกอร์" โจมตีดูดการ์ดเข้ามิติมืดครบ 15 ใบ ชนะเกมทันที!',
            desc: 'คลิกที่ "เบลเฟกอร์ บาปเกียจคร้าน" บนสนาม แล้วคลิกโจมตีที่ Leader ของ AI -> สกิลออโต้ของเบลเฟกอร์จะดูดใบบนสุดของทั้ง 2 ฝั่งเข้ามิติมืดจนครบ 15 ใบ และชนะเกมด้วย "ดินแดนปีศาจ" ทันที!',
            isDone: () => gameState.gameOver
          }
        ];
        break;
      }

      case 'demon_satan_win': {
        p.leader.hp = 1; // เงื่อนไขซาตาน: เลือดเราเหลือ 1 HP
        p.board = [makeCard('DMM04'), null, null]; // ซาตาน บาปโทสะ บนสนาม
        p.hand = [makeCard('DMM01'), makeCard('DMM02'), makeCard('DMM03'), makeCard('DMM05'), makeCard('DMM06')]; // มือครบ 5 ใบ
        ai.board = [makeCard('M01'), makeCard('M02'), makeCard('M05')]; // AI มีมอนสเตอร์เต็ม 3 ช่อง
        ai.hand = [makeCard('S01'), makeCard('S02'), makeCard('S03')];
        ai.leader.hp = 1;
        steps = [
          {
            action: 'CLICK_BOARD_UNIT',
            cardId: 'DMM04',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่ "ซาตาน บาปโทสะ" บนสนาม',
            choicePointerText: '👆 2. กดใช้สกิล [1 เกม] ล้างสนามและทำลายมือคู่แข่ง!',
            title: 'สเต็ป 1/3: กดสกิล [1 เกม] ของ "ซาตาน บาปโทสะ" กวาดเรียบทั้งสนามและมือ AI!',
            desc: 'เมื่อเลือดเราเหลือ 1 HP ให้คลิกที่ "ซาตาน บาปโทสะ" บนสนาม -> กดยืนยันทิ้งมือ 5 ใบเพื่อทำลายมอนสเตอร์ใบอื่นทุกใบบนสนาม และบังคับ AI ทิ้งมือ 3 ใบจนหมดมือ!',
            isDone: () => !!p.satanOncePerGameUsed && ai.board.every(m => m === null)
          },
          {
            action: 'NEXT_PHASE',
            pointerText: '👆 กดปุ่มเข้าสู่ Battle Phase ตรงนี้!',
            title: 'สเต็ป 2/3: กดปุ่มเปลี่ยนเฟสเข้าสู่ Battle Phase',
            desc: 'ตอนนี้สนามของ AI ถูกทำลายจนโล่งหมดแล้ว กดปุ่มสีฟ้าเพื่อเข้าสู่ Battle Phase!',
            isDone: () => gameState.phase === 'Battle Phase'
          },
          {
            action: 'ATTACK_LEADER',
            cardId: 'DMM04',
            pointerText: '👆 1. คลิกเลือก "ซาตาน บาปโทสะ" บนสนาม',
            targetPointerText: '👆 2. คลิกโจมตีที่ Leader ของ AI เพื่อปิดเกม!',
            title: 'สเต็ป 3/3: สั่ง "ซาตาน บาปโทสะ" โจมตีปิดเกมใส่ Leader ของ AI!',
            desc: 'คลิกที่ "ซาตาน บาปโทสะ" บนสนาม แล้วคลิกโจมตีที่ Leader ของ AI เพื่อคว้าชัยชนะ!',
            isDone: () => gameState.gameOver || ai.leader.hp <= 0
          }
        ];
        break;
      }

      // ==================== เด็คโอ๊ต (L06) ====================
      case 'oat_topdeck_bank': {
        p.hand = [makeCard('OM02')]; // ไอแบงค์บ้าเกม บนมือ
        // เรียง 2 ใบบนสุดของกองให้เป็น OM01 (ไอโอ๊ตบ้าการ์ตูน) และ OS02 (สงครามความบ้า)
        p.deck.push(makeCard('OM06'), makeCard('OM01'), makeCard('OS02'));
        steps = [
          {
            action: 'WAIT_CHOICE',
            choiceOptionIndex: 0,
            choicePointerText: '👆 กดเลือกหยิบเวทขึ้นมือ แล้วเลือก "วางไว้บนสุดของกองการ์ด"!',
            title: 'สเต็ป 1/2: สกิลเข้าเทิร์นของ "ไอโอ๊ตบ้าทุกสิ่ง" เรียง "ไอโอ๊ตบ้าการ์ตูน" ไว้บนสุดของกอง!',
            desc: 'หน้าต่างสกิลออโต้ต้นเทิร์นของ Leader เปิดการ์ด 2 ใบบนสุด -> กดเลือกหยิบการ์ดเวทมนตร์ขึ้นมือ แล้วกดเลือก "⬆️ วางไว้บนสุดของกองการ์ด" เพื่อให้ "ไอโอ๊ตบ้าการ์ตูน" รออยู่ใบบนสุด!',
            isDone: () => !isChoiceModalOpen() && p.hand.some(c => c && c.id === 'OS02')
          },
          {
            action: 'SUMMON_HAND',
            cardId: 'OM02',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกเลือก "ไอแบงค์บ้าเกม" บนมือ',
            slotPointerText: '👆 2. คลิกวางลงช่องว่างบนสนามเรา!',
            choicePointerText: '👆 3. กดเลือกคอล "ไอโอ๊ตบ้าการ์ตูน" ลงสนามฟรี!',
            title: 'สเต็ป 2/2: อัญเชิญ "ไอแบงค์บ้าเกม" เปิดท็อปกองคอล "ไอโอ๊ตบ้าการ์ตูน" ติดเกราะอมตะ!',
            desc: 'คลิกเลือก "ไอแบงค์บ้าเกม" บนมือแล้ววางลงสนาม -> สกิลจะเปิด 2 ใบบนสุด ให้กดเลือกคอล "ไอโอ๊ตบ้าการ์ตูน" ลงสนามฟรี (ได้พลัง +2 เป็น Power 3 และเกราะอมตะ 1 ครั้ง/เทิร์น)!',
            isDone: () => p.board.some(m => m && m.id === 'OM01') && !isChoiceModalOpen() && !gameState.pendingAction
          }
        ];

        // เรียกสกิลต้นเทิร์นของ L06 ทันทีที่เริ่มซ้อมคอมโบนี้
        renderGame();
        guidedSession = {
          mode: 'combo',
          id: comboId,
          badgePrefix: '🎮 ซ้อมคอมโบเด็คโอ๊ต',
          title: foundCombo.title,
          stepIndex: 0,
          steps
        };
        renderGuidedCoachBar();
        // รอป้าย "เทิร์นของคุณ" หายก่อน ไม่งั้นป้ายทับหน้าต่างเลือกการ์ด
        const oatSession = guidedSession;
        setTimeout(() => {
          if (guidedSession !== oatSession) return; // ออก/เริ่มคอมโบอื่นไปแล้ว
          triggerOatLeaderStartTurn(p, () => {
            renderGame();
            checkAndAdvanceGuidedStep();
          });
        }, 1300);
        updateGuidedVisualPointer();
        return;
      }

      case 'oat_arm_triple': {
        // สนามมี 3 ช่อง: ไออาร์ม + อีก 2 ใบ จึงปลดผลได้มากสุด 2 ข้อ (ถ้าวางทับไอโอ๊ต/แบงค์/จิต ใบนั้นจะหายก่อนเช็กเงื่อนไข)
        p.board = [makeCard('OM01'), makeCard('OM03'), null]; // โอ๊ต + จิต + ช่องว่างไว้ลงไออาร์ม
        p.hand = [makeCard('OM04'), makeCard('OM03')]; // ไออาร์ม + ไอจิตบ้ากามใบที่ 2
        p.graveyard = [makeCard('OS02')]; // การ์ดในนรกให้ไออาร์มเก็บขึ้นมือ
        ai.board = [makeCard('M01'), makeCard('M05'), makeCard('M06')]; // มอนสเตอร์ AI 3 ใบไว้ดูผลลดพลังหมู่
        steps = [
          {
            action: 'SUMMON_HAND',
            cardId: 'OM04',
            targetSlot: 2,
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกเลือก "ไออาร์มบ้าการ์ดเกม" บนมือ',
            slotPointerText: '👆 2. คลิกวางลงช่องว่าง (ช่องที่ 3)!',
            choicePointerText: '👆 3. กดเลือกเก็บการ์ดจากนรกขึ้นมือ!',
            title: 'สเต็ป 1/2: อัญเชิญ "ไออาร์มบ้าการ์ดเกม" ปลดล็อกผลของโอ๊ต + จิต!',
            desc: 'บนสนามมี "ไอโอ๊ตบ้าการ์ตูน" + "ไอจิตบ้ากาม" -> ลง "ไออาร์มบ้าการ์ดเกม" ในช่องว่าง: ผล 1 เก็บการ์ดจากนรกขึ้นมือ 1 ใบ + ผล 3 ศัตรูทุกใบพลัง -1 และอัปเกรดสกิลไอจิตให้ลดพลังทุกใบ (สนามมี 3 ช่อง จึงปลดได้ 2 ใน 3 ผล)',
            isDone: () => p.board.some(m => m && m.id === 'OM04') && !!p.jitCrazyUpgraded && !isChoiceModalOpen()
          },
          {
            action: 'SUMMON_HAND',
            cardId: 'OM03',
            targetSlot: 1,
            pointerText: '👆 1. คลิกเลือก "ไอจิตบ้ากาม" บนมือ',
            slotPointerText: '👆 2. คลิกวางทับไอจิตใบเดิม (ช่องที่ 2)!',
            title: 'สเต็ป 2/2: ลง "ไอจิตบ้ากาม" ใบที่ 2 ใช้สกิลที่อัปเกรดแล้ว ลดพลังศัตรูทุกใบ!',
            desc: 'คลิกเลือก "ไอจิตบ้ากาม" บนมือ แล้ววางทับไอจิตใบเดิมในช่องที่ 2 -> สกิลที่อัปเกรดแล้วจะลดพลังมอนสเตอร์ AI ทุกใบอีก -1 พร้อมกัน!',
            isDone: () => ai.board.filter(Boolean).every(m => (m.tempPowerMod || 0) <= -2)
          }
        ];
        break;
      }

      case 'oat_nuea_clip': {
        p.board = [makeCard('OM01'), null, null]; // มีไอโอ๊ตบ้าการ์ตูนบนสนาม (เงื่อนไขร่าย OS01 ท่าไม้ตาย(มั้ง))
        p.hand = [makeCard('OM05'), makeCard('OS01'), makeCard('OM06')]; // ไอเหนือผู้มีคลิปแปลก + ท่าไม้ตาย(มั้ง)
        p.deck.push(makeCard('OM03'), makeCard('OM04'), makeCard('OS02')); // มี OS02 สงครามความบ้า ใน 3 ใบบนสุดของกอง
        p.graveyard = [makeCard('OM01'), makeCard('OM02')]; // ให้ OS02 ดึงโอ๊ต+แบงค์ขึ้นมือจนมีมือครบ 3 ใบไว้จ่ายค่าร่าย OS01!
        ai.board = [makeCard('M01'), makeCard('M05'), null];
        steps = [
          {
            action: 'SUMMON_HAND',
            cardId: 'OM05',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกเลือก "ไอเหนือผู้มีคลิปแปลก" บนมือ',
            slotPointerText: '👆 2. คลิกวางลงช่องว่างบนสนามเรา!',
            choicePointerText: '👆 3. กดหยิบเวท "สงครามความบ้า" ขึ้นมือ!',
            title: 'สเต็ป 1/3: อัญเชิญ "ไอเหนือผู้มีคลิปแปลก" เปิดท็อป 3 ใบหยิบเวทมนตร์ขึ้นมือ!',
            desc: 'คลิกเลือก "ไอเหนือผู้มีคลิปแปลก" บนมือแล้ววางลงช่องว่างบนสนาม -> กดเลือกหยิบการ์ดเวท "สงครามความบ้า" ขึ้นมือฟรี!',
            isDone: () => p.board.some(m => m && m.id === 'OM05') && p.hand.some(c => c && c.id === 'OS02') && !isChoiceModalOpen()
          },
          {
            action: 'CLICK_BOARD_UNIT',
            cardId: 'OM05',
            choiceKeywords: ['ยืนยัน', 'สงครามความบ้า'], // หน้าต่างที่ 2 เรียงเวทตามมือ: หาเวทจากชื่อ
            pointerText: '👆 1. คลิกที่ "ไอเหนือผู้มีคลิปแปลก" บนสนาม',
            choicePointerText: '👆 2. กดใช้สกิลร่ายเวทฟรีไม่เสียโควต้า!',
            pendingHandCardId: 'OS02',
            pendingPointerText: '👆 3. คลิกเลือกเวท "สงครามความบ้า" บนมือเพื่อร่ายฟรี!',
            title: 'สเต็ป 2/3: กดสกิลของ "ไอเหนือผู้มีคลิปแปลก" ร่ายเวท "สงครามความบ้า" ฟรีไม่เสียโควต้า!',
            desc: 'คลิกที่ "ไอเหนือผู้มีคลิปแปลก" บนสนาม -> กดยืนยันใช้สกิล -> แล้วคลิกเลือกการ์ดเวท "สงครามความบ้า" บนมือเพื่อดึงโอ๊ตและแบงค์ขึ้นมือโดยที่โควต้า Normal Spell ยังเป็น 0/1!',
            isDone: () => {
              const nuea = p.board.find(m => m && m.id === 'OM05');
              return !!(nuea && nuea.usedSkills && nuea.usedSkills.nuea_clip_free_spell) && !gameState.pendingAction;
            }
          },
          {
            action: 'CLICK_HAND',
            cardId: 'OS01',
            pointerText: '👆 1. คลิกร่ายเวท "ท่าไม้ตาย(มั้ง)" บนมือ (ใบที่ 2 ของเทิร์น)!',
            pendingPointerText: '👆 2. คลิกทิ้งการ์ดบนมือให้ครบ 3 ใบเพื่อระเบิดสนาม AI!',
            title: 'สเต็ป 3/3: ร่ายเวทใบที่ 2 ในเทิร์นเดียว "ท่าไม้ตาย(มั้ง)" ทำลายสนาม AI ยกแผง!',
            desc: 'เพราะโควต้า Normal Spell ยังเหลือ 0/1 คุณจึงคลิกร่าย "ท่าไม้ตาย(มั้ง)" ต่อได้ทันที -> คลิกทิ้งการ์ดบนมือ 3 ใบเพื่อทำลายมอนสเตอร์บนสนามของ AI ทั้งหมด!',
            isDone: () => p.spellQuota.normalUsed >= 1 && ai.board.every(m => m === null) && !gameState.pendingAction
          }
        ];
        break;
      }

      // ==================== เด็คมาโดกะ (L07) ====================
      case 'madoka_mami_bebe': {
        p.hand = [makeCard('MD01'), makeCard('MD04'), makeCard('MD02')];
        p.deck = [makeCard('MD06'), makeCard('MD05')];
        p.board = [null, null, null];
        ai.board = [makeCard('M01'), null, null];
        steps = [
          {
            action: 'SUMMON_HAND',
            cardId: 'MD01',
            targetSlot: 0,
            pointerText: '👆 1. คลิกเลือก "โทโมเอะ มามิ" บนมือ',
            slotPointerText: '👆 2. คลิกวางลงช่องที่ 1 บนสนามเรา!',
            title: 'สเต็ป 1/3: อัญเชิญ "โทโมเอะ มามิ" ลงสนาม',
            desc: 'คลิกเลือก "โทโมเอะ มามิ" บนมือ แล้วคลิกวางลงช่องที่ 1 บนสนามเรา',
            isDone: () => p.board.some(m => m && m.id === 'MD01')
          },
          {
            action: 'CLICK_BOARD_UNIT',
            cardId: 'MD01',
            choiceOptionIndex: 0,
            pendingHandCardId: 'MD04',
            pointerText: '👆 1. คลิกที่ "โทโมเอะ มามิ" บนสนาม',
            choicePointerText: '👆 2. กดใช้สกิลทิ้งมือ 1 ใบเพื่อเสกเบเบ้!',
            pendingPointerText: '👆 3. คลิกทิ้ง "อาเคมิ โฮมุระ" บนมือเป็นค่าร่าย!',
            title: 'สเต็ป 2/3: ใช้สกิลมามิ เสก "เบเบ้" ลงสนาม & จั่วการ์ดฟรี!',
            desc: 'คลิกที่ "โทโมเอะ มามิ" บนสนาม -> กดยืนยันใช้สกิล -> คลิกทิ้ง "อาเคมิ โฮมุระ" บนมือ -> เลือกอัญเชิญ "เบเบ้" ลงสนาม -> สกิลเบเบ้จะทำงานจั่วการ์ด 1 ใบและมามิพลัง +1!',
            isDone: () => p.board.some(m => m && m.id === 'MD06') && !gameState.pendingAction && !isChoiceModalOpen()
          },
          {
            action: 'SUMMON_HAND',
            cardId: 'MD02',
            targetSlot: 2,
            pointerText: '👆 1. คลิกเลือก "มิกิ ซายากะ" บนมือ',
            slotPointerText: '👆 2. คลิกวางลงช่องที่ 3 บนสนามเรา!',
            pendingPointerText: '👆 3. คลิกทำลายมอนสเตอร์ของอีกฝ่าย!',
            title: 'สเต็ป 3/3: อัญเชิญ "มิกิ ซายากะ" ทำลายยูนิตของอีกฝ่าย!',
            desc: 'คลิกเลือก "มิกิ ซายากะ" บนมือ -> คลิกวางลงช่องที่ 3 บนสนามเรา -> แล้วคลิกทำลายมอนสเตอร์ของ AI!',
            isDone: () => p.board.some(m => m && m.id === 'MD02') && ai.board.every(m => m === null) && !gameState.pendingAction
          }
        ];
        break;
      }

      case 'madoka_akuma_homura': {
        p.board = [makeCard('MD05'), makeCard('MD03'), null];
        p.hand = [makeCard('MD08')];
        ai.board = [makeCard('M01'), null, null];
        ai.leader.hp = 3;
        steps = [
          {
            action: 'NEXT_PHASE',
            pointerText: '👆 กดปุ่มเปลี่ยนเฟสเข้าสู่ Battle Phase!',
            title: 'สเต็ป 1/4: เปลี่ยนเฟสเข้าสู่ Battle Phase',
            desc: 'กดปุ่มเปลี่ยนเฟสเพื่อเข้าสู่ Battle Phase และเตรียมสั่งโจมตีสะสมเงื่อนไขของ อาคุมะ โฮมุระ!',
            isDone: () => gameState.phase === 'Battle Phase'
          },
          {
            action: 'ATTACK_LEADER',
            cardId: 'MD05',
            pointerText: '👆 1. คลิกที่ "ซากุระ เคียวโกะ" เพื่อสั่งโจมตี',
            targetPointerText: '👆 2. คลิกโจมตีใส่ Leader ของ AI!',
            title: 'สเต็ป 2/4: โจมตีครั้งที่ 1 ด้วย "ซากุระ เคียวโกะ"',
            desc: 'คลิกที่ "ซากุระ เคียวโกะ" บนสนาม แล้วคลิกโจมตีใส่ Leader ของ AI!',
            isDone: () => p.attacksThisTurn >= 1
          },
          {
            action: 'ATTACK_LEADER',
            cardId: 'MD03',
            pointerText: '👆 1. คลิกที่ "คานาเมะ มาโดกะ" เพื่อสั่งโจมตี',
            targetPointerText: '👆 2. คลิกโจมตีใส่ Leader ของ AI!',
            title: 'สเต็ป 3/4: โจมตีครั้งที่ 2 ด้วย "คานาเมะ มาโดกะ" เพื่อปลดล็อกโฮมุระ!',
            desc: 'คลิกที่ "คานาเมะ มาโดกะ" บนสนาม แล้วคลิกโจมตีใส่ Leader ของ AI! (เมื่อโจมตีครบ 2 ครั้ง สกิลของ อาคุมะ โฮมุระ บนมือจะเรืองแสงสีม่วง)',
            isDone: () => p.attacksThisTurn >= 2
          },
          {
            action: 'CLICK_HAND',
            cardId: 'MD08',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่ "อาคุมะ โฮมุระ" บนมือที่เรืองแสง!',
            choicePointerText: '👆 2. กดยืนยันอัญเชิญอาคุมะ โฮมุระ!',
            pendingBoardCardId: 'MD05',
            pendingPointerText: '👆 3. คลิกเลือกมอนสเตอร์เรา 1 ใบส่งลงนรก!',
            title: 'สเต็ป 4/4: สั่งใช้ อาคุมะ โฮมุระ จากมือ ทำลายยูนิต AI & โจมตีปิดเกม!',
            desc: 'คลิกที่ "อาคุมะ โฮมุระ" บนมือ -> กดยืนยันใช้สกิล -> คลิกส่ง "ซากุระ เคียวโกะ" ลงนรก 1 ใบ -> วางโฮมุระลงสนาม -> ทำลายมอนสเตอร์ของ AI -> แล้วสั่งโฮมุระโจมตีปิดเกม!',
            isDone: () => p.board.some(m => m && m.id === 'MD08') && !gameState.pendingAction
          }
        ];
        break;
      }

      // ==================== เด็ครางดาว (L08) ====================
      case 'rangdao_sunday_himeko': {
        p.board = [makeCard('RD05'), null, null]; // HIMEKO บนสนาม
        p.hand = [makeCard('RD07')];               // SUNDAY บนมือ
        p.graveyard = [makeCard('RD01')];          // TRAILBLAZER ในนรก (รอซันเดย์เก็บขึ้นมือ)
        ai.board = [makeCard('DN02'), null, null]; // ยูนิตศัตรูให้ทำลาย (ไดโนเสาร์)
        ai.leader.hp = 3;
        steps = [
          {
            action: 'CLICK_BOARD_UNIT',
            cardId: 'RD05',
            choiceKeywords: ['ยืนยัน', 'ทิ้งการ์ด', 'ทำลายยูนิต'],
            pointerText: '👆 1. คลิกที่ "HIMEKO" บนสนาม',
            choicePointerText: '👆 2. คลิกยืนยันใช้สกิล HIMEKO',
            pendingPointerText: '👆 3. คลิกเลือกทิ้ง "SUNDAY" บนมือ',
            title: 'สเต็ป 1/2: ใช้สกิล HIMEKO ทิ้ง "SUNDAY" ทำลายยูนิตศัตรู & ทริกเกอร์สกิลซันเดย์!',
            desc: 'คลิกที่ "HIMEKO" บนสนาม -> กดยืนยันใช้สกิล -> คลิกทิ้ง "SUNDAY" บนมือ -> คลิกทำลายยูนิตของ AI 1 ใบ!',
            isDone: () => p.graveyard.some(c => c && c.id === 'RD07') && ai.board.every(m => m === null) && !gameState.pendingAction
          },
          {
            action: 'CLICK_CHOICE',
            choiceKeywords: ['TRAILBLAZER', 'นำ', 'ขึ้นมือ'],
            choicePointerText: '👆 คลิกเลือกนำ "TRAILBLAZER" จากนรกกลับขึ้นมือ!',
            title: 'สเต็ป 2/2: สกิลออโต้ของ SUNDAY ทำงาน! ดึงยูนิตจากนรกกลับขึ้นมือ & พลังทีม +1 ถาวร!',
            desc: 'เมื่อ Sunday ถูกทิ้งลงนรก สกิลออโต้จะทำงานทันที! ให้คลิกเลือกนำ "TRAILBLAZER" จากนรกกลับขึ้นมือ (และสังเกตว่า HIMEKO จะได้รับพลังโจมตี +1 จากสกิลต่อเนื่องของ Sunday ในนรกด้วย)!',
            isDone: () => p.hand.some(c => c && c.id === 'RD01')
          }
        ];
        break;
      }

      case 'rangdao_danheng_protection': {
        p.board = [makeCard('RD02'), null, null]; // MARCH 7TH บนสนาม
        p.hand = [makeCard('RD04')];               // DAN HENG จ้าวทรนง บนมือ
        ai.board = [makeCard('DN03'), null, null]; // ยูนิต AI (ไทรเซราทอปส์ ไม่มีสกิลกวน)
        ai.board[0].state = 'Rest';                // พักอยู่เพื่อไม่ให้ Intercept ขัดขวาง
        ai.leader.hp = 5;
        ai.hand = [];
        ai.deck = [];
        ai.leader.abilityUsedThisTurn = true;
        steps = [
          {
            action: 'SUMMON_HAND',
            cardId: 'RD04',
            pointerText: '👆 1. คลิกเลือก "DAN HENG จ้าวทรนงคงปฐพี" บนมือ',
            slotPointerText: '👆 2. คลิกวางลงช่องว่างบนสนามเรา!',
            title: 'สเต็ป 1/4: อัญเชิญ DAN HENG จ้าวทรนงคงปฐพี ป้องกันสกิลทำลายยกแผง!',
            desc: 'คลิกเลือก "DAN HENG จ้าวทรนงคงปฐพี" บนมือ แล้ววางลงสนาม -> ความสามารถต่อเนื่องจะคุ้มกันยูนิตฝั่งเราทุกใบไม่ให้ถูกทำลายด้วยสกิลการ์ด!',
            isDone: () => p.board.some(m => m && m.id === 'RD04')
          },
          {
            action: 'CLICK_BOARD_UNIT',
            cardId: 'RD02',
            pendingBoardCardId: 'RD04',
            choiceKeywords: ['ยืนยัน', 'ไม่ถูกทำลาย', 'เกราะ'],
            pointerText: '👆 1. คลิกที่ "MARCH 7TH" บนสนาม',
            choicePointerText: '👆 2. คลิกยืนยันใช้สกิลมอบเกราะ',
            pendingPointerText: '👆 3. คลิกเลือก "DAN HENG จ้าวทรนง" เพื่อรับเกราะ!',
            title: 'สเต็ป 2/4: ใช้สกิล MARCH 7TH มอบเกราะไม่ถูกทำลายจากการต่อสู้!',
            desc: 'คลิกที่ "MARCH 7TH" บนสนาม -> กดยืนยันใช้สกิล -> คลิกเลือก "DAN HENG จ้าวทรนงคงปฐพี" เพื่อมอบเกราะป้องกันการถูกทำลายจากการต่อสู้ 1 ครั้ง!',
            isDone: () => p.board.some(m => m && m.id === 'RD04' && (m.indestructibleUntilNextTurn || m.indestructibleShield))
          },
          {
            action: 'ATTACK_LEADER',
            cardId: 'RD04',
            pointerText: '👆 1. คลิกที่ "DAN HENG จ้าวทรนงคงปฐพี"',
            targetPointerText: '👆 2. คลิกโจมตีใส่ Leader ของ AI!',
            title: 'สเต็ป 3/4: สั่ง DAN HENG โจมตีเพื่อเปลี่ยนเป็นสภาพเรสต์ (Rest)',
            desc: 'เปลี่ยนเฟสเข้าสู่ Battle Phase แล้วคลิกที่ "DAN HENG จ้าวทรนงคงปฐพี" สั่งโจมตีใส่ Leader ของ AI -> ยูนิตจะโจมตีและเปลี่ยนสภาพเป็นเรสต์ (Rest)!',
            isDone: () => p.attacksThisTurn >= 1 && p.board.some(m => m && m.id === 'RD04' && m.state === 'Rest')
          },
          {
            action: 'NEXT_PHASE',
            pointerText: '👆 กดปุ่มเปลี่ยนเฟสจบเทิร์น เพื่อดูสกิลออโต้ทำงาน!',
            title: 'สเต็ป 4/4: จบเทิร์นเราเพื่อสแตร์น DAN HENG กลับขึ้นมาอัตโนมัติ!',
            desc: 'กดปุ่มเปลี่ยนเฟสจบเทิร์นเรา -> สกิลออโต้ของ "DAN HENG จ้าวทรนงคงปฐพี" จะทำงานทันที สแตร์น (Stand) ตัวเองกลับขึ้นมาอัตโนมัติ พร้อมตั้งรับหรือบล็อกในเทิร์นคู่แข่ง!',
            isDone: () => p.board.some(m => m && m.id === 'RD04' && m.state === 'Stand') && (gameState.turnCount > 1 || gameState.activeTurn === 'ai' || gameState.phase === 'End Phase')
          }
        ];
        break;
      }

      case 'rangdao_pompom_express': {
        p.leader.hp = 2;
        p.board = [makeCard('RD05'), null, null]; // HIMEKO บนสนาม
        p.hand = [makeCard('RD10'), makeCard('RD01'), makeCard('RD09')]; // POM POM + เผ่ารางดาวไว้ทิ้ง + ASTRAL EXPRESS
        ai.board = [makeCard('DN03'), null, null]; // ยูนิต AI (ไทรเซราทอปส์ Power 2 ไม่มีสกิลกดใช้)
        ai.hand = [];
        ai.deck = [];
        ai.leader.abilityUsedThisTurn = true;
        ai.leader.hp = 4;
        steps = [
          {
            action: 'NEXT_PHASE',
            pointerText: '👆 กดปุ่มเปลี่ยนเฟสไปจนจบเทิร์น เพื่อให้ AI โจมตีมา!',
            title: 'สเต็ป 1/4: จบเทิร์นเพื่อล่อให้ AI โจมตีเข้ามา',
            desc: 'ตอนนี้เรามีเวทรีแอค "POM POM" และการ์ดเผ่ารางดาวบนมือ -> กดปุ่มเปลี่ยนเฟสไปจนจบเทิร์น เพื่อรอให้ AI โจมตีเข้ามา!',
            isDone: () => gameState.activeTurn === 'ai'
          },
          {
            action: 'WAIT_REACTION',
            choiceKeywords: ['POM POM', 'TRAILBLAZER', 'รางดาว'],
            choicePointerText: '👆 คลิกเลือกร่าย "POM POM" ป้องกันการโจมตี!',
            title: 'สเต็ป 2/4: ร่ายเวทรีแอค "POM POM" ยกเลิกการโจมตีและฟื้นฟู HP ลีดเดอร์ +1!',
            desc: 'เมื่อ AI ประกาศโจมตี หน้าต่างเวทรีแอคจะเด้งขึ้นมา -> ให้คลิกเลือกใช้ "POM POM" แล้วเลือกทิ้งการ์ดรางดาว "TRAILBLAZER" ในหน้าต่างถัดไป เพื่อยกเลิกการโจมตีและฟื้นฟูเลือดลีดเดอร์เรา +1!',
            isDone: () => p.graveyard.some(c => c && c.id === 'RD10') && (gameState.activeTurn === 'player' || gameState.phase === 'Main Phase')
          },
          {
            action: 'CLICK_HAND',
            cardId: 'RD09',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่การ์ดเวท "ASTRAL EXPRESS" บนมือ',
            choicePointerText: '👆 2. กดยืนยันร่ายเวทมนตร์',
            title: 'สเต็ป 3/4: เข้าเทิร์นเรา ร่าย "ASTRAL EXPRESS" บัฟพลัง HIMEKO พุ่งสูง!',
            desc: 'เมื่อเข้าเทิร์นเรา ให้คลิกร่ายเวทมนตร์ "ASTRAL EXPRESS" บนมือ -> สกิลของ HIMEKO จะเพิ่มพลังตัวเอง +2 ทันที และผลของเวทเพิ่มพลังยูนิตรางดาวอีก +1 (รวมเป็น Power 5)!',
            isDone: () => p.spellQuota.normalUsed >= 1 && gameState.activeTurn === 'player'
          },
          {
            action: 'ATTACK_LEADER',
            cardId: 'RD05',
            pointerText: '👆 1. คลิกที่ "HIMEKO" (Power 5)',
            targetPointerText: '👆 2. คลิกโจมตีใส่ Leader ของ AI ปิดเกม!',
            title: 'สเต็ป 4/4: สั่ง HIMEKO (Power 5) โจมตีปิดเกม!',
            desc: 'เปลี่ยนเฟสเข้าสู่ Battle Phase แล้วคลิกที่ "HIMEKO" บนสนามเรา โจมตีใส่ Leader ของ AI เพื่อปิดเกมและคว้าชัยชนะอย่างเด็ดขาด!',
            isDone: () => p.attacksThisTurn >= 1 || gameState.gameOver || gameState.ai.leader.hp <= 0
          }
        ];
        break;
      }

      case 'rangdao_sparkcon_fusion': {
        p.board = [makeCard('BT02_04'), null, null]; // สปาร์กซี่คอน บนสนาม
        p.hand = [makeCard('BT02_08'), makeCard('RD01')]; // มีดสั้นฮิบานะ + การ์ดไว้ทิ้ง
        ai.board = [makeCard('M01'), null, null];
        ai.leader.hp = 3;
        steps = [
          {
            action: 'CLICK_HAND',
            cardId: 'BT02_08',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่การ์ด "มีดสั้นฮิบานะ" บนมือ',
            choicePointerText: '👆 2. กดยืนยันร่ายเวทมนตร์',
            title: 'สเต็ป 1/3: ร่าย "มีดสั้นฮิบานะ" เตรียมคอมโบทิ้งการ์ดทำลายยูนิตศัตรู',
            desc: 'คลิกที่การ์ด "มีดสั้นฮิบานะ" บนมือ -> กดยืนยันร่ายเวทมนตร์!',
            isDone: () => p.spellQuota.normalUsed >= 1
          },
          {
            action: 'ATTACK_LEADER',
            cardId: 'BT02_04',
            pointerText: '👆 1. คลิกที่ "สปาร์กซี่คอน" (Power 3 ไม่รับผลสกิล)',
            targetPointerText: '👆 2. คลิกโจมตีใส่ Leader ของ AI!',
            title: 'สเต็ป 2/3: สั่งสปาร์กซี่คอนโจมตีใส่ Leader ของ AI!',
            desc: 'เปลี่ยนเฟสเข้าสู่ Battle Phase แล้วคลิกที่ "สปาร์กซี่คอน" สั่งโจมตีใส่ Leader ของ AI!',
            isDone: () => p.attacksThisTurn >= 1
          },
          {
            action: 'CLICK_CHOICE',
            choiceKeywords: ['ยืนยัน', 'ทิ้งการ์ด', 'ทำลาย', 'ฮิบานะ'],
            choicePointerText: '👆 คลิกยืนยันทิ้งการ์ดทำลายยูนิต AI!',
            title: 'สเต็ป 3/3: สกิลมีดสั้นฮิบานะทำงาน ทิ้งการ์ด 1 ใบทำลายยูนิต AI 1 ใบ!',
            desc: 'หลังการโจมตีจบ สกิลของมีดสั้นฮิบานะจะทำงาน -> ให้คลิกทิ้งการ์ดบนมือ 1 ใบเพื่อทำลายยูนิตของ AI 1 ใบทันที!',
            isDone: () => ai.board.every(m => m === null) && !gameState.pendingAction
          }
        ];
        break;
      }

      // ==================== เด็คคิลเลอร์ (L09) ====================
      case 'killer_xeno_slasher': {
        p.leader.hp = 2;
        p.board = [makeCard('KL02'), null, null]; // THE SLASHER บนสนาม
        p.graveyard = [makeCard('KL07')];         // THE XENOMORPH ในนรก
        p.hand = [makeCard('KL01'), makeCard('KL12')]; // KL01 ไว้ทิ้งฮีล + KL12 ไว้ร่าย
        ai.board = [makeCard('M01'), null, null]; // บาคุจิตของ AI
        ai.leader.hp = 3;
        steps = [
          {
            action: 'NEXT_PHASE',
            pointerText: '👆 กดปุ่มเปลี่ยนเฟสไปจนจบเทิร์น เพื่อให้ AI โจมตีเข้ามา!',
            title: 'สเต็ป 1/4: จบเทิร์นเพื่อรอให้ AI โจมตีใส่ลีดเดอร์เรา',
            desc: 'จบเทิร์นเพื่อรอให้ AI สั่ง "บาคุจิต" โจมตีเข้ามา (เมื่อหน้าต่างป้องกันเด้งขึ้นมา ให้เลือก "ไม่ขัดขวาง" เพื่อให้ลีดเดอร์เสียเลือด)',
            isDone: () => gameState.activeTurn === 'ai'
          },
          {
            action: 'CLICK_CHOICE',
            choiceKeywords: ['THE XENOMORPH', 'อัญเชิญ', 'สนาม'],
            choicePointerText: '👆 คลิกยืนยันสั่งชุบ THE XENOMORPH ขึ้นมาจากนรก!',
            title: 'สเต็ป 2/4: สั่งใช้ THE XENOMORPH จากนรก ฟื้นขึ้นสู่สนาม & ฮีลเลือด +1!',
            desc: 'เมื่อลีดเดอร์เราเสีย HP หน้าต่างสกิลในนรกจะเด้งขึ้นมา -> ให้คลิกเลือก "อัญเชิญ THE XENOMORPH ลงสนาม" และคลิกทิ้งการ์ดบนมือ 1 ใบเพื่อฟื้นฟูเลือดลีดเดอร์ +1 HP!',
            isDone: () => p.board.some(m => m && (m.id === 'KL07' || (m.name && m.name.includes('XENOMORPH'))))
          },
          {
            action: 'CLICK_HAND',
            cardId: 'KL12',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่การ์ดเวท "OMNIPRESENT EVIL" บนมือ',
            choicePointerText: '👆 2. กดยืนยันร่ายเวทมนตร์',
            title: 'สเต็ป 3/4: เข้าเทิร์นเรา ร่าย "OMNIPRESENT EVIL" บังคับจั่ว 2 ใบ & ยิงเลือด!',
            desc: 'เมื่อเข้าเทิร์นเรา ให้คลิกร่ายเวท "OMNIPRESENT EVIL" บนมือ -> อีกฝ่ายจั่ว 2 ใบและเสีย 1 HP พร้อมทริกเกอร์สกิลของ THE SLASHER ยิงซ้ำอีก 1 HP (รวมเป็น 2 HP)!',
            isDone: () => p.spellQuota.normalUsed >= 1 && gameState.activeTurn === 'player'
          },
          {
            action: 'ATTACK_LEADER',
            cardId: 'KL07',
            pointerText: '👆 1. คลิกที่ "THE XENOMORPH" บนสนาม',
            targetPointerText: '👆 2. คลิกโจมตีใส่ Leader ของ AI ปิดเกม!',
            title: 'สเต็ป 4/4: สั่ง THE XENOMORPH โจมตีปิดเกมคว้าชัยชนะ!',
            desc: 'เปลี่ยนเฟสเข้าสู่ Battle Phase แล้วคลิกที่ "THE XENOMORPH" บนสนามเรา โจมตีใส่ Leader ของ AI เพื่อปิดเกมและคว้าชัยชนะ!',
            isDone: () => p.attacksThisTurn >= 1 || gameState.gameOver || gameState.ai.leader.hp <= 0
          }
        ];
        break;
      }

      case 'killer_blight_trapper': {
        p.board = [makeCard('KL05'), null, null]; // THE BLIGHT (Power 2)
        p.hand = [makeCard('KL04'), makeCard('BT02_15')]; // THE TRAPPER บนมือไว้ทิ้ง + UNBODIED FLESH
        ai.board = [makeCard('NM05'), makeCard('NM05'), null]; // สายลับไพร่เหนือ (Power 1) ให้ทำลาย 2 ตัว
        ai.leader.hp = 2;
        steps = [
          {
            action: 'ATTACK_MONSTER',
            cardId: 'KL05',
            targetBoardCardId: 'NM05',
            pointerText: '👆 1. คลิกที่ "THE BLIGHT" บนสนาม',
            targetPointerText: '👆 2. คลิกโจมตีทำลายยูนิต AI ตัวแรก!',
            title: 'สเต็ป 1/3: สั่ง THE BLIGHT โจมตีทำลายยูนิตฝ่ายตรงข้าม',
            desc: 'เปลี่ยนเฟสเข้าสู่ Battle Phase แล้วคลิกที่ "THE BLIGHT" สั่งโจมตีทำลายยูนิตตัวแรกของ AI!',
            isDone: () => ai.board.filter(Boolean).length <= 1
          },
          {
            action: 'CLICK_CHOICE',
            choiceKeywords: ['ทิ้งการ์ด', 'ทำลาย', 'BLIGHT'],
            choicePointerText: '👆 คลิกยืนยันทิ้ง "THE TRAPPER" บนมือ!',
            title: 'สเต็ป 2/3: สกิล THE BLIGHT ทำงาน! ทิ้ง THE TRAPPER ทำลายยูนิตที่เหลือ!',
            desc: 'เมื่อทำลายยูนิตสำเร็จ สกิลออโต้ของ The Blight จะทำงานทันที -> ให้คลิกยืนยันทิ้ง "THE TRAPPER" บนมือ 1 ใบเพื่อทำลายยูนิตที่เหลือของ AI กวาดล้างสนามจนหมดสิ้น!',
            isDone: () => ai.board.every(m => m === null) && p.graveyard.some(c => c && c.id === 'KL04')
          },
          {
            action: 'CLICK_CHOICE',
            choiceKeywords: ['THE TRAPPER', 'อัญเชิญ', 'สนาม'],
            choicePointerText: '👆 คลิกยืนยันชุบ THE TRAPPER ลงสนามฟรี!',
            title: 'สเต็ป 3/3: สกิล THE TRAPPER ทำงาน! อัญเชิญตัวเองลงสนามฟรีทันที!',
            desc: 'เมื่อ THE TRAPPER ถูกทิ้งลงนรก สกิลออโต้จะทำงานทันที -> คลิกเลือกอัญเชิญ THE TRAPPER ลงสนามฟรี ได้ทั้งล้างสนามศัตรูและได้ยูนิตลงสนามฟรี!',
            isDone: () => p.board.some(m => m && m.id === 'KL04') && !gameState.pendingAction
          }
        ];
        break;
      }

      case 'killer_uroboros_nemesis': {
        p.board = [null, null, null];
        p.hand = [makeCard('BT02_11'), makeCard('KL01')]; // UROBOROS-NE + KL01 ไว้ทิ้งฮีล
        p.graveyard = [makeCard('BT02_12'), makeCard('BT02_13')]; // MASTERMIND + NEMESIS ในนรก
        ai.board = [makeCard('M01'), null, null]; // Bakujit (Power 2)
        ai.hand = [makeCard('M02'), makeCard('M05')]; // 2 cards in hand (player hand 0 < ai hand 2)
        ai.leader.hp = 4;
        steps = [
          {
            action: 'CLICK_HAND',
            cardId: 'BT02_11',
            choiceOptionIndex: 0,
            pointerText: '👆 1. คลิกที่ "THE PROJECT UROBOROS-NE" บนมือ',
            choicePointerText: '👆 2. กดยืนยันสั่งใช้งานจากบนมือ',
            title: 'สเต็ป 1/4: สั่งใช้งาน UROBOROS-NE ส่ง Mastermind & Nemesis เข้ามิติมืด!',
            desc: 'คลิกที่ "THE PROJECT UROBOROS-NE" บนมือ -> กดยืนยันสั่งใช้งาน นำ The Mastermind และ The Nemesis จากนรกเข้าสู่มิติมืดเพื่ออัญเชิญลงสู่สนาม!',
            isDone: () => p.board.some(m => m && m.id === 'BT02_11')
          },
          {
            action: 'CLICK_CHOICE',
            choiceKeywords: ['ทิ้ง', 'ฟื้นฟู', 'HP', '3'],
            choicePointerText: '👆 คลิกเลือกทิ้งการ์ดเพื่อฟื้นฟูเลือดลีดเดอร์ +3 HP!',
            title: 'สเต็ป 2/4: สกิลลงสนาม UROBOROS-NE ทิ้งการ์ด 1 ใบ ฟื้นฟูเลือดลีดเดอร์ +3 HP!',
            desc: 'เมื่อ UROBOROS-NE ลงสนาม สกิลจะทำงานทันที -> คลิกเลือกทิ้งการ์ดบนมือ 1 ใบเพื่อฟื้นฟูเลือดลีดเดอร์เรา +3 HP!',
            isDone: () => p.graveyard.some(c => c && c.id === 'KL01') && !gameState.pendingAction
          },
          {
            action: 'ATTACK_MONSTER',
            cardId: 'BT02_11',
            targetBoardCardId: 'M01',
            pointerText: '👆 1. คลิกที่ "THE PROJECT UROBOROS-NE" (Power 4 ไม่รับผลสกิล)',
            targetPointerText: '👆 2. คลิกโจมตีทำลายยูนิต AI!',
            title: 'สเต็ป 3/4: โจมตีครั้งที่ 1 ทำลายยูนิต AI (สแตร์นลุกขึ้นมาอัตโนมัติ!)',
            desc: 'เปลี่ยนเฟสเข้าสู่ Battle Phase แล้วคลิกสั่ง UROBOROS-NE (Power 4) โจมตีทำลายยูนิต AI -> เมื่อจบการโจมตี สกิลออโต้จะ Stand ตัวเองขึ้นมาใหม่ทันที!',
            isDone: () => p.attacksThisTurn >= 1 && p.board.some(m => m && m.id === 'BT02_11' && m.state === 'Stand')
          },
          {
            action: 'ATTACK_LEADER',
            cardId: 'BT02_11',
            pointerText: '👆 1. คลิกที่ "THE PROJECT UROBOROS-NE" อีกครั้ง',
            targetPointerText: '👆 2. คลิกโจมตีใส่ Leader ของ AI ปิดเกม!',
            title: 'สเต็ป 4/4: โจมตีครั้งที่ 2 ปิดเกมคว้าชัยชนะ!',
            desc: 'คลิกสั่ง UROBOROS-NE ที่ลุกขึ้นมา Stand โจมตีใส่ Leader ของ AI เป็นครั้งที่ 2 เพื่อปิดเกมและคว้าชัยชนะอย่างเด็ดขาด!',
            isDone: () => p.attacksThisTurn >= 2 || gameState.gameOver || gameState.ai.leader.hp <= 0
          }
        ];
        break;
      }
    }

    guidedSession = {
      mode: 'combo',
      id: comboId,
      badgePrefix: `🎮 ซ้อมคอมโบ (${foundDeck.deckName})`,
      liveAI: needsAIAttack,
      title: foundCombo.title,
      stepIndex: 0,
      steps
    };

    renderGame();
    renderGuidedCoachBar();
    updateGuidedVisualPointer();
  }

  function renderComboGuideSection() {
    const tabsBox = document.getElementById('howto-combo-deck-tabs');
    const contentBox = document.getElementById('howto-combo-content');
    if (!tabsBox || !contentBox) return;

    tabsBox.innerHTML = DECK_COMBO_GUIDES.map(d => {
      const lCard = CARD_DATABASE.find(c => c.id === d.leaderId);
      const img = lCard ? lCard.image : 'images/เด็คจิต/1.png';
      return `
        <button type="button" class="lb-combo-deck-pill ${d.leaderId === selectedComboLeaderId ? 'is-active' : ''}" data-combo-leader="${d.leaderId}">
          <img src="${img}" alt="">
          <span>${d.deckName}</span>
        </button>
      `;
    }).join('');

    tabsBox.querySelectorAll('[data-combo-leader]').forEach(btn => {
      btn.onclick = () => {
        selectedComboLeaderId = btn.getAttribute('data-combo-leader') || 'L01';
        renderComboGuideSection();
      };
    });

    const currentDeckGuide = DECK_COMBO_GUIDES.find(d => d.leaderId === selectedComboLeaderId) || DECK_COMBO_GUIDES[0];

    contentBox.innerHTML = `
      <div class="lb-combo-overview">
        <strong>${currentDeckGuide.deckName}</strong>
        <p>${currentDeckGuide.overview}</p>
      </div>
      ${currentDeckGuide.combos.map(combo => {
        const cardsHtml = combo.cards.map((cid, idx) => {
          const cObj = CARD_DATABASE.find(c => c.id === cid);
          if (!cObj) return '';
          const subTxt = cObj.type === 'Monster' ? `Power ${cObj.power}` : (cObj.type === 'Leader' ? `Leader` : cObj.type);
          const arrow = idx < combo.cards.length - 1 ? `<span class="lb-combo-arrow">➔</span>` : '';
          return `
            <div class="lb-combo-mini-card" data-preview-cid="${cObj.id}" title="คลิกเพื่อดูการ์ดใบใหญ่">
              <img src="${cObj.image}" alt="${cObj.name}">
              <div class="lb-combo-mini-meta">
                <b>${cObj.name}</b>
                <small>${subTxt}</small>
              </div>
            </div>
            ${arrow}
          `;
        }).join('');

        return `
          <div class="lb-combo-card">
            <div class="lb-combo-card-head">
              <span class="lb-combo-card-title">${combo.title}</span>
              <button type="button" class="btn lb-combo-practice-btn" data-practice-combo="${combo.id}">
                🎮 จับมือซ้อมคอมโบนี้!
              </button>
            </div>
            <div class="lb-combo-cards-strip">${cardsHtml}</div>
            <ol class="lb-combo-steps-list">
              ${combo.steps.map(s => `<li>${s.replace(/^\d+\.\s*/, '')}</li>`).join('')}
            </ol>
          </div>
        `;
      }).join('')}
    `;

    contentBox.querySelectorAll('[data-preview-cid]').forEach(el => {
      el.onclick = () => {
        const cid = el.getAttribute('data-preview-cid');
        const cObj = CARD_DATABASE.find(c => c.id === cid);
        if (cObj && typeof window.openCardDetailModal === 'function') {
          const howtoDlg = document.getElementById('lb-howto-dialog');
          if (howtoDlg && howtoDlg.open) howtoDlg.close();
          window.openCardDetailModal(cObj, null, el);
        }
      };
    });

    contentBox.querySelectorAll('[data-practice-combo]').forEach(btn => {
      btn.onclick = () => {
        const comboId = btn.getAttribute('data-practice-combo');
        const howtoDlg = document.getElementById('lb-howto-dialog');
        if (howtoDlg && howtoDlg.open) howtoDlg.close();
        startComboPracticeSession(comboId);
      };
    });
  }

  function bindHowtoTabsAndTutorial() {
    const howtoDlg = document.getElementById('lb-howto-dialog');
    if (!howtoDlg) return;

    const tabs = howtoDlg.querySelectorAll('[data-howto-tab]');
    const panes = {
      rules: document.getElementById('howto-pane-rules'),
      zones: document.getElementById('howto-pane-zones'),
      combos: document.getElementById('howto-pane-combos')
    };

    tabs.forEach(tabBtn => {
      if (tabBtn._bofBound) return;
      tabBtn._bofBound = true;
      tabBtn.addEventListener('click', () => {
        const targetKey = tabBtn.getAttribute('data-howto-tab') || 'rules';
        tabs.forEach(b => b.classList.toggle('is-active', b === tabBtn));
        Object.entries(panes).forEach(([k, el]) => {
          if (el) el.style.display = (k === targetKey) ? 'block' : 'none';
        });
        if (targetKey === 'combos') {
          renderComboGuideSection();
        }
      });
    });

    const startTutBtn = document.getElementById('btn-start-interactive-tutorial');
    if (startTutBtn && !startTutBtn._bofBound) {
      startTutBtn._bofBound = true;
      startTutBtn.addEventListener('click', () => {
        startInteractiveTutorial();
      });
    }

    // ผูกกับ renderGame และ showChoiceModal เพื่ออัปเดตตัวชี้เป้าจับมือสอน (👆) ทุกจังหวะอัตโนมัติ
    const origRender = renderGame;
    renderGame = function () {
      origRender();
      if (guidedSession && gameState.player) {
        checkAndAdvanceGuidedStep();
      }
    };

    if (typeof showChoiceModal === 'function' && !showChoiceModal._bofGuidedWrapped) {
      const origShowChoiceModal = showChoiceModal;
      showChoiceModal = function (...args) {
        origShowChoiceModal.apply(this, args);
        if (guidedSession) {
          setTimeout(updateGuidedVisualPointer, 30);
        }
      };
      showChoiceModal._bofGuidedWrapped = true;
    }

    document.addEventListener('click', (e) => {
      if (guidedSession && (e.target.closest('#choice-modal') || e.target.closest('#custom-choice-modal') || e.target.closest('#um-card-grid') || e.target.closest('.choice-modal-box'))) {
        setTimeout(updateGuidedVisualPointer, 20);
      }
    }, true);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bindHowtoTabsAndTutorial);
    } else {
      bindHowtoTabsAndTutorial();
    }
  }

  function abortSession() {
    guidedSession = null;
    clearGuidedHighlights();
    hideTutorialCoachBar();
  }

  window.BOFTutorial = {
    startInteractiveTutorial,
    startComboPracticeSession,
    hideTutorialCoachBar,
    abortSession,
    isTutorialActive: () => !!guidedSession,
    getSession: () => guidedSession,
    // คอมโบที่ต้องให้ AI ตีสวน (liveAI) ต้องปล่อยให้ AI เล่นเทิร์นจริง
    wantsDummyAI: () => !!guidedSession && !guidedSession.liveAI
  };
})();
