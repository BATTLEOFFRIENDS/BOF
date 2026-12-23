/* ============================================================================
   BOF LETHAL PUZZLES (โหมดโจทย์ปิดเกมใน 1 เทิร์น — 9 โจทย์ ครบทั้ง 9 เด็ค)
   - ไม่แก้กฎการ์ดใน js/cards/*.js หรือกติกาหลักใน js/game.js
   - ใช้เอนจินสนามจริง (gameState + renderGame) พร้อมห่อ startAITurn / showEndMatchModal / returnToLobbyScreen
   - เก็บความคืบหน้าแยกตามบัญชี/Guest ใน localStorage + แจกเหรียญและชาร์ดเมื่อเคลียร์ครั้งแรกผ่าน BOFShop
   ============================================================================ */
(function () {
  const STORAGE_PREFIX = 'bof_puzzles_v1_';
  const GRAND_REWARD = { coins: 1000, shards: 300 };

  const DIFF_META = {
    EASY:   { label: 'ง่าย',  stars: '★☆☆', cls: 'is-easy' },
    NORMAL: { label: 'กลาง', stars: '★★☆', cls: 'is-normal' },
    HARD:   { label: 'ยาก',  stars: '★★★', cls: 'is-hard' }
  };

  const SAFE_AI_DECK = ['M01', 'M02', 'M05', 'M06', 'DN02', 'DN04'];

  const PUZZLES = [
    {
      id: 'pz_jit_duo',
      num: 1,
      leaderId: 'L01',
      aiLeaderId: 'L04',
      difficulty: 'EASY',
      accent: '#ff8a3d',
      deckLabel: 'เด็คจิต',
      title: 'ระเบิดทางให้คู่หูฮีโร่',
      goalText: 'ปิดเกม AI (2 HP) ภายในเทิร์นนี้',
      summary: 'AI ตั้งปราการไทรเซราทอปส์ไว้ 2 ตัว — ใช้สกิลคู่หูจากนรกและเวทมนตร์เคลียร์ทางก่อนบุก!',
      coins: 200,
      shards: 30,
      hints: [
        'ไทรเซราทอปส์เมื่อรับการโจมตี (Intercept) จะได้พลัง +2 เป็น 4 — อย่าเพิ่งสั่งตีตรงๆ ให้เคลียร์ทั้ง 2 ตัวด้วยสกิลใน Main Phase ก่อน',
        'เปิดนรกดูสิ! มี "บาคุจิต" รออยู่ — คลิก "โทโดโรจิต" บนสนามเลือกข้อ 2 เพื่อดึงบาคุจิตขึ้นมือ',
        'เฉลย: กดสกิลโทโดโรจิตดึงบาคุจิต → ลงบาคุจิตทำลายไทรเซราทอปส์ตัวที่ 1 → ร่าย "โอ้ยใครเหยียบตีน!!!" ทิ้งฮออ์กส์ฟีมทำลายตัวที่ 2 → เข้า Battle Phase สั่งทั้ง 2 ตัวตี Leader AI!'
      ],
      setup(p, ai, make) {
        p.leader.hp = 3;
        p.board = [make('M02'), null, null];
        p.hand = [make('S01'), make('M06')];
        p.graveyard = [make('M01')];
        p.deck = [make('M05'), make('M06'), make('M02')];
        ai.leader.hp = 2;
        ai.board = [make('DN03'), make('DN03'), null];
        ai.hand = [];
        ai.deck = [make('DN02'), make('DN04'), make('DN05'), make('DN01')];
      }
    },
    {
      id: 'pz_rangdao_danheng',
      num: 2,
      leaderId: 'L08',
      aiLeaderId: 'L01',
      difficulty: 'EASY',
      accent: '#4fa3e3',
      deckLabel: 'เด็ครางดาว',
      title: 'ฮิเมโกะ & ดันเหิง สายฟ้าตีเบิ้ล!',
      goalText: 'ปิดเกม AI (2 HP) ภายในเทิร์นนี้',
      summary: 'AI มีตัวตั้งรับเต็ม 3 ช่อง — จุดชนวนทิ้ง SUNDAY ดึง DAN HENG คืนสนามแล้วตีเก็บตัวสุดท้ายเพื่อลุก Stand!',
      coins: 200,
      shards: 30,
      hints: [
        'ดูสกิลของ SUNDAY เมื่อถูกทิ้ง และดูนรกของเรา — มี "DAN HENG" ที่ลงสนามทำลายได้ 1 ใบ และตีทำลายศัตรูแล้วลุก Stand ได้!',
        'ใช้สกิล HIMEKO ทิ้ง SUNDAY ทำลายศัตรู 1 ใบ → SUNDAY ดึง DAN HENG ขึ้นมือ → ลง DAN HENG ทำลายใบที่ 2 → ร่าย ASTRAL EXPRESS บัฟพลัง!',
        'เฉลย: เข้า Battle Phase ให้ DAN HENG (พลัง 4) โจมตีทำลายยูนิต AI ตัวสุดท้ายก่อนเพื่อลุก Stand ขึ้นมา แล้วสั่งทั้ง DAN HENG และ HIMEKO ตี Leader AI ปิดเกม!'
      ],
      setup(p, ai, make) {
        p.leader.hp = 3;
        p.board = [make('RD05'), null, null];
        p.hand = [make('RD07'), make('RD09')];
        p.graveyard = [make('RD03')];
        p.deck = [make('RD01'), make('RD02'), make('RD06')];
        ai.leader.hp = 2;
        ai.board = [make('M02'), make('M05'), make('M06')];
        ai.hand = [];
        ai.deck = [make('M01'), make('M02'), make('M05'), make('M06')];
      }
    },
    {
      id: 'pz_dino_hybrid',
      num: 3,
      leaderId: 'L04',
      aiLeaderId: 'L01',
      difficulty: 'EASY',
      accent: '#3fd6b4',
      deckLabel: 'เด็คไดโน',
      title: 'ไฮบริดล่าเหยื่อแล้วสแตร์น!',
      goalText: 'ปิดเกม AI (2 HP) ภายในเทิร์นนี้',
      summary: 'บาคุจิตของ AI มีพลังถึง 4 — เลือกวัตถุดิบผสานร่างอินโดมินัสให้ถูกโซน เพื่อให้มีตัวบัฟพลังทะลุ 4!',
      coins: 220,
      shards: 35,
      hints: [
        'อินโดมินัสเร็กซ์มีพลังตั้งต้น 3 แต่บาคุจิตฝั่ง AI พลัง 4 (เพราะมีโทโดโรจิตอยู่ข้างๆ) — เราต้องเก็บ "เวโลซิแรปเตอร์" บนสนามไว้บัฟพลัง +2!',
        'ตอนกดใช้ "อินโดมินัสเร็กซ์" บนมือ ให้เลือกส่งวัตถุดิบ "ทีเร็กซ์" และ "เวโลซิแรปเตอร์" ที่อยู่ในนรก (Drop) แทนตัวบนสนาม!',
        'เฉลย: ผสานร่างอินโดมินัสจากนรก → คลิกเวโลซิแรปเตอร์บนสนาม Rest บัฟอินโดมินัส (+2 เป็น 5) → Battle Phase สั่งอินโดมินัสตีบาคุจิตแล้วลุก Stand → สั่งอินโดมินัส + พเทอราโนดอน ตี Leader AI!'
      ],
      setup(p, ai, make) {
        p.leader.hp = 3;
        p.board = [make('DN02'), make('DN04'), null];
        p.hand = [make('DN06')];
        p.graveyard = [make('DN01'), make('DN02')];
        p.deck = [make('DN03'), make('DN05'), make('DN04')];
        ai.leader.hp = 2;
        const m02 = make('M02');
        m02.state = 'Rest';
        ai.board = [make('M01'), m02, null];
        ai.hand = [];
        ai.deck = [make('M01'), make('M02'), make('M05'), make('M06')];
      }
    },
    {
      id: 'pz_oat_unblockable',
      num: 4,
      leaderId: 'L06',
      aiLeaderId: 'L04',
      difficulty: 'NORMAL',
      accent: '#ff7ac8',
      deckLabel: 'เด็คโอ๊ต',
      title: 'เร็วขึ้นอีก! ทะลวงด่านห้ามกัน',
      goalText: 'ปิดเกม AI (1 HP) ภายในเทิร์นนี้',
      summary: 'AI ตั้งกำแพงเต็ม 3 ช่อง (ไทรเซราทอปส์ ×2 + โทโดโรจิต) เจาะด้วยกำลังไม่ไหว — หาทางตีทะลุห้ามป้องกัน!',
      coins: 280,
      shards: 45,
      hints: [
        'เราตีฝ่าตัวกัน 3 ตัวไม่ได้ แต่เด็คโอ๊ตมีเวทรีแอค "เร็วขึ้นอีก!!!!!!" ที่ทำให้ "ไอแบงค์บ้าเกม" โจมตีแบบห้ามอีกฝ่ายป้องกัน (Intercept)!',
        'ลง "ไอเหนือผู้มีคลิปแปลก" เปิด 3 ใบบนสุดหยิบ "เร็วขึ้นอีก!!!!!!" ขึ้นมือ แล้วร่าย "สงครามความบ้า" ดึง "ไอแบงค์บ้าเกม" จากนรกขึ้นมือ',
        'เฉลย: ลงไอเหนือหยิบ "เร็วขึ้นอีก!!!!!!" → ร่าย "สงครามความบ้า" ดึงไอแบงค์ → ลงไอแบงค์ → เข้า Battle Phase สั่งไอแบงค์ตี Leader AI แล้วกดยืนยันร่าย "เร็วขึ้นอีก!!!!!!" ปิดเกม!'
      ],
      setup(p, ai, make) {
        p.leader.hp = 2;
        p.board = [null, null, null];
        p.hand = [make('OM05'), make('OS02')];
        p.graveyard = [make('OM02'), make('OM01')];
        p.deck = [make('OM06'), make('OM07'), make('OM03'), make('OM04'), make('OS03')];
        ai.leader.hp = 1;
        ai.board = [make('DN03'), make('DN03'), make('M02')];
        ai.hand = [];
        ai.deck = [make('DN02'), make('DN04'), make('DN05'), make('DN01')];
      }
    },
    {
      id: 'pz_madoka_homura',
      num: 5,
      leaderId: 'L07',
      aiLeaderId: 'L06',
      difficulty: 'NORMAL',
      accent: '#f472b6',
      deckLabel: 'เด็คมาโดกะ',
      title: 'จู่โจมฉับพลัน อาคุมะ โฮมุระ!',
      goalText: 'ปิดเกม AI (3 HP) ภายในเทิร์นนี้',
      summary: 'AI เหลือ 3 HP และมีตัวกัน 2 ตัว — วางลำดับทำลายตัวขวางและนับจำนวนครั้งโจมตีเพื่อปลดล็อก อาคุมะ โฮมุระ ใน Battle Phase!',
      coins: 280,
      shards: 45,
      hints: [
        'อาคุมะ โฮมุระ สั่งใช้งานจากบนมือได้กลาง Battle Phase เมื่อเราโจมตีไปแล้ว 2–3 ครั้ง (จะช่วยเพิ่มรอบโจมตีอีก 1 ครั้ง + ทำลายยูนิตศัตรู 1 ใบ)',
        'ลง "มิกิ ซายากะ" ใน Main Phase ทำลายตัวกันของ AI ไปก่อน 1 ตัว เพื่อให้เหลือตัวกันแค่ 1 ตัว',
        'เฉลย: ลงซายากะทำลายศัตรู 1 ตัว → Battle Phase ให้เคียวโกะตีล่อตัวกัน AI ให้ Rest (ครั้งที่ 1) → สั่งมาโดกะและซายากะตี Leader AI (ครั้งที่ 2-3, เหลือ 1 HP) → คลิกอาคุมะ โฮมุระ บนมือสังเวยตัวที่ Rest แล้วตีปิดเกม!'
      ],
      setup(p, ai, make) {
        p.leader.hp = 2;
        p.board = [make('MD05'), make('MD03'), null];
        p.hand = [make('MD02'), make('MD08')];
        p.graveyard = [make('MD01'), make('MD06')];
        p.deck = [make('MD04'), make('MD07'), make('MD01')];
        ai.leader.hp = 3;
        ai.board = [make('OM07'), make('OM04'), null];
        ai.hand = [];
        ai.deck = [make('OM01'), make('OM02'), make('OM03'), make('OM06')];
      }
    },
    {
      id: 'pz_nuea_juti',
      num: 6,
      leaderId: 'L02',
      aiLeaderId: 'L03',
      difficulty: 'NORMAL',
      accent: '#9fd36b',
      deckLabel: 'เด็คเหนือ',
      title: 'จุติครบ 3 ทหาร ระเบิดปูพรม!',
      goalText: 'ปิดเกม AI (3 HP) ภายในเทิร์นนี้',
      summary: 'สนามเราว่างเปล่า แต่ AI เหลือ 3 HP และมีโซเนบุเฝ้าอยู่ — เรียงลำดับลงทหารเพื่อจุดชนวน "จุติ" ให้ครบ 3 ทหารในเทิร์นเดียว!',
      coins: 300,
      shards: 50,
      hints: [
        'ดูสกิล "ทหารหลวงเหนือ": ถ้าอัญเชิญจุติ (ทิ้งไพร่ชาวนาเหนือ) ขณะที่มี "ทหารเกณฑ์เหนือ" อยู่บนสนาม จะเรียกทหารจากนรก ("ทหารพรานเหนือ") ลงมาฟรี!',
        'ต้องลง "ทหารเกณฑ์เหนือ" ก่อน แล้วค่อยกดสกิลจุติของ "ทหารหลวงเหนือ" (อย่าทิ้งไพร่ชาวนาเหนือก่อนล่ะ!) เพื่อให้ได้ครบ 3 ทหาร',
        'เฉลย: ลงทหารเกณฑ์เหนือ → คลิกทหารหลวงเหนือบนมือเลือกจุติ (ทิ้งไพร่ชาวนาเหนือ) → ชุบทหารพรานเหนือจากนรก → ร่าย "ระเบิดปูพรม" ทำลายโซเนบุ → เข้า Battle Phase สั่ง 3 ทหารตี Leader AI 3 ที!'
      ],
      setup(p, ai, make) {
        p.leader.hp = 3;
        p.board = [null, null, null];
        p.hand = [make('NM04'), make('NM02'), make('NM01'), make('NS03')];
        p.graveyard = [make('NM03')];
        p.deck = [make('NM01'), make('NM05'), make('NM04')];
        ai.leader.hp = 3;
        ai.board = [make('DM06'), null, null];
        ai.hand = [];
        ai.deck = [make('DM01'), make('DM02'), make('DM04'), make('DM05')];
      }
    },
    {
      id: 'pz_doom_emi',
      num: 7,
      leaderId: 'L03',
      aiLeaderId: 'L05',
      difficulty: 'HARD',
      accent: '#b892ff',
      deckLabel: 'เด็ควันสิ้นโลก',
      title: 'วิวัฒน์อนาคต & เอมิตีเบิ้ล!',
      goalText: 'ปิดเกม AI (2 HP) ภายในเทิร์นนี้',
      summary: 'AI ตั้งซาตาน (พลัง 3) + เบลเซบับ (พลัง 2) — กดพลังศัตรูทั้งแผง เติมมือให้ครบ 3 ใบ แล้วให้เอมิลุก Stand ตีเบิ้ลปิดเกม!',
      coins: 350,
      shards: 60,
      hints: [
        'เอมิ (เมื่อมีเดบิรุนบนสนาม) สามารถทิ้งการ์ดบนมือ 3 ใบหลังโจมตีเพื่อลุก Stand ตีอีกรอบได้ — แต่ตอนนี้มือเรายังไม่พอทิ้งหลังใช้การ์ด!',
        'เช็กนรกเรามี 5 ใบแล้ว! ร่าย "เบิกเนตรแห่งแสง" จะได้จั่ว 2 ใบ + บัฟพลัง และใช้ร่างอนาคต "ยอดนักดาบ แอชชี่ล่า" กดพลังศัตรูทั้งแผง -1',
        'เฉลย: วิวัฒน์ "ยอดนักดาบ แอชชี่ล่า" (ซาตานเหลือ P2, เบลเซบับเหลือ P1) → ร่าย "เบิกเนตรแห่งแสง" (จั่ว 2 มือครบ 3 ใบ + บัฟเอมิ/เดบิรุน) → Battle Phase เคลียร์ศัตรู 2 ตัวด้วยแอชชี่ล่า & เดบิรุน → เอมิตี Leader → คลิกเอมิทิ้งมือ 3 ใบลุก Stand ตีปิดเกม!'
      ],
      setup(p, ai, make) {
        p.leader.hp = 2;
        p.board = [make('DM04'), make('DM08'), make('DM07')];
        p.hand = [make('DS01'), make('DM13'), make('DM01')];
        p.graveyard = [make('DM03'), make('DM05'), make('DM06'), make('DM09'), make('DM10')];
        p.deck = [make('DM02'), make('DM05'), make('DM06'), make('DM01')];
        ai.leader.hp = 2;
        ai.board = [make('DMM04'), make('DMM06'), null];
        ai.hand = [];
        ai.deck = [make('DMM01'), make('DMM02'), make('DMM03'), make('DMM05')];
      }
    },
    {
      id: 'pz_demon_void',
      num: 8,
      leaderId: 'L05',
      aiLeaderId: 'L02',
      difficulty: 'HARD',
      accent: '#ff5d73',
      deckLabel: 'เด็คปีศาจ',
      title: 'ประตูมิติมืด 15 ใบ ชนะทันที!',
      goalText: 'ชนะด้วย "ดินแดนปีศาจ" (มิติมืดรวม 15 ใบ) ในเทิร์นนี้',
      summary: 'AI เลือดเต็ม 6 HP ตีตายไม่ได้แน่ — สังเกตจำนวนการ์ดในมิติมืดทั้ง 2 ฝั่ง (ตอนนี้ 12/15 ใบ) และหาทางปิดเกมด้วยเงื่อนไขพิเศษ!',
      coins: 350,
      shards: 60,
      hints: [
        'ในมิติมืดเรามี "ดินแดนปีศาจ" (ครบ 15 ใบรวม 2 ฝั่ง = ชนะเกมทันที!) ตอนนี้มี 12 ใบแล้ว ขาดอีกแค่ 3 ใบ!',
        'ลง "แอสโมดิวส์" เปิดท็อป 3 ใบส่ง "สัญญาปีศาจ" เข้ามิติมืด (+1 ใบเป็น 13/15 และบัฟปีศาจทุกตัว +1 พลังให้เบลเฟกอร์เป็นพลัง 3!)',
        'เฉลย: ลงแอสโมดิวส์ → เลือกส่ง "สัญญาปีศาจ" เข้ามิติมืด → เข้า Battle Phase สั่งเบลเฟกอร์ (พลัง 3) โจมตีชนะทหารหลวงเหนือ (พลัง 2) หรือ Leader → เบลเฟกอร์ดูดกอง 2 ฝั่งเข้ามิติมืดอีก 2 ใบ ครบ 15 ใบชนะทันที!'
      ],
      setup(p, ai, make) {
        p.leader.hp = 2;
        p.board = [make('DMM07'), null, null];
        p.hand = [make('DMM05')];
        p.darkDimension = [
          make('DMS03'), make('DMM01'), make('DMM02'), make('DMM03'),
          make('DMM04'), make('DMM06'), make('DMS02'), make('DMM01')
        ];
        p.deck = [make('DMM02'), make('DMM03'), make('DMM01'), make('DMS02'), make('DMS01')];
        ai.leader.hp = 6;
        ai.board = [make('NM02'), null, null];
        ai.hand = [];
        ai.darkDimension = [make('NM01'), make('NM02'), make('NM03'), make('NM04')];
        ai.deck = [make('NM01'), make('NM02'), make('NM03'), make('NM04')];
      }
    },
    {
      id: 'pz_killer_uroboros',
      num: 9,
      leaderId: 'L09',
      aiLeaderId: 'L08',
      difficulty: 'HARD',
      accent: '#dc2626',
      deckLabel: 'เด็คคิลเลอร์',
      title: 'SLASHER + UROBOROS-NE เป๊ะทุกดาเมจ!',
      goalText: 'ปิดเกม AI (4 HP) ภายในเทิร์นนี้',
      summary: 'AI เหลือถึง 4 HP และมือ AI ว่าง 0 ใบ (ทำให้ Uroboros ยังตีเบิ้ลไม่ได้!) — ผสานเวทบังคับจั่ว + Slasher + อัญเชิญจากนรกให้ลงตัว!',
      coins: 400,
      shards: 80,
      hints: [
        'UROBOROS-NE จะตีได้ 2 ครั้งก็ต่อเมื่อ "มือเราน้อยกว่ามืออีกฝ่าย" — ตอนนี้ AI ไม่มีมือเลย แต่เวท OMNIPRESENT EVIL บังคับ AI จั่ว 2 ใบ!',
        'ร่าย OMNIPRESENT EVIL ก่อน! AI จั่ว 2 ใบ (เสีย 1 HP) + THE SLASHER บนสนามยิงซ้ำอีก 1 HP (AI เหลือ 2 HP และมีมือ 2 ใบ) อย่าเผลอทิ้งเวทตอนลง Uroboros!',
        'เฉลย: ร่าย OMNIPRESENT EVIL → กดใช้ UROBOROS-NE บนมือส่ง Mastermind & Nemesis จากนรกเข้ามิติมืด (พลัง 4, มือเรา 0 < AI 2) → Battle Phase สั่ง Uroboros ตีทำลาย Trailblazer แล้วลุก Stand → สั่ง Uroboros + Slasher ตี Leader AI 2 ทีปิดเกม!'
      ],
      setup(p, ai, make) {
        p.leader.hp = 2;
        p.board = [make('KL02'), null, null];
        p.hand = [make('BT02_11'), make('KL12')];
        p.graveyard = [make('BT02_12'), make('BT02_13')];
        p.deck = [make('KL01'), make('KL03'), make('KL05')];
        ai.leader.hp = 4;
        ai.board = [make('RD01'), null, null];
        ai.hand = [];
        ai.deck = [make('RD01'), make('RD02'), make('RD05'), make('RD06')];
      }
    }
  ];

  let activePuzzle = null;
  let hintLevel = 0;       // 0..3 คำใบ้ที่เปิดไปแล้วในรอบนี้
  let hudCollapsed = false;
  let hintDrawerOpen = false;
  let currentFilter = 'ALL';
  let prevAiSnapshot = null;
  let makeSeq = 0;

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
        const validIds = new Set(PUZZLES.map(p => p.id));
        base.cleared = [...new Set(parsed.cleared.filter(id => validIds.has(id)))];
        base.grandClaimed = Boolean(parsed.grandClaimed);
      }
    } catch (e) {}
    return base;
  }

  function saveProgress(prog) {
    try {
      localStorage.setItem(STORAGE_PREFIX + currentUserKey(), JSON.stringify(prog));
    } catch (e) {}
    updateBadges();
    renderAllCatalogs();
    if (window.BOFAuth && typeof window.BOFAuth.syncProgress === 'function') window.BOFAuth.syncProgress();
  }

  function grantReward(coins, shards) {
    if (!window.BOFShop || typeof window.BOFShop.getEconomy !== 'function') return false;
    const eco = window.BOFShop.getEconomy();
    if (!eco) return false;
    eco.coins = (Number(eco.coins) || 0) + (Number(coins) || 0);
    eco.shards = (Number(eco.shards) || 0) + (Number(shards) || 0);
    if (typeof window.BOFShop.save === 'function') window.BOFShop.save();
    if (typeof window.BOFShop.reloadFromProfile === 'function') window.BOFShop.reloadFromProfile();
    return true;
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

  function makePuzzleCard(cid) {
    if (typeof CARD_DATABASE === 'undefined' || typeof createCardInstance !== 'function') return null;
    const tpl = CARD_DATABASE.find(c => c.id === cid);
    return tpl ? createCardInstance(tpl, `PZ-${cid}-${++makeSeq}`) : null;
  }

  function updateBadges() {
    const prog = loadProgress();
    const n = prog.cleared.length;
    const total = PUZZLES.length;
    const label = n >= total ? '👑' : `${n}/${total}`;
    const modeBadge = document.getElementById('nav-puzzle-badge');
    if (modeBadge) {
      modeBadge.textContent = label;
      modeBadge.classList.toggle('is-crown', n >= total);
    }
    const tabBadge = document.getElementById('howto-puzzle-tab-badge');
    if (tabBadge) tabBadge.textContent = label;
  }

  /* ---------------- สร้าง HTML รายการโจทย์ (ใช้ร่วมกันทั้งใน #howto-pane-puzzles และ #bof-puzzle-dialog) ---------------- */
  function buildCatalogHTML(filter) {
    const prog = loadProgress();
    const clearedSet = new Set(prog.cleared);
    const pct = Math.round((clearedSet.size / PUZZLES.length) * 100);
    const list = filter === 'ALL' ? PUZZLES : PUZZLES.filter(p => p.difficulty === filter);

    return `
      <div class="pz-grand-bar">
        <div class="pz-grand-top">
          <span class="pz-grand-title">🧩 พิชิตโจทย์ปิดเกม 1 เทิร์น: <b>${clearedSet.size} / ${PUZZLES.length}</b></span>
          <span class="pz-grand-rew">${prog.grandClaimed ? '👑 รับโบนัสครบ 9 โจทย์แล้ว!' : `โบนัสเคลียร์ครบ 9 โจทย์: +${GRAND_REWARD.coins.toLocaleString('th-TH')} 🪙 · +${GRAND_REWARD.shards} 🔮`}</span>
        </div>
        <div class="pz-grand-track" aria-hidden="true"><i style="width:${pct}%"></i></div>
      </div>

      <div class="pz-filters" role="group" aria-label="กรองระดับความยาก">
        <button type="button" class="pz-fbtn ${filter === 'ALL' ? 'is-active' : ''}" data-pz-filter="ALL">ทั้งหมด (${PUZZLES.length})</button>
        <button type="button" class="pz-fbtn ${filter === 'EASY' ? 'is-active' : ''}" data-pz-filter="EASY">★ ง่าย (3)</button>
        <button type="button" class="pz-fbtn ${filter === 'NORMAL' ? 'is-active' : ''}" data-pz-filter="NORMAL">★★ กลาง (3)</button>
        <button type="button" class="pz-fbtn ${filter === 'HARD' ? 'is-active' : ''}" data-pz-filter="HARD">★★★ ยาก (3)</button>
      </div>

      <div class="pz-grid">
        ${list.map(pz => {
          const ld = leaderCard(pz.leaderId);
          const dm = DIFF_META[pz.difficulty];
          const cleared = clearedSet.has(pz.id);
          return `
            <article class="pz-card ${cleared ? 'is-cleared' : ''}" style="--pz-c:${pz.accent}">
              <div class="pz-card-top">
                <div class="pz-avatar">
                  <img src="${esc(cardThumb(ld))}" alt="" onerror="this.onerror=null;this.src='${esc(ld ? ld.image : 'images/card-back.png')}'">
                  <span class="pz-num">#${pz.num}</span>
                </div>
                <div class="pz-meta">
                  <div class="pz-badges">
                    <span class="pz-diff ${dm.cls}">${dm.stars} ${dm.label}</span>
                    <span class="pz-deck-tag">${esc(pz.deckLabel)}</span>
                    ${cleared ? '<span class="pz-clear-pill">✓ ผ่านแล้ว</span>' : ''}
                  </div>
                  <h3 class="pz-title">${esc(pz.title)}</h3>
                  <p class="pz-goal">🎯 ${esc(pz.goalText)}</p>
                </div>
              </div>
              <p class="pz-summary">${esc(pz.summary)}</p>
              <div class="pz-card-foot">
                <span class="pz-rew-mini">${cleared ? '✅ รับรางวัลครั้งแรกแล้ว' : `🎁 +${pz.coins} 🪙 · +${pz.shards} 🔮`}</span>
                <button type="button" class="pz-play-btn" data-start-puzzle="${pz.id}">
                  ${cleared ? '🔄 เล่นอีกครั้ง' : '▶ เริ่มแก้โจทย์'}
                </button>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;
  }

  function bindCatalogEvents(root) {
    if (!root || root._pzBound) return;
    root._pzBound = true;
    root.addEventListener('click', e => {
      const fBtn = e.target.closest('[data-pz-filter]');
      if (fBtn) {
        currentFilter = fBtn.getAttribute('data-pz-filter') || 'ALL';
        renderAllCatalogs();
        return;
      }
      const sBtn = e.target.closest('[data-start-puzzle]');
      if (sBtn) {
        const pid = sBtn.getAttribute('data-start-puzzle');
        startPuzzle(pid);
      }
    });
  }

  function renderEmbedded() {
    const host = document.getElementById('howto-puzzle-catalog');
    if (!host) return;
    host.innerHTML = buildCatalogHTML(currentFilter);
    bindCatalogEvents(host);
  }

  function ensurePuzzleDialog() {
    let dlg = document.getElementById('bof-puzzle-dialog');
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.id = 'bof-puzzle-dialog';
    dlg.className = 'pz-dialog';
    dlg.setAttribute('aria-labelledby', 'pz-dlg-title');
    dlg.innerHTML = `
      <div class="pz-panel">
        <header class="pz-head">
          <div>
            <span class="pz-eyebrow">🧩 โหมดฝึกสมอง · 1-TURN LETHAL</span>
            <h2 id="pz-dlg-title">โจทย์ปิดเกมใน 1 เทิร์น (Lethal Puzzles)</h2>
            <p class="pz-sub">จัดลำดับสกิลและการโจมตีบนสนามจริงให้ปิดเกมภายในเทิร์นเดียว ครบทั้ง 9 สายเด็ค!</p>
          </div>
          <button type="button" class="pz-close" id="pz-dlg-close" aria-label="ปิดหน้าต่างโจทย์ปิดเกม">✕</button>
        </header>
        <div class="pz-body" id="pz-dlg-catalog"></div>
      </div>
    `;
    document.body.appendChild(dlg);
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    dlg.querySelector('#pz-dlg-close')?.addEventListener('click', () => dlg.close());
    return dlg;
  }

  function renderDialogCatalog() {
    const host = document.getElementById('pz-dlg-catalog');
    if (!host) return;
    host.innerHTML = buildCatalogHTML(currentFilter);
    bindCatalogEvents(host);
  }

  function renderAllCatalogs() {
    renderEmbedded();
    renderDialogCatalog();
  }

  function openPuzzleDialog() {
    const dlg = ensurePuzzleDialog();
    renderDialogCatalog();
    if (!dlg.open) {
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
    }
  }

  /* ---------------- HUD ระหว่างแก้โจทย์ (รองรับทั้ง 2D, 3D และมือถือ) ---------------- */
  function removePuzzleOverlays() {
    document.getElementById('bof-puzzle-hud')?.remove();
    document.getElementById('bof-puzzle-result')?.remove();
  }

  function renderPuzzleHUD() {
    if (!activePuzzle) return;
    let hud = document.getElementById('bof-puzzle-hud');
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'bof-puzzle-hud';
      hud.className = 'pz-hud';
      document.body.appendChild(hud);
    }
    const pz = activePuzzle;
    const dm = DIFF_META[pz.difficulty];
    hud.style.setProperty('--pz-c', pz.accent);
    hud.classList.toggle('is-collapsed', hudCollapsed);
    hud.classList.toggle('is-hints-open', hintDrawerOpen);

    const shownHints = pz.hints.slice(0, hintLevel);
    const hintsHtml = shownHints.length
      ? `<ol class="pz-hint-list">${shownHints.map((h, i) => `<li><b>คำใบ้ ${i + 1}:</b> ${esc(h)}</li>`).join('')}</ol>`
      : `<p class="pz-hint-empty">ยังไม่ได้เปิดคำใบ้ — กดปุ่มด้านล่างเพื่อเปิดทีละขั้น</p>`;

    hud.innerHTML = `
      <div class="pz-hud-bar">
        <button type="button" class="pz-hud-title-btn" id="pz-hud-toggle" aria-expanded="${!hudCollapsed}">
          <span class="pz-hud-pill">🧩 #${pz.num}/${PUZZLES.length}</span>
          <span class="pz-hud-name">${esc(pz.title)}</span>
          <span class="pz-hud-diff ${dm.cls}">${dm.stars}</span>
          <span class="pz-hud-chev" aria-hidden="true">${hudCollapsed ? '▾' : '▴'}</span>
        </button>
        <div class="pz-hud-acts">
          <button type="button" class="pz-hbtn is-hint" id="pz-btn-hint" title="เปิด/ดูคำใบ้">💡 <span>คำใบ้ (${hintLevel}/${pz.hints.length})</span></button>
          <button type="button" class="pz-hbtn is-reset" id="pz-btn-reset" title="รีเซ็ตกระดานเริ่มใหม่">🔄 <span>เริ่มใหม่</span></button>
          <button type="button" class="pz-hbtn is-exit" id="pz-btn-exit" title="ออกจากโจทย์">🚪 <span>ออก</span></button>
        </div>
      </div>
      <div class="pz-hud-goal">🎯 <b>เป้าหมาย:</b> ${esc(pz.goalText)}</div>
      <div class="pz-hud-hints" ${hintDrawerOpen ? '' : 'hidden'}>
        ${hintsHtml}
        <div class="pz-hint-foot">
          ${hintLevel < pz.hints.length
            ? `<button type="button" class="pz-hint-more" id="pz-btn-next-hint">💡 เปิดคำใบ้ขั้นที่ ${hintLevel + 1}/${pz.hints.length}</button>`
            : `<span class="pz-hint-max">✅ เปิดเฉลยครบทุกขั้นแล้ว</span>`}
          <button type="button" class="pz-hint-close" id="pz-btn-close-hint">ซ่อน</button>
        </div>
      </div>
    `;

    hud.querySelector('#pz-hud-toggle')?.addEventListener('click', () => {
      hudCollapsed = !hudCollapsed;
      if (hudCollapsed) hintDrawerOpen = false;
      renderPuzzleHUD();
    });
    hud.querySelector('#pz-btn-hint')?.addEventListener('click', () => {
      if (hintDrawerOpen) {
        hintDrawerOpen = false;
      } else {
        hudCollapsed = false;
        hintDrawerOpen = true;
        if (hintLevel === 0) hintLevel = 1;
      }
      renderPuzzleHUD();
    });
    hud.querySelector('#pz-btn-next-hint')?.addEventListener('click', () => {
      if (activePuzzle && hintLevel < activePuzzle.hints.length) {
        hintLevel += 1;
        renderPuzzleHUD();
      }
    });
    hud.querySelector('#pz-btn-close-hint')?.addEventListener('click', () => {
      hintDrawerOpen = false;
      renderPuzzleHUD();
    });
    hud.querySelector('#pz-btn-reset')?.addEventListener('click', () => {
      if (activePuzzle) startPuzzle(activePuzzle.id, { keepHints: true });
    });
    hud.querySelector('#pz-btn-exit')?.addEventListener('click', () => {
      exitToPuzzleList();
    });
  }

  /* ---------------- เริ่มต้นโจทย์บนสนามจริง ---------------- */
  function restoreAiConfig() {
    if (prevAiSnapshot && typeof aiConfig !== 'undefined' && aiConfig) {
      aiConfig.deckChoice = prevAiSnapshot.deckChoice;
      aiConfig.difficulty = prevAiSnapshot.difficulty;
      aiConfig.stepDelayMs = prevAiSnapshot.stepDelayMs;
      aiConfig.customDeckList = prevAiSnapshot.customDeckList || null;
      aiConfig.bossTier = prevAiSnapshot.bossTier || 0;
    }
    prevAiSnapshot = null;
  }

  function clearActivePuzzle() {
    activePuzzle = null;
    hintLevel = 0;
    hintDrawerOpen = false;
    restoreAiConfig();
    removePuzzleOverlays();
  }

  function exitToPuzzleList() {
    clearActivePuzzle();
    if (typeof window.returnToLobbyScreen === 'function') window.returnToLobbyScreen();
    openPuzzleDialog();
  }

  function startPuzzle(puzzleId, opts = {}) {
    const pz = PUZZLES.find(x => x.id === puzzleId);
    if (!pz) return;

    // ปิดหน้าต่างทั้งหมดที่อาจค้างอยู่
    ['bof-puzzle-dialog', 'lb-howto-dialog', 'lb-mode-dialog', 'bof-tower-dialog'].forEach(id => {
      const d = document.getElementById(id);
      if (d && d.open) d.close();
    });
    ['custom-choice-modal', 'intercept-modal', 'mulligan-modal'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });
    document.getElementById('bof-puzzle-result')?.remove();

    if (window.BOFTutorial && typeof window.BOFTutorial.abortSession === 'function') {
      window.BOFTutorial.abortSession();
    }
    if (window.BOFComboReplay && typeof window.BOFComboReplay.stopAll === 'function') {
      window.BOFComboReplay.stopAll();
    }
    if (window.BOFSandbox && typeof window.BOFSandbox.setDummyAIEnabled === 'function') {
      window.BOFSandbox.setDummyAIEnabled(false);
    }
    if (typeof pvpState !== 'undefined' && pvpState) {
      pvpState.isMultiplayer = false;
      pvpState.waitingForDefense = false;
    }

    // บันทึกค่า AI เดิมแล้วตั้ง HARD เพื่อให้ AI Intercept แม่นยำและแน่นอน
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
      aiConfig.deckChoice = pz.aiLeaderId;
      aiConfig.difficulty = 'HARD';
      aiConfig.stepDelayMs = 800;
      aiConfig.customDeckList = null;
      aiConfig.bossTier = 0;
    }

    const lobbyScreen = document.getElementById('lobby-screen');
    const gameBoard = document.querySelector('.game-container');
    if (lobbyScreen) lobbyScreen.style.display = 'none';
    if (gameBoard) gameBoard.style.display = 'flex';

    // ตั้งค่า gameState เป็น Main Phase เทิร์น 2 (โจมตีได้ไม่จำกัดตามกฎ)
    gameState.turnCount = 2;
    gameState.activeTurn = 'player';
    gameState.phase = 'Main Phase';
    gameState.pendingAction = null;
    gameState.pendingAttack = null;
    gameState.selectedHandIndex = null;
    gameState.selectedAttackerSlot = null;
    gameState.isRollingDice = false;
    gameState.isWaitingForChoice = false;
    gameState.isAttacking = false;
    gameState.gameOver = false;

    const pDeck = typeof getDefaultDeckForLeader === 'function' ? getDefaultDeckForLeader(pz.leaderId) : [];
    const aDeck = typeof getDefaultDeckForLeader === 'function' ? getDefaultDeckForLeader(pz.aiLeaderId) : [];

    gameState.player = createContestant('ผู้ท้าชิงโจทย์', true, 'P1', pz.leaderId, pDeck);
    gameState.ai = createContestant('สนามจำลอง AI', false, 'AI', pz.aiLeaderId, aDeck);
    gameState.player.turnsTaken = 2;
    gameState.ai.turnsTaken = 2;
    gameState.ai.leader.abilityUsedThisTurn = true;
    gameState.player.board = [null, null, null];
    gameState.ai.board = [null, null, null];
    gameState.player.hand = [];
    gameState.ai.hand = [];
    gameState.player.graveyard = [];
    gameState.ai.graveyard = [];
    gameState.player.darkDimension = [];
    gameState.ai.darkDimension = [];
    gameState.player.deck = [];
    gameState.ai.deck = [];

    pz.setup(gameState.player, gameState.ai, makePuzzleCard);

    // กันกรณีเด็คว่างจนเกิด deck-out โดยไม่ตั้งใจ
    if (!gameState.ai.deck.length) {
      gameState.ai.deck = SAFE_AI_DECK.map(makePuzzleCard).filter(Boolean);
    }
    if (!gameState.player.deck.length) {
      gameState.player.deck = [makePuzzleCard('M01'), makePuzzleCard('M02'), makePuzzleCard('M06')].filter(Boolean);
    }

    activePuzzle = pz;
    if (!opts.keepHints) hintLevel = 0;
    hintDrawerOpen = false;
    hudCollapsed = typeof window.isMobileUI === 'function' && window.isMobileUI();

    if (typeof ensureZoneUIAndViewers === 'function') ensureZoneUIAndViewers();
    if (typeof setupInGameControlBar === 'function') setupInGameControlBar();
    if (typeof resetMatchLogs === 'function') resetMatchLogs();
    if (typeof setLog === 'function') setLog(`🧩 [โจทย์ #${pz.num}] ${pz.title} — ${pz.goalText}`);
    if (typeof renderGame === 'function') renderGame();

    renderPuzzleHUD();
  }

  /* ---------------- หน้าผลลัพธ์: ผ่านโจทย์ / หมดเทิร์นยังไม่ชนะ ---------------- */
  function showPuzzleResultOverlay({ isWin, reason, firstClear, grandUnlocked }) {
    if (!activePuzzle) return;
    document.getElementById('bof-puzzle-result')?.remove();
    const pz = activePuzzle;
    const ld = leaderCard(pz.leaderId);
    const nextPz = PUZZLES.find(x => x.num === pz.num + 1) || null;

    const wrap = document.createElement('div');
    wrap.id = 'bof-puzzle-result';
    wrap.className = 'pz-result-overlay ' + (isWin ? 'is-win' : 'is-fail');
    wrap.style.setProperty('--pz-c', pz.accent);

    const bodyInfo = isWin
      ? (firstClear
          ? `<div class="pz-res-rewards">
              <div class="pz-res-rew-title">🎁 รางวัลเคลียร์ครั้งแรก!</div>
              <div class="pz-res-pills">
                <span class="pz-rpill is-coin">+${pz.coins.toLocaleString('th-TH')} 🪙 Coins</span>
                <span class="pz-rpill is-shard">+${pz.shards.toLocaleString('th-TH')} 🔮 ชาร์ด</span>
              </div>
              ${grandUnlocked ? `<div class="pz-res-grand">👑 พิชิตครบทั้ง 9 โจทย์! รับโบนัสใหญ่เพิ่ม +${GRAND_REWARD.coins.toLocaleString('th-TH')} 🪙 · +${GRAND_REWARD.shards} 🔮</div>` : ''}
            </div>`
          : `<div class="pz-res-note">✅ ไขโจทย์ซ้ำสำเร็จอย่างเฉียบคม!</div>`)
      : `<div class="pz-res-note">💡 ${esc(reason || 'หมดเทิร์นแล้วแต่ยังปิดเกมไม่สำเร็จ ลองจัดลำดับสกิลและโจมตีใหม่อีกครั้ง!')}</div>`;

    wrap.innerHTML = `
      <div class="pz-result-box" role="dialog" aria-modal="true" aria-label="ผลโจทย์ปิดเกม">
        <div class="pz-res-badge">${isWin ? '🏆 ปิดเกมสำเร็จ!' : '⏳ ยังไม่สำเร็จ'}</div>
        <div class="pz-res-hero">
          <img src="${esc(cardThumb(ld))}" alt="" onerror="this.onerror=null;this.src='${esc(ld ? ld.image : 'images/card-back.png')}'">
          <div>
            <small>🧩 โจทย์ #${pz.num} / ${PUZZLES.length} · ${esc(pz.deckLabel)}</small>
            <h3>${esc(pz.title)}</h3>
            <p class="pz-res-goal">🎯 ${esc(pz.goalText)}</p>
          </div>
        </div>
        ${bodyInfo}
        <div class="pz-res-acts">
          ${isWin && nextPz
            ? `<button type="button" id="pz-res-next" class="pz-cta">▶ โจทย์ถัดไป (#${nextPz.num}: ${esc(nextPz.deckLabel)}) ➔</button>`
            : `<button type="button" id="pz-res-retry" class="pz-cta">${isWin ? '🔄 เล่นโจทย์นี้อีกครั้ง' : '🔄 ลองใหม่อีกครั้ง'}</button>`}
          ${!isWin && hintLevel < pz.hints.length
            ? `<button type="button" id="pz-res-hint" class="pz-hint-cta">💡 ลองใหม่ + เปิดคำใบ้ขั้นที่ ${hintLevel + 1}/${pz.hints.length}</button>`
            : ''}
          <div class="pz-res-sub">
            <button type="button" id="pz-res-list" class="pz-ghost-btn">🧩 เลือกโจทย์อื่น</button>
            <button type="button" id="pz-res-lobby" class="pz-ghost-btn">🏠 กลับล็อบบี้</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('is-open'));

    if (isWin && window.BOFParticles) {
      BOFParticles.confetti(document.body, innerWidth / 2, innerHeight * 0.35, { angle: Math.PI / 2, spread: 2.6, speed: 460, count: 60, stagger: 0.12 });
    }

    wrap.querySelector('#pz-res-next')?.addEventListener('click', () => {
      wrap.remove();
      if (nextPz) startPuzzle(nextPz.id);
    });
    wrap.querySelector('#pz-res-retry')?.addEventListener('click', () => {
      wrap.remove();
      startPuzzle(pz.id, { keepHints: true });
    });
    wrap.querySelector('#pz-res-hint')?.addEventListener('click', () => {
      wrap.remove();
      hintLevel = Math.min(pz.hints.length, hintLevel + 1);
      startPuzzle(pz.id, { keepHints: true });
      hudCollapsed = false;
      hintDrawerOpen = true;
      renderPuzzleHUD();
    });
    wrap.querySelector('#pz-res-list')?.addEventListener('click', () => {
      exitToPuzzleList();
    });
    wrap.querySelector('#pz-res-lobby')?.addEventListener('click', () => {
      clearActivePuzzle();
      if (typeof window.returnToLobbyScreen === 'function') window.returnToLobbyScreen();
    });
  }

  /* ---------------- เชื่อมต่อ lifecycle ของเกมโดยไม่แก้ game.js ---------------- */
  function hookGameLifecycle() {
    // 1) จบเทิร์นผู้เล่น (กำลังเข้าเทิร์น AI) แต่ยังไม่ชนะ → แจ้งเตือนหมดเทิร์นทันที
    if (typeof window.startAITurn === 'function' && !window.startAITurn._bofPuzzleWrapped) {
      const origStartAI = window.startAITurn;
      const wrappedStartAI = function () {
        if (!activePuzzle) return origStartAI.apply(this, arguments);
        if (gameState.gameOver) return;
        gameState.gameOver = true;
        showPuzzleResultOverlay({
          isWin: false,
          reason: 'หมดเทิร์นของคุณแล้ว! โจทย์นี้ต้องปิดเกมให้สำเร็จภายใน 1 เทิร์นเดียว'
        });
      };
      wrappedStartAI._bofPuzzleWrapped = true;
      window.startAITurn = wrappedStartAI;
    }

    // 2) จบเกม (ชนะ / แพ้ ระหว่างเทิร์น)
    if (typeof window.showEndMatchModal === 'function' && !window.showEndMatchModal._bofPuzzleWrapped) {
      const origEnd = window.showEndMatchModal;
      const wrappedEnd = function (title, desc) {
        if (!activePuzzle) return origEnd.call(this, title, desc);
        if (typeof resetMatchLogs === 'function') resetMatchLogs();
        const pz = activePuzzle;
        const isWin = String(title).includes('ชนะ') || (gameState.ai && gameState.ai.leader && gameState.ai.leader.hp <= 0);
        let firstClear = false;
        let grandUnlocked = false;
        if (isWin) {
          const prog = loadProgress();
          if (!prog.cleared.includes(pz.id)) {
            prog.cleared.push(pz.id);
            firstClear = true;
            grantReward(pz.coins, pz.shards);
          }
          if (prog.cleared.length >= PUZZLES.length && !prog.grandClaimed) {
            prog.grandClaimed = true;
            grandUnlocked = true;
            grantReward(GRAND_REWARD.coins, GRAND_REWARD.shards);
            if (window.BOF_AUDIO && window.BOF_AUDIO.playSsr) window.BOF_AUDIO.playSsr();
          } else if (window.BOF_AUDIO && window.BOF_AUDIO.playCutIn) {
            window.BOF_AUDIO.playCutIn('ace');
          }
          saveProgress(prog);
        }
        showPuzzleResultOverlay({ isWin, reason: desc, firstClear, grandUnlocked });
      };
      wrappedEnd._bofPuzzleWrapped = true;
      window.showEndMatchModal = wrappedEnd;
    }

    // 3) กลับล็อบบี้ → ล้างสถานะโจทย์และ HUD
    if (typeof window.returnToLobbyScreen === 'function' && !window.returnToLobbyScreen._bofPuzzleWrapped) {
      const origReturn = window.returnToLobbyScreen;
      const wrappedReturn = function () {
        clearActivePuzzle();
        return origReturn.apply(this, arguments);
      };
      wrappedReturn._bofPuzzleWrapped = true;
      window.returnToLobbyScreen = wrappedReturn;
    }
  }

  function init() {
    hookGameLifecycle();
    updateBadges();
    renderEmbedded();

    const openFromMode = e => {
      e.preventDefault();
      const modeDlg = document.getElementById('lb-mode-dialog');
      if (modeDlg && modeDlg.open) modeDlg.close();
      openPuzzleDialog();
    };
    document.getElementById('btn-lobby-puzzles')?.addEventListener('click', openFromMode);
    document.getElementById('btn-howto-open-puzzles')?.addEventListener('click', () => {
      if (window.BOFHowto && typeof window.BOFHowto.openTab === 'function') {
        window.BOFHowto.openTab('puzzles');
      } else {
        openPuzzleDialog();
      }
    });
    document.addEventListener('bof:economy', () => {
      updateBadges();
      renderAllCatalogs();
    });
  }

  window.BOFPuzzles = {
    open: openPuzzleDialog,
    start: startPuzzle,
    startByLeader(leaderId) {
      const found = PUZZLES.find(p => p.leaderId === leaderId);
      if (found) startPuzzle(found.id);
      else openPuzzleDialog();
    },
    renderEmbedded,
    isActive: () => Boolean(activePuzzle),
    getActive: () => activePuzzle,
    getProgress: loadProgress,
    list: PUZZLES
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
