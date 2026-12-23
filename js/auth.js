/* ============================================================================
   AUTH & CLOUD PROFILE SYSTEM (BOF)
   ล็อกอินข้ามเครื่องด้วย "ชื่อผู้ใช้ (Username) + รหัสผ่าน (Password)" ไม่ต้องใช้อีเมล!
   ----------------------------------------------------------------------------
   วิธีเปิดใช้งาน Cloud Sync ข้ามเครื่องผ่าน Firebase (ฟรี 100% บน Spark Plan):
   1. ไปที่ https://console.firebase.google.com/ สร้างโปรเจกต์ใหม่
   2. Authentication > Sign-in method > เปิดใช้งาน "Email/Password"
      + Settings > Authorized domains > เพิ่มโดเมนเว็บ (เช่น battleoffriends.github.io)
   3. Firestore Database > Create Database (เลือก asia-southeast3) แล้วตั้ง Security Rules
      ให้เจ้าของบัญชีเข้าถึงได้เฉพาะเอกสารของตัวเอง (รองรับชื่อเอกสารแบบ username__uid และ uid เดิม):
        match /bof_users/{docId} {
          allow read, write: if request.auth != null
            && (docId == request.auth.uid
                || (docId.split('__').size() == 2 && docId.split('__')[1] == request.auth.uid));
        }
   4. Project Settings > สร้าง Web App (</>) แล้วนำค่า firebaseConfig มาวางใน BOF_FIREBASE_CONFIG ด้านล่าง
   * หากยังไม่ได้ใส่ค่า BOF_FIREBASE_CONFIG ระบบจะทำงานโหมดบัญชีประจำเครื่อง + รหัสย้ายเครื่องอัตโนมัติ
   ============================================================================ */
