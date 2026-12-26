/** Logic trận đấu: chạy cố định 60 bước/giây, không phụ thuộc đồ họa, cùng đầu vào luôn cho cùng kết quả. */
import { CHARS, type CharId, type MoveSet } from './chars';
import { Exact } from './exact';
import { along, arriveTrack, GROUND, lapTrack, LAP_R, leap, RIDE, stepHeight, type Track } from './ride';
import { MOVES, total, type Button, type Effect, type MoveId } from './moves';

export interface Input { u: boolean; d: boolean; l: boolean; r: boolean; p: boolean; k: boolean; g: boolean }
export const NO_INPUT: Input = { u: false, d: false, l: false, r: false, p: false, k: false, g: false };

export interface Dir { f: boolean; b: boolean; u: boolean; d: boolean }

export type State =
  | 'idle' | 'walkF' | 'walkB' | 'crouch' | 'guard' | 'dash' | 'backdash' | 'step'
  | 'attack' | 'hit' | 'block' | 'air' | 'down' | 'getup' | /** mất kết nối: đứng hình tại chỗ, ăn đòn nhưng không ngã */ 'lag'
  | 'throwing' | 'thrown' | 'ringout' | 'win'
  // gọi xe: huýt sáo, leo lên, ngồi sau, nhảy xuống
  | 'call' | 'mount' | 'ride' | 'dismount'
  // đứng vận điện cùng hai đồ đệ, hoặc múa quạt chờ đệ ném chai
  | 'cast'
  // cúi nhặt dao
  | 'pickup'
  // ngồi thiền tích năng lượng; stun > 0 là đang đứng dậy
  | 'zen';

export interface Fighter {
  id: 0 | 1;
  char: CharId;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** góc quay quanh trục y; hướng mặt = (sin, cos) */
  face: number;
  hp: number;
  state: State;
  t: number;
  move: MoveId | null;
  connected: boolean;
  stun: number;
  /** đang ngồi (đòn cao đánh hụt) */
  low: boolean;
  juggle: number;
  /** +1 / -1: phía bước ngang theo pháp tuyến góc nhìn */
  stepDir: number;
  hitHeight: 'high' | 'mid' | 'low';
  /** bf: vừa gõ ← rồi → ngay trước khi bấm */
  buf: { btn: Button; dir: Dir; age: number; bf?: boolean } | null;
  /** còn cầm binh khí; chỉ có nghĩa với người có binh khí */
  armed: boolean;
  prev: Input;
  dir: Dir;
  /** số khung từ lần nhấn gần nhất của mỗi phím, dùng cho nhấn đúp */
  since: { f: number; b: number; d: number; p: number; k: number; g: number };
  tap: 'dash' | 'backdash' | 'stepIn' | 'stepOut' | null;
  tapAge: number;
  wins: number;
  /** áo dính cà phê, để vậy tới hết trận */
  stain: boolean;
  /** khoảng cách lúc vừa kẹp trúng cổ */
  gripDist: number;
  /** năng lượng 0..POWER.max; đầy mới ra được chiêu mạnh nhất. Giữ lại sang hiệp sau */
  power: number;
  /** độ chúi và nghiêng theo xe (radian) */
  pitch: number; lean: number;
  /** ngồi sau xe và đang chĩa dao về trước */
  aim: boolean;
  /** Thầy Ông Nội đang đứng dưới đất, không nằm võng */
  afoot: boolean;
  /** lúc cởi áo thì đã đứng dưới đất sẵn (võng nằm chỗ khác), xong không nằm lại */
  home: boolean;
  /** quẳng đối thủ xong còn vác võng tới đập bồi */
  bash: boolean;
  /** đang tê vì điện giật ngược (số khung), 0 là không */
  jolt: number;
  /** vừa bị quay vòng: loạng choạng mấy khung, đầu có sao bay */
  dizzy: number;
}

/** một đồ đệ: chỗ đứng trên đài (tx, tz) và chỗ xuất phát dưới khán đài (sx, sz) */
export interface Helper { x: number; y: number; z: number; face: number; tx: number; tz: number; sx: number; sz: number; run: number }
export interface Squad {
  owner: 0 | 1;
  phase: 'enter' | 'charge' | 'shock' | 'leave';
  t: number;
  men: [Helper, Helper];
  /** tâm vòng điện; bám theo đối thủ cho tới lúc chốt */
  ax: number; az: number;
}

/** đệ của Khá Bảnh: chạy lên, đập vỡ chai, ngắm rồi ném */
export interface Crew {
  owner: 0 | 1;
  phase: 'enter' | 'smash' | 'aim' | 'fly' | 'leave';
  t: number;
  man: Helper;
  /** chỗ đang ngắm; bám theo đối thủ cho tới lúc chốt */
  ax: number; az: number;
  /** cái chai đang bay: hướng h, quãng đường đã bay s và quãng đường tối đa */
  bottle: { x: number; y: number; z: number; h: number; s: number; end: number } | null;
}

/** cây dao đã rời tay. (x, z) là gốc cán khi bay, là chỗ nhặt khi đã nằm yên */
export interface Spear {
  phase: 'fly' | 'fall' | 'rest';
  t: number;
  x: number; z: number;
  /** hướng bay; s là quãng đường mũi dao đã đi, end là chỗ mũi cắm xuống sàn */
  h: number; s: number; end: number;
  /** cắm nghiêng trên sàn, hay nằm lăn lóc sau khi trúng người */
  stuck: boolean;
}

/** phiên tòa của Ông Hội Đồng: phán quan và hai lính lệ. Chủ tọa luôn ở phía bắc (z âm), trùng chỗ quan và vua ngồi ở Pháp trường và Cung điện */
export interface Court {
  owner: 0 | 1;
  phase: 'enter' | 'trial' | 'rush' | 'beat' | 'leave';
  t: number;
  judge: Helper;
  men: Helper[];
  /** chỗ lính sẽ vây; bám theo đối thủ cho tới lúc chốt */
  ax: number; az: number;
  /** cả hai bị giải lùi khỏi mép bắc bấy nhiêu mét cho có chỗ phán quan đứng */
  shift: number;
}

/** chú tiểu của Thầy Ông Nội: chạy lên đứng quanh võng, xông vào vây rồi đánh túi bụi */
export interface Mob {
  owner: 0 | 1;
  phase: 'enter' | 'rush' | 'beat' | 'leave';
  t: number;
  men: Helper[];
  /** chỗ sẽ vây; bám theo đối thủ cho tới lúc chốt */
  ax: number; az: number;
}

/** robot của Anh IT: gõ mật mã, robot rơi từ trên trời xuống, ngắm, xả một băng đạn rồi bay đi */
export interface Bot {
  owner: 0 | 1;
  phase: 'code' | 'drop' | 'aim' | 'fire' | 'leave';
  t: number;
  x: number; y: number; z: number; face: number;
  /** chỗ đang ngắm; bám theo đối thủ cho tới lúc chốt */
  ax: number; az: number;
}

/** Cô Mây đu dây lấy đà: dây treo ngay trên chỗ đứng (ox, oz), người ở cách đó s mét theo hướng h */
export interface Swoop {
  owner: 0 | 1;
  phase: 'wind' | 'aim' | 'fly' | 'leave';
  t: number;
  ox: number; oz: number;
  h: number;
  s: number;
  /** quãng ra trước lúc lấy đà; chỗ dừng cuối cú lao */
  near: number; end: number;
  done: boolean;
}

/** chiếc võng đang lăn một mình: chờ bị đạp, lăn đi, trúng thì lăn về, hụt thì nằm lại đó chờ chủ tới. (x, z) là giữa võng, s là quãng đã lăn */
export interface Orb { t: number; a: number; x: number; z: number; hits: number; cool: number }
export interface Cart { phase: 'still' | 'roll' | 'back' | 'rest'; x: number; z: number; h: number; s: number; t: number }

export interface Bike {
  owner: 0 | 1;
  phase: 'arrive' | 'mount' | 'lap' | 'horn' | 'charge';
  t: number;
  x: number; y: number; z: number;
  h: number; pitch: number; lean: number;
  /** tốc độ mét/khung và quãng đường đã chạy trên path */
  v: number; s: number;
  path: Track;
  /** góc bắt đầu cú lao, và các mốc của nó */
  angle: number; hit: boolean; target: number; land: number; off: number; fly: number; end: number;
}

export type Phase = 'intro' | 'fight' | 'over' | 'matchEnd';
export type Reason = 'ko' | 'ringout' | 'time' | 'draw';

export type GameEvent =
  | { type: 'hit' | 'guard'; x: number; y: number; z: number; power: number; counter: boolean; who: 0 | 1 }
  /** full: vừa đầy năng lượng; empty: bấm chiêu mạnh nhất khi chưa đủ */
  | { type: 'power'; what: 'full' | 'empty' | 'zen'; who: 0 | 1 }
  | { type: 'swing'; heavy: boolean }
  | { type: 'court'; what: 'call' | 'enter' | 'plead' | 'verdict' | 'rush' | 'lock' | 'miss'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'land'; x: number; z: number }
  | { type: 'grab' | 'escape'; x: number; y: number; z: number }
  | { type: 'buff'; what: 'rip' | 'flex' | 'toss' | 'heave' | 'bash'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'hatch'; what: 'open' | 'pull' | 'shut'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'orb'; what: 'charge' | 'born' | 'hit' | 'guard' | 'gone'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'ddos'; what: 'type' | 'send' | 'cut' | 'miss' | 'back'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'coffee'; what: 'offer' | 'toss' | 'stain'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'super'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'bike'; what: 'whistle' | 'arrive' | 'go' | 'horn' | 'jump' | 'land' | 'off'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'zap'; what: 'charge' | 'beat' | 'blast' | 'jolt'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'choke'; what: 'beat' | 'whip'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'garlic'; what: 'jam' | 'cough' | 'spit'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'lock'; what: 'crank' | 'snap' | 'squeeze' | 'tap'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'spear'; what: 'throw' | 'stick' | 'drop' | 'pick'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'pound'; last: boolean; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'squad'; what: 'call' | 'enter' | 'charge' | 'lock' | 'fire'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'crew'; what: 'call' | 'enter' | 'smash' | 'lock' | 'throw' | 'break'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'mob'; what: 'call' | 'enter' | 'rush' | 'lock' | 'miss'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'bot'; what: 'call' | 'key' | 'granted' | 'enter' | 'lock' | 'shot' | 'leave'; x: number; y: number; z: number; who: 0 | 1; /** đạn bay được bao xa */ d?: number }
  | { type: 'swoop'; what: 'call' | 'sway' | 'lock' | 'go' | 'miss'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'cane'; what: 'turn' | 'whack'; last?: boolean; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'hoist'; what: 'grab' | 'toss'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'whirl'; what: 'wrap' | 'turn' | 'out'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'steed'; what: 'neigh' | 'run' | 'skid' | 'kick'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'cart'; what: 'kick' | 'stop' | 'sit'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'hip'; what: 'spin'; x: number; y: number; z: number; who: 0 | 1 }
  | { type: 'round'; n: number }
  | { type: 'fight' }
  | { type: 'over'; reason: Reason; winner: 0 | 1 | null }
  | { type: 'match'; winner: 0 | 1 };

export interface HitInfo {
  attacker: 0 | 1; move: MoveId; advantage: number | null; damage: number;
  result: 'hit' | 'counter' | 'guard' | 'air' | 'throw' | 'escape';
}

export const MAX_HP = 200;
/** năng lượng: vung một đòn (kể cả vào không khí) được swing, mỗi điểm máu đối thủ mất được thêm deal, mỗi điểm máu mình mất được take, đỡ một đòn được guard. Đánh trúng luôn được ít hơn trúng đòn */
export const POWER = { max: 800, swing: 8, deal: 3, take: 6, guard: 24 };
/** ngồi thiền: thả ↓ trước tap khung thì là bước ngang; từ start mỗi khung được gain; đứng dậy mất up khung */
export const ZEN = { tap: 7, start: 14, gain: 3, up: 10 };
export const RING = 5;
export const ROUND_FRAMES = 45 * 60;
export const WINS_NEEDED = 2;
export const THROW = { escape: 10, slam: 42, total: 60 };
/** các mốc của màn kẹp cổ: kẹp chặt, vặn người, đối thủ chạm đất, bật dậy áp vào, đấm bồi, kết thúc. extra là sát thương cú bồi */
export const SCISSOR = { clamp: 16, twist: 34, slam: 50, rise: 56, punch: 92, release: 104, total: 126, extra: 24, seat: 0.6 };
/** từ hông tới cổ: bán kính cú lật ngang */
/** giật điện: số khung giữa hai nhịp, lúc hất văng, lúc thu chiêu xong */
export const ZAP = { beat: 10, blast: 84, total: 116 };
/** siết đai: quấn cổ, giật xoay lưng lại, siết theo nhịp, rồi giật đai cho đối thủ quay tít văng ra */
export const CHOKE = { spin: 12, hold: 30, beat: 11, release: 86, out: 100, total: 122 };
/** leo lên người: bám lên, nện chỏ theo nhịp, cú chót rồi lộn ra sau. lift là độ cao khi đã leo lên */
export const CLIMB = { up: 16, first: 26, beat: 9, hits: 7, last: 96, total: 126, lift: 0.46 };
/** ôm đầu lên gối: kéo gục đầu xuống, thúc gối theo nhịp hai chân thay phiên, cú chót hất văng */
export const CLINCH = { pull: 14, first: 24, beat: 12, hits: 5, last: 90, total: 116, gap: 0.88 };
/** nhét tỏi: kéo sát lại, tọng ba nhát, buông ra cho ho sặc, rồi phun tỏi ngã ngửa */
export const GARLIC = { pull: 14, first: 26, beat: 13, jams: 3, release: 62, cough: 14, out: 108, total: 126, gap: 0.62 };
/** bẻ tay: kéo sát, quét ngã, ngồi xuống vắt chân qua người, ngả ra ghì theo nhịp, rồi bẻ. seat: từ hông tới vai người nằm; side: vai lệch khỏi cổ về phía chân */
export const ARMBAR = { grab: 14, slam: 34, sit: 48, lock: 62, first: 68, beat: 12, cranks: 3, snap: 106, release: 116, total: 138, gap: 0.75, seat: 0.46, side: 0.14 };
/** siết cổ sau lưng: xoay lưng đối thủ lại, vòng tay qua cổ, kéo ngồi xuống sàn, siết theo nhịp, đối thủ đập tay rồi lịm đi */
/** bẻ chân: ôm chân nhấc lên, kéo ngã ngửa, ngồi xuống kẹp chân đối thủ giữa hai đùi, ngả ra ghì theo nhịp, rồi bẻ. gap là từ hông người bẻ tới hông người nằm */
export const LEGBAR = { grab: 14, slam: 32, sit: 46, lock: 58, first: 64, beat: 12, cranks: 3, snap: 102, release: 112, total: 134, gap: 0.78 };
/** vật ngã rồi đấm: ôm hai chân, đè ngã, trườn lên ngồi cưỡi ngang bụng, đấm theo nhịp, cú chót, rồi đứng dậy lùi ra */
export const POUND = { slam: 28, mount: 42, first: 50, beat: 10, hits: 5, last: 108, release: 116, total: 138, each: 4, fall: 12, back: 0.8 };
export const RNC = { spin: 6, turn: 24, wrap: 34, fall: 54, first: 64, beat: 14, squeezes: 5, tap: 104, last: 140, release: 150, total: 182, gap: 0.31 };
/** phóng dao: tốc độ (mét/khung), dài từ tay tới mũi, đoạn cuối chúi xuống, tầm với tay nhặt, khung cầm được dao, khung nhặt xong */
export const SPEAR = { speed: 0.21, tip: 1.27, dive: 1.5, past: 1.6, fall: 24, near: 1.15, grab: 14, pickup: 26 };
/** ba thầy trò: đồ đệ chạy lên, vòng điện bám theo, chốt lại, rồi phóng */
export const SQUAD = { enter: 95, lock: 20, fire: 46, rest: 30, leave: 92 };
/** đệ ném chai: come là lúc đệ bắt đầu chạy, crack là lúc chai vỡ; ngắm, chốt rồi ném; speed mét/khung */
export const CREW = { come: 236, stand: 300, enter: 308, crack: 24, smash: 46, lock: 24, fire: 44, speed: 0.24, rest: 30, leave: 92 };
/** chú tiểu: chạy lên đài, xông tới (chốt chỗ ở lock, tới nơi ở hit), rồi đấm đá theo nhịp, cú chót hất văng */
export const MOB = { enter: 92, lock: 20, hit: 46, first: 10, beat: 8, beats: 13, last: 122, total: 150, ring: 0.66, rest: 26, leave: 92 };
/** phiên tòa: phán quan ra ngồi (enter), xử (trial: ném thẻ lệnh ở toss, rơi xuống đất ở land, hai người quay lại nhìn nhau từ back), lính xông tới như chú tiểu, rồi nọc xuống đánh mười hèo */
export const COURT = { enter: 84, toss: 84, land: 108, back: 118, trial: 140, lock: 20, hit: 48, side: 0.86, press: 26, first: 36, beat: 12, hits: 9, last: 148, total: 180, each: 7, rest: 26, leave: 92 };
/** robot: gõ mật mã (nhịp key, đúng mật mã ở granted), rơi xuống đất ở fall, chốt hướng ngắm ở lock, nổ súng ở fire; mỗi viên cách nhau beat khung, viên chót hất văng */
export const BOT = { key: 8, granted: 118, code: 146, fall: 30, stand: 62, lock: 26, fire: 48, beat: 5, shots: 12, each: 5, rest: 30, leave: 84 };
/** đu dây: sway là các mốc [khung, quãng] lúc lấy đà (âm là ra sau, dương nhân với khoảng trống trước mặt), chốt hướng ở lock, lao ở fire, bay fly khung, về chỗ ở leave */
export const SWOOP = { sway: [[0, 0], [16, -1], [36, 0.7], [60, -2.2], [84, 1], [116, -3.5]], wind: 116, lock: 24, fire: 42, fly: 26, past: 2, foot: 0.8, arc: 0.075, chip: 10, leave: 54 };
/** đánh vào người đang thủ có nội công: mất máu và tê thêm bấy nhiêu khung */
/** xoay đầu: vừa xoay vừa tiến, cứ một nhịp là chân quật trúng một lần */
export const HEADSPIN = { first: 5, beat: 9, hits: 3, last: 34, total: 66, walk: 0.012, gap: 0.92 };
/** đá ngựa (flare): hai chân xoạc quét vòng quanh người, mỗi vòng trúng một lần */
export const HORSE = { first: 16, beat: 16, hits: 4, last: 80, total: 120, gap: 1.12 };
/** gậy ông đập lưng mày: chộp vai, xoay lưng đối thủ lại, quất theo nhịp, gậy chót làm đối thủ quay tít rồi ngã. fall là phần sát thương của cú ngã */
export const LASH = { grab: 10, turn: 30, first: 42, beat: 13, hits: 4, last: 104, out: 122, total: 146, each: 7, fall: 6, gap: 1.05 };
/** gắp chân quăng: kẹp chặt, nhấc lên hết cỡ, đu ra sau lấy đà, buông; squeeze là phần sát thương lúc kẹp, lift là nhấc cao mấy mét, climb là người đu dây tự leo lên mấy mét */
/** móc cổ kéo đạp: giật từ khung pull, tới sát ở near, co chân rồi đạp ở kick */
export const HULK = { cost: POWER.max * 0.3, off: 8, clear: 22, rip: 34, fling: 42, flex: 48, step: 0.4, gap: 1.05, speed: 0.045, lift: 26, first: 34, beat: 10, squeezes: 3, wind: 64, toss: 74, total: 126, each: 6, high: 0.4, near: 0.66, back: 28, sit: 8, tough: 0.5, call: 80, grab: 102, scoop: 110, shoulder: 122, swing: 150, slam: 158, lift2: 168, set: 184, bashed: 220, reach: 0.9, hurt: 24, bare: 8 };
/** quả cầu điện của Thầy Bảy: bay quanh người ở bán kính r, chạm trong tầm touch, tối đa hits lần hoặc life khung */
/** ly cà phê: khung hất tay; cà phê bay tới nơi ở khung startup */
export const COFFEE = { toss: 40 };
/** DDoS: lock là số khung trước khi gói tin tới thì thôi bám theo; mỗi cú trúng người đang đứng hình nhẹ dần theo fade, không dưới floor */
export const DDOS = { cost: POWER.max * 0.4, lock: 14, hold: 240, fade: 0.85, floor: 0.3 };
export const ORB = { cost: POWER.max * 0.2, r: 0.95, spin: 0.085, grow: 18, touch: 0.45, hits: 3, life: 420, cool: 40, stun: 22, guard: 12 };
/** Thầy Bảy: khung mở nắp, lôi dây, lao tới; rồi (sau khi dí trúng) nhịp giật, khung hất văng */
export const CABLE = { open: 13, pull: 21, lunge: 32, step: 0.06, duck: 6, gap: 0.98, beat: 9, each: 3, blast: 56, total: 92 };
export const HOOK = { pull: 7, near: 23, chamber: 28, kick: 36, total: 66, yank: 6, gap: 0.86 };
/** chiến mã đá hậu: ngựa hí ở khung neigh, phi speed mét/khung, cách mép edge thì dừng; tới nơi thì xoay mông (turn), đá theo nhịp, cú chót hất văng */
export const TRAM = { neigh: 12, speed: 0.13, edge: 0.45, turn: 24, first: 30, beat: 17, hits: 2, last: 66, total: 104, gap: 1.02, each: 22 };
/** Cô Mây quấn dây: quăng dây ở wrap, siết chặt ở tight, quay từ spin tới out được turns vòng, đối thủ cách r mét; mỗi vòng trừ each máu */
export const WHIRL = { wrap: 13, tight: 36, spin: 42, out: 126, total: 150, turns: 3, r: 1.3, each: 4, dizzy: 62 };
export const HOIST = { grab: 9, up: 36, back: 50, toss: 62, total: 88, squeeze: 8, gap: 0.62, lift: 1.05, climb: 0.5 };
export const JOLT = { damage: 4, stun: 8 };
export const SCISSOR_ARM = 0.58;
/** đạp võng: khung bước xuống đất, lùi ra sau mấy mét, võng nằm trước mặt bao xa, tốc độ lăn (mét/khung), lăn tối đa mấy khung, đầu võng nhô ra trước, khung võng về tới nơi tính từ cuối đòn; hụt thì đứng ngó theo mấy khung, đứng gần chừng nào thì leo lên được, leo mất mấy khung, đánh dưới đất còn mấy phần lực */
export const CART = { off: 8, step: 0.95, gap: 1.25, speed: 0.17, roll: 27, front: 0.72, seat: 12, look: 14, near: 1.25, mount: 30, weak: 0.85 };
const GRAVITY = 0.0038;
/** đỡ một viên đạn thì khựng bao lâu: dài hơn nhịp bắn nên đỡ được cả băng */
const BULLET_BLOCK = 9;
const MIN_DIST = 0.72;
/** chiếc võng chiếm chỗ hơn người đứng */
const COT_DIST = 0.88;
/** con ngựa: từ người cưỡi tới ức ngựa đã gần nửa mét */
const MOUNT_DIST = 1;
const MAX_JUGGLE = 4;
const STEP = { len: 24, dist: 1.0, cancel: 14 };
const DASH = { len: 16, dist: 1.0, cancel: 7 };
const BACK = { len: 20, dist: 0.95, cancel: 14 };

