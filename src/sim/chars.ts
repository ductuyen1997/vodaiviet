/** Danh sách võ sĩ và lệnh nào ra đòn nào. */
import type { MoveId } from './moves';

export type CharId = 'lam' | 'som' | 'tu' | 'bay' | 'kha' | 'ken' | 'ong' | 'dev' | 'may' | 'hip' | 'hoi' | 'tuong';
/** u ↑, d ↓, f →, b ←; S = P+K, G = P khi địch nằm; X = P+K+G, không phải ai cũng có */
type Cmd = 'P' | 'dP' | 'fP' | 'dfP' | 'K' | 'uK' | 'dK' | 'fK' | 'bK' | 'S' | 'T' | 'bT' | 'G';
/** bfP = ←, → rồi P */
export type MoveSet = Record<Cmd, MoveId> & { X?: MoveId; bfP?: MoveId; /** K+G */ KG?: MoveId };

const VOVINAM: MoveSet = {
  P: 'jab', dP: 'lowP', fP: 'elbow', dfP: 'upper', K: 'highK', uK: 'flyK', dK: 'sweep', fK: 'sideK', bK: 'spinK',
  S: 'shinK', T: 'throwF', bT: 'throwB', G: 'groundP',
};

export interface Character {
  id: CharId; name: string; style: string; about: string; set: MoveSet;
  /** cầm binh khí dài */
  pole?: boolean;
  /** bộ đòn lúc tay không: đã phóng binh khí đi, hoặc đạp võng hụt phải đứng dưới đất */
  bare?: MoveSet;
  /** đánh bằng lòng bàn tay */
  palm?: boolean;
  /** võ sĩ Muay Thái */
  muay?: boolean;
  /** dân chơi múa quạt */
  dance?: boolean;
  /** nằm võng lăn suốt trận, đánh bằng gậy */
  cot?: boolean;
  /** nghệ sĩ xiếc: đu trên dây suốt trận */
  rope?: boolean;
  /** dân hiphop: đứng bằng hai tay suốt trận */
  hand?: boolean;
  /** dân IT, đánh bằng bàn phím */
  typist?: boolean;
  /** Ông Hội Đồng: chống ba toong */
  council?: boolean;
  /** cưỡi ngựa suốt trận, đánh bằng đại đao và vó ngựa; bị quật ngã thì rơi khỏi yên rồi lại leo lên */
  mount?: boolean;
  /** thang 1–5, hiện trên bảng chọn */
  stats: { speed: number; power: number; reach: number };
}

