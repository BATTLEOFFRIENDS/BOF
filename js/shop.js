/* ============================================================================
   SHOP, FOIL SHOWCASE & BOOSTER PACK SYSTEM (BOF)
   - เรทการสุ่มต่อใบ (ซองละ 1 ใบ รวมการ์ด Leader SSR):
     N = 40% | R = 30% | SR = 20% | SSR = 10%
   - สุ่ม 1 ซอง (1 ใบ) = 200 Coins
   - สุ่ม 10 ซอง (10 ใบ) = ลดราคา 10% เหลือ 1,800 Coins (จากปกติ 2,000 Coins)
   - เรียงลำดับการ์ดที่สุ่มได้จากความแรร์น้อยไปมาก (ซ้าย -> ขวา: N -> R -> SR -> SSR)
   - แอนิเมชันเปิดซองสุ่มการ์ด: 🌌 วงเวทมิติพลังงาน (Dimensional Portal Summon)
   - หลังจบแอนิเมชันจะเด้งหน้าต่างป๊อปอัปแสดงผลการเปิดซองขึ้นมากลางจอทันที
   ============================================================================ */
(function () {
  const GUEST_ECONOMY_KEY = 'bof_guest_economy_v2';
  const STARTING_COINS = 2000;
  const PACK_PRICE = 200;
  const TEN_PACK_DISCOUNT = 0.10; // ลด 10%
  const TEN_PACK_PRICE = Math.round(PACK_PRICE * 10 * (1 - TEN_PACK_DISCOUNT)); // 1,800 Coins
  const CARDS_PER_PACK = 1;

  // เรทการออกของแต่ละใบในซอง (รวม 100%)
  const RARITY_RATES = { N: 40, R: 30, SR: 20, SSR: 10 };
  // ลำดับความแรร์จากน้อยไปมาก (ซ้ายไปขวา)
  const RARITY_ORDER = { N: 1, R: 2, SR: 3, SSR: 4 };

  // ตู้ซองสุ่มการ์ดแยกตาม 6 เด็คหลัก (รวมการ์ด Leader ระดับ SSR ในแต่ละซองด้วย)
  const FACTION_PACKS = [
    {
      id: 'pack_jit',
      name: 'ซองเด็คจิต',
      sub: 'สุ่มการ์ดสายเด็คจิต (มีโอกาสออก Leader มายฮีโร่ เดจิต SSR!)',
      color: '#3ee08f',
      image: 'images/เด็คจิต/1.png',
      prefix: 'images/เด็คจิต/',
      price: PACK_PRICE,
      tenPrice: TEN_PACK_PRICE
    },
    {
      id: 'pack_nuea',
      name: 'ซองขุนเหนือ',
      sub: 'สุ่มการ์ดสายเด็คเหนือ (มีโอกาสออก Leader ขุนเหนือ SSR!)',
      color: '#5eb8ff',
      image: 'images/เด็คเหนือ/1.png',
      prefix: 'images/เด็คเหนือ/',
      price: PACK_PRICE,
      tenPrice: TEN_PACK_PRICE
    },
    {
      id: 'pack_doom',
      name: 'ซองวันสิ้นโลก',
      sub: 'สุ่มการ์ดสายวันสิ้นโลก (มีโอกาสออก Leader วันสิ้นโลก SSR!)',
      color: '#ff6470',
      image: 'images/วันสิ้นโลก/1.png',
      prefix: 'images/วันสิ้นโลก/',
      price: PACK_PRICE,
      tenPrice: TEN_PACK_PRICE
    },
    {
      id: 'pack_dino',
      name: 'ซองศูนย์วิจัยไดโน',
      sub: 'สุ่มการ์ดสายไดโนเสาร์ (มีโอกาสออก Leader ศูนย์วิจัยไดโน SSR!)',
      color: '#f5b841',
      image: 'images/ไดโน/1.png',
      prefix: 'images/ไดโน/',
      price: PACK_PRICE,
      tenPrice: TEN_PACK_PRICE
    },
    {
      id: 'pack_demon',
      name: 'ซองเด็คปีศาจ',
      sub: 'สุ่มการ์ดสายเด็คปีศาจ (มีโอกาสออก Leader ปีศาจ SSR!)',
      color: '#c084fc',
      image: 'images/เด็คปีศาจ/1.png',
      prefix: 'images/เด็คปีศาจ/',
      price: PACK_PRICE,
      tenPrice: TEN_PACK_PRICE
    },
    {
      id: 'pack_oat',
      name: 'ซองเด็คโอ็ต',
      sub: 'สุ่มการ์ดสายเด็คโอ็ต (มีโอกาสออก Leader ไอโอ๊ตบ้าทุกสิ่ง SSR!)',
      color: '#fb923c',
      image: 'images/เด็คโอ๊ต/1.png',
      prefix: 'images/เด็คโอ๊ต/',
      price: PACK_PRICE,
      tenPrice: TEN_PACK_PRICE
    },
    {
      id: 'pack_madoka',
      name: 'ซองเด็คมาโดกะ',
      sub: 'สุ่มการ์ดสายมาโดกะ (มีโอกาสออก Leader มาโดกะ SSR!)',
      color: '#f472b6',
      image: 'images/มาโดกะ/1.png',
      prefix: 'images/มาโดกะ/',
      price: PACK_PRICE,
      tenPrice: TEN_PACK_PRICE
    },
    {
      id: 'pack_killer',
      name: 'ซองเด็คคิลเลอร์',
      sub: 'สุ่มการ์ดสายคิลเลอร์ (มีโอกาสออก Leader ENTITY SSR!)',
      color: '#dc2626',
      image: 'images/Killer/1.png',
      prefix: 'images/Killer/',
      price: PACK_PRICE,
      tenPrice: TEN_PACK_PRICE
    },
    {
      id: 'pack_bt01',
      name: 'ซองบูสเตอร์01',
      sub: 'ชุดเสริมบูสเตอร์ 01 (ลุ้น SR โทโคยาจิต & ผู้บัญชาการ เอล่า)',
      color: '#f97316',
      image: 'images/BT/BT01/2.png',
      backImage: 'images/BT/BT01/8.png',
      prefix: 'images/BT/BT01/',
      rates: { N: 50, R: 40, SR: 10 },
      price: PACK_PRICE,
      tenPrice: TEN_PACK_PRICE
    },
    {
      id: 'pack_bt02',
      name: 'ซองบูสเตอร์02',
      sub: 'ชุดเสริมบูสเตอร์ 02 (ลุ้น SR ฮานาบิ, ฮิบานะ, Krasue, Lich, Uroboros-NE)',
      color: '#a855f7',
      image: 'images/BT/BT02/1.png',
      backImage: 'images/BT/BT02/2.png',
      prefix: 'images/BT/BT02/',
      rates: { N: 50, R: 40, SR: 10 },
      price: PACK_PRICE,
      tenPrice: TEN_PACK_PRICE
    },
    {
      id: 'pack_bt03',
      name: 'ซองบูสเตอร์03',
      sub: 'ชุดเสริมบูสเตอร์ 03 (ลุ้น SR เดจิต 5% & ถีบสวน)',
      color: '#22c55e',
      image: 'images/BT/BT03/4.png',
      backImage: 'images/BT/BT03/5.png',
      prefix: 'images/BT/BT03/',
      rates: { N: 50, R: 35, SR: 15 },
      price: PACK_PRICE,
      tenPrice: TEN_PACK_PRICE
    }
  ];

  // โหมด Guest มีการ์ดทุกใบครบจำนวนสูงสุดเพื่อทดลองเล่นได้ทุกเด็ค
  function getGuestFullOwned() {
    const map = {};
    if (typeof CARD_DATABASE !== 'undefined') {
      CARD_DATABASE.forEach(c => {
        map[c.id] = c.type === 'Leader' ? 1 : (c.maxCopies || 2);
      });
    }
    return map;
  }

  function isLoggedInUser() {
    return Boolean(
      window.BOFAuth &&
      typeof window.BOFAuth.currentUser === 'function' &&
      window.BOFAuth.currentUser()
    );
  }

  // คำนวณรอบวันเควสต์ตามเวลาประเทศไทย (UTC+7) รีวันทุก 06:00 น.
  function getThaiQuestDayKey() {
    const now = new Date();
    const utcMs = now.getTime() + (now.getTimezoneOffset() * 60000);
    const thaiNow = new Date(utcMs + (7 * 3600000));
    if (thaiNow.getHours() < 6) {
      thaiNow.setDate(thaiNow.getDate() - 1);
    }
    const y = thaiNow.getFullYear();
    const m = String(thaiNow.getMonth() + 1).padStart(2, '0');
    const d = String(thaiNow.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // เวลาไทยแบบ "นาฬิกาผนัง" (เหมือน getThaiQuestDayKey)
  function thaiNow() {
    const n = new Date();
    return new Date(n.getTime() + n.getTimezoneOffset() * 60000 + 7 * 3600000);
  }
  // รอบเควสต์รายสัปดาห์: เริ่มวันจันทร์ 06:00 น. เวลาไทย · คีย์ = วันที่ของวันจันทร์นั้น
  function weekStart() {
    const t = thaiNow();
    t.setHours(t.getHours() - 6);
    t.setDate(t.getDate() - ((t.getDay() + 6) % 7));
    t.setHours(6, 0, 0, 0);
    return t;
  }
  function getThaiQuestWeekKey() {
    const t = weekStart();
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  }
  function msToWeeklyReset() {
    const t = weekStart();
    t.setDate(t.getDate() + 7);
    return Math.max(0, t - thaiNow());
  }
  function msToDailyReset() {
    const t = thaiNow(), r = new Date(t);
    if (t.getHours() >= 6) r.setDate(r.getDate() + 1);
    r.setHours(6, 0, 0, 0);
    return Math.max(0, r - t);
  }

  // ตัวนับเควสต์: รีเซ็ตรายวัน/รายสัปดาห์เมื่อข้ามรอบ แล้วนับเพิ่มทั้งสองฝั่งพร้อมกัน
  const freshProgress = () => ({ packsOpened: 0, craftsDone: 0, duelsCompleted: 0, duelsWon: 0 });
  function ensureProgress(eco = economy) {
    const d = getThaiQuestDayKey(), w = getThaiQuestWeekKey();
    if (!eco.dailyProgress || eco.dailyProgress.date !== d) { eco.dailyProgress = { date: d, ...freshProgress() }; eco.claimedQuests = {}; }
    if (!eco.weeklyProgress || eco.weeklyProgress.week !== w) { eco.weeklyProgress = { week: w, ...freshProgress() }; eco.claimedWeekly = {}; }
    if (!eco.claimedQuests) eco.claimedQuests = {};
    if (!eco.claimedWeekly) eco.claimedWeekly = {};
    return eco;
  }
  function bumpProgress(field, n = 1) {
    ensureProgress();
    economy.dailyProgress[field] = (economy.dailyProgress[field] || 0) + n;
    economy.weeklyProgress[field] = (economy.weeklyProgress[field] || 0) + n;
  }



  const DEFAULT_OWNED_COSMETICS = {
    cb_default: true,
    pf_default: true,
    tt_default: true,
    mt_default: true
  };

  const DEFAULT_EQUIPPED_COSMETICS = {
    card_back: 'cb_default',
    frame: 'pf_default',
    title: 'tt_default',
    arena_theme: 'mt_default'
  };

  const COSMETIC_ITEMS = [
    // 1. ลายหลังการ์ด (Card Backs — ภาพอาร์ตจริงครบทั้ง 13 ลาย)
    {
      id: 'cb_default',
      category: 'card_back',
      name: 'ลายมาตรฐาน BOF',
      desc: 'หลังการ์ดดั้งเดิมประจำสมรภูมิ Battle of Friends',
      currency: 'free',
      price: 0,
      rarity: 'N',
      image: 'images/card-back.png',
      styleId: 'default'
    },
    {
      id: 'cb_crimson_hero',
      category: 'card_back',
      name: 'ลายมังกรเพลิงราชันย์',
      desc: 'วงเวทอัคคีสีแดงชาดและตราดาบเพลิงแห่งฮีโร่',
      currency: 'coins',
      price: 900,
      rarity: 'R',
      image: 'images/ด้านหลังการ์ด/cb_crimson_hero.jpg',
      styleId: 'crimson'
    },
    {
      id: 'cb_siam_royal',
      category: 'card_back',
      name: 'ลายกนกทองคำสยาม',
      desc: 'ลวดลายไทยประยุกต์สีทองอร่ามประจำกองทัพขุนเหนือ',
      currency: 'coins',
      price: 900,
      rarity: 'R',
      image: 'images/ด้านหลังการ์ด/cb_siam_royal.jpg',
      styleId: 'gold'
    },
    {
      id: 'cb_emerald_dino',
      category: 'card_back',
      name: 'ลายมรกตดึกดำบรรพ์',
      desc: 'คริสตัลพลังงานชีวมวลสีเขียวมรกตแห่งศูนย์วิจัยไดโน',
      currency: 'coins',
      price: 1000,
      rarity: 'R',
      image: 'images/ด้านหลังการ์ด/cb_emerald_dino.jpg',
      styleId: 'emerald'
    },
    {
      id: 'cb_cosmic_doom',
      category: 'card_back',
      name: 'ลายจักรวาลวันสิ้นโลก',
      desc: 'เข็มทิศดาราและเนบิวลากาลเวลาแห่งโลกอนาคต',
      currency: 'coins',
      price: 1200,
      rarity: 'SR',
      image: 'images/ด้านหลังการ์ด/cb_cosmic_doom.jpg',
      styleId: 'cosmic'
    },
    {
      id: 'cb_abyss_demon',
      category: 'card_back',
      name: 'ลายเนตรมิติมืดจอมมาร',
      desc: 'วงแหวนสุริยุปราคาสีม่วงทมิฬและตราบาปทั้งเจ็ด',
      currency: 'shards',
      price: 250,
      rarity: 'SR',
      image: 'images/ด้านหลังการ์ด/cb_abyss_demon.jpg',
      styleId: 'abyss'
    },
    {
      id: 'cb_cyber_matrix',
      category: 'card_back',
      name: 'ลายไซเบอร์นีออน',
      desc: 'แผงวงจรนีออนโอเวอร์ไดรฟ์สีฟ้า-ชมพูสุดล้ำ',
      currency: 'coins',
      price: 1200,
      rarity: 'SR',
      image: 'images/ด้านหลังการ์ด/cb_cyber_matrix.jpg',
      styleId: 'cosmic'
    },
    {
      id: 'cb_sakura_moon',
      category: 'card_back',
      name: 'ลายจันทราซากุระสีชาด',
      desc: 'พระจันทร์สีเลือดและกลีบซากุระต้องมนตร์ยามรัตติกาล',
      currency: 'shards',
      price: 300,
      rarity: 'SSR',
      image: 'images/ด้านหลังการ์ด/cb_sakura_moon.jpg',
      styleId: 'crimson'
    },
    {
      id: 'cb_prismatic_holo',
      category: 'card_back',
      name: 'ลายปริซึมราชันย์ไร้พ่าย',
      desc: 'คริสตัลสายรุ้งโฮโลแกรม 7 สี ระดับตำนานสูงสุดแห่ง BOF',
      currency: 'coins',
      price: 2000,
      rarity: 'SSR',
      image: 'images/ด้านหลังการ์ด/cb_prismatic_holo.jpg',
      styleId: 'gold'
    },
    {
      id: 'cb_soul_gem',
      category: 'card_back',
      name: 'ลายโซลเจมแห่งปาฏิหาริย์',
      desc: 'คริสตัลดวงใจสาวน้อยเวทมนตร์และวงเวทแห่งความหวัง',
      currency: 'coins',
      price: 1100,
      rarity: 'SR',
      image: 'images/ด้านหลังการ์ด/cb_soul_gem.jpg',
      styleId: 'crimson'
    },
    {
      id: 'cb_blademaster',
      category: 'card_back',
      name: 'ลายเพลงดาบสุริยัน',
      desc: 'คมดาบเพลิงคู่สุริยะและตราประทับแห่งกองทัพมังกรเพลิง',
      currency: 'coins',
      price: 1200,
      rarity: 'SR',
      image: 'images/ด้านหลังการ์ด/cb_blademaster.jpg',
      styleId: 'crimson'
    },
    {
      id: 'cb_chaos_oat',
      category: 'card_back',
      name: 'ลายมหาเทพบ้าพลัง โอ๊ตท็อปเด็ค',
      desc: 'กงล้อพลังงานสายปั่นสุดฮา พร้อมพลังบลูชีสระดับตำนาน',
      currency: 'coins',
      price: 950,
      rarity: 'R',
      image: 'images/ด้านหลังการ์ด/cb_chaos_oat.jpg',
      styleId: 'gold'
    },
    {
      id: 'cb_dark_matter',
      category: 'card_back',
      name: 'ลายเนบิวลาปฏิสสารมิติมืด',
      desc: 'ห้วงลึกอวกาศมิติมืดและวงแหวนหลุมดำนิรันดร์',
      currency: 'shards',
      price: 320,
      rarity: 'SSR',
      image: 'images/ด้านหลังการ์ด/cb_dark_matter.jpg',
      styleId: 'abyss'
    },

    // 2. กรอบโปรไฟล์ (Profile Frames)
    {
      id: 'pf_default',
      category: 'frame',
      name: 'กรอบมาตรฐาน',
      desc: 'กรอบโปรไฟล์และลีดเดอร์แบบคลาสสิก',
      currency: 'free',
      price: 0,
      rarity: 'N',
      styleId: 'default'
    },
    {
      id: 'pf_gold',
      category: 'frame',
      name: 'กรอบทองคำราชันย์',
      desc: 'กรอบทองคำแท้ส่องประกายรอบรูปโปรไฟล์และลีดเดอร์',
      currency: 'coins',
      price: 600,
      rarity: 'R',
      styleId: 'gold'
    },
    {
      id: 'pf_crimson',
      category: 'frame',
      name: 'กรอบเพลิงโลกันตร์',
      desc: 'กรอบเปลวไฟสีแดงส้มลุกโชนทรงพลัง',
      currency: 'coins',
      price: 800,
      rarity: 'SR',
      styleId: 'crimson'
    },
    {
      id: 'pf_neon',
      category: 'frame',
      name: 'กรอบนีออนไซเบอร์',
      desc: 'กรอบแสงนีออนสีฟ้า-ชมพูแห่งโลกอนาคต',
      currency: 'coins',
      price: 800,
      rarity: 'SR',
      styleId: 'neon'
    },
    {
      id: 'pf_abyss',
      category: 'frame',
      name: 'กรอบเนตรมิติมืด',
      desc: 'กรอบพลังงานมืดสีม่วงเข้มของจอมปีศาจ',
      currency: 'shards',
      price: 200,
      rarity: 'SR',
      styleId: 'abyss'
    },
    {
      id: 'pf_holo',
      category: 'frame',
      name: 'กรอบสายรุ้งโฮโลแกรม',
      desc: 'กรอบปริซึมเจ็ดสีหมุนวนระดับสูงสุด',
      currency: 'coins',
      price: 1500,
      rarity: 'SSR',
      styleId: 'holo'
    },
    {
      id: 'pf_emerald',
      category: 'frame',
      name: 'กรอบมรกตจิตฮีโร่',
      desc: 'กรอบออร่าพลังงานสีเขียวมรกตแห่งจิตฮีโร่',
      currency: 'coins',
      price: 750,
      rarity: 'R',
      styleId: 'emerald'
    },
    {
      id: 'pf_sakura',
      category: 'frame',
      name: 'กรอบซากุระเวทมนตร์',
      desc: 'กรอบเวทมนตร์สีชมพูเปล่งประกายของสาวน้อยเวทมนตร์',
      currency: 'coins',
      price: 850,
      rarity: 'SR',
      styleId: 'sakura'
    },
    {
      id: 'pf_solar',
      category: 'frame',
      name: 'กรอบสุริยะเพลิงมังกร',
      desc: 'กรอบเปลวเพลิงสีส้มทองลุกโชนของมังกรเพลิง',
      currency: 'coins',
      price: 850,
      rarity: 'SR',
      styleId: 'solar'
    },
    {
      id: 'pf_amethyst',
      category: 'frame',
      name: 'กรอบอเมทิสต์มิติมืด',
      desc: 'กรอบคริสตัลสีม่วงลึกลับแห่งห้วงมิติมืด',
      currency: 'shards',
      price: 220,
      rarity: 'SR',
      styleId: 'amethyst'
    },

    // 3. ฉายาผู้เล่น (Player Titles)
    {
      id: 'tt_default',
      category: 'title',
      name: 'นักดวลหน้าใหม่',
      badgeText: '⚔️ นักดวลหน้าใหม่',
      desc: 'ฉายาเริ่มต้นของนักดวลทุกคน',
      currency: 'free',
      price: 0,
      rarity: 'N',
      color: '#94a3b8'
    },
    {
      id: 'tt_hero',
      category: 'title',
      name: 'จ้าวแห่งฮีโร่',
      badgeText: '🔥 จ้าวแห่งฮีโร่',
      desc: 'ฉายาผู้สืบทอดเจตจำนงแห่งเดจิต',
      currency: 'coins',
      price: 500,
      rarity: 'R',
      color: '#4ade80'
    },
    {
      id: 'tt_warlord',
      category: 'title',
      name: 'แม่ทัพขุนศึกสยาม',
      badgeText: '🐘 แม่ทัพขุนศึกสยาม',
      desc: 'ฉายาจอมทัพผู้เกรียงไกรแห่งขุนเหนือ',
      currency: 'coins',
      price: 500,
      rarity: 'R',
      color: '#fbbf24'
    },
    {
      id: 'tt_survivor',
      category: 'title',
      name: 'ผู้พิชิตวันสิ้นโลก',
      badgeText: '⏳ ผู้พิชิตวันสิ้นโลก',
      desc: 'ฉายาผู้ก้าวข้ามกาลเวลาและหายนะ',
      currency: 'coins',
      price: 500,
      rarity: 'R',
      color: '#38bdf8'
    },
    {
      id: 'tt_dino',
      category: 'title',
      name: 'นักวิจัยไดโนเสาร์เอก',
      badgeText: '🦖 นักวิจัยไดโนเสาร์เอก',
      desc: 'ฉายาผู้สร้างสุดยอดสายพันธุ์ไฮบริด',
      currency: 'coins',
      price: 500,
      rarity: 'R',
      color: '#a3e635'
    },
    {
      id: 'tt_demon',
      category: 'title',
      name: 'จอมมารบาปทั้งเจ็ด',
      badgeText: '😈 จอมมารบาปทั้งเจ็ด',
      desc: 'ฉายาผู้ปกครองดินแดนแห่งมิติมืด',
      currency: 'shards',
      price: 180,
      rarity: 'SR',
      color: '#c084fc'
    },
    {
      id: 'tt_lunatic',
      category: 'title',
      name: 'ราชันย์สายปั่นท็อปเด็ค',
      badgeText: '🤪 ราชันย์สายปั่นท็อปเด็ค',
      desc: 'ฉายาผู้ฝากชะตาไว้กับใบบนสุดของกอง',
      currency: 'coins',
      price: 700,
      rarity: 'SR',
      color: '#fb923c'
    },
    {
      id: 'tt_tycoon',
      category: 'title',
      name: 'มหาเศรษฐีนักเปิดซอง',
      badgeText: '💎 มหาเศรษฐีนักเปิดซอง',
      desc: 'ฉายาเกียรติยศของสุลต่านแห่งร้านค้า BOF',
      currency: 'coins',
      price: 1500,
      rarity: 'SSR',
      color: '#fde047'
    },
    {
      id: 'tt_magical_girl',
      category: 'title',
      name: 'สาวน้อยเวทมนตร์ผู้พิทักษ์',
      badgeText: '🪄 สาวน้อยเวทมนตร์ผู้พิทักษ์',
      desc: 'ฉายาผู้ศรัทธาในปาฏิหาริย์และความหวัง',
      currency: 'coins',
      price: 600,
      rarity: 'R',
      color: '#f472b6'
    },
    {
      id: 'tt_dragon_blade',
      category: 'title',
      name: 'ดาบเพลิงสุริยัน',
      badgeText: '⚔️ ดาบเพลิงสุริยัน',
      desc: 'ฉายานักดาบมังกรผู้เผาผลาญทุกอุปสรรค',
      currency: 'coins',
      price: 600,
      rarity: 'R',
      color: '#f97316'
    },
    {
      id: 'tt_void_master',
      category: 'title',
      name: 'เจ้าแห่งมิติมืด',
      badgeText: '🌌 เจ้าแห่งมิติมืด',
      desc: 'ฉายาผู้ควบคุมพลังมิติแห่งอนาคตและนรก',
      currency: 'shards',
      price: 200,
      rarity: 'SR',
      color: '#c084fc'
    },
    {
      id: 'tt_cheese_power',
      category: 'title',
      name: 'ผู้ตื่นรู้แห่งบลูชีส',
      badgeText: '🧀 ผู้ตื่นรู้แห่งบลูชีส',
      desc: 'ฉายาผู้กุมพลังลึกลับแห่งชีสอันยิ่งใหญ่',
      currency: 'coins',
      price: 700,
      rarity: 'SR',
      color: '#38bdf8'
    },
    {
      id: 'tt_grandmaster',
      category: 'title',
      name: 'ปรมาจารย์สมรภูมิ BOF',
      badgeText: '🏆 ปรมาจารย์สมรภูมิ BOF',
      desc: 'ฉายาเกียรติยศระดับตำนานของผู้เชี่ยวชาญการ์ดเกม',
      currency: 'coins',
      price: 1800,
      rarity: 'SSR',
      color: '#fde047'
    },

    // 4. สีพื้นสนามประลอง (Arena Mat Themes)
    {
      id: 'mt_default',
      category: 'arena_theme',
      name: 'สนามมาตรฐาน (Midnight)',
      desc: 'พื้นสนามประลองสีน้ำเงินเข้มคลาสสิก',
      currency: 'free',
      price: 0,
      rarity: 'N',
      styleId: 'default',
      previewBg: "url('images/mats/mt_default.jpg?v=20261220b') center / cover no-repeat"
    },
    {
      id: 'mt_crimson',
      category: 'arena_theme',
      name: 'สนามเพลิงราชันย์ (Volcano)',
      desc: 'พื้นสนามประลองโทนสีแดงเพลิงและลาวาทองคำ',
      currency: 'coins',
      price: 900,
      rarity: 'R',
      styleId: 'crimson',
      previewBg: "url('images/mats/mt_crimson.jpg') center / cover no-repeat"
    },
    {
      id: 'mt_abyss',
      category: 'arena_theme',
      name: 'สนามมิติมืดนิรันดร์ (Abyss)',
      desc: 'พื้นสนามประลองโทนม่วงรัตติกาลแห่งดินแดนปีศาจ',
      currency: 'coins',
      price: 1000,
      rarity: 'SR',
      styleId: 'abyss',
      previewBg: "url('images/mats/mt_abyss.jpg') center / cover no-repeat"
    },
    {
      id: 'mt_jungle',
      category: 'arena_theme',
      name: 'สนามดึกดำบรรพ์ (Jurassic)',
      desc: 'พื้นสนามประลองโทนเขียวมรกตศูนย์วิจัยไดโน',
      currency: 'coins',
      price: 900,
      rarity: 'R',
      styleId: 'jungle',
      previewBg: "url('images/mats/mt_jungle.jpg') center / cover no-repeat"
    },
    {
      id: 'mt_sanctuary',
      category: 'arena_theme',
      name: 'สนามวิหารทองคำ (Sanctuary)',
      desc: 'พื้นสนามประลองโทนทองคำ-น้ำเงินหลวงสุดหรูหรา',
      currency: 'coins',
      price: 1200,
      rarity: 'SR',
      styleId: 'sanctuary',
      previewBg: "url('images/mats/mt_sanctuary.jpg?v=20261220b') center / cover no-repeat"
    },
    {
      id: 'mt_cyber',
      category: 'arena_theme',
      name: 'สนามไซเบอร์นีออน (Cyber)',
      desc: 'พื้นสนามประลองโทนฟ้านีออนไซเบอร์พังก์',
      currency: 'shards',
      price: 250,
      rarity: 'SSR',
      styleId: 'cyber',
      previewBg: "url('images/mats/mt_cyber.jpg') center / cover no-repeat"
    },
    {
      id: 'mt_sakura',
      category: 'arena_theme',
      name: 'สนามมิติมนตรา (Magical Sakura)',
      desc: 'พื้นสนามประลองมิติดอกไม้เวทมนตร์สีชมพู-ม่วงต้องมนตร์',
      currency: 'coins',
      price: 1100,
      rarity: 'SR',
      styleId: 'sakura',
      previewBg: "url('images/mats/mt_sakura.jpg?v=20261220b') center / cover no-repeat"
    },
    {
      id: 'mt_inferno',
      category: 'arena_theme',
      name: 'สนามเพลิงมังกร (Dragon Inferno)',
      desc: 'พื้นสนามประลองลาวาเพลิงมังกรที่ไม่มีวันดับ',
      currency: 'coins',
      price: 1100,
      rarity: 'SR',
      styleId: 'inferno',
      previewBg: "url('images/mats/mt_inferno.jpg') center / cover no-repeat"
    },
    {
      id: 'mt_void',
      category: 'arena_theme',
      name: 'สนามห้วงอวกาศลึก (Cosmic Void)',
      desc: 'พื้นสนามประลองกาแล็กซีมิติมืดอันกว้างใหญ่ไร้ที่สิ้นสุด',
      currency: 'shards',
      price: 260,
      rarity: 'SSR',
      styleId: 'void',
      previewBg: "url('images/mats/mt_void.jpg') center / cover no-repeat"
    }
  ];

  const COSMETIC_FLAT_PRICE = 1000;
  COSMETIC_ITEMS.forEach(it => {
    if (it.currency !== 'free') {
      it.currency = 'coins';
      it.price = COSMETIC_FLAT_PRICE;
    }
    delete it.rarity;
  });

  let shopToastTimer = null;
  function showShopToast(text) {
    const el = document.getElementById('bof-shop-toast');
    if (!el) return;
    const isErr = String(text).startsWith('⚠️') || String(text).startsWith('❌');
    el.textContent = text;
    el.className = 'bof-auth-msg ' + (isErr ? 'is-error' : 'is-ok');
    el.style.display = 'block';
    if (shopToastTimer) clearTimeout(shopToastTimer);
    shopToastTimer = setTimeout(() => {
      el.style.display = 'none';
    }, 3500);
  }

  let economy = loadEconomy();

  function loadEconomy() {
    const todayStr = getThaiQuestDayKey();
    const user = window.BOFAuth && typeof window.BOFAuth.currentUser === 'function'
      ? window.BOFAuth.currentUser()
      : null;

    if (user) {
      const uProgress = (user.dailyProgress && user.dailyProgress.date === todayStr)
        ? { ...user.dailyProgress }
        : { date: todayStr, packsOpened: 0, craftsDone: 0, duelsCompleted: 0 };
      const uClaimed = (user.dailyProgress && user.dailyProgress.date === todayStr && user.claimedQuests)
        ? { ...user.claimedQuests }
        : {};
      return ensureProgress({
        coins: typeof user.coins === 'number' ? user.coins : STARTING_COINS,
        shards: typeof user.shards === 'number' ? user.shards : 150,
        ownedCards: user.ownedCards && typeof user.ownedCards === 'object' ? { ...user.ownedCards } : {},
        ownedDecks: user.ownedDecks && typeof user.ownedDecks === 'object' ? { ...user.ownedDecks } : {},
        packsOpened: Number(user.packsOpened || 0),
        pity: user.pity && typeof user.pity === 'object' ? { ...user.pity } : {},
        lastDailyClaimDate: user.lastDailyClaimDate || '',
        dailyProgress: uProgress,
        claimedQuests: uClaimed,
        weeklyProgress: user.weeklyProgress ? { ...user.weeklyProgress } : null,
        claimedWeekly: user.claimedWeekly ? { ...user.claimedWeekly } : {},
        ownedCosmetics: { ...DEFAULT_OWNED_COSMETICS, ...(user.ownedCosmetics || {}) },
        equippedCosmetics: { ...DEFAULT_EQUIPPED_COSMETICS, ...(user.equippedCosmetics || {}) }
      });
    }

    let guestCoins = STARTING_COINS;
    let guestShards = 150;
    let guestPacks = 0;
    let guestPity = {};
    let guestDaily = '';
    let guestQuests = {};
    let guestWeekly = null;
    let guestClaimedWeekly = {};
    let guestDailyProgress = { date: todayStr, packsOpened: 0, craftsDone: 0, duelsCompleted: 0 };
    let guestOwnedCosmetics = { ...DEFAULT_OWNED_COSMETICS };
    let guestEquippedCosmetics = { ...DEFAULT_EQUIPPED_COSMETICS };
    let guestOwnedDecks = {};
    try {
      const savedGuest = JSON.parse(localStorage.getItem(GUEST_ECONOMY_KEY));
      if (savedGuest && typeof savedGuest.coins === 'number') {
        guestCoins = savedGuest.coins;
        guestShards = typeof savedGuest.shards === 'number' ? savedGuest.shards : 150;
        guestPacks = Number(savedGuest.packsOpened || 0);
        guestPity = savedGuest.pity || {};
        guestDaily = savedGuest.lastDailyClaimDate || '';
        if (savedGuest.dailyProgress && savedGuest.dailyProgress.date === todayStr) {
          guestDailyProgress = savedGuest.dailyProgress;
          guestQuests = savedGuest.claimedQuests || {};
        }
        guestWeekly = savedGuest.weeklyProgress || null;
        guestClaimedWeekly = savedGuest.claimedWeekly || {};
        if (savedGuest.ownedCosmetics) {
          guestOwnedCosmetics = { ...DEFAULT_OWNED_COSMETICS, ...savedGuest.ownedCosmetics };
        }
        if (savedGuest.equippedCosmetics) {
          guestEquippedCosmetics = { ...DEFAULT_EQUIPPED_COSMETICS, ...savedGuest.equippedCosmetics };
        }
        if (savedGuest.ownedDecks && typeof savedGuest.ownedDecks === 'object') {
          guestOwnedDecks = { ...savedGuest.ownedDecks };
        }
      }
    } catch (e) {}

    return ensureProgress({
      coins: guestCoins,
      shards: guestShards,
      ownedCards: getGuestFullOwned(),
      ownedDecks: guestOwnedDecks,
      packsOpened: guestPacks,
      pity: guestPity,
      lastDailyClaimDate: guestDaily,
      dailyProgress: guestDailyProgress,
      claimedQuests: guestQuests,
      weeklyProgress: guestWeekly,
      claimedWeekly: guestClaimedWeekly,
      ownedCosmetics: guestOwnedCosmetics,
      equippedCosmetics: guestEquippedCosmetics
    });
  }

  function saveEconomy() {
    if (isLoggedInUser()) {
      if (window.BOFAuth && typeof window.BOFAuth.syncEconomy === 'function') {
        window.BOFAuth.syncEconomy(economy);
      }
    } else {
      try {
        localStorage.setItem(GUEST_ECONOMY_KEY, JSON.stringify({
          coins: economy.coins,
          shards: economy.shards,
          ownedDecks: economy.ownedDecks || {},
          packsOpened: economy.packsOpened,
          pity: economy.pity,
          lastDailyClaimDate: economy.lastDailyClaimDate,
          dailyProgress: economy.dailyProgress,
          claimedQuests: economy.claimedQuests,
          weeklyProgress: economy.weeklyProgress,
          claimedWeekly: economy.claimedWeekly,
          ownedCosmetics: economy.ownedCosmetics,
          equippedCosmetics: economy.equippedCosmetics
        }));
      } catch (e) {}
    }
    updateCoinDisplays();
    applyEquippedCosmetics();
    document.dispatchEvent(new CustomEvent('bof:economy'));
  }

  function updateCoinDisplays() {
    const fmt = Number(economy.coins || 0).toLocaleString('th-TH');
    const shardFmt = Number(economy.shards || 0).toLocaleString('th-TH');
    const lobbyCoinVal = document.getElementById('lb-coin-val');
    if (lobbyCoinVal) lobbyCoinVal.textContent = fmt;
    const shopCoinVal = document.getElementById('bof-shop-coin-val');
    if (shopCoinVal) shopCoinVal.textContent = fmt;
    const shopShardVal = document.getElementById('bof-shop-shard-val');
    if (shopShardVal) shopShardVal.textContent = shardFmt;
    const lobbyShardVal = document.getElementById('lb-shard-val');
    if (lobbyShardVal) lobbyShardVal.textContent = shardFmt;
  }

  const PITY_THRESHOLD = 15; // เปิดครบ 15 ซอง การันตีระดับสูงสุดในซองแน่นอน
  const SOFT_PITY_START = 11; // ตั้งแต่ใบที่ 11 เป็นต้นไป เพิ่มโอกาสออกระดับสูงสุด +15% ต่อใบ
  const SOFT_PITY_STEP = 15;

  function getEffectiveRates(pool, packRates, pityCount, targetRarity) {
    const base = { ...(packRates || RARITY_RATES) };
    if (pityCount >= SOFT_PITY_START && targetRarity && base[targetRarity] != null) {
      const boost = (pityCount - SOFT_PITY_START + 1) * SOFT_PITY_STEP;
      base[targetRarity] = base[targetRarity] + boost;
    }
    return base;
  }

  // สุ่มการ์ด 1 ใบตามเปอร์เซ็นต์ (ตาม pack.rates หรือเรทสากล N 40% | R 30% | SR 20% | SSR 10%)
  function pickCardByRate(pool, forceRarity = null, packRates = null) {
    let chosenRarity = forceRarity;
    if (!chosenRarity) {
      const poolRarities = new Set(pool.map(c => c.rarity));
      const rateSource = packRates || RARITY_RATES;
      const activeRates = Object.entries(rateSource).filter(([r, w]) => poolRarities.has(r) && w > 0);
      const totalWeight = activeRates.reduce((sum, [, w]) => sum + w, 0);
      if (activeRates.length > 0 && totalWeight > 0) {
        const r = Math.random() * totalWeight;
        let acc = 0;
        for (const [rarity, weight] of activeRates) {
          acc += weight;
          if (r <= acc) {
            chosenRarity = rarity;
            break;
          }
        }
        if (!chosenRarity) chosenRarity = activeRates[activeRates.length - 1][0];
      }
    }
    const candidates = chosenRarity ? pool.filter(c => c.rarity === chosenRarity) : [];
    const list = candidates.length > 0 ? candidates : pool;
    return list[Math.floor(Math.random() * list.length)];
  }

  function grantCardToCollection(card) {
    const id = card.id;
    const prev = Number(economy.ownedCards[id] || 0);
    economy.ownedCards[id] = prev + 1;
    return { card, isNew: prev === 0, prevCount: prev };
  }

  // สร้างการ์ดเต็มใบพร้อมเลเยอร์ฟอยล์จริงทั้ง 5 ชั้น + ละอองแสงทองสำหรับระดับ SSR
  function createFullArtFoilCard(card, pillText) {
    const rarity = card.rarity || 'N';
    const cardEl = document.createElement('div');
    cardEl.className = 'bof-fullart-card';
    cardEl.dataset.rarity = rarity;

    const artWrap = document.createElement('div');
    artWrap.className = 'card-art';

    const img = document.createElement('img');
    img.src = card.image;
    img.alt = card.name;
    artWrap.appendChild(img);

    if (window.HoloTilt && typeof window.HoloTilt.holoLayersHTML === 'function') {
      artWrap.insertAdjacentHTML('beforeend', window.HoloTilt.holoLayersHTML());
      window.HoloTilt.addStars(artWrap, rarity);
    }

    cardEl.appendChild(artWrap);

    // เพิ่มละอองแสงสีทองลอยรอบการ์ดสำหรับระดับ SSR โดยเฉพาะ
    if (rarity === 'SSR') {
      const aura = document.createElement('div');
      aura.className = 'bof-ssr-aura-sparks';
      for (let i = 0; i < 10; i++) {
        const orb = document.createElement('span');
        orb.className = 'bof-ssr-orb';
        orb.style.left = `${8 + Math.random() * 84}%`;
        orb.style.top = `${15 + Math.random() * 75}%`;
        orb.style.setProperty('--orb-dur', `${1.8 + Math.random() * 1.4}s`);
        orb.style.setProperty('--orb-delay', `${-Math.random() * 2.5}s`);
        aura.appendChild(orb);
      }
      cardEl.appendChild(aura);
    }

    if (pillText) {
      const badge = document.createElement('span');
      badge.className = 'bof-rarity-pill';
      badge.textContent = pillText;
      cardEl.appendChild(badge);
    }

    return cardEl;
  }

  /* ---------------- ฉากเปิดซอง: ลากฉีกซองฟอยล์ (js/pack-open.js) ---------------- */
  const PACK_LABEL = { pack_jit: ['จิต', 'JIT'], pack_nuea: ['เหนือ', 'NUEA'], pack_doom: ['สิ้นโลก', 'DOOM'], pack_dino: ['ไดโน', 'DINO'], pack_demon: ['ปีศาจ', 'DEMON'], pack_oat: ['โอ๊ต', 'OAT'], pack_madoka: ['มาโดกะ', 'MADOKA'], pack_killer: ['คิลเลอร์', 'KILLER'], pack_bt01: ['BT01', 'BOOSTER 01'], pack_bt02: ['BT02', 'BOOSTER 02'], pack_bt03: ['BT03', 'BOOSTER 03'] };
  function playPackOpeningAnimation(pack, packCount, highestRarity, onComplete) {
    const stage = document.getElementById('bof-pack-anim-stage');
    const done = () => { if (onComplete) onComplete(); };
    if (!stage || !window.BOFPackOpen) { done(); return; }
    const [short, en] = PACK_LABEL[pack.id] || [pack.name, 'BOF'];
    window.BOFPackOpen.play(stage, {
      image: pack.image, color: pack.color || '#3ee08f', name: pack.name, short, en,
      count: packCount, top: highestRarity, cards: CARDS_PER_PACK * packCount, perPack: CARDS_PER_PACK
    }).then(done);
  }

  // เปิดซองสุ่มตามสายเด็ค (รองรับทั้ง 1 ซอง = 1 ใบ และ 10 ซอง = 10 ใบ ลดราคา 10%)
  function openFactionPack(packId, packCount = 1) {
    const pack = FACTION_PACKS.find(p => p.id === packId);
    if (!pack || typeof CARD_DATABASE === 'undefined') return;

    const totalCost = packCount === 10 ? pack.tenPrice : pack.price * packCount;
    const totalCards = CARDS_PER_PACK * packCount;

    if (economy.coins < totalCost) {
      showShopToast(`⚠️ เหรียญ Coins ไม่พอ! (ต้องการ ${totalCost.toLocaleString('th-TH')} 🪙 — กรอกโค้ดรับเหรียญด้านบนได้เลย)`);
      return;
    }

    economy.coins -= totalCost;
    economy.packsOpened += packCount;
    bumpProgress('packsOpened', packCount);

    // ติดตามระบบ Pity แบบนับทีละซอง (ไม่เสียเศษ Pity และรีเซ็ตทันทีเมื่อออกระดับสูงสุด)
    if (!economy.pity) economy.pity = {};
    let pity = Number(economy.pity[packId] || 0);

    // พูลการ์ดในซองรวมทั้ง Leader (SSR), Monster, และ Spell ของสายเด็คนั้น
    const pool = CARD_DATABASE.filter(c => c.image && c.image.startsWith(pack.prefix));
    const drawn = [];

    const hasSsrInPool = pool.some(c => c.rarity === 'SSR');
    const targetPityRarity = hasSsrInPool ? 'SSR' : 'SR';

    for (let i = 0; i < totalCards; i++) {
      pity += 1;
      const forceRarity = pity >= PITY_THRESHOLD ? targetPityRarity : null;
      const effectiveRates = forceRarity ? null : getEffectiveRates(pool, pack.rates, pity, targetPityRarity);
      const card = pickCardByRate(pool, forceRarity, effectiveRates);
      if (card && card.rarity === targetPityRarity) {
        pity = 0; // รีเซ็ตการันตีทันทีเมื่อสุ่มได้ระดับสูงสุด
      }
      const granted = grantCardToCollection(card);
      // เกินจำนวนจัดเด็ค (ลีดเดอร์ 1 · การ์ดอื่นตาม maxCopies หรือ 2) → แปลงเป็นชาร์ดทันที
      const maxKeep = card.type === 'Leader' ? 1 : (card.maxCopies || 2);
      if (economy.ownedCards[card.id] > maxKeep) {
        economy.ownedCards[card.id] = maxKeep;
        granted.shards = DISENCHANT_VALUES[card.rarity] || 10;
        economy.shards = (economy.shards || 0) + granted.shards;
      }
      drawn.push(granted);
    }
    economy.pity[packId] = pity;

    // บันทึกประวัติการสุ่มล่าสุด (เก็บสูงสุด 40 รายการ)
    try {
      const prevHist = JSON.parse(localStorage.getItem('bof_pull_history_v1') || '[]');
      const now = Date.now();
      const entries = drawn.map(it => ({
        id: it.card.id,
        name: it.card.name,
        rarity: it.card.rarity || 'N',
        packName: pack.name,
        shards: it.shards || 0,
        isNew: !!it.isNew,
        ts: now
      }));
      const nextHist = [...entries.reverse(), ...(Array.isArray(prevHist) ? prevHist : [])].slice(0, 40);
      localStorage.setItem('bof_pull_history_v1', JSON.stringify(nextHist));
    } catch (e) {}

    // เรียงลำดับการ์ดจากความแรร์น้อยไปมาก (ซ้ายไปขวา: N -> R -> SR -> SSR)
    drawn.sort((a, b) => {
      const ra = RARITY_ORDER[a.card.rarity] || 0;
      const rb = RARITY_ORDER[b.card.rarity] || 0;
      return ra - rb;
    });

    const highestRarity = drawn.length > 0 ? drawn[drawn.length - 1].card.rarity : 'N';

    saveEconomy();
    renderShopContent();
    syncLobbyDecksForOwnership();

    // เล่นแอนิเมชันฉีกซองฟอยล์ แล้วเปิดหน้าต่างแสดงผลการเปิดซองขึ้นมากลางจอทันที!
    playPackOpeningAnimation(pack, packCount, highestRarity, () => {
      const modeLabel = packCount === 10
        ? `${pack.name} x10 ซอง (${totalCards} ใบ · ลด 10%)`
        : `${pack.name} x1 ซอง (${totalCards} ใบ)`;
      showPackRevealStage(modeLabel, drawn, {
        packId: pack.id,
        packCount,
        cost: totalCost,
        packName: pack.name
      });
    });
  }

  /* ---------------- อนุภาค (js/fx-particles.js) ---------------- */
  // พลิกการ์ด: N เงียบ (เปิด 10 ซองจะได้ไม่รก) · R/SR/SSR ตาม BOFParticles.rarity
  function flipFx(wrap, rarity) {
    const fx = window.BOFParticles, stage = document.getElementById('bof-reveal-stage');
    if (!fx || !stage || rarity === 'N') return;
    fx.rarity(stage, wrap.getBoundingClientRect(), rarity);
    if (rarity === 'SSR' && window.BOFHaptic) window.BOFHaptic(30);
  }

  /* ---------------- หน้าต่างผลการเปิดซอง v2: ลากเปิดการ์ด · Fake-Out SSR · ใบซ้ำแตกเป็นชาร์ด ---------------- */
  const RARITY_TONE = { SSR: '#fde047', SR: '#ff8597', R: '#7cc0ff', N: '#cbd5e1' };
  const RARITY_RGB = { SSR: '253, 224, 71', SR: '255, 133, 151', R: '124, 192, 255', N: '203, 213, 225' };
  const motionOK = () => typeof gsap !== 'undefined' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let revealShardTotal = 0;   // ชาร์ดที่นับขึ้นแล้วในหน้าต่างนี้ (ตัวเลขวิ่งไล่ไปหายอดจริง)
  let revealShardShown = { v: 0 };
  let lastRevealPackMeta = null;
  let revealComboHideTimer = null;
  let revealSwipeSuppressUntil = 0;
  let revealSwipeBound = false;

  // เส้นแสงดาวตกตามนิ้ว/เมาส์ตอนลากปาดเปิดการ์ด (ทำงานเฉพาะตอนมีอนุภาค ไม่กิน CPU ตอนนิ่ง)
  const RevealTrail = (() => {
    let cv = null, g = null, raf = 0, dpr = 1;
    const pts = [];
    const sparks = [];

    function ensureCanvas() {
      if (!cv || !cv.isConnected) {
        cv = document.getElementById('bof-reveal-fx-canvas');
        g = cv ? cv.getContext('2d') : null;
      }
      if (!cv || !g) return false;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.floor(window.innerWidth * dpr));
      const h = Math.max(1, Math.floor(window.innerHeight * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      return true;
    }

    function loop() {
      if (!ensureCanvas()) { raf = 0; return; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, window.innerWidth, window.innerHeight);

      if (pts.length > 1) {
        g.lineCap = 'round';
        g.lineJoin = 'round';
        for (let i = 1; i < pts.length; i++) {
          const p0 = pts[i - 1], p1 = pts[i];
          if (p1.life <= 0) continue;
          g.beginPath();
          g.moveTo(p0.x, p0.y);
          g.lineTo(p1.x, p1.y);
          g.strokeStyle = `rgba(${p1.rgb}, ${(p1.life * 0.44).toFixed(3)})`;
          g.lineWidth = Math.max(2, p1.life * 17);
          g.stroke();

          g.beginPath();
          g.moveTo(p0.x, p0.y);
          g.lineTo(p1.x, p1.y);
          g.strokeStyle = `rgba(255, 255, 255, ${(p1.life * 0.92).toFixed(3)})`;
          g.lineWidth = Math.max(1, p1.life * 4.5);
          g.stroke();
        }
      }
      for (let i = pts.length - 1; i >= 0; i--) {
        pts[i].life -= 0.068;
        if (pts[i].life <= 0) pts.splice(i, 1);
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx; s.y += s.vy; s.vy += 0.09; s.life -= s.decay;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        g.beginPath();
        g.arc(s.x, s.y, Math.max(0.5, s.r * s.life), 0, Math.PI * 2);
        g.fillStyle = `rgba(${s.rgb}, ${s.life.toFixed(3)})`;
        g.fill();
      }

      if (pts.length > 0 || sparks.length > 0) raf = requestAnimationFrame(loop);
      else { raf = 0; g.clearRect(0, 0, window.innerWidth, window.innerHeight); }
    }

    return {
      push(x, y, rgb = '253, 224, 71') {
        if (!motionOK() || !ensureCanvas()) return;
        pts.push({ x, y, life: 1, rgb });
        if (Math.random() < 0.5) {
          sparks.push({
            x, y,
            vx: (Math.random() - 0.5) * 2.4,
            vy: (Math.random() - 0.5) * 2.4 - 0.5,
            r: 1.5 + Math.random() * 2.2,
            life: 0.92,
            decay: 0.042,
            rgb
          });
        }
        if (!raf) raf = requestAnimationFrame(loop);
      },
      burst(x, y, rgb = '253, 224, 71', count = 12) {
        if (!motionOK() || !ensureCanvas()) return;
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const v = 1.6 + Math.random() * 3.8;
          sparks.push({
            x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.7,
            r: 1.8 + Math.random() * 2.8, life: 1, decay: 0.025 + Math.random() * 0.02, rgb
          });
        }
        if (!raf) raf = requestAnimationFrame(loop);
      },
      clear() {
        pts.length = 0; sparks.length = 0;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        if (cv && g) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); }
      }
    };
  })();

  function showRevealCombo(count) {
    const pill = document.getElementById('bof-reveal-combo');
    if (!pill || count < 2) return;
    pill.textContent = `✨ ลากเปิดต่อเนื่อง x${count}!`;
    pill.classList.add('is-show');
    clearTimeout(revealComboHideTimer);
    revealComboHideTimer = setTimeout(() => pill.classList.remove('is-show'), 1150);
  }

  function hideRevealSwipeCoach() {
    const coach = document.getElementById('bof-reveal-swipe-coach');
    if (coach) coach.classList.add('is-hidden');
  }

  function updateRevealReopenBtn() {
    const btn = document.getElementById('bof-reveal-reopen');
    if (!btn) return;
    if (!lastRevealPackMeta) {
      btn.hidden = true;
      return;
    }
    const { packCount, cost } = lastRevealPackMeta;
    const canAfford = economy.coins >= cost;
    btn.hidden = false;
    btn.disabled = !canAfford;
    btn.innerHTML = `${packCount === 10 ? '⚡ เปิดอีก 10 ซอง' : '🔄 เปิดอีก 1 ซอง'} <span class="rv-reopen-cost">${COIN_SVG}${cost.toLocaleString('th-TH')}</span>`;
    btn.title = canAfford ? 'เปิดซองเดิมต่อทันที' : `เหรียญไม่พอ (ต้องการ ${cost.toLocaleString('th-TH')} 🪙)`;
  }

  function bindRevealSwipeEngine() {
    if (revealSwipeBound) return;
    const cardsBox = document.getElementById('bof-reveal-cards');
    if (!cardsBox) return;
    revealSwipeBound = true;

    let active = false, pointerId = null, moved = false, lockScroll = false;
    let startX = 0, startY = 0, lastX = 0, lastY = 0, combo = 0;

    const hitFlip = (clientX, clientY, dir) => {
      const target = document.elementFromPoint(clientX, clientY);
      const cardEl = target ? target.closest('.bof-flip-card') : null;
      if (!cardEl || !cardsBox.contains(cardEl)) return;
      if (cardEl.classList.contains('is-flipped') || cardEl.classList.contains('is-upgrading')) return;
      combo += 1;
      showRevealCombo(combo);
      hideRevealSwipeCoach();
      const rarity = (cardEl._revealItem && cardEl._revealItem.card && cardEl._revealItem.card.rarity) || 'N';
      RevealTrail.push(clientX, clientY, RARITY_RGB[rarity] || RARITY_RGB.N);
      RevealTrail.burst(clientX, clientY, RARITY_RGB[rarity] || RARITY_RGB.N, rarity === 'N' ? 6 : 12);
      flipRevealCard(cardEl, { dir, comboIdx: combo - 1 });
    };

    cardsBox.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const startCard = e.target.closest('.bof-flip-card');
      const isUnflippedStart = startCard && !startCard.classList.contains('is-flipped') && !startCard.classList.contains('is-upgrading');
      const noOverflow = cardsBox.scrollHeight <= cardsBox.clientHeight + 8;
      // บนมือถือถ้าเริ่มแตะบนการ์ดที่เปิดแล้วและรายการเลื่อนได้ ให้เลื่อนดูการ์ดตามปกติ
      if (!isUnflippedStart && !noOverflow && e.pointerType === 'touch') return;
      active = true;
      pointerId = e.pointerId;
      moved = false;
      lockScroll = !!(isUnflippedStart || noOverflow);
      combo = 0;
      startX = lastX = e.clientX;
      startY = lastY = e.clientY;
    });

    cardsBox.addEventListener('touchmove', e => {
      if (active && lockScroll && e.cancelable) e.preventDefault();
    }, { passive: false });

    window.addEventListener('pointermove', e => {
      if (!active || e.pointerId !== pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.hypot(dx, dy) < 12) return;

      if (!moved) {
        moved = true;
        hitFlip(startX, startY, dx >= 0 ? 1 : -1);
      }
      const segDx = e.clientX - lastX;
      const segDy = e.clientY - lastY;
      const dir = segDx >= 0 ? 1 : -1;
      const segDist = Math.hypot(segDx, segDy);
      const steps = Math.max(1, Math.min(8, Math.ceil(segDist / 28)));
      for (let s = 1; s <= steps; s++) {
        hitFlip(lastX + (segDx * s) / steps, lastY + (segDy * s) / steps, dir);
      }
      lastX = e.clientX;
      lastY = e.clientY;
      RevealTrail.push(e.clientX, e.clientY, '253, 224, 71');
    });

    const endSwipe = e => {
      if (!active || (e.pointerId !== undefined && e.pointerId !== pointerId)) return;
      if (moved) revealSwipeSuppressUntil = performance.now() + 95;
      active = false;
      pointerId = null;
      lockScroll = false;
    };
    window.addEventListener('pointerup', endSwipe);
    window.addEventListener('pointercancel', endSwipe);
  }

  function bumpRevealShards(add) {
    revealShardTotal += add;
    const el = document.getElementById('bof-reveal-shards');
    if (!el) return;
    const chip = el.closest('.rv-chip-shard');
    if (!motionOK()) { el.textContent = revealShardTotal.toLocaleString('th-TH'); return; }
    gsap.to(revealShardShown, {
      v: revealShardTotal, duration: .5, ease: 'power2.out', overwrite: 'auto',
      onUpdate: () => { el.textContent = Math.round(revealShardShown.v).toLocaleString('th-TH'); }
    });
    if (chip) gsap.fromTo(chip, { scale: 1.18 }, { scale: 1, duration: .45, ease: 'back.out(3)', overwrite: 'auto' });
  }

  // ใบซ้ำ: สั่น → แตกเป็นเศษคริสตัลบินเข้าตัวนับชาร์ด → การ์ดกลายเป็นป้าย "+N ชาร์ด"
  function shatterToShards(wrap, item) {
    const value = item.shards || 0;
    const finish = () => {
      wrap.classList.add('is-shattered');
      if (window.BOF_AUDIO) window.BOF_AUDIO.playSpell();
      bumpRevealShards(value);
    };
    if (!motionOK()) { finish(); return; }

    const stage = document.getElementById('bof-reveal-stage');
    const target = document.querySelector('#bof-reveal-summary .rv-chip-shard svg') || document.getElementById('bof-reveal-summary');
    const from = wrap.getBoundingClientRect();
    const to = target ? target.getBoundingClientRect() : { left: innerWidth / 2, top: 40, width: 0, height: 0 };
    const cx = from.left + from.width / 2, cy = from.top + from.height / 2;
    const tx = to.left + to.width / 2, ty = to.top + to.height / 2;

    const layer = document.createElement('div');
    layer.className = 'rv-shard-layer';
    stage.appendChild(layer);
    const n = Math.min(14, 6 + Math.round(value / 25));
    const bits = [];
    for (let i = 0; i < n; i++) {
      const b = document.createElement('span');
      b.className = 'rv-shard-bit';
      b.style.left = `${cx}px`; b.style.top = `${cy}px`;
      layer.appendChild(b);
      bits.push(b);
    }

    const front = wrap.querySelector('.bof-flip-front');
    const tl = gsap.timeline({
      onComplete: () => {
        layer.remove();
        if (!wrap.classList.contains('is-shattered')) finish();
        gsap.set(front, { clearProps: 'all' });
        gsap.set(wrap, { clearProps: 'transform' }); // คืน transform ให้ CSS (ชี้แล้วยกการ์ด)
      }
    });
    tl.to(wrap, { x: -3, duration: .05, repeat: 5, yoyo: true, ease: 'none' })
      .set(wrap, { x: 0 })
      .add(() => {
        wrap.classList.add('is-cracking');
        const b = wrap.getBoundingClientRect();
        if (window.BOFParticles) window.BOFParticles.burst(stage, b.left + b.width / 2, b.top + b.height / 2, { count: 14, rings: 1, radius: b.width * .6, speed: 200, size: 10, color: '196, 167, 255', color2: '255, 255, 255' });
      })
      .to(front, { scale: .86, opacity: .25, filter: 'saturate(0) brightness(1.6)', duration: .28, ease: 'power2.in' })
      .add(() => { if (!wrap.classList.contains('is-shattered')) finish(); gsap.set(front, { clearProps: 'all' }); });
    bits.forEach((b, i) => {
      const ang = (Math.PI * 2 * i) / n + Math.random() * .5;
      const r = 50 + Math.random() * 45;
      const delay = .32 + Math.random() * .06;
      gsap.timeline({ delay })
        .fromTo(b, { x: 0, y: 0, scale: .4, rotation: Math.random() * 180, opacity: 1 },
          { x: Math.cos(ang) * r, y: Math.sin(ang) * r, scale: 1, rotation: '+=160', duration: .32, ease: 'power3.out' })
        .to(b, { x: tx - cx, y: ty - cy, scale: .35, rotation: '+=220', duration: .5 + i * .025, ease: 'power3.in' })
        .to(b, { opacity: 0, duration: .08 });
    });
    tl.duration(Math.max(tl.duration(), 1.3));
  }

  function updateRevealFlipAllBtn() {
    const btn = document.getElementById('bof-reveal-flip-all');
    if (!btn) return;
    const unflipped = document.querySelectorAll('#bof-reveal-cards .bof-flip-card:not(.is-flipped):not(.is-upgrading)').length;
    btn.disabled = unflipped === 0;
    btn.textContent = unflipped === 0 ? 'เปิดครบแล้ว ✓' : `✨ พลิกทั้งหมด (${unflipped})`;
  }

  function flipRevealCard(wrap, opts = {}) {
    if (!wrap || wrap.classList.contains('is-flipped') || wrap.classList.contains('is-upgrading')) return false;
    const dir = opts.dir === -1 ? -1 : 1;
    const comboIdx = typeof opts.comboIdx === 'number' ? opts.comboIdx : 0;
    const item = wrap._revealItem;
    const rarity = (item && item.card && item.card.rarity) || 'N';
    const stage = document.getElementById('bof-reveal-stage');

    const finishFlip = (wasUpgrade) => {
      wrap.classList.remove('is-upgrading');
      if (dir < 0) wrap.classList.add('flip-reverse');
      wrap.classList.add('is-flipped');
      updateRevealFlipAllBtn();

      if (window.BOF_AUDIO) {
        if (wasUpgrade) window.BOF_AUDIO.playSsr();
        else if (window.BOF_AUDIO.playCardSwipeFlip) window.BOF_AUDIO.playCardSwipeFlip(comboIdx, rarity);
        else window.BOF_AUDIO.playCardDraw();
      }
      if (rarity === 'SSR' && window.BOFPackOpen) {
        window.BOFPackOpen.ssrSpot(wrap, wasUpgrade ? { label: '⚡ SSR UPGRADE!!', isUpgrade: true } : {});
      }
      if (item && (!item.shards || rarity === 'SSR') && motionOK()) {
        setTimeout(() => flipFx(wrap, rarity), 260);
      }
      if (item && item.shards) {
        setTimeout(() => shatterToShards(wrap, item), wasUpgrade ? 780 : 620);
      }
    };

    // Fake-Out Card Upgrade: หลังการ์ดสีชมพู SR สั่นประจุ → ระเบิดเปลี่ยนเป็นรุ้งทอง SSR!
    if (wrap._isFakeout && motionOK()) {
      wrap._isFakeout = false;
      wrap.classList.add('is-upgrading');
      updateRevealFlipAllBtn();
      if (window.BOF_AUDIO && window.BOF_AUDIO.playFakeoutCharge) window.BOF_AUDIO.playFakeoutCharge();
      const b = wrap.getBoundingClientRect();
      const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      if (stage && window.BOFParticles) {
        window.BOFParticles.burst(stage, cx, cy, { count: 18, rings: 1, radius: b.width * .65, speed: 220, size: 10, color: RARITY_RGB.SR, color2: '255, 255, 255' });
      }
      setTimeout(() => {
        if (!wrap.isConnected) return;
        const backEl = wrap.querySelector('.bof-flip-back');
        if (backEl) {
          backEl.classList.remove('hint-SR');
          backEl.classList.add('hint-SSR', 'is-upgrade-flash');
          const badge = backEl.querySelector('.rv-back-badge');
          if (badge) badge.innerHTML = '<span class="rv-back-n">⚡</span><small>SSR!!</small>';
        }
        if (stage && window.BOFParticles) {
          window.BOFParticles.burst(stage, cx, cy, { count: 32, rings: 2, radius: b.width * .95, speed: 320, size: 12, color: RARITY_RGB.SSR, color2: '255, 255, 255' });
        }
      }, 300);
      setTimeout(() => {
        if (!wrap.isConnected) return;
        finishFlip(true);
      }, 540);
      return true;
    }

    finishFlip(false);
    return true;
  }

  function showPackRevealStage(titleText, drawnItems, packMeta = null) {
    const stage = document.getElementById('bof-reveal-stage');
    const titleEl = document.getElementById('bof-reveal-title');
    const summaryEl = document.getElementById('bof-reveal-summary');
    const cardsBox = document.getElementById('bof-reveal-cards');
    const coachEl = document.getElementById('bof-reveal-swipe-coach');
    const comboEl = document.getElementById('bof-reveal-combo');
    if (!stage || !cardsBox) return;

    bindRevealSwipeEngine();
    RevealTrail.clear();
    if (comboEl) comboEl.classList.remove('is-show');
    lastRevealPackMeta = packMeta || null;
    revealShardTotal = 0;
    revealShardShown = { v: 0 };

    const isMulti = Array.isArray(drawnItems) && drawnItems.length > 1;
    if (titleEl) {
      const subHint = isMulti
        ? 'กดค้างแล้วลากปาดผ่านการ์ดหลายใบเพื่อเปิดรวดเดียว! · หรือแตะทีละใบ · พลิกแล้วแตะเพื่อดูใบใหญ่'
        : 'ลากปาดหรือแตะการ์ดเพื่อพลิก · พลิกแล้วแตะอีกครั้งหรือคลิกขวาเพื่อดูใบใหญ่';
      titleEl.innerHTML = `ผลการเปิดซอง <span>${titleText}</span><small>${subHint}</small>`;
    }

    if (coachEl) {
      coachEl.hidden = !isMulti;
      coachEl.classList.remove('is-hidden');
    }

    if (summaryEl) {
      const counts = { SSR: 0, SR: 0, R: 0, N: 0, newCount: 0, dupes: 0, shards: 0 };
      drawnItems.forEach(it => {
        counts[it.card.rarity] = (counts[it.card.rarity] || 0) + 1;
        if (it.isNew) counts.newCount++;
        if (it.shards) { counts.dupes++; counts.shards += it.shards; }
      });
      summaryEl.innerHTML = ['SSR', 'SR', 'R', 'N']
        .filter(r => counts[r] > 0)
        .map(r => `<span class="rv-chip" style="--t:${RARITY_TONE[r]}"><b>${r}</b>${counts[r]} ใบ</span>`).join('')
        + (counts.newCount ? `<span class="rv-chip rv-chip-new">✨ การ์ดใหม่ ${counts.newCount} ใบ</span>` : '')
        + (counts.shards ? `<span class="rv-chip rv-chip-shard" title="การ์ดซ้ำ ${counts.dupes} ใบ กลายเป็นชาร์ดรวม ${counts.shards}">${SHARD_SVG}ชาร์ด +<b id="bof-reveal-shards">0</b><small>/ ${counts.shards.toLocaleString('th-TH')}</small></span>` : '');
    }

    cardsBox.innerHTML = '';

    drawnItems.forEach((item, idx) => {
      const c = item.card;
      const isFakeout = c.rarity === 'SSR' && Math.random() < 0.45;
      const wrap = document.createElement('div');
      wrap.className = 'bof-flip-card' + (item.shards ? ' is-dupe' : '') + (c.rarity === 'SSR' ? ' is-ssr' : '');
      wrap.style.animationDelay = `${Math.min(idx * 0.035, 0.7)}s`;
      wrap.tabIndex = 0;
      wrap.setAttribute('role', 'button');
      wrap.setAttribute('aria-label', `การ์ดใบที่ ${idx + 1} จาก ${drawnItems.length} ลากหรือแตะเพื่อพลิก`);
      wrap._revealItem = item;
      wrap._isFakeout = isFakeout;

      const inner = document.createElement('div');
      inner.className = 'bof-flip-inner';

      const back = document.createElement('div');
      back.className = `bof-flip-back hint-${isFakeout ? 'SR' : c.rarity}`;
      const backSub = (c.rarity === 'SSR' && !isFakeout) ? '🌟 SSR!' : 'ลาก / แตะเปิด';
      back.innerHTML = `<div class="rv-back-badge"><span class="rv-back-n">${idx + 1}</span><small>${backSub}</small></div>`;

      const front = document.createElement('div');
      front.className = 'bof-flip-front';

      const pillLabel = item.shards ? `ซ้ำ · ${c.rarity}` : c.rarity;
      const foilCardEl = createFullArtFoilCard(c, pillLabel);
      if (item.isNew && !item.shards) {
        const newRibbon = document.createElement('span');
        newRibbon.className = 'rv-new-ribbon';
        newRibbon.textContent = '✨ ใหม่!';
        foilCardEl.appendChild(newRibbon);
      }
      front.appendChild(foilCardEl);
      if (item.shards) {
        const res = document.createElement('div');
        res.className = 'rv-dupe-result';
        res.innerHTML = `${SHARD_SVG}<b>+${item.shards}</b><span>ชาร์ด</span><small>${c.name}</small>`;
        front.appendChild(res);
      }

      inner.appendChild(back);
      inner.appendChild(front);
      wrap.appendChild(inner);

      const openDetail = () => {
        if (typeof window.openCardDetailModal === 'function') {
          window.openCardDetailModal(c, null, foilCardEl);
          const shopDialog = document.getElementById('bof-shop-dialog');
          const holoInspect = document.querySelector('.holo-inspect');
          if (shopDialog && shopDialog.open && holoInspect && holoInspect.parentElement !== shopDialog) {
            shopDialog.appendChild(holoInspect);
          }
        }
      };
      wrap.addEventListener('click', () => {
        if (performance.now() < revealSwipeSuppressUntil) return;
        if (!wrap.classList.contains('is-flipped') && !wrap.classList.contains('is-upgrading')) {
          flipRevealCard(wrap, { dir: 1, comboIdx: 0 });
        } else if (wrap.classList.contains('is-flipped')) {
          openDetail();
        }
      });
      wrap.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (!flipRevealCard(wrap, { dir: 1, comboIdx: 0 }) && wrap.classList.contains('is-flipped')) openDetail();
      });
      wrap.addEventListener('contextmenu', e => { e.preventDefault(); openDetail(); });

      cardsBox.appendChild(wrap);
    });

    if (window.HoloTilt && typeof window.HoloTilt.bind === 'function') {
      window.HoloTilt.bind(cardsBox, 12, '.bof-fullart-card');
    }

    stage.classList.add('is-open');
    stage.style.display = 'flex';
    stage.scrollTop = 0;
    cardsBox.scrollTop = 0;
    updateRevealFlipAllBtn();
    updateRevealReopenBtn();
  }

  // พลิกทั้งหมด: ไล่พลิกทีละใบพร้อมเสียงโน้ตไต่ระดับ (ใบซ้ำจะแตกเป็นชาร์ดตามจังหวะ)
  function flipAllRevealCards() {
    hideRevealSwipeCoach();
    const cards = [...document.querySelectorAll('#bof-reveal-cards .bof-flip-card:not(.is-flipped):not(.is-upgrading)')];
    const gap = motionOK() ? Math.max(55, Math.min(115, 1100 / Math.max(1, cards.length))) : 0;
    cards.forEach((c, i) => setTimeout(() => flipRevealCard(c, { dir: 1, comboIdx: i }), i * gap));
  }

  /* ---------------- ระบบร้านค้า แท็บสุ่มซอง, หลอมการ์ด, เควสต์ประจำวัน และของตกแต่ง ---------------- */
  let activeShopTab = 'packs'; // 'packs' | 'craft' | 'cosmetics'
  let craftFilterTribe = 'ALL';
  let craftFilterRarity = 'ALL';
  let cosmeticFilterCat = 'ALL'; // 'ALL' | 'card_back' | 'frame' | 'title' | 'arena_theme'

  // มูลค่าย่อยการ์ดส่วนเกิน -> Soul Shards (🔮)
  const DISENCHANT_VALUES = { N: 10, R: 30, SR: 100, SSR: 300 };
  // ค่าใช้จ่ายในการหลอมการ์ดใหม่ (Crafting Cost)
  const CRAFT_COSTS = { N: 50, R: 150, SR: 400, SSR: 1000 };

  // แท็บร้าน: 4 แท็บกว้างเท่ากัน + เส้นทองใต้แท็บที่เลื่อนตามแท็บที่เลือก (--i)
  const SHOP_TABS = [
    { id: 'packs', label: 'สุ่มซอง', icon: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M9 8h6M9 12h6"/>' },
    { id: 'decks', label: 'เด็คสำเร็จรูป', icon: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h8M8 14h5"/>' },
    { id: 'craft', label: 'หลอมการ์ด', icon: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3"/>' },
    { id: 'cosmetics', label: 'ของตกแต่ง', icon: '<path d="M14 4l6 6-8 8-6-6zM6 12l-2 6 6-2"/>' }
  ];
  const COIN_SVG = '<svg class="sh-ico-coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f3c969"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#b07a1e" stroke-width="1.6"/></svg>';
  const SHARD_SVG = '<svg class="sh-ico-shard" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l7 7-7 13-7-13z" fill="#c4a7ff"/><path d="M5 9h14M12 2l-3 7 3 13 3-13z" stroke="#7d5cd6" stroke-width="1" fill="none"/></svg>';

  function renderActiveTabView() {
    const viewContainer = document.getElementById('bof-tab-view-container');
    if (!viewContainer) return;
    viewContainer.style.setProperty('--accent', '#f3c969'); // หมวดที่มีตัวกรองสีจะตั้งสีของตัวเองทับ
    if (activeShopTab === 'packs') renderPacksView(viewContainer);
    else if (activeShopTab === 'decks') renderDecksView(viewContainer);
    else if (activeShopTab === 'craft') renderCraftingView(viewContainer);
    else if (activeShopTab === 'cosmetics') renderCosmeticsView(viewContainer);
  }

  function renderShopContent() {
    updateCoinDisplays();
    const body = document.getElementById('bof-shop-dynamic-body');
    if (!body) return;
    const idx = Math.max(0, SHOP_TABS.findIndex(t => t.id === activeShopTab));

    body.innerHTML = `
      <div class="sh-tabs" role="tablist" aria-label="หมวดร้านค้า" style="--i:${idx}; --tab-count:${SHOP_TABS.length};">
        ${SHOP_TABS.map(t => `
          <button type="button" class="sh-tab" role="tab" id="sh-tab-${t.id}" data-tab="${t.id}" aria-selected="${t.id === activeShopTab}" aria-controls="bof-tab-view-container" tabindex="${t.id === activeShopTab ? 0 : -1}">
            <svg viewBox="0 0 24 24" aria-hidden="true">${t.icon}</svg><span>${t.label}</span>
          </button>`).join('')}
        <span class="sh-tab-ink" aria-hidden="true"></span>
      </div>
      <div id="bof-tab-view-container" class="sh-view" role="tabpanel" aria-labelledby="sh-tab-${activeShopTab}"></div>
    `;

    const tabsEl = body.querySelector('.sh-tabs');
    const tabs = [...tabsEl.querySelectorAll('.sh-tab')];
    const selectTab = (btn, focus) => {
      if (btn.dataset.tab === activeShopTab) return;
      activeShopTab = btn.dataset.tab;
      tabsEl.style.setProperty('--i', tabs.indexOf(btn));
      tabs.forEach(t => { const on = t === btn; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
      if (focus) btn.focus();
      const view = document.getElementById('bof-tab-view-container');
      view.setAttribute('aria-labelledby', btn.id);
      renderActiveTabView();
      view.dispatchEvent(new CustomEvent('shop:tab', { bubbles: true, detail: { tab: activeShopTab } }));
    };
    tabs.forEach(btn => btn.addEventListener('click', () => selectTab(btn, false)));
    tabsEl.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const i = tabs.findIndex(t => t.dataset.tab === activeShopTab);
      selectTab(tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length], true);
    });

    renderActiveTabView();
  }

  // --- เด็คสำเร็จรูป 8 สาย (ขายแยกเด็คละ 2,000 Coins) ---
  const PREBUILT_DECKS = [
    {
      id: 'deck_jit',
      leaderId: 'L01',
      name: 'เด็คจิต',
      sub: 'สายคอมโบฮีโร่ บัฟพลังยูนิทแล้วบุกปิดเกม',
      color: '#3ee08f',
      image: 'images/เด็คจิต/1.png',
      price: 2000
    },
    {
      id: 'deck_nuea',
      leaderId: 'L02',
      name: 'เด็คขุนเหนือ',
      sub: 'ส่งไพร่และทหารลงสนาม ชุบกลับจากสุสานไม่สิ้นสุด',
      color: '#5eb8ff',
      image: 'images/เด็คเหนือ/1.png',
      price: 2000
    },
    {
      id: 'deck_doom',
      leaderId: 'L03',
      name: 'เด็ควันสิ้นโลก',
      sub: 'ปลุกยูนิทจากสุสาน สู่วิวัฒนาการร่างแห่งอนาคต',
      color: '#ff6470',
      image: 'images/วันสิ้นโลก/1.png',
      price: 2000
    },
    {
      id: 'deck_dino',
      leaderId: 'L04',
      name: 'เด็คไดโน',
      sub: 'สะสมเผ่าไดโน ผสานร่างไฮบริดสุดแกร่ง',
      color: '#a3e635',
      image: 'images/ไดโน/1.png',
      price: 2000
    },
    {
      id: 'deck_demon',
      leaderId: 'L05',
      name: 'เด็คปีศาจ',
      sub: 'สะสมการ์ดในมิติมืด ควบคุมพลังบาปทั้ง 7',
      color: '#c084fc',
      image: 'images/เด็คปีศาจ/1.png',
      price: 2000
    },
    {
      id: 'deck_oat',
      leaderId: 'L06',
      name: 'เด็คโอ๊ต',
      sub: 'เปิดท็อปกองคอลพรรคพวกสายบ้า คอมโบปั่นประสาท',
      color: '#fb923c',
      image: 'images/เด็คโอ๊ต/1.png',
      price: 2000
    },
    {
      id: 'deck_madoka',
      leaderId: 'L07',
      name: 'เด็คมาโดกะ',
      sub: 'อัญเชิญสาวน้อยเวทมนตร์ ปลดปล่อยพลังมิติมืด',
      color: '#f472b6',
      image: 'images/มาโดกะ/1.png',
      price: 2000
    },
    {
      id: 'deck_rangdao',
      leaderId: 'L08',
      name: 'เด็ครางดาว',
      sub: 'พลังสามัคคีขบวนรถไฟ เสริมพลังตามเผ่ารางดาว และใช้เวทมนตร์บุกตะลุย',
      color: '#4fa3e3',
      image: 'images/รางดาว/1.png',
      price: 2000
    },
    {
      id: 'deck_killer',
      leaderId: 'L09',
      name: 'เด็คคิลเลอร์',
      sub: 'ส่งการ์ดคู่ต่อสู้ลงนรก อัญเชิญฆาตกรจากขุมนรก และสร้างความเสียหายต่อลีดเดอร์',
      color: '#dc2626',
      image: 'images/Killer/1.png',
      price: 2000
    }
  ];

  function isDeckOwned(deck) {
    if (!deck) return false;
    if (economy.ownedDecks && economy.ownedDecks[deck.id]) return true;
    if (isLoggedInUser()) {
      if (economy.ownedCards && Number(economy.ownedCards[deck.leaderId] || 0) > 0) return true;
      const user = window.BOFAuth && typeof window.BOFAuth.currentUser === 'function' ? window.BOFAuth.currentUser() : null;
      if (user && (user.starterDeckId === deck.leaderId || user.avatarId === deck.leaderId)) return true;
    } else {
      if (deck.leaderId === 'L01') return true;
    }
    return false;
  }

  function buyPrebuiltDeck(deckId) {
    const deck = PREBUILT_DECKS.find(d => d.id === deckId);
    if (!deck) return;
    if (isDeckOwned(deck)) {
      showShopToast('⚠️ คุณมีเด็คนี้อยู่แล้ว');
      return;
    }
    const cost = deck.price || 2000;
    if ((economy.coins || 0) < cost) {
      showShopToast(`⚠️ เหรียญ Coins ไม่พอ! (ต้องการ ${cost.toLocaleString('th-TH')} 🪙)`);
      return;
    }

    economy.coins -= cost;
    if (!economy.ownedDecks) economy.ownedDecks = {};
    economy.ownedDecks[deck.id] = true;

    if (!economy.ownedCards) economy.ownedCards = {};
    economy.ownedCards[deck.leaderId] = Math.max(1, Number(economy.ownedCards[deck.leaderId] || 0));

    const mainList = (typeof getDefaultDeckForLeader === 'function')
      ? getDefaultDeckForLeader(deck.leaderId)
      : [];
    const deckCounts = {};
    mainList.forEach(cid => { deckCounts[cid] = (deckCounts[cid] || 0) + 1; });
    Object.entries(deckCounts).forEach(([cid, qty]) => {
      const card = (typeof CARD_DATABASE !== 'undefined') ? CARD_DATABASE.find(c => c.id === cid) : null;
      const maxKeep = card ? (card.maxCopies || 2) : 2;
      economy.ownedCards[cid] = Math.min(maxKeep, Math.max(qty, Number(economy.ownedCards[cid] || 0)));
    });

    saveEconomy();
    renderShopContent();
    syncLobbyDecksForOwnership();
    if (window.BOF_AUDIO) window.BOF_AUDIO.playSsr();
    showShopToast(`🎉 ปลดล็อก "${deck.name}" สำเร็จ! ได้รับลีดเดอร์และการ์ดครบเด็ค`);
  }

  function openCardListModal(opts) {
    const { title, subtitle, cards, color = '#f3c969' } = opts;
    const shopDialog = document.getElementById('bof-shop-dialog');
    const targetParent = (shopDialog && shopDialog.open) ? shopDialog : document.body;

    let overlay = document.getElementById('sh-card-peek-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'sh-card-peek-overlay';
      overlay.className = 'sh-card-peek-overlay';
    }
    if (overlay.parentElement !== targetParent) {
      targetParent.appendChild(overlay);
    }

    const counts = { SSR: 0, SR: 0, R: 0, N: 0 };
    cards.forEach(item => {
      const rar = item.card.rarity || 'N';
      if (counts[rar] !== undefined) counts[rar] += (item.count || 1);
    });

    const rarBadges = ['SSR', 'SR', 'R', 'N']
      .filter(r => counts[r] > 0)
      .map(r => `<span class="sh-peek-badge r-${r}">${r}: ${counts[r]}</span>`)
      .join('');

    overlay.innerHTML = `
      <div class="sh-card-peek-box" style="--accent:${color}">
        <div class="sh-card-peek-head">
          <div class="sh-card-peek-title-group">
            <h3 class="sh-card-peek-title">${title}</h3>
            <p class="sh-card-peek-sub">${subtitle}</p>
          </div>
          <button type="button" class="sh-card-peek-close" aria-label="ปิดหน้าต่าง">✕</button>
        </div>
        <div class="sh-card-peek-summary-bar">
          <span class="sh-peek-badge" style="color:#fff; background:rgba(255,255,255,0.1);">ทั้งหมด: ${cards.reduce((sum, it) => sum + (it.count || 1), 0)} ใบ</span>
          ${rarBadges}
          <span style="margin-left:auto; font-size:12px; color:#94a3b8;">คลิกที่การ์ดเพื่อดูรายละเอียด</span>
        </div>
        <div class="sh-card-peek-grid">
          ${cards.map(it => {
            const c = it.card;
            const rar = c.rarity || 'N';
            const countTag = it.count ? `<span class="sh-peek-count-tag">×${it.count}</span>` : '';
            const typeStr = c.type === 'Monster'
              ? `⚔️ ${c.power} · ${c.tribe || 'ยูนิต'}`
              : (c.type === 'Leader' ? `👑 HP ${c.maxHp || c.hp || 10}` : c.type);
            return `
              <div class="sh-peek-card-item r-${rar}" data-peek-card-id="${c.id}" tabindex="0" role="button" aria-label="${c.name}">
                <div class="sh-peek-art-wrap">
                  <img src="${thumbOf(c.image)}" alt="" onerror="this.onerror=null;this.src='${c.image}${String(c.image).includes('รางดาว') ? '?v=20261120a' : ''}'" loading="lazy">
                  <span class="sh-peek-rar-tag r-${rar}">${rar}</span>
                  ${countTag}
                </div>
                <div class="sh-peek-meta">
                  <div class="sh-peek-card-name" title="${c.name}">${c.name}</div>
                  <div class="sh-peek-card-type">${typeStr}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    overlay.style.display = 'flex';

    const closeOverlay = () => {
      overlay.style.display = 'none';
    };

    overlay.querySelector('.sh-card-peek-close')?.addEventListener('click', closeOverlay);
    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeOverlay();
    });

    overlay.querySelectorAll('.sh-peek-card-item[data-peek-card-id]').forEach(itemEl => {
      const clickHandler = (e) => {
        if (e) e.stopPropagation();
        const cid = itemEl.dataset.peekCardId;
        const targetCard = (typeof CARD_DATABASE !== 'undefined') ? CARD_DATABASE.find(c => c.id === cid) : null;
        if (targetCard && typeof window.openCardDetailModal === 'function') {
          window.openCardDetailModal(targetCard, null, itemEl);
          const holoInspect = document.querySelector('.holo-inspect');
          if (shopDialog && shopDialog.open && holoInspect && holoInspect.parentElement !== shopDialog) {
            shopDialog.appendChild(holoInspect);
          }
        }
      };
      itemEl.addEventListener('click', clickHandler);
      itemEl.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          clickHandler(e);
        }
      });
    });
  }

  function peekPackCards(packId) {
    const p = FACTION_PACKS.find(x => x.id === packId);
    if (!p || typeof CARD_DATABASE === 'undefined') return;
    const rawCards = CARD_DATABASE.filter(c => c.image && c.image.startsWith(p.prefix));
    const rarRank = { SSR: 1, SR: 2, R: 3, N: 4 };
    const sorted = [...rawCards].sort((a, b) => {
      const ra = rarRank[a.rarity] || 5;
      const rb = rarRank[b.rarity] || 5;
      if (ra !== rb) return ra - rb;
      return a.id.localeCompare(b.id, undefined, { numeric: true });
    });

    openCardListModal({
      title: `🎴 การ์ดใน${p.name}`,
      subtitle: `${p.sub || 'รายการการ์ดที่มีโอกาสสุ่มได้ในซองนี้'} (ทั้งหมด ${sorted.length} แบบ)`,
      cards: sorted.map(c => ({ card: c })),
      color: p.color || '#f3c969'
    });
  }

  function peekDeckCards(deckId) {
    const d = PREBUILT_DECKS.find(x => x.id === deckId);
    if (!d || typeof CARD_DATABASE === 'undefined') return;
    const leaderCard = CARD_DATABASE.find(c => c.id === d.leaderId);
    const mainList = (typeof getDefaultDeckForLeader === 'function')
      ? getDefaultDeckForLeader(d.leaderId)
      : [];

    const deckCounts = {};
    mainList.forEach(cid => { deckCounts[cid] = (deckCounts[cid] || 0) + 1; });

    const items = [];
    if (leaderCard) {
      items.push({ card: leaderCard, count: 1 });
    }

    const rarRank = { SSR: 1, SR: 2, R: 3, N: 4 };
    const cardObjects = Object.entries(deckCounts).map(([cid, count]) => {
      const c = CARD_DATABASE.find(x => x.id === cid) || { id: cid, name: cid, rarity: 'N' };
      return { card: c, count };
    }).sort((a, b) => {
      const ra = rarRank[a.card.rarity] || 5;
      const rb = rarRank[b.card.rarity] || 5;
      if (ra !== rb) return ra - rb;
      return a.card.id.localeCompare(b.card.id, undefined, { numeric: true });
    });

    items.push(...cardObjects);

    openCardListModal({
      title: `🎴 การ์ดใน${d.name} (เด็คสำเร็จรูป)`,
      subtitle: `${d.sub || 'การ์ดครบชุด 21 ใบ พร้อมเล่นได้ทันที'}`,
      cards: items,
      color: d.color || '#3ee08f'
    });
  }

  function renderDecksView(container) {
    container.innerHTML = `
      <div class="sh-packs-bar">
        <p class="sh-packs-info" style="margin: 0; font-size: 13.5px;">
          <b>เด็คสำเร็จรูป</b> · ปลดล็อกเด็คเริ่มต้นพร้อมการ์ดครบเซ็ต 21 ใบ (ลีดเดอร์ SSR 1 ใบ + การ์ดในเด็ค 20 ใบ) · เด็คละ <b>2,000</b> Coins (พร้อมเล่นทันที)
        </p>
      </div>

      <div class="sh-packs">
        ${PREBUILT_DECKS.map(d => {
          const owned = isDeckOwned(d);
          const leaderCard = (typeof CARD_DATABASE !== 'undefined') ? CARD_DATABASE.find(c => c.id === d.leaderId) : null;
          const canAfford = (economy.coins || 0) >= d.price;
          const buyText = owned
            ? '✅ มีเด็คนี้แล้ว'
            : `ซื้อเด็ค · <span class="sh-price">${COIN_SVG}${d.price.toLocaleString('th-TH')}</span>`;

          return `
            <article class="sh-pack" style="--c:${d.color};">
              <div class="sh-pack-art">
                <span class="sh-pack-back" aria-hidden="true"></span>
                <img src="${thumbOf(d.image)}" alt="" onerror="this.onerror=null;this.src='${d.image}'" loading="lazy">
              </div>
              <div class="sh-pack-info">
                <h3>${d.name}</h3>
                <p>${d.sub}</p>
              </div>
              <div class="sh-pity" style="margin-top:auto;">
                <div><span>ลีดเดอร์ SSR</span><span><b>${leaderCard ? leaderCard.name : ''}</b></span></div>
                <div><span>การ์ดในเด็ค</span><span>20 ใบ (ครบชุด)</span></div>
              </div>
              <button type="button" class="sh-peek-btn" data-peek-deck="${d.id}">
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
                <span>ดูการ์ดข้างใน (21)</span>
              </button>
              <button type="button" class="sh-buy ${owned ? 'is-owned' : ''}" data-buy-deck="${d.id}" ${owned || !canAfford ? 'disabled' : ''} ${!owned && !canAfford ? 'title="เหรียญ Coins ไม่พอ"' : ''}>
                ${buyText}
              </button>
            </article>
          `;
        }).join('')}
      </div>
    `;

    container.querySelectorAll('.sh-peek-btn[data-peek-deck]').forEach(btn => {
      btn.addEventListener('click', () => {
        peekDeckCards(btn.dataset.peekDeck);
      });
    });

    container.querySelectorAll('.sh-buy[data-buy-deck]').forEach(btn => {
      btn.addEventListener('click', () => {
        buyPrebuiltDeck(btn.dataset.buyDeck);
      });
    });
  }

  // --- มุมมอง: ซองการ์ด (สุ่มซองเสริม) ---
  let packQty = 1;
  const thumbOf = img => {
    const s = String(img).replace(/^images\//, 'images/thumbs/').replace(/\.png$/, '.webp');
    return s.includes('รางดาว') ? `${s}?v=20261120a` : s;
  };
  const buyLabel = (p, qty) => `เปิด ${qty} ซอง · <span class="sh-price">${COIN_SVG}${(qty === 10 ? p.tenPrice : p.price).toLocaleString('th-TH')}</span>`;

  function renderPacksView(container) {
    const boosterPacks = FACTION_PACKS.filter(p => p.id.startsWith('pack_bt'));
    const packsToShow = boosterPacks.length > 0 ? boosterPacks : FACTION_PACKS;
    const totalUnique = typeof CARD_DATABASE !== 'undefined' ? CARD_DATABASE.length : 72;
    const ownedUnique = Object.keys(economy.ownedCards).filter(id => economy.ownedCards[id] > 0).length;

    container.innerHTML = `
      <div class="sh-packs-bar">
        <div class="sh-qty" role="radiogroup" aria-label="จำนวนซองต่อครั้ง" data-q="${packQty}">
          <span class="sh-qty-thumb" aria-hidden="true"></span>
          <button type="button" role="radio" data-qty="1" aria-checked="${packQty === 1}">1 ซอง</button>
          <button type="button" role="radio" data-qty="10" aria-checked="${packQty === 10}">10 ซอง <span class="sh-save">−10%</span></button>
        </div>
        <p class="sh-packs-info">ซองละ 1 ใบ · Soft Pity ตั้งแต่ซองที่ ${SOFT_PITY_START} · การันตีระดับสูงสุดทุก ${PITY_THRESHOLD} ซอง · สะสมแล้ว <b>${ownedUnique}/${totalUnique}</b> แบบ</p>
        <button type="button" class="sh-history-btn" id="btn-open-pull-history">📜 ประวัติการสุ่ม</button>
      </div>
      <p class="sh-dupe-note">${SHARD_SVG}<span>การ์ดที่เกินจำนวนจัดเด็ค (การ์ดตามโควตาจัดเด็ค) จะกลายเป็นชาร์ดให้อัตโนมัติ</span></p>

      <div class="sh-packs" ${packsToShow.length <= 2 ? 'style="display:flex; justify-content:center; gap:20px; flex-wrap:wrap;"' : ''}>
        ${packsToShow.map(p => {
          const deckCards = typeof CARD_DATABASE !== 'undefined'
            ? CARD_DATABASE.filter(c => c.image && c.image.startsWith(p.prefix))
            : [];
          const leader = deckCards.find(c => c.type === 'Leader');
          const hasSsr = deckCards.some(c => c.rarity === 'SSR');
          const targetRarity = hasSsr ? 'SSR' : 'SR';
          const pityLabelText = hasSsr ? 'การันตี SSR' : 'การันตี SR';
          const subText = leader ? `ลุ้นลีดเดอร์ SSR ${leader.name}` : (p.sub || 'ชุดเสริมการ์ดใหม่');
          const backStyle = p.backImage ? `style="background-image: url('${thumbOf(p.backImage)}'), url('${p.backImage}'); background-size: cover; background-position: center; border-color: rgba(249, 115, 22, 0.6);"` : '';
          const ownedInDeck = deckCards.filter(c => economy.ownedCards[c.id] > 0).length;
          const pityCount = (economy.pity && economy.pity[p.id]) || 0;
          const remainingPity = Math.max(0, PITY_THRESHOLD - pityCount);
          const pityPercent = Math.min(100, (pityCount / PITY_THRESHOLD) * 100);
          const nextPull = pityCount + 1;
          const isSoftPityHot = nextPull >= SOFT_PITY_START;
          const effRates = getEffectiveRates(deckCards, p.rates, nextPull, targetRarity);
          const totalW = Object.entries(effRates).filter(([r, w]) => deckCards.some(c => c.rarity === r) && w > 0).reduce((s, [, w]) => s + w, 0) || 100;
          const ratesHtml = ['N', 'R', 'SR', 'SSR']
            .filter(r => effRates[r] > 0 && deckCards.some(c => c.rarity === r))
            .map(r => {
              const pct = Math.round((effRates[r] / totalW) * 100);
              return `<span class="sh-rate-pill is-${r.toLowerCase()}">${r} ${pct}%</span>`;
            }).join('');

          return `
            <article class="sh-pack" style="--c:${p.color}; max-width: 340px; width: 100%;">
              <div class="sh-pack-art"><span class="sh-pack-back" ${backStyle} aria-hidden="true"></span><img src="${thumbOf(p.image)}" alt="" onerror="this.onerror=null;this.src='${p.image}'" loading="lazy"></div>
              <div class="sh-pack-info">
                <h3>${p.name}</h3>
                <p>${subText} · สะสม ${ownedInDeck}/${deckCards.length}</p>
                <div class="sh-pack-rates" aria-label="เรทสุ่ม">${ratesHtml}</div>
              </div>
              <div class="sh-pity${isSoftPityHot ? ' is-hot' : ''}">
                <div><span>${pityLabelText}${isSoftPityHot ? ' · <b>Soft Pity!</b>' : ''}</span><span>อีก <b>${remainingPity}</b> ซอง</span></div>
                <div class="sh-meter" role="progressbar" aria-label="ความคืบหน้า${pityLabelText} ${p.name}" aria-valuemin="0" aria-valuemax="${PITY_THRESHOLD}" aria-valuenow="${pityCount}"><i style="width:${pityPercent}%"></i></div>
              </div>
              <button type="button" class="sh-peek-btn" data-peek-pack="${p.id}">
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
                <span>ดูการ์ดข้างใน (${deckCards.length})</span>
              </button>
              <button type="button" class="sh-buy" data-pack="${p.id}" data-count="${packQty}">${buyLabel(p, packQty)}</button>
            </article>
          `;
        }).join('')}
      </div>
    `;

    container.querySelectorAll('.sh-peek-btn[data-peek-pack]').forEach(btn => {
      btn.addEventListener('click', () => {
        peekPackCards(btn.dataset.peekPack);
      });
    });

    container.querySelector('#btn-open-pull-history')?.addEventListener('click', () => {
      let hist = [];
      try { hist = JSON.parse(localStorage.getItem('bof_pull_history_v1') || '[]'); } catch (e) {}
      if (!Array.isArray(hist)) hist = [];
      const host = document.getElementById('bof-shop-dialog') || document.body;
      host.querySelector('.sh-card-peek-overlay')?.remove();
      const overlay = document.createElement('div');
      overlay.className = 'sh-card-peek-overlay';
      const counts = { SSR: 0, SR: 0, R: 0, N: 0 };
      hist.forEach(h => { if (counts[h.rarity] !== undefined) counts[h.rarity] += 1; });
      const rarBadges = ['SSR', 'SR', 'R', 'N']
        .filter(r => counts[r] > 0)
        .map(r => `<span class="sh-peek-badge r-${r}">${r}: ${counts[r]}</span>`)
        .join('');
      const rowsHtml = hist.length
        ? hist.map(h => {
            const cObj = typeof CARD_DATABASE !== 'undefined' ? CARD_DATABASE.find(c => c.id === h.id) : null;
            const img = cObj ? thumbOf(cObj.image) : '';
            const tStr = h.ts ? new Date(h.ts).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : '';
            const tag = h.shards ? `<span class="sh-hist-tag is-shard">+${h.shards} ชาร์ด</span>` : (h.isNew ? '<span class="sh-hist-tag is-new">ใหม่</span>' : '');
            return `
              <div class="sh-hist-row">
                ${img ? `<img src="${img}" alt="" loading="lazy">` : ''}
                <span class="sh-hist-rar is-${String(h.rarity).toLowerCase()}">${h.rarity}</span>
                <div class="sh-hist-meta"><b>${h.name}</b><small>${h.packName} · ${tStr}</small></div>
                ${tag}
              </div>`;
          }).join('')
        : '<p class="fx-empty" style="margin:24px 0;">ยังไม่มีประวัติการสุ่มในเครื่องนี้</p>';
      overlay.innerHTML = `
        <div class="sh-card-peek-box" role="dialog" aria-modal="true" style="--accent:#f3c969; max-width:600px;">
          <div class="sh-card-peek-head">
            <div class="sh-card-peek-title-group">
              <h3 class="sh-card-peek-title">📜 ประวัติการสุ่มล่าสุด</h3>
              <p class="sh-card-peek-sub">แสดง ${hist.length} ใบล่าสุด (เรียงจากใหม่ไปเก่า)</p>
            </div>
            <button type="button" class="sh-card-peek-close" aria-label="ปิดหน้าต่าง">✕</button>
          </div>
          <div class="sh-card-peek-summary-bar">
            <span class="sh-peek-badge" style="color:#fff; background:rgba(255,255,255,0.1);">ทั้งหมด: ${hist.length} ใบ</span>
            ${rarBadges}
          </div>
          <div class="sh-hist-list">${rowsHtml}</div>
        </div>`;
      const closeOv = () => overlay.remove();
      overlay.querySelector('.sh-card-peek-close').onclick = closeOv;
      overlay.onclick = e => { if (e.target === overlay) closeOv(); };
      host.appendChild(overlay);
    });

    const qtyEl = container.querySelector('.sh-qty');
    qtyEl.addEventListener('click', e => {
      const b = e.target.closest('[data-qty]'); if (!b) return;
      const q = Number(b.dataset.qty);
      if (q === packQty) return;
      packQty = q;
      qtyEl.dataset.q = q;
      qtyEl.querySelectorAll('[data-qty]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
      container.querySelectorAll('.sh-buy[data-pack]').forEach(btn => {
        const p = FACTION_PACKS.find(x => x.id === btn.dataset.pack);
        btn.dataset.count = q;
        btn.innerHTML = buyLabel(p, q);
      });
      container.dispatchEvent(new CustomEvent('shop:qty', { bubbles: true, detail: { qty: q } }));
    });

    container.querySelectorAll('.sh-buy[data-pack]').forEach(btn => {
      btn.addEventListener('click', () => {
        openFactionPack(btn.dataset.pack, Number(btn.dataset.count || 1));
      });
    });
  }

  // --- มุมมองที่ 2: โรงหลอมการ์ด — ย่อยการ์ดซ้ำ + หลอมการ์ดที่ขาด ---
  // ตัวกรองสายเด็คใช้สีประจำเด็ค: เลือกแล้วทั้งแผงเปลี่ยนสีตาม (--accent ไล่สีด้วย @property)
  const DECK_FILTERS = [
    { key: 'ALL', label: 'ทั้งหมด', c: '#f3c969' },
    { key: 'BT01', label: 'BT01', dir: 'BT01', c: '#f97316' },
    { key: 'BT02', label: 'BT02', dir: 'BT02', c: '#a855f7' },
    { key: 'BT03', label: 'BT03', dir: 'BT03', c: '#22c55e' },
    { key: 'JIT', label: 'จิต', dir: 'เด็คจิต', c: '#3ee08f' },
    { key: 'NUEA', label: 'ขุนเหนือ', dir: 'เด็คเหนือ', c: '#f0a347' },
    { key: 'DOOM', label: 'สิ้นโลก', dir: 'วันสิ้นโลก', c: '#5fd0ff' },
    { key: 'DINO', label: 'ไดโน', dir: 'ไดโน', c: '#a3e635' },
    { key: 'DEMON', label: 'ปีศาจ', dir: 'เด็คปีศาจ', c: '#c084fc' },
    { key: 'OAT', label: 'โอ๊ต', dir: 'เด็คโอ๊ต', c: '#fb923c' },
    { key: 'MADOKA', label: 'มาโดกะ', dir: 'มาโดกะ', c: '#f472b6' },
    { key: 'RANGDAO', label: 'รางดาว', dir: 'รางดาว', c: '#38bdf8' },
    { key: 'KILLER', label: 'คิลเลอร์', dir: 'Killer', c: '#dc2626' }
  ];
  const RARITY_FILTERS = [
    { key: 'ALL', label: 'ทุกระดับ', c: '#f3c969' },
    { key: 'SSR', label: 'SSR', c: '#fde047' },
    { key: 'SR', label: 'SR', c: '#ff8597' },
    { key: 'R', label: 'R', c: '#7cc0ff' },
    { key: 'N', label: 'N', c: '#cbd5e1' }
  ];
  const deckOfCard = card => {
    if (card.id && card.id.startsWith('BT01')) return DECK_FILTERS.find(d => d.key === 'BT01') || DECK_FILTERS[0];
    if (card.id && card.id.startsWith('BT02')) return DECK_FILTERS.find(d => d.key === 'BT02') || DECK_FILTERS[0];
    if (card.id && card.id.startsWith('BT03')) return DECK_FILTERS.find(d => d.key === 'BT03') || DECK_FILTERS[0];
    if (card.tribe === 'ฮีโร่') return DECK_FILTERS.find(d => d.key === 'JIT') || DECK_FILTERS[0];
    if (card.tribe === 'รางดาว' || (card.id && card.id.startsWith('RD')) || card.id === 'L08') return DECK_FILTERS.find(d => d.key === 'RANGDAO') || DECK_FILTERS[0];
    if (card.tribe === 'ENTITY' || card.tribe === 'คิลเลอร์' || (card.id && card.id.startsWith('KL')) || card.id === 'L09') return DECK_FILTERS.find(d => d.key === 'KILLER') || DECK_FILTERS[0];
    if (card.tribe === 'ปีศาจ' || (card.id && /^DM[MS]/.test(card.id)) || card.id === 'L05') return DECK_FILTERS.find(d => d.key === 'DEMON') || DECK_FILTERS[0];
    return DECK_FILTERS.find(d => d.dir && String(card.image || '').includes(`/${d.dir}/`)) || DECK_FILTERS[0];
  };

  const cardMatchesDeckFilter = (card, key) => {
    if (!card || !key || key === 'ALL') return true;
    if (key === 'BT01') return card.id && card.id.startsWith('BT01');
    if (key === 'BT02') return card.id && card.id.startsWith('BT02');
    if (key === 'BT03') return card.id && card.id.startsWith('BT03');

    const baseKey = deckOfCard(card).key;
    if (baseKey === key) return true;

    if (key === 'JIT') {
      return (card.id && (/^BT03_0[1-6]$/.test(card.id) || card.id === 'BT01_01' || card.id === 'BT01_02' || card.id === 'BT01_03')) || card.leaderLock === 'L01';
    }
    if (key === 'KILLER') {
      return (card.id && /^BT02_(09|1[0-5])$/.test(card.id)) || card.tribe === 'คิลเลอร์' || card.leaderLock === 'L09';
    }
    if (key === 'RANGDAO') {
      return (card.id && /^BT02_0[1-8]$/.test(card.id)) || card.tribe === 'รางดาว';
    }
    if (key === 'DOOM') {
      return card.id === 'BT01_07' || card.id === 'BT01_08' || card.id === 'BT01_09';
    }
    if (key === 'MADOKA') {
      return card.id === 'BT01_10' || card.id === 'BT01_11' || card.id === 'BT01_12';
    }
    if (key === 'DEMON') {
      return (card.id && /^BT03_(0[7-9]|1[0-1])$/.test(card.id)) || card.tribe === 'ปีศาจ';
    }
    if (key === 'DINO') {
      return (card.id && (/^BT01_1[3-5]$/.test(card.id) || /^BT03_1[2-5]$/.test(card.id))) || card.tribe === 'ไดโน';
    }
    return false;
  };

  const maxKeepOf = card => (card.type === 'Leader' ? 1 : (card.maxCopies || 2));
  const chipsHTML = (list, active, attr, counts) => list.map(f => `
    <button type="button" class="fx-chip" role="radio" aria-checked="${f.key === active}" ${attr}="${f.key}" style="--chip-c:${f.c}">
      <span>${f.label}</span>${counts ? `<small>${counts[f.key] || 0}</small>` : ''}
    </button>`).join('');
  function deckSelectHTML(activeKey, counts, attr) {
    const cur = DECK_FILTERS.find(d => d.key === activeKey) || DECK_FILTERS[0];
    return `
      <div class="fx-select" style="--chip-c:${cur.c}">
        <button type="button" class="fx-select-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="เลือกสายเด็ค">
          <span class="fx-select-label">สายเด็ค:</span>
          <span class="fx-select-val">${cur.label}</span>
          <small>${(counts && counts[cur.key]) || 0}</small>
          <svg class="fx-select-chev" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
        </button>
        <div class="fx-select-menu" role="listbox" aria-label="สายเด็ค" hidden>
          ${DECK_FILTERS.map(f => `
            <button type="button" class="fx-select-opt" role="option" aria-selected="${f.key === activeKey}" ${attr}="${f.key}" style="--chip-c:${f.c}">
              <span class="fx-opt-name">${f.label}</span>
              <small>${(counts && counts[f.key]) || 0}</small>
            </button>`).join('')}
        </div>
      </div>`;
  }

  function bindDeckSelect(wrap, attr, onSelect) {
    const btn = wrap?.querySelector('.fx-select-btn');
    const menu = wrap?.querySelector('.fx-select-menu');
    if (!wrap || !btn || !menu) return;
    const closeMenu = () => {
      wrap.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
      menu.hidden = true;
    };
    btn.onclick = e => {
      e.stopPropagation();
      const opening = menu.hidden;
      menu.hidden = !opening;
      wrap.classList.toggle('is-open', opening);
      btn.setAttribute('aria-expanded', String(opening));
    };
    menu.querySelectorAll(`.fx-select-opt[${attr}]`).forEach(opt => {
      opt.onclick = () => {
        const next = opt.getAttribute(attr);
        closeMenu();
        onSelect(next);
      };
    });
    const onDocClick = e => {
      if (!wrap.isConnected) { document.removeEventListener('click', onDocClick); return; }
      if (!wrap.contains(e.target)) closeMenu();
    };
    const onKeyDown = e => {
      if (!wrap.isConnected) { document.removeEventListener('keydown', onKeyDown); return; }
      if (e.key === 'Escape' && !menu.hidden) { e.stopPropagation(); closeMenu(); btn.focus(); }
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKeyDown);
  }

  window.BOFDecks = {
    DECK_FILTERS, RARITY_FILTERS, deckOfCard, cardMatchesDeckFilter, maxKeepOf,
    deckSelectHTML, bindDeckSelect,
    thumbOf: img => {
      const s = String(img).replace(/^images\//, 'images/thumbs/').replace(/\.png$/, '.webp');
      return s.includes('รางดาว') ? `${s}?v=20261120a` : s;
    }
  };

  function renderCraftingView(container) {
    if (typeof CARD_DATABASE === 'undefined') return;

    let totalExtraCards = 0;
    let totalShardsGained = 0;
    CARD_DATABASE.forEach(card => {
      const owned = Number(economy.ownedCards[card.id] || 0);
      const maxKeep = maxKeepOf(card);
      if (owned > maxKeep) {
        totalExtraCards += owned - maxKeep;
        totalShardsGained += (owned - maxKeep) * (DISENCHANT_VALUES[card.rarity] || 10);
      }
    });

    const allCards = CARD_DATABASE.filter(c => {
      if (craftFilterRarity !== 'ALL' && c.rarity !== craftFilterRarity) return false;
      if (craftFilterTribe !== 'ALL' && !cardMatchesDeckFilter(c, craftFilterTribe)) return false;
      return true;
    });
    const accent = (DECK_FILTERS.find(d => d.key === craftFilterTribe) || DECK_FILTERS[0]).c;
    const deckCounts = {};
    DECK_FILTERS.forEach(f => {
      deckCounts[f.key] = CARD_DATABASE.filter(c => cardMatchesDeckFilter(c, f.key)).length;
    });

    container.style.setProperty('--accent', accent); // อยู่บนกล่องที่ไม่ถูกวาดใหม่ สีจึงไล่เปลี่ยนได้
    container.innerHTML = `
      <div class="cf">
        <section class="cf-melt ${totalExtraCards ? 'has-extra' : ''}">
          <div class="cf-orb" aria-hidden="true">${SHARD_SVG}</div>
          <div class="cf-melt-text">
            <h4>ย่อยการ์ดซ้ำ</h4>
            <p>${totalExtraCards
              ? `มีการ์ดเกินจำนวนจัดเด็ค <b>${totalExtraCards} ใบ</b> ย่อยแล้วได้ <b class="cf-plus">+${totalShardsGained.toLocaleString('th-TH')} ชาร์ด</b>`
              : 'ไม่มีการ์ดเกินจำนวนจัดเด็คแล้ว การ์ดซ้ำจากซองจะกลายเป็นชาร์ดให้อัตโนมัติ'}</p>
          </div>
          <button type="button" class="cf-melt-btn" id="btn-disenchant-all" ${totalExtraCards ? '' : 'disabled'}>${totalExtraCards ? `ย่อยทั้งหมด +${totalShardsGained.toLocaleString('th-TH')}` : 'ไม่มีการ์ดซ้ำ'}</button>
        </section>

        <div class="cf-filters">
          <div class="cf-filter-row">
            ${deckSelectHTML(craftFilterTribe, deckCounts, 'data-tribe')}
            <div class="fx-chips fx-chips-rarity" role="radiogroup" aria-label="ความแรร์">${chipsHTML(RARITY_FILTERS.map(r => ({ ...r, label: r.key === 'ALL' ? r.label : `${r.label} · ${CRAFT_COSTS[r.key]}` })), craftFilterRarity, 'data-rarity')}</div>
          </div>
        </div>

        <div class="cf-grid">
          ${allCards.map(c => {
            const owned = Number(economy.ownedCards[c.id] || 0);
            const maxKeep = maxKeepOf(c);
            const cost = CRAFT_COSTS[c.rarity] || 50;
            const full = owned >= maxKeep;
            const canAfford = (economy.shards || 0) >= cost;
            const label = full ? 'มีครบแล้ว' : `หลอม ${SHARD_SVG}${cost.toLocaleString('th-TH')}`;
            return `
              <article class="cf-card r-${c.rarity} ${owned ? 'is-owned' : 'is-missing'}" data-craft-tile="${c.id}" style="--c:${deckOfCard(c).c}">
                <div class="cf-art"><img src="${window.BOFDecks.thumbOf(c.image)}" alt="" onerror="this.onerror=null;this.src='${c.image}'" loading="lazy"><i class="cf-rar">${c.rarity}</i></div>
                <h5 title="${c.name}">${c.name}</h5>
                <div class="cf-own" aria-label="มี ${owned} จาก ${maxKeep} ใบ">${Array.from({ length: maxKeep }, (_, i) => `<i class="${i < owned ? 'on' : ''}"></i>`).join('')}<span>${Math.min(owned, 99)}/${maxKeep}</span></div>
                <button type="button" class="cf-craft-btn" data-craft-id="${c.id}" ${full || !canAfford ? 'disabled' : ''} ${!full && !canAfford ? 'title="ชาร์ดไม่พอ"' : ''}>${label}</button>
              </article>
            `;
          }).join('') || '<p class="fx-empty">ไม่มีการ์ดที่ตรงกับตัวกรอง</p>'}
        </div>
      </div>
    `;

    const disenchantBtn = container.querySelector('#btn-disenchant-all');
    if (disenchantBtn) {
      disenchantBtn.onclick = () => {
        if (totalExtraCards <= 0) return;
        CARD_DATABASE.forEach(card => {
          const maxKeep = maxKeepOf(card);
          if (Number(economy.ownedCards[card.id] || 0) > maxKeep) economy.ownedCards[card.id] = maxKeep;
        });
        economy.shards = (economy.shards || 0) + totalShardsGained;
        bumpProgress('craftsDone');
        const from = container.querySelector('.cf-orb');
        const fromRect = from ? from.getBoundingClientRect() : null;
        saveEconomy();
        if (window.BOF_AUDIO) window.BOF_AUDIO.playSpell();
        showShopToast(`✨ ย่อยการ์ดซ้ำสำเร็จ! ได้รับ +${totalShardsGained.toLocaleString('th-TH')} 🔮 Soul Shards`);
        renderCraftingView(container);
        container.dispatchEvent(new CustomEvent('shop:melt', { bubbles: true, detail: { from: fromRect, amount: totalShardsGained } }));
      };
    }

    const rerender = () => {
      renderCraftingView(container);
      container.dispatchEvent(new CustomEvent('fx:filter', { bubbles: true, detail: { grid: container.querySelector('.cf-grid') } }));
    };

    bindDeckSelect(container.querySelector('.fx-select'), 'data-tribe', next => {
      if (craftFilterTribe === next) return;
      craftFilterTribe = next;
      rerender();
    });

    container.querySelectorAll('.fx-chip[data-rarity]').forEach(btn => {
      btn.onclick = () => { if (craftFilterRarity === btn.dataset.rarity) return; craftFilterRarity = btn.dataset.rarity; rerender(); };
    });

    container.querySelectorAll('.cf-craft-btn[data-craft-id]').forEach(btn => {
      btn.onclick = () => {
        const target = CARD_DATABASE.find(c => c.id === btn.dataset.craftId);
        if (!target) return;
        const cost = CRAFT_COSTS[target.rarity] || 50;
        if ((economy.shards || 0) < cost) {
          showShopToast('⚠️ เศษวิญญาณ Soul Shards ไม่เพียงพอ!');
          return;
        }
        if (Number(economy.ownedCards[target.id] || 0) >= maxKeepOf(target)) return;
        economy.shards -= cost;
        grantCardToCollection(target);
        bumpProgress('craftsDone');
        saveEconomy();
        if (window.BOF_AUDIO) window.BOF_AUDIO.playSsr();
        showShopToast(`🔮 หลอมการ์ด "${target.name}" [${target.rarity}] สำเร็จ!`);
        renderCraftingView(container);
        container.dispatchEvent(new CustomEvent('shop:craft', { bubbles: true, detail: { id: target.id } }));
      };
    });
  }

  // --- มุมมองที่ 4: ร้านแลกของตกแต่ง (Cosmetics Shop) ---
  function getCosmeticItemById(id) {
    return COSMETIC_ITEMS.find(it => it.id === id) || null;
  }

  function applyEquippedCosmetics() {
    if (!economy) return;
    if (!economy.ownedCosmetics) economy.ownedCosmetics = { ...DEFAULT_OWNED_COSMETICS };
    if (!economy.equippedCosmetics) economy.equippedCosmetics = { ...DEFAULT_EQUIPPED_COSMETICS };

    const eq = economy.equippedCosmetics;

    // 1. ลายหลังการ์ด (Card Back)
    const cbItem = getCosmeticItemById(eq.card_back) || getCosmeticItemById('cb_default');
    if (cbItem) {
      document.documentElement.dataset.cardBack = cbItem.styleId || 'default';
      const rawImg = cbItem.image || 'images/card-back.png';
      // URL เต็ม: url() ในตัวแปร CSS ถูกตีความเทียบกับไฟล์ css ที่ใช้ตัวแปร (css/images/... = 404) ไม่ใช่เทียบกับหน้าเว็บ
      const cssUrl = rawImg.startsWith('data:') ? `url("${rawImg}")` : `url('${new URL(rawImg, document.baseURI).href}')`;
      document.documentElement.style.setProperty('--bof-card-back-url', cssUrl);
    }

    // 2. กรอบโปรไฟล์ (Profile Frame)
    const frameItem = getCosmeticItemById(eq.frame) || getCosmeticItemById('pf_default');
    const frameStyle = frameItem ? (frameItem.styleId || 'default') : 'default';
    document.documentElement.dataset.profileFrame = frameStyle;
    const lobbyAvatar = document.querySelector('#lb-auth-bar .lb-auth-avatar');
    if (lobbyAvatar) lobbyAvatar.dataset.frame = frameStyle;
    const profileAvatar = document.getElementById('bof-profile-avatar');
    if (profileAvatar) profileAvatar.dataset.frame = frameStyle;
    const playerLeaderBox = document.getElementById('player-leader-box');
    if (playerLeaderBox) playerLeaderBox.dataset.frame = frameStyle;

    // 3. ฉายาผู้เล่น (Player Title)
    const titleItem = getCosmeticItemById(eq.title) || getCosmeticItemById('tt_default');
    if (titleItem) {
      const authMeta = document.querySelector('#lb-auth-bar .lb-auth-meta');
      if (authMeta) {
        let pill = document.getElementById('lb-cosmetic-title-pill');
        if (!pill) {
          pill = document.createElement('span');
          pill.id = 'lb-cosmetic-title-pill';
          pill.className = 'bof-user-title-pill';
          authMeta.insertBefore(pill, authMeta.firstChild);
        }
        pill.textContent = titleItem.badgeText || titleItem.name;
        pill.style.setProperty('--title-color', titleItem.color || '#94a3b8');
      }

      const profInfo = document.querySelector('#bof-auth-profile-view .bof-profile-info');
      if (profInfo) {
        let pPill = document.getElementById('bof-profile-title-pill');
        if (!pPill) {
          pPill = document.createElement('span');
          pPill.id = 'bof-profile-title-pill';
          pPill.className = 'bof-user-title-pill';
          profInfo.insertBefore(pPill, profInfo.firstChild);
        }
        pPill.textContent = titleItem.badgeText || titleItem.name;
        pPill.style.setProperty('--title-color', titleItem.color || '#94a3b8');
      }
    }

    // 4. ธีมสีพื้นสนามประลอง (Arena Mat Theme)
    const themeItem = getCosmeticItemById(eq.arena_theme) || getCosmeticItemById('mt_default');
    const arenaEl = document.getElementById('bof-game-arena');
    if (arenaEl && themeItem) {
      arenaEl.dataset.arenaTheme = themeItem.styleId || 'default';
    }
  }

  // --- มุมมองที่ 4: ห้องแต่งตัว — เวทีโชว์ชุดที่สวมอยู่ (ลองชิ้นใหม่บนเวทีได้ก่อนซื้อ) + ชั้นวางของตกแต่ง ---
  const COS_CATS = [
    { key: 'ALL', label: 'ทั้งหมด', c: '#f3c969' },
    { key: 'card_back', label: 'หลังการ์ด', c: '#ff8597' },
    { key: 'frame', label: 'กรอบโปรไฟล์', c: '#5fd0ff' },
    { key: 'title', label: 'ฉายา', c: '#fde047' },
    { key: 'arena_theme', label: 'สีสนาม', c: '#a3e635' }
  ];
  const RARITY_C = { N: '#cbd5e1', R: '#7cc0ff', SR: '#ff8597', SSR: '#fde047' };
  let cosmeticTry = {}; // ชิ้นที่กำลังลองบนเวที { category: itemId } — ไม่บันทึก

  function cosmeticPreviewHTML(item, avatarSrc) {
    if (item.category === 'card_back') {
      return `<div class="bof-cos-preview-cardback" data-cb-style="${item.styleId}"><img src="${item.image}" alt="" loading="lazy"><span class="bof-cos-cb-shine"></span></div>`;
    }
    if (item.category === 'frame') {
      return `<div class="bof-cos-preview-frame-wrap"><img class="bof-cos-avatar-sample" data-frame="${item.styleId}" src="${avatarSrc}" alt=""></div>`;
    }
    if (item.category === 'title') {
      return `<div class="bof-cos-preview-title-wrap"><span class="bof-user-title-pill is-large" style="--title-color:${item.color};">${item.badgeText}</span></div>`;
    }
    return `<div class="bof-cos-preview-arena" style="background:${item.previewBg};" data-arena-style="${item.styleId}">
      <div class="bof-cos-arena-grid-lines"><span></span><span></span><span></span></div>
      <div class="bof-cos-arena-divider"></div>
      <div class="bof-cos-arena-grid-lines"><span></span><span></span><span></span></div></div>`;
  }

  function renderCosmeticsView(container) {
    if (!economy.ownedCosmetics) economy.ownedCosmetics = { ...DEFAULT_OWNED_COSMETICS };
    if (!economy.equippedCosmetics) economy.equippedCosmetics = { ...DEFAULT_EQUIPPED_COSMETICS };

    const counts = { ALL: COSMETIC_ITEMS.length };
    COSMETIC_ITEMS.forEach(it => { counts[it.category] = (counts[it.category] || 0) + 1; });
    const filteredItems = COSMETIC_ITEMS.filter(it => cosmeticFilterCat === 'ALL' || it.category === cosmeticFilterCat);
    const user = window.BOFAuth && typeof window.BOFAuth.currentUser === 'function' ? window.BOFAuth.currentUser() : null;
    const avatarSrc = (user && user.customAvatar) || 'images/thumbs/เด็คจิต/1.webp';
    const playerName = (document.querySelector('#lb-auth-bar .lb-auth-name') || {}).textContent || 'ผู้เล่น';

    // ชุดบนเวที = ที่สวมอยู่ ทับด้วยชิ้นที่กำลังลอง
    const pick = (cat, fallback) => getCosmeticItemById(cosmeticTry[cat] || economy.equippedCosmetics[cat]) || getCosmeticItemById(fallback);
    const look = {
      card_back: pick('card_back', 'cb_default'),
      frame: pick('frame', 'pf_default'),
      title: pick('title', 'tt_default'),
      arena_theme: pick('arena_theme', 'mt_default')
    };
    const trying = Object.values(cosmeticTry).map(id => getCosmeticItemById(id)).filter(Boolean);
    const tryingOwned = trying.filter(t => !!economy.ownedCosmetics[t.id] || t.currency === 'free');
    const accent = (COS_CATS.find(c => c.key === cosmeticFilterCat) || COS_CATS[0]).c;
    const slot = (cat, label, valueHTML, thumbHTML) => `
      <button type="button" class="cs-slot ${cosmeticFilterCat === cat ? 'is-on' : ''} ${cosmeticTry[cat] ? 'is-trying' : ''}" data-cos-jump="${cat}" style="--chip-c:${COS_CATS.find(c => c.key === cat).c}">
        <span class="cs-slot-thumb">${thumbHTML}</span>
        <span class="cs-slot-meta"><small>${label}</small><b>${valueHTML}</b></span>
      </button>`;

    container.style.setProperty('--accent', accent);
    container.innerHTML = `
      <div class="cs">
        <section class="cs-stage" aria-label="ชุดที่สวมอยู่">
          <div class="cs-arena" data-arena-style="${look.arena_theme ? look.arena_theme.styleId : 'default'}" style="background:${look.arena_theme ? look.arena_theme.previewBg : '#1b2048'};">
            <div class="cs-arena-lines" aria-hidden="true">
              <div class="cs-arena-slots"><span></span><span></span><span></span></div>
            </div>
            <div class="cs-hero">
              <div class="cs-avatar-pedestal">
                <img class="bof-cos-avatar-sample cs-avatar" data-frame="${look.frame ? look.frame.styleId : 'default'}" src="${avatarSrc}" alt="">
              </div>
              <span class="bof-user-title-pill" style="--title-color:${look.title ? look.title.color : '#94a3b8'};">${look.title ? look.title.badgeText : ''}</span>
              <b class="cs-name">${playerName}</b>
            </div>
            <div class="cs-fan" aria-hidden="true">
              <img src="${look.card_back ? look.card_back.image : 'images/card-back.png'}" alt="">
              <img src="${look.card_back ? look.card_back.image : 'images/card-back.png'}" alt="">
              <img src="${look.card_back ? look.card_back.image : 'images/card-back.png'}" alt="">
            </div>
            ${trying.length ? `<div class="cs-try-banner"><span>กำลังลอง: <b>${trying.map(t => t.name).join(', ')}</b></span><div class="cs-try-actions">${tryingOwned.length ? '<button type="button" class="cs-try-equip">✨ สวมใส่เลย</button>' : ''}<button type="button" class="cs-try-reset">กลับชุดเดิม</button></div></div>` : ''}
          </div>
          <div class="cs-slots">
            ${slot('card_back', 'หลังการ์ด', look.card_back ? look.card_back.name : '-', `<img src="${look.card_back ? look.card_back.image : ''}" alt="">`)}
            ${slot('frame', 'กรอบโปรไฟล์', look.frame ? look.frame.name : '-', `<img class="bof-cos-eq-mini-avatar" data-frame="${look.frame ? look.frame.styleId : 'default'}" src="${avatarSrc}" alt="">`)}
            ${slot('title', 'ฉายา', `<span style="color:${look.title ? look.title.color : '#fde047'}">${look.title ? look.title.badgeText : '-'}</span>`, '<i class="cs-ico-title"></i>')}
            ${slot('arena_theme', 'สนามประลอง', look.arena_theme ? look.arena_theme.name : '-', `<span class="cs-swatch" style="background:${look.arena_theme ? look.arena_theme.previewBg : '#1e293b'}"></span>`)}
          </div>
        </section>

        <div class="fx-chips" role="radiogroup" aria-label="หมวดของตกแต่ง">${chipsHTML(COS_CATS, cosmeticFilterCat, 'data-cos-cat', counts)}</div>

        <div class="cs-grid">
          ${filteredItems.map(item => {
            const isOwned = !!economy.ownedCosmetics[item.id] || item.currency === 'free';
            const isEquipped = economy.equippedCosmetics[item.category] === item.id;
            const isTrying = cosmeticTry[item.category] === item.id;
            const canAfford = item.currency === 'coins'
              ? (economy.coins || 0) >= item.price
              : (item.currency === 'shards' ? (economy.shards || 0) >= item.price : true);
            const catMeta = COS_CATS.find(c => c.key === item.category) || COS_CATS[0];
            const catAccent = catMeta.c;
            const cur = item.currency === 'shards' ? SHARD_SVG : COIN_SVG;
            const action = isEquipped
              ? '<span class="cs-state is-eq">✓ สวมใส่อยู่</span>'
              : isOwned
                ? `<button type="button" class="cs-btn cs-btn-equip" data-equip-id="${item.id}">✨ สวมใส่</button>`
                : `<button type="button" class="cs-btn cs-btn-buy" data-buy-id="${item.id}" ${canAfford ? '' : 'disabled title="เหรียญไม่พอ"'}>แลก ${cur}${item.price.toLocaleString('th-TH')}</button>`;
            const statusPill = isEquipped
              ? '<span class="cs-state is-eq-pill">กำลังใช้</span>'
              : (isOwned ? '<span class="cs-state">มีแล้ว</span>' : '');
            return `
              <article class="cs-item ${isEquipped ? 'is-equipped' : ''} ${isOwned ? 'is-owned' : ''} ${isTrying ? 'is-trying' : ''}" data-cos-item="${item.id}" data-cat="${item.category}" style="--rc:${catAccent}">
                <button type="button" class="cs-preview" data-try-id="${item.id}" aria-label="ลอง ${item.name} บนเวที">
                  ${cosmeticPreviewHTML(item, avatarSrc)}
                  <span class="cs-try-hint">${isTrying ? '👁 กำลังลองบนเวที' : '👁 แตะเพื่อลอง'}</span>
                </button>
                <div class="cs-item-body">
                  <div class="cs-item-top">
                    <span class="cs-cat-pill">${catMeta.label}</span>
                    ${statusPill}
                  </div>
                  <h5>${item.name}</h5>
                  <p>${item.desc}</p>
                  ${action}
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </div>
    `;

    const rerender = (evt, detail) => {
      renderCosmeticsView(container);
      if (evt) container.dispatchEvent(new CustomEvent(evt, { bubbles: true, detail: detail || {} }));
    };
    const filterTo = cat => {
      if (cosmeticFilterCat === cat) return;
      cosmeticFilterCat = cat;
      rerender();
      container.dispatchEvent(new CustomEvent('fx:filter', { bubbles: true, detail: { grid: container.querySelector('.cs-grid') } }));
    };
    container.querySelectorAll('.cs-slot[data-cos-jump]').forEach(b => { b.onclick = () => filterTo(b.dataset.cosJump); });
    container.querySelectorAll('.fx-chip[data-cos-cat]').forEach(b => { b.onclick = () => filterTo(b.dataset.cosCat); });

    container.querySelectorAll('.cs-preview[data-try-id]').forEach(b => {
      b.onclick = () => {
        const item = getCosmeticItemById(b.dataset.tryId); if (!item) return;
        const same = cosmeticTry[item.category] === item.id || economy.equippedCosmetics[item.category] === item.id;
        if (same) delete cosmeticTry[item.category]; else cosmeticTry[item.category] = item.id;
        rerender('cos:try', { category: item.category });
      };
    });
    container.querySelector('.cs-try-reset')?.addEventListener('click', () => { cosmeticTry = {}; rerender('cos:try', {}); });
    container.querySelector('.cs-try-equip')?.addEventListener('click', () => {
      tryingOwned.forEach(t => {
        economy.equippedCosmetics[t.category] = t.id;
        delete cosmeticTry[t.category];
      });
      saveEconomy();
      if (window.BOF_AUDIO) window.BOF_AUDIO.playSpell();
      showShopToast(`✨ สวมใส่ ${tryingOwned.map(t => `"${t.name}"`).join(', ')} เรียบร้อยแล้ว!`);
      rerender('cos:equip', {});
    });

    container.querySelectorAll('.cs-btn[data-equip-id]').forEach(btn => {
      btn.onclick = () => {
        const item = getCosmeticItemById(btn.dataset.equipId);
        if (!item) return;
        economy.equippedCosmetics[item.category] = item.id;
        delete cosmeticTry[item.category];
        saveEconomy();
        if (window.BOF_AUDIO) window.BOF_AUDIO.playSpell();
        showShopToast(`✨ สวมใส่ "${item.name}" เรียบร้อยแล้ว!`);
        rerender('cos:equip', { id: item.id, category: item.category });
      };
    });

    container.querySelectorAll('.cs-btn[data-buy-id]').forEach(btn => {
      btn.onclick = () => {
        const item = getCosmeticItemById(btn.dataset.buyId);
        if (!item) return;
        if (item.currency === 'coins') {
          if ((economy.coins || 0) < item.price) {
            showShopToast('⚠️ เหรียญ Coins ไม่พอสำหรับแลกของตกแต่งชิ้นนี้!');
            return;
          }
          economy.coins -= item.price;
        } else if (item.currency === 'shards') {
          if ((economy.shards || 0) < item.price) {
            showShopToast('⚠️ เศษวิญญาณ Soul Shards ไม่พอสำหรับแลกของตกแต่งชิ้นนี้!');
            return;
          }
          economy.shards -= item.price;
        }
        economy.ownedCosmetics[item.id] = true;
        economy.equippedCosmetics[item.category] = item.id;
        delete cosmeticTry[item.category];
        saveEconomy();
        if (window.BOF_AUDIO) window.BOF_AUDIO.playSsr();
        showShopToast(`🎉 แลกซื้อและสวมใส่ "${item.name}" สำเร็จ!`);
        rerender('cos:equip', { id: item.id, category: item.category, bought: true });
      };
    });
  }

  /* ---------------- กรองคลังการ์ด & จัดเด็คตามการ์ดที่มีจริง (เฉพาะตอนล็อกอิน) ---------------- */
  function syncLobbyDecksForOwnership() {
    if (typeof CARD_DATABASE === 'undefined') return;
    const deckBtns = document.querySelectorAll('#lb-decks .lb-deck');
    deckBtns.forEach(btn => {
      btn.style.display = '';
    });
  }

  function hookCollectionAndDeckBuilder() {
    // คลังการ์ด (เมนู "คลังการ์ด") ย้ายไปอยู่ js/collection.js — แสดงทุกใบ ใบที่ยังไม่มีเป็นเงาล็อกไว้

    // ย่อรหัสเด็คให้สั้นที่สุด (~17 ตัวอักษร: B<ลีดเดอร์><n2><Base64url>) โดยยังรองรับ BOF2 / BOF1 เดิมทั้งหมด
    if (typeof window.encodeDeckCode === 'function' && typeof window.decodeDeckCode === 'function' && typeof CARD_DATABASE !== 'undefined') {
      const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
      const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
      const origEncode = window.encodeDeckCode;
      const origDecode = window.decodeDeckCode;

      const packBytes64 = bytes => {
        let out = '';
        for (let i = 0; i < bytes.length; i += 3) {
          const b0 = bytes[i], b1 = bytes[i + 1] ?? 0, b2 = bytes[i + 2] ?? 0;
          const n = (b0 << 16) | (b1 << 8) | b2;
          out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
          if (i + 1 < bytes.length) out += B64[(n >> 6) & 63];
          if (i + 2 < bytes.length) out += B64[n & 63];
        }
        return out;
      };

      const unpackBytes64 = str => {
        const bytes = [];
        for (let i = 0; i < str.length; i += 4) {
          const c0 = B64.indexOf(str[i]), c1 = B64.indexOf(str[i + 1]);
          const c2 = i + 2 < str.length ? B64.indexOf(str[i + 2]) : -1;
          const c3 = i + 3 < str.length ? B64.indexOf(str[i + 3]) : -1;
          if (c0 < 0 || c1 < 0 || (i + 2 < str.length && c2 < 0) || (i + 3 < str.length && c3 < 0)) return null;
          const n = (c0 << 18) | (c1 << 12) | ((c2 >= 0 ? c2 : 0) << 6) | (c3 >= 0 ? c3 : 0);
          bytes.push((n >> 16) & 255);
          if (c2 >= 0) bytes.push((n >> 8) & 255);
          if (c3 >= 0) bytes.push(n & 255);
        }
        return bytes;
      };

      window.encodeDeckCode = function (cfg) {
        if (!cfg || !cfg.leaderId || !Array.isArray(cfg.mainDeck)) return origEncode(cfg);
        const leaders = CARD_DATABASE.filter(c => c.type === 'Leader');
        const pool = CARD_DATABASE.filter(c => c.type !== 'Leader');
        const lIdx = leaders.findIndex(c => c.id === cfg.leaderId);
        if (lIdx < 0 || lIdx >= 64) return origEncode(cfg);

        const counts = {};
        cfg.mainDeck.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
        const twos = [], ones = [];
        for (const [id, n] of Object.entries(counts)) {
          const cIdx = pool.findIndex(c => c.id === id);
          if (cIdx < 0 || cIdx >= 256) return origEncode(cfg);
          for (let k = 0; k < Math.floor(n / 2); k++) twos.push(cIdx);
          if (n % 2 === 1) ones.push(cIdx);
        }
        if (twos.length >= 64) return origEncode(cfg);
        return `B${B64[lIdx]}${B64[twos.length]}${packBytes64([...twos, ...ones])}`;
      };

      window.decodeDeckCode = function (rawCode) {
        const code = String(rawCode || '').trim();
        if (!/^BOF[12]-/i.test(code)) {
          const m3 = /^B([A-Za-z0-9\-_])([A-Za-z0-9\-_])([A-Za-z0-9\-_]+)$/.exec(code);
          if (m3) {
            const leaders = CARD_DATABASE.filter(c => c.type === 'Leader');
            const pool = CARD_DATABASE.filter(c => c.type !== 'Leader');
            const leader = leaders[B64.indexOf(m3[1])];
            const n2 = B64.indexOf(m3[2]);
            const bytes = unpackBytes64(m3[3]);
            if (!leader || n2 < 0 || !bytes || n2 > bytes.length) {
              throw new Error('รหัสเด็คไม่ถูกต้อง');
            }
            const cardCounts = {};
            bytes.forEach((cIdx, idx) => {
              const card = pool[cIdx];
              if (!card) throw new Error('รหัสเด็คไม่ถูกต้อง (ไม่พบการ์ดในฐานข้อมูล)');
              cardCounts[card.id] = (cardCounts[card.id] || 0) + (idx < n2 ? 2 : 1);
            });
            const pairs = Object.entries(cardCounts).map(([id, cnt]) => `${id}.${cnt}`);
            return origDecode(`BOF1-${leader.id}-${pairs.join('_')}`);
          }
        }

        const m = /^BOF2-([0-9A-Za-z])-([0-9A-Za-z]+)$/i.exec(code);
        if (!m) return origDecode(rawCode);

        const leaders = CARD_DATABASE.filter(c => c.type === 'Leader');
        const pool = CARD_DATABASE.filter(c => c.type !== 'Leader');
        const lIdx = B62.indexOf(m[1]);
        const leader = lIdx >= 0 ? leaders[lIdx] : null;
        if (!leader) throw new Error('รหัสเด็คไม่ถูกต้อง (ไม่พบลีดเดอร์)');

        const body = m[2];
        if (body.length % 2 !== 0) throw new Error('รหัสเด็ค BOF2 ไม่สมบูรณ์');
        const pairs = [];
        for (let i = 0; i < body.length; i += 2) {
          const hi = B62.indexOf(body[i]);
          const lo = B62.indexOf(body[i + 1]);
          if (hi < 0 || lo < 0) throw new Error('รหัสเด็ค BOF2 มีอักขระไม่ถูกต้อง');
          const val = hi * 62 + lo;
          const cIdx = Math.floor(val / 4);
          const cnt = (val % 4) + 1;
          const card = pool[cIdx];
          if (!card) throw new Error('รหัสเด็คไม่ถูกต้อง (ไม่พบการ์ดในฐานข้อมูล)');
          pairs.push(`${card.id}.${cnt}`);
        }
        return origDecode(`BOF1-${leader.id}-${pairs.join('_')}`);
      };
    }

    if (typeof window.renderDeckBuilder === 'function') {
      const origRenderDeckBuilder = window.renderDeckBuilder;
      window.renderDeckBuilder = function () {
        const res = origRenderDeckBuilder.apply(this, arguments);

        // แปลง <select id="select-builder-deck-slot"> เป็น Dropdown สวยๆ แบบเดียวกับตัวกรอง
        const slotSelect = document.getElementById('select-builder-deck-slot');
        if (slotSelect && slotSelect.parentElement && !slotSelect.parentElement.querySelector('.deck-slot-fx-select')) {
          slotSelect.hidden = true;
          const opts = [...slotSelect.options];
          const curOpt = opts.find(o => o.selected) || opts[0];
          const wrap = document.createElement('div');
          wrap.className = 'fx-select deck-slot-fx-select';
          wrap.style.setProperty('--chip-c', '#38bdf8');
          wrap.innerHTML = `
            <button type="button" class="fx-select-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="เลือกสล็อตเด็ค">
              <span class="fx-select-val">${curOpt ? curOpt.textContent : ''}</span>
              <svg class="fx-select-chev" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="fx-select-menu fx-select-menu-sm" role="listbox" aria-label="สล็อตเด็ค" hidden>
              ${opts.map(o => `<button type="button" class="fx-select-opt${o.selected ? ' active' : ''}" role="option" aria-selected="${o.selected}" data-slot-idx="${o.value}">${o.textContent}</button>`).join('')}
            </div>`;
          slotSelect.insertAdjacentElement('afterend', wrap);
          const sBtn = wrap.querySelector('.fx-select-btn');
          const sMenu = wrap.querySelector('.fx-select-menu');
          const closeSlot = () => { wrap.classList.remove('is-open'); sBtn.setAttribute('aria-expanded', 'false'); sMenu.hidden = true; };
          sBtn.addEventListener('click', e => {
            e.stopPropagation();
            const opening = sMenu.hidden;
            sMenu.hidden = !opening;
            wrap.classList.toggle('is-open', opening);
            sBtn.setAttribute('aria-expanded', String(opening));
          });
          sMenu.addEventListener('click', e => {
            const opt = e.target.closest('[data-slot-idx]');
            if (!opt) return;
            closeSlot();
            if (slotSelect.value !== opt.dataset.slotIdx) {
              slotSelect.value = opt.dataset.slotIdx;
              if (typeof slotSelect.onchange === 'function') slotSelect.onchange();
            }
          });
          const onDoc = e => { if (!wrap.isConnected) { document.removeEventListener('click', onDoc); return; } if (!wrap.contains(e.target)) closeSlot(); };
          const onKey = e => { if (!wrap.isConnected) { document.removeEventListener('keydown', onKey); return; } if (e.key === 'Escape' && !sMenu.hidden) { e.stopPropagation(); closeSlot(); sBtn.focus(); } };
          document.addEventListener('click', onDoc);
          document.addEventListener('keydown', onKey);
        }

        // ซิงค์ปุ่ม Dropdown ตัวกรองจัดเด็ค (หมวดหมู่, สถานะ — ประเภทเป็นปุ่มกดตรงแล้ว)
        const dbDropdowns = [
          { rowId: 'deck-filter-themes-row', optSel: '.deck-theme-btn', colorOf: el => (el.dataset.theme === 'MATCH_LEADER' ? '#eab308' : '#38bdf8') },
          { rowId: 'deck-filter-status-group', optSel: '.deck-sub-pill', colorOf: el => (el.dataset.status === 'IN_DECK' ? '#10b981' : '#38bdf8') }
        ];
        dbDropdowns.forEach(({ rowId, optSel, colorOf }) => {
          const row = document.getElementById(rowId);
          const btn = row?.querySelector('.fx-select-btn');
          const val = row?.querySelector('.fx-select-val');
          const menu = row?.querySelector('.fx-select-menu');
          if (!row || !btn || !val || !menu) return;
          const activeOpt = menu.querySelector(`${optSel}.active`);
          if (activeOpt) {
            val.textContent = activeOpt.textContent.replace(/\s+/g, ' ').trim();
            row.style.setProperty('--chip-c', colorOf(activeOpt));
          }
          if (!row.dataset.dropdownBound) {
            row.dataset.dropdownBound = '1';
            const closeMenu = () => {
              row.classList.remove('is-open');
              btn.setAttribute('aria-expanded', 'false');
              menu.hidden = true;
            };
            btn.addEventListener('click', e => {
              e.stopPropagation();
              const opening = menu.hidden;
              dbDropdowns.forEach(d => {
                if (d.rowId === rowId) return;
                const other = document.getElementById(d.rowId);
                const ob = other?.querySelector('.fx-select-btn');
                const om = other?.querySelector('.fx-select-menu');
                if (other && ob && om) { other.classList.remove('is-open'); ob.setAttribute('aria-expanded', 'false'); om.hidden = true; }
              });
              menu.hidden = !opening;
              row.classList.toggle('is-open', opening);
              btn.setAttribute('aria-expanded', String(opening));
            });
            menu.addEventListener('click', e => {
              if (e.target.closest(optSel)) closeMenu();
            });
            document.addEventListener('click', e => {
              if (!row.contains(e.target)) closeMenu();
            });
            document.addEventListener('keydown', e => {
              if (e.key === 'Escape' && !menu.hidden) { e.stopPropagation(); closeMenu(); btn.focus(); }
            });
          }
        });

        if (!isLoggedInUser()) return res;

        economy = loadEconomy();
        const leaderContainer = document.getElementById('leader-pool-list');
        const mainContainer = document.getElementById('main-pool-list');
        if (!leaderContainer || !mainContainer) return res;

        const leaderItems = Array.from(leaderContainer.children);
        leaderItems.forEach(item => {
          const leaderId = item.dataset.cardId;
          const leader = CARD_DATABASE.find(c => c.id === leaderId && c.type === 'Leader');
          if (!leader) return;
          item.style.display = '';
        });

        const mainItems = Array.from(mainContainer.children);
        mainItems.forEach(item => {
          const cardId = item.dataset.cardId;
          const card = CARD_DATABASE.find(c => c.id === cardId);
          if (!card) return;
          item.style.display = '';
          const ruleMax = typeof getCardMaxCopies === 'function' ? getCardMaxCopies(card) : 2;
          const ownedCount = Number(economy.ownedCards[card.id] || 0);
          const countInDeck = currentDeckConfig.mainDeck.filter(id => id === card.id).length;

          const badge = item.querySelector('.count-badge');
          if (badge) {
            badge.className = `count-badge ${countInDeck >= ruleMax ? 'maxed' : ''}`;
            badge.textContent = `${countInDeck}/${ruleMax}`;
            badge.title = `ใส่ในเด็ค ${countInDeck}/${ruleMax} ใบ (มีในคลัง ${ownedCount} ใบ)`;
          }

          const cardEl = item.querySelector('.card');
          if (cardEl) {
            cardEl.dataset.allowedMax = String(ruleMax);
          }
        });

        return res;
      };
    }
  }

  function bindShopEvents() {
    const dialog = document.getElementById('bof-shop-dialog');
    if (!dialog) return;

    const openShop = () => {
      economy = loadEconomy();
      renderShopContent();
      dialog.showModal();
    };

    document.getElementById('lb-coin-pill')?.addEventListener('click', openShop);
    document.getElementById('nav-shop')?.addEventListener('click', e => {
      e.preventDefault();
      openShop();
    });

    document.getElementById('bof-shop-close')?.addEventListener('click', () => dialog.close());

    // ช่องใส่โค้ดซ่อนไว้จนกดปุ่ม "ใส่โค้ด" (ไม่ค่อยได้ใช้ จึงไม่ให้กินที่หัวร้าน)
    const codeToggle = document.getElementById('bof-shop-code-toggle');
    const codeBox = document.getElementById('bof-shop-code-box');
    codeToggle?.addEventListener('click', () => {
      const open = codeBox.hidden;
      codeBox.hidden = !open;
      codeToggle.setAttribute('aria-expanded', String(open));
      if (open) document.getElementById('bof-shop-code-input')?.focus();
      codeBox.dispatchEvent(new CustomEvent('shop:code', { bubbles: true, detail: { open } }));
    });

    // ระบบช่องกรอกโค้ดรับเหรียญ (โค้ด "10000" รับ 10,000 เหรียญ)
    const redeemShopCode = () => {
      const codeInput = document.getElementById('bof-shop-code-input');
      if (!codeInput) return;
      const code = codeInput.value.trim();
      if (!code) {
        showShopToast('⚠️ กรุณากรอกโค้ดก่อนกดใช้โค้ด');
        return;
      }
      if (code === '10000') {
        economy.coins += 10000;
        saveEconomy();
        renderShopContent();
        codeInput.value = '';
        showShopToast('🎉 ใช้โค้ด "10000" สำเร็จ! ได้รับ +10,000 🪙 เหรียญ!');
      } else {
        showShopToast('❌ โค้ดไม่ถูกต้อง! กรุณาตรวจสอบโค้ดอีกครั้ง');
      }
    };

    document.getElementById('bof-shop-code-btn')?.addEventListener('click', redeemShopCode);
    document.getElementById('bof-shop-code-input')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        redeemShopCode();
      }
    });

    // ปุ่มพลิกการ์ดทั้งหมดพร้อมกัน
    document.getElementById('bof-reveal-flip-all')?.addEventListener('click', flipAllRevealCards);

    const hideRevealStage = () => {
      RevealTrail.clear();
      clearTimeout(revealComboHideTimer);
      document.getElementById('bof-reveal-combo')?.classList.remove('is-show');
      const st = document.getElementById('bof-reveal-stage');
      if (st) {
        st.classList.remove('is-open');
        st.style.display = 'none';
      }
    };

    document.getElementById('bof-reveal-reopen')?.addEventListener('click', () => {
      if (!lastRevealPackMeta) return;
      const { packId, packCount } = lastRevealPackMeta;
      hideRevealStage();
      openFactionPack(packId, packCount);
    });

    document.getElementById('bof-reveal-hide')?.addEventListener('click', hideRevealStage);
    document.getElementById('bof-reveal-stage')?.addEventListener('click', e => {
      if (e.target.id === 'bof-reveal-stage') hideRevealStage();
    });

    // แจกเหรียญ Coins อัตโนมัติหลังจบเกม (ชนะรับตามระดับความยาก AI: ง่าย +250, ปกติ +300, โหด +400 | แพ้ +100 🪙)
    if (typeof window.showEndMatchModal === 'function') {
      const origEnd = window.showEndMatchModal;
      window.showEndMatchModal = function (title, desc) {
        const isWin = String(title).includes('ชนะ');
        let reward = 100;
        if (isWin) {
          const diff = (typeof aiConfig !== 'undefined' && aiConfig && aiConfig.difficulty) ? aiConfig.difficulty : 'NORMAL';
          const isPvP = typeof pvpState !== 'undefined' && pvpState && pvpState.isMultiplayer;
          if (isPvP) reward = 350;
          else if (diff === 'HARD') reward = 400;
          else if (diff === 'EASY') reward = 250;
          else reward = 300;
        }
        economy = loadEconomy();
        economy.coins = (economy.coins || 0) + reward;
        bumpProgress('duelsCompleted');
        if (isWin) bumpProgress('duelsWon');
        saveEconomy();
        const extraDesc = `${desc || ''} (ได้รับรางวัลแมตช์ +${reward} 🪙 Coins!)`;
        return origEnd.call(this, title, extraDesc);
      };
    }
  }

  function openCraftForCard(card) {
    const dialog = document.getElementById('bof-shop-dialog');
    if (!dialog) return;
    economy = loadEconomy();
    activeShopTab = 'craft';
    if (card) {
      const dk = deckOfCard(card);
      craftFilterTribe = (dk && dk.key) ? dk.key : 'ALL';
      craftFilterRarity = card.rarity || 'ALL';
    }
    renderShopContent();
    if (!dialog.open) dialog.showModal();
    if (card && card.id) {
      requestAnimationFrame(() => {
        const tile = dialog.querySelector(`[data-craft-tile="${card.id}"]`);
        if (tile) {
          tile.scrollIntoView({ behavior: 'smooth', block: 'center' });
          tile.classList.add('is-crafted');
          setTimeout(() => tile.classList.remove('is-crafted'), 1100);
        }
      });
    }
  }

  window.BOFShop = {
    getEconomy: () => economy,
    save: saveEconomy,
    ensureProgress: () => ensureProgress(),
    msToDailyReset,
    msToWeeklyReset,
    COIN_SVG,
    SHARD_SVG,
    applyEquippedCosmetics,
    openCraft: openCraftForCard,
    reloadFromProfile: () => {
      economy = loadEconomy();
      updateCoinDisplays();
      syncLobbyDecksForOwnership();
      applyEquippedCosmetics();
      document.dispatchEvent(new CustomEvent('bof:economy'));
    }
  };

  bindShopEvents();
  hookCollectionAndDeckBuilder();
  updateCoinDisplays();
  syncLobbyDecksForOwnership();
  applyEquippedCosmetics();
})();
