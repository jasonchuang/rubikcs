// 公式大全的資料。每一條都由 test/algs.test.js 用方塊模擬驗證。
// 拿法：完成的底層朝下，alg 是標準代號，圖和動畫都由 alg 反推，所以改公式只要改這裡。
window.CUBE_ALGS = {
 "sets": [
  {
   "id": "base",
   "name": "入門",
   "show": "all",
   "about": "一層一層解會用到的公式，和「練招式」教的是同一套。先會這些，就能解開整顆。",
   "groups": [
    {
     "name": "底色角塊",
     "cases": [
      {"id": "B1", "name": "底色朝右", "alg": "R U R'", "tip": "右排往上讓位，頂層帶角塊過來，右排再回來。", "show": "corner", "slot": "FR"},
      {"id": "B2", "name": "底色朝自己", "alg": "F' U' F", "tip": "和上一條左右相反，改由前面讓位。", "show": "corner", "slot": "FR"},
      {"id": "B3", "name": "底色朝上", "alg": "R U2 R' U' R U R'", "tip": "先把底色轉到側面，再放進去。", "show": "corner", "slot": "FR"}
     ]
    },
    {
     "name": "第二層邊塊",
     "cases": [
      {"id": "B4", "name": "往右放", "alg": "U R U' R' U' F' U F", "tip": "邊塊對上前面的中心，要去右邊時用。", "show": "edge", "slot": "FR"},
      {"id": "B5", "name": "往左放", "alg": "U' L' U L U F U' F'", "tip": "邊塊對上前面的中心，要去左邊時用。", "show": "edge", "slot": "FL"}
     ]
    },
    {
     "name": "頂面十字",
     "cases": [
      {"id": "B6", "name": "做出十字", "alg": "F R U R' U' F'", "tip": "一條直線就橫著擺，L 形就讓兩段朝後和朝左。", "show": "cross", "slot": "FR"}
     ]
    },
    {
     "name": "頂面全部同色",
     "cases": [
      {"id": "B7", "name": "翻角塊", "alg": "R U R' U R U2 R'", "tip": "可能要做兩三次，每次先轉到指定的拿法。", "show": "oll", "slot": "FR"}
     ]
    },
    {
     "name": "頂層歸位",
     "cases": [
      {"id": "B8", "name": "換三個角塊", "alg": "R' F R' B2 R F' R' B2 R2", "tip": "同色的兩個角放後面。", "show": "pll", "slot": "FR"},
      {"id": "B9", "name": "邊塊往左換", "alg": "F2 U L R' F2 L' R U F2", "tip": "已完成的那面放後面。", "show": "pll", "slot": "FR"},
      {"id": "B10", "name": "邊塊往右換", "alg": "F2 U' L R' F2 L' R U' F2", "tip": "已完成的那面放後面。", "show": "pll", "slot": "FR"}
     ]
    }
   ]
  },
  {
   "id": "f2l",
   "name": "F2L",
   "show": "f2l",
   "about": "F2L 是把前兩層一起完成：先把角塊和邊塊配成一對，再一次放進去。圖裡只畫出要放的那一對，灰色不用管。",
   "groups": [
    {
     "name": "直接放進去",
     "cases": [
      {"id": "F1", "name": "F2L 1", "alg": "U R U' R'"},
      {"id": "F2", "name": "F2L 2", "alg": "F R' F' R"},
      {"id": "F3", "name": "F2L 3", "alg": "F' U' F"},
      {"id": "F4", "name": "F2L 4", "alg": "R U R'"}
     ]
    },
    {
     "name": "角塊和邊塊相連",
     "cases": [
      {"id": "F11", "name": "F2L 11", "alg": "R U2 R' U F' U' F"},
      {"id": "F12", "name": "F2L 12", "alg": "R' U2 R2 U R2 U R"},
      {"id": "F13", "name": "F2L 13", "alg": "U F' U F U' F' U' F"},
      {"id": "F14", "name": "F2L 14", "alg": "U' R U' R' U R U R'"},
      {"id": "F15", "name": "F2L 15", "alg": "F' U F U2 R U R'"},
      {"id": "F16", "name": "F2L 16", "alg": "R U' R' U2 F' U' F"},
      {"id": "F17", "name": "F2L 17", "alg": "R U2 R' U' R U R'"},
      {"id": "F18", "name": "F2L 18", "alg": "F' U2 F U F' U' F"},
      {"id": "F23", "name": "F2L 23", "alg": "U2 R2 U2 R' U' R U' R2"},
      {"id": "F24", "name": "F2L 24", "alg": "F U R U' R' F' R U' R'"}
     ]
    },
    {
     "name": "角塊和邊塊分開",
     "cases": [
      {"id": "F5", "name": "F2L 5", "alg": "U' R U R' U2 R U' R'"},
      {"id": "F6", "name": "F2L 6", "alg": "U F' U' F U2 F' U F"},
      {"id": "F7", "name": "F2L 7", "alg": "U' R U2 R' U' R U2 R'"},
      {"id": "F8", "name": "F2L 8", "alg": "U F' U2 F U2 F' U F"},
      {"id": "F9", "name": "F2L 9", "alg": "U' R U' R' U F' U' F"},
      {"id": "F10", "name": "F2L 10", "alg": "U' R U R' U R U R'"},
      {"id": "F19", "name": "F2L 19", "alg": "U R U2 R2 F R F'"},
      {"id": "F20", "name": "F2L 20", "alg": "U' F' U2 F U' F' U F"},
      {"id": "F21", "name": "F2L 21", "alg": "R U' R' U2 R U R'"},
      {"id": "F22", "name": "F2L 22", "alg": "U2 F' U' F U' F' U F"}
     ]
    },
    {
     "name": "角塊已在位子上",
     "cases": [
      {"id": "F25", "name": "F2L 25", "alg": "U' R' F R F' R U R'"},
      {"id": "F26", "name": "F2L 26", "alg": "U R U' R' F R' F' R"},
      {"id": "F27", "name": "F2L 27", "alg": "R U' R' U R U' R'"},
      {"id": "F28", "name": "F2L 28", "alg": "F' U F U' F' U F"},
      {"id": "F29", "name": "F2L 29", "alg": "F' U' F U F' U' F"},
      {"id": "F30", "name": "F2L 30", "alg": "R U R' U' R U R'"}
     ]
    },
    {
     "name": "邊塊已在位子上",
     "cases": [
      {"id": "F31", "name": "F2L 31", "alg": "F' U F R U2 R'"},
      {"id": "F32", "name": "F2L 32", "alg": "R2 U R2 U R2 U2 R2"},
      {"id": "F33", "name": "F2L 33", "alg": "U' R U' R' U2 R U' R'"},
      {"id": "F34", "name": "F2L 34", "alg": "U R U R' U2 R U R'"},
      {"id": "F35", "name": "F2L 35", "alg": "U' R U R' U F' U' F"},
      {"id": "F36", "name": "F2L 36", "alg": "U F' U' F U' R U R'"}
     ]
    },
    {
     "name": "兩塊都在位子上，但方向不對",
     "cases": [
      {"id": "F37", "name": "F2L 37", "alg": "R2 U2 F R2 F' U2 R' U R'"},
      {"id": "F38", "name": "F2L 38", "alg": "R2 U2 R' U' R U' R' U2 R'"},
      {"id": "F39", "name": "F2L 39", "alg": "R U2 R U R' U R U2 R2"},
      {"id": "F40", "name": "F2L 40", "alg": "R U' R' F R U R' U' F' R U' R'"},
      {"id": "F41", "name": "F2L 41", "alg": "R U' R' F' L' U2 L F"}
     ]
    }
   ]
  },
  {
   "id": "oll",
   "name": "OLL",
   "show": "oll",
   "about": "OLL 是把頂面一次轉成同一色。先學標「先學」的 10 條：分兩次做，先出十字，再翻角塊，所有情況都能處理。",
   "groups": [
    {
     "name": "點",
     "cases": [
      {"id": "O1", "name": "OLL 1", "alg": "R U2 R2 F R F' U2 R' F R F'"},
      {"id": "O2", "name": "OLL 2", "alg": "F R U R' U' F' f R U R' U' f'", "first": true},
      {"id": "O3", "name": "OLL 3", "alg": "f R U R' U' f' U' F R U R' U' F'"},
      {"id": "O4", "name": "OLL 4", "alg": "f R U R' U' f' U F R U R' U' F'"},
      {"id": "O17", "name": "OLL 17", "alg": "R U R' U R' F R F' U2 R' F R F'"},
      {"id": "O18", "name": "OLL 18", "alg": "r U R' U R U2 r2 U' R U' R' U2 r"},
      {"id": "O19", "name": "OLL 19", "alg": "M U R U R' U' M' R' F R F'"},
      {"id": "O20", "name": "OLL 20", "alg": "r U R' U' M2 U R U' R' U' M'"}
     ]
    },
    {
     "name": "一字形",
     "cases": [
      {"id": "O51", "name": "OLL 51", "alg": "F U R U' R' U R U' R' F'"},
      {"id": "O52", "name": "OLL 52", "alg": "R U R' U R U' B U' B' R'"},
      {"id": "O55", "name": "OLL 55", "alg": "R' F R U R U' R2 F' R2 U' R' U R U R'"},
      {"id": "O56", "name": "OLL 56", "alg": "r U r' U R U' R' U R U' R' r U' r'"}
     ]
    },
    {
     "name": "L 形",
     "cases": [
      {"id": "O47", "name": "OLL 47", "alg": "R' U' R' F R F' R' F R F' U R"},
      {"id": "O48", "name": "OLL 48", "alg": "F R U R' U' R U R' U' F'"},
      {"id": "O49", "name": "OLL 49", "alg": "r U' r2 U r2 U r2 U' r"},
      {"id": "O50", "name": "OLL 50", "alg": "r' U r2 U' r2 U' r2 U r'"},
      {"id": "O53", "name": "OLL 53", "alg": "r' U' R U' R' U R U' R' U2 r"},
      {"id": "O54", "name": "OLL 54", "alg": "r U R' U R U' R' U R U2 r'"}
     ]
    },
    {
     "name": "十字已完成",
     "cases": [
      {"id": "O21", "name": "OLL 21", "alg": "R U2 R' U' R U R' U' R U' R'", "first": true},
      {"id": "O22", "name": "OLL 22", "alg": "R U2 R2 U' R2 U' R2 U2 R", "first": true},
      {"id": "O23", "name": "OLL 23", "alg": "R2 D' R U2 R' D R U2 R", "first": true},
      {"id": "O24", "name": "OLL 24", "alg": "r U R' U' r' F R F'", "first": true},
      {"id": "O25", "name": "OLL 25", "alg": "F' r U R' U' r' F R", "first": true},
      {"id": "O26", "name": "OLL 26", "alg": "R U2 R' U' R U' R'", "first": true},
      {"id": "O27", "name": "OLL 27", "alg": "R U R' U R U2 R'", "first": true}
     ]
    },
    {
     "name": "角塊已完成",
     "cases": [
      {"id": "O28", "name": "OLL 28", "alg": "r U R' U' r' R U R U' R'"},
      {"id": "O57", "name": "OLL 57", "alg": "R U R' U' M' U R U' r'"}
     ]
    },
    {
     "name": "方形",
     "cases": [
      {"id": "O5", "name": "OLL 5", "alg": "r' U2 R U R' U r"},
      {"id": "O6", "name": "OLL 6", "alg": "r U2 R' U' R U' r'"}
     ]
    },
    {
     "name": "閃電形",
     "cases": [
      {"id": "O7", "name": "OLL 7", "alg": "r U R' U R U2 r'"},
      {"id": "O8", "name": "OLL 8", "alg": "r' U' R U' R' U2 r"},
      {"id": "O11", "name": "OLL 11", "alg": "r U R' U R' F R F' R U2 r'"},
      {"id": "O12", "name": "OLL 12", "alg": "F R U R' U' F' U F R U R' U' F'"},
      {"id": "O39", "name": "OLL 39", "alg": "L F' L' U' L U F U' L'"},
      {"id": "O40", "name": "OLL 40", "alg": "R' F R U R' U' F' U R"}
     ]
    },
    {
     "name": "魚形",
     "cases": [
      {"id": "O9", "name": "OLL 9", "alg": "R U R' U' R' F R2 U R' U' F'"},
      {"id": "O10", "name": "OLL 10", "alg": "R U R' U R' F R F' R U2 R'"},
      {"id": "O35", "name": "OLL 35", "alg": "R U2 R2 F R F' R U2 R'"},
      {"id": "O37", "name": "OLL 37", "alg": "F R' F' R U R U' R'"}
     ]
    },
    {
     "name": "騎士形",
     "cases": [
      {"id": "O13", "name": "OLL 13", "alg": "F U R U' R2 F' R U R U' R'"},
      {"id": "O14", "name": "OLL 14", "alg": "R' F R U R' F' R F U' F'"},
      {"id": "O15", "name": "OLL 15", "alg": "r' U' r R' U' R U r' U r"},
      {"id": "O16", "name": "OLL 16", "alg": "r U r' R U R' U' r U' r'"}
     ]
    },
    {
     "name": "P 形",
     "cases": [
      {"id": "O31", "name": "OLL 31", "alg": "R' U' F U R U' R' F' R"},
      {"id": "O32", "name": "OLL 32", "alg": "L U F' U' L' U L F L'"},
      {"id": "O43", "name": "OLL 43", "alg": "F' U' L' U L F"},
      {"id": "O44", "name": "OLL 44", "alg": "F U R U' R' F'", "first": true}
     ]
    },
    {
     "name": "T 形",
     "cases": [
      {"id": "O33", "name": "OLL 33", "alg": "R U R' U' R' F R F'"},
      {"id": "O45", "name": "OLL 45", "alg": "F R U R' U' F'", "first": true}
     ]
    },
    {
     "name": "C 形",
     "cases": [
      {"id": "O34", "name": "OLL 34", "alg": "R U R2 U' R' F R U R U' F'"},
      {"id": "O46", "name": "OLL 46", "alg": "R' U' R' F R F' U R"}
     ]
    },
    {
     "name": "W 形",
     "cases": [
      {"id": "O36", "name": "OLL 36", "alg": "L' U' L U' L' U L U L F' L' F"},
      {"id": "O38", "name": "OLL 38", "alg": "R U R' U R U' R' U' R' F R F'"}
     ]
    },
    {
     "name": "不規則形",
     "cases": [
      {"id": "O29", "name": "OLL 29", "alg": "R U R' U' R U' R' F' U' F R U R'"},
      {"id": "O30", "name": "OLL 30", "alg": "F R' F R2 U' R' U' R U R' F2"},
      {"id": "O41", "name": "OLL 41", "alg": "R U R' U R U2 R' F R U R' U' F'"},
      {"id": "O42", "name": "OLL 42", "alg": "R' U' R U' R' U2 R F R U R' U' F'"}
     ]
    }
   ]
  },
  {
   "id": "pll",
   "name": "PLL",
   "show": "pll",
   "about": "PLL 是頂面同色之後，把頂層的塊換到正確位置。先學標「先學」的 6 條：先用 T 或 Y 換角塊，再換邊塊。a、b 這類編號各家不同，請以圖為準。",
   "groups": [
    {
     "name": "只換邊塊",
     "cases": [
      {"id": "PUa", "name": "Ua 型", "alg": "M2 U M U2 M' U M2", "first": true},
      {"id": "PUb", "name": "Ub 型", "alg": "M2 U' M U2 M' U' M2", "first": true},
      {"id": "PH", "name": "H 型", "alg": "M2 U M2 U2 M2 U M2", "first": true},
      {"id": "PZ", "name": "Z 型", "alg": "M' U M2 U M2 U M' U2 M2", "first": true}
     ]
    },
    {
     "name": "只換角塊",
     "cases": [
      {"id": "PAa", "name": "Aa 型", "alg": "x R' U R' D2 R U' R' D2 R2 x'"},
      {"id": "PAb", "name": "Ab 型", "alg": "x R2 D2 R U R' D2 R U' R x'"},
      {"id": "PE", "name": "E 型", "alg": "x' R U' R' D R U R' D' R U R' D R U' R' D' x"}
     ]
    },
    {
     "name": "換相鄰的角塊和邊塊",
     "cases": [
      {"id": "PT", "name": "T 型", "alg": "R U R' U' R' F R2 U' R' U' R U R' F'", "first": true},
      {"id": "PF", "name": "F 型", "alg": "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"},
      {"id": "PJa", "name": "Ja 型", "alg": "x R2 F R F' R U2 r' U r U2 x'"},
      {"id": "PJb", "name": "Jb 型", "alg": "R U R' F' R U R' U' R' F R2 U' R'"},
      {"id": "PRa", "name": "Ra 型", "alg": "R U' R' U' R U R D R' U' R D' R' U2 R'"},
      {"id": "PRb", "name": "Rb 型", "alg": "R2 F R U R U' R' F' R U2 R' U2 R"},
      {"id": "PGa", "name": "Ga 型", "alg": "R2 U R' U R' U' R U' R2 U' D R' U R D'"},
      {"id": "PGb", "name": "Gb 型", "alg": "R' U' R U D' R2 U R' U R U' R U' R2 D"},
      {"id": "PGc", "name": "Gc 型", "alg": "R2 U' R U' R U R' U R2 U D' R U' R' D"},
      {"id": "PGd", "name": "Gd 型", "alg": "R U R' U' D R2 U' R U' R' U R' U R2 D'"}
     ]
    },
    {
     "name": "換對角的角塊和邊塊",
     "cases": [
      {"id": "PY", "name": "Y 型", "alg": "F R U' R' U' R U R' F' R U R' U' R' F R F'", "first": true},
      {"id": "PV", "name": "V 型", "alg": "R' U R' U' y R' F' R2 U' R' U R' F R F"},
      {"id": "PNa", "name": "Na 型", "alg": "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'"},
      {"id": "PNb", "name": "Nb 型", "alg": "R' U R U' R' F' U' F R U R' F R' F' R U' R"}
     ]
    }
   ]
  }
 ]
};