export const CHARS: Record<CharId, Character> = {
  lam: { id: 'lam', name: 'Lam', style: 'Vovinam', about: 'Cân bằng, giỏi liên hoàn và kẹp cổ quật ngã.', set: { ...VOVINAM, X: 'scissor' }, stats: { speed: 4, power: 4, reach: 2 } },
  som: {
    id: 'som', name: 'Somchai', style: 'Muay Thái', about: 'Áp sát bằng chỏ và gối, đạp thẳng mặt.', muay: true, stats: { speed: 4, power: 5, reach: 2 },
    set: { ...VOVINAM, K: 'roundK', dK: 'lowK', fK: 'teep', bK: 'backElbow', KG: 'faceK', S: 'clinch', X: 'climb' },
  },
  tu: {
    id: 'tu', name: 'Tú Phố', style: 'Dao phóng lợn', about: 'Đánh rất xa nhưng chậm, sợ bị áp sát.', pole: true, stats: { speed: 2, power: 4, reach: 5 },
    set: { ...VOVINAM, P: 'thrust', dP: 'poke', fP: 'lunge', dfP: 'poleUp', K: 'stomp', dK: 'poleSweep', bK: 'poleSpin', S: 'rush', X: 'ride', bfP: 'hurl' },
    bare: { ...VOVINAM, K: 'stomp', S: 'spinK' },
  },
  bay: {
    id: 'bay', name: 'Thầy Bảy', style: 'Nam Huỳnh Đạo', about: 'Dùng điện: cầu điện bay quanh, dây điện dưới sàn.', palm: true, stats: { speed: 3, power: 5, reach: 4 },
    set: { ...VOVINAM, P: 'palm', fP: 'qi', S: 'choke', KG: 'cable', T: 'orb', X: 'zap' },
  },
  kha: {
    id: 'kha', name: 'Khá Bảnh', style: 'Múa quạt', about: 'Tay quạt vù vù, nhét tỏi, gọi đệ ném chai.', dance: true, stats: { speed: 4, power: 3, reach: 3 },
    set: { ...VOVINAM, fP: 'fanSlap', K: 'stomp', fK: 'teep', S: 'garlic', X: 'fan' },
  },
  ken: {
    id: 'ken', name: 'Kenji', style: 'Jujitsu', about: 'Bắt được là khóa: vật ngã, bẻ tay, siết cổ.', stats: { speed: 3, power: 5, reach: 2 },
    set: { ...VOVINAM, K: 'stomp', dK: 'lowK', T: 'gnp', S: 'armbar', KG: 'legbar', X: 'rnc' },
  },
  ong: {
    id: 'ong', name: 'Thầy Ông Nội', style: 'Gậy tre nằm võng', about: 'Nằm võng vung gậy dài, nổi nóng thì cởi áo gồng.', cot: true, stats: { speed: 2, power: 4, reach: 4 },
    set: { P: 'cane1', dP: 'caneL', fP: 'caneT', dfP: 'caneU', K: 'swingK', uK: 'hopK', dK: 'caneS', fK: 'ramK', bK: 'spinB', KG: 'cotK', S: 'lash', T: 'hulk', bT: 'throwB', G: 'caneG', X: 'mob' },
    bare: { ...VOVINAM, K: 'stomp', S: 'spinK', T: 'hulk' },
  },
  dev: {
    id: 'dev', name: 'Anh IT', style: 'Gõ phím bình thiên hạ', about: 'Phang bàn phím, hất cà phê, DDoS, gọi robot.', typist: true, stats: { speed: 3, power: 4, reach: 3 },
    set: { ...VOVINAM, P: 'key1', dP: 'keyL', fP: 'keyT', dfP: 'keyU', K: 'stomp', bK: 'keyB', S: 'keyS', G: 'keyG', KG: 'coffee', T: 'ddos', X: 'bot' },
  },
  may: {
    id: 'may', name: 'Cô Mây', style: 'Xiếc đu dây', about: 'Đu dây tung đòn chân, quấn dây xoay chóng mặt.', rope: true, stats: { speed: 4, power: 3, reach: 3 },
    set: { P: 'toe1', dP: 'toeL', fP: 'toeT', dfP: 'toeU', K: 'toeK', uK: 'toeJ', dK: 'toeS', fK: 'toeF', bK: 'toeB', KG: 'toeH', S: 'toeX', T: 'whirl', bT: 'throwB', G: 'toeG', X: 'swoop' },
  },
  hip: {
    id: 'hip', name: 'B-boy Tèo', style: 'Hiphop trồng chuối', about: 'Đứng bằng hai tay, xoay đầu, đá quét vòng tròn.', hand: true, stats: { speed: 4, power: 4, reach: 2 },
    set: { P: 'hip1', dP: 'hipL', fP: 'hipT', dfP: 'hipU', K: 'hipK', uK: 'hipJ', dK: 'hipS', fK: 'hipF', bK: 'hipB', S: 'headS', T: 'throwF', bT: 'throwB', G: 'hipG', X: 'horse' },
  },
  hoi: {
    id: 'hoi', name: 'Ông Hội Đồng', style: 'Ba toong gian xảo', about: 'Miệng ngọt tay hiểm, móc cổ, sai lính đánh hèo.', council: true, stats: { speed: 3, power: 4, reach: 3 },
    set: { ...VOVINAM, P: 'ba1', dP: 'baL', fP: 'baT', dfP: 'baU', K: 'stomp', bK: 'baB', S: 'baS', G: 'baG', KG: 'baH', X: 'toa' },
  },
  tuong: {
    id: 'tuong', name: 'Tướng Quân', style: 'Đại đao cưỡi ngựa', about: 'Đại đao tầm xa, ngựa chiến hí vang rồi đá hậu.', mount: true, stats: { speed: 2, power: 5, reach: 4 },
    set: { P: 'ma1', dP: 'maL', fP: 'maT', dfP: 'maU', K: 'maK', uK: 'maJ', dK: 'maS', fK: 'maF', bK: 'maB', KG: 'maR', S: 'maX', T: 'throwF', bT: 'throwB', G: 'maG', X: 'tram' },
  },
};
export const CHAR_IDS = Object.keys(CHARS) as CharId[];

/** mọi đòn của một võ sĩ, kể cả đòn nối chuỗi, theo thứ tự lệnh */
export function movesOf(id: CharId, next: (m: MoveId) => MoveId[]): MoveId[] {
  const out: MoveId[] = [], add = (m: MoveId) => { if (!out.includes(m)) { out.push(m); next(m).forEach(add); } };
  Object.values(CHARS[id].set).forEach(add);
  return out;
}
