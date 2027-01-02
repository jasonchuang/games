// Route catalogue. Every route shares the same physics; only the track, scenery and wind differ.
// Control points are approximate real-world positions [lon, lat, km], so the map shape and the order
// of the landmarks follow the real ride while the length is compressed to a few minutes of play.
import { generateFengguizuiTrack } from './engine3d.js';

const STEP = 4.0;

const fengguizui = {
  id: 'fengguizui',
  name: '風櫃嘴',
  icon: '⛰️',
  tag: '6.1 km · 爬坡',
  title: '風櫃嘴 → 陽明山 3D 山道決戰',
  intro: '從<strong>楓林橋 (175m)</strong> 出發，挑戰連續髮夾彎與 13% 魔王坡，直達<strong>風櫃嘴圓頂涼亭 (600m)</strong>！',
  startToast: '楓林橋 0.0K 出發！直上風櫃嘴涼亭 600m',
  finishLabel: '⛩️ 風櫃嘴涼亭',
  finishToast: '登頂風櫃嘴涼亭 (海拔 600m)',
  finishTitle: '🏆 風櫃嘴涼亭登頂成功！ (海拔 600m)',
  finishSubGta: '你在萬溪山道一路狂踩猛踹，制霸風櫃嘴山頂！',
  finishSubTrainer: '完成 6.1 km 經典陽明山前哨戰爬坡計時！',
  km: 6.1,
  startGear: 5,
  cameraNodes: [95, 245, 345]
};

const sanchong = {
  id: 'sanchong',
  name: '三重蘆洲環一圈',
  icon: '🌉',
  tag: '20 km · 河濱大橋',
  title: '三重蘆洲河濱環一圈',
  intro: '順時針騎完<strong>二重環狀線 20 km</strong>：二重疏洪道往北到淡水河口岸，再沿淡水河南下，從<strong>每一座大橋</strong>底下穿過，看到新北大橋的高塔就快回到起點了！',
  startToast: '重新橋出發！順時針環三重蘆洲一圈',
  finishLabel: '🏁 環一圈終點',
  finishToast: '三重蘆洲環一圈完成',
  finishTitle: '🏆 三重蘆洲環一圈完成！',
  finishSubGta: '每一座大橋底下都留下了你的輪胎印！',
  finishSubTrainer: '完成 20 km 二重環狀線計時！',
  km: 20,
  startGear: 8,
  playLength: 3400,
  maxTurn: 0.06,
  closed: true,
  roadHalfWidth: 4.4,
  roadStyle: 'bikeway',
  wiggle: () => [2.2, 170],
  points: [
    [121.4755, 25.0500, 0], [121.4660, 25.0605, 1.9], [121.4560, 25.0720, 3.8], [121.4520, 25.0790, 4.6],
    [121.4525, 25.1000, 7.5], [121.4590, 25.1075, 8.7], [121.4720, 25.1000, 10.3], [121.4870, 25.0910, 12.0],
    [121.4990, 25.0820, 13.4], [121.5055, 25.0730, 14.5], [121.5080, 25.0635, 15.6], [121.5035, 25.0520, 16.9],
    [121.5000, 25.0460, 17.6], [121.4935, 25.0385, 18.6], [121.4835, 25.0415, 19.3]
  ],
  profile: [[0, 4, 1.5], [7.9, 4, 1.5], [8.3, 8, 3], [10.8, 8, 1], [11.3, 4, 3], [20, 4, 1.5]],
  fog: [[0, 0.66, 0.79, 0.90], [1, 0.70, 0.80, 0.88]],
  fogDensity: 0.0032,
  zones: [
    { to: 7.6, left: 'wetland', right: 'levee' },
    { to: 18.5, left: 'river', right: 'levee' },
    { to: 20, left: 'wetland', right: 'levee' }
  ],
  landmarks: [
    { km: 0.25, kind: 'bridge', style: 'market', name: '重新橋', note: '橋下就是重新橋觀光市集' },
    { km: 0.8, kind: 'chenguang', name: '辰光橋', note: '行人與單車專用景觀橋' },
    { km: 1.5, kind: 'bridge', style: 'mrt', name: '機場捷運高架橋' },
    { km: 2.1, kind: 'bridge', style: 'plain', name: '中山橋' },
    { km: 3.8, kind: 'bridge', style: 'blue', name: '永安大橋' },
    { km: 4.6, kind: 'bridge', style: 'freeway', name: '國道一號與五楊高架' },
    { km: 7.5, kind: 'bridge', style: 'wide', name: '成蘆大橋', note: '五股濕地與微風運河' },
    { km: 9.0, kind: 'guanduView', name: '遠眺關渡大橋與觀音山', show: 200 },
    { km: 13.4, kind: 'chongyang', name: '重陽橋', note: '白色 H 形橋塔斜張橋' },
    { km: 14.5, kind: 'bridge', style: 'freeway1', name: '國道一號淡水河橋' },
    { km: 15.6, kind: 'bridge', style: 'taipei', name: '台北橋', note: '經典機車瀑布！' },
    { km: 16.9, kind: 'bridge', style: 'zhongxiao', name: '忠孝橋', note: '旁邊是忠孝碼頭' },
    { km: 17.6, kind: 'bridge', style: 'zhongxing', name: '中興橋', note: '橋下鴨鴨公園' },
    { km: 19.1, kind: 'newtaipei', name: '新北大橋', note: '倒 Y 形單塔 135.75m', show: 420 }
  ],
  cameraNodes: [150, 420, 700],
  cameraText: '河濱超速照相',
  traffic: {
    oncoming: '逆向電動車大叔', same: '河濱飆速電動車',
    oncomingTag: '⚠️ 逆向電動車！', sameTag: '🛵 河濱飆車族！', hitText: '氮氣撞飛飆車族'
  },
  quotes: ['環一圈 Sub-30 借過！', '橋下涼快，我不停！', '跟好，過橋洞喊一聲！', '左岸順風就是要抽！', '少年仔，河濱要限速～', '別把泥水噴到我的碳車！', '超越昨天的自己！']
};