const wrap = (a: number) => Exact.atan2(Exact.sin(a), Exact.cos(a));

/** bộ đòn đang dùng: người có binh khí mà mất dao thì đánh tay không */
export const setOf = (f: Fighter): MoveSet => { const c = CHARS[f.char]; return (!f.armed || f.afoot) && c.bare ? c.bare : c.set; };
/** đang cầm cán dài trong tay */
export const hasPole = (f: Fighter) => !!CHARS[f.char].pole && f.armed;

function makeFighter(id: 0 | 1, char: CharId): Fighter {
  return {
    id, char, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 0, hp: MAX_HP, state: 'idle', t: 0, move: null,
    connected: false, stun: 0, low: false, juggle: 0, stepDir: 1, hitHeight: 'high', buf: null,
    prev: NO_INPUT, dir: { f: false, b: false, u: false, d: false },
    since: { f: 99, b: 99, d: 99, p: 99, k: 99, g: 99 }, tap: null, tapAge: 0, wins: 0, stain: false, gripDist: 0, power: 0, pitch: 0, lean: 0, aim: false, jolt: 0, dizzy: 0, armed: true, afoot: false, home: false, bash: false,
  };
}

export type Snapshot = Record<string, unknown>;
/** chép sâu dữ liệu thuần; đường chạy xe không bao giờ đổi sau khi dựng nên dùng chung */
function copy(v: unknown, key: string): unknown {
  if (typeof v !== 'object' || v === null || key === 'path') return v;
  if (Array.isArray(v)) return v.map(x => copy(x, ''));
  const o: Record<string, unknown> = {};
  for (const k in v) o[k] = copy((v as Record<string, unknown>)[k], k);
  return o;
}
/** dấu vân tay của một bản chụp: hai máy cùng trận thì phải giống nhau */
export function fingerprint(s: Snapshot) {
  const t = JSON.stringify(s, (k, v) => (k === 'path' ? undefined : v)); let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export class Sim {
  f: [Fighter, Fighter] = [makeFighter(0, 'lam'), makeFighter(1, 'som')];
  /** pháp tuyến góc nhìn (từ võ sĩ tới camera), quyết định trái/phải trên màn hình */
  view = { x: 0, z: 1 };
  phase: Phase = 'intro';
  phaseT = 0;
  round = 1;
  timer = ROUND_FRAMES;
  hitstop = 0;
  frame = 0;
  events: GameEvent[] = [];
  last: HitInfo | null = null;
  overReason: Reason | null = null;
  /** người thắng hiệp vừa rồi */
  winner: 0 | 1 | null = null;
  private calm = 0;
  bike: Bike | null = null;
  squad: Squad | null = null;
  crew: Crew | null = null;
  mob: Mob | null = null;
  court: Court | null = null;
  bot: Bot | null = null;
  swoop: Swoop | null = null;
  /** dao đang bay hoặc nằm trên sàn, theo chủ của nó */
  spears: [Spear | null, Spear | null] = [null, null];
  /** võng của Thầy Ông Nội khi ông đã đứng dậy, theo chủ của nó */
  carts: [Cart | null, Cart | null] = [null, null];
  orbs: [Orb | null, Orb | null] = [null, null];

  /** đang chiếu cảnh chạy xe: đối thủ và đồng hồ đứng chờ */
  get cutscene() { return this.squad?.phase === 'enter' || this.crew?.phase === 'enter' || this.crew?.phase === 'smash' || this.mob?.phase === 'enter' || this.court?.phase === 'enter' || this.court?.phase === 'trial' || this.bot?.phase === 'code' || this.bot?.phase === 'drop' || this.swoop?.phase === 'wind' || !!this.bike && this.bike.phase !== 'horn' && this.bike.phase !== 'charge'; }

  /** đang có người ngoài lên sàn: chưa ai gọi thêm được */
  private get busy() { return !!(this.bike || this.squad || this.crew || this.mob || this.court || this.bot || this.swoop); }

  /** bấm P+K+G lúc này là ra được chiêu mạnh nhất: đủ năng lượng, còn binh khí nếu cần, trên sàn không có người ngoài */
  canSuper(id: 0 | 1) { const f = this.f[id]; return this.phase === 'fight' && f.power >= POWER.max && !!setOf(f).X && !this.busy; }

  constructor(readonly training = false, chars: readonly [CharId, CharId] = ['lam', 'som']) {
    this.f = [makeFighter(0, chars[0]), makeFighter(1, chars[1])];
    this.startRound(); }

  startRound() {
    for (const f of this.f) {
      Object.assign(f, makeFighter(f.id, f.char), { wins: f.wins, stain: f.stain, power: this.training ? POWER.max : f.power, x: f.id === 0 ? -1.1 : 1.1, face: f.id === 0 ? Math.PI / 2 : -Math.PI / 2 });
    }
    this.view = { x: 0, z: 1 };
    this.bike = this.squad = this.crew = this.mob = this.court = this.bot = this.swoop = null; this.spears = [null, null]; this.carts = [null, null]; this.orbs = [null, null];
    this.phase = this.training ? 'fight' : 'intro';
    this.phaseT = 0;
    this.timer = ROUND_FRAMES;
    this.hitstop = 0;
    this.overReason = this.winner = null;
    if (!this.training) this.events.push({ type: 'round', n: this.round });
  }

  dist() { return Exact.hypot(this.f[0].x - this.f[1].x, this.f[0].z - this.f[1].z); }

  /** võ sĩ này đang ở bên trái màn hình? */
  onLeft(id: 0 | 1) {
    const a = this.f[id], b = this.f[1 - id];
    return (b.x - a.x) * this.view.z - (b.z - a.z) * this.view.x >= 0;
  }

  isNeutral(f: Fighter) {
    return f.state === 'idle' || f.state === 'walkF' || f.state === 'walkB' || f.state === 'crouch' || f.state === 'guard';
  }

  step(i0: Input, i1: Input) {
    this.events = [];
    this.frame++;
    this.phaseT++;

    const live = this.phase === 'fight' && !this.cutscene;
    this.read(this.f[0], live ? i0 : NO_INPUT);
    this.read(this.f[1], live ? i1 : NO_INPUT);
    if (this.hitstop > 0) { this.hitstop--; for (const f of this.f) if (f.state === 'lag') f.t++; return; } // đúng 4 giây, không cộng khung khựng

    if (this.phase === 'intro' && this.phaseT >= 100) {
      this.phase = 'fight';
      this.events.push({ type: 'fight' });
    }

    const hp = this.f.map(f => f.hp);
    for (const f of this.f) this.update(f, this.f[1 - f.id]);
    this.updateBike();
    this.updateSquad();
    this.updateCrew();
    this.updateMobbing();
    this.updateCourt();
    this.updateBot();
    this.updateSwoop();
    this.updateSpears();
    this.updateCarts();
    this.updateOrbs();
    this.resolveAttacks();
    this.charge(hp);
    this.separate();
    if (!this.bike || this.bike.phase === 'charge' && this.f[this.bike.owner].state !== 'ride') this.updateView();
    for (const f of this.f) this.bounds(f);
    if (this.phase === 'fight') this.checkRound();
    else if (this.phase === 'over' && this.phaseT > 190) this.nextRound();
    this.celebrate();
  }

  /** tích năng lượng theo máu vừa mất trong khung này */
  private charge(before: number[]) {
    for (const f of this.f) {
      const o = this.f[1 - f.id], lost = before[o.id] - o.hp;
      // chiêu mạnh nhất không tự nạp lại cho mình
      const free = f.move !== CHARS[f.char].set.X && f.move !== 'hulk' && o.state !== 'lag' && ![this.bike, this.squad, this.crew, this.mob, this.court, this.bot, this.swoop].some(q => q?.owner === f.id);
      // điện giật ngược đã được tính là đỡ đòn rồi
      if (free && !this.events.some(e => e.type === 'zap' && e.what === 'jolt' && e.who === f.id)) this.gain(f, lost * POWER.deal);
      this.gain(o, lost * POWER.take);
    }
    if (!this.busy) for (const e of [...this.events]) if (e.type === 'guard') this.gain(this.f[1 - e.who], POWER.guard);
  }
  private gain(f: Fighter, n: number) {
    if (n <= 0 || f.power >= POWER.max) return;
    f.power = Math.min(POWER.max, f.power + n);
    if (f.power === POWER.max) this.events.push({ type: 'power', what: 'full', who: f.id });
  }

  /** người thắng hiệp đứng chào */
  private celebrate() {
    if (this.winner === null || this.phase === 'fight') return;
    const f = this.f[this.winner];
    if (f.state === 'idle' && this.phase === 'over' && this.phaseT > 55) { f.state = 'win'; f.t = 0; }
    if (f.state === 'win') f.t++;
  }

  // ---------- lưu và tua lại (chơi online) ----------
  /** bản chụp toàn bộ trận đấu; không giữ sự kiện của khung này */
  save(): Snapshot {
    const s: Record<string, unknown> = {};
    for (const k of Object.keys(this)) if (k !== 'events' && k !== 'training') s[k] = copy((this as unknown as Record<string, unknown>)[k], k);
    return s as Snapshot;
  }
  load(s: Snapshot) { this.events = []; for (const k in s) (this as unknown as Record<string, unknown>)[k] = copy(s[k], k); }

  // ---------- đầu vào ----------
  private read(f: Fighter, i: Input) {
    const left = this.onLeft(f.id);
    const dir: Dir = { f: left ? i.r : i.l, b: left ? i.l : i.r, u: i.u, d: i.d };
    if (dir.f && dir.b) dir.f = dir.b = false;
    const s = f.since, pd = f.dir;
    s.f++; s.b++; s.d++; s.p++; s.k++; s.g++; f.tapAge++;
    if (f.buf && this.hitstop === 0) f.buf.age++;
    const tap = (t: Fighter['tap']) => { f.tap = t; f.tapAge = 0; };
    if (dir.f && !pd.f) { if (s.f < 14) tap('dash'); s.f = 0; }
    if (dir.b && !pd.b) { if (s.b < 14) tap('backdash'); s.b = 0; }
    if (dir.d && !pd.d) { if (s.d < 19) tap('stepOut'); s.d = 0; }
    if (dir.u && !f.prev.u) tap('stepIn');

    const pe = i.p && !f.prev.p, ke = i.k && !f.prev.k, ge = i.g && !f.prev.g;
    if (pe) s.p = 0;
    if (ke) s.k = 0;
    if (ge) s.g = 0;
    const x = i.p && i.k && i.g && (pe || ke || ge) && s.p <= 4 && s.k <= 4 && !!setOf(f).X && !this.busy, full = f.power >= POWER.max;
    if (x && !full && (this.isNeutral(f) || f.state === 'attack' && f.t <= 5 && f.move !== setOf(f).X)) this.events.push({ type: 'power', what: 'empty', who: f.id });
    if (x && full) f.buf = { btn: 'X', dir, age: 0 };
    else if ((pe && i.g) || (ge && i.p && s.p <= 3)) f.buf = { btn: 'T', dir, age: 0 };
    else if ((pe && i.k && s.k <= 3) || (ke && i.p && s.p <= 3)) f.buf = { btn: 'S', dir, age: 0 };
    else if (setOf(f).KG && ((ke && i.g) || (ge && i.k && s.k <= 3))) f.buf = { btn: 'KG', dir, age: 0 };
    else if (pe) f.buf = { btn: 'P', dir, age: 0, bf: s.f <= 12 && s.b > s.f && s.b <= 30 && !dir.d && !dir.b };
    else if (ke) f.buf = { btn: 'K', dir, age: 0 };
    f.dir = dir;
    f.prev = i;
    if (f.tapAge > 6) f.tap = null;
    if (f.state === 'lag') f.buf = f.tap = null; // mất kết nối thì bấm gì cũng không ăn
    if (f.buf && f.buf.age > (f.state === 'attack' ? 14 : 8)) f.buf = null;
  }

  // ---------- trạng thái ----------
  private set(f: Fighter, s: State) {
    f.state = s; f.t = 0; f.jolt = f.dizzy = 0;
    if (s !== 'attack' && s !== 'throwing') f.move = null;
  }

  private startMove(f: Fighter, id: MoveId) {
    if (id === 'ride' || id === 'zap' || id === 'fan' || id === 'mob' || id === 'toa' || id === 'bot' || id === 'swoop') {
      this.set(f, 'call');
      f.buf = null; f.tap = null; f.low = false; f.y = 0; f.power = 0;
      const at = { x: f.x, y: 1.5, z: f.z, who: f.id };
      this.events.push(id === 'ride' ? { type: 'bike', what: 'whistle', ...at } : id === 'fan' ? { type: 'crew', what: 'call', ...at } : id === 'mob' ? { type: 'mob', what: 'call', ...at } : id === 'toa' ? { type: 'court', what: 'call', ...at } : id === 'bot' ? { type: 'bot', what: 'call', ...at } : id === 'swoop' ? { type: 'swoop', what: 'call', ...at } : { type: 'squad', what: 'call', ...at });
      return;
    }
    if (id === 'climb' || id === 'scissor' || id === 'rnc' || id === 'horse' || id === 'tram') f.power = 0;
    if (id === 'throwF' && (setOf(f).T === 'hulk' || setOf(f).T === 'orb' && !this.orbs[f.id] || setOf(f).T === 'ddos' && f.power < DDOS.cost)) this.events.push({ type: 'power', what: 'empty', who: f.id });
    if (id === 'hulk') { f.home = f.afoot; f.bash = false; }
    this.set(f, 'attack');
    f.move = id; f.connected = false; f.buf = null; f.tap = null;
    f.low = !!MOVES[id].crouching;
    this.events.push({ type: 'swing', heavy: MOVES[id].damage >= 18 });
  }

  /** đủ năng lượng và chưa có quả cầu nào đang bay */
  canOrb(f: Fighter) { return setOf(f).T === 'orb' && f.power >= ORB.cost && !this.orbs[f.id]; }

  /** đủ năng lượng, đối thủ chưa bị đứng hình và trên sàn không có người ngoài */
  canDdos(f: Fighter) { return setOf(f).T === 'ddos' && f.power >= DDOS.cost && !this.busy && this.f[1 - f.id].state !== 'lag'; }

  private command(f: Fighter, o: Fighter): MoveId | null {
    if (!f.buf) return null;
    const { btn, dir } = f.buf, set = setOf(f);
    if (btn === 'X') return set.X ?? null;
    if (btn === 'T') return dir.b ? set.bT : set.T === 'hulk' && f.power < HULK.cost || set.T === 'orb' && !this.canOrb(f) || set.T === 'ddos' && !this.canDdos(f) ? 'throwF' : set.T;
    if (btn === 'S') return set.S;
    if (btn === 'KG') return set.KG ?? null;
    if (btn === 'P') {
      if (f.buf.bf && set.bfP) return set.bfP;
      if (dir.d && o.state === 'down' && this.dist() < 2.1) return set.G;
      if (dir.d) return dir.f ? set.dfP : set.dP;
      return dir.f ? set.fP : set.P;
    }
    if (dir.u) return set.uK;
    if (dir.d) return set.dK;
    return dir.f ? set.fK : dir.b ? set.bK : set.K;
  }

  private turnTo(f: Fighter, o: Fighter, rate: number) {
    const d = wrap(Exact.atan2(o.x - f.x, o.z - f.z) - f.face);
    f.face = wrap(f.face + Math.max(-rate, Math.min(rate, d)));
  }

  private walk(f: Fighter, amount: number) {
    f.x += Exact.sin(f.face) * amount;
    f.z += Exact.cos(f.face) * amount;
  }

  private neutral(f: Fighter, o: Fighter) {
    if (this.phase !== 'fight') {
      if (f.state !== 'idle') this.set(f, 'idle');
      f.low = false;
      return;
    }
    if (this.training && !this.busy) f.power = POWER.max;
    if (f.buf?.btn === 'P' && f.buf.dir.d && !f.buf.dir.f && this.canPick(f)) { this.set(f, 'pickup'); f.buf = f.tap = null; f.low = !CHARS[f.char].cot; return; }
    const cmd = this.command(f, o);
    if (cmd) return this.startMove(f, cmd);
    const go = (s: State) => { if (f.state !== s) this.set(f, s); };
    if (f.prev.g) { f.low = f.dir.d; f.tap = null; return go('guard'); }
    if (f.tap) {
      const t = f.tap; f.tap = null; f.low = false;
      if (t === 'dash' || t === 'backdash') return this.set(f, t);
      // ↓ ↓ giữ là ngồi thiền, thả ngay là bước ngang ra ngoài
      if (t === 'stepOut') { this.set(f, 'zen'); f.stun = 0; f.low = true; return; }
      f.stepDir = -1;
      return this.set(f, 'step');
    }
    f.low = f.dir.d;
    if (f.dir.d) { go('crouch'); if (f.dir.f) this.walk(f, 0.012); return; }
    if (f.dir.f) { go('walkF'); return this.walk(f, 0.034); }
    if (f.dir.b) { go('walkB'); return this.walk(f, -0.027); }
    go('idle');
  }

  private slide(f: Fighter, friction: number) {
    f.x += f.vx; f.z += f.vz;
    f.vx *= friction; f.vz *= friction;
  }

  private update(f: Fighter, o: Fighter) {
    f.t++;
    switch (f.state) {
      case 'idle': case 'walkF': case 'walkB': case 'crouch': case 'guard':
        this.turnTo(f, o, 0.22);
        this.neutral(f, o);
        break;
      case 'dash': case 'backdash': {
        const c = f.state === 'dash' ? DASH : BACK, sign = f.state === 'dash' ? 1 : -1;
        this.turnTo(f, o, 0.1);
        this.walk(f, sign * 2 * (c.dist / c.len) * (1 - f.t / c.len));
        if (f.t >= c.len || (f.t >= c.cancel && (f.buf || f.prev.g))) this.neutral(f, o);
        if (f.t >= c.len) this.set(f, 'idle');
        break;
      }
      case 'step': {
        // ↑ rồi K ngay: đổi bước ngang thành đá bay
        if (f.t <= 6 && f.buf?.btn === 'K' && f.buf.dir.u) { this.startMove(f, setOf(f).uK); break; }
        const v = 2 * (STEP.dist / STEP.len) * (1 - f.t / STEP.len) * f.stepDir;
        const d = Exact.hypot(f.x - o.x, f.z - o.z) || 1;
        // đi vòng quanh đối thủ, giữ nguyên khoảng cách
        let tx = -(f.z - o.z) / d, tz = (f.x - o.x) / d;
        if (tx * this.view.x + tz * this.view.z < 0) { tx = -tx; tz = -tz; }
        const nx = f.x + tx * v - o.x, nz = f.z + tz * v - o.z, nd = Exact.hypot(nx, nz) || 1;
        f.x = o.x + (nx / nd) * d; f.z = o.z + (nz / nd) * d;
        this.turnTo(f, o, 0.3);
        if (f.t >= STEP.len || (f.t >= STEP.cancel && (f.buf || f.prev.g))) { this.neutral(f, o); }
        if (f.state === 'step' && f.t >= STEP.len) this.set(f, 'idle');
        break;
      }
      case 'attack': this.updateAttack(f, o); break;
      case 'hit': case 'block':
        this.slide(f, 0.88);
        f.y = Math.max(0, f.y - 0.05); // bị chặn giữa cú nhảy thì rơi xuống
        if (f.state === 'block') { f.low = f.dir.d; this.turnTo(f, o, 0.1); }
        if (f.t >= f.stun) { this.set(f, 'idle'); this.neutral(f, o); }
        break;
      case 'air': {
        f.x += f.vx; f.z += f.vz; f.y += f.vy;
        f.vy -= GRAVITY * (1 + f.juggle * 0.12);
        if (f.y <= 0 && f.vy < 0 && this.inside(f)) {
          f.y = 0;
          this.events.push({ type: 'land', x: f.x, z: f.z });
          if (f.hp > 0 && f.since.g <= 8 && this.phase === 'fight' && !(o.state === 'throwing' && o.move === 'hulk' && o.bash)) {
            this.set(f, 'getup'); f.t = 8; // chạm đất bấm G: bật dậy nhanh
          } else this.set(f, 'down');
          f.juggle = 0;
        }
        break;
      }
      case 'down':
        this.slide(f, 0.85);
        if (f.hp > 0 && this.phase === 'fight') {
          const wants = f.buf || f.prev.g || f.dir.u;
          if (f.t >= 60 || (f.t >= 28 && wants)) { this.set(f, 'getup'); f.buf = null; }
        }
        break;
      case 'getup':
        if (f.t > 8) this.turnTo(f, o, 0.16); // chống tay dậy rồi mới xoay
        f.low = false;
        if (f.t >= 28) { this.set(f, 'idle'); this.neutral(f, o); }
        break;
      case 'lag':
        if (f.t > DDOS.hold - 8) f.y = Math.max(0, f.y - 0.08);
        if (f.t >= DDOS.hold || this.phase !== 'fight') {
          f.y = 0; f.juggle = 0; this.set(f, 'idle');
          this.events.push({ type: 'ddos', what: 'back', x: f.x, y: 1.2, z: f.z, who: o.id });
        }
        break;
      case 'throwing': this.updateThrow(f, o); break;
      case 'call':
        this.turnTo(f, o, 0.1);
        if (this.bike?.owner === f.id) break;
        if (!this.busy && f.t >= RIDE.call && this.phase === 'fight') {
          const x = CHARS[f.char].set.X;
          x === 'zap' ? this.callSquad(f) : x === 'fan' ? this.callCrew(f) : x === 'mob' ? this.callMob(f) : x === 'toa' ? this.callCourt(f) : x === 'bot' ? this.callBot(f) : x === 'swoop' ? this.callSwoop(f) : this.callBike(f);
        }
        else if (f.t > RIDE.call + 5) this.set(f, 'idle');
        break;
      case 'zen': this.meditate(f, o); break;
      case 'pickup': {
        const c = this.carts[f.id];
        if (c) { // bước tới võng, xoay võng về phía mình đang nhìn rồi leo lên
          const k = 1 / Math.max(1, CART.mount - f.t + 1);
          f.x += (c.x - f.x) * k; f.z += (c.z - f.z) * k; c.h = wrap(c.h + wrap(f.face - c.h) * k);
          if (f.t < CART.mount) break;
          this.carts[f.id] = null; f.afoot = false;
          this.events.push({ type: 'cart', what: 'sit', x: f.x, y: 0.6, z: f.z, who: f.id });
          this.set(f, 'idle'); this.neutral(f, o);
          break;
        }
        const q = this.spears[f.id];
        if (q && f.t < SPEAR.grab && Exact.hypot(q.x - f.x, q.z - f.z) > 0.2) f.face = wrap(f.face + Math.max(-0.35, Math.min(0.35, wrap(Exact.atan2(q.x - f.x, q.z - f.z) - f.face))));
        if (f.t === SPEAR.grab && q) { this.spears[f.id] = null; f.armed = true; this.events.push({ type: 'spear', what: 'pick', x: q.x, y: 0.3, z: q.z, who: f.id }); }
        if (f.t >= SPEAR.pickup) { f.low = false; this.set(f, 'idle'); this.neutral(f, o); }
        break;
      }
      case 'cast': if (this.swoop) break;
        if (this.squad?.phase !== 'leave') this.turnTo(f, o, 0.12); break;
      case 'dismount':
        this.turnTo(f, o, 0.25);
        f.y = Math.max(0, 0.45 * (1 - f.t / 14) * (1 + f.t / 9));
        if (f.t >= RIDE.dismount) { f.y = 0; this.set(f, 'idle'); if (this.training) f.power = POWER.max; }
        break;
      case 'ringout':
        f.x += f.vx; f.z += f.vz; f.vx *= 0.97; f.vz *= 0.97;
        f.vy -= GRAVITY * 1.4; f.y = Math.max(-1.1, f.y + f.vy);
        break;
    }
  }

  private meditate(f: Fighter, o: Fighter) {
    this.turnTo(f, o, 0.1);
    if (f.t <= ZEN.tap) {
      const quick = this.command(f, o);
      if (quick) return this.startMove(f, quick); // ngồi, ngồi + đấm: ra đòn luôn
      if (!f.dir.d) { f.low = false; f.stepDir = 1; this.set(f, 'step'); }
      return;
    }
    f.low = false;
    if (f.stun > 0 || !f.dir.d || f.prev.g || f.buf) {
      if (++f.stun > ZEN.up) { f.stun = 0; this.set(f, 'idle'); this.neutral(f, o); }
      return;
    }
    if (f.t < ZEN.start) return;
    if (f.t === ZEN.start) this.events.push({ type: 'power', what: 'zen', who: f.id });
    this.gain(f, ZEN.gain);
  }

  private updateAttack(f: Fighter, o: Fighter) {
    const m = MOVES[f.move!];
    if (f.t === m.startup && !m.throwDir && f.move !== CHARS[f.char].set.X && f.move !== 'hulk' && f.move !== 'orb' && f.move !== 'ddos') this.gain(f, POWER.swing);
    // P+K+G thường không chạm cùng một khung: đang lỡ ra đòn khác thì đổi sang gọi xe
    if (f.buf?.btn === 'X' && f.t <= 5) return this.startMove(f, setOf(f).X!);
    // vừa ra đòn mà bấm thêm phím thứ hai trong 3 khung: đổi thành vật hoặc tuyệt chiêu
    if ((f.buf?.btn === 'T' || f.buf?.btn === 'S' || f.buf?.btn === 'KG' && f.move !== setOf(f).KG) && f.t <= 4 && !m.throwDir && !m.super && f.move !== 'hulk') return this.startMove(f, this.command(f, o)!);
    if (f.move === 'hulk') this.stalk(f, o);
    if (f.move === 'tram') this.gallop(f, o);
    if (f.move === 'orb') {
      const say = (what: 'charge' | 'born') => this.events.push({ type: 'orb', what, x: f.x, y: 1.2, z: f.z, who: f.id });
      if (f.t === 6) { f.power = Math.max(0, f.power - ORB.cost); say('charge'); } // muộn vài khung để còn kịp đổi sang P+K+G
      if (f.t === m.startup) { this.orbs[f.id] = { t: 0, a: f.face, x: f.x, z: f.z, hits: 0, cool: 0 }; say('born'); }
    }
    if (f.move === 'ddos') {
      const say = (what: 'type' | 'send' | 'miss') => this.events.push({ type: 'ddos', what, x: f.x, y: 1.2, z: f.z, who: f.id });
      if (f.t < m.startup - DDOS.lock) this.turnTo(f, o, 0.08);
      if (f.t === 6) { f.power = Math.max(0, f.power - DDOS.cost); say('type'); } // muộn vài khung để còn kịp đổi sang P+K+G
      else if (f.t === m.startup - DDOS.lock) say('send'); else if (f.t === m.startup + m.active && !f.connected) say('miss');
    }
    if (f.move === 'coffee') {
      const say = (what: 'offer' | 'toss') => this.events.push({ type: 'coffee', what, x: f.x, y: 1.2, z: f.z, who: f.id });
      if (f.t === 6) say('offer'); else if (f.t === COFFEE.toss) say('toss');
    }
    if (f.move === 'cable') {
      const C = CABLE, say = (what: 'open' | 'pull' | 'shut') => this.events.push({ type: 'hatch', what, x: f.x, y: 0.1, z: f.z, who: f.id });
      f.low = f.t >= C.duck && f.t < C.pull + 4; // đang cúi xuống miệng hầm
      if (f.t === C.open) say('open'); else if (f.t === C.pull) say('pull'); else if (f.t === total(m) - 4) say('shut');
      if (f.t > C.lunge && f.t <= m.startup) this.walk(f, C.step);
    }
    if (f.t === m.rise) f.low = false;
    if (m.circular) { if (f.t < m.startup) this.turnTo(f, o, 0.08); }
    else if (f.t <= 3) this.turnTo(f, o, 0.05);
    if (f.t <= m.startup) this.walk(f, m.advance / m.startup);
    if (m.hurl && f.t === m.startup) this.hurl(f, o);
    if (m.hop) {
      const end = m.startup + m.active + 4;
      const u = (f.t - 8) / (end - 8);
      f.y = u > 0 && u < 1 ? 4 * 0.45 * u * (1 - u) : 0;
    }
    const nx = f.buf && f.buf.btn !== 'T' && !f.buf.dir.d ? m.next?.[f.buf.btn] : undefined;
    if (nx && f.t >= m.startup + m.active + 2 && f.t <= m.startup + m.active + 8) return this.startMove(f, nx);
    if (f.t >= total(m)) {
      f.y = 0; f.low = false;
      this.set(f, 'idle');
      this.neutral(f, o);
    }
  }

  /** cởi áo, gồng, rồi lừ lừ bước tới; trừ năng lượng sau vài khung để còn kịp đổi sang P+K+G */
  private stalk(f: Fighter, o: Fighter) {
    const m = MOVES.hulk, C = HULK, say = (what: 'rip' | 'flex') => this.events.push({ type: 'buff', what, x: f.x, y: 1.2, z: f.z, who: f.id });
    if (f.t === 6) f.power = Math.max(0, f.power - C.cost);
    if (f.t === C.rip) say('rip');
    if (f.t === C.flex) say('flex');
    if (!f.home && f.t > C.off && f.t <= C.clear) this.walk(f, C.step / (C.clear - C.off));
    if (f.t < m.startup + m.active) this.turnTo(f, o, f.t < m.startup ? 0.05 : 0.02);
    if (f.t >= m.startup && f.t < m.startup + m.active) this.walk(f, C.speed);
  }

  /** ghì cương cho ngựa chồm lên hí, rồi phi thẳng tới; tới mép đài hoặc bị đỡ thì khựng lại */
  private gallop(f: Fighter, o: Fighter) {
    const m = MOVES.tram, C = TRAM, end = m.startup + m.active, say = (what: 'neigh' | 'run' | 'skid') => this.events.push({ type: 'steed', what, x: f.x, y: what === 'neigh' ? 1.6 : 0.1, z: f.z, who: f.id });
    if (f.t === C.neigh) say('neigh'); else if (f.t === m.startup) say('run');
    if (f.t < m.startup) this.turnTo(f, o, 0.07);
    else if (f.t < end && !f.connected) {
      this.walk(f, C.speed);
      const lim = RING - C.edge, dx = o.x - f.x, dz = o.z - f.z, past = dx * Exact.sin(f.face) + dz * Exact.cos(f.face) < -1.4;
      const off = (v: number, w: number) => Math.abs(v) > lim && v * w > 0.05; // chỉ khựng khi đang phi ra ngoài
      if (off(f.x, Exact.sin(f.face)) || off(f.z, Exact.cos(f.face))) { f.x = Math.max(-lim, Math.min(lim, f.x)); f.z = Math.max(-lim, Math.min(lim, f.z)); f.t = end; say('skid'); } else if (past) { f.t = end; say('skid'); }
    }
  }

  // ---------- va chạm ----------
  private inRange(a: Fighter, o: Fighter, reach: number, width: number) {
    const dx = o.x - a.x, dz = o.z - a.z, s = Exact.sin(a.face), c = Exact.cos(a.face);
    const fwd = dx * s + dz * c, lat = Math.abs(dx * c - dz * s);
    return fwd > -0.1 && fwd <= reach && lat <= width;
  }

  private resolveAttacks() {
    if (this.phase === 'intro' || this.phase === 'matchEnd') return;
    const hits: ((trade: boolean) => void)[] = [];
    const [a, b] = this.f;
    const grab = (f: Fighter, o: Fighter) => {
      if (f.state !== 'attack') return false;
      const m = MOVES[f.move!];
      return !!m.throwDir && f.t === m.startup && !o.low && this.inRange(f, o, m.reach, m.width) && (o.state === 'lag' || this.throwable(o));
    };
    const ga = grab(a, b), gb = grab(b, a);
    if (ga && gb) return this.breakThrow(a, b);
    if (ga || gb) { // người đứng hình thì không quật ngã được, chỉ ăn sát thương
      const [f, o] = ga ? [a, b] : [b, a];
      return o.state === 'lag' ? this.applyHit(f, o, f.move!, total(MOVES[f.move!]) - f.t, false, false) : this.beginThrow(f, o);
    }

    for (const f of this.f) {
      const o = this.f[1 - f.id];
      if (f.state !== 'attack' || f.connected) continue;
      const m = MOVES[f.move!];
      if (m.throwDir || m.hurl || m.cart || f.t < m.startup || f.t >= m.startup + m.active) continue;
      if (!this.inRange(f, o, m.reach, m.width)) continue;
      if (o.state === 'getup' || o.state === 'thrown' || o.state === 'throwing' || o.state === 'ringout') continue;
      if (o.state === 'cast' || o.state === 'mount' || o.state === 'ride' || (o.state === 'call' && this.bike)) continue;
      if (o.state === 'down' && (!m.ground || o.hp <= 0)) continue;
      if (o.state === 'air' && (m.height === 'low' || o.juggle >= MAX_JUGGLE || o.y > 1.7)) continue;
      const upright = o.state !== 'air' && o.state !== 'down';
      if (upright && m.height === 'high' && o.low) continue;
      if (upright && m.height === 'low' && o.y > 0.15) continue;
      const guarding = o.state === 'guard' || o.state === 'block';
      if (f.move === 'ddos' && (!upright || o.state === 'lag' || this.busy)) continue;
      if (m.climb && !upright) continue;
      const blocked = guarding && !m.climb && (m.height === 'low' ? o.low : !o.low);
      const om = o.state === 'attack' ? MOVES[o.move!] : null;
      const counter = !!om && o.t < om.startup + om.active || o.state === 'zen' && o.t > ZEN.tap;
      // chốt đòn ngay, vì hai bên có thể trúng nhau trong cùng một khung
      if (m.tram) f.t = m.startup + m.active - 1; // phi tới lúc nào thì khựng lại lúc đó
      const id = f.move!, rem = total(m) - f.t;
      hits.push(trade => {
        // hai bên cùng trúng thì tuyệt chiêu chỉ còn là một cú đá
        if (id === 'ddos') this.cut(f, o);
        else if (m.scissor && upright && !blocked && !trade) this.beginScissor(f, o);
        else if (id === 'hulk') { this.beginThrow(f, o); f.gripDist = this.dist(); this.hitstop = 5; } // đang gồng nên ăn đòn cùng lúc vẫn bóp
        else if (m.climb) { if (!trade) this.beginClimb(f, o); }
        else if (m.belt && upright && !blocked && !trade) this.beginChoke(f, o);
        else if ((m.hoist || m.legbar) && upright && !blocked && !trade) this.beginHoist(f, o);
        else if ((m.clinch || m.garlic || m.lock || m.drill || m.lash || m.tram) && upright && !blocked && !trade) this.beginClimb(f, o);
        else {
          if (m.super && !blocked) this.events.push({ type: 'super', x: o.x, y: 1.15, z: o.z, who: f.id });
          this.applyHit(f, o, id, rem, blocked, counter);
        }
      });
    }
    hits.forEach(h => h(hits.length > 1));
  }

  /** gói tin tới nơi: đối thủ đông cứng nguyên tư thế, đang làm gì cũng dở dang */
  private cut(a: Fighter, o: Fighter) {
    a.connected = true;
    this.set(o, 'lag');
    o.low = false; o.buf = o.tap = null; o.juggle = 0; o.stun = 0; o.vx = o.vy = o.vz = 0;
    this.hitstop = 8;
    this.last = { attacker: a.id, move: 'ddos', advantage: DDOS.hold - (total(MOVES.ddos) - a.t), damage: 0, result: 'hit' };
    this.events.push({ type: 'ddos', what: 'cut', x: o.x, y: 1.2, z: o.z, who: a.id });
  }

  private applyHit(a: Fighter, o: Fighter, id: MoveId, rem: number, blocked: boolean, counter: boolean) {
    const m = MOVES[id];
    a.connected = true;
    const s = Exact.sin(a.face), c = Exact.cos(a.face);
    const wasAir = o.state === 'air', wasDown = o.state === 'down';
    const hy = wasDown ? 0.25 : (m.height === 'high' ? 1.45 : m.height === 'mid' ? 1.15 : 0.5) + (wasAir ? o.y * 0.6 : 0);
    const near = CHARS[o.char].cot && !o.afoot && !wasAir && !wasDown ? -0.12 : 0.25; // người nằm võng ngả ra sau
    const at = { x: o.x - s * near, y: hy, z: o.z - c * near };

    if (blocked) {
      this.set(o, 'block');
      o.stun = Math.max(6, rem + m.onGuard);
      o.vx = s * (0.025 + m.push * 0.5); o.vz = c * (0.025 + m.push * 0.5);
      this.hitstop = 5;
      this.last = { attacker: a.id, move: id, advantage: o.stun - rem, damage: 0, result: 'guard' };
      this.events.push({ type: 'guard', ...at, power: m.damage, counter: false, who: a.id });
      if (CHARS[o.char].palm && !CHARS[a.char].palm && !m.ranged && a.state === 'attack') this.jolt(a, o, rem);
      return;
    }

    if (id === 'coffee') { o.stain = true; this.events.push({ type: 'coffee', what: 'stain', x: o.x - s * 0.15, y: hy + 0.05, z: o.z - c * 0.15, who: a.id }); }
    if (o.state === 'lag') {
      const soft = Math.max(1, Math.round(m.damage * Math.max(DDOS.floor, Exact.pow(DDOS.fade, o.juggle))));
      if (o.hp > soft) { // vẫn đứng hình, không khựng, không ngã, không văng
        o.hp -= soft; o.juggle++;
        this.hitstop = Math.min(9, 4 + Math.round(m.damage / 6));
        this.last = { attacker: a.id, move: id, advantage: DDOS.hold - o.t - rem, damage: soft, result: 'hit' };
        this.events.push({ type: 'hit', ...at, power: m.damage, counter: false, who: a.id });
        return;
      }
    }
    const scale = wasAir ? Exact.pow(0.75, o.juggle + 1) : wasDown ? 0.8 : counter ? 1.3 : 1;
    const dmg = Math.max(1, Math.round(m.damage * scale * (a.afoot && !m.cart ? CART.weak : 1)));
    if (o.state === 'attack' && o.move === 'hulk' && o.t >= HULK.flex && o.t < MOVES.hulk.startup + MOVES.hulk.active && !m.super) {
      const soft = Math.max(1, Math.round(MOVES[id].damage * HULK.tough));
      if (o.hp > soft) { // cơ bắp đang gồng: đau một nửa, không khựng
        o.hp -= soft; this.hitstop = 5;
        this.last = { attacker: a.id, move: id, advantage: null, damage: soft, result: 'hit' };
        this.events.push({ type: 'hit', ...at, power: Math.min(8, m.damage), counter: false, who: a.id });
        return;
      }
    }
    o.hp = Math.max(0, o.hp - dmg);
    o.y = Math.max(0, o.y);
    o.hitHeight = m.height;
    let effect: Effect = counter && m.counterEffect ? m.counterEffect : m.effect;
    if (o.hp <= 0 && !wasDown) effect = effect === 'launch' ? 'launch' : 'knockdown';
    let advantage: number | null = null;

    if (wasDown) {
      o.t = Math.min(o.t, 24);
    } else if (wasAir) {
      o.juggle++;
      o.vy = Math.max(0.03, 0.062 - o.juggle * 0.006);
      o.vx = s * (0.014 + m.push * 0.45); o.vz = c * (0.014 + m.push * 0.45);
      o.t = 0;
    } else if (effect === 'stun') {
      this.set(o, 'hit');
      o.low = false;
      o.stun = Math.max(6, rem + m.onHit + (counter ? 4 : 0));
      advantage = o.stun - rem;
      const v = m.push + 0.015;
      o.vx = s * v; o.vz = c * v;
    } else {
      this.set(o, 'air');
      o.low = false; o.juggle = 0;
      o.vy = effect === 'launch' ? (counter ? 0.106 : 0.098) : 0.052;
      const v = m.push * (counter ? 1.25 : 1);
      o.vx = s * v; o.vz = c * v;
    }
    this.hitstop = o.hp <= 0 ? 14 : Math.min(12, 5 + Math.round(m.damage / 5) + (counter ? 2 : 0));
    this.last = { attacker: a.id, move: id, advantage, damage: dmg, result: wasAir ? 'air' : counter ? 'counter' : 'hit' };
    this.events.push({ type: 'hit', ...at, power: m.damage, counter, who: a.id });
  }

  /** điện giật ngược người vừa đánh vào thế thủ; không bao giờ gây gục */
  private jolt(a: Fighter, o: Fighter, rem: number) {
    this.set(a, 'hit');
    a.low = false; a.buf = null; a.hitHeight = 'high'; a.vx = a.vz = 0;
    a.stun = a.jolt = rem + JOLT.stun;
    a.hp = Math.max(1, a.hp - JOLT.damage);
    this.hitstop = 7;
    this.last!.advantage = o.stun - a.stun;
    this.events.push({ type: 'zap', what: 'jolt', x: a.x, y: 1.2, z: a.z, who: o.id });
  }

  // ---------- vật ----------
  private throwable(o: Fighter) {
    if (this.isNeutral(o) || o.state === 'zen' || o.state === 'dash' || o.state === 'backdash') return true;
    if (o.state !== 'attack') return false;
    const m = MOVES[o.move!];
    // đòn đánh thắng vật: chỉ bắt được khi đối thủ đang thu đòn (hoặc cũng đang vật)
    return !!m.throwDir || o.t >= m.startup + m.active;
  }

  private beginThrow(a: Fighter, o: Fighter) {
    const move = a.move!;
    this.set(a, 'throwing');
    a.move = move;
    this.set(o, 'thrown');
    o.buf = null; o.low = false; o.y = 0; a.y = 0;
    a.face = Exact.atan2(o.x - a.x, o.z - a.z);
    o.face = wrap(a.face + Math.PI);
    this.events.push({ type: 'grab', x: o.x, y: 1.2, z: o.z });
  }

  private beginScissor(a: Fighter, o: Fighter) {
    this.beginThrow(a, o);
    a.gripDist = this.dist();
    a.y = 0.4;
    this.hitstop = 10;
    this.events.push({ type: 'super', x: o.x, y: 1.45, z: o.z, who: a.id });
  }

  private beginZap(a: Fighter, o: Fighter) {
    a.move = 'zap';
    this.beginThrow(a, o);
    this.hitstop = 8;
    this.events.push({ type: 'super', x: o.x, y: 1.2, z: o.z, who: a.id });
  }

  private beginChoke(a: Fighter, o: Fighter) {
    this.beginThrow(a, o);
    a.gripDist = this.dist();
    this.hitstop = 8;
    this.events.push({ type: 'super', x: o.x, y: 1.45, z: o.z, who: a.id });
  }

  private updateChoke(a: Fighter, o: Fighter) {
    const C = CHOKE, m = MOVES.choke, each = 5;
    const part = (from: number, to: number) => { const u = Math.max(0, Math.min(1, (a.t - from) / (to - from))); return u * u * (3 - 2 * u); };
    if (o.state === 'thrown') {
      // kéo đối thủ về phía mình (không bao giờ ra khỏi đài), xoay lưng lại, cuối cùng quay tít thêm vòng rưỡi
      const d = a.gripDist + (0.4 - a.gripDist) * part(C.spin, C.hold) + 0.5 * part(C.release, C.out);
      o.x = a.x + Exact.sin(a.face) * d; o.z = a.z + Exact.cos(a.face) * d;
      o.face = wrap(a.face + Math.PI + Math.PI * part(C.spin, C.hold) + 3 * Math.PI * part(C.release, C.out));
      const at = { x: o.x, y: 1.4, z: o.z, who: a.id }, k = a.t - C.hold;
      if (k > 0 && a.t < C.release && k % C.beat === 0) { o.hp = Math.max(1, o.hp - each); this.events.push({ type: 'choke', what: 'beat', ...at }); }
      if (a.t === C.release) this.events.push({ type: 'choke', what: 'whip', ...at });
      if (a.t >= C.out) {
        const beats = Math.floor((C.release - 1 - C.hold) / C.beat);
        o.hp = Math.max(0, o.hp - (m.damage - beats * each));
        this.set(o, 'air');
        o.juggle = 0; o.hitHeight = 'high'; o.vy = 0.055; o.vx = Exact.sin(a.face) * m.push; o.vz = Exact.cos(a.face) * m.push;
        this.hitstop = 9;
        this.last = { attacker: a.id, move: 'choke', advantage: null, damage: m.damage, result: 'hit' };
        this.events.push({ type: 'hit', ...at, power: 26, counter: false });
      }
    }
    if (a.t >= C.total) this.set(a, 'idle');
  }

  private beginClimb(a: Fighter, o: Fighter) {
    this.beginThrow(a, o);
    a.gripDist = this.dist();
    this.hitstop = 6;
    this.events.push({ type: 'super', x: o.x, y: 1.4, z: o.z, who: a.id });
  }

  private updateClinch(a: Fighter, o: Fighter) {
    const C = CLINCH, m = MOVES.clinch, each = 7;
    if (o.state === 'thrown') {
      // kéo đối thủ về phía mình nên không bao giờ ra khỏi đài
      const u = Math.min(1, a.t / C.pull), d = a.gripDist + Math.min(0, C.gap - a.gripDist) * u * u * (3 - 2 * u);
      o.x = a.x + Exact.sin(a.face) * d; o.z = a.z + Exact.cos(a.face) * d;
      const k = a.t - C.first, at = { x: a.x + Exact.sin(a.face) * d * 0.75, y: 1.02, z: a.z + Exact.cos(a.face) * d * 0.75, who: a.id };
      if (a.t >= C.last) {
        o.hp = Math.max(0, o.hp - (m.damage - C.hits * each));
        this.set(o, 'air');
        o.juggle = 0; o.hitHeight = 'mid'; o.vy = 0.075; o.vx = Exact.sin(a.face) * m.push; o.vz = Exact.cos(a.face) * m.push;
        this.hitstop = 11;
        this.last = { attacker: a.id, move: 'clinch', advantage: null, damage: m.damage, result: 'hit' };
        this.events.push({ type: 'pound', last: true, ...at }, { type: 'hit', ...at, power: 26, counter: false });
      } else if (k >= 0 && k % C.beat === 0 && k / C.beat < C.hits) {
        o.hp = Math.max(1, o.hp - each);
        this.hitstop = 3;
        this.events.push({ type: 'pound', last: false, ...at });
      }
    }
    if (a.t >= C.total) this.set(a, 'idle');
  }

  private updateGarlic(a: Fighter, o: Fighter) {
    const C = GARLIC, m = MOVES.garlic, each = 8;
    const part = (from: number, to: number) => { const u = Math.max(0, Math.min(1, (a.t - from) / (to - from))); return u * u * (3 - 2 * u); };
    if (o.state === 'thrown') {
      // chỉ kéo lại gần, lúc buông cũng không lùi quá chỗ đứng ban đầu, nên không ai rơi đài
      const near = Math.min(C.gap, a.gripDist), back = Math.max(near, Math.min(a.gripDist, C.gap + 0.35));
      const d = a.gripDist + (near - a.gripDist) * part(0, C.pull) + (back - near) * part(C.release, C.release + 18);
      o.x = a.x + Exact.sin(a.face) * d; o.z = a.z + Exact.cos(a.face) * d;
      const at = { x: o.x - Exact.sin(a.face) * 0.12, y: 1.5, z: o.z - Exact.cos(a.face) * 0.12, who: a.id }, k = a.t - C.first, c = a.t - C.release;
      if (a.t >= C.out) {
        o.hp = Math.max(0, o.hp - (m.damage - C.jams * each));
        this.set(o, 'air');
        o.juggle = 0; o.hitHeight = 'high'; o.vy = 0.05; o.vx = Exact.sin(a.face) * m.push; o.vz = Exact.cos(a.face) * m.push;
        this.hitstop = 6;
        this.last = { attacker: a.id, move: 'garlic', advantage: null, damage: m.damage, result: 'hit' };
        this.events.push({ type: 'garlic', what: 'spit', ...at }, { type: 'hit', ...at, power: 22, counter: false });
      } else if (k >= 0 && k % C.beat === 0 && k / C.beat < C.jams) {
        o.hp = Math.max(1, o.hp - each);
        this.hitstop = 3;
        this.events.push({ type: 'garlic', what: 'jam', ...at });
      } else if (c > 0 && c % C.cough === 0) this.events.push({ type: 'garlic', what: 'cough', ...at });
    }
    if (a.t >= C.total) this.set(a, 'idle');
  }

  private beginHoist(a: Fighter, o: Fighter) {
    this.beginThrow(a, o);
    a.gripDist = this.dist();
    this.hitstop = 5;
    this.events.push({ type: 'hoist', what: 'grab', x: o.x, y: 1.1, z: o.z, who: a.id });
  }

  /** Thầy Bảy dí dây điện: đối thủ dính chặt, giật từng nhịp rồi văng ra */
  private updateCable(a: Fighter, o: Fighter) {
    const C = CABLE, m = MOVES.cable, s = Exact.sin(a.face), c = Exact.cos(a.face), beats = Math.floor((C.blast - 1) / C.beat);
    if (o.state === 'thrown') {
      const u = Math.min(1, a.t / 7), d = a.gripDist + (C.gap - a.gripDist) * u * u * (3 - 2 * u);
      o.x = a.x + s * d; o.z = a.z + c * d; o.y = 0.08 * Math.min(1, a.t / 12);
      const at = { x: o.x, y: 1.15, z: o.z, who: a.id };
      if (a.t >= C.blast) {
        o.hp = Math.max(0, o.hp - (m.damage - beats * C.each));
        this.set(o, 'air');
        o.juggle = MAX_JUGGLE; o.hitHeight = 'mid'; o.vy = 0.065; o.vx = s * m.push; o.vz = c * m.push;
        this.hitstop = 9;
        this.last = { attacker: a.id, move: 'cable', advantage: null, damage: m.damage, result: 'hit' };
        this.events.push({ type: 'zap', what: 'blast', ...at }, { type: 'hit', ...at, power: 26, counter: false });
      } else if (a.t % C.beat === 0) { o.hp = Math.max(1, o.hp - C.each); this.events.push({ type: 'zap', what: 'beat', ...at }); }
    }
    if (a.t === C.total - 4) this.events.push({ type: 'hatch', what: 'shut', x: a.x, y: 0.1, z: a.z, who: a.id });
    if (a.t >= C.total) this.set(a, 'idle');
  }

  /** Thầy Ông Nội một tay bóp cổ nhấc bổng đối thủ, siết mấy cái rồi quẳng đi */
  private updateHulk(a: Fighter, o: Fighter) {
    const C = HULK, m = MOVES.hulk, s = Exact.sin(a.face), c = Exact.cos(a.face);
    const part = (from: number, to: number) => { const u = Math.max(0, Math.min(1, (a.t - from) / (to - from))); return u * u * (3 - 2 * u); };
    if (o.state === 'thrown') {
      const d = a.gripDist + (C.near - a.gripDist) * part(0, 10) - 0.12 * part(C.wind, C.toss - 5) + 0.3 * part(C.toss - 5, C.toss), k = a.t - C.first;
      o.x = a.x + s * d; o.z = a.z + c * d; o.y = C.high * part(8, C.lift);
      const at = { x: o.x, y: o.y + 1.3, z: o.z, who: a.id };
      if (a.t >= C.toss) {
        // còn nằm trên sàn thì để dành cú đập võng kết liễu; bay khỏi đài hoặc võng nằm chỗ khác thì thôi
        a.bash = !a.home && this.phase === 'fight' && this.lands(o, s * m.push, c * m.push, 0.06);
        const dmg = m.damage - C.squeezes * C.each - (a.bash ? C.hurt : C.bare);
        o.hp = Math.max(a.bash ? 1 : 0, o.hp - dmg);
        this.set(o, 'air');
        o.juggle = MAX_JUGGLE; o.hitHeight = 'high'; o.vy = 0.06; o.vx = s * m.push; o.vz = c * m.push;
        this.hitstop = 7;
        this.last = { attacker: a.id, move: 'hulk', advantage: null, damage: dmg + C.squeezes * C.each, result: 'throw' };
        this.events.push({ type: 'buff', what: 'toss', ...at }, { type: 'hit', ...at, power: 26, counter: false });
      } else if (k >= 0 && k % C.beat === 0 && k / C.beat < C.squeezes) {
        o.hp = Math.max(1, o.hp - C.each);
        this.events.push({ type: 'lock', what: 'squeeze', ...at });
      }
    } else if (a.bash && a.t <= C.slam + 20 && (o.state === 'air' || o.state === 'down')) this.heave(a, o);
    if (a.t >= (a.bash ? C.bashed : C.total)) this.set(a, 'idle');
  }

  /** bị quẳng với vận tốc này thì rơi xuống và trượt xong có còn trên sàn không */
  private lands(o: Fighter, vx: number, vz: number, vy: number) {
    let n = 0, y = o.y;
    for (; n < 120 && (y > 0 || vy >= 0); n++) { y += vy; vy -= GRAVITY * (1 + MAX_JUGGLE * 0.12); }
    const far = n + 7; // 7: đoạn trượt trên sàn
    return Math.abs(o.x + vx * far) < RING - 0.1 && Math.abs(o.z + vz * far) < RING - 0.1;
  }

  /** vác võng lên vai, bước tới người đang nằm, bổ xuống */
  private heave(a: Fighter, o: Fighter) {
    const C = HULK, m = MOVES.hulk;
    if (o.state === 'down') o.t = Math.min(o.t, a.t > C.slam ? 10 : 20); // choáng váng, chưa dậy được; ông nằm lại xong mới kịp đứng lên
    if (a.t > C.slam) return;
    if (a.t === C.shoulder) this.events.push({ type: 'buff', what: 'heave', x: a.x, y: 1.6, z: a.z, who: a.id });
    if (a.t > C.grab) this.turnTo(a, o, 0.05);
    if (a.t > C.shoulder && a.t <= C.swing) this.walk(a, (this.dist() - C.reach) / (C.swing - a.t + 1));
    if (a.t < C.slam) return;
    const at = { x: o.x + Exact.sin(a.face) * 0.5, y: 0.3, z: o.z + Exact.cos(a.face) * 0.5, who: a.id };
    if (this.phase === 'fight') {
      o.hp = Math.max(0, o.hp - C.hurt); o.t = 10;
      this.last = { attacker: a.id, move: 'hulk', advantage: null, damage: m.damage, result: 'throw' };
    }
    this.hitstop = o.hp <= 0 ? 14 : 10;
    this.events.push({ type: 'buff', what: 'bash', ...at }, { type: 'hit', ...at, power: 34, counter: false });
  }

  /** Ông Hội Đồng móc ba toong vào gáy, giật đối thủ chúi về phía mình rồi đạp bụng cho văng ra */
  private updateHook(a: Fighter, o: Fighter) {
    const C = HOOK, m = MOVES.baH, s = Exact.sin(a.face), c = Exact.cos(a.face);
    if (o.state === 'thrown') {
      const u = Math.max(0, Math.min(1, (a.t - C.pull) / (C.near - C.pull))), d = a.gripDist + Math.min(0, C.gap - a.gripDist) * u * u * (3 - 2 * u);
      o.x = a.x + s * d; o.z = a.z + c * d;
      const at = { x: a.x + s * d * 0.8, y: 1.05, z: a.z + c * d * 0.8, who: a.id };
      if (a.t === C.pull) { o.hp = Math.max(1, o.hp - C.yank); this.events.push({ type: 'pound', last: false, x: o.x, y: 1.4, z: o.z, who: a.id }); }
      if (a.t >= C.kick) {
        o.hp = Math.max(0, o.hp - (m.damage - C.yank));
        this.set(o, 'air');
        o.juggle = MAX_JUGGLE; o.hitHeight = 'mid'; o.vy = 0.06; o.vx = s * m.push; o.vz = c * m.push;
        this.hitstop = 9;
        this.last = { attacker: a.id, move: 'baH', advantage: null, damage: m.damage, result: 'hit' };
        this.events.push({ type: 'pound', last: true, ...at }, { type: 'hit', ...at, power: 24, counter: false });
      }
    }
    if (a.t >= C.total) this.set(a, 'idle');
  }

  /** Cô Mây kẹp hai chân ngang hông đối thủ, leo dây nhấc bổng lên, đu ra sau lấy đà rồi quăng */
  private updateHoist(a: Fighter, o: Fighter) {
    const C = HOIST, m = MOVES.toeH, s = Exact.sin(a.face), c = Exact.cos(a.face);
    const part = (from: number, to: number) => { const u = Math.max(0, Math.min(1, (a.t - from) / (to - from))); return u * u * (3 - 2 * u); };
    a.y = C.climb * (part(C.grab, C.up) - part(C.toss, C.total - 4));
    if (o.state === 'thrown') {
      const near = Math.min(C.gap, a.gripDist), d = a.gripDist + (near - a.gripDist) * part(0, C.grab) - 0.12 * part(C.up, C.back) + 0.45 * part(C.back, C.toss);
      o.x = a.x + s * d; o.z = a.z + c * d; o.y = C.lift * part(C.grab, C.up) + 0.12 * part(C.up, C.back) - 0.1 * part(C.back, C.toss);
      const at = { x: o.x, y: o.y + 1, z: o.z, who: a.id };
      if (a.t === C.grab) { o.hp = Math.max(1, o.hp - C.squeeze); this.hitstop = 3; this.events.push({ type: 'pound', last: false, ...at }); }
      if (a.t >= C.toss) {
        o.hp = Math.max(0, o.hp - (m.damage - C.squeeze));
        this.set(o, 'air');
        o.juggle = MAX_JUGGLE; o.hitHeight = 'mid'; o.vy = 0.045; o.vx = s * m.push; o.vz = c * m.push;
        this.hitstop = 6;
        this.last = { attacker: a.id, move: 'toeH', advantage: null, damage: m.damage, result: 'hit' };
        this.events.push({ type: 'hoist', what: 'toss', ...at }, { type: 'hit', ...at, power: 22, counter: false });
      }
    }
    if (a.t >= C.total) { a.y = 0; this.set(a, 'idle'); }
  }

  /** gậy ông đập lưng mày: ngồi nguyên trên võng, xoay đối thủ quay lưng lại mà quất */
  private updateLash(a: Fighter, o: Fighter) {
    const C = LASH, m = MOVES.lash, s = Exact.sin(a.face), c = Exact.cos(a.face);
    const part = (from: number, to: number) => { const u = Math.max(0, Math.min(1, (a.t - from) / (to - from))); return u * u * (3 - 2 * u); };
    if (o.state === 'thrown') {
      // chỉ kéo lại gần, không đẩy xa hơn chỗ đứng ban đầu nên không ai rơi đài giữa chừng
      const near = Math.min(C.gap, a.gripDist), d = a.gripDist + (near - a.gripDist) * (part(0, C.turn) - part(C.last, C.out));
      o.x = a.x + s * d; o.z = a.z + c * d;
      o.face = wrap(a.face + Math.PI + Math.PI * part(C.grab, C.turn) + 3 * Math.PI * part(C.last, C.out));
      const at = { x: o.x - s * 0.14, y: 1.22, z: o.z - c * 0.14, who: a.id }, k = a.t - C.first;
      const whack = (dmg: number, last: boolean) => {
        o.hp = Math.max(1, o.hp - dmg); this.hitstop = last ? 10 : 4;
        this.events.push({ type: 'pound', last, ...at }, { type: 'cane', what: 'whack', last, ...at });
      };
      if (a.t === C.grab) this.events.push({ type: 'cane', what: 'turn', ...at });
      if (a.t >= C.out) {
        o.hp = Math.max(0, o.hp - C.fall);
        this.set(o, 'air');
        o.juggle = 0; o.hitHeight = 'mid'; o.vy = 0.05; o.vx = s * m.push; o.vz = c * m.push;
        this.hitstop = 5;
        this.last = { attacker: a.id, move: 'lash', advantage: null, damage: m.damage, result: 'hit' };
        this.events.push({ type: 'hit', ...at, power: 18, counter: false });
      } else if (a.t === C.last) whack(m.damage - C.fall - C.hits * C.each, true);
      else if (k >= 0 && k % C.beat === 0 && k / C.beat < C.hits) whack(C.each, false);
    }
    if (a.t >= C.total) this.set(a, 'idle');
  }

  /** xoay đầu và đá ngựa: cả loạt đòn trong lúc đối thủ chưa kịp hoàn hồn */
  private updateDrill(a: Fighter, o: Fighter) {
    const spin = a.move === 'headS', C = spin ? HEADSPIN : HORSE, m = MOVES[a.move!], each = spin ? 8 : 9, s = Exact.sin(a.face), c = Exact.cos(a.face);
    if (o.state === 'thrown') {
      const u = Math.min(1, a.t / 12), near = Math.min(C.gap, a.gripDist), d = a.gripDist + (near - a.gripDist) * u;
      // vừa xoay vừa đẩy đối thủ lùi, tới sát mép thì dừng nên không ai rơi đài giữa chừng
      if (spin && a.t < C.last) {
        const nx = a.x + s * HEADSPIN.walk, nz = a.z + c * HEADSPIN.walk;
        if (Math.max(Math.abs(nx + s * d), Math.abs(nz + c * d)) < RING - 0.3) { a.x = nx; a.z = nz; }
      }
      o.x = a.x + s * d; o.z = a.z + c * d;
      const k = a.t - C.first, at = { x: o.x - s * 0.2, y: spin ? 1.2 : 0.95, z: o.z - c * 0.2, who: a.id };
      if (a.t >= C.last) {
        o.hp = Math.max(0, o.hp - (m.damage - C.hits * each));
        this.set(o, 'air');
        o.juggle = 0; o.hitHeight = 'mid'; o.vy = spin ? 0.05 : 0.06; o.vx = s * m.push; o.vz = c * m.push;
        this.hitstop = spin ? 9 : 14;
        this.last = { attacker: a.id, move: a.move!, advantage: null, damage: m.damage, result: 'hit' };
        this.events.push({ type: 'pound', last: true, ...at }, { type: 'hit', ...at, power: spin ? 24 : 34, counter: false });
      } else if (k >= 0 && k % C.beat === 0 && k / C.beat < C.hits) {
        o.hp = Math.max(1, o.hp - each);
        this.hitstop = spin ? 2 : 4;
        this.events.push({ type: 'pound', last: false, ...at });
        this.events.push({ type: 'hip', what: 'spin', ...at });
      }
    }
    if (a.t >= C.total) this.set(a, 'idle');
  }

  /** ngựa khựng lại, quay ngoắt mông về phía đối thủ rồi đá hậu bằng hai chân sau, cú chót hất văng */
  private updateTram(a: Fighter, o: Fighter) {
    const C = TRAM, m = MOVES.tram, s = Exact.sin(a.face), c = Exact.cos(a.face), lim = RING - 0.3;
    if (o.state === 'thrown') {
      const u = Math.min(1, a.t / 16), d = a.gripDist + (C.gap - a.gripDist) * u * u * (3 - 2 * u);
      // giữ đúng tầm vó; ở sát mép thì cả hai dịch dần vào trong, vì lúc quay mông đầu ngựa chìa ra phía sau
      if (a.t <= C.first) {
        const inside = (v: number, l: number) => Math.max(-l, Math.min(l, v)) - v, step = (v: number) => Math.max(-0.06, Math.min(0.06, v)), x = a.x + s * d, z = a.z + c * d;
        a.x += step(inside(x, lim) || inside(a.x, RING - 1.15)); a.z += step(inside(z, lim) || inside(a.z, RING - 1.15));
        o.x = a.x + s * d; o.z = a.z + c * d;
      }
      const k = a.t - C.first, at = { x: o.x - s * 0.15, y: 1.1, z: o.z - c * 0.15, who: a.id };
      if (a.t === 1) this.events.push({ type: 'steed', what: 'skid', x: a.x, y: 0.1, z: a.z, who: a.id });
      if (a.t >= C.last) {
        o.hp = Math.max(0, o.hp - (m.damage - C.hits * C.each));
        this.set(o, 'air');
        o.juggle = MAX_JUGGLE; o.hitHeight = 'mid'; o.vy = 0.07; o.vx = s * m.push; o.vz = c * m.push;
        this.hitstop = 14;
        this.last = { attacker: a.id, move: 'tram', advantage: null, damage: m.damage, result: 'hit' };
        this.events.push({ type: 'steed', what: 'kick', ...at }, { type: 'pound', last: true, ...at }, { type: 'hit', ...at, power: 34, counter: false });
      } else if (k >= 0 && k % C.beat === 0 && k / C.beat < C.hits) {
        o.hp = Math.max(1, o.hp - C.each);
        this.hitstop = 5;
        this.events.push({ type: 'steed', what: 'kick', ...at }, { type: 'pound', last: false, ...at });
      }
    }
    if (a.t >= C.total) this.set(a, 'idle');
  }

  private updateClimb(a: Fighter, o: Fighter) {
    const C = CLIMB, m = MOVES.climb, each = 7;
    const part = (from: number, to: number) => { const u = Math.max(0, Math.min(1, (a.t - from) / (to - from))); return u * u * (3 - 2 * u); };
    if (o.state === 'thrown') {
      const d = a.gripDist + (0.3 - a.gripDist) * part(0, C.up);
      a.x = o.x - Exact.sin(a.face) * d; a.z = o.z - Exact.cos(a.face) * d;
      a.y = C.lift * part(2, C.up);
      const k = a.t - C.first, at = { x: o.x, y: 1.66, z: o.z, who: a.id };
      if (a.t >= C.last) {
        o.hp = Math.max(0, o.hp - (m.damage - C.hits * each));
        this.set(o, 'air');
        o.juggle = 0; o.hitHeight = 'high'; o.vy = 0.03; o.vx = Exact.sin(a.face) * m.push; o.vz = Exact.cos(a.face) * m.push;
        this.hitstop = 12;
        this.last = { attacker: a.id, move: 'climb', advantage: null, damage: m.damage, result: 'hit' };
        this.events.push({ type: 'pound', last: true, ...at }, { type: 'hit', ...at, power: 30, counter: false });
      } else if (k >= 0 && k % C.beat === 0 && k / C.beat < C.hits) {
        o.hp = Math.max(1, o.hp - each);
        this.hitstop = 3;
        this.events.push({ type: 'pound', last: false, ...at });
      }
    } else {
      // đạp ra, lộn một vòng rồi tiếp đất; không lùi quá mép đài
      const u = Math.min(1, (a.t - C.last) / 20);
      if (u < 1) { const lim = RING - 0.1; a.x = Math.max(-lim, Math.min(lim, a.x - Exact.sin(a.face) * 0.04)); a.z = Math.max(-lim, Math.min(lim, a.z - Exact.cos(a.face) * 0.04)); }
      a.y = Math.max(0, C.lift * (1 - u) + 2 * u * (1 - u));
    }
    if (a.t >= C.total) { a.y = 0; this.set(a, 'idle'); }
  }

  // ---------- gọi đồ đệ ----------
  /** người đứng ở (tx, tz) trên đài, xuất phát từ khán đài theo hướng a */
  private helper(tx: number, tz: number, a: number): Helper {
    const dx = Exact.sin(a), dz = Exact.cos(a), p = tx * dx + tz * dz, s = -p + Math.sqrt(p * p - tx * tx - tz * tz + 8.5 * 8.5);
    const sx = tx + dx * s, sz = tz + dz * s;
    return { x: sx, y: GROUND, z: sz, face: wrap(a + Math.PI), tx, tz, sx, sz, run: 0 };
  }
  /** u = 0 dưới khán đài, 1 đúng chỗ đứng */
  private march(m: Helper, u: number, back: boolean) {
    const y = m.y, ox = m.x, oz = m.z;
    u = Math.max(0, Math.min(1, u));
    m.x = m.sx + (m.tx - m.sx) * u; m.z = m.sz + (m.tz - m.sz) * u; m.y = stepHeight(m.x, m.z, RING);
    m.run += Exact.hypot(m.x - ox, m.z - oz);
    if (u > 0 && u < 1) m.face = Exact.atan2(m.tx - m.sx, m.tz - m.sz) + (back ? Math.PI : 0);
    if (!back && y > 0 && m.y <= 0) this.events.push({ type: 'land', x: m.x, z: m.z });
  }
  /** đối thủ không đi xuyên qua đồ đệ */
  private bump(m: Helper, o: Fighter) {
    const dx = o.x - m.x, dz = o.z - m.z, d = Exact.hypot(dx, dz);
    if (d < 0.6 && d > 1e-3) { o.x += (dx / d) * (0.6 - d); o.z += (dz / d) * (0.6 - d); }
  }
  private lookAt(m: Helper, x: number, z: number) { m.face = wrap(m.face + wrap(Exact.atan2(x - m.x, z - m.z) - m.face) * 0.25); }

  private callSquad(f: Fighter) {
    const o = this.f[1 - f.id], A = Exact.atan2(f.x - o.x, f.z - o.z), lim = RING - 0.35, D = Math.PI / 180;
    const man = (sign: number): Helper => {
      // vây thành tam giác; sát mép đài thì khép góc lại cho đứng vừa
      let a = A, tx = 0, tz = 0;
      for (const deg of [120, 100, 80, 60, 40, 25]) {
        a = A + sign * deg * D; tx = o.x + Exact.sin(a) * 2; tz = o.z + Exact.cos(a) * 2;
        if (Math.max(Math.abs(tx), Math.abs(tz)) <= lim) break;
      }
      tx = Math.max(-lim, Math.min(lim, tx)); tz = Math.max(-lim, Math.min(lim, tz));
      return this.helper(tx, tz, a);
    };
    this.squad = { owner: f.id, phase: 'enter', t: 0, men: [man(1), man(-1)], ax: o.x, az: o.z };
    this.set(f, 'cast');
    this.events.push({ type: 'squad', what: 'enter', x: f.x, y: 1.5, z: f.z, who: f.id });
  }

  private updateSquad() {
    const q = this.squad;
    if (!q) return;
    const f = this.f[q.owner], o = this.f[1 - q.owner];
    const say = (what: Extract<GameEvent, { type: 'squad' }>['what']) => this.events.push({ type: 'squad', what, x: q.ax, y: 0, z: q.az, who: q.owner });
    const go = (p: Squad['phase']) => { q.phase = p; q.t = 0; };
    const place = (u: number, back: boolean) => q.men.forEach(m => this.march(m, u, back));
    const look = (m: Helper) => this.lookAt(m, q.ax, q.az);
    q.t++;
    if (q.phase === 'enter') {
      const u = (q.t - 12) / 68;
      place(u, false);
      q.ax = o.x; q.az = o.z;
      if (u >= 1) q.men.forEach(look);
      if (q.t >= SQUAD.enter) { go('charge'); say('charge'); }
    } else if (q.phase === 'charge') {
      if (q.t < SQUAD.lock) { q.ax = o.x; q.az = o.z; }
      if (q.t === SQUAD.lock) say('lock');
      q.men.forEach(look);
      for (const m of q.men) this.bump(m, o);
      if (q.t >= SQUAD.fire) {
        say('fire');
        const safe = ['down', 'getup', 'air', 'thrown', 'throwing', 'ringout'].includes(o.state);
        if (this.phase === 'fight' && !safe && Exact.hypot(o.x - q.ax, o.z - q.az) <= MOVES.zap.width) { this.beginZap(f, o); go('shock'); }
        else go('leave');
      }
    } else if (q.phase === 'shock') {
      if (o.state !== 'thrown') go('leave');
    } else {
      if (q.t >= SQUAD.rest && f.state === 'cast') this.set(f, 'idle');
      place(1 - (q.t - 26) / 62, true);
      if (q.t >= SQUAD.leave) { this.squad = null; if (this.training) f.power = POWER.max; }
    }
  }

  // ---------- gọi chú tiểu đánh hội đồng ----------
  private callMob(f: Fighter) {
    const o = this.f[1 - f.id], A = Exact.atan2(o.x - f.x, o.z - f.z), sx = Exact.sin(A), cz = Exact.cos(A), lim = RING - 0.3, keep = (v: number) => Math.max(-lim, Math.min(lim, v));
    const men = [[0.95, 0.15], [-0.95, 0.15], [1.5, -0.45], [-1.5, -0.45]].map(([side, fwd]) => {
      const tx = keep(f.x + cz * side + sx * fwd), tz = keep(f.z - sx * side + cz * fwd);
      return this.helper(tx, tz, A + Math.PI + (side > 0 ? -0.75 : 0.75) + (Math.abs(side) > 1.2 ? 0 : side > 0 ? -0.35 : 0.35));
    });
    this.mob = { owner: f.id, phase: 'enter', t: 0, men, ax: o.x, az: o.z };
    this.set(f, 'cast');
    this.events.push({ type: 'mob', what: 'enter', x: f.x, y: 1.5, z: f.z, who: f.id });
  }

  private updateMobbing() {
    const q = this.mob; if (!q) return;
    const f = this.f[q.owner], o = this.f[1 - q.owner], C = MOB;
    const say = (what: 'rush' | 'lock' | 'miss') => this.events.push({ type: 'mob', what, x: q.ax, y: 0, z: q.az, who: q.owner });
    const go = (p: Mob['phase']) => { q.phase = p; q.t = 0; if (p === 'leave') for (const m of q.men) { m.tx = m.x; m.tz = m.z; } };
    q.t++;
    if (q.phase === 'enter') {
      q.men.forEach((m, i) => { const u = (q.t - 6 - i * 4) / 62; this.march(m, u, false); if (u >= 1) this.lookAt(m, o.x, o.z); });
      q.ax = o.x; q.az = o.z;
      if (q.t >= C.enter) { go('rush'); say('rush'); }
    } else if (q.phase === 'rush') {
      if (q.t < C.lock) { q.ax = o.x; q.az = o.z; }
      if (q.t === C.lock) say('lock');
      const u = Math.max(0, (q.t - 8) / (C.hit - 8)), e = u * u * (3 - 2 * u), A = Exact.atan2(f.x - q.ax, f.z - q.az);
      q.men.forEach((m, i) => {
        const a = A + [0.8, -0.8, 2.45, -2.45][i], ox = m.x, oz = m.z;
        // hai người vòng ra sau lưng thì chạy rộng ra cho khỏi xuyên qua đối thủ
        const wide = i > 1 ? 4 * e * (1 - e) * 0.75 : 0, lim = RING - 0.2, keep = (v: number) => Math.max(-lim, Math.min(lim, v)), sx = keep(q.ax + Exact.sin(a) * (C.ring + wide)), sz = keep(q.az + Exact.cos(a) * (C.ring + wide));
        m.x = m.tx + (sx - m.tx) * e; m.z = m.tz + (sz - m.tz) * e; m.run += Exact.hypot(m.x - ox, m.z - oz); m.y = stepHeight(m.x, m.z, RING);
        this.lookAt(m, q.ax, q.az);
      });
      if (q.t >= C.hit) {
        const safe = ['down', 'getup', 'air', 'thrown', 'throwing', 'ringout'].includes(o.state);
        if (this.phase === 'fight' && !safe && Exact.hypot(o.x - q.ax, o.z - q.az) <= MOVES.mob.width) {
          if ((o.state === 'guard' || o.state === 'block') && !o.low) { this.applyHit(f, o, 'mob', 0, true, false); go('leave'); }
          else { this.beginMob(f, o); go('beat'); }
        } else { say('miss'); go('leave'); }
      }
    } else if (q.phase === 'beat') {
      q.men.forEach(m => this.lookAt(m, o.x, o.z));
      if (o.state !== 'thrown' && q.t > C.last + 12) go('leave');
    } else {
      if (q.t >= C.rest && f.state === 'cast') this.set(f, 'idle');
      q.men.forEach(m => this.march(m, 1 - (q.t - 26) / 62, true));
      if (q.t >= C.leave) { this.mob = null; if (this.training) f.power = POWER.max; }
    }
  }

  private beginMob(a: Fighter, o: Fighter) {
    a.move = 'mob';
    this.beginThrow(a, o);
    this.hitstop = 6;
    this.events.push({ type: 'super', x: o.x, y: 1.2, z: o.z, who: a.id });
  }

  private updateMob(a: Fighter, o: Fighter) {
    const C = MOB, m = MOVES.mob, each = 5;
    if (o.state === 'thrown') {
      const k = a.t - C.first, i = k / C.beat, at = { x: o.x + Exact.sin(k * 2.4) * 0.16, y: 0.75 + ((k * 7) % 5) * 0.12, z: o.z + Exact.cos(k * 1.7) * 0.16, who: a.id };
      if (a.t >= C.last) {
        o.hp = Math.max(0, o.hp - (m.damage - C.beats * each));
        this.set(o, 'air');
        o.juggle = 0; o.hitHeight = 'mid'; o.vy = 0.075; o.vx = Exact.sin(a.face) * m.push; o.vz = Exact.cos(a.face) * m.push;
        this.hitstop = 12;
        this.last = { attacker: a.id, move: 'mob', advantage: null, damage: m.damage, result: 'hit' };
        this.events.push({ type: 'pound', last: true, ...at }, { type: 'hit', ...at, power: 28, counter: false });
      } else if (k >= 0 && k % C.beat === 0 && i < C.beats) {
        o.hp = Math.max(1, o.hp - each); // chỉ gục ở cú chót
        this.events.push({ type: 'pound', last: false, ...at });
      }
    }
    if (a.t >= C.total) this.set(a, 'idle');
  }

  // ---------- mời phán quan xử án ----------
  private callCourt(f: Fighter) {
    const o = this.f[1 - f.id], N = Math.PI, lo = Math.min(f.z, o.z), hi = Math.max(f.z, o.z), shift = Math.max(0, Math.min(-2.6 - lo, 4.6 - hi)), mid = (f.x + o.x) / 2, z = -4.4;
    // chỗ phán quan đứng: giữa hai người, vướng ai thì dạt sang bên
    const room = (x: number) => Math.min(...[f, o].map(p => Exact.hypot(p.x - x, p.z + shift - z))), keep = (x: number) => Math.max(-3.7, Math.min(3.7, x)), spots = [mid, mid + 2.2, mid - 2.2, 3.7, -3.7].map(keep);
    const x = spots.find(p => room(p) >= 1.4) ?? spots.reduce((a, b) => (room(b) > room(a) ? b : a));
    this.court = { owner: f.id, phase: 'enter', t: 0, judge: this.helper(x, z, N), men: [this.helper(x + 0.95, z + 0.25, N), this.helper(x - 0.95, z + 0.25, N)], ax: o.x, az: o.z, shift };
    this.set(f, 'cast');
    this.events.push({ type: 'court', what: 'enter', x, y: 1.5, z, who: f.id });
  }

  private updateCourt() {
    const q = this.court; if (!q) return;
    const f = this.f[q.owner], o = this.f[1 - q.owner], C = COURT, SLIDE = 40;
    const say = (what: Extract<GameEvent, { type: 'court' }>['what']) => this.events.push({ type: 'court', what, x: q.ax, y: 0, z: q.az, who: q.owner });
    const go = (p: Court['phase']) => { q.phase = p; q.t = 0; if (p === 'leave') for (const m of q.men) { m.tx = m.x; m.tz = m.z; } };
    /** cả hai quay về phía chủ tọa: 0 là vẫn nhìn nhau, 1 là nhìn thẳng hướng bắc */
    const heed = (u: number) => {
      u = Math.max(0, Math.min(1, u)); u = u * u * (3 - 2 * u);
      for (const [a, b] of [[f, o], [o, f]]) if (a.state === 'cast' || a.state === 'idle') { const h = Exact.atan2(b.x - a.x, b.z - a.z); a.face = wrap(h + wrap(Math.PI - h) * u); }
    };
    q.t++;
    if (q.phase === 'enter' || q.phase === 'trial') {
      if (q.phase === 'enter') {
        if (q.t <= SLIDE && q.shift > 0) for (const p of [f, o]) if (p.state !== 'ringout') p.z += q.shift / SLIDE;
        this.march(q.judge, (q.t - 2) / 70, false);
        q.men.forEach((m, i) => this.march(m, (q.t - 8 - i * 4) / 62, false));
        heed((q.t - 6) / 34);
        if (q.t >= C.enter) { go('trial'); say('plead'); }
      } else {
        heed(q.t < C.back ? 1 : 1 - (q.t - C.back) / (C.trial - C.back));
        if (q.t === C.toss) say('verdict');
        if (q.t >= C.trial) { go('rush'); say('rush'); }
      }
      q.ax = o.x; q.az = o.z;
      if (q.phase !== 'enter' || q.t > 74) for (const m of [q.judge, ...q.men]) this.lookAt(m, (f.x + o.x) / 2, (f.z + o.z) / 2);
      for (const m of [q.judge, ...q.men]) { this.bump(m, o); this.bump(m, f); }
    } else if (q.phase === 'rush') {
      if (q.t < C.lock) { q.ax = o.x; q.az = o.z; }
      if (q.t === C.lock) say('lock');
      const u = Math.max(0, (q.t - 6) / (C.hit - 6)), e = u * u * (3 - 2 * u), lim = RING - 0.2, keep = (v: number) => Math.max(-lim, Math.min(lim, v));
      q.men.forEach((m, i) => {
        const ox = m.x, oz = m.z, side = i ? -1 : 1;
        m.x = m.tx + (keep(q.ax + side * (C.side + 1.6 * e * (1 - e))) - m.tx) * e; m.z = m.tz + (q.az - m.tz) * e;
        m.run += Exact.hypot(m.x - ox, m.z - oz); m.y = stepHeight(m.x, m.z, RING);
        this.lookAt(m, q.ax, q.az);
      });
      if (q.t >= C.hit) {
        const safe = ['down', 'getup', 'air', 'thrown', 'throwing', 'ringout'].includes(o.state);
        if (this.phase === 'fight' && !safe && Exact.hypot(o.x - q.ax, o.z - q.az) <= MOVES.toa.width) {
          if ((o.state === 'guard' || o.state === 'block') && !o.low) { this.applyHit(f, o, 'toa', 0, true, false); go('leave'); }
          else {
            f.move = 'toa'; this.beginThrow(f, o); this.hitstop = 5; go('beat');
            this.events.push({ type: 'super', x: o.x, y: 1.2, z: o.z, who: f.id });
          }
        } else { say('miss'); go('leave'); }
      }
    } else if (q.phase === 'beat') {
      q.men.forEach((m, i) => { m.x += (o.x + (i ? -1 : 1) * C.side - m.x) * 0.2; m.z += (o.z - m.z) * 0.2; this.lookAt(m, o.x, o.z); });
      if (o.state !== 'thrown' && q.t > C.last + 16) go('leave');
    } else {
      if (q.t >= C.rest && f.state === 'cast') this.set(f, 'idle');
      for (const m of [q.judge, ...q.men]) this.march(m, 1 - (q.t - 26) / 62, true);
      if (q.t >= C.leave) { this.court = null; if (this.training) f.power = POWER.max; }
    }
  }

  /** nọc xuống sàn, đầu hướng về phía chủ tọa, đánh đủ mười hèo; chỉ gục ở hèo chót */
  private updateFlog(a: Fighter, o: Fighter) {
    const C = COURT, m = MOVES.toa;
    if (o.state === 'thrown') {
      if (a.t <= C.press) { // kéo vào cách mép một mét cho đủ chỗ nằm. face quay về nam, tư thế nằm sấp tự lật thêm nửa vòng nên đầu ở phía bắc
        const lim = RING - 1.1, k = 1 / (C.press - a.t + 1), keep = (v: number) => Math.max(-lim, Math.min(lim, v));
        o.x += (keep(o.x) - o.x) * k; o.z += (keep(o.z) - o.z) * k;
        o.face = wrap(o.face + wrap(-o.face) / Math.max(1, 15 - a.t));
      }
      const k = a.t - C.first, at = { x: o.x, y: 0.3, z: o.z, who: a.id };
      if (a.t >= C.last) {
        o.hp = Math.max(0, o.hp - (m.damage - C.hits * C.each));
        this.set(o, 'down'); o.vx = o.vz = 0;
        this.hitstop = 10;
        this.last = { attacker: a.id, move: 'toa', advantage: null, damage: m.damage, result: 'hit' };
        this.events.push({ type: 'pound', last: true, ...at }, { type: 'cane', what: 'whack', last: true, ...at }, { type: 'hit', ...at, power: 28, counter: false });
      } else if (k >= 0 && k % C.beat === 0 && k / C.beat < C.hits) {
        o.hp = Math.max(1, o.hp - C.each); this.hitstop = 2;
        this.events.push({ type: 'pound', last: false, ...at }, { type: 'cane', what: 'whack', last: false, ...at });
      }
    } else if (o.state === 'down' && a.t < C.total - 4) o.t = Math.min(o.t, 20);
    if (a.t >= C.total) this.set(a, 'idle');
  }

  // ---------- đu dây lao tới sút ----------
  private callSwoop(f: Fighter) {
    const o = this.f[1 - f.id];
    this.swoop = { owner: f.id, phase: 'wind', t: 0, ox: f.x, oz: f.z, h: Exact.atan2(o.x - f.x, o.z - f.z), s: 0, near: Math.max(0, Math.min(1.1, this.dist() - 1)), end: 0, done: false };
    this.set(f, 'cast');
  }

  private updateSwoop() {
    const q = this.swoop; if (!q) return;
    const f = this.f[q.owner], o = this.f[1 - q.owner], C = SWOOP, was = q.s;
    if (f.state !== 'cast') { this.swoop = null; return; }
    const say = (what: Extract<GameEvent, { type: 'swoop' }>['what']) => this.events.push({ type: 'swoop', what, x: f.x, y: f.y + 1, z: f.z, who: q.owner });
    const go = (p: Swoop['phase']) => { q.phase = p; q.t = 0; }, soft = (u: number) => u * u * (3 - 2 * u);
    q.t++;
    if (q.phase === 'wind' || (q.phase === 'aim' && q.t < C.lock)) q.h = wrap(q.h + Math.max(-0.05, Math.min(0.05, wrap(Exact.atan2(o.x - q.ox, o.z - q.oz) - q.h))));
    if (q.phase === 'wind') {
      const at = (i: number) => (C.sway[i][1] > 0 ? C.sway[i][1] * q.near : C.sway[i][1]);
      for (let i = 1; i < C.sway.length; i++) if (q.t > C.sway[i - 1][0] && q.t <= C.sway[i][0]) {
        const a = C.sway[i - 1][0]; q.s = at(i - 1) + (at(i) - at(i - 1)) * soft((q.t - a) / (C.sway[i][0] - a));
        if (q.t === a + 1) say('sway');
      }
      if (q.t >= C.wind) go('aim');
    } else if (q.phase === 'aim') {
      if (q.t === C.lock) say('lock');
      if (q.t >= C.fire) { q.end = Exact.hypot(o.x - q.ox, o.z - q.oz) + C.past; say('go'); go('fly'); }
    } else if (q.phase === 'fly') {
      const u = q.t / C.fly, from = C.sway[C.sway.length - 1][1];
      q.s = from + (q.end - from) * u * (0.35 + 0.65 * u);
      const s = Exact.sin(q.h), c = Exact.cos(q.h), dx = o.x - q.ox, dz = o.z - q.oz, fwd = dx * s + dz * c, lat = Math.abs(dx * c - dz * s);
      if (!q.done && this.phase === 'fight' && fwd > was - 0.1 && fwd <= q.s + C.foot && lat <= MOVES.swoop.width && !['down', 'getup', 'air', 'thrown', 'throwing', 'ringout'].includes(o.state)) { q.done = true; this.swoopKick(q, o, s, c); }
      if (q.t >= C.fly) { if (!q.done) say('miss'); go('leave'); }
    } else {
      q.s = q.end * (1 - soft(Math.min(1, q.t / (C.leave - 8))));
      if (q.t >= C.leave) { f.x = q.ox; f.z = q.oz; f.y = 0; this.swoop = null; this.set(f, 'idle'); if (this.training) f.power = POWER.max; return; }
    }
    f.face = q.h; f.x = q.ox + Exact.sin(q.h) * q.s; f.z = q.oz + Exact.cos(q.h) * q.s; f.y = q.s * q.s * C.arc;
  }

  private swoopKick(q: Swoop, o: Fighter, s: number, c: number) {
    const m = MOVES.swoop, at = { x: o.x - s * 0.2, y: 1.25, z: o.z - c * 0.2, who: q.owner };
    if ((o.state === 'guard' || o.state === 'block') && !o.low) {
      this.set(o, 'block'); o.stun = 26; o.vx = s * 0.09; o.vz = c * 0.09; o.hp = Math.max(1, o.hp - SWOOP.chip); this.hitstop = 8;
      this.last = { attacker: q.owner, move: 'swoop', advantage: null, damage: SWOOP.chip, result: 'guard' };
      this.events.push({ type: 'guard', ...at, power: 24, counter: false });
      return;
    }
    o.hp = Math.max(0, o.hp - m.damage);
    this.set(o, 'air');
    o.low = false; o.buf = null; o.juggle = 0; o.hitHeight = 'high'; o.y = 0; o.vy = 0.075; o.vx = s * m.push; o.vz = c * m.push;
    this.hitstop = 15;
    this.last = { attacker: q.owner, move: 'swoop', advantage: null, damage: m.damage, result: 'hit' };
    this.events.push({ type: 'super', ...at }, { type: 'hit', ...at, power: 32, counter: false });
  }

  // ---------- gọi robot ----------
  private callBot(f: Fighter) {
    const o = this.f[1 - f.id], [x, z] = this.beside(f, o);
    this.bot = { owner: f.id, phase: 'code', t: 0, x, y: 99, z, face: Exact.atan2(o.x - x, o.z - z), ax: o.x, az: o.z };
    this.set(f, 'cast');
  }

  private updateBot() {
    const q = this.bot; if (!q) return;
    const f = this.f[q.owner], o = this.f[1 - q.owner], C = BOT;
    const say = (what: Extract<GameEvent, { type: 'bot' }>['what'], x = q.x, y = 0, z = q.z) => this.events.push({ type: 'bot', what, x, y, z, who: q.owner });
    const go = (p: Bot['phase']) => { q.phase = p; q.t = 0; };
    q.t++;
    if (q.phase === 'code') {
      if (q.t % C.key === 0 && q.t < C.granted - 12) say('key', f.x, 1.1, f.z);
      if (q.t === C.granted) say('granted', f.x, 1.5, f.z);
      if (q.t >= C.code) go('drop');
    } else if (q.phase === 'drop') {
      const u = Math.min(1, q.t / C.fall); q.y = 11 * (1 - u * u);
      if (q.t === C.fall) say('enter');
      if (q.t >= C.stand) go('aim');
    } else if (q.phase === 'aim') {
      if (q.t < C.lock) { q.ax = o.x; q.az = o.z; q.face = Exact.atan2(o.x - q.x, o.z - q.z); }
      if (q.t === C.lock) say('lock', q.ax, 0, q.az);
      this.shove(q, o);
      if (q.t >= C.fire) go('fire');
    } else if (q.phase === 'fire') {
      const i = (q.t - 1) / C.beat;
      if (i < C.shots && (q.t - 1) % C.beat === 0) this.shoot(q, o, i === C.shots - 1);
      this.shove(q, o);
      if (q.t >= C.beat * C.shots + 8) { say('leave'); go('leave'); }
    } else {
      if (q.t >= C.rest && f.state === 'cast') this.set(f, 'idle');
      const u = Math.max(0, q.t - 24) / (C.leave - 24); q.y = 11 * u * u;
      if (q.y < 1.8) this.shove(q, o);
      if (q.t >= C.leave) { this.bot = null; if (this.training) f.power = POWER.max; }
    }
  }
  /** không ai đi xuyên qua robot */
  private shove(q: Bot, o: Fighter) {
    const dx = o.x - q.x, dz = o.z - q.z, d = Exact.hypot(dx, dz);
    if (d < 0.75 && d > 1e-3) { o.x += (dx / d) * (0.75 - d); o.z += (dz / d) * (0.75 - d); }
  }

  /** một viên đạn: đứng trong làn đạn thì trúng; thủ thì chỉ sứt chút máu, bước ngang thì né hết */
  private shoot(q: Bot, o: Fighter, last: boolean) {
    const m = MOVES.bot, s = Exact.sin(q.face), c = Exact.cos(q.face), dx = o.x - q.x, dz = o.z - q.z, fwd = dx * s + dz * c, lat = Math.abs(dx * c - dz * s);
    const hit = this.phase === 'fight' && fwd > 0 && lat <= m.width && !['down', 'getup', 'air', 'thrown', 'throwing', 'ringout'].includes(o.state);
    this.events.push({ type: 'bot', what: 'shot', x: q.x, y: 1.3, z: q.z, who: q.owner, d: hit ? fwd : 12 });
    if (!hit) return;
    const at = { x: o.x - s * 0.2, y: last ? 1.25 : 1.05 + (this.bot!.t % 3) * 0.16, z: o.z - c * 0.2, who: q.owner };
    if ((o.state === 'guard' || o.state === 'block') && !o.low) {
      this.set(o, 'block'); o.stun = BULLET_BLOCK; o.vx = o.vz = 0; o.hp = Math.max(1, o.hp - 1);
      this.last = { attacker: q.owner, move: 'bot', advantage: null, damage: 1, result: 'guard' };
      this.events.push({ type: 'guard', ...at, power: BOT.each, counter: false });
      return;
    }
    const damage = last ? m.damage - BOT.each * (BOT.shots - 1) : BOT.each;
    o.hp = Math.max(last ? 0 : 1, o.hp - damage); // chỉ gục ở viên chót
    o.low = false; o.buf = null; o.y = 0; o.hitHeight = last || q.t % 2 ? 'high' : 'mid';
    this.last = { attacker: q.owner, move: 'bot', advantage: null, damage: last ? m.damage : damage, result: 'hit' };
    if (o.state === 'lag' && o.hp > 0) this.events.push({ type: 'hit', ...at, power: last ? 30 : BOT.each, counter: false });
    else if (last) {
      this.set(o, 'air'); o.juggle = 0; o.vy = 0.066; o.vx = s * m.push; o.vz = c * m.push; this.hitstop = 13;
      this.events.push({ type: 'super', ...at }, { type: 'hit', ...at, power: 30, counter: false });
    } else {
      this.set(o, 'hit'); o.stun = 14; o.vx = o.vz = 0; // không đẩy, kẻo đứng sát mép là rơi đài trước viên chót
      this.events.push({ type: 'hit', ...at, power: BOT.each, counter: false });
    }
  }

  // ---------- gọi đệ ném chai ----------
  /** chỗ đứng cho người trợ giúp, cạnh người gọi */
  private beside(f: Fighter, o: Fighter): [number, number] {
    const d = this.dist() || 1, fx = (o.x - f.x) / d, fz = (o.z - f.z) / d, lim = RING - 0.35;
    // đứng chếch sau lưng Khá, ưu tiên phía máy quay; vướng mép đài thì đổi bên hoặc nhích lên
    let tx = f.x, tz = f.z, best = 99;
    for (const back of [0.6, 0, -0.5]) for (const s of [1, -1]) {
      const x = f.x - fx * back + this.view.x * s * 0.95, z = f.z - fz * back + this.view.z * s * 0.95;
      const over = Math.max(0, Math.abs(x) - lim) + Math.max(0, Math.abs(z) - lim);
      if (over < best - 1e-6) { best = over; tx = x; tz = z; }
    }
    return [Math.max(-lim, Math.min(lim, tx)), Math.max(-lim, Math.min(lim, tz))];
  }
  private callCrew(f: Fighter) {
    const o = this.f[1 - f.id], [tx, tz] = this.beside(f, o);
    this.crew = { owner: f.id, phase: 'enter', t: 0, man: this.helper(tx, tz, Exact.atan2(tx - o.x, tz - o.z)), ax: o.x, az: o.z, bottle: null };
    this.set(f, 'cast');
  }

  /** đang tay không và dao của mình nằm trong tầm với; hoặc đang đứng ngay cạnh võng của mình */
  canPick(f: Fighter) {
    const c = this.carts[f.id];
    if (c) return c.phase === 'rest' && Exact.hypot(c.x - f.x, c.z - f.z) <= CART.near;
    const q = this.spears[f.id];
    return !f.armed && q?.phase === 'rest' && Exact.hypot(q.x - f.x, q.z - f.z) <= SPEAR.near;
  }

  private hurl(f: Fighter, o: Fighter) {
    const sx = Exact.sin(f.face), sz = Exact.cos(f.face), edge = RING - 0.3;
    // từ tay tới mép đài theo hướng phóng; dao luôn cắm lại trong đài để còn nhặt được
    const ray = Math.min(...([[f.x, sx], [f.z, sz]] as const).map(([p, d]) => (Math.abs(d) < 1e-4 ? 99 : ((d > 0 ? edge : -edge) - p) / d)));
    f.armed = false; f.connected = true;
    this.spears[f.id] = { phase: 'fly', t: 0, x: f.x, z: f.z, h: f.face, s: 0.5 + SPEAR.tip, end: Math.max(0.6, Math.min(ray, this.dist() + SPEAR.past)), stuck: true };
    this.events.push({ type: 'spear', what: 'throw', x: f.x + sx * 0.5, y: 1.45, z: f.z + sz * 0.5, who: f.id });
  }

  private updateSpears() {
    for (const f of this.f) {
      const q = this.spears[f.id], o = this.f[1 - f.id], m = MOVES.hurl;
      if (!q) continue;
      q.t++;
      if (q.phase === 'rest') continue;
      const sx = Exact.sin(q.h), sz = Exact.cos(q.h), say = (what: 'stick' | 'drop') => this.events.push({ type: 'spear', what, x: q.x, y: 0.05, z: q.z, who: f.id });
      if (q.phase === 'fall') { if (q.t >= SPEAR.fall) { q.phase = 'rest'; q.t = 0; say('drop'); } continue; }
      // (x, z) lúc bay là chỗ người phóng đã đứng
      const dx = o.x - q.x, dz = o.z - q.z, fwd = dx * sx + dz * sz, lat = Math.abs(dx * sz - dz * sx);
      const open = !['getup', 'down', 'thrown', 'throwing', 'ringout', 'mount', 'ride'].includes(o.state) && !this.cutscene && this.phase === 'fight' && !(o.state === 'cast' && this.swoop);
      if (open && !(o.low && o.state !== 'air') && lat <= m.width && fwd > q.s - SPEAR.tip - 0.3 && fwd < q.s + 0.42) {
        const blocked = o.state === 'guard' || o.state === 'block', om = o.state === 'attack' ? MOVES[o.move!] : null;
        const face = f.face; f.face = q.h; // đẩy đối thủ theo hướng dao bay, dù người phóng đã quay đi
        this.applyHit(f, o, 'hurl', f.state === 'attack' && f.move === 'hurl' ? Math.max(0, total(m) - f.t) : 0, blocked, !!om && o.t < om.startup + om.active);
        f.face = face;
        const back = blocked ? 0.75 : 0.55, side = blocked ? 0.45 : 0.15, lim = RING - 0.3, keep = (v: number) => Math.max(-lim, Math.min(lim, v));
        Object.assign(q, { phase: 'fall', t: 0, stuck: false, x: keep(o.x - sx * back + sz * side), z: keep(o.z - sz * back - sx * side) });
        continue;
      }
      if (q.s < q.end) q.s = Math.min(q.end, q.s + SPEAR.speed);
      else { q.x += sx * q.end; q.z += sz * q.end; q.phase = 'rest'; q.t = 0; say('stick'); }
    }
  }

  /** Thầy Ông Nội đứng dậy, đạp chiếc võng lăn tới; tông trúng thì võng lăn về cho ông nằm lại, hụt thì nằm lại đó */
  /** quả cầu điện bay quanh Thầy Bảy; Thầy trúng đòn hoặc bị tóm thì cầu tan */
  private updateOrbs() {
    const C = ORB, m = MOVES.orb;
    for (const f of this.f) {
      const q = this.orbs[f.id], o = this.f[1 - f.id]; if (!q) continue;
      const say = (what: 'hit' | 'guard' | 'gone') => this.events.push({ type: 'orb', what, x: q.x, y: 1.15, z: q.z, who: f.id });
      const gone = () => { this.orbs[f.id] = null; say('gone'); };
      if (['hit', 'air', 'down', 'thrown', 'ringout'].includes(f.state) || this.phase !== 'fight') { gone(); continue; }
      if (this.cutscene || f.state === 'lag') continue; // chủ mất kết nối thì cầu cũng đứng yên
      q.t++; q.a = wrap(q.a + C.spin); if (q.cool > 0) q.cool--;
      const r = C.r * (0.45 + 0.55 * Math.min(1, q.t / C.grow));
      q.x = f.x + Exact.sin(q.a) * r; q.z = f.z + Exact.cos(q.a) * r;
      if (q.t >= C.life) { gone(); continue; }
      if (q.cool > 0 || Exact.hypot(o.x - q.x, o.z - q.z) > C.touch || o.y > 0.7) continue;
      if (['air', 'down', 'getup', 'thrown', 'throwing', 'ringout', 'cast', 'mount', 'ride'].includes(o.state)) continue;
      const d = this.dist() || 1, nx = (o.x - f.x) / d, nz = (o.z - f.z) / d;
      q.hits++; q.cool = C.cool; this.hitstop = 4;
      if (o.state === 'guard' || o.state === 'block') {
        this.set(o, 'block'); o.stun = C.guard; o.vx = nx * m.push; o.vz = nz * m.push; say('guard');
        this.last = { attacker: f.id, move: 'orb', advantage: null, damage: 0, result: 'guard' };
      } else {
        const tough = o.state === 'attack' && o.move === 'hulk' && o.t >= HULK.flex, dmg = tough ? Math.round(m.damage * HULK.tough) : m.damage;
        o.hp = Math.max(0, o.hp - dmg); say('hit');
        this.last = { attacker: f.id, move: 'orb', advantage: null, damage: dmg, result: 'hit' };
        if (o.hp <= 0) { this.set(o, 'air'); o.low = false; o.juggle = MAX_JUGGLE; o.hitHeight = 'mid'; o.vy = 0.055; o.vx = nx * 0.04; o.vz = nz * 0.04; this.hitstop = 12; }
        else if (!tough) { this.set(o, 'hit'); o.low = false; o.buf = null; o.hitHeight = 'mid'; o.stun = o.jolt = C.stun; o.vx = nx * m.push; o.vz = nz * m.push; }
      }
      if (q.hits >= C.hits) gone();
    }
  }

  private updateCarts() {
    const m = MOVES.cotK, back = total(m) - CART.seat;
    for (const f of this.f) {
      const o = this.f[1 - f.id], on = f.state === 'attack' && f.move === 'cotK';
      const q0 = this.carts[f.id], stop = (c: Cart) => { c.phase = 'rest'; c.t = 0; this.events.push({ type: 'cart', what: 'stop', x: c.x, y: 0.1, z: c.z, who: f.id }); };
      if (!on && q0?.phase === 'roll') stop(q0);
      if (q0?.phase === 'rest') {
        f.afoot = true; q0.t++;
        if (on && q0.t >= CART.look) this.set(f, 'idle');
        continue;
      }
      if (f.move === 'hulk' && (f.state === 'attack' || f.state === 'throwing')) { // cởi áo đi bóp cổ: võng đứng chờ phía sau, xong thì lăn tới cho ông nằm
        const left = (f.state === 'attack' ? total(MOVES.hulk) : f.bash ? HULK.bashed : HULK.total) - HULK.sit - f.t;
        if (f.state === 'attack' && f.t < HULK.off) continue;
        if (left <= 0) { this.carts[f.id] = null; f.afoot = false; continue; }
        const q = this.carts[f.id] ??= { phase: 'still', x: f.x, z: f.z, h: f.face, s: 0, t: 0 }, sx = Exact.sin(f.face), sz = Exact.cos(f.face), lim = RING - 0.35, keep = (v: number) => Math.max(-lim, Math.min(lim, v));
        f.afoot = true; q.t++;
        if (f.state === 'attack' && f.t <= HULK.clear) { const u = 1 / (HULK.clear - f.t + 1); q.x += (keep(f.x - sx * HULK.gap) - q.x) * u; q.z += (keep(f.z - sz * HULK.gap) - q.z) * u; }
        else if (f.state === 'throwing' && f.bash && f.t > HULK.call && f.t <= HULK.set) { // võng lăn tới sau lưng, rồi ông vác đi đâu theo đó
          const u = f.t >= HULK.grab ? 1 : 1 / (HULK.grab - f.t); q.x += (f.x - sx * HULK.gap - q.x) * u; q.z += (f.z - sz * HULK.gap - q.z) * u; q.h = wrap(q.h + wrap(f.face - q.h) * u);
        } else if (left <= HULK.back) { const u = Math.min(1, 1 / left * 1.35); q.phase = 'back'; q.x += (f.x - q.x) * u; q.z += (f.z - q.z) * u; q.h = wrap(q.h + wrap(f.face - q.h) * u); }
        continue;
      }
      if (!on) { // chưa kịp đạp hoặc võng đang về mà bị cắt ngang thì võng đứng lại; đánh đấm tiếp được là đã nằm lại
        this.carts[f.id] = null;
        if (f.state !== 'hit' && f.state !== 'block' && f.state !== 'thrown') f.afoot = false;
        continue;
      }
      if (f.t < CART.off) continue;
      const q = this.carts[f.id] ??= { phase: 'still', x: f.x, z: f.z, h: f.face, s: 0, t: 0 }, sx = Exact.sin(q.h), sz = Exact.cos(q.h);
      q.t++;
      if (q.phase === 'still') {
        f.afoot = true;
        const n = m.startup - 4 - CART.off, u = Math.min(1, q.t / n), e = u * u * (3 - 2 * u);
        // lùi ra sau võng, sát mép thì thôi
        if (u < 1) { const lim = RING - 0.15, x = f.x - (sx * CART.step) / n, z = f.z - (sz * CART.step) / n; if (Math.abs(x) < lim && Math.abs(z) < lim) { f.x = x; f.z = z; } }
        q.x = f.x + sx * CART.gap * e; q.z = f.z + sz * CART.gap * e;
        if (f.t >= m.startup) { q.phase = 'roll'; q.t = 0; this.events.push({ type: 'cart', what: 'kick', x: f.x + sx * 0.5, y: 0.5, z: f.z + sz * 0.5, who: f.id }); }
      }
      if (q.phase === 'roll') {
        const dx = o.x - q.x, dz = o.z - q.z, fwd = dx * sx + dz * sz, lat = Math.abs(dx * sz - dz * sx);
        const open = !['getup', 'down', 'thrown', 'throwing', 'ringout', 'mount', 'ride'].includes(o.state) && !this.cutscene && this.phase === 'fight' && !(o.state === 'cast' && this.swoop) && !(o.state === 'air' && (o.y > 0.9 || o.juggle >= MAX_JUGGLE));
        const nx = q.x + sx * CART.speed, nz = q.z + sz * CART.speed, lim = RING - 0.35, edge = Math.abs(nx) > lim || Math.abs(nz) > lim;
        if (open && lat <= m.width && fwd > -0.7 && fwd <= CART.front) {
          const blocked = (o.state === 'guard' || o.state === 'block') && !o.low, om = o.state === 'attack' ? MOVES[o.move!] : null;
          this.applyHit(f, o, 'cotK', total(m) - f.t, blocked, !!om && o.t < om.startup + om.active || o.state === 'zen' && o.t > ZEN.tap);
          q.phase = 'back'; q.t = 0;
        } else if (edge || q.t >= CART.roll) stop(q);
        else { q.x = nx; q.z = nz; q.s += CART.speed; }
      } else if (q.phase === 'back') {
        const left = Math.max(1, back - f.t + 1), u = Math.min(1, 1 / left * 1.35); // nhanh lúc đầu, chậm dần khi về tới
        q.x += (f.x - q.x) * u; q.z += (f.z - q.z) * u;
        if (f.t >= back) { q.x = f.x; q.z = f.z; f.afoot = false; }
      }
    }
  }

  private updateCrew() {
    const q = this.crew;
    if (!q) return;
    const f = this.f[q.owner], o = this.f[1 - q.owner], m = q.man, C = CREW;
    const say = (what: Extract<GameEvent, { type: 'crew' }>['what'], x: number, y: number, z: number) => this.events.push({ type: 'crew', what, x, y, z, who: q.owner });
    const go = (p: Crew['phase']) => { q.phase = p; q.t = 0; };
    q.t++;
    if (q.phase === 'enter') {
      q.ax = o.x; q.az = o.z;
      if (q.t === C.come) say('enter', m.x, 1.5, m.z);
      this.march(m, (q.t - C.come) / (C.stand - C.come), false);
      if (q.t > C.stand) this.lookAt(m, q.ax, q.az);
      if (q.t >= C.enter) go('smash');
    } else if (q.phase === 'smash') {
      this.lookAt(m, q.ax, q.az);
      if (q.t === C.crack) say('smash', m.x + Exact.sin(m.face) * 0.5 - Exact.cos(m.face) * 0.25, 0.08, m.z + Exact.cos(m.face) * 0.5 + Exact.sin(m.face) * 0.25);
      if (q.t >= C.smash) go('aim');
    } else if (q.phase === 'aim') {
      if (q.t < C.lock) { q.ax = o.x; q.az = o.z; }
      if (q.t === C.lock) say('lock', q.ax, 0, q.az);
      this.lookAt(m, q.ax, q.az);
      this.bump(m, o);
      if (q.t >= C.fire) {
        const h = Exact.atan2(q.ax - m.x, q.az - m.z);
        q.bottle = { x: m.x + Exact.sin(h) * 0.4, y: 1.45, z: m.z + Exact.cos(h) * 0.4, h, s: 0.4, end: Exact.hypot(q.ax - m.x, q.az - m.z) + 2.6 };
        say('throw', q.bottle.x, 1.45, q.bottle.z);
        go('fly');
      }
    } else if (q.phase === 'fly') {
      const b = q.bottle!;
      b.s += C.speed; b.x += Exact.sin(b.h) * C.speed; b.z += Exact.cos(b.h) * C.speed;
      const past = Math.max(0, b.s - (b.end - 2.6)) / 2.6; // qua chỗ ngắm thì rơi dần xuống
      b.y = 1.45 - 0.2 * Math.min(1, b.s / (b.end - 2.6)) - 1.2 * past * past;
      if (this.phase === 'fight' && past < 0.4 && !['down', 'getup', 'thrown', 'throwing', 'ringout'].includes(o.state) && Exact.hypot(o.x - b.x, o.z - b.z) < MOVES.fan.width) {
        say('break', b.x, b.y, b.z);
        this.bottled(q, o);
        q.bottle = null; go('leave');
      } else if (b.s >= b.end) { say('break', b.x, 0.05, b.z); q.bottle = null; go('leave'); }
    } else {
      if (q.t >= C.rest && f.state === 'cast') this.set(f, 'idle');
      this.march(m, 1 - (q.t - 26) / 62, true);
      if (q.t >= C.leave) { this.crew = null; if (this.training) f.power = POWER.max; }
    }
  }

  private bottled(q: Crew, o: Fighter) {
    const m = MOVES.fan, h = q.bottle!.h, at = { x: o.x, y: 1.25, z: o.z, who: q.owner };
    o.hp = Math.max(0, o.hp - m.damage);
    this.set(o, 'air');
    o.low = false; o.buf = null; o.juggle = 0; o.hitHeight = 'high'; o.y = Math.max(0, o.y); o.vy = 0.062;
    o.vx = Exact.sin(h) * m.push; o.vz = Exact.cos(h) * m.push;
    this.hitstop = 13;
    this.last = { attacker: q.owner, move: 'fan', advantage: null, damage: m.damage, result: 'hit' };
    this.events.push({ type: 'super', ...at }, { type: 'hit', ...at, power: 30, counter: false });
  }

  private updateZap(a: Fighter, o: Fighter) {
    const m = MOVES.zap, beats = Math.floor((ZAP.blast - 1) / ZAP.beat), each = 6;
    if (o.state === 'thrown') {
      o.y = 0.16 * Math.min(1, a.t / 14); // người bị giật nhón khỏi mặt đất
      const at = { x: o.x, y: 1.15, z: o.z, who: a.id };
      if (a.t >= ZAP.blast) {
        const damage = m.damage - beats * each;
        o.hp = Math.max(0, o.hp - damage);
        this.set(o, 'air');
        o.juggle = 0; o.hitHeight = 'mid'; o.vy = 0.07;
        o.vx = Exact.sin(a.face) * m.push; o.vz = Exact.cos(a.face) * m.push;
        this.hitstop = 12;
        this.last = { attacker: a.id, move: 'zap', advantage: null, damage: m.damage, result: 'hit' };
        this.events.push({ type: 'zap', what: 'blast', ...at }, { type: 'hit', ...at, power: 30, counter: false });
      } else if (a.t % ZAP.beat === 0) {
        o.hp = Math.max(1, o.hp - each); // chỉ gục ở cú hất cuối
        this.events.push({ type: 'zap', what: 'beat', ...at });
      }
    }
    if (a.t >= ZAP.total) this.set(a, 'idle');
  }

  private updateScissor(a: Fighter, o: Fighter) {
    const S = SCISSOR, m = MOVES.scissor;
    const part = (from: number, to: number) => { const u = Math.max(0, Math.min(1, (a.t - from) / (to - from))); return u * u * (3 - 2 * u); };
    a.y = 0.4 * (1 - part(S.clamp, S.twist));
    if (o.state === 'thrown') {
      const d = a.gripDist + (0.7 - a.gripDist) * part(0, 8);
      o.x = a.x + Exact.sin(a.face) * d;
      o.z = a.z + Exact.cos(a.face) * d;
      if (a.t >= S.slam) {
        // lật ngang xong thì nằm vuông góc với người đánh, hông lệch sang một bên
        o.x -= Exact.cos(o.face) * SCISSOR_ARM;
        o.z += Exact.sin(o.face) * SCISSOR_ARM;
        o.face = wrap(o.face - Math.PI / 2);
        this.slam(a, o, m.damage - S.extra, 0);
      }
    } else if (o.state === 'down' && a.t <= S.punch) {
      // hai chân vẫn khóa cổ: ngồi dậy ngay tại chỗ, nhích lại gần cổ người đang nằm; chưa ăn đấm bồi thì chưa dậy được
      const nx = o.x - Exact.sin(o.face) * SCISSOR_ARM, nz = o.z - Exact.cos(o.face) * SCISSOR_ARM, dx = nx - a.x, dz = nz - a.z, d = Exact.hypot(dx, dz);
      const cx = nx - Exact.sin(o.face) * 0.16, cz = nz - Exact.cos(o.face) * 0.16;
      o.t = Math.min(o.t, 20);
      a.face = wrap(a.face + Math.max(-0.12, Math.min(0.12, wrap(Exact.atan2(dx, dz) - a.face))));
      const go = Math.max(-0.02, Math.min(0.02, d - S.seat));
      if (d > 0.01) { a.x += (dx / d) * go; a.z += (dz / d) * go; }
      if (a.t === S.punch) {
        const at = { x: cx, y: 0.25, z: cz, who: a.id };
        o.hp = Math.max(0, o.hp - S.extra); o.t = 8;
        this.hitstop = 12;
        this.last = { attacker: a.id, move: 'scissor', advantage: null, damage: m.damage, result: 'throw' };
        this.events.push({ type: 'pound', last: true, ...at }, { type: 'hit', ...at, power: S.extra, counter: false });
      }
    }
    if (a.t >= S.total) { a.y = 0; this.set(a, 'idle'); }
  }

  private updateArmbar(a: Fighter, o: Fighter) {
    const C = ARMBAR, m = MOVES.armbar, fall = 8, each = 6, sx = Exact.sin(a.face), cz = Exact.cos(a.face);
    const part = (from: number, to: number) => { const u = Math.max(0, Math.min(1, (a.t - from) / (to - from))); return u * u * (3 - 2 * u); };
    if (o.state === 'thrown') {
      // chân bị quét sang bên trái người đánh; chỗ nằm mà lọt ra ngoài mép thì cả hai xê vào trong
      const lx = cz * SCISSOR_ARM, lz = -sx * SCISSOR_ARM, lim = RING - 0.15;
      const into = (v: number) => Math.max(-0.05, Math.min(0.05, Math.max(-lim, Math.min(lim, v)) - v));
      a.x += into(a.x + sx * C.gap + lx); a.z += into(a.z + cz * C.gap + lz);
      const d = a.gripDist + (C.gap - a.gripDist) * part(0, C.grab);
      o.x = a.x + sx * d; o.z = a.z + cz * d;
      if (a.t >= C.slam) {
        o.x += lx; o.z += lz;
        o.face = wrap(a.face + Math.PI / 2);
        this.slam(a, o, Math.min(fall, o.hp - 1), 0);
        this.hitstop = 5;
      }
    } else if (o.state === 'down' && a.t <= C.release) {
      // ngồi sát vai người đang nằm, vuông góc với thân; còn bị khóa thì không dậy được
      if (a.t <= C.snap) o.t = Math.min(o.t, 20);
      const k = SCISSOR_ARM - C.side, tx = o.x - Exact.sin(o.face) * k, tz = o.z - Exact.cos(o.face) * k, dx = tx - sx * C.seat - a.x, dz = tz - cz * C.seat - a.z, d = Exact.hypot(dx, dz), go = Math.min(0.026, d);
      if (d > 0.001) { a.x += (dx / d) * go; a.z += (dz / d) * go; }
      const at = { x: a.x + sx * 0.05, y: 0.42, z: a.z + cz * 0.05, who: a.id }, n = a.t - C.first;
      if (a.t === C.snap) {
        o.hp = Math.max(0, o.hp - (m.damage - fall - C.cranks * each)); o.t = 8;
        this.hitstop = 14;
        this.last = { attacker: a.id, move: 'armbar', advantage: null, damage: m.damage, result: 'throw' };
        this.events.push({ type: 'lock', what: 'snap', ...at }, { type: 'hit', ...at, power: 28, counter: false });
      } else if (n >= 0 && n % C.beat === 0 && n / C.beat < C.cranks) {
        o.hp = Math.max(1, o.hp - each);
        this.events.push({ type: 'lock', what: 'crank', ...at });
      }
    }
    if (a.t >= C.total) this.set(a, 'idle');
  }

  private updateLegbar(a: Fighter, o: Fighter) {
    const C = LEGBAR, m = MOVES.legbar, fall = 6, each = 5, s = Exact.sin(a.face), c = Exact.cos(a.face);
    const at = { x: a.x + s * 0.2, y: 0.42, z: a.z + c * 0.2, who: a.id }, n = a.t - C.first;
    if (o.state === 'thrown' || o.state === 'down' && a.t <= C.release) {
      // chỗ nằm mà lọt ra ngoài mép thì cả hai xê vào trong
      const u = Math.min(1, a.t / C.grab), d = a.gripDist + (C.gap - a.gripDist) * u * u * (3 - 2 * u), lim = RING - 0.15;
      const into = (v: number) => Math.max(-0.05, Math.min(0.05, Math.max(-lim, Math.min(lim, v)) - v));
      a.x += into(a.x + s * d); a.z += into(a.z + c * d);
      o.x = a.x + s * d; o.z = a.z + c * d;
    }
    if (o.state === 'thrown') {
      if (a.t >= C.slam) { this.slam(a, o, Math.min(fall, o.hp - 1), 0); this.hitstop = 5; }
    } else if (o.state === 'down' && a.t <= C.release) {
      if (a.t <= C.snap) o.t = Math.min(o.t, 20); // còn bị khóa thì không dậy được
      if (a.t === C.snap) {
        o.hp = Math.max(0, o.hp - (m.damage - fall - C.cranks * each)); o.t = 8;
        this.hitstop = 13;
        this.last = { attacker: a.id, move: 'legbar', advantage: null, damage: m.damage, result: 'throw' };
        this.events.push({ type: 'lock', what: 'snap', ...at }, { type: 'hit', ...at, power: 24, counter: false });
      } else if (n >= 0 && n % C.beat === 0 && n / C.beat < C.cranks) {
        o.hp = Math.max(1, o.hp - each);
        this.events.push({ type: 'lock', what: 'crank', ...at });
      }
    }
    if (a.t >= C.total) this.set(a, 'idle');
  }

  /** vật hai chân, ngồi cưỡi lên bụng mà đấm; người bị vật nằm nguyên chỗ đang đứng nên không rơi đài */
  /** Cô Mây đứng giữa cầm đuôi dây, đối thủ bị quấn chặt chạy vòng vòng chung quanh; buông ra thì còn loạng choạng */
  private updateWhirl(a: Fighter, o: Fighter) {
    const C = WHIRL, m = MOVES.whirl, part = (from: number, to: number) => { const u = Math.max(0, Math.min(1, (a.t - from) / (to - from))); return u * u * (3 - 2 * u); };
    if (a.t === 1) a.gripDist = this.dist();
    if (o.state === 'thrown') {
      const lim = RING - C.r - 0.12, step = (v: number) => Math.max(-0.06, Math.min(0.06, Math.max(-lim, Math.min(lim, v)) - v)), say = (what: 'wrap' | 'turn' | 'out') => this.events.push({ type: 'whirl', what, x: o.x, y: 1.2, z: o.z, who: a.id });
      // còn đang quấn thì dịch dần vào trong, để cả vòng quay nằm gọn trên sàn
      if (a.t > THROW.escape && a.t <= C.spin) { a.x += step(a.x); a.z += step(a.z); }
      const turn = (t: number) => { const u = Math.max(0, Math.min(1, (t - C.spin) / (C.out - C.spin))); return C.turns * (u < 0.3 ? u * u / 0.6 : u - 0.15) / 0.85; };
      a.face = wrap(a.face + 2 * Math.PI * (turn(a.t) - turn(a.t - 1)));
      const d = a.gripDist + (C.r - a.gripDist) * part(C.wrap, C.tight);
      o.x = a.x + Exact.sin(a.face) * d; o.z = a.z + Exact.cos(a.face) * d; o.face = wrap(a.face + Math.PI);
      if (a.t === C.wrap) say('wrap');
      if (a.t >= C.out) {
        o.hp = Math.max(0, o.hp - (m.damage - (C.turns - 1) * C.each)); say('out'); // vòng chót tính luôn vào cú buông
        if (o.hp > 0) { this.set(o, 'hit'); o.stun = o.dizzy = C.dizzy; o.hitHeight = 'high'; o.vx = o.vz = 0; } else { this.set(o, 'air'); o.juggle = MAX_JUGGLE; o.vy = 0.045; o.vx = Exact.sin(a.face) * 0.03; o.vz = Exact.cos(a.face) * 0.03; }
        this.last = { attacker: a.id, move: 'whirl', advantage: C.dizzy - (C.total - C.out), damage: m.damage, result: 'throw' };
        this.events.push({ type: 'hit', x: o.x, y: 1.3, z: o.z, power: 10, counter: false, who: a.id });
      } else if (Math.floor(turn(a.t) + 1e-6) > Math.floor(turn(a.t - 1) + 1e-6)) { o.hp = Math.max(1, o.hp - C.each); say('turn'); }
    }
    if (a.t >= C.total) this.set(a, 'idle');
  }

  private updatePound(a: Fighter, o: Fighter) {
    const C = POUND, m = MOVES.gnp, s = Exact.sin(a.face), c = Exact.cos(a.face);
    const part = (from: number, to: number) => { const u = Math.max(0, Math.min(1, (a.t - from) / (to - from))); return u * u * (3 - 2 * u); };
    if (a.t === 1) a.gripDist = this.dist();
    const near = Math.min(0.62, a.gripDist), d = a.gripDist + (near - a.gripDist) * part(0, THROW.escape) - (near + 0.06) * part(C.slam, C.mount) + (C.back + 0.06) * part(C.release, C.total - 4);
    const x = o.x - s * d, z = o.z - c * d, lim = RING - 0.1;
    if (o.state === 'thrown' || o.state === 'down') { a.x = Math.max(-lim, Math.min(lim, x)); a.z = Math.max(-lim, Math.min(lim, z)); }
    if (o.state === 'thrown') {
      if (a.t >= C.slam) { this.slam(a, o, Math.min(C.fall, o.hp - 1), 0); this.hitstop = 7; }
    } else if (o.state === 'down' && a.t <= C.last) {
      o.t = Math.min(o.t, 20); // còn bị cưỡi thì không dậy được
      const n = a.t - C.first, at = { x: o.x + s * 0.62, y: 0.3, z: o.z + c * 0.62, who: a.id };
      if (a.t === C.last) {
        o.hp = Math.max(0, o.hp - (m.damage - C.fall - C.hits * C.each)); o.t = 4;
        this.hitstop = 11;
        this.last = { attacker: a.id, move: 'gnp', advantage: null, damage: m.damage, result: 'throw' };
        this.events.push({ type: 'pound', last: true, ...at }, { type: 'hit', ...at, power: 24, counter: false });
      } else if (n >= 0 && n % C.beat === 0 && n / C.beat < C.hits) {
        o.hp = Math.max(1, o.hp - C.each); this.hitstop = 2;
        this.events.push({ type: 'pound', last: false, ...at });
      }
    }
    if (a.t >= C.total) this.set(a, 'idle');
  }

  private updateRnc(a: Fighter, o: Fighter) {
    const C = RNC, m = MOVES.rnc, each = 8, sx = Exact.sin(a.face), cz = Exact.cos(a.face);
    const part = (from: number, to: number) => { const u = Math.max(0, Math.min(1, (a.t - from) / (to - from))); return u * u * (3 - 2 * u); };
    if (o.state === 'thrown') {
      // xoay lưng đối thủ lại rồi kéo về phía mình, nên không bao giờ ra khỏi đài
      const d = a.gripDist + (C.gap - a.gripDist) * part(C.spin, C.wrap), n = a.t - C.first;
      o.x = a.x + sx * d; o.z = a.z + cz * d;
      o.face = wrap(a.face + Math.PI - Math.PI * part(C.spin, C.turn));
      const at = { x: o.x, y: a.t < C.fall ? 1.4 : 0.75, z: o.z, who: a.id };
      if (a.t >= C.last) {
        o.hp = Math.max(0, o.hp - (m.damage - C.squeezes * each));
        this.set(o, 'down'); o.vx = o.vz = 0;
        this.hitstop = 12;
        this.last = { attacker: a.id, move: 'rnc', advantage: null, damage: m.damage, result: 'throw' };
        this.events.push({ type: 'hit', ...at, power: 26, counter: false });
      } else if (n >= 0 && n % C.beat === 0 && n / C.beat < C.squeezes) {
        o.hp = Math.max(1, o.hp - each);
        this.events.push({ type: 'lock', what: 'squeeze', ...at });
      }
      if (a.t >= C.tap && (a.t - C.tap) % 9 === 0 && a.t < C.last - 6) this.events.push({ type: 'lock', what: 'tap', ...at });
    } else if (o.state === 'down') {
      if (a.t < C.release + 6) o.t = Math.min(o.t, 20);
      if (a.t >= C.release && a.t < C.release + 18) {
        // trườn ra sau cho đối thủ nằm xuống; lưng sát mép thì đẩy đối thủ lên trước
        const v = 0.042, x = a.x - sx * v, z = a.z - cz * v, back = Math.max(Math.abs(x), Math.abs(z)) < RING;
        if (back) { a.x = x; a.z = z; } else { const lim = RING - 0.1; o.x = Math.max(-lim, Math.min(lim, o.x + sx * v)); o.z = Math.max(-lim, Math.min(lim, o.z + cz * v)); }
      }
    }
    if (a.t >= C.total) this.set(a, 'idle');
  }

  /** đối thủ bị quật chạm đất: trừ máu, nằm xuống và trượt theo đà */
  private slam(a: Fighter, o: Fighter, damage: number, v: number) {
    o.hp = Math.max(0, o.hp - damage);
    o.y = 0;
    this.set(o, 'down');
    o.vx = Exact.sin(a.face) * v; o.vz = Exact.cos(a.face) * v;
    this.hitstop = 10;
    this.last = { attacker: a.id, move: a.move!, advantage: null, damage, result: 'throw' };
    this.events.push({ type: 'hit', x: o.x, y: 0.2, z: o.z, power: damage, counter: false, who: a.id });
    this.events.push({ type: 'land', x: o.x, z: o.z });
  }

  private breakThrow(a: Fighter, o: Fighter) {
    this.last = { attacker: a.id, move: a.move!, advantage: 0, damage: 0, result: 'escape' };
    for (const [f, sign] of [[a, -1], [o, 1]] as const) {
      this.set(f, 'hit');
      f.hitHeight = 'high'; f.stun = 18; f.buf = null; f.y = 0;
      f.vx = Exact.sin(a.face) * 0.05 * sign; f.vz = Exact.cos(a.face) * 0.05 * sign;
    }
    this.events.push({ type: 'escape', x: (a.x + o.x) / 2, y: 1.2, z: (a.z + o.z) / 2 });
  }

  private updateThrow(a: Fighter, o: Fighter) {
    if (a.move === 'scissor') return this.updateScissor(a, o);
    if (a.move === 'zap') return this.updateZap(a, o);
    if (a.move === 'mob') return this.updateMob(a, o);
    if (a.move === 'toa') return this.updateFlog(a, o);
    if (a.move === 'armbar') return this.updateArmbar(a, o);
    if (a.move === 'legbar') return this.updateLegbar(a, o);
    if (a.move === 'rnc') return this.updateRnc(a, o);
    if (a.move === 'choke') return this.updateChoke(a, o);
    if (a.move === 'climb') return this.updateClimb(a, o);
    if (a.move === 'clinch') return this.updateClinch(a, o);
    if (a.move === 'garlic') return this.updateGarlic(a, o);
    if (a.move === 'lash') return this.updateLash(a, o);
    if (a.move === 'toeH') return this.updateHoist(a, o);
    if (a.move === 'baH') return this.updateHook(a, o);
    if (a.move === 'hulk') return this.updateHulk(a, o);
    if (a.move === 'cable') return this.updateCable(a, o);
    if (a.move === 'tram') return this.updateTram(a, o);
    if (a.move === 'headS' || a.move === 'horse') return this.updateDrill(a, o);
    const id = a.move!, m = MOVES[id], back = m.throwDir === 'back';
    if (a.t <= THROW.escape && o.buf?.btn === 'T' && o.buf.dir.f === back) return this.breakThrow(a, o);
    if (id === 'gnp') return this.updatePound(a, o);
    if (id === 'whirl') return this.updateWhirl(a, o);
    if (o.state === 'thrown') {
      const u = Math.min(1, Math.max(0, (a.t - THROW.escape) / (THROW.slam - THROW.escape)));
      const tall = CHARS[a.char].mount, d = (back ? 0.72 - 2.4 * u * u : 0.72 + 0.35 * u) + (tall ? 0.36 * (back ? 1 - u : 1) : 0); // ngồi trên ngựa thì với xuống xách lên, quăng qua cả mông ngựa
      o.x = a.x + Exact.sin(a.face) * d;
      o.z = a.z + Exact.cos(a.face) * d;
      o.y = (back ? tall ? 1.75 : 0.85 : 0.45) * 4 * u * (1 - u);
      if (a.t >= THROW.slam) this.slam(a, o, m.damage, back ? -0.05 : 0.02);
    }
    if (a.t >= THROW.total) this.set(a, 'idle');
  }

  // ---------- gọi xe ----------
  private callBike(f: Fighter) {
    // xe đỗ ngang hông người gọi, bên xa đối thủ nếu còn chỗ
    const lim = RING - 1, away = f.x < this.f[1 - f.id].x ? -1 : 1, side = Math.abs(f.x + away * 0.85) > lim ? -away : away;
    const x = Math.max(-lim, Math.min(lim, f.x + side * 0.85)), z = Math.max(-lim, Math.min(lim, f.z + 0.3));
    this.bike = {
      owner: f.id, phase: 'arrive', t: 0, x: 0, y: GROUND, z: 19, h: Math.PI, pitch: 0, lean: 0, v: 0, s: 0, path: arriveTrack(x, z),
      angle: 0, hit: false, target: 0, land: 0, off: 0, fly: 0, end: 0,
    };
    this.events.push({ type: 'bike', what: 'arrive', x: 0, y: 0, z: 19, who: f.id });
  }

  private updateBike() {
    const b = this.bike;
    if (!b) return;
    const f = this.f[b.owner], o = this.f[1 - b.owner], y0 = b.y, h0 = b.h;
    const say = (what: Extract<GameEvent, { type: 'bike' }>['what']) => this.events.push({ type: 'bike', what, x: b.x, y: b.y, z: b.z, who: b.owner });
    const go = (p: Bike['phase']) => { b.phase = p; b.t = 0; b.s = 0; };
    const move = () => { const p = along(b.path, b.s); b.x = p.x; b.z = p.z; b.h = p.h; };
    b.t++;

    if (b.phase === 'arrive') {
      const u = b.t / RIDE.arrive, s = b.path.len * (1 - (1 - u) * (1 - u));
      b.v = s - b.s; b.s = s; move(); b.y = stepHeight(b.x, b.z, RING);
      if (b.t >= RIDE.arrive) { go('mount'); this.set(f, 'mount'); f.gripDist = 0; f.vx = f.x; f.vz = f.z; }
    } else if (b.phase === 'mount') {
      b.v = 0;
      const u = Math.min(1, b.t / RIDE.mount), k = u * u * (3 - 2 * u);
      f.x = f.vx + (b.x - f.vx) * k; f.z = f.vz + (b.z - f.vz) * k; f.y = 0.35 * Exact.sin(Math.PI * u);
      f.face = wrap(f.face + wrap(b.h - f.face) * 0.18);
      if (b.t >= RIDE.mount) {
        // lao vào theo phương ngang màn hình; góc xuất phát nằm giữa hai cột cờ
        const side = this.onLeft(o.id) ? -1 : 1, a = Exact.atan2(-this.view.x * side, this.view.z * side);
        b.angle = Math.round(a / (Math.PI / 6)) * (Math.PI / 6);
        go('lap'); b.path = lapTrack(b.x, b.z, b.angle);
        this.set(f, 'ride'); f.vx = f.vz = 0;
        say('go');
      }
    } else if (b.phase === 'lap') {
      b.v = Math.min(RIDE.top, b.v + 0.009); b.s += b.v; move();
      b.y = stepHeight(b.x, b.z, RING);
      if (b.s >= b.path.len) {
        go('horn'); f.aim = true;
        b.x = Exact.cos(b.angle) * (LAP_R + 0.8); b.z = Exact.sin(b.angle) * (LAP_R + 0.8); b.y = GROUND; b.v = 0;
        b.h = Exact.atan2(o.x - b.x, o.z - b.z);
        say('horn');
      }
    } else if (b.phase === 'horn') {
      b.h = Exact.atan2(o.x - b.x, o.z - b.z);
      if (b.t === 14) say('horn');
      if (b.t >= RIDE.horn) {
        // chốt đường lao: từ đây đối thủ bước ngang là thoát
        go('charge');
        const dx = o.x - b.x, dz = o.z - b.z, d = Exact.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
        const mid = -(b.x * ux + b.z * uz), gap = (r: number) => Math.sqrt(Math.max(0, r * r - Exact.pow(Exact.hypot(b.x + ux * mid, b.z + uz * mid), 2)));
        b.target = d; b.land = Math.min(mid - gap(5), d - 1); b.fly = Math.max(mid + gap(5), d + 0.7); b.end = mid + gap(12.4);
        b.off = d - 0.3; // xuống xe trước chỗ đối thủ rơi
        const inside = (s: number) => Math.max(Math.abs(b.x + ux * s), Math.abs(b.z + uz * s)) < RING - 0.6;
        while (b.off > d - 2 && !inside(b.off)) b.off -= 0.1;
        b.path = { pts: [[b.x, b.z], [b.x + ux * 40, b.z + uz * 40]], at: [0, 40], len: 40 };
        say('jump');
      }
    } else {
      b.v = RIDE.charge; const s0 = b.s; b.s += b.v; move();
      const from = 1.4;
      b.y = b.s < b.land ? leap(b.s, from, b.land, GROUND, 0) : b.s < b.fly ? 0 : leap(b.s, b.fly, b.end, 0, GROUND);
      if (s0 < b.land && b.s >= b.land) say('land');
      if (!b.hit && b.y < 0.6 && !['down', 'getup', 'thrown', 'throwing', 'ringout'].includes(o.state)) {
        const dx = o.x - b.x, dz = o.z - b.z, s = Exact.sin(b.h), c = Exact.cos(b.h), fwd = dx * s + dz * c;
        if (fwd > -0.6 && fwd < 1.3 && Math.abs(dx * c - dz * s) < MOVES.ride.width) { b.hit = true; this.runOver(b, o); }
      }
      if (f.state === 'ride' && b.s >= b.off) {
        this.set(f, 'dismount');
        f.pitch = f.lean = 0; f.aim = false; f.y = 0.45; f.x = Math.max(-RING, Math.min(RING, b.x)); f.z = Math.max(-RING, Math.min(RING, b.z));
        say('off');
      }
      if (b.s > b.end + 1.6) { this.bike = null; return; }
    }

    const turn = wrap(b.h - h0), jump = b.phase === 'horn' || b.t <= 1;
    b.pitch += ((jump || b.v < 0.02 ? 0 : -Exact.atan2(b.y - y0, b.v) * 0.8) - b.pitch) * 0.3;
    b.lean += ((jump ? 0 : Math.max(-0.6, Math.min(0.6, -turn * 13))) - b.lean) * 0.2;
    if (f.state === 'ride') { f.x = b.x; f.y = b.y; f.z = b.z; f.face = b.h; f.pitch = b.pitch; f.lean = b.lean; }
    // xe lách qua đối thủ khi vào đón và khi rời đài
    if (b.phase !== 'charge' && b.phase !== 'horn' && b.y > -0.5 && o.state !== 'air') {
      const dx = o.x - b.x, dz = o.z - b.z, d = Exact.hypot(dx, dz);
      if (d < 0.95 && d > 1e-3) { o.x += (dx / d) * (0.95 - d); o.z += (dz / d) * (0.95 - d); }
    }
  }

  private runOver(b: Bike, o: Fighter) {
    const m = MOVES.ride;
    o.hp = Math.max(0, o.hp - m.damage);
    this.set(o, 'air');
    o.low = false; o.juggle = 0; o.hitHeight = 'mid'; o.y = Math.max(0, o.y); o.vy = 0.075;
    o.vx = Exact.sin(b.h) * m.push; o.vz = Exact.cos(b.h) * m.push;
    this.hitstop = 13;
    this.last = { attacker: b.owner, move: 'ride', advantage: null, damage: m.damage, result: 'hit' };
    this.events.push({ type: 'super', x: o.x, y: 1.1, z: o.z, who: b.owner }, { type: 'hit', x: o.x, y: 1.1, z: o.z, power: m.damage, counter: false, who: b.owner });
  }

  // ---------- không gian ----------
  private inside(f: Fighter) { return Math.abs(f.x) <= RING && Math.abs(f.z) <= RING; }

  private separate() {
    const [a, b] = this.f;
    const solid = (f: Fighter) => !(f.state === 'cast' && this.swoop) && !['down', 'thrown', 'throwing', 'ringout', 'mount', 'ride'].includes(f.state) && f.y < 0.7;
    if (!solid(a) || !solid(b)) return;
    const dx = b.x - a.x, dz = b.z - a.z, d = Exact.hypot(dx, dz);
    const min = this.f.some(f => CHARS[f.char].cot && !f.afoot) ? COT_DIST : MIN_DIST, tall = this.f.some(f => CHARS[f.char].mount && f.state !== 'air' && f.state !== 'getup');
    const gap = tall ? MOUNT_DIST : min; if (d >= gap) return;
    const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0, h = (gap - d) * (tall ? 0.35 : 1); // ngựa đẩy từ từ, đừng giật
    // người đứng hình như cột trụ, không ai đẩy được
    const ka = a.state === 'lag' ? 0 : b.state === 'lag' ? 1 : 0.5, kb = 1 - ka;
    a.x -= nx * h * ka; a.z -= nz * h * ka; b.x += nx * h * kb; b.z += nz * h * kb;
  }

  private updateView() {
    const [a, b] = this.f, dx = b.x - a.x, dz = b.z - a.z, d = Exact.hypot(dx, dz);
    if (d < 0.3 || this.f.some(f => f.state === 'throwing' && f.move === 'whirl' && f.t < WHIRL.out)) return; // đang quay vòng thì góc nhìn đứng yên
    let nx = -dz / d, nz = dx / d;
    if (nx * this.view.x + nz * this.view.z < 0) { nx = -nx; nz = -nz; }
    this.view = { x: nx, z: nz };
  }

  private bounds(f: Fighter) {
    if (f.state === 'cast' && this.swoop) return; // đang treo trên dây, văng ra ngoài mép vẫn không rơi
    if (f.state === 'ringout' || f.state === 'thrown' || f.state === 'mount' || f.state === 'ride' || this.inside(f)) return;
    if (f.state === 'air' || f.state === 'hit' || f.state === 'down') {
      // bị đánh văng ra ngoài mép
      if (f.state === 'air' && f.y > 0.05) return;
      this.set(f, 'ringout');
      f.vy = Math.min(f.vy, 0);
      const speed = Exact.hypot(f.vx, f.vz);
      if (speed < 0.03) {
        const k = 0.03 / (speed || 1);
        f.vx = speed ? f.vx * k : Math.sign(f.x) * 0.03;
        f.vz = speed ? f.vz * k : 0;
      }
      return;
    }
    // tự di chuyển thì dừng ở mép
    f.x = Math.max(-RING, Math.min(RING, f.x));
    f.z = Math.max(-RING, Math.min(RING, f.z));
  }

  // ---------- hiệp đấu ----------
  private checkRound() {
    const [a, b] = this.f;
    const out = [a.state === 'ringout', b.state === 'ringout'];
    if (this.training) {
      if (out[0] || out[1]) { if (Math.min(a.y, b.y) <= -1.05) this.startRound(); return; }
      const calm = [a, b].every(f => this.isNeutral(f) || (f.state === 'down' && f.hp <= 0));
      this.calm = calm ? this.calm + 1 : 0;
      if (this.calm > 45) for (const f of this.f) { if (f.hp <= 0) this.set(f, 'getup'); f.hp = MAX_HP; }
      return;
    }
    const dead = [a.hp <= 0, b.hp <= 0];
    if (out[0] || out[1]) return this.endRound('ringout', out[0] && out[1] ? null : out[0] ? 1 : 0);
    if (dead[0] || dead[1]) return this.endRound('ko', dead[0] && dead[1] ? null : dead[0] ? 1 : 0);
    if (this.cutscene) return;
    if (--this.timer <= 0) this.endRound('time', a.hp === b.hp ? null : a.hp > b.hp ? 0 : 1);
  }

  private endRound(reason: Reason, winner: 0 | 1 | null) {
    this.phase = 'over';
    this.phaseT = 0;
    this.overReason = winner === null ? 'draw' : reason;
    this.winner = winner;
    if (winner !== null) this.f[winner].wins++;
    this.events.push({ type: 'over', reason: this.overReason, winner });
  }

  private nextRound() {
    const w = this.f.find(f => f.wins >= WINS_NEEDED);
    if (w) {
      this.phase = 'matchEnd';
      this.phaseT = 0;
      this.events.push({ type: 'match', winner: w.id });
      return;
    }
    this.round++;
    this.startRound();
  }
}