(function () {
  const BOF_FIREBASE_CONFIG = Object.assign({
    apiKey: 'AIzaSyCHqMGBgylo-tXxgklKHzyIKEsgrVHRMvY',
    authDomain: 'bof-tcg.firebaseapp.com',
    projectId: 'bof-tcg',
    storageBucket: 'bof-tcg.firebasestorage.app',
    messagingSenderId: '1079764668843',
    appId: '1:1079764668843:web:c7472f18fea36fea9582ee'
  }, (typeof window !== 'undefined' && window.BOF_FIREBASE_CONFIG) || {});

  const STORAGE_ACCOUNTS_KEY = 'bof_accounts_db_v1';
  const STORAGE_SESSION_KEY = 'bof_active_user_v1';
  const DECK_STORAGE_KEY = 'my_card_game_deck';
  const GUEST_NICK_KEY = 'bof_guest_nickname';
  const LAST_USER_KEY = 'bof_last_username';
  const BOSS_TOWER_PREFIX = 'bof_boss_tower_v1_';
  const PUZZLES_PREFIX = 'bof_puzzles_v1_';

  const AVATAR_LEADERS = [
    { id: 'L01', label: 'เด็คจิต (เดจิต)', image: 'images/thumbs/เด็คจิต/1.webp' },
    { id: 'L02', label: 'เด็คขุนเหนือ', image: 'images/thumbs/เด็คเหนือ/1.webp' },
    { id: 'L03', label: 'เด็ควันสิ้นโลก', image: 'images/thumbs/วันสิ้นโลก/1.webp' },
    { id: 'L04', label: 'เด็คศูนย์วิจัยไดโน', image: 'images/thumbs/ไดโน/1.webp' },
    { id: 'L05', label: 'เด็คปีศาจ', image: 'images/thumbs/เด็คปีศาจ/1.webp' },
    { id: 'L06', label: 'เด็คโอ๊ต', image: 'images/thumbs/เด็คโอ๊ต/1.webp' },
    { id: 'L07', label: 'เด็คมาโดกะ', image: 'images/thumbs/มาโดกะ/1.webp' },
    { id: 'L08', label: 'เด็ครางดาว', image: 'images/รางดาว/1.png' },
    { id: 'L09', label: 'เด็คคิลเลอร์ (ENTITY)', image: 'images/thumbs/Killer/1.webp' }
  ];

  let currentUser = null;
  let authMode = 'login'; // 'login' | 'register'
  let selectedAvatarId = 'L01';
  let firebaseReady = false;
  let fbAuth = null;
  let fbDb = null;
  let pendingAuthNotice = '';

  /* ---------------- ฟังก์ชันช่วยเหลือจัดการข้อมูล ---------------- */
  function isCloudSyncedUser(u) {
    return Boolean(u && u.uid && !String(u.uid).startsWith('local_'));
  }

  function profileProgressScore(p) {
    if (!p || typeof p !== 'object') return 0;
    const cardCopies = p.ownedCards && typeof p.ownedCards === 'object'
      ? Object.values(p.ownedCards).reduce((sum, n) => sum + Number(n || 0), 0)
      : 0;
    const cosmetics = Array.isArray(p.ownedCosmetics) ? p.ownedCosmetics.length : 0;
    return (Number(p.packsOpened || 0) * 10)
      + ((Number(p.wins || 0) + Number(p.losses || 0)) * 5)
      + cardCopies
      + (cosmetics * 10);
  }

  function backupUnsyncedLocalAccount(db, key, localRec) {
    const baseName = String((localRec && localRec.username) || key)
      .replace(/\s*\(เก่าในเครื่อง(?:\s*\d+)?\)\s*$/, '')
      .trim() || key;
    const existing = Object.values(db || {}).find(rec =>
      rec && String(rec.uid || '').startsWith('local_backup_') &&
      rec._backupFromKey === key &&
      Number(rec.createdAt || 0) === Number(localRec.createdAt || 0)
    );
    if (existing) return existing.username;

    let suffix = 0;
    let backupUsername = `${baseName} (เก่าในเครื่อง)`;
    let backupKey = usernameKey(backupUsername);
    while (db[backupKey]) {
      suffix++;
      backupUsername = `${baseName} (เก่าในเครื่อง ${suffix})`;
      backupKey = usernameKey(backupUsername);
    }
    const extras = readUserExtraProgress(key);
    const btProg = extras.bossTowerProgress || localRec.bossTowerProgress || null;
    const pzProg = extras.puzzleProgress || localRec.puzzleProgress || null;
    db[backupKey] = {
      ...localRec,
      uid: `local_backup_${Date.now()}`,
      username: backupUsername,
      _backupFromKey: key,
      bossTowerProgress: btProg,
      puzzleProgress: pzProg
    };
    writeUserExtraProgress(backupKey, btProg, pzProg);
    return backupUsername;
  }

  function isFirebaseConfigured() {
    return Boolean(
      BOF_FIREBASE_CONFIG.apiKey &&
      BOF_FIREBASE_CONFIG.projectId &&
      !BOF_FIREBASE_CONFIG.apiKey.includes('YOUR_')
    );
  }

  function normalizeUsername(raw) {
    return String(raw || '').trim();
  }

  function usernameKey(raw) {
    return normalizeUsername(raw).toLowerCase();
  }

  // แปลงชื่อผู้ใช้ (ทั้งภาษาไทย/อังกฤษ) ให้เป็นอีเมลจำลองที่ Firebase Auth รองรับได้ 100% เบื้องหลัง
  function usernameToSyntheticEmail(username) {
    const key = usernameKey(username);
    const bytes = new TextEncoder().encode(key);
    let hex = '';
    for (const b of bytes) hex += b.toString(16).padStart(2, '0');
    return `u_${hex}@bof-tcg.app`;
  }

  function syntheticEmailToUsernameKey(email) {
    const m = /^u_([0-9a-f]+)@bof-tcg\.app$/i.exec(String(email || '').trim());
    if (!m || m[1].length % 2 !== 0) return '';
    try {
      const hex = m[1];
      const bytes = new Uint8Array(hex.length / 2);
      for (let i = 0; i < hex.length; i += 2) {
        bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
      }
      return new TextDecoder().decode(bytes);
    } catch (e) {
      return '';
    }
  }

  // สร้างรหัสเอกสาร Firestore แบบ "ชื่อผู้ใช้__UID" เพื่อให้อ่านชื่อคนเล่นได้ทันทีใน Console โดยยังล็อกสิทธิ์ 100%
  function getCloudDocId(uid, username) {
    if (!uid) return '';
    let base = usernameKey(username || '');
    if (!base && fbAuth && fbAuth.currentUser && fbAuth.currentUser.email) {
      base = syntheticEmailToUsernameKey(fbAuth.currentUser.email);
    }
    const safe = base
      .replace(/[\/\\]+/g, '-')
      .replace(/__+/g, '_')
      .replace(/^_+|_+$/g, '')
      .replace(/^\.+$/, 'user')
      .trim();
    return safe ? `${safe}__${uid}` : uid;
  }

  function mapFirebaseAuthError(err, fallbackMsg) {
    const code = err && err.code ? String(err.code) : '';
    if (code === 'auth/email-already-in-use') return 'ชื่อผู้ใช้นี้มีคนใช้แล้ว กรุณาตั้งชื่ออื่นหรือกดเข้าสู่ระบบ';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';
    }
    if (code === 'auth/weak-password') return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
    if (code === 'auth/too-many-requests') return 'ลองเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่';
    if (code === 'auth/network-request-failed') return 'เชื่อมต่ออินเทอร์เน็ตไม่ได้ กรุณาตรวจสอบสัญญาณแล้วลองใหม่';
    return (err && err.message) || fallbackMsg || 'เกิดข้อผิดพลาดในการเชื่อมต่อบัญชี';
  }

  function readUserExtraProgress(uKey) {
    const out = { bossTowerProgress: null, puzzleProgress: null };
    if (!uKey) return out;
    try {
      const bt = localStorage.getItem(BOSS_TOWER_PREFIX + uKey);
      if (bt) out.bossTowerProgress = JSON.parse(bt);
    } catch (e) {}
    try {
      const pz = localStorage.getItem(PUZZLES_PREFIX + uKey);
      if (pz) out.puzzleProgress = JSON.parse(pz);
    } catch (e) {}
    return out;
  }

  function writeUserExtraProgress(uKey, btProg, pzProg) {
    if (!uKey) return;
    try {
      if (btProg && typeof btProg === 'object') {
        localStorage.setItem(BOSS_TOWER_PREFIX + uKey, JSON.stringify(btProg));
      }
    } catch (e) {}
    try {
      if (pzProg && typeof pzProg === 'object') {
        localStorage.setItem(PUZZLES_PREFIX + uKey, JSON.stringify(pzProg));
      }
    } catch (e) {}
  }

  function buildCloudProfilePayload(profile) {
    const key = usernameKey(profile.username);
    const extras = readUserExtraProgress(key);
    const deckSlots = (window.BOFDeckSlots && typeof window.BOFDeckSlots.exportState === 'function')
      ? window.BOFDeckSlots.exportState()
      : (profile.deckSlots || null);
    // กันรูป base64 ขนาดใหญ่เกินไป (Firestore จำกัด 1MB ต่อเอกสาร)
    const safeCustomAvatar = (typeof profile.customAvatar === 'string' && profile.customAvatar.length <= 260000)
      ? profile.customAvatar
      : null;
    return {
      username: profile.username,
      avatarId: profile.avatarId || 'L01',
      starterDeckId: profile.starterDeckId || profile.avatarId || 'L01',
      customAvatar: safeCustomAvatar,
      wins: Number(profile.wins || 0),
      losses: Number(profile.losses || 0),
      matches: Number(profile.matches || 0),
      coins: typeof profile.coins === 'number' ? profile.coins : 2000,
      shards: typeof profile.shards === 'number' ? profile.shards : 150,
      pity: profile.pity || {},
      ownedCards: profile.ownedCards || null,
      ownedDecks: profile.ownedDecks || null,
      packsOpened: Number(profile.packsOpened || 0),
      lastDailyClaimDate: profile.lastDailyClaimDate || '',
      dailyProgress: profile.dailyProgress || null,
      claimedQuests: profile.claimedQuests || {},
      weeklyProgress: profile.weeklyProgress || null,
      claimedWeekly: profile.claimedWeekly || {},
      ownedCosmetics: profile.ownedCosmetics || null,
      equippedCosmetics: profile.equippedCosmetics || null,
      savedDeck: profile.savedDeck || null,
      deckSlots: deckSlots || null,
      bossTowerProgress: extras.bossTowerProgress || profile.bossTowerProgress || null,
      puzzleProgress: extras.puzzleProgress || profile.puzzleProgress || null,
      createdAt: profile.createdAt || Date.now(),
      updatedAt: profile.updatedAt || Date.now()
    };
  }

  function hydrateProfileFromCloud(uid, fallbackUsername, data) {
    const d = data && typeof data === 'object' ? data : {};
    const username = d.username || fallbackUsername;
    const fallbackLeader = d.avatarId || 'L01';
    const fallbackStarter = buildStarterDeckAndCollection(fallbackLeader);
    const profile = {
      uid,
      username,
      avatarId: fallbackLeader,
      starterDeckId: d.starterDeckId || fallbackLeader,
      customAvatar: d.customAvatar || null,
      coins: typeof d.coins === 'number' ? d.coins : 2000,
      shards: typeof d.shards === 'number' ? d.shards : 150,
      pity: d.pity || {},
      ownedCards: d.ownedCards || fallbackStarter.starterOwned,
      ownedDecks: d.ownedDecks || null,
      packsOpened: Number(d.packsOpened || 0),
      wins: Number(d.wins || 0),
      losses: Number(d.losses || 0),
      matches: Number(d.matches || 0),
      lastDailyClaimDate: d.lastDailyClaimDate || '',
      dailyProgress: d.dailyProgress || null,
      claimedQuests: d.claimedQuests || {},
      weeklyProgress: d.weeklyProgress || null,
      claimedWeekly: d.claimedWeekly || {},
      ownedCosmetics: d.ownedCosmetics || null,
      equippedCosmetics: d.equippedCosmetics || null,
      savedDeck: d.savedDeck || fallbackStarter.starterDeck,
      deckSlots: d.deckSlots || null,
      bossTowerProgress: d.bossTowerProgress || null,
      puzzleProgress: d.puzzleProgress || null,
      createdAt: d.createdAt || Date.now(),
      updatedAt: d.updatedAt || Date.now()
    };
    writeUserExtraProgress(usernameKey(username), profile.bossTowerProgress, profile.puzzleProgress);
    return profile;
  }

  async function hashPassword(password) {
    const raw = `bof_salt_v1:${password}`;
    if (window.crypto && window.crypto.subtle) {
      const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 2166136261;
    for (let i = 0; i < raw.length; i++) {
      h ^= raw.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `fnv_${(h >>> 0).toString(16)}`;
  }

  function getAvatarImage(avatarId) {
    if (currentUser && currentUser.customAvatar) return currentUser.customAvatar;
    const found = AVATAR_LEADERS.find(a => a.id === avatarId) || AVATAR_LEADERS[0];
    return found.image;
  }

  function getEffectivePlayerName() {
    if (currentUser && currentUser.username) return currentUser.username;
    try {
      const nick = localStorage.getItem(GUEST_NICK_KEY);
      if (nick && nick.trim()) return nick.trim();
    } catch (e) {}
    return 'ผู้เยี่ยมชม';
  }

  function getEffectivePlayerAvatar() {
    if (currentUser && currentUser.customAvatar) return currentUser.customAvatar;
    if (currentUser && currentUser.avatarId) return getAvatarImage(currentUser.avatarId);
    return getAvatarImage('L01');
  }

  function generateAccountSyncKey(profile) {
    if (!profile) return '';
    const extras = readUserExtraProgress(usernameKey(profile.username));
    const payload = {
      v: 2,
      username: profile.username,
      passwordHash: profile.passwordHash,
      avatarId: profile.avatarId || 'L01',
      starterDeckId: profile.starterDeckId || profile.avatarId || 'L01',
      customAvatar: profile.customAvatar || null,
      coins: typeof profile.coins === 'number' ? profile.coins : 2000,
      shards: typeof profile.shards === 'number' ? profile.shards : 150,
      ownedCards: profile.ownedCards || {},
      ownedDecks: profile.ownedDecks || null,
      packsOpened: Number(profile.packsOpened || 0),
      wins: Number(profile.wins || 0),
      losses: Number(profile.losses || 0),
      matches: Number(profile.matches || 0),
      savedDeck: profile.savedDeck || null,
      deckSlots: profile.deckSlots || null,
      pity: profile.pity || {},
      lastDailyClaimDate: profile.lastDailyClaimDate || '',
      dailyProgress: profile.dailyProgress || null,
      claimedQuests: profile.claimedQuests || {},
      weeklyProgress: profile.weeklyProgress || null,
      claimedWeekly: profile.claimedWeekly || {},
      ownedCosmetics: profile.ownedCosmetics || null,
      equippedCosmetics: profile.equippedCosmetics || null,
      bossTowerProgress: extras.bossTowerProgress || profile.bossTowerProgress || null,
      puzzleProgress: extras.puzzleProgress || profile.puzzleProgress || null,
      exportedAt: Date.now()
    };
    return btoa(encodeURIComponent(JSON.stringify(payload)));
  }

  function parseAccountSyncKey(encoded) {
    try {
      const json = decodeURIComponent(atob(encoded.trim()));
      const data = JSON.parse(json);
      if (!data.username) throw new Error('ไม่พบข้อมูลชื่อผู้ใช้ในรหัสย้ายเครื่อง');
      return data;
    } catch (e) {
      throw new Error('รหัสย้ายเครื่องไม่ถูกต้องหรือชำรุด กรุณาตรวจสอบอีกครั้ง');
    }
  }

  async function importAccountSyncKey(rawKey) {
    const profile = parseAccountSyncKey(rawKey);
    const key = usernameKey(profile.username);
    writeUserExtraProgress(key, profile.bossTowerProgress, profile.puzzleProgress);
    const db = loadLocalAccounts();
    db[key] = { ...profile, uid: profile.uid || `local_import_${Date.now()}`, updatedAt: Date.now() };
    saveLocalAccounts(db);
    currentUser = db[key];
    applyProfileDeckToGame(currentUser);
    await persistCurrentUserProfile({ skipCloud: !isCloudSyncedUser(currentUser) });
    return currentUser;
  }

  function loadLocalAccounts() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_ACCOUNTS_KEY));
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveLocalAccounts(db) {
    try {
      localStorage.setItem(STORAGE_ACCOUNTS_KEY, JSON.stringify(db));
    } catch (e) {}
  }

  function readCurrentDeckFromStorage() {
    try {
      const saved = JSON.parse(localStorage.getItem(DECK_STORAGE_KEY));
      if (saved && saved.leaderId && Array.isArray(saved.mainDeck) && saved.mainDeck.length === 20) {
        return saved;
      }
    } catch (e) {}
    return null;
  }

  function applyProfileDeckToGame(profile) {
    if (!profile) return;
    if (profile.deckSlots && window.BOFDeckSlots && typeof window.BOFDeckSlots.importState === 'function') {
      window.BOFDeckSlots.importState(profile.deckSlots);
    }
    if (!profile.savedDeck) return;
    const d = profile.savedDeck;
    if (d && d.leaderId && Array.isArray(d.mainDeck) && d.mainDeck.length === 20) {
      try {
        localStorage.setItem(DECK_STORAGE_KEY, JSON.stringify(d));
      } catch (e) {}
      if (typeof currentDeckConfig !== 'undefined') {
        currentDeckConfig = { leaderId: d.leaderId, mainDeck: [...d.mainDeck], name: d.name || '' };
      }
      if (window.LobbyView && typeof window.LobbyView.refreshMine === 'function') {
        window.LobbyView.refreshMine();
        window.LobbyView.selectDeck('mine');
      }
    }
  }

  /* ---------------- โหลด Firebase อัตโนมัติหากใส่ Config แล้ว ---------------- */
  async function initFirebaseIfConfigured() {
    if (!isFirebaseConfigured()) return false;
    try {
      const loadScript = src => new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
      if (!window.firebase) {
        await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
        await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js');
        await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js');
      }
      if (!window.firebase.apps.length) {
        window.firebase.initializeApp(BOF_FIREBASE_CONFIG);
      }
      fbAuth = window.firebase.auth();
      fbDb = window.firebase.firestore();
      firebaseReady = true;
      return true;
    } catch (err) {
      console.warn('[BOF Auth] โหลด Firebase ไม่สำเร็จ สลับไปใช้ Local Account อัตโนมัติ:', err);
      firebaseReady = false;
      return false;
    }
  }

  async function writeCloudProfile(uid, profile, opts = {}) {
    if (!firebaseReady || !fbDb || !uid) return false;
    const payload = buildCloudProfilePayload(profile);
    const namedId = getCloudDocId(uid, profile && profile.username);
    const merge = Boolean(opts.merge);
    const ref = fbDb.collection('bof_users').doc(namedId);
    try {
      if (merge) await ref.set(payload, { merge: true });
      else await ref.set(payload);
      return true;
    } catch (e) {
      // ถอยไปใช้ bof_users/{uid} ชั่วคราวหากยังไม่ได้กดอัปเดต Firestore Rules
      if (namedId !== uid && e && (e.code === 'permission-denied' || String(e.message || '').includes('permission'))) {
        const legacyRef = fbDb.collection('bof_users').doc(uid);
        if (merge) await legacyRef.set(payload, { merge: true });
        else await legacyRef.set(payload);
        return true;
      }
      throw e;
    }
  }

  /* ---------------- บันทึกและซิงค์โปรไฟล์ ---------------- */
  async function persistCurrentUserProfile(opts = {}) {
    if (!currentUser) return;
    const now = opts.preserveUpdatedAt && currentUser.updatedAt ? currentUser.updatedAt : Date.now();
    currentUser.updatedAt = now;
    const key = usernameKey(currentUser.username);
    const extras = readUserExtraProgress(key);
    currentUser.bossTowerProgress = extras.bossTowerProgress || currentUser.bossTowerProgress || null;
    currentUser.puzzleProgress = extras.puzzleProgress || currentUser.puzzleProgress || null;

    const db = loadLocalAccounts();
    db[key] = { ...(db[key] || {}), ...currentUser, updatedAt: now };
    saveLocalAccounts(db);
    try {
      localStorage.setItem(STORAGE_SESSION_KEY, key);
    } catch (e) {}

    if (!opts.skipCloud && firebaseReady && fbDb && isCloudSyncedUser(currentUser)) {
      try {
        await writeCloudProfile(currentUser.uid, currentUser, { merge: true });
      } catch (e) {
        console.warn('[BOF Auth] ซิงค์ขึ้น Cloud ไม่สำเร็จ:', e);
      }
    }
    renderAuthBar();
    updateInGamePlayerIdentity();
    if (!opts.skipReloadShop && window.BOFShop && typeof window.BOFShop.reloadFromProfile === 'function') {
      window.BOFShop.reloadFromProfile();
    }
  }

  async function pullLatestFromCloud(uid, fallbackUsername = '') {
    if (!firebaseReady || !fbDb || !uid) return null;
    const namedId = getCloudDocId(uid, fallbackUsername);
    if (namedId && namedId !== uid) {
      try {
        const namedDoc = await fbDb.collection('bof_users').doc(namedId).get();
        if (namedDoc.exists) {
          return hydrateProfileFromCloud(uid, fallbackUsername, namedDoc.data());
        }
      } catch (e) {
        // กรณียังไม่ได้อัปเดต Rules -> อ่านจาก bof_users/{uid} เดิมด้านล่าง
      }
    }
    try {
      const legacyDoc = await fbDb.collection('bof_users').doc(uid).get();
      if (!legacyDoc.exists) return null;
      const data = legacyDoc.data();
      const profile = hydrateProfileFromCloud(uid, fallbackUsername, data);
      // ย้ายเอกสารเดิม (bof_users/{uid}) ไปเป็น bof_users/{username}__{uid} อัตโนมัติเมื่อ Rules พร้อมแล้ว
      const targetId = getCloudDocId(uid, profile.username);
      if (targetId && targetId !== uid) {
        try {
          await fbDb.collection('bof_users').doc(targetId).set(data, { merge: true });
          await fbDb.collection('bof_users').doc(uid).delete();
        } catch (migErr) {
          // ถ้าย้ายไม่สำเร็จ (เช่น ยังไม่อัปเดต Rules) ไม่ลบเอกสารเดิมแน่นอน
        }
      }
      return profile;
    } catch (e) {
      console.warn('[BOF Auth] ดึงข้อมูลจาก Cloud ไม่สำเร็จ:', e);
      return null;
    }
  }

  /* ---------------- สมัครสมาชิก & เข้าสู่ระบบ ---------------- */
  function buildStarterDeckAndCollection(leaderId) {
    const validId = ['L01', 'L02', 'L03', 'L04', 'L05', 'L06', 'L07', 'L08', 'L09'].includes(leaderId) ? leaderId : 'L01';
    const mainList = (typeof getDefaultDeckForLeader === 'function')
      ? [...getDefaultDeckForLeader(validId)]
      : (typeof DECK_LISTS !== 'undefined' && DECK_LISTS[validId] ? [...DECK_LISTS[validId]] : []);
    const owned = { [validId]: 1 };
    mainList.forEach(cid => {
      owned[cid] = (owned[cid] || 0) + 1;
    });
    return {
      starterDeck: { leaderId: validId, mainDeck: mainList },
      starterOwned: owned
    };
  }

  async function registerAccount(usernameRaw, passwordRaw, avatarId) {
    const username = normalizeUsername(usernameRaw);
    const password = String(passwordRaw || '');
    if (username.length < 2 || username.length > 20) {
      throw new Error('ชื่อผู้ใช้ต้องมีความยาว 2 - 20 ตัวอักษร');
    }
    if (password.length < 6) {
      throw new Error('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
    }

    const key = usernameKey(username);
    const chosenLeaderId = avatarId || 'L01';
    const { starterDeck, starterOwned } = buildStarterDeckAndCollection(chosenLeaderId);

    if (firebaseReady && fbAuth && fbDb) {
      const email = usernameToSyntheticEmail(username);
      try {
        const cred = await fbAuth.createUserWithEmailAndPassword(email, password);
        const uid = cred.user.uid;
        // ป้องกันการเขียนทับบัญชีเก่าในเครื่องที่บังเอิญชื่อเดียวกัน
        const localDb = loadLocalAccounts();
        if (localDb[key] && !isCloudSyncedUser(localDb[key])) {
          const backupName = backupUnsyncedLocalAccount(localDb, key, localDb[key]);
          saveLocalAccounts(localDb);
          pendingAuthNotice = `🎉 สมัครสมาชิกสำเร็จ! (พบบัญชีเก่าชื่อเดียวกันในเครื่อง ระบบสำรองไว้ในชื่อ "${backupName}" ให้แล้ว)`;
        }
        const profile = {
          uid,
          username,
          avatarId: chosenLeaderId,
          starterDeckId: chosenLeaderId,
          coins: 2000,
          shards: 150,
          ownedCards: starterOwned,
          packsOpened: 0,
          wins: 0,
          losses: 0,
          matches: 0,
          savedDeck: starterDeck,
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        await writeCloudProfile(uid, profile);
        currentUser = profile;
        applyProfileDeckToGame(profile);
        await persistCurrentUserProfile({ skipCloud: true });
        return profile;
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err, 'สมัครสมาชิกไม่สำเร็จ'));
      }
    }

    // โหมดบัญชีในเครื่อง
    const db = loadLocalAccounts();
    if (db[key]) {
      throw new Error('ชื่อผู้ใช้นี้ถูกใช้งานแล้ว กรุณาเลือกแท็บ "เข้าสู่ระบบ"');
    }
    const passHash = await hashPassword(password);
    const profile = {
      uid: `local_${Date.now()}`,
      username,
      passwordHash: passHash,
      avatarId: chosenLeaderId,
      starterDeckId: chosenLeaderId,
      coins: 2000,
      ownedCards: starterOwned,
      packsOpened: 0,
      wins: 0,
      losses: 0,
      matches: 0,
      savedDeck: starterDeck,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    db[key] = profile;
    saveLocalAccounts(db);
    currentUser = profile;
    applyProfileDeckToGame(profile);
    await persistCurrentUserProfile();
    return profile;
  }

  async function enterLocalLegacySession(record, noticeMsg = '') {
    if (firebaseReady && fbAuth && fbAuth.currentUser) {
      try { await fbAuth.signOut(); } catch (e) {}
    }
    if (!record.ownedCards) {
      const fallbackStarter = buildStarterDeckAndCollection(record.avatarId || 'L01');
      record.ownedCards = fallbackStarter.starterOwned;
      record.savedDeck = record.savedDeck || fallbackStarter.starterDeck;
    }
    if (typeof record.coins !== 'number') record.coins = 2000;
    if (!record.uid) record.uid = `local_${Date.now()}`;
    currentUser = record;
    applyProfileDeckToGame(currentUser);
    await persistCurrentUserProfile({ skipCloud: true, preserveUpdatedAt: true });
    document.dispatchEvent(new CustomEvent('bof:economy'));
    pendingAuthNotice = noticeMsg || '';
    return currentUser;
  }

  async function upgradeLocalAccountToCloud(newUsernameRaw, newPasswordRaw) {
    if (!firebaseReady || !fbAuth || !fbDb) {
      throw new Error('ระบบ Cloud ยังไม่พร้อมใช้งานในขณะนี้');
    }
    if (!currentUser || isCloudSyncedUser(currentUser)) {
      throw new Error('บัญชีนี้ซิงค์กับ Cloud เรียบร้อยแล้ว');
    }
    const newUsername = normalizeUsername(newUsernameRaw);
    const newPassword = String(newPasswordRaw || '');
    if (newUsername.length < 2 || newUsername.length > 20) {
      throw new Error('ชื่อผู้ใช้ต้องมีความยาว 2 - 20 ตัวอักษร');
    }
    if (newPassword.length < 6) {
      throw new Error('รหัสผ่านสำหรับบัญชี Cloud ต้องมีอย่างน้อย 6 ตัวอักษร');
    }

    const oldKey = usernameKey(currentUser.username);
    const newKey = usernameKey(newUsername);
    const oldExtras = readUserExtraProgress(oldKey);
    const mergedBT = oldExtras.bossTowerProgress || currentUser.bossTowerProgress || null;
    const mergedPZ = oldExtras.puzzleProgress || currentUser.puzzleProgress || null;
    const email = usernameToSyntheticEmail(newUsername);

    let uid;
    try {
      const cred = await fbAuth.createUserWithEmailAndPassword(email, newPassword);
      uid = cred.user.uid;
    } catch (err) {
      if (err && err.code === 'auth/email-already-in-use') {
        throw new Error(`ชื่อ "${newUsername}" มีอีกบัญชีใช้บน Cloud แล้ว กรุณาเปลี่ยนเป็นชื่ออื่น (เช่น ${newUsername}2) แล้วกดอัปโหลดอีกครั้ง`);
      }
      throw new Error(mapFirebaseAuthError(err, 'อัปโหลดบัญชีขึ้น Cloud ไม่สำเร็จ'));
    }

    writeUserExtraProgress(newKey, mergedBT, mergedPZ);
    const upgraded = {
      ...currentUser,
      uid,
      username: newUsername,
      bossTowerProgress: mergedBT,
      puzzleProgress: mergedPZ,
      updatedAt: Date.now()
    };
    delete upgraded.passwordHash;
    delete upgraded._backupFromKey;

    await writeCloudProfile(uid, upgraded);

    const db = loadLocalAccounts();
    if (oldKey !== newKey && db[oldKey] && !isCloudSyncedUser(db[oldKey])) {
      delete db[oldKey];
    }
    db[newKey] = upgraded;
    saveLocalAccounts(db);
    try {
      localStorage.setItem(LAST_USER_KEY, newUsername);
    } catch (e) {}

    currentUser = upgraded;
    applyProfileDeckToGame(currentUser);
    await persistCurrentUserProfile({ skipCloud: true });
    document.dispatchEvent(new CustomEvent('bof:economy'));
    return currentUser;
  }

  async function loginAccount(usernameRaw, passwordRaw) {
    const username = normalizeUsername(usernameRaw);
    const password = String(passwordRaw || '');
    if (!username || !password) {
      throw new Error('กรุณากรอกชื่อผู้ใช้และรหัสผ่านให้ครบ');
    }

    const key = usernameKey(username);
    const db = loadLocalAccounts();
    const localRec = db[key];
    const passHash = await hashPassword(password);
    const isLocalBackup = Boolean(localRec && String(localRec.uid || '').startsWith('local_backup_'));
    const isUnsyncedLocal = Boolean(localRec && !isCloudSyncedUser(localRec));
    const localPassMatches = Boolean(localRec && (!localRec.passwordHash || localRec.passwordHash === passHash));

    // กรณีเลือกเข้าบัญชีเก่าที่ระบบสำรองไว้ในเครื่อง (หลบชื่อซ้ำกับบัญชี Cloud)
    if (isLocalBackup) {
      if (!localPassMatches) {
        throw new Error('รหัสผ่านของบัญชีเก่าในเครื่องไม่ถูกต้อง');
      }
      return enterLocalLegacySession(
        localRec,
        '📂 เปิดบัญชีเก่าที่สำรองไว้แล้ว! ตั้งชื่อผู้ใช้ใหม่ + รหัสผ่านด้านล่างเพื่ออัปโหลดขึ้น Cloud ได้ทันที'
      );
    }

    if (firebaseReady && fbAuth && fbDb) {
      const email = usernameToSyntheticEmail(username);
      try {
        const cred = await fbAuth.signInWithEmailAndPassword(email, password);
        const uid = cred.user.uid;
        const cloudProfile = await pullLatestFromCloud(uid, username);

        // ป้องกันข้อมูลบัญชีเก่าในเครื่องถูกทับ เมื่อชื่อผู้ใช้ + รหัสผ่านดันตรงกับอีกบัญชีบน Cloud
        if (isUnsyncedLocal) {
          const localScore = profileProgressScore(localRec);
          const cloudScore = profileProgressScore(cloudProfile);
          const cloudIsFresh = !cloudProfile || (
            Number(cloudProfile.packsOpened || 0) === 0 &&
            Number(cloudProfile.wins || 0) === 0 &&
            Number(cloudProfile.losses || 0) === 0 &&
            Number(cloudProfile.matches || 0) === 0
          );
          if (localPassMatches && cloudIsFresh && localScore > cloudScore) {
            currentUser = { ...localRec, uid, username: localRec.username || username, updatedAt: Date.now() };
            delete currentUser.passwordHash;
            await writeCloudProfile(uid, currentUser);
            applyProfileDeckToGame(currentUser);
            await persistCurrentUserProfile({ skipCloud: true });
            document.dispatchEvent(new CustomEvent('bof:economy'));
            pendingAuthNotice = '🎉 พบบัญชีเก่าในเครื่องที่มีข้อมูลมากกว่า ระบบอัปโหลดข้อมูลเก่าทั้งหมดขึ้น Cloud ให้อัตโนมัติแล้ว!';
            return currentUser;
          }
          if (localScore > 0) {
            const backupName = backupUnsyncedLocalAccount(db, key, localRec);
            saveLocalAccounts(db);
            pendingAuthNotice = `✅ เข้าสู่บัญชี Cloud แล้ว — พบบัญชีเก่าในเครื่องชื่อเดียวกัน จึงสำรองไว้ในชื่อ "${backupName}" ให้แล้ว`;
          }
        }

        currentUser = cloudProfile || hydrateProfileFromCloud(uid, username, {});
        applyProfileDeckToGame(currentUser);
        await persistCurrentUserProfile({ skipCloud: Boolean(cloudProfile), preserveUpdatedAt: true });
        document.dispatchEvent(new CustomEvent('bof:economy'));
        return currentUser;
      } catch (err) {
        // กรณีเคยมีบัญชีเก่าในเครื่องนี้ (ทั้งสมัครแบบออฟไลน์ หรือกู้จาก .bof/Sync Key) -> ไม่ล็อกเอาต์เด็ดขาด!
        if (isUnsyncedLocal && localPassMatches) {
          if (password.length < 6) {
            return enterLocalLegacySession(
              localRec,
              '⚠️ รหัสผ่านเดิมสั้นกว่า 6 ตัวอักษร — เปิดบัญชีเก่าในเครื่องให้แล้ว! ตั้งรหัสผ่านใหม่ (≥ 6 ตัว) ด้านล่างเพื่ออัปโหลดขึ้น Cloud'
            );
          }
          try {
            const cred = await fbAuth.createUserWithEmailAndPassword(email, password);
            const uid = cred.user.uid;
            currentUser = { ...localRec, uid, username: localRec.username || username, updatedAt: Date.now() };
            delete currentUser.passwordHash;
            await writeCloudProfile(uid, currentUser);
            applyProfileDeckToGame(currentUser);
            await persistCurrentUserProfile({ skipCloud: true });
            document.dispatchEvent(new CustomEvent('bof:economy'));
            pendingAuthNotice = '🎉 อัปเกรดบัญชีเก่าของคุณขึ้น Cloud อัตโนมัติแล้ว! ล็อกอินได้ทุกเครื่องด้วยชื่อและรหัสเดิม';
            return currentUser;
          } catch (migErr) {
            const code = migErr && migErr.code ? String(migErr.code) : '';
            const notice = code === 'auth/email-already-in-use'
              ? `⚠️ ชื่อ "${localRec.username || username}" มีอีกบัญชีใช้บน Cloud แล้ว — เปิดบัญชีเก่าในเครื่องให้แล้ว! สามารถเปลี่ยนเป็นชื่อใหม่แล้วกดอัปขึ้น Cloud ได้ด้านล่าง`
              : (code === 'auth/weak-password'
                ? '⚠️ รหัสผ่านเดิมสั้นกว่า 6 ตัวอักษร — เปิดบัญชีเก่าในเครื่องให้แล้ว! ตั้งรหัสผ่านใหม่ (≥ 6 ตัว) ด้านล่างเพื่ออัปโหลดขึ้น Cloud'
                : '⚠️ ยังอัปขึ้น Cloud ไม่สำเร็จ — เปิดบัญชีเก่าในเครื่องให้แล้ว สามารถกดอัปโหลดด้านล่างภายหลังได้');
            return enterLocalLegacySession(localRec, notice);
          }
        }
        if (isUnsyncedLocal && !localPassMatches) {
          throw new Error(`รหัสผ่านไม่ถูกต้อง (พบบัญชีเก่า "${localRec.username}" ในเครื่องนี้ กรุณากรอกรหัสผ่านเดิมของบัญชีนี้)`);
        }
        throw new Error(mapFirebaseAuthError(err, 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง'));
      }
    }

    if (!localRec) {
      throw new Error(`⚠️ ไม่พบบัญชี "${username}" ในเครื่องนี้\n• หากคุณเคยสมัครในเครื่องอื่นไว้ ให้เลือกแท็บ "🔑 กู้คืน/ย้ายเครื่อง" เพื่อนำเข้าบัญชี\n• หรือเลือกแท็บ "สมัครสมาชิกใหม่" เพื่อสร้างบัญชีใหม่`);
    }
    if (!localPassMatches) {
      throw new Error('รหัสผ่านไม่ถูกต้อง');
    }
    return enterLocalLegacySession(localRec);
  }

  async function logoutAccount() {
    if (firebaseReady && fbAuth) {
      try { await fbAuth.signOut(); } catch (e) {}
    }
    currentUser = null;
    try {
      localStorage.removeItem(STORAGE_SESSION_KEY);
    } catch (e) {}
    renderAuthBar();
    updateInGamePlayerIdentity();
    if (window.BOFShop && typeof window.BOFShop.reloadFromProfile === 'function') {
      window.BOFShop.reloadFromProfile();
    }
  }

  /* ---------------- อัปเดต UI ปุ่มโปรไฟล์บนหน้าล็อบบี้และในเกม ---------------- */
  function renderAuthBar() {
    const bar = document.getElementById('lb-auth-bar');
    if (!bar) return;
    const avatarImg = bar.querySelector('.lb-auth-avatar');
    const nameEl = bar.querySelector('.lb-auth-name');
    const subEl = bar.querySelector('.lb-auth-sub');
    const badgeEl = bar.querySelector('.lb-auth-badge');

    if (currentUser) {
      if (avatarImg) avatarImg.src = getAvatarImage(currentUser.avatarId);
      if (nameEl) nameEl.textContent = currentUser.username;
      if (subEl) subEl.textContent = `ชนะ ${currentUser.wins || 0} · แพ้ ${currentUser.losses || 0}`;
      if (badgeEl) {
        badgeEl.textContent = firebaseReady
          ? (isCloudSyncedUser(currentUser) ? '☁️ ซิงค์แล้ว' : '⬆️ ยังไม่ขึ้น Cloud')
          : '✓ ล็อกอินแล้ว';
        badgeEl.style.display = 'inline-block';
      }
    } else {
      if (avatarImg) avatarImg.src = getAvatarImage('L01');
      const eff = getEffectivePlayerName();
      if (nameEl) nameEl.textContent = eff === 'ผู้เยี่ยมชม' ? 'ผู้เยี่ยมชม (Guest)' : `${eff} (Guest)`;
      if (subEl) subEl.textContent = 'คลิกเพื่อเข้าสู่ระบบ / สมัคร';
      if (badgeEl) badgeEl.style.display = 'none';
    }
    updateMultiplayerPlayerBanner();
  }

  function updateInGamePlayerIdentity() {
    const effName = getEffectivePlayerName();
    const roleTag = document.querySelector('#player-leader-box .leader-role-tag');
    if (roleTag) {
      roleTag.textContent = `👑 ${effName}`;
    }
    if (typeof gameState !== 'undefined' && gameState.player) {
      gameState.player.name = effName;
    }
  }

  function renderSavedAccountsList() {
    const section = document.getElementById('bof-saved-accounts-section');
    const list = document.getElementById('bof-saved-accounts-list');
    if (!section || !list) return;
    const db = loadLocalAccounts();
    const accounts = Object.values(db || {});
    if (!accounts.length) {
      section.style.display = 'none';
      return;
    }
    list.innerHTML = '';
    accounts.forEach(acc => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'bof-account-chip';
      const img = document.createElement('img');
      img.src = getAvatarImage(acc.avatarId || 'L01');
      const name = document.createElement('span');
      const isLocalOnly = firebaseReady && !isCloudSyncedUser(acc);
      const alreadyTagged = /\(เก่าในเครื่อง/.test(String(acc.username || ''));
      name.textContent = (isLocalOnly && !alreadyTagged) ? `${acc.username} (เก่าในเครื่อง)` : acc.username;
      chip.appendChild(img);
      chip.appendChild(name);
      chip.addEventListener('click', () => {
        const userInp = document.getElementById('bof-input-username');
        const passInp = document.getElementById('bof-input-password');
        if (userInp) userInp.value = acc.username;
        if (passInp) {
          passInp.value = '';
          passInp.focus();
        }
        setStatusMessage(
          isLocalOnly
            ? `เลือกบัญชีเก่าในเครื่อง "${acc.username}" แล้ว กรอกรหัสผ่านเดิมเพื่อเปิด (เปลี่ยนชื่อและอัปขึ้น Cloud ได้ทันที)`
            : `เลือกบัญชี "${acc.username}" แล้ว กรุณากรอกรหัสผ่าน`,
          false
        );
      });
      list.appendChild(chip);
    });
    section.style.display = 'block';
  }

  /* ---------------- หน้าต่าง Modal เข้าสู่ระบบ / โปรไฟล์ ---------------- */
  function renderAuthDialogContent() {
    const dialog = document.getElementById('bof-auth-dialog');
    if (!dialog) return;
    const formView = document.getElementById('bof-auth-form-view');
    const profileView = document.getElementById('bof-auth-profile-view');
    const titleEl = document.getElementById('bof-auth-title');
    const msgEl = document.getElementById('bof-auth-msg');
    if (msgEl) {
      msgEl.textContent = '';
      msgEl.className = 'bof-auth-msg';
    }

    if (currentUser) {
      if (titleEl) titleEl.textContent = '👤 โปรไฟล์ผู้เล่น';
      if (formView) formView.style.display = 'none';
      if (profileView) profileView.style.display = 'block';

      const pAvatar = document.getElementById('bof-profile-avatar');
      const pName = document.getElementById('bof-profile-username');
      const pDeck = document.getElementById('bof-profile-deck-info');
      const sWins = document.getElementById('bof-stat-wins');
      const sLosses = document.getElementById('bof-stat-losses');
      const sWinrate = document.getElementById('bof-stat-winrate');

      if (pAvatar) pAvatar.src = getAvatarImage(currentUser.avatarId);
      const resetBtn = document.getElementById('bof-btn-reset-avatar');
      if (resetBtn) resetBtn.style.display = currentUser.customAvatar ? 'inline-block' : 'none';
      if (pName) pName.textContent = currentUser.username;

      const deckCfg = currentUser.savedDeck || readCurrentDeckFromStorage();
      const leaderCard = (typeof CARD_DATABASE !== 'undefined' && deckCfg)
        ? CARD_DATABASE.find(c => c.id === deckCfg.leaderId)
        : null;
      if (pDeck) {
        pDeck.textContent = leaderCard
          ? `🃏 เด็คที่ซิงค์: ${leaderCard.name} (21 ใบ)`
          : '🃏 เด็คที่ซิงค์: เด็คมาตรฐานเริ่มต้น';
      }

      const wins = currentUser.wins || 0;
      const losses = currentUser.losses || 0;
      const total = wins + losses;
      const rate = total > 0 ? Math.round((wins / total) * 100) : 0;

      if (sWins) sWins.textContent = String(wins);
      if (sLosses) sLosses.textContent = String(losses);
      if (sWinrate) sWinrate.textContent = `${rate}%`;

      const backupBox = profileView && profileView.querySelector('.bof-backup-box');
      const backupTitle = profileView && profileView.querySelector('.bof-backup-title');
      const backupDesc = profileView && profileView.querySelector('.bof-backup-desc');
      const backupBtns = profileView && profileView.querySelector('.bof-backup-btns');
      const isSynced = firebaseReady && isCloudSyncedUser(currentUser);
      const existingUpgradeBox = document.getElementById('bof-legacy-cloud-upgrade');
      if (existingUpgradeBox) existingUpgradeBox.remove();

      if (backupTitle && backupDesc) {
        if (isSynced) {
          backupTitle.textContent = '☁️ ซิงค์ Cloud ข้ามเครื่องเปิดใช้งานแล้ว';
          backupDesc.textContent = 'ใช้ Username + Password เดิมเข้าเล่นได้ทุกเครื่องอัตโนมัติ (หรือสำรองไฟล์ .bof เก็บไว้ได้)';
        } else if (firebaseReady) {
          backupTitle.textContent = '⚠️ บัญชีเก่าในเครื่อง (ยังไม่ได้อัปขึ้น Cloud)';
          backupDesc.textContent = 'การ์ดและเหรียญเดิมยังอยู่ครบ! ตั้งชื่อผู้ใช้ (ใช้ชื่อเดิม หรือเปลี่ยนชื่อใหม่ถ้าซ้ำกับอีกตัว) + รหัสผ่าน เพื่อย้ายขึ้น Cloud และเล่นข้ามเครื่องได้ทันที';
        } else {
          backupTitle.textContent = '📦 สำรองข้อมูล & ย้ายไปเล่นเครื่องอื่น';
          backupDesc.textContent = 'คัดลอกรหัสนี้ไปกรอกในเครื่องอื่น หรือดาวน์โหลดเก็บไว้ เพื่อเล่นบัญชีเดิมได้ทุกที่';
        }
      }

      if (firebaseReady && !isSynced && backupBox && backupBtns) {
        const cleanSuggest = String(currentUser.username || '')
          .replace(/\s*\(เก่าในเครื่อง(?:\s*\d+)?\)\s*$/, '')
          .trim();
        const upgradeBox = document.createElement('div');
        upgradeBox.id = 'bof-legacy-cloud-upgrade';
        upgradeBox.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin:0 0 10px 0;padding:10px;border-radius:10px;background:rgba(245,158,11,0.10);border:1px solid rgba(251,191,36,0.45);';

        const uInp = document.createElement('input');
        uInp.type = 'text';
        uInp.id = 'bof-upgrade-username';
        uInp.className = 'bof-auth-input';
        uInp.maxLength = 20;
        uInp.value = cleanSuggest;
        uInp.placeholder = 'ชื่อผู้ใช้บน Cloud (เปลี่ยนชื่อใหม่ได้ถ้าซ้ำ)';
        uInp.style.cssText = 'height:36px;font-size:13px;';

        const pwWrap = document.createElement('div');
        pwWrap.className = 'bof-input-wrap';
        const pInp = document.createElement('input');
        pInp.type = 'password';
        pInp.id = 'bof-upgrade-password';
        pInp.className = 'bof-auth-input';
        pInp.placeholder = 'ตั้งรหัสผ่านสำหรับ Cloud (อย่างน้อย 6 ตัวอักษร)';
        pInp.style.cssText = 'height:36px;font-size:13px;';
        const pwBtn = document.createElement('button');
        pwBtn.type = 'button';
        pwBtn.className = 'bof-pw-toggle';
        pwBtn.setAttribute('aria-label', 'แสดง/ซ่อนรหัสผ่าน');
        pwBtn.tabIndex = -1;
        pwBtn.textContent = '👁️';
        pwBtn.addEventListener('click', () => {
          const isPass = pInp.type === 'password';
          pInp.type = isPass ? 'text' : 'password';
          pwBtn.textContent = isPass ? '🙈' : '👁️';
        });
        pwWrap.appendChild(pInp);
        pwWrap.appendChild(pwBtn);

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.id = 'bof-btn-upgrade-cloud';
        upBtn.style.cssText = 'height:38px;border-radius:9px;font-weight:700;font-size:13px;background:linear-gradient(135deg,#38bdf8,#0284c7);color:#04111f;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;';
        upBtn.textContent = '☁️ อัปโหลดบัญชีเก่านี้ขึ้น Cloud ทันที';

        const runUpgrade = async () => {
          upBtn.disabled = true;
          upBtn.textContent = '⏳ กำลังอัปโหลดขึ้น Cloud...';
          try {
            await upgradeLocalAccountToCloud(uInp.value, pInp.value);
            renderAuthDialogContent();
            setStatusMessage(`🎉 อัปโหลดบัญชี "${currentUser.username}" ขึ้น Cloud สำเร็จ! ใช้ล็อกอินได้ทุกเครื่องแล้ว`, false);
          } catch (err) {
            upBtn.disabled = false;
            upBtn.textContent = '☁️ อัปโหลดบัญชีเก่านี้ขึ้น Cloud ทันที';
            setStatusMessage(err.message || 'อัปโหลดขึ้น Cloud ไม่สำเร็จ', true);
          }
        };
        upBtn.addEventListener('click', runUpgrade);
        pInp.addEventListener('keydown', e => {
          if (e.key === 'Enter') { e.preventDefault(); runUpgrade(); }
        });

        upgradeBox.appendChild(uInp);
        upgradeBox.appendChild(pwWrap);
        upgradeBox.appendChild(upBtn);
        backupBox.insertBefore(upgradeBox, backupBtns);
      }

      if (backupBtns) {
        backupBtns.style.flexWrap = 'wrap';
        let pullBtn = document.getElementById('bof-btn-cloud-pull');
        if (isSynced && !pullBtn) {
          pullBtn = document.createElement('button');
          pullBtn.type = 'button';
          pullBtn.id = 'bof-btn-cloud-pull';
          pullBtn.className = 'bof-backup-btn bof-backup-btn-sub';
          pullBtn.style.cssText = 'flex:1 1 100%;height:38px;border-radius:9px;font-weight:700;font-size:13px;background:rgba(56,189,248,0.18);border:1px solid rgba(56,189,248,0.55);color:#bae6fd;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;';
          pullBtn.textContent = '☁️ ซิงค์ข้อมูลล่าสุดจาก Cloud';
          pullBtn.addEventListener('click', async () => {
            pullBtn.disabled = true;
            pullBtn.textContent = '⏳ กำลังซิงค์...';
            const ok = await window.BOFAuth.syncNowFromCloud();
            pullBtn.disabled = false;
            pullBtn.textContent = '☁️ ซิงค์ข้อมูลล่าสุดจาก Cloud';
            if (ok) {
              renderAuthDialogContent();
              setStatusMessage('✅ ดึงข้อมูลล่าสุดจาก Cloud เรียบร้อยแล้ว!', false);
            } else {
              setStatusMessage('⚠️ ไม่สามารถดึงข้อมูลจาก Cloud ได้ในขณะนี้', true);
            }
          });
          backupBtns.prepend(pullBtn);
        } else if (!isSynced && pullBtn) {
          pullBtn.remove();
        }
      }

      renderAvatarPicker('bof-profile-avatar-picker', currentUser.avatarId, async newAvatarId => {
        currentUser.avatarId = newAvatarId;
        await persistCurrentUserProfile();
        renderAuthDialogContent();
      });
    } else {
      if (titleEl) {
        titleEl.textContent = authMode === 'login' ? '🔐 เข้าสู่ระบบ' : (authMode === 'register' ? '✨ สมัครสมาชิกใหม่' : '🔑 กู้คืน/ย้ายเครื่อง');
      }
      if (formView) formView.style.display = 'block';
      if (profileView) profileView.style.display = 'none';

      const tabLogin = document.getElementById('bof-tab-login');
      const tabReg = document.getElementById('bof-tab-register');
      const tabSync = document.getElementById('bof-tab-sync');
      const formEl = document.getElementById('bof-auth-form');
      const syncView = document.getElementById('bof-auth-sync-view');
      const avatarField = document.getElementById('bof-avatar-field');
      const submitBtn = document.getElementById('bof-auth-submit-btn');

      tabLogin?.classList.toggle('is-active', authMode === 'login');
      tabReg?.classList.toggle('is-active', authMode === 'register');
      tabSync?.classList.toggle('is-active', authMode === 'sync');

      if (authMode === 'sync') {
        if (formEl) formEl.style.display = 'none';
        if (syncView) syncView.style.display = 'block';
        const guestSec = document.getElementById('bof-guest-quick-section');
        if (guestSec) guestSec.style.display = 'none';
      } else {
        if (formEl) formEl.style.display = 'block';
        if (syncView) syncView.style.display = 'none';
        if (avatarField) avatarField.style.display = authMode === 'register' ? 'block' : 'none';
        if (submitBtn) submitBtn.textContent = authMode === 'login' ? 'เข้าสู่ระบบ ▶' : 'สร้างบัญชีและเริ่มซิงค์ ▶';

        const confirmField = document.getElementById('bof-confirm-pass-field');
        if (confirmField) confirmField.style.display = authMode === 'register' ? 'block' : 'none';

        if (authMode === 'login') {
          renderSavedAccountsList();
          const userInp = document.getElementById('bof-input-username');
          if (userInp && !userInp.value) {
            try {
              const lastUser = localStorage.getItem(LAST_USER_KEY);
              if (lastUser) userInp.value = lastUser;
            } catch (e) {}
          }
        } else {
          const savedSec = document.getElementById('bof-saved-accounts-section');
          if (savedSec) savedSec.style.display = 'none';
        }

        const guestSec = document.getElementById('bof-guest-quick-section');
        if (guestSec) {
          guestSec.style.display = 'block';
          const guestInp = document.getElementById('bof-input-guest-nickname');
          if (guestInp) {
            try {
              guestInp.value = localStorage.getItem(GUEST_NICK_KEY) || '';
            } catch (e) {}
          }
        }
      }

      const handlePickStarterDeck = newId => {
        selectedAvatarId = newId;
        renderAvatarPicker('bof-register-avatar-picker', selectedAvatarId, handlePickStarterDeck);
      };
      renderAvatarPicker('bof-register-avatar-picker', selectedAvatarId, handlePickStarterDeck);
    }
  }

  function renderAvatarPicker(containerId, activeId, onPick) {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.innerHTML = '';
    AVATAR_LEADERS.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bof-avatar-option' + (item.id === activeId ? ' is-selected' : '');
      const img = document.createElement('img');
      img.src = item.image;
      img.alt = item.label;
      const span = document.createElement('span');
      span.textContent = item.label;
      btn.appendChild(img);
      btn.appendChild(span);
      btn.addEventListener('click', () => {
        if (onPick) onPick(item.id);
      });
      box.appendChild(btn);
    });
  }

  function setStatusMessage(text, isError = false) {
    const msgEl = document.getElementById('bof-auth-msg');
    if (!msgEl) return;
    msgEl.textContent = text;
    msgEl.className = 'bof-auth-msg ' + (isError ? 'is-error' : 'is-ok');
  }

  /* ---------------- เชื่อมระบบเข้ากับการจัดเด็ค, จบเกม, และ PvP ---------------- */
  function hookGameEvents() {
    // 1. เมื่อกดบันทึกเด็คในหน้า Deck Builder -> ซิงค์เข้าบัญชีทันที
    document.getElementById('btn-save-start')?.addEventListener('click', () => {
      setTimeout(() => {
        if (!currentUser) return;
        const savedDeck = readCurrentDeckFromStorage();
        if (savedDeck) {
          currentUser.savedDeck = savedDeck;
        }
        if (window.BOFDeckSlots && typeof window.BOFDeckSlots.exportState === 'function') {
          currentUser.deckSlots = window.BOFDeckSlots.exportState();
        }
        persistCurrentUserProfile();
      }, 50);
    });

    // 2. ดักจับผลแพ้/ชนะอัตโนมัติโดยไม่ต้องแก้ไฟล์ js/game.js
    if (typeof window.showEndMatchModal === 'function') {
      const origShowEndMatch = window.showEndMatchModal;
      window.showEndMatchModal = function (title, desc) {
        if (currentUser) {
          const isWin = String(title).includes('ชนะ');
          currentUser.wins = (currentUser.wins || 0) + (isWin ? 1 : 0);
          currentUser.losses = (currentUser.losses || 0) + (isWin ? 0 : 1);
          currentUser.matches = (currentUser.matches || 0) + 1;
          persistCurrentUserProfile();
        }
        return origShowEndMatch.apply(this, arguments);
      };
    }

    // 3. เมื่อเริ่มเกมใหม่ (VS AI หรือ PvP) -> แสดงชื่อผู้เล่นของบัญชีบนการ์ด Leader
    if (typeof window.initGame === 'function') {
      const origInitGame = window.initGame;
      window.initGame = function () {
        const res = origInitGame.apply(this, arguments);
        updateInGamePlayerIdentity();
        return res;
      };
    }

    // 4. ส่งชื่อผู้เล่นให้เพื่อนในโหมด PvP เมื่อเชื่อมต่อสำเร็จ
    if (typeof window.handleIncomingPvpData === 'function') {
      const origHandlePvp = window.handleIncomingPvpData;
      window.handleIncomingPvpData = function (data) {
        if (data && data.type === 'PLAYER_PROFILE' && data.username) {
          if (typeof pvpState !== 'undefined' && pvpState.role) {
            const oppRole = pvpState.role === 'host' ? 'guest' : 'host';
            pvpState.profiles = pvpState.profiles || { host: null, guest: null };
            pvpState.profiles[oppRole] = { username: data.username, avatar: data.avatar || AVATAR_LEADERS[0].image };
            if (typeof renderPvpSeriesHud === 'function') renderPvpSeriesHud();
          }
          const aiHeader = document.querySelector('.ai-mat-half .side-header-bar span b, .ai-side-zone .side-header-bar span b');
          if (aiHeader) aiHeader.textContent = data.username;
          const aiRole = document.querySelector('#ai-leader-box .leader-role-tag');
          if (aiRole) aiRole.textContent = `👑 ${data.username}`;
          if (typeof _originalSetLog === 'function') {
            _originalSetLog(`⚔️ ฝ่ายตรงข้ามคือ "${data.username}" พร้อมสำหรับการดวล!`);
          }
          return;
        }
        return origHandlePvp.apply(this, arguments);
      };
    }

    if (typeof window.startPvpMatchBoard === 'function') {
      const origStartPvp = window.startPvpMatchBoard;
      window.startPvpMatchBoard = function (role) {
        const res = origStartPvp.apply(this, arguments);
        updateInGamePlayerIdentity();
        if (typeof pvpState !== 'undefined' && pvpState.conn && pvpState.conn.open) {
          try {
            pvpState.conn.send({
              type: 'PLAYER_PROFILE',
              username: getEffectivePlayerName(),
              avatar: getEffectivePlayerAvatar()
            });
          } catch (e) {}
        }
        return res;
      };
    }
  }

  function bindAuthUI() {
    const dialog = document.getElementById('bof-auth-dialog');
    if (!dialog) return;

    document.getElementById('lb-auth-bar')?.addEventListener('click', () => {
      renderAuthDialogContent();
      try {
        if (!dialog.open) dialog.showModal();
      } catch (e) {
        dialog.setAttribute('open', '');
      }
    });

    dialog.addEventListener('click', e => {
      const rect = dialog.getBoundingClientRect();
      const isInDialog = (rect.top <= e.clientY && e.clientY <= rect.top + rect.height
        && rect.left <= e.clientX && e.clientX <= rect.left + rect.width);
      if (!isInDialog) dialog.close();
    });

    document.getElementById('bof-auth-close')?.addEventListener('click', () => dialog.close());

    document.getElementById('bof-tab-login')?.addEventListener('click', () => {
      authMode = 'login';
      renderAuthDialogContent();
    });

    document.getElementById('bof-tab-register')?.addEventListener('click', () => {
      authMode = 'register';
      renderAuthDialogContent();
    });

    document.getElementById('bof-tab-sync')?.addEventListener('click', () => {
      authMode = 'sync';
      renderAuthDialogContent();
    });

    // ปุ่มคัดลอกรหัสย้ายเครื่อง
    document.getElementById('bof-btn-copy-sync-key')?.addEventListener('click', () => {
      if (!currentUser) return;
      const keyStr = generateAccountSyncKey(currentUser);
      navigator.clipboard.writeText(keyStr).then(() => {
        setStatusMessage('📋 คัดลอกรหัสย้ายเครื่องสำเร็จ! นำไปวางในเครื่องอื่นเพื่อเล่นต่อได้ทันที', false);
      }).catch(() => {
        prompt('รหัสย้ายเครื่องของคุณ (กด Ctrl+C เพื่อคัดลอก):', keyStr);
      });
    });

    // ปุ่มดาวน์โหลดไฟล์สำรอง .bof
    document.getElementById('bof-btn-download-backup')?.addEventListener('click', () => {
      if (!currentUser) return;
      const keyStr = generateAccountSyncKey(currentUser);
      const blob = new Blob([keyStr], { type: 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `bof_account_${currentUser.username}.bof`;
      a.click();
      setStatusMessage('💾 บันทึกไฟล์สำรองบัญชี .bof สำเร็จ!', false);
    });

    // ปุ่มนำเข้ารหัสย้ายเครื่อง
    document.getElementById('bof-btn-import-sync')?.addEventListener('click', async () => {
      const keyInp = document.getElementById('bof-input-sync-key');
      if (!keyInp || !keyInp.value.trim()) {
        setStatusMessage('⚠️ กรุณาวางรหัสย้ายเครื่องก่อนกดยืนยัน', true);
        return;
      }
      try {
        await importAccountSyncKey(keyInp.value.trim());
        keyInp.value = '';
        renderAuthDialogContent();
        setStatusMessage('🎉 กู้คืนบัญชีและเข้าสู่ระบบสำเร็จ!', false);
      } catch (err) {
        setStatusMessage(err.message || 'รหัสย้ายเครื่องไม่ถูกต้อง', true);
      }
    });

    // เลือกไฟล์ .bof จากเครื่อง
    document.getElementById('bof-file-import-account')?.addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async evt => {
        try {
          await importAccountSyncKey(evt.target.result.trim());
          renderAuthDialogContent();
          setStatusMessage('🎉 นำเข้าไฟล์บัญชีสำเร็จ!', false);
        } catch (err) {
          setStatusMessage(err.message || 'ไฟล์บัญชีไม่ถูกต้อง', true);
        }
      };
      reader.readAsText(file);
    });

    // อัปโหลดรูปโปรไฟล์ของฉันเอง
    document.getElementById('bof-upload-custom-avatar')?.addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = evt => {
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement('canvas');
          const maxDim = 160;
          let w = img.width, h = img.height;
          if (w > h) { if (w > maxDim) { h = (h * maxDim) / w; w = maxDim; } }
          else { if (h > maxDim) { w = (w * maxDim) / h; h = maxDim; } }
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          if (currentUser) {
            currentUser.customAvatar = dataUrl;
            await persistCurrentUserProfile();
            renderAuthDialogContent();
            setStatusMessage('✨ อัปโหลดรูปโปรไฟล์ใหม่สำเร็จ!', false);
          }
        };
        img.src = evt.target.result;
      };
      reader.readAsDataURL(file);
    });

    // ปุ่มรีเซ็ตรูปโปรไฟล์กลับเป็นค่าเริ่มต้น
    document.getElementById('bof-btn-reset-avatar')?.addEventListener('click', async () => {
      if (currentUser && currentUser.customAvatar) {
        delete currentUser.customAvatar;
        await persistCurrentUserProfile();
        renderAuthDialogContent();
        setStatusMessage('🔄 รีเซ็ตรูปโปรไฟล์กลับเป็นรูปเริ่มต้นแล้ว', false);
      }
    });

    // ปุ่มสลับดูรหัสผ่าน (Password Show/Hide Toggle)
    document.querySelectorAll('.bof-pw-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-target');
        const inp = document.getElementById(targetId);
        if (!inp) return;
        const isPass = inp.type === 'password';
        inp.type = isPass ? 'text' : 'password';
        btn.textContent = isPass ? '🙈' : '👁️';
      });
    });

    // ปุ่มบันทึกชื่อเล่น Guest ด่วนในหน้าล็อกอิน
    document.getElementById('bof-btn-save-guest-nick')?.addEventListener('click', () => {
      const inp = document.getElementById('bof-input-guest-nickname');
      if (!inp) return;
      const val = inp.value.trim();
      if (!val) {
        setStatusMessage('⚠️ กรุณาระบุชื่อเล่นสำหรับ Guest', true);
        return;
      }
      try {
        localStorage.setItem(GUEST_NICK_KEY, val);
      } catch (e) {}
      renderAuthBar();
      updateInGamePlayerIdentity();
      updateMultiplayerPlayerBanner();
      setStatusMessage(`✨ บันทึกชื่อเล่น "${val}" เรียบร้อยแล้ว!`, false);
    });

    document.getElementById('bof-auth-form')?.addEventListener('submit', async e => {
      e.preventDefault();
      const userInp = document.getElementById('bof-input-username');
      const passInp = document.getElementById('bof-input-password');
      const submitBtn = document.getElementById('bof-auth-submit-btn');
      if (!userInp || !passInp) return;

      try {
        if (submitBtn) submitBtn.disabled = true;
        pendingAuthNotice = '';
        let okMsg = '✅ เข้าสู่ระบบสำเร็จ!';
        if (authMode === 'register') {
          const passConfirmInp = document.getElementById('bof-input-password-confirm');
          if (passConfirmInp && passConfirmInp.value !== passInp.value) {
            throw new Error('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
          }
          await registerAccount(userInp.value, passInp.value, selectedAvatarId);
          try {
            localStorage.setItem(LAST_USER_KEY, normalizeUsername(userInp.value));
          } catch (e) {}
          okMsg = pendingAuthNotice || '🎉 สมัครสมาชิกและเข้าสู่ระบบสำเร็จ!';
          if (passConfirmInp) passConfirmInp.value = '';
        } else {
          await loginAccount(userInp.value, passInp.value);
          try {
            localStorage.setItem(LAST_USER_KEY, normalizeUsername(userInp.value));
          } catch (e) {}
          okMsg = pendingAuthNotice || '✅ เข้าสู่ระบบสำเร็จ!';
        }
        pendingAuthNotice = '';
        userInp.value = '';
        passInp.value = '';
        renderAuthDialogContent();
        setStatusMessage(okMsg, false);
      } catch (err) {
        setStatusMessage(err.message || 'เกิดข้อผิดพลาด', true);
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });

    document.getElementById('bof-btn-logout')?.addEventListener('click', async () => {
      await logoutAccount();
      renderAuthDialogContent();
    });
  }

  /* ---------------- ระบบควบคุมห้องดวลกับเพื่อนออนไลน์ (Multiplayer Controller) ---------------- */
  const BOF_PEER_CONFIG = {
    debug: 1,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' }
      ],
      iceCandidatePoolSize: 10
    }
  };

  let hostKeepAliveTimer = null;
  let hostCreateTimeoutTimer = null;
  let guestTimeoutTimer = null;
  let roomLaunchTimer = null;

  function updateMultiplayerPlayerBanner() {
    const nameEl = document.getElementById('mp-current-name');
    if (nameEl) nameEl.textContent = getEffectivePlayerName();
    const avatarEl = document.getElementById('mp-banner-avatar');
    if (avatarEl) avatarEl.src = getEffectivePlayerAvatar();
  }

  function setJoinStatus(text, type = 'info') {
    const statusEl = document.getElementById('mp-join-status');
    if (!statusEl) return;
    if (!text) {
      statusEl.style.display = 'none';
      statusEl.textContent = '';
      return;
    }
    statusEl.textContent = text;
    statusEl.className = 'mp-status-msg is-' + type;
    statusEl.style.display = 'block';
  }

  function setWaitingRoomStatus(text, type = 'info') {
    const statusEl = document.getElementById('mp-wr-status');
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.className = 'mp-status-msg is-' + type;
    statusEl.style.display = text ? 'block' : 'none';
  }

  function getLocalRoomProfile() {
    return {
      username: getEffectivePlayerName(),
      avatar: getEffectivePlayerAvatar()
    };
  }

  function sendRoomPacket(packet) {
    if (typeof pvpState !== 'undefined' && pvpState.conn && pvpState.conn.open) {
      try { pvpState.conn.send(packet); return true; } catch (e) {}
    }
    return false;
  }

  function resetGuestJoinButtons() {
    const joinBtn = document.getElementById('btn-join-room');
    const joinInp = document.getElementById('input-join-code');
    const quickJoinBtn = document.getElementById('btn-quick-join-invite');
    if (joinBtn) { joinBtn.disabled = false; joinBtn.textContent = 'เข้าร่วมห้อง ▶'; }
    if (quickJoinBtn) { quickJoinBtn.disabled = false; quickJoinBtn.textContent = '⚔️ เข้าร่วมทันที'; }
    if (joinInp) joinInp.disabled = false;
  }

  function showWaitingRoomView(show) {
    const setupView = document.getElementById('mp-setup-view');
    const waitingView = document.getElementById('mp-waiting-room');
    const inviteBanner = document.getElementById('mp-invite-banner');
    const closeBackBtn = document.getElementById('btn-close-pvp-modal');
    if (setupView) setupView.style.display = show ? 'none' : '';
    if (waitingView) waitingView.style.display = show ? 'flex' : 'none';
    if (show && inviteBanner) inviteBanner.style.display = 'none';
    if (closeBackBtn) closeBackBtn.style.display = show ? 'none' : '';
  }

  function updateWaitingRoomDeckPreview() {
    const thumbEl = document.getElementById('mp-wr-deck-thumb');
    const metaEl = document.getElementById('mp-wr-deck-meta');
    const selKey = (window.LobbyView && typeof window.LobbyView.selectedDeck === 'function')
      ? window.LobbyView.selectedDeck()
      : 'L01';
    let leaderId = selKey;
    let count = 20;
    let label = '';
    if (selKey === 'mine') {
      try {
        const saved = typeof loadSavedDeck === 'function' ? loadSavedDeck() : null;
        if (saved && saved.leaderId) {
          leaderId = saved.leaderId;
          count = Array.isArray(saved.mainDeck) ? saved.mainDeck.length : 20;
          label = saved.name ? `เด็คจัดเอง · ${saved.name}` : 'เด็คจัดเอง';
        }
      } catch (e) { leaderId = 'L01'; }
    }
    const leader = (typeof CARD_DATABASE !== 'undefined')
      ? CARD_DATABASE.find(c => c.id === leaderId)
      : null;
    if (thumbEl && leader) {
      const thumb = (window.LobbyData && typeof window.LobbyData.thumbOf === 'function')
        ? window.LobbyData.thumbOf(leader)
        : leader.image;
      thumbEl.onerror = () => { thumbEl.onerror = null; thumbEl.src = leader.image; };
      thumbEl.src = thumb;
    }
    if (metaEl) {
      const leaderName = leader ? leader.name : leaderId;
      metaEl.textContent = label
        ? `${leaderName} · ${count} ใบ (${label})`
        : `ลีดเดอร์: ${leaderName} · ${count} ใบ`;
    }
  }

  function populateWaitingRoomDeckSelect() {
    const select = document.getElementById('mp-wr-deck-select');
    if (!select) return;
    select.innerHTML = '';

    const decks = (window.LobbyData && Array.isArray(window.LobbyData.DECKS))
      ? window.LobbyData.DECKS
      : [{ leaderId: 'L01', name: 'เด็คจิต' }];

    const stdGroup = document.createElement('optgroup');
    stdGroup.label = `เด็คมาตรฐาน (${decks.length} เด็ค)`;
    decks.forEach(d => {
      const opt = document.createElement('option');
      opt.value = d.leaderId;
      opt.textContent = d.name;
      stdGroup.appendChild(opt);
    });
    select.appendChild(stdGroup);

    const customGroup = document.createElement('optgroup');
    customGroup.label = 'เด็คจัดเองของฉัน';
    let hasCustom = false;
    if (window.BOFDeckSlots && typeof window.BOFDeckSlots.getState === 'function') {
      const st = window.BOFDeckSlots.getState();
      (st.slots || []).forEach((slot, idx) => {
        if (slot && Array.isArray(slot.mainDeck) && slot.mainDeck.length === 20) {
          const opt = document.createElement('option');
          opt.value = `slot:${idx}`;
          opt.textContent = `⭐ สล็อต #${idx + 1}: ${slot.name || 'เด็คจัดเอง'}`;
          customGroup.appendChild(opt);
          hasCustom = true;
        }
      });
    } else if (typeof loadSavedDeck === 'function') {
      try {
        const saved = loadSavedDeck();
        if (saved && Array.isArray(saved.mainDeck) && saved.mainDeck.length === 20) {
          const opt = document.createElement('option');
          opt.value = 'mine';
          opt.textContent = `⭐ ${saved.name || 'เด็คของฉัน'}`;
          customGroup.appendChild(opt);
          hasCustom = true;
        }
      } catch (e) {}
    }
    if (hasCustom) select.appendChild(customGroup);

    const curKey = (window.LobbyView && typeof window.LobbyView.selectedDeck === 'function')
      ? window.LobbyView.selectedDeck()
      : 'L01';
    if (curKey === 'mine' && window.BOFDeckSlots && typeof window.BOFDeckSlots.getActiveSlotIndex === 'function') {
      const slotVal = `slot:${window.BOFDeckSlots.getActiveSlotIndex()}`;
      if ([...select.options].some(o => o.value === slotVal)) {
        select.value = slotVal;
      } else {
        select.value = 'L01';
      }
    } else if ([...select.options].some(o => o.value === curKey)) {
      select.value = curKey;
    }
    updateWaitingRoomDeckPreview();
  }

  function applyWaitingRoomDeckChoice(val) {
    if (!val) return;
    if (val.startsWith('slot:')) {
      const idx = Number(val.slice(5));
      if (window.BOFDeckSlots && typeof window.BOFDeckSlots.selectSlot === 'function') {
        window.BOFDeckSlots.selectSlot(idx);
      }
      if (window.LobbyView) {
        if (typeof window.LobbyView.refreshMine === 'function') window.LobbyView.refreshMine();
        if (typeof window.LobbyView.selectDeck === 'function') window.LobbyView.selectDeck('mine', true);
        if (typeof window.LobbyView.applySelectedDeck === 'function') window.LobbyView.applySelectedDeck();
      }
    } else if (window.LobbyView) {
      if (typeof window.LobbyView.selectDeck === 'function') window.LobbyView.selectDeck(val, true);
      if (typeof window.LobbyView.applySelectedDeck === 'function') window.LobbyView.applySelectedDeck();
    }
    updateWaitingRoomDeckPreview();

    // หากผู้เล่นกดพร้อมไว้แล้วและเปลี่ยนเด็ค -> ยกเลิกพร้อมชั่วคราวเพื่อไม่ให้เริ่มเกมโดยไม่ตั้งใจ
    if (typeof pvpState !== 'undefined' && pvpState.inWaitingRoom && pvpState.role) {
      if (pvpState.roomReady && pvpState.roomReady[pvpState.role]) {
        setLocalReady(false, '🃏 สลับเด็คแล้ว! กด "พร้อมดวล!" เพื่อยืนยันอีกครั้ง');
      }
    }
  }

  function renderWaitingRoom() {
    if (typeof pvpState === 'undefined') return;
    const role = pvpState.role || 'host';
    const isHost = role === 'host';
    const fmt = pvpState.format || 'BO1';
    const series = pvpState.series || { hostWins: 0, guestWins: 0, gameNum: 1 };
    const ready = pvpState.roomReady || { host: false, guest: false };
    const profiles = pvpState.profiles || {};
    const fallbackAvatar = AVATAR_LEADERS[0].image;

    const hostProf = profiles.host || (isHost ? getLocalRoomProfile() : { username: 'เจ้าห้อง', avatar: fallbackAvatar });
    const guestProf = profiles.guest || (!isHost ? getLocalRoomProfile() : { username: 'ผู้ท้าชิง', avatar: fallbackAvatar });

    const codeEl = document.getElementById('mp-wr-code');
    if (codeEl) codeEl.textContent = pvpState.roomCode || '----';

    const hostNameEl = document.getElementById('mp-wr-host-name');
    const hostAvatarEl = document.getElementById('mp-wr-host-avatar');
    const hostReadyEl = document.getElementById('mp-wr-host-ready');
    const hostCard = document.getElementById('mp-wr-host-card');
    if (hostNameEl) hostNameEl.textContent = hostProf.username + (isHost ? ' (คุณ)' : '');
    if (hostAvatarEl) hostAvatarEl.src = hostProf.avatar || fallbackAvatar;
    if (hostReadyEl) {
      hostReadyEl.textContent = ready.host ? '✅ พร้อมดวล!' : '⏳ รอเตรียมตัว';
      hostReadyEl.classList.toggle('is-ready', !!ready.host);
    }
    if (hostCard) hostCard.classList.toggle('is-ready', !!ready.host);

    const guestNameEl = document.getElementById('mp-wr-guest-name');
    const guestAvatarEl = document.getElementById('mp-wr-guest-avatar');
    const guestReadyEl = document.getElementById('mp-wr-guest-ready');
    const guestCard = document.getElementById('mp-wr-guest-card');
    if (guestNameEl) guestNameEl.textContent = guestProf.username + (!isHost ? ' (คุณ)' : '');
    if (guestAvatarEl) guestAvatarEl.src = guestProf.avatar || fallbackAvatar;
    if (guestReadyEl) {
      guestReadyEl.textContent = ready.guest ? '✅ พร้อมดวล!' : '⏳ รอเตรียมตัว';
      guestReadyEl.classList.toggle('is-ready', !!ready.guest);
    }
    if (guestCard) guestCard.classList.toggle('is-ready', !!ready.guest);

    // Format buttons (BO1 / BO3)
    document.querySelectorAll('#mp-format-group .mp-fmt-btn').forEach(btn => {
      const active = btn.dataset.format === fmt;
      btn.classList.toggle('is-active', active);
      btn.disabled = !isHost || (fmt === 'BO3' && (series.hostWins > 0 || series.guestWins > 0));
      btn.title = !isHost ? 'เฉพาะเจ้าห้องเปลี่ยนรูปแบบได้' : '';
    });

    // Series score vs VS badge
    const vsBadge = document.getElementById('mp-wr-vs-badge');
    const scoreBox = document.getElementById('mp-wr-score-box');
    const scoreVal = document.getElementById('mp-wr-score-val');
    const scoreSub = document.getElementById('mp-wr-score-sub');
    const firstNote = document.getElementById('mp-wr-first-note');

    if (fmt === 'BO3') {
      if (vsBadge) vsBadge.style.display = 'none';
      if (scoreBox) scoreBox.style.display = 'flex';
      if (scoreVal) scoreVal.textContent = `${series.hostWins || 0} - ${series.guestWins || 0}`;
      if (scoreSub) scoreSub.textContent = `BO3 · เกมที่ ${series.gameNum || 1}/3`;
    } else {
      if (vsBadge) vsBadge.style.display = '';
      if (scoreBox) scoreBox.style.display = 'none';
    }

    if (firstNote) {
      const firstRole = pvpState.firstTurnRole || 'host';
      firstNote.textContent = firstRole === role ? '🎲 คุณได้เริ่มก่อน' : '🎲 เพื่อนได้เริ่มก่อน';
    }

    const readyBtn = document.getElementById('btn-mp-ready');
    if (readyBtn) {
      const amReady = !!ready[role];
      readyBtn.classList.toggle('is-ready', amReady);
      readyBtn.textContent = amReady ? '⏸️ ยกเลิกพร้อม' : '✅ พร้อมดวล!';
    }
  }

  function broadcastRoomState() {
    if (typeof pvpState === 'undefined' || pvpState.role !== 'host') return;
    sendRoomPacket({
      type: 'PVP_ROOM_STATE',
      format: pvpState.format || 'BO1',
      series: pvpState.series || { hostWins: 0, guestWins: 0, gameNum: 1 },
      firstTurnRole: pvpState.firstTurnRole || 'host',
      roomReady: pvpState.roomReady || { host: false, guest: false },
      profiles: pvpState.profiles || {}
    });
  }

  function checkBothRoomReady() {
    if (typeof pvpState === 'undefined' || pvpState.role !== 'host' || !pvpState.inWaitingRoom) return;
    const ready = pvpState.roomReady || { host: false, guest: false };
    if (ready.host && ready.guest) {
      setWaitingRoomStatus('✨ ทั้ง 2 ฝั่งพร้อมแล้ว! กำลังเปิดสนามดวล...', 'ok');
      if (roomLaunchTimer) clearTimeout(roomLaunchTimer);
      roomLaunchTimer = setTimeout(() => {
        roomLaunchTimer = null;
        if (!pvpState.inWaitingRoom || !pvpState.roomReady.host || !pvpState.roomReady.guest) return;
        const payload = {
          type: 'START_PVP_MATCH',
          format: pvpState.format || 'BO1',
          series: Object.assign({}, pvpState.series || { hostWins: 0, guestWins: 0, gameNum: 1 }),
          firstTurnRole: pvpState.firstTurnRole || 'host'
        };
        sendRoomPacket(payload);
        if (typeof window.startPvpMatchBoard === 'function') {
          window.startPvpMatchBoard('host', payload);
        }
      }, 650);
    } else {
      if (roomLaunchTimer) { clearTimeout(roomLaunchTimer); roomLaunchTimer = null; }
      const myReady = !!ready.host;
      setWaitingRoomStatus(
        myReady ? '⏳ คุณพร้อมแล้ว — รอผู้ท้าชิงกด "พร้อมดวล!"' : 'กดปุ่ม "พร้อมดวล!" ทั้ง 2 ฝั่งเพื่อเริ่มเกม',
        myReady ? 'ok' : 'info'
      );
    }
  }

  function setLocalReady(nextReady, customStatus) {
    if (typeof pvpState === 'undefined' || !pvpState.inWaitingRoom || !pvpState.role) return;
    const role = pvpState.role;
    pvpState.roomReady = pvpState.roomReady || { host: false, guest: false };
    pvpState.roomReady[role] = !!nextReady;
    pvpState.profiles = pvpState.profiles || { host: null, guest: null };
    pvpState.profiles[role] = getLocalRoomProfile();
    if (window.BOF_AUDIO && typeof window.BOF_AUDIO.playClick === 'function') window.BOF_AUDIO.playClick();

    renderWaitingRoom();
    if (role === 'host') {
      broadcastRoomState();
      checkBothRoomReady();
      if (customStatus) setWaitingRoomStatus(customStatus, 'info');
    } else {
      sendRoomPacket({
        type: 'PVP_LOBBY_READY',
        role: 'guest',
        ready: !!nextReady,
        username: getEffectivePlayerName(),
        avatar: getEffectivePlayerAvatar()
      });
      if (customStatus) {
        setWaitingRoomStatus(customStatus, 'info');
      } else {
        setWaitingRoomStatus(
          nextReady ? '⏳ คุณพร้อมแล้ว — รอเจ้าห้องกด "พร้อมดวล!"' : 'กดปุ่ม "พร้อมดวล!" ทั้ง 2 ฝั่งเพื่อเริ่มเกม',
          nextReady ? 'ok' : 'info'
        );
      }
    }
  }

  function enterWaitingRoom(statusText) {
    if (typeof pvpState === 'undefined') return;
    if (roomLaunchTimer) { clearTimeout(roomLaunchTimer); roomLaunchTimer = null; }
    pvpState.inWaitingRoom = true;
    pvpState.isMultiplayer = false;
    pvpState.roomReady = { host: false, guest: false };
    pvpState.profiles = pvpState.profiles || { host: null, guest: null };
    if (pvpState.role) pvpState.profiles[pvpState.role] = getLocalRoomProfile();

    const choiceModal = document.getElementById('custom-choice-modal');
    if (choiceModal) choiceModal.style.display = 'none';
    const mulliganModal = document.getElementById('mulligan-modal');
    if (mulliganModal) mulliganModal.style.display = 'none';
    if (typeof removePvpSeriesHud === 'function') removePvpSeriesHud();

    const gameBoard = document.querySelector('.game-container');
    const lobbyScreen = document.getElementById('lobby-screen');
    if (gameBoard) gameBoard.style.display = 'none';
    if (lobbyScreen) lobbyScreen.style.display = '';

    const modal = document.getElementById('pvp-room-modal');
    if (modal) modal.style.display = 'flex';
    updateMultiplayerPlayerBanner();
    showWaitingRoomView(true);
    populateWaitingRoomDeckSelect();
    renderWaitingRoom();
    setWaitingRoomStatus(statusText || '✨ เชื่อมต่อห้องสำเร็จ! เลือกเด็คแล้วกด "พร้อมดวล!" ได้เลย', 'ok');
  }

  function leavePvpRoom(opts = {}) {
    if (hostKeepAliveTimer) { clearInterval(hostKeepAliveTimer); hostKeepAliveTimer = null; }
    if (hostCreateTimeoutTimer) { clearTimeout(hostCreateTimeoutTimer); hostCreateTimeoutTimer = null; }
    if (guestTimeoutTimer) { clearTimeout(guestTimeoutTimer); guestTimeoutTimer = null; }
    if (roomLaunchTimer) { clearTimeout(roomLaunchTimer); roomLaunchTimer = null; }

    if (typeof pvpState !== 'undefined') {
      if (opts.notifyPeer && pvpState.conn && pvpState.conn.open) {
        sendRoomPacket({ type: 'PVP_LEAVE_ROOM', username: getEffectivePlayerName() });
      }
      const connToClose = pvpState.conn;
      const peerToDestroy = pvpState.peer;
      pvpState.isMultiplayer = false;
      pvpState.inWaitingRoom = false;
      pvpState.conn = null;
      pvpState.peer = null;
      pvpState.roomCode = null;
      pvpState.role = null;
      pvpState.format = 'BO1';
      pvpState.series = { hostWins: 0, guestWins: 0, gameNum: 1 };
      pvpState.firstTurnRole = 'host';
      pvpState.roomReady = { host: false, guest: false };
      pvpState.profiles = { host: null, guest: null };
      pvpState._seriesRecordedForGame = 0;

      if (connToClose || peerToDestroy) {
        setTimeout(() => {
          try { if (connToClose) connToClose.close(); } catch (e) {}
          try { if (peerToDestroy) peerToDestroy.destroy(); } catch (e) {}
        }, opts.notifyPeer ? 60 : 0);
      }
    }

    showWaitingRoomView(false);
    const hostBtn = document.getElementById('btn-create-room');
    const codeBox = document.getElementById('room-code-display');
    if (hostBtn) { hostBtn.disabled = false; hostBtn.textContent = '➕ สร้างห้องใหม่ (รับรหัส 4 หลัก)'; }
    if (codeBox) codeBox.style.display = 'none';
    resetGuestJoinButtons();
    setJoinStatus(opts.statusText || '', opts.statusType || 'info');
  }

  function handlePvpRoomPacket(data) {
    if (!data || !data.type || typeof pvpState === 'undefined') return false;

    if (data.type === 'PVP_HELLO' || data.type === 'GUEST_READY') {
      const oppRole = pvpState.role === 'host' ? 'guest' : 'host';
      pvpState.profiles = pvpState.profiles || { host: null, guest: null };
      if (data.username) {
        pvpState.profiles[oppRole] = { username: data.username, avatar: data.avatar || AVATAR_LEADERS[0].image };
      }
      if (pvpState.inWaitingRoom) {
        renderWaitingRoom();
        if (pvpState.role === 'host') broadcastRoomState();
      }
      return true;
    }

    if (data.type === 'PVP_ROOM_STATE') {
      if (data.format) pvpState.format = data.format;
      if (data.series) pvpState.series = Object.assign({ hostWins: 0, guestWins: 0, gameNum: 1 }, data.series);
      if (data.firstTurnRole) pvpState.firstTurnRole = data.firstTurnRole;
      if (data.roomReady) pvpState.roomReady = Object.assign({ host: false, guest: false }, data.roomReady);
      if (data.profiles) {
        pvpState.profiles = Object.assign({ host: null, guest: null }, data.profiles);
        if (pvpState.role) pvpState.profiles[pvpState.role] = getLocalRoomProfile();
      }
      if (pvpState.inWaitingRoom) {
        renderWaitingRoom();
        const ready = pvpState.roomReady;
        if (ready.host && ready.guest) {
          setWaitingRoomStatus('✨ ทั้ง 2 ฝั่งพร้อมแล้ว! กำลังเปิดสนามดวล...', 'ok');
        } else if (ready[pvpState.role]) {
          setWaitingRoomStatus('⏳ คุณพร้อมแล้ว — รอเจ้าห้องกด "พร้อมดวล!"', 'ok');
        }
      }
      return true;
    }

    if (data.type === 'PVP_LOBBY_READY') {
      if (pvpState.role === 'host') {
        pvpState.roomReady = pvpState.roomReady || { host: false, guest: false };
        pvpState.roomReady.guest = !!data.ready;
        if (data.username) {
          pvpState.profiles = pvpState.profiles || { host: null, guest: null };
          pvpState.profiles.guest = { username: data.username, avatar: data.avatar || AVATAR_LEADERS[0].image };
        }
        renderWaitingRoom();
        broadcastRoomState();
        checkBothRoomReady();
      }
      return true;
    }

    if (data.type === 'PVP_RETURN_ROOM') {
      if (data.format) pvpState.format = data.format;
      if (data.resetSeries) {
        pvpState.series = { hostWins: 0, guestWins: 0, gameNum: 1 };
        pvpState.firstTurnRole = 'host';
      } else if (data.series) {
        pvpState.series = Object.assign({ hostWins: 0, guestWins: 0, gameNum: 1 }, data.series);
        pvpState.firstTurnRole = data.firstTurnRole || ((pvpState.series.gameNum % 2 === 0) ? 'guest' : 'host');
      }
      const who = data.fromName || 'เพื่อน';
      const msg = data.resetSeries
        ? `🔄 ${who} ชวนรีแมตช์ในห้องเดิม! เลือกเด็คแล้วกด "พร้อมดวล!" ได้เลย`
        : `⚔️ ${who} เข้าห้องรอเกมที่ ${pvpState.series.gameNum}/3 แล้ว! สลับเด็คแล้วกด "พร้อมดวล!"`;
      enterWaitingRoom(msg);
      if (pvpState.role === 'host') broadcastRoomState();
      return true;
    }

    if (data.type === 'PVP_LEAVE_ROOM') {
      const who = data.username || 'เพื่อน';
      if (pvpState.inWaitingRoom || (typeof gameState !== 'undefined' && gameState.gameOver)) {
        const choiceModal = document.getElementById('custom-choice-modal');
        if (choiceModal) choiceModal.style.display = 'none';
        const gameBoard = document.querySelector('.game-container');
        const lobbyScreen = document.getElementById('lobby-screen');
        if (gameBoard) gameBoard.style.display = 'none';
        if (lobbyScreen) lobbyScreen.style.display = '';
        const modal = document.getElementById('pvp-room-modal');
        if (modal) modal.style.display = 'flex';
        leavePvpRoom({ notifyPeer: false, statusText: `🚪 ${who} ออกจากห้องแล้ว`, statusType: 'info' });
      }
      return true;
    }

    return false;
  }

  function showPvpEndMatch(title, desc) {
    const isWin = String(title).includes('ชนะ');
    const role = pvpState.role || 'host';
    const oppRole = role === 'host' ? 'guest' : 'host';
    pvpState.series = pvpState.series || { hostWins: 0, guestWins: 0, gameNum: 1 };
    const gNum = pvpState.series.gameNum || 1;

    if (pvpState._seriesRecordedForGame !== gNum) {
      pvpState._seriesRecordedForGame = gNum;
      const winnerRole = isWin ? role : oppRole;
      if (winnerRole === 'host') pvpState.series.hostWins = (pvpState.series.hostWins || 0) + 1;
      else pvpState.series.guestWins = (pvpState.series.guestWins || 0) + 1;
    }

    const myWins = role === 'host' ? pvpState.series.hostWins : pvpState.series.guestWins;
    const oppWins = role === 'host' ? pvpState.series.guestWins : pvpState.series.hostWins;
    const oppName = (pvpState.profiles && pvpState.profiles[oppRole] && pvpState.profiles[oppRole].username) || 'เพื่อน';

    const isBO3 = pvpState.format === 'BO3';
    const bo3Ongoing = isBO3 && pvpState.series.hostWins < 2 && pvpState.series.guestWins < 2;

    if (bo3Ongoing) {
      const nextGameNum = gNum + 1;
      const nextFirstRole = (nextGameNum % 2 === 0) ? 'guest' : 'host';
      const summaryDesc = `${desc || ''}\n\n🏆 สกอร์ซีรีส์ BO3 (เกมที่ ${gNum}/3): คุณ ${myWins} - ${oppWins} ${oppName}`;
      showChoiceModal(title, summaryDesc, [
        {
          label: `⚔️ เกมถัดไป (เกมที่ ${nextGameNum}/3 · สลับเด็คได้)`,
          color: '#16a34a',
          onSelect: () => {
            pvpState.series.gameNum = nextGameNum;
            pvpState.firstTurnRole = nextFirstRole;
            sendRoomPacket({
              type: 'PVP_RETURN_ROOM',
              resetSeries: false,
              format: 'BO3',
              series: Object.assign({}, pvpState.series),
              firstTurnRole: nextFirstRole,
              fromName: getEffectivePlayerName()
            });
            enterWaitingRoom(`⚔️ เตรียมลุย BO3 เกมที่ ${nextGameNum}/3! สลับเด็คแล้วกด "พร้อมดวล!"`);
            if (pvpState.role === 'host') broadcastRoomState();
          }
        },
        {
          label: '🚪 ออกจากห้อง / กลับล็อบบี้',
          color: '#475569',
          onSelect: () => {
            if (typeof returnToLobbyScreen === 'function') returnToLobbyScreen();
          }
        }
      ]);
      return;
    }

    const finalTitle = isBO3
      ? (myWins >= 2 ? `🏆 ชนะซีรีส์ BO3! (${myWins} - ${oppWins})` : `💔 จบซีรีส์ BO3 (${myWins} - ${oppWins})`)
      : title;
    const finalDesc = isBO3
      ? `${desc || ''}\n\nสรุปผล BO3: คุณ ${myWins} - ${oppWins} ${oppName}`
      : (desc || '');

    showChoiceModal(finalTitle, finalDesc, [
      {
        label: '🔄 รีแมตช์ในห้องเดิม (ไม่ต้องสร้างรหัสใหม่)',
        color: '#16a34a',
        onSelect: () => {
          pvpState.series = { hostWins: 0, guestWins: 0, gameNum: 1 };
          pvpState.firstTurnRole = 'host';
          sendRoomPacket({
            type: 'PVP_RETURN_ROOM',
            resetSeries: true,
            format: pvpState.format || 'BO1',
            series: { hostWins: 0, guestWins: 0, gameNum: 1 },
            firstTurnRole: 'host',
            fromName: getEffectivePlayerName()
          });
          enterWaitingRoom('🔄 กลับเข้าห้องเดิมแล้ว! เลือกเด็คหรือสลับ BO1/BO3 แล้วกด "พร้อมดวล!"');
          if (pvpState.role === 'host') broadcastRoomState();
        }
      },
      {
        label: '🏠 กลับสู่หน้าล็อบบี้หลัก',
        color: '#3b82f6',
        onSelect: () => {
          if (typeof returnToLobbyScreen === 'function') returnToLobbyScreen();
        }
      }
    ]);
  }

  function cancelHostRoom() {
    leavePvpRoom({ notifyPeer: true });
  }

  window.createPvpRoomAsHost = function () {
    if (typeof Peer === 'undefined') {
      alert('ไม่พบระบบเชื่อมต่อเครือข่ายออนไลน์ (PeerJS) กรุณารีเฟรชหน้าเว็บอีกครั้ง');
      return;
    }
    if (window.BOF_AUDIO && typeof window.BOF_AUDIO.playClick === 'function') window.BOF_AUDIO.playClick();
    if (hostKeepAliveTimer) { clearInterval(hostKeepAliveTimer); hostKeepAliveTimer = null; }
    if (hostCreateTimeoutTimer) { clearTimeout(hostCreateTimeoutTimer); hostCreateTimeoutTimer = null; }

    const hostBtn = document.getElementById('btn-create-room');
    const codeBox = document.getElementById('room-code-display');
    const codeEl = document.getElementById('my-room-code');

    if (hostBtn) { hostBtn.disabled = true; hostBtn.textContent = '⏳ กำลังสร้างห้อง...'; }
    if (codeBox) codeBox.style.display = 'block';
    if (codeEl) codeEl.textContent = 'กำลังสร้าง...';
    setJoinStatus('🔄 กำลังเชื่อมต่อเครือข่ายกลางเพื่อรับรหัสห้อง...', 'info');

    const randomCode = Math.floor(1000 + Math.random() * 9000).toString();
    if (typeof pvpState !== 'undefined') {
      if (pvpState.peer) try { pvpState.peer.destroy(); } catch (e) {}
      pvpState.role = 'host';
      pvpState.roomCode = randomCode;
      pvpState.conn = null;
      pvpState.inWaitingRoom = false;
      pvpState.format = 'BO1';
      pvpState.series = { hostWins: 0, guestWins: 0, gameNum: 1 };
      pvpState.firstTurnRole = 'host';
      pvpState.roomReady = { host: false, guest: false };
      pvpState.profiles = { host: getLocalRoomProfile(), guest: null };

      // Timeout หากเซิร์ฟเวอร์ตอบสนองช้าเกิน 7 วินาที -> auto-retry สุ่มรหัสใหม่ทันที
      hostCreateTimeoutTimer = setTimeout(() => {
        if (pvpState.peer && !pvpState.peer.open && !pvpState.peer.destroyed) {
          if (codeEl) codeEl.textContent = '🔄 กำลังสลับเซิร์ฟเวอร์...';
          try { pvpState.peer.destroy(); } catch (e) {}
          setTimeout(() => window.createPvpRoomAsHost(), 200);
        }
      }, 7000);

      pvpState.peer = new Peer(`my-tcg-room-${randomCode}`, BOF_PEER_CONFIG);

      pvpState.peer.on('open', () => {
        if (hostCreateTimeoutTimer) { clearTimeout(hostCreateTimeoutTimer); hostCreateTimeoutTimer = null; }
        if (codeEl) codeEl.textContent = randomCode;
        if (hostBtn) { hostBtn.disabled = true; hostBtn.textContent = '🏠 ห้องของคุณเปิดอยู่'; }
        setJoinStatus(`✅ ห้อง ${randomCode} พร้อมแล้ว! ส่งรหัสหรือลิงก์ให้เพื่อนได้เลย (เปิดหน้านี้รอไว้)`, 'ok');

        // Keepalive ping ป้องกันการหลุดเมื่อเปิดห้องรอเพื่อนนาน
        if (hostKeepAliveTimer) clearInterval(hostKeepAliveTimer);
        hostKeepAliveTimer = setInterval(() => {
          if (pvpState.peer && !pvpState.peer.destroyed && pvpState.peer.socket && typeof pvpState.peer.socket.send === 'function') {
            try { pvpState.peer.socket.send({ type: 'ping' }); } catch (e) {}
          }
        }, 15000);
      });

      // ดักจับกรณีสัญญาณหลุดเมื่อสลับหน้าจอไปแอปอื่นเพื่อส่งลิงก์
      pvpState.peer.on('disconnected', () => {
        if (pvpState.role === 'host' && !pvpState.isMultiplayer && !pvpState.inWaitingRoom && pvpState.peer && !pvpState.peer.destroyed) {
          if (codeEl) codeEl.textContent = '🔄 กำลังเชื่อมต่อสัญญาณใหม่...';
          try { pvpState.peer.reconnect(); } catch (e) {}
        }
      });

      pvpState.peer.on('error', err => {
        if (hostCreateTimeoutTimer) { clearTimeout(hostCreateTimeoutTimer); hostCreateTimeoutTimer = null; }
        if (hostKeepAliveTimer) { clearInterval(hostKeepAliveTimer); hostKeepAliveTimer = null; }
        if (err && (err.type === 'unavailable-id' || err.type === 'network')) {
          setTimeout(() => window.createPvpRoomAsHost(), 300);
          return;
        }
        if (codeEl) codeEl.textContent = 'เกิดข้อผิดพลาด';
        if (hostBtn) { hostBtn.disabled = false; hostBtn.textContent = '➕ สร้างห้องใหม่ (ลองอีกครั้ง)'; }
        setJoinStatus(`⚠️ เครือข่ายขัดข้อง (${err.message || err.type})`, 'error');
      });

      pvpState.peer.on('connection', conn => {
        if (pvpState.conn && pvpState.conn.open && pvpState.conn !== conn) {
          try { conn.close(); } catch (e) {}
          return;
        }
        if (hostKeepAliveTimer) { clearInterval(hostKeepAliveTimer); hostKeepAliveTimer = null; }
        pvpState.conn = conn;
        if (codeEl) codeEl.textContent = '✨ เพื่อนเชื่อมต่อแล้ว!';
        setJoinStatus('✨ เพื่อนเข้าห้องแล้ว กำลังเปิดห้องรอเตรียมดวล...', 'ok');

        let enteredRoom = false;
        const onHostConnOpen = () => {
          if (enteredRoom) return;
          enteredRoom = true;
          pvpState.profiles.host = getLocalRoomProfile();
          enterWaitingRoom('✨ เพื่อนเข้าห้องแล้ว! เลือกรูปแบบ BO1/BO3 และเด็ค แล้วกด "พร้อมดวล!"');
          sendRoomPacket(Object.assign({ type: 'PVP_HELLO', role: 'host' }, getLocalRoomProfile()));
          broadcastRoomState();
        };

        if (conn.open) {
          onHostConnOpen();
        } else {
          conn.on('open', onHostConnOpen);
        }

        conn.on('data', data => {
          if (!enteredRoom) onHostConnOpen();
          if (handlePvpRoomPacket(data)) return;
          if (typeof window.handleIncomingPvpData === 'function') {
            window.handleIncomingPvpData(data);
          }
        });

        conn.on('close', () => {
          if (pvpState.isMultiplayer && !gameState.gameOver) {
            gameState.gameOver = true;
            disableControls();
            if (typeof _originalSetLog === 'function') _originalSetLog('🔌 ฝ่ายตรงข้ามออกจากการเชื่อมต่อ!');
            showEndMatchModal('🏆 คุณชนะ!', 'ฝ่ายตรงข้ามตัดการเชื่อมต่อไป');
          } else if (pvpState.inWaitingRoom) {
            leavePvpRoom({ notifyPeer: false, statusText: '🔌 เพื่อนหลุดการเชื่อมต่อหรือออกจากห้องแล้ว', statusType: 'error' });
          }
        });
      });
    }
  };

  window.joinPvpRoomAsGuest = function (codeInput) {
    const code = String(codeInput || '').replace(/\D+/g, '').slice(0, 4);
    const modal = document.getElementById('pvp-room-modal');
    if (modal && modal.style.display === 'none') {
      modal.style.display = 'flex';
      updateMultiplayerPlayerBanner();
    }
    if (!code || code.length !== 4) {
      setJoinStatus('⚠️ กรุณากรอกรหัสห้องเป็นตัวเลข 4 หลัก เช่น 4829', 'error');
      const inp = document.getElementById('input-join-code');
      if (inp) inp.focus();
      return;
    }

    if (window.BOF_AUDIO && typeof window.BOF_AUDIO.playClick === 'function') window.BOF_AUDIO.playClick();
    if (guestTimeoutTimer) clearTimeout(guestTimeoutTimer);

    const joinBtn = document.getElementById('btn-join-room');
    const joinInp = document.getElementById('input-join-code');
    const quickJoinBtn = document.getElementById('btn-quick-join-invite');
    if (joinBtn) { joinBtn.disabled = true; joinBtn.textContent = '⏳ กำลังค้นหา...'; }
    if (quickJoinBtn) { quickJoinBtn.disabled = true; quickJoinBtn.textContent = '⏳ กำลังเข้าห้อง...'; }
    if (joinInp) { joinInp.value = code; joinInp.disabled = true; }
    setJoinStatus(`🔄 กำลังค้นหาและเชื่อมต่อไปยังห้อง ${code}...`, 'info');

    if (typeof pvpState !== 'undefined') {
      pvpState.role = 'guest';
      pvpState.roomCode = code;
      pvpState.inWaitingRoom = false;
      pvpState.format = 'BO1';
      pvpState.series = { hostWins: 0, guestWins: 0, gameNum: 1 };
      pvpState.firstTurnRole = 'host';
      pvpState.roomReady = { host: false, guest: false };
      pvpState.profiles = { host: null, guest: getLocalRoomProfile() };

      if (pvpState.peer) try { pvpState.peer.destroy(); } catch (e) {}
      pvpState.peer = new Peer(BOF_PEER_CONFIG);

      let hasConnected = false;
      guestTimeoutTimer = setTimeout(() => {
        if (!hasConnected) {
          if (pvpState.conn) try { pvpState.conn.close(); } catch (e) {}
          if (pvpState.peer) try { pvpState.peer.destroy(); } catch (e) {}
          pvpState.conn = null;
          pvpState.peer = null;
          setJoinStatus(`⚠️ ไม่พบห้อง ${code} หรือเจ้าของห้องสลับไปแอปอื่น (ให้เพื่อนเปิดหน้าเกมรอไว้)`, 'error');
          resetGuestJoinButtons();
          if (joinInp) joinInp.focus();
        }
      }, 14000);

      pvpState.peer.on('open', () => {
        const conn = pvpState.peer.connect(`my-tcg-room-${code}`, Object.assign({ reliable: true }, BOF_PEER_CONFIG));
        pvpState.conn = conn;

        let enteredRoom = false;
        const onGuestConnOpen = () => {
          if (enteredRoom) return;
          enteredRoom = true;
          hasConnected = true;
          clearTimeout(guestTimeoutTimer);
          resetGuestJoinButtons();
          enterWaitingRoom('✨ เข้าห้องสำเร็จ! เลือกเด็คของคุณแล้วกด "พร้อมดวล!" ได้เลย');
          sendRoomPacket(Object.assign({ type: 'PVP_HELLO', role: 'guest' }, getLocalRoomProfile()));
        };

        if (conn.open) {
          onGuestConnOpen();
        } else {
          conn.on('open', onGuestConnOpen);
        }

        conn.on('data', data => {
          hasConnected = true;
          clearTimeout(guestTimeoutTimer);
          if (!enteredRoom && data && data.type !== 'START_PVP_MATCH') onGuestConnOpen();
          if (handlePvpRoomPacket(data)) return;
          if (typeof window.handleIncomingPvpData === 'function') {
            window.handleIncomingPvpData(data);
          }
        });

        conn.on('close', () => {
          if (pvpState.isMultiplayer && !gameState.gameOver) {
            gameState.gameOver = true;
            disableControls();
            if (typeof _originalSetLog === 'function') _originalSetLog('🔌 ฝ่ายตรงข้ามออกจากการเชื่อมต่อ!');
            showEndMatchModal('🏆 คุณชนะ!', 'ฝ่ายตรงข้ามตัดการเชื่อมต่อไป');
          } else if (pvpState.inWaitingRoom) {
            leavePvpRoom({ notifyPeer: false, statusText: '🔌 เจ้าห้องปิดห้องหรือหลุดการเชื่อมต่อ', statusType: 'error' });
          }
        });

        conn.on('error', () => {
          clearTimeout(guestTimeoutTimer);
          setJoinStatus(`⚠️ เกิดข้อผิดพลาดในการเชื่อมต่อไปยังห้อง ${code}`, 'error');
          resetGuestJoinButtons();
        });
      });

      pvpState.peer.on('error', () => {
        clearTimeout(guestTimeoutTimer);
        setJoinStatus(`⚠️ ไม่พบห้อง ${code} หรือระบบเครือข่ายขัดข้อง`, 'error');
        resetGuestJoinButtons();
      });
    }
  };

  function bindMultiplayerUI() {
    updateMultiplayerPlayerBanner();

    // ปุ่มยกเลิก/ปิดห้องฝั่ง Host
    document.getElementById('btn-cancel-host-room')?.addEventListener('click', cancelHostRoom);

    // ปุ่มคัดลอกรหัสห้อง
    document.getElementById('btn-copy-room-code')?.addEventListener('click', () => {
      const code = typeof pvpState !== 'undefined' ? pvpState.roomCode : null;
      if (!code) return;
      navigator.clipboard.writeText(code).then(() => {
        const btn = document.getElementById('btn-copy-room-code');
        if (btn) {
          const old = btn.textContent;
          btn.textContent = '✓ คัดลอกแล้ว!';
          setTimeout(() => { btn.textContent = old; }, 2000);
        }
      }).catch(() => {
        prompt('รหัสห้องของคุณ:', code);
      });
    });

    // ปุ่มคัดลอกลิงก์ชวนเพื่อน
    document.getElementById('btn-copy-room-link')?.addEventListener('click', () => {
      const code = typeof pvpState !== 'undefined' ? pvpState.roomCode : null;
      if (!code) return;
      const url = window.location.origin + window.location.pathname + '?room=' + code;
      navigator.clipboard.writeText(url).then(() => {
        const btn = document.getElementById('btn-copy-room-link');
        if (btn) {
          const old = btn.textContent;
          btn.textContent = '✓ คัดลอกลิงก์แล้ว!';
          setTimeout(() => { btn.textContent = old; }, 2000);
        }
      }).catch(() => {
        prompt('ลิงก์สำหรับส่งให้เพื่อน:', url);
      });
    });

    // ปุ่มแชร์ลิงก์ชวนเพื่อน (Web Share API + Fallback คัดลอกคลิปบอร์ด)
    document.getElementById('btn-share-room-link')?.addEventListener('click', () => {
      const code = typeof pvpState !== 'undefined' ? pvpState.roomCode : null;
      if (!code) return;
      const url = window.location.origin + window.location.pathname + '?room=' + code;
      const btn = document.getElementById('btn-share-room-link');
      const flashBtn = txt => {
        if (!btn) return;
        const old = btn.textContent;
        btn.textContent = txt;
        setTimeout(() => { btn.textContent = old; }, 2000);
      };
      const copyFallback = () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(() => flashBtn('✓ คัดลอกลิงก์แล้ว!')).catch(() => prompt('ส่งลิงก์นี้ให้เพื่อน:', url));
        } else {
          prompt('ส่งลิงก์นี้ให้เพื่อน:', url);
        }
      };
      if (navigator.share) {
        navigator.share({
          title: 'Battle of Friends — ชวนดวลการ์ด!',
          text: `มาดวลการ์ด BOF กัน! รหัสห้อง: ${code}`,
          url
        }).then(() => flashBtn('✓ แชร์แล้ว!')).catch(err => {
          if (err && err.name === 'AbortError') return;
          copyFallback();
        });
      } else {
        copyFallback();
      }
    });

    // ปุ่มเลือกรูปแบบ BO1 / BO3 ในห้องรอ (Host เท่านั้น)
    document.getElementById('mp-format-group')?.addEventListener('click', e => {
      const btn = e.target.closest('.mp-fmt-btn');
      if (!btn || btn.disabled) return;
      if (typeof pvpState === 'undefined' || pvpState.role !== 'host' || !pvpState.inWaitingRoom) return;
      const nextFmt = btn.dataset.format === 'BO3' ? 'BO3' : 'BO1';
      if (pvpState.format === nextFmt) return;
      if (window.BOF_AUDIO && typeof window.BOF_AUDIO.playClick === 'function') window.BOF_AUDIO.playClick();
      pvpState.format = nextFmt;
      pvpState.series = { hostWins: 0, guestWins: 0, gameNum: 1 };
      pvpState.firstTurnRole = 'host';
      renderWaitingRoom();
      broadcastRoomState();
      setWaitingRoomStatus(
        nextFmt === 'BO3'
          ? '🏆 เปลี่ยนเป็นรูปแบบ BO3 (ชนะ 2 ใน 3 · สลับเด็คได้ระหว่างเกม)'
          : '⚔️ เปลี่ยนเป็นรูปแบบ BO1 (เกมเดียวรู้ผล)',
        'info'
      );
    });

    // สลับเด็คภายในห้องรอโดยไม่หลุดการเชื่อมต่อ
    document.getElementById('mp-wr-deck-select')?.addEventListener('change', e => {
      applyWaitingRoomDeckChoice(e.target.value);
    });

    // ปุ่ม Ready Check ในห้องรอ
    document.getElementById('btn-mp-ready')?.addEventListener('click', () => {
      if (typeof pvpState === 'undefined' || !pvpState.inWaitingRoom || !pvpState.role) return;
      const cur = !!(pvpState.roomReady && pvpState.roomReady[pvpState.role]);
      setLocalReady(!cur);
    });

    // ปุ่มออกจากห้องในห้องรอ
    document.getElementById('btn-mp-leave-room')?.addEventListener('click', () => {
      leavePvpRoom({ notifyPeer: true, statusText: '🚪 ออกจากห้องเรียบร้อยแล้ว', statusType: 'info' });
    });

    // ปุ่มวางรหัสห้องจากคลิปบอร์ด
    document.getElementById('btn-paste-join-code')?.addEventListener('click', async () => {
      try {
        const text = await navigator.clipboard.readText();
        const code = String(text || '').replace(/\D+/g, '').slice(0, 4);
        if (code) {
          const inp = document.getElementById('input-join-code');
          if (inp) {
            inp.value = code;
            inp.focus();
            setJoinStatus(`📋 วางรหัส ${code} แล้ว กด "เข้าร่วมห้อง" ได้เลย`, 'info');
          }
        }
      } catch (e) {}
    });

    // กด Enter ในช่องกรอกรหัสห้องเพื่อเข้าร่วมทันที
    document.getElementById('input-join-code')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const code = document.getElementById('input-join-code').value;
        window.joinPvpRoomAsGuest(code);
      }
    });

    // แก้ไขชื่อเล่น Guest ด่วนในหน้าสร้างห้อง
    const editGuestBtn = document.getElementById('mp-btn-edit-guest');
    const guestEditRow = document.getElementById('mp-guest-edit-row');
    const guestNameInput = document.getElementById('mp-guest-name-input');
    const saveGuestBtn = document.getElementById('mp-btn-save-guest');
    const cancelGuestBtn = document.getElementById('mp-btn-cancel-guest');

    editGuestBtn?.addEventListener('click', () => {
      if (!guestEditRow) return;
      const isOpen = guestEditRow.style.display !== 'none';
      guestEditRow.style.display = isOpen ? 'none' : 'flex';
      if (!isOpen && guestNameInput) {
        guestNameInput.value = localStorage.getItem(GUEST_NICK_KEY) || (currentUser ? currentUser.username : '');
        guestNameInput.focus();
      }
    });

    cancelGuestBtn?.addEventListener('click', () => {
      if (guestEditRow) guestEditRow.style.display = 'none';
    });

    saveGuestBtn?.addEventListener('click', () => {
      if (!guestNameInput) return;
      const val = guestNameInput.value.trim();
      if (!val) return;
      try {
        localStorage.setItem(GUEST_NICK_KEY, val);
      } catch (e) {}
      if (guestEditRow) guestEditRow.style.display = 'none';
      renderAuthBar();
      updateInGamePlayerIdentity();
      updateMultiplayerPlayerBanner();
      if (typeof pvpState !== 'undefined' && pvpState.inWaitingRoom && pvpState.role) {
        pvpState.profiles = pvpState.profiles || { host: null, guest: null };
        pvpState.profiles[pvpState.role] = getLocalRoomProfile();
        renderWaitingRoom();
        sendRoomPacket(Object.assign({ type: 'PVP_HELLO', role: pvpState.role }, getLocalRoomProfile()));
        if (pvpState.role === 'host') broadcastRoomState();
      }
    });

    // ตรวจจับกรณีสลับหน้าจอ (เช่น กลับมาจากแอปแชทหลังส่งลิงก์ให้เพื่อน) ให้ต่อสัญญาณห้องทันที
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (typeof pvpState !== 'undefined' && pvpState.role === 'host' && !pvpState.isMultiplayer && !pvpState.inWaitingRoom && pvpState.peer) {
          if (pvpState.peer.disconnected && !pvpState.peer.destroyed) {
            const codeEl = document.getElementById('my-room-code');
            if (codeEl) codeEl.textContent = '🔄 กำลังฟื้นฟูห้อง...';
            try { pvpState.peer.reconnect(); } catch (e) {}
          }
        }
      }
    });

    // ตรวจจับ URL Parameter ชวนเข้าห้อง (?room=XXXX หรือ #room=XXXX)
    checkUrlInviteRoom();
  }

  window.BOFPvpRoom = {
    showEndMatch: showPvpEndMatch,
    enterWaitingRoom,
    renderWaitingRoom,
    leaveRoom: leavePvpRoom,
    onReturnToLobby: () => {
      if (typeof pvpState !== 'undefined' && pvpState.conn && pvpState.conn.open) {
        sendRoomPacket({ type: 'PVP_LEAVE_ROOM', username: getEffectivePlayerName() });
      }
      showWaitingRoomView(false);
      resetGuestJoinButtons();
    }
  };

  function checkUrlInviteRoom() {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      let roomCode = urlParams.get('room') || '';
      if (!roomCode && window.location.hash) {
        const match = window.location.hash.match(/room=(\d{4})/i);
        if (match) roomCode = match[1];
      }
      roomCode = String(roomCode || '').replace(/\D+/g, '').slice(0, 4);
      if (roomCode.length === 4) {
        const modal = document.getElementById('pvp-room-modal');
        const inp = document.getElementById('input-join-code');
        const banner = document.getElementById('mp-invite-banner');
        const codeTxt = document.getElementById('mp-invite-code-text');
        const quickJoinBtn = document.getElementById('btn-quick-join-invite');

        if (inp) inp.value = roomCode;
        if (codeTxt) codeTxt.textContent = roomCode;
        if (banner) banner.style.display = 'flex';
        if (modal) modal.style.display = 'flex';

        setJoinStatus(`🎉 ได้รับคำเชิญเข้าห้อง ${roomCode} กดปุ่ม "เข้าร่วมทันที" เพื่อเริ่มเล่นได้เลย`, 'info');

        quickJoinBtn?.addEventListener('click', () => {
          window.joinPvpRoomAsGuest(roomCode);
        });
      }
    } catch (e) {}
  }

  function tryImportMigrationFromHash() {
    try {
      const m = /^#migrate=([A-Za-z0-9\-_]+)$/.exec(window.location.hash || '');
      if (!m) return;
      const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const payload = JSON.parse(new TextDecoder().decode(bytes));
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return;

      let importedCount = 0;
      if (payload.accounts && typeof payload.accounts === 'object' && !Array.isArray(payload.accounts)) {
        const db = loadLocalAccounts();
        Object.entries(payload.accounts).forEach(([k, prof]) => {
          if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
          if (!prof || typeof prof !== 'object' || !prof.username) return;
          if (!db[k] || Number(prof.packsOpened || 0) > Number(db[k].packsOpened || 0)) {
            db[k] = prof;
            importedCount++;
          }
        });
        saveLocalAccounts(db);
      }
      if (payload.activeUser && typeof payload.activeUser === 'string' && !localStorage.getItem(STORAGE_SESSION_KEY)) {
        localStorage.setItem(STORAGE_SESSION_KEY, payload.activeUser);
      }
      if (payload.guestEco && typeof payload.guestEco === 'string' && !localStorage.getItem('bof_guest_economy_v2')) {
        localStorage.setItem('bof_guest_economy_v2', payload.guestEco);
      }
      if (payload.deckSlots && typeof payload.deckSlots === 'string' && !localStorage.getItem('bof_deck_slots_v1')) {
        localStorage.setItem('bof_deck_slots_v1', payload.deckSlots);
      }
      if (payload.mainDeck && typeof payload.mainDeck === 'string' && !localStorage.getItem(DECK_STORAGE_KEY)) {
        localStorage.setItem(DECK_STORAGE_KEY, payload.mainDeck);
      }
      history.replaceState(null, '', window.location.pathname + window.location.search);
      if (importedCount > 0) {
        setTimeout(() => alert(`🎉 ย้ายข้อมูลบัญชีเก่าสำเร็จ! (นำเข้า ${importedCount} บัญชีเรียบร้อยแล้ว)`), 250);
      }
    } catch (e) {
      console.warn('[BOF Migrate]', e);
    }
  }

  async function restoreSession() {
    tryImportMigrationFromHash();
    await initFirebaseIfConfigured();
    try {
      const savedKey = localStorage.getItem(STORAGE_SESSION_KEY);
      if (savedKey) {
        const db = loadLocalAccounts();
        if (db[savedKey]) {
          currentUser = db[savedKey];
          applyProfileDeckToGame(currentUser);
        }
      }
    } catch (e) {}

    // ถ้าเปิด Firebase Cloud Sync แล้ว ให้ดึงข้อมูลล่าสุดจาก Cloud อัตโนมัติ (แก้ปัญหาเล่นบนมือถือแล้วเปิดคอมข้อมูลไม่ตรง)
    if (firebaseReady && fbAuth && fbDb) {
      const fbUser = await new Promise(resolve => {
        let settled = false;
        const timer = setTimeout(() => { if (!settled) { settled = true; resolve(fbAuth.currentUser || null); } }, 3000);
        const unsub = fbAuth.onAuthStateChanged(u => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (typeof unsub === 'function') unsub();
          resolve(u || null);
        });
      });
      if (fbUser && fbUser.uid) {
        // หากเปิดบัญชีเก่าในเครื่องไว้ ห้ามให้เซสชัน Cloud เดิมมาทับ
        const localIsUnsynced = Boolean(currentUser && !isCloudSyncedUser(currentUser));
        if (!localIsUnsynced) {
          const cloudProfile = await pullLatestFromCloud(fbUser.uid, currentUser ? currentUser.username : '');
          if (cloudProfile) {
            const sameAccount = !currentUser
              || currentUser.uid === fbUser.uid
              || usernameKey(cloudProfile.username) === usernameKey(currentUser.username);
            if (sameAccount) {
              const localTime = Number((currentUser && currentUser.updatedAt) || 0);
              const cloudTime = Number(cloudProfile.updatedAt || 0);
              if (!currentUser || cloudTime >= localTime) {
                currentUser = cloudProfile;
                applyProfileDeckToGame(currentUser);
                await persistCurrentUserProfile({ skipCloud: true, preserveUpdatedAt: true });
                document.dispatchEvent(new CustomEvent('bof:economy'));
              } else {
                currentUser.uid = fbUser.uid;
                await persistCurrentUserProfile({ skipReloadShop: true });
              }
            }
          }
        }
      }
    }

    renderAuthBar();
    updateInGamePlayerIdentity();
  }

  window.BOFAuth = {
    currentUser: () => currentUser,
    getEffectivePlayerName,
    getEffectivePlayerAvatar,
    onOpenMultiplayerModal: () => {
      updateMultiplayerPlayerBanner();
      if (typeof pvpState !== 'undefined' && pvpState.inWaitingRoom && pvpState.conn && pvpState.conn.open) {
        showWaitingRoomView(true);
        populateWaitingRoomDeckSelect();
        renderWaitingRoom();
      } else {
        showWaitingRoomView(false);
        setJoinStatus('', 'info');
      }
    },
    onCloseMultiplayerModal: () => {
      if (typeof pvpState !== 'undefined' && (pvpState.inWaitingRoom || (pvpState.role === 'host' && !pvpState.isMultiplayer))) {
        leavePvpRoom({ notifyPeer: true });
      }
      setJoinStatus('', 'info');
    },
    loginAccount,
    registerAccount,
    logoutAccount,
    upgradeLocalAccountToCloud,
    isCloudSynced: () => Boolean(firebaseReady && isCloudSyncedUser(currentUser)),
    syncProgress: () => {
      if (!currentUser) return;
      persistCurrentUserProfile({ skipReloadShop: true });
    },
    isCloudEnabled: () => firebaseReady,
    syncNowFromCloud: async () => {
      if (!firebaseReady || !currentUser || !currentUser.uid || String(currentUser.uid).startsWith('local_')) return false;
      const cloudProfile = await pullLatestFromCloud(currentUser.uid, currentUser.username);
      if (!cloudProfile) return false;
      currentUser = cloudProfile;
      applyProfileDeckToGame(currentUser);
      await persistCurrentUserProfile({ skipCloud: true, preserveUpdatedAt: true });
      document.dispatchEvent(new CustomEvent('bof:economy'));
      return true;
    },
    syncEconomy: eco => {
      if (!currentUser || !eco) return;
      currentUser.coins = eco.coins;
      currentUser.shards = typeof eco.shards === 'number' ? eco.shards : (currentUser.shards || 150);
      currentUser.pity = eco.pity;
      currentUser.ownedCards = eco.ownedCards;
      if (eco.ownedDecks) currentUser.ownedDecks = eco.ownedDecks;
      currentUser.packsOpened = eco.packsOpened;
      currentUser.lastDailyClaimDate = eco.lastDailyClaimDate;
      currentUser.dailyProgress = eco.dailyProgress;
      currentUser.claimedQuests = eco.claimedQuests;
      currentUser.weeklyProgress = eco.weeklyProgress;
      currentUser.claimedWeekly = eco.claimedWeekly;
      currentUser.ownedCosmetics = eco.ownedCosmetics;
      currentUser.equippedCosmetics = eco.equippedCosmetics;
      persistCurrentUserProfile();
    }
  };

  bindAuthUI();
  bindMultiplayerUI();
  hookGameEvents();
  restoreSession();
})();