const pshan = {
  id: 'pshan',
  name: '陽金 P 字山道',
  icon: '🌋',
  tag: '75 km · 三座 P 頂點',
  title: '陽金 P 字山道 3P 大挑戰',
  intro: '天母出發，連攻三個 P 頂點：<strong>小油坑 (794m)</strong>、<strong>風櫃口 (591m)</strong>、<strong>冷水坑 (722m)</strong>。中間一路俯衝陽金公路到金山海邊，下坡過彎記得煞車！',
  startToast: '天母運動公園出發！第一 P 直上小油坑 794m',
  finishLabel: '♨️ 冷水坑終點',
  finishToast: '三 P 全破！抵達冷水坑 (海拔 722m)',
  finishTitle: '🏆 陽金 P 字山道三 P 全破！ (冷水坑 722m)',
  finishSubGta: '小油坑、風櫃口、冷水坑，三座山頭都是你的地盤！',
  finishSubTrainer: '完成 75 km、爬升約 2,200m 的 P 字山道計時！',
  km: 74.4,
  startGear: 5,
  playLength: 4000,
  maxTurn: 0.085,
  roadHalfWidth: 4.6,
  roadStyle: 'mountain',
  wiggle: (km) => (km < 2.5 || (km > 32 && km < 36.3)) ? [1.5, 150] : [8, 132],
  points: [
    [121.5340, 25.1143, 0], [121.5300, 25.1300, 3.5], [121.5350, 25.1480, 8.3], [121.5400, 25.1570, 10.2],
    [121.5390, 25.1700, 12.7], [121.5470, 25.1765, 15.7], [121.5650, 25.1900, 20], [121.5850, 25.2000, 24],
    [121.6330, 25.2220, 32], [121.6600, 25.2030, 36.3], [121.6370, 25.1680, 42.9], [121.6250, 25.1600, 45],
    [121.6020, 25.1310, 54], [121.5850, 25.1110, 60.2], [121.5660, 25.1060, 62.1], [121.5690, 25.1250, 66.7],
    [121.5640, 25.1450, 70], [121.5630, 25.1660, 74.4]
  ],
  // [km, elevation at that km, steepest grade % of the segment ending there]
  profile: [[0, 15, 1], [2.7, 38, 1.8], [8.3, 404, 13], [10.2, 437, 6], [12.7, 620, 12], [15.7, 794, 10.9],
    [23.9, 408, 1], [32, 24, 1], [36.3, 10, 1], [42.9, 360, 13], [45, 240, 0], [49.4, 302, 9], [54, 591, 13.5],
    [60.2, 194, 1], [62.1, 105, 0], [66.7, 407, 13.5], [68.6, 380, 3], [74.4, 722, 14]],
  fog: [[0, 0.58, 0.75, 0.90], [0.17, 0.72, 0.80, 0.86], [0.3, 0.56, 0.75, 0.90], [0.48, 0.55, 0.76, 0.92],
    [0.72, 0.68, 0.79, 0.87], [0.82, 0.58, 0.75, 0.88], [1, 0.74, 0.81, 0.86]],
  fogDensity: 0.0062,
  zones: [
    { to: 2.8, left: 'city', right: 'city' },
    { to: 12.5, left: 'mountain', right: 'valley' },
    { to: 14.2, left: 'ridge', right: 'valley' },
    { to: 17.2, left: 'volcano', right: 'grassvalley' },
    { to: 31.5, left: 'valley', right: 'mountain' },
    { to: 36.6, left: 'sea', right: 'mountain' },
    { to: 51.5, left: 'valley', right: 'mountain' },
    { to: 56, left: 'grassvalley', right: 'ridge' },
    { to: 62.3, left: 'mountain', right: 'valley' },
    { to: 70.5, left: 'valley', right: 'mountain' },
    { to: 74.4, left: 'grassvalley', right: 'ridge' }
  ],
  landmarks: [
    { km: 0.8, kind: 'gate', name: '天母運動公園', color: [0.15, 0.45, 0.75] },
    { km: 10.2, kind: 'flowerClock', name: '陽明山花鐘' },
    { km: 13.3, kind: 'lily', name: '竹子湖海芋田' },
    { km: 15.7, kind: 'xiaoyoukeng', name: '第一 P 小油坑 794m', note: '硫磺噴氣孔，接下來一路俯衝金山！', gate: '1P' },
    { km: 20, kind: 'hotspring', name: '馬槽溫泉' },
    { km: 33.5, kind: 'candle', name: '金山海岸燭臺雙嶼', show: 220 },
    { km: 42.9, kind: 'school', name: '大坪國小', note: '補給站' },
    { km: 54, kind: 'pavilion', name: '第二 P 風櫃口 591m', gate: '2P' },
    { km: 60.2, kind: 'fenglin', name: '楓林橋', note: '風櫃嘴經典起點，這次從上面衝下來！' },
    { km: 66.7, kind: 'farm', name: '平菁街梯田' },
    { km: 73.0, kind: 'hotspring', name: '冷水坑溫泉', gate: '3P' }
  ],
  cameraNodes: [330, 560, 790],
  quotes: ['三 P 我只休息一次！', '下陽金就看我的板輪！', '小油坑前別拉爆！', '風櫃口 14% 快退檔！', '少年仔，後面還有兩座～', '硫磺味會傷我的鏈條！', '超越昨天的自己！']
};

const K = 520 / 510; // segment table adds up to 510 km; stretch to the traditional 520K
const shuangta = {
  id: 'shuangta',
  name: '一日雙塔 520',
  icon: '🌬️',
  tag: '520 km · 東北季風',
  title: '一日雙塔 520K 東北季風號',
  intro: '<strong>富貴角燈塔 → 鵝鑾鼻燈塔</strong>，東北季風開好開滿！西濱順風踩 245W 就能飆破 50 km/h。小心<strong>大安大甲的強側風</strong>與<strong>恆春落山風</strong>，會把你整台吹歪！',
  startToast: '富貴角燈塔出發！乘著東北季風一路往南',
  finishLabel: '🗼 鵝鑾鼻燈塔',
  finishToast: '抵達鵝鑾鼻燈塔，雙塔 520K 完騎',
  finishTitle: '🏆 一日雙塔 520K 完騎！',
  finishSubGta: '從台灣頭踹到台灣尾，東北季風都追不上你！',
  finishSubTrainer: '富貴角到鵝鑾鼻，乘著東北季風完騎！',
  km: 520,
  startGear: 9,
  playLength: 5600,
  maxTurn: 0.055,
  roadHalfWidth: 5.0,
  roadStyle: 'highway',
  wiggle: () => [2.5, 210],
  points: [
    [121.537, 25.298, 0], [121.490, 25.262, 8], [121.440, 25.180, 25], [121.459, 25.126, 33], [121.400, 25.150, 40],
    [121.330, 25.108, 46], [121.050, 25.000, 82], [120.930, 24.850, 110], [120.760, 24.630, 146], [120.705, 24.570, 157],
    [120.670, 24.490, 166], [120.550, 24.310, 190], [120.520, 24.250, 200], [120.470, 24.180, 225], [120.310, 23.920, 256],
    [120.250, 23.830, 263], [120.170, 23.580, 280], [120.150, 23.380, 310], [120.120, 23.270, 330], [120.150, 23.000, 353],
    [120.180, 22.900, 362], [120.285, 22.620, 382], [120.450, 22.465, 406], [120.590, 22.370, 432], [120.690, 22.190, 458],
    [120.710, 22.070, 480], [120.745, 22.000, 490], [120.800, 21.945, 500], [120.852, 21.902, 510]
  ].map(([x, y, k]) => [x, y, k * K]),
  // Coastal bumps are real but tiny at this scale, so they are given in direct grade terms (see flatHills)
  profile: [[0, 30, 2], [12, 15, 3.5], [30, 12, 2], [36, 32, 4], [44, 10, 3], [110, 12, 1.5], [140, 30, 2.5], [150, 82, 3.5],
    [165, 15, 2], [260, 12, 0.7], [335, 5, 0.8], [395, 12, 1.5], [430, 15, 1.5], [470, 20, 2], [500, 25, 2], [511, 38, 4], [520, 30, 3]],
  flatHills: true,
  fog: [[0, 0.62, 0.69, 0.76], [0.25, 0.68, 0.76, 0.83], [0.55, 0.72, 0.81, 0.87], [0.85, 0.60, 0.79, 0.92], [1, 0.50, 0.76, 0.95]],
  fogDensity: 0.0033,
  zones: [
    { to: 14, left: 'hills', right: 'sea' },
    { to: 20, left: 'city', right: 'sea' },
    { to: 45, left: 'deck', right: 'deck' }, // stretched so the arches are long enough to ride through
    { to: 52, left: 'hills', right: 'sea' },
    { to: 105, left: 'field', right: 'sea' },
    { to: 118, left: 'city', right: 'sea' },
    { to: 166, left: 'hills', right: 'sea' },
    { to: 258, left: 'field', right: 'sea' },
    { to: 274, left: 'deck', right: 'deck' },
    { to: 300, left: 'field', right: 'ponds' },
    { to: 345, left: 'ponds', right: 'salt' },
    { to: 375, left: 'city', right: 'sea' },
    { to: 412, left: 'city', right: 'city' },
    { to: 440, left: 'field', right: 'ponds' },
    { to: 492, left: 'hills', right: 'sea' },
    { to: 504, left: 'city', right: 'field' },
    { to: 520, left: 'hills', right: 'sea' }
  ],
  landmarks: [
    { km: 4, kind: 'fuguiLighthouse', name: '富貴角燈塔', note: '台灣最北，黑白八角燈塔' },
    { km: 36.5, kind: 'guanduRide', name: '關渡大橋', note: '紅色鋼拱，直接騎過去！', show: 300 },
    { km: 112, kind: 'harbor', name: '新竹南寮漁港' },
    { km: 148, kind: 'turbines', count: 5, name: '後龍好望角風車群', show: 260 },
    { km: 160, kind: 'temple', name: '白沙屯拱天宮' },
    { km: 203, kind: 'powerplant', name: '台中港與火力電廠', show: 260 },
    { km: 228, kind: 'turbines', count: 7, name: '彰濱風場', show: 260 },
    { km: 266, kind: 'gate', name: '西濱大橋', note: '全程最強順風，站起來抽！', color: [0.85, 0.35, 0.12] },
    { km: 316, kind: 'saltHill', name: '布袋鹽田' },
    { km: 336, kind: 'saltHill', name: '北門井仔腳' },
    { km: 370, kind: 'loverPier', name: '茄萣情人碼頭' },
    { km: 390, kind: 'kaohsiung', name: '高雄 85 大樓', show: 300 },
    { km: 416, kind: 'temple', name: '東港東隆宮' },
    { km: 441, kind: 'gate', name: '枋寮', note: '進入屏鵝公路，落山風要來了！', color: [0.12, 0.5, 0.45] },
    { km: 498, kind: 'southGate', name: '恆春南門古城' },
    { km: 511, kind: 'sailRock', name: '墾丁船帆石', show: 240 },
    { km: 517.2, kind: 'eluanbiLighthouse', name: '鵝鑾鼻燈塔', note: '東亞之光', show: 320 }
  ],
  // Northeast monsoon: direction the wind comes FROM (deg, 0=N 90=E), mean m/s, gust share, label.
  wind: [
    { to: 32, from: 40, speed: 8.5, gust: 0.2, label: '東北季風' },
    { to: 47, from: 50, speed: 5, gust: 0.25, label: '河口亂流' },
    { to: 166, from: 40, speed: 9.5, gust: 0.15, label: '東北季風' },
    { to: 200, from: 62, speed: 12, gust: 0.35, label: '大安大甲強側風' },
    { to: 252, from: 25, speed: 11, gust: 0.15, label: '東北季風' },
    { to: 282, from: 20, speed: 14, gust: 0.12, label: '西濱超級順風' },
    { to: 350, from: 15, speed: 10, gust: 0.15, label: '東北季風' },
    { to: 440, from: 350, speed: 5.5, gust: 0.2, label: '季風減弱' },
    { to: 520, from: 42, speed: 12, gust: 0.6, label: '落山風' }
  ],
  cameraNodes: [260, 640, 1010],
  cameraText: '西濱測速照相',
  traffic: {
    oncoming: '逆向西濱機車', same: '順風改管機車',
    oncomingTag: '⚠️ 逆向機車！', sameTag: '🛵 西濱改管車！', hitText: '氮氣撞飛改管車'
  },
  quotes: ['順風不抽是傻瓜！', '板輪遇側風會飛啊！', '輪車跟好，520 靠大家！', '日落前要過高雄！', '少年仔，補給要吃啊～', '海風會鏽我的鈦螺絲！', '超越昨天的自己！']
};

export const ROUTES = [fengguizui, sanchong, pshan, shuangta];

function catmull(pts, closed, perSeg = 24) {
  const n = pts.length;
  const at = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  const out = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    // Centripetal spacing keeps unevenly spaced control points from looping
    const d = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(a.x - b.x, a.z - b.z)));
    const d1 = d(p0, p1), d2 = d(p1, p2), d3 = d(p2, p3);
    const tan = (a, b, c, da, db, k) => (b[k] - a[k]) / da - (c[k] - a[k]) / (da + db) + (c[k] - b[k]) / db;
    for (let j = 0; j < perSeg; j++) {
      const u = j / perSeg, u2 = u * u, u3 = u2 * u;
      const o = { km: p1.km + ((i === n - 1 ? closed : p2.km) - p1.km) * u };
      for (const k of ['x', 'z']) {
        const m1 = (p0 === p1 ? p2[k] - p1[k] : tan(p0, p1, p2, d1, d2, k) * d2);
        const m2 = (p3 === p2 ? p2[k] - p1[k] : tan(p1, p2, p3, d2, d3, k) * d2);
        o[k] = (2 * u3 - 3 * u2 + 1) * p1[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[k] + (u3 - u2) * m2;
      }
      out.push(o);
    }
  }
  out.push(closed ? { ...out[0], km: closed } : { ...pts[n - 1] });
  return out;
}

function pathLength(path) {
  let L = 0;
  for (let i = 1; i < path.length; i++) L += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
  return L;
}

function resample(path, count) {
  const step = pathLength(path) / count;
  const out = [{ ...path[0] }];
  let acc = 0, want = step;
  for (let i = 1; i < path.length && out.length < count; i++) {
    const a = path[i - 1], b = path[i];
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    while (d > 0 && acc + d >= want && out.length < count) {
      const f = (want - acc) / d;
      out.push({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, km: a.km + (b.km - a.km) * f });
      want += step;
    }
    acc += d;
  }
  out.push({ ...path[path.length - 1] });
  return out;
}

export function lerpKeys(keys, x, col) {
  for (let i = 1; i < keys.length; i++) {
    if (x <= keys[i][0]) {
      const a = keys[i - 1], b = keys[i];
      const f = Math.max(0, (x - a[0]) / (b[0] - a[0] || 1));
      return a[col] + (b[col] - a[col]) * f;
    }
  }
  return keys[keys.length - 1][col];
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function generateRouteTrack(route) {
  const lat0 = route.points[0][1], lon0 = route.points[0][0];
  const kx = 111.3 * Math.cos(lat0 * Math.PI / 180);
  const raw = route.points.map(([lon, lat, km]) => ({ x: (lon - lon0) * kx, z: -(lat - lat0) * 110.8, km }));
  let path = catmull(raw, route.closed ? route.km : 0);
  const scale = route.playLength / pathLength(path);
  for (const p of path) { p.x *= scale; p.z *= scale; }

  // Add bends: whole wave count so that a closed loop still meets itself
  path = resample(path, Math.round(route.playLength / 2));
  const [, wave] = route.wiggle(route.km / 2);
  const waves = Math.round(route.playLength / wave);
  let amp = 0;
  const bent = path.map((p, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const u = i / (path.length - 1);
    amp += (route.wiggle(p.km)[0] - amp) * 0.03;
    const fade = Math.min(1, u * 25, (1 - u) * 25);
    const off = Math.sin(u * waves * Math.PI * 2) * amp * fade;
    return { x: p.x - (b.z - a.z) / len * off, z: p.z + (b.x - a.x) / len * off, km: p.km };
  });
  let N = Math.round(pathLength(bent) / STEP);
  let pts = resample(bent, N);
  // Round off any bend tighter than a bike can take at speed
  for (let pass = 0; pass < 400; pass++) {
    const hot = new Set();
    for (let i = 1; i < N; i++) {
      const h0 = Math.atan2(pts[i].x - pts[i - 1].x, pts[i - 1].z - pts[i].z);
      const h1 = Math.atan2(pts[i + 1].x - pts[i].x, pts[i].z - pts[i + 1].z);
      if (Math.abs(wrapAngle(h1 - h0)) > route.maxTurn) for (let k = -10; k <= 10; k++) hot.add(i + k);
    }
    if (!hot.size) break;
    const src = pts;
    pts = src.map((p, i) => (hot.has(i) && i > 0 && i < N)
      ? { km: p.km, x: (src[i - 1].x + 2 * p.x + src[i + 1].x) / 4, z: (src[i - 1].z + 2 * p.z + src[i + 1].z) / 4 } : p);
    N = Math.round(pathLength(pts) / STEP);
    pts = resample(pts, N);
  }

  // Grade: real average of each profile segment plus whole waves up to its steepest pitch
  const grades = pts.map((p) => {
    const keys = route.profile;
    let i = 1;
    while (i < keys.length - 1 && p.km > keys[i][0]) i++;
    const [k0, e0] = keys[i - 1], [k1, e1, max] = keys[i];
    const avg = (e1 - e0) / ((k1 - k0) * 1000);
    const u = (p.km - k0) / (k1 - k0);
    const waves2 = Math.max(1, Math.round((k1 - k0) / (route.flatHills ? 12 : 1.6)));
    return avg + Math.sin(u * waves2 * Math.PI * 2) * Math.max(0, max / 100 - avg) * 0.8;
  });
  const W = route.flatHills ? 6 : 4;
  const smooth = grades.map((_, i) => {
    let s = 0, c = 0;
    for (let k = -W; k <= W; k++) if (grades[i + k] !== undefined) { s += grades[i + k]; c++; }
    return s / c;
  });

  const nodes = [];
  let y = 0;
  for (let i = 0; i <= N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)];
    const heading = Math.atan2(b.x - a.x, -(b.z - a.z));
    nodes.push({
      s: i * STEP, t: i / N, km: pts[i].km, x: pts[i].x, y, z: pts[i].z, heading,
      fx: Math.sin(heading), fz: -Math.cos(heading), rx: Math.cos(heading), rz: Math.sin(heading),
      grade: smooth[i], visualSlope: smooth[i] * 1.45, turnRate: 0, elev: lerpKeys(route.profile, pts[i].km, 1)
    });
    y += smooth[i] * 1.45 * STEP;
  }
  if (route.closed) {
    // Meet the start exactly: same heading and height at the seam
    const seam = nodes[0].heading + wrapAngle(nodes[N].heading - nodes[0].heading) / 2;
    for (const n of [nodes[0], nodes[N]]) {
      n.heading = seam;
      n.fx = Math.sin(seam); n.fz = -Math.cos(seam); n.rx = Math.cos(seam); n.rz = Math.sin(seam);
    }
    const drift = nodes[N].y - nodes[0].y;
    for (const n of nodes) n.y -= drift * n.t;
  }
  for (let i = 0; i < N; i++) nodes[i].turnRate = wrapAngle(nodes[i + 1].heading - nodes[i].heading);

  const track = { nodes, stepLen: STEP, totalLength: N * STEP, roadHalfWidth: route.roadHalfWidth };
  const indexOfKm = (km) => {
    let i = nodes.findIndex((n) => n.km >= km);
    return i < 0 ? N : i;
  };
  track.landmarks = [{ t: 0, name: '起點' }, ...route.landmarks.map((l) => {
    const i = Math.max(2, Math.min(N - 8, indexOfKm(l.km)));
    return { ...l, i, s: nodes[i].s, t: nodes[i].t };
  })];
  return track;
}

const cache = {};
export function getTrack(route) {
  if (cache[route.id]) return cache[route.id];
  let track;
  if (route.id === 'fengguizui') {
    track = generateFengguizuiTrack();
    for (const n of track.nodes) n.km = n.t * route.km;
  } else {
    track = generateRouteTrack(route);
  }
  track.route = route;
  cache[route.id] = track;
  return track;
}

// Wind felt on the road at this point. tail > 0 pushes the rider forward, cross > 0 pushes to the right.
export function windAt(track, sample, time) {
  const zones = track.route.wind;
  if (!zones) return null;
  const zi = Math.max(0, zones.findIndex((z) => sample.km <= z.to));
  const z = zones[zi];
  // Ease in from the previous zone over the first 15% of this one
  const prev = zones[zi - 1];
  const start = prev ? prev.to : 0;
  const ease = prev ? Math.min(1, (sample.km - start) / ((z.to - start) * 0.15)) : 1;
  const mix = (k) => prev ? prev[k] + (k === 'from' ? ((z[k] - prev[k] + 540) % 360) - 180 : z[k] - prev[k]) * ease : z[k];
  const wave = Math.sin(time * 0.9) * 0.55 + Math.sin(time * 2.3 + 1.7) * 0.3 + Math.sin(time * 0.37) * 0.35;
  const speed = Math.max(0, mix('speed') * (1 + mix('gust') * wave));
  const to = (mix('from') + 180) * Math.PI / 180;
  const wx = Math.sin(to) * speed, wz = -Math.cos(to) * speed;
  return {
    wx, wz, speed, label: z.label,
    tail: wx * sample.fx + wz * sample.fz,
    cross: wx * sample.rx + wz * sample.rz
  };
}

// Small SVG of the real route shape, north up, for the route picker
export function routeShapeSvg(track) {
  const { nodes } = track;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const n of nodes) { x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); z0 = Math.min(z0, n.z); z1 = Math.max(z1, n.z); }
  const k = 40 / Math.max(x1 - x0, z1 - z0);
  const px = (n) => `${(24 + (n.x - (x0 + x1) / 2) * k).toFixed(1)},${(24 + (n.z - (z0 + z1) / 2) * k).toFixed(1)}`;
  const line = nodes.filter((_, i) => i % 6 === 0 || i === nodes.length - 1).map(px).join(' ');
  const [sx, sy] = px(nodes[0]).split(',');
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><polyline points="${line}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${sx}" cy="${sy}" r="3" fill="#22c55e"/></svg>`;
}
