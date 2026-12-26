/**
 * Bảng đòn. Mọi con số đều tính bằng khung hình (60 khung = 1 giây) và mét.
 * startup  = khung đầu tiên đòn có thể trúng
 * onHit / onGuard = lợi thế khung của người đánh sau khi trúng / bị đỡ
 */
export type Height = 'high' | 'mid' | 'low';
export type Effect = 'stun' | 'knockdown' | 'launch';
export type Button = 'P' | 'K' | 'T' | 'S' | 'X' | 'KG'; // X = P+K+G (gọi xe), KG = K+G (chỉ ai có đòn riêng), T = P+G (vật), S = P+K (tuyệt chiêu)

export interface Move {
  name: string;
  cmd: string;
  height: Height;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  reach: number;
  /** nửa bề rộng vùng trúng; đòn vòng rộng hơn nên bắt được bước ngang */
  width: number;
  circular?: boolean;
  onHit: number;
  onGuard: number;
  effect: Effect;
  /** hiệu ứng khi trúng phản đòn, nếu khác bình thường */
  counterEffect?: Effect;
  /** quãng đường lao tới trong lúc ra đòn */
  advance: number;
  /** lực đẩy lùi đối thủ, mét/khung */
  push: number;
  /** đánh được đối thủ đang nằm */
  ground?: boolean;
  /** đang bay lên: đòn thấp đánh hụt */
  hop?: boolean;
  /** người đánh đang ngồi: đòn cao đánh hụt */
  crouching?: boolean;
  /** chỉ thấp người tới khung này rồi bật dậy */
  rise?: number;
  /** tuyệt chiêu: trúng người đang đứng thì chuyển sang màn kẹp cổ quật ngã */
  scissor?: boolean;
  super?: boolean;
  /** trúng thì quấn đai vào cổ mà siết */
  belt?: boolean;
  /** trúng thì leo lên người đối thủ mà đánh; thủ không đỡ được, chỉ ngồi xuống hoặc né */
  climb?: boolean;
  /** trúng thì ôm đầu đối thủ mà lên gối */
  clinch?: boolean;
  /** trúng thì chộp đầu, nhét tỏi vào miệng đối thủ */
  garlic?: boolean;
  /** trúng thì bắt lấy đối thủ mà khóa (bẻ tay, siết cổ) */
  lock?: boolean;
  /** trúng thì đánh tiếp cả loạt: xoay đầu hoặc đá ngựa */
  drill?: boolean;
  /** trúng thì xoay lưng đối thủ lại mà quất gậy */
  lash?: boolean;
  /** phóng binh khí đi: trúng hay không do cây dao đang bay quyết định */
  hurl?: boolean;
  /** trúng thì ôm chân kéo ngã rồi khóa gối */
  legbar?: boolean;
  /** trúng thì hai chân kẹp hông, nhấc bổng lên rồi quăng */
  hoist?: boolean;
  /** ngựa phi tới: chạm vào người đang đứng thì quay mông lại đá hậu */
  tram?: boolean;
  /** đạp chiếc võng lăn đi: trúng hay không do chiếc võng quyết định */
  cart?: boolean;
  /** đánh từ xa, không chạm vào người đối thủ */
  ranged?: boolean;
  throwDir?: 'front' | 'back';
  next?: Partial<Record<Button, MoveId>>;
}

export type MoveId =
  | 'jab' | 'cross' | 'finishP' | 'finishK' | 'elbow' | 'lowP' | 'upper'
  | 'highK' | 'sideK' | 'spinK' | 'sweep' | 'flyK' | 'groundP' | 'throwF' | 'throwB' | 'gnp' | 'scissor' | 'shinK'
  // binh khí của Tú Phố
  | 'thrust' | 'slash' | 'chop' | 'lunge' | 'poke' | 'poleUp' | 'stomp' | 'poleSpin' | 'poleSweep' | 'rush' | 'ride' | 'hurl'
  // chưởng của Thầy Bảy
  | 'palm' | 'palm2' | 'twinPalm' | 'qi' | 'choke' | 'zap'
  // Muay Thái của Somchai
  | 'roundK' | 'lowK' | 'teep' | 'faceK' | 'backElbow' | 'clinch' | 'climb'
  // múa quạt và củ tỏi của Khá Bảnh
  | 'fanSlap' | 'garlic' | 'fan'
  // đòn khóa của Kenji
  | 'armbar' | 'legbar' | 'rnc'
  // gậy tre và chiếc võng của Thầy Ông Nội
  | 'cane1' | 'cane2' | 'cane3' | 'caneT' | 'caneL' | 'caneU' | 'caneS' | 'caneG' | 'swingK' | 'hopK' | 'ramK' | 'cotK' | 'spinB' | 'lash' | 'mob'
  // ba toong và phán quan của Ông Hội Đồng
  | 'ba1' | 'ba2' | 'ba3' | 'baT' | 'baL' | 'baU' | 'baB' | 'baG' | 'baH' | 'hulk' | 'cable' | 'orb' | 'coffee' | 'ddos' | 'baS' | 'toa'
  // bàn phím và robot của Anh IT
  | 'key1' | 'key2' | 'key3' | 'keyT' | 'keyL' | 'keyU' | 'keyB' | 'keyG' | 'keyS' | 'bot'
  // đòn chân trên dây của Cô Mây
  | 'toe1' | 'toe2' | 'toe3' | 'toeT' | 'toeL' | 'toeU' | 'toeK' | 'toeJ' | 'toeS' | 'toeF' | 'toeB' | 'toeG' | 'toeH' | 'toeX' | 'swoop' | 'whirl'
  // trồng chuối của B-boy Tèo
  | 'hip1' | 'hip2' | 'hip3' | 'hipT' | 'hipL' | 'hipU' | 'hipK' | 'hipJ' | 'hipS' | 'hipF' | 'hipB' | 'hipG' | 'headS' | 'horse'
  // đại đao và ngựa chiến của Tướng Quân
  | 'ma1' | 'ma2' | 'ma3' | 'maT' | 'maL' | 'maU' | 'maB' | 'maK' | 'maJ' | 'maS' | 'maF' | 'maG' | 'maR' | 'maX' | 'tram';

const NARROW = 0.42;

export const MOVES: Record<MoveId, Move> = {
  jab: {
    name: 'Đấm thẳng', cmd: 'P', height: 'high', startup: 11, active: 2, recovery: 14, damage: 10,
    reach: 1.25, width: NARROW, onHit: 6, onGuard: 1, effect: 'stun', advance: 0.12, push: 0.018,
    next: { P: 'cross' },
  },
  cross: {
    name: 'Liên hoàn 2', cmd: 'P P', height: 'high', startup: 10, active: 2, recovery: 17, damage: 12,
    reach: 1.35, width: NARROW, onHit: 5, onGuard: -2, effect: 'stun', advance: 0.18, push: 0.02,
    next: { P: 'finishP', K: 'finishK' },
  },
  finishP: {
    name: 'Chỏ kết', cmd: 'P P P', height: 'mid', startup: 14, active: 3, recovery: 21, damage: 18,
    reach: 1.3, width: NARROW, onHit: 3, onGuard: -7, effect: 'knockdown', advance: 0.35, push: 0.04,
  },
  finishK: {
    name: 'Đá vòng kết', cmd: 'P P K', height: 'high', startup: 15, active: 3, recovery: 23, damage: 24,
    reach: 1.5, width: 1, circular: true, onHit: 0, onGuard: -9, effect: 'knockdown', advance: 0.15, push: 0.05,
  },
  elbow: {
    name: 'Chỏ xông', cmd: '→ P', height: 'mid', startup: 14, active: 3, recovery: 18, damage: 19,
    reach: 1.2, width: NARROW, onHit: 5, onGuard: -5, effect: 'stun', counterEffect: 'knockdown',
    advance: 0.45, push: 0.028,
  },
  lowP: {
    name: 'Đấm thấp', cmd: '↓ P', height: 'low', startup: 12, active: 2, recovery: 15, damage: 8,
    reach: 1.2, width: NARROW, onHit: 4, onGuard: -4, effect: 'stun', advance: 0.05, push: 0.015, crouching: true,
  },
  upper: {
    name: 'Móc lên', cmd: '↘ P', height: 'mid', startup: 17, active: 3, recovery: 25, damage: 18,
    reach: 1.2, width: NARROW, onHit: 0, onGuard: -15, effect: 'launch', advance: 0.3, push: 0.014,
  },
  highK: {
    name: 'Đá cao', cmd: 'K', height: 'high', startup: 16, active: 3, recovery: 22, damage: 26,
    reach: 1.5, width: 1, circular: true, onHit: 0, onGuard: -8, effect: 'knockdown', advance: 0.1, push: 0.045,
  },
  sideK: {
    name: 'Đá tống ngang', cmd: '→ K', height: 'mid', startup: 18, active: 3, recovery: 23, damage: 24,
    reach: 1.7, width: NARROW, onHit: 0, onGuard: -10, effect: 'knockdown', advance: 0.35, push: 0.068,
  },
  spinK: {
    name: 'Đá xoay sau', cmd: '← K', height: 'mid', startup: 21, active: 3, recovery: 24, damage: 26,
    reach: 1.5, width: 1.1, circular: true, onHit: 0, onGuard: -11, effect: 'knockdown', advance: 0.15, push: 0.055,
  },
  sweep: {
    name: 'Quét trụ', cmd: '↓ K', height: 'low', startup: 21, active: 3, recovery: 27, damage: 16,
    reach: 1.4, width: 1.1, circular: true, onHit: 0, onGuard: -17, effect: 'knockdown', advance: 0.05, push: 0.012,
    ground: true, crouching: true,
  },
  flyK: {
    name: 'Đá bay', cmd: '↑ K', height: 'mid', startup: 27, active: 5, recovery: 27, damage: 36,
    reach: 1.5, width: NARROW, onHit: 0, onGuard: -18, effect: 'knockdown', advance: 1.1, push: 0.05, hop: true,
  },
  groundP: {
    name: 'Đấm bồi', cmd: '↓ P (địch nằm)', height: 'low', startup: 18, active: 3, recovery: 24, damage: 12,
    reach: 1.7, width: 0.7, onHit: 0, onGuard: -8, effect: 'stun', advance: 0.4, push: 0, ground: true, crouching: true,
  },
  shinK: {
    name: 'Tuyệt chiêu Đạp ống đồng', cmd: 'P+K', height: 'low', startup: 29, active: 4, recovery: 42, damage: 30,
    reach: 1.5, width: NARROW, onHit: 0, onGuard: -29, effect: 'knockdown', advance: 0.75, push: 0.026, crouching: true, super: true,
  },
  scissor: { // damage là tổng cú quật và cú đấm bồi
    name: 'Tuyệt chiêu Kẹp cổ', cmd: 'P+K+G', height: 'high', startup: 24, active: 4, recovery: 34, damage: 80,
    reach: 1.45, width: NARROW, onHit: 0, onGuard: -22, effect: 'knockdown', advance: 0.9, push: 0.04, hop: true, scissor: true, super: true,
  },
  thrust: {
    name: 'Đâm thẳng', cmd: 'P', height: 'high', startup: 17, active: 2, recovery: 20, damage: 10,
    reach: 1.9, width: 0.36, onHit: 2, onGuard: -6, effect: 'stun', advance: 0.1, push: 0.022, next: { P: 'slash' },
  },
  slash: {
    name: 'Chém chéo', cmd: 'P P', height: 'mid', startup: 17, active: 3, recovery: 20, damage: 12,
    reach: 1.85, width: 0.75, onHit: 3, onGuard: -10, effect: 'stun', advance: 0.2, push: 0.024, next: { P: 'chop' },
  },
  chop: {
    name: 'Bổ dọc', cmd: 'P P P', height: 'mid', startup: 20, active: 3, recovery: 26, damage: 18,
    reach: 1.95, width: 0.36, onHit: 0, onGuard: -13, effect: 'knockdown', advance: 0.25, push: 0.03,
  },
  lunge: {
    name: 'Xốc tới', cmd: '→ P', height: 'mid', startup: 23, active: 3, recovery: 28, damage: 20,
    reach: 2.05, width: 0.36, onHit: 0, onGuard: -14, effect: 'knockdown', advance: 0.5, push: 0.045,
  },
  poke: {
    name: 'Chọc chân', cmd: '↓ P', height: 'low', startup: 18, active: 2, recovery: 21, damage: 8,
    reach: 1.95, width: 0.36, onHit: 2, onGuard: -9, effect: 'stun', advance: 0.05, push: 0.016, crouching: true,
  },
  poleUp: {
    name: 'Hất cán', cmd: '↘ P', height: 'mid', startup: 20, active: 3, recovery: 27, damage: 17,
    reach: 1.65, width: 0.4, onHit: 0, onGuard: -17, effect: 'launch', advance: 0.2, push: 0.012,
  },
  stomp: {
    name: 'Đạp bụng', cmd: 'K', height: 'mid', startup: 14, active: 3, recovery: 21, damage: 13,
    reach: 1.3, width: NARROW, onHit: 3, onGuard: -8, effect: 'stun', counterEffect: 'knockdown', advance: 0.1, push: 0.036,
  },
  poleSpin: {
    name: 'Quét vòng', cmd: '← K', height: 'mid', startup: 28, active: 4, recovery: 28, damage: 24,
    reach: 1.95, width: 1.4, circular: true, onHit: 0, onGuard: -16, effect: 'knockdown', advance: 0.1, push: 0.05,
  },
  poleSweep: {
    name: 'Quét gầm', cmd: '↓ K', height: 'low', startup: 25, active: 3, recovery: 29, damage: 14,
    reach: 1.85, width: 1.2, circular: true, onHit: 0, onGuard: -19, effect: 'knockdown', advance: 0.05, push: 0.012, ground: true, crouching: true,
  },
  hurl: { // startup là lúc dao rời tay; reach chỉ để máy biết đòn này tới rất xa
    name: 'Tuyệt chiêu Phóng lợn', cmd: '← → P', height: 'high', startup: 24, active: 1, recovery: 24, damage: 52,
    reach: 9, width: 0.38, onHit: 0, onGuard: -10, effect: 'knockdown', advance: 0.15, push: 0.05, super: true, ranged: true, hurl: true,
  },
  rush: {
    name: 'Tuyệt chiêu Xông phố', cmd: 'P+K', height: 'mid', startup: 32, active: 5, recovery: 36, damage: 48,
    reach: 2.15, width: 0.38, onHit: 0, onGuard: -24, effect: 'knockdown', advance: 1.7, push: 0.062, super: true,
  },
  ride: { // startup là lúc còn bị ngắt được; phần còn lại do Sim điều khiển
    name: 'Tuyệt chiêu Gọi Exciter', cmd: 'P+K+G', height: 'mid', startup: 34, active: 1, recovery: 30, damage: 40,
    reach: 0, width: 0.55, onHit: 0, onGuard: 0, effect: 'knockdown', advance: 0, push: 0.06, super: true,
  },
  palm: {
    name: 'Chưởng trước', cmd: 'P', height: 'high', startup: 12, active: 2, recovery: 14, damage: 10,
    reach: 1.25, width: NARROW, onHit: 5, onGuard: -1, effect: 'stun', advance: 0.1, push: 0.014, next: { P: 'palm2' },
  },
  palm2: {
    name: 'Chưởng sau', cmd: 'P P', height: 'high', startup: 11, active: 2, recovery: 18, damage: 11,
    reach: 1.3, width: NARROW, onHit: 5, onGuard: -4, effect: 'stun', advance: 0.18, push: 0.016, next: { P: 'twinPalm', K: 'finishK' },
  },
  twinPalm: {
    name: 'Song chưởng', cmd: 'P P P', height: 'mid', startup: 16, active: 3, recovery: 25, damage: 18,
    reach: 1.45, width: 0.4, onHit: 0, onGuard: -13, effect: 'knockdown', advance: 0.3, push: 0.038,
  },
  qi: {
    name: 'Đẩy khí', cmd: '→ P', height: 'mid', startup: 23, active: 3, recovery: 27, damage: 15,
    reach: 2.3, width: 0.42, onHit: 0, onGuard: -11, effect: 'stun', counterEffect: 'knockdown', advance: 0.05, push: 0.036, ranged: true,
  },
  choke: {
    name: 'Tuyệt chiêu Siết đai', cmd: 'P+K', height: 'high', startup: 26, active: 4, recovery: 34, damage: 64,
    reach: 1.75, width: NARROW, onHit: 0, onGuard: -22, effect: 'knockdown', advance: 0.35, push: 0.04, super: true, belt: true,
  },
  zap: { // startup là lúc còn bị ngắt được; phần còn lại do Sim điều khiển. damage là tổng cả lượt giật
    name: 'Tuyệt chiêu Tam điện', cmd: 'P+K+G', height: 'mid', startup: 34, active: 1, recovery: 30, damage: 90,
    reach: 0, width: 0.75, onHit: 0, onGuard: 0, effect: 'knockdown', advance: 0, push: 0.036, super: true,
  },
  roundK: {
    name: 'Đá ống quyển', cmd: 'K', height: 'mid', startup: 15, active: 3, recovery: 20, damage: 19,
    reach: 1.45, width: 0.55, onHit: 3, onGuard: -9, effect: 'stun', counterEffect: 'knockdown', advance: 0.15, push: 0.03,
  },
  lowK: {
    name: 'Đá quét đùi', cmd: '↓ K', height: 'low', startup: 17, active: 3, recovery: 21, damage: 12,
    reach: 1.35, width: 0.45, onHit: 3, onGuard: -11, effect: 'stun', advance: 0.12, push: 0.012,
  },
  teep: {
    name: 'Đạp teep', cmd: '→ K', height: 'mid', startup: 13, active: 3, recovery: 19, damage: 13,
    reach: 1.55, width: NARROW, onHit: 1, onGuard: -8, effect: 'stun', counterEffect: 'knockdown', advance: 0.12, push: 0.048,
  },
  faceK: { // thụp xuống đi hai bước dưới đòn cao, rồi bật dậy đạp thẳng vào mặt
    name: 'Thụp người đạp mặt', cmd: 'K+G', height: 'high', startup: 38, active: 3, recovery: 27, damage: 36,
    reach: 1.5, width: NARROW, onHit: 0, onGuard: -14, effect: 'knockdown', advance: 1.6, push: 0.05, crouching: true, rise: 31,
  },
  backElbow: {
    name: 'Chỏ xoay', cmd: '← K', height: 'high', startup: 21, active: 3, recovery: 26, damage: 26,
    reach: 1.2, width: 0.9, circular: true, onHit: 0, onGuard: -13, effect: 'knockdown', advance: 0.35, push: 0.035,
  },
  clinch: { // damage là tổng cả loạt gối
    name: 'Tuyệt chiêu Ôm đầu lên gối', cmd: 'P+K', height: 'high', startup: 20, active: 4, recovery: 30, damage: 58,
    reach: 1.15, width: NARROW, onHit: 0, onGuard: -18, effect: 'knockdown', advance: 1.1, push: 0.04, super: true, clinch: true,
  },
  climb: { // damage là tổng cả loạt chỏ
    name: 'Tuyệt chiêu Mưa chỏ', cmd: 'P+K+G', height: 'high', startup: 30, active: 5, recovery: 36, damage: 80,
    reach: 1.05, width: NARROW, onHit: 0, onGuard: 0, effect: 'knockdown', advance: 1.3, push: 0.035, super: true, climb: true,
  },
  fanSlap: {
    name: 'Tát quạt', cmd: '→ P', height: 'mid', startup: 17, active: 3, recovery: 23, damage: 13,
    reach: 1.25, width: 0.7, onHit: 2, onGuard: -9, effect: 'stun', counterEffect: 'knockdown', advance: 0.4, push: 0.028,
  },
  garlic: { // damage là tổng ba nhát tọng và cú ngã
    name: 'Tuyệt chiêu Nhét tỏi', cmd: 'P+K', height: 'high', startup: 22, active: 4, recovery: 32, damage: 50,
    reach: 1.2, width: NARROW, onHit: 0, onGuard: -19, effect: 'knockdown', advance: 1.05, push: 0.03, super: true, garlic: true,
  },
  fan: { // startup là lúc còn bị ngắt được; phần còn lại do Sim điều khiển. width là tầm trúng của chai
    name: 'Tuyệt chiêu Ta lăng tà lăng', cmd: 'P+K+G', height: 'mid', startup: 34, active: 1, recovery: 30, damage: 84,
    reach: 0, width: 0.42, onHit: 0, onGuard: 0, effect: 'knockdown', advance: 0, push: 0.045, super: true,
  },
  armbar: { // damage là tổng cú quét ngã, các nhịp ghì và cú bẻ
    name: 'Tuyệt chiêu Armbar bẻ tay', cmd: 'P+K', height: 'high', startup: 21, active: 4, recovery: 32, damage: 56,
    reach: 1.15, width: NARROW, onHit: 0, onGuard: -19, effect: 'knockdown', advance: 1.0, push: 0.03, super: true, lock: true,
  },
  legbar: { // lao thấp ôm chân: chỉ thủ ngồi mới đỡ được. damage là tổng cú ngã, các nhịp ghì và cú bẻ
    name: 'Kneebar bẻ chân', cmd: 'K+G', height: 'low', startup: 23, active: 3, recovery: 31, damage: 40,
    reach: 1.15, width: NARROW, onHit: 0, onGuard: -19, effect: 'knockdown', advance: 0.9, push: 0.03, crouching: true, legbar: true,
  },
  rnc: { // damage là tổng cả lượt siết
    name: 'Tuyệt chiêu Siết cổ submission', cmd: 'P+K+G', height: 'high', startup: 25, active: 4, recovery: 36, damage: 88,
    reach: 1.15, width: NARROW, onHit: 0, onGuard: -22, effect: 'knockdown', advance: 1.2, push: 0.03, super: true, lock: true,
  },
  cane1: {
    name: 'Gõ gậy', cmd: 'P', height: 'high', startup: 13, active: 2, recovery: 16, damage: 10,
    reach: 1.6, width: 0.4, onHit: 5, onGuard: -2, effect: 'stun', advance: 0.1, push: 0.018, next: { P: 'cane2' },
  },
  cane2: {
    name: 'Quất ngang', cmd: 'P P', height: 'mid', startup: 14, active: 3, recovery: 19, damage: 11,
    reach: 1.6, width: 0.7, onHit: 4, onGuard: -7, effect: 'stun', advance: 0.18, push: 0.02, next: { P: 'cane3', K: 'swingK' },
  },
  cane3: {
    name: 'Bổ gậy', cmd: 'P P P', height: 'mid', startup: 17, active: 3, recovery: 24, damage: 18,
    reach: 1.65, width: 0.4, onHit: 0, onGuard: -11, effect: 'knockdown', advance: 0.25, push: 0.034,
  },
  caneT: {
    name: 'Thọc gậy', cmd: '→ P', height: 'mid', startup: 18, active: 3, recovery: 22, damage: 17,
    reach: 1.85, width: 0.36, onHit: 2, onGuard: -9, effect: 'stun', counterEffect: 'knockdown', advance: 0.25, push: 0.036,
  },
  caneL: {
    name: 'Khều chân', cmd: '↓ P', height: 'low', startup: 15, active: 2, recovery: 18, damage: 8,
    reach: 1.6, width: 0.4, onHit: 3, onGuard: -7, effect: 'stun', advance: 0.05, push: 0.015, crouching: true,
  },
  caneU: {
    name: 'Hất gậy', cmd: '↘ P', height: 'mid', startup: 19, active: 3, recovery: 26, damage: 17,
    reach: 1.45, width: 0.42, onHit: 0, onGuard: -16, effect: 'launch', advance: 0.25, push: 0.013,
  },
  caneS: {
    name: 'Quét gậy', cmd: '↓ K', height: 'low', startup: 23, active: 3, recovery: 28, damage: 15,
    reach: 1.6, width: 1.1, circular: true, onHit: 0, onGuard: -18, effect: 'knockdown', advance: 0.05, push: 0.012, ground: true, crouching: true,
  },
  caneG: {
    name: 'Gõ bồi', cmd: '↓ P (địch nằm)', height: 'low', startup: 18, active: 3, recovery: 24, damage: 12,
    reach: 1.8, width: 0.7, onHit: 0, onGuard: -8, effect: 'stun', advance: 0.4, push: 0, ground: true, crouching: true,
  },
  swingK: {
    name: 'Đu võng đạp', cmd: 'K', height: 'mid', startup: 16, active: 3, recovery: 22, damage: 19,
    reach: 1.3, width: 0.45, onHit: 0, onGuard: -9, effect: 'knockdown', advance: 0.2, push: 0.05,
  },
  hopK: {
    name: 'Nhún võng đạp đôi', cmd: '↑ K', height: 'mid', startup: 27, active: 5, recovery: 27, damage: 34,
    reach: 1.4, width: 0.45, onHit: 0, onGuard: -18, effect: 'knockdown', advance: 1.1, push: 0.05, hop: true,
  },
  ramK: {
    name: 'Lăn võng húc', cmd: '→ K', height: 'mid', startup: 20, active: 4, recovery: 24, damage: 22,
    reach: 1.2, width: 0.5, onHit: 0, onGuard: -11, effect: 'knockdown', advance: 0.85, push: 0.058,
  },
  cotK: { // startup là lúc chân chạm võng; phần sau là chờ võng lăn đi rồi lăn về (xem CART). reach chỉ để máy biết đòn này tới xa
    name: 'Đứng dậy đạp võng', cmd: 'K+G', height: 'mid', startup: 30, active: 1, recovery: 63, damage: 30,
    reach: 5, width: 0.5, onHit: 0, onGuard: -16, effect: 'knockdown', advance: 0, push: 0.05, ranged: true, cart: true,
  },
  spinB: {
    name: 'Xoay võng quật gậy', cmd: '← K', height: 'mid', startup: 24, active: 4, recovery: 26, damage: 25,
    reach: 1.65, width: 1.2, circular: true, onHit: 0, onGuard: -13, effect: 'knockdown', advance: 0.1, push: 0.05,
  },
  lash: { // damage là tổng cả năm gậy và cú ngã
    name: 'Tuyệt chiêu Gậy ông đập lưng mày', cmd: 'P+K', height: 'mid', startup: 27, active: 5, recovery: 36, damage: 50,
    reach: 1.25, width: 0.48, onHit: 0, onGuard: -22, effect: 'knockdown', advance: 1.7, push: 0.034, super: true, lash: true,
  },
  mob: { // startup là lúc còn bị ngắt được; phần còn lại do Sim điều khiển. width là tầm vây của chú tiểu, damage là tổng cả trận đòn
    name: 'Tuyệt chiêu Chú tiểu đánh túi bụi', cmd: 'P+K+G', height: 'mid', startup: 34, active: 1, recovery: 30, damage: 88,
    reach: 0, width: 0.75, onHit: 0, onGuard: 0, effect: 'knockdown', advance: 0, push: 0.036, super: true,
  },
  ba1: {
    name: 'Gõ ba toong', cmd: 'P', height: 'high', startup: 12, active: 2, recovery: 15, damage: 10,
    reach: 1.42, width: 0.42, onHit: 5, onGuard: -1, effect: 'stun', advance: 0.12, push: 0.018, next: { P: 'ba2' },
  },
  ba2: {
    name: 'Quất ngang', cmd: 'P P', height: 'mid', startup: 13, active: 3, recovery: 18, damage: 11,
    reach: 1.45, width: 0.7, onHit: 4, onGuard: -6, effect: 'stun', advance: 0.2, push: 0.02, next: { P: 'ba3', K: 'finishK' },
  },
  ba3: {
    name: 'Bổ đầu', cmd: 'P P P', height: 'mid', startup: 17, active: 3, recovery: 24, damage: 19,
    reach: 1.45, width: 0.42, onHit: 0, onGuard: -11, effect: 'knockdown', advance: 0.3, push: 0.034,
  },
  baT: {
    name: 'Chọc ba toong', cmd: '→ P', height: 'mid', startup: 16, active: 3, recovery: 20, damage: 14,
    reach: 1.55, width: 0.38, onHit: 3, onGuard: -7, effect: 'stun', counterEffect: 'knockdown', advance: 0.4, push: 0.032,
  },
  baL: {
    name: 'Gõ ống quyển', cmd: '↓ P', height: 'low', startup: 14, active: 2, recovery: 17, damage: 8,
    reach: 1.4, width: 0.42, onHit: 3, onGuard: -6, effect: 'stun', advance: 0.05, push: 0.015, crouching: true,
  },
  baU: {
    name: 'Móc hàm', cmd: '↘ P', height: 'mid', startup: 18, active: 3, recovery: 25, damage: 17,
    reach: 1.3, width: 0.42, onHit: 0, onGuard: -15, effect: 'launch', advance: 0.28, push: 0.013,
  },
  baB: {
    name: 'Quay lưng quất trộm', cmd: '← K', height: 'mid', startup: 22, active: 3, recovery: 25, damage: 25,
    reach: 1.5, width: 1.15, circular: true, onHit: 0, onGuard: -12, effect: 'knockdown', advance: 0.12, push: 0.052,
  },
  baG: {
    name: 'Gõ bồi', cmd: '↓ P (địch nằm)', height: 'low', startup: 18, active: 3, recovery: 24, damage: 12,
    reach: 1.75, width: 0.7, onHit: 0, onGuard: -8, effect: 'stun', advance: 0.4, push: 0, ground: true, crouching: true,
  },
  baH: { // quay đầu móc của ba toong ra trước, móc gáy kéo lại rồi đạp; damage là tổng cả cú móc và cú đạp
    name: 'Móc cổ kéo đạp', cmd: 'K+G', height: 'high', startup: 20, active: 3, recovery: 29, damage: 28,
    reach: 1.7, width: 0.42, onHit: 0, onGuard: -15, effect: 'knockdown', advance: 0.3, push: 0.045, hoist: true,
  },
  baS: { // quỳ xuống vái lạy xin tha, đòn cao bay qua đầu, rồi bất thần chọc
    name: 'Tuyệt chiêu Vái lạy đánh lén', cmd: 'P+K', height: 'mid', startup: 34, active: 4, recovery: 34, damage: 42,
    reach: 1.55, width: 0.45, onHit: 0, onGuard: -22, effect: 'knockdown', advance: 1.2, push: 0.055, super: true, crouching: true, rise: 28,
  },
  toa: { // startup là lúc còn bị ngắt được; phần còn lại do Sim điều khiển. width là tầm vây của lính, damage là tổng cả mười hèo
    name: 'Tuyệt chiêu Phán quan xử án', cmd: 'P+K+G', height: 'mid', startup: 34, active: 1, recovery: 30, damage: 88,
    reach: 0, width: 0.75, onHit: 0, onGuard: 0, effect: 'knockdown', advance: 0, push: 0.03, super: true,
  },
  key1: {
    name: 'Phím Enter', cmd: 'P', height: 'high', startup: 12, active: 2, recovery: 15, damage: 10,
    reach: 1.42, width: 0.42, onHit: 5, onGuard: -1, effect: 'stun', advance: 0.12, push: 0.018, next: { P: 'key2' },
  },
  key2: {
    name: 'Phím Shift', cmd: 'P P', height: 'mid', startup: 13, active: 3, recovery: 18, damage: 11,
    reach: 1.45, width: 0.7, onHit: 4, onGuard: -6, effect: 'stun', advance: 0.2, push: 0.02, next: { P: 'key3', K: 'finishK' },
  },
  key3: {
    name: 'Ctrl Alt Delete', cmd: 'P P P', height: 'mid', startup: 17, active: 3, recovery: 24, damage: 19,
    reach: 1.45, width: 0.42, onHit: 0, onGuard: -11, effect: 'knockdown', advance: 0.3, push: 0.034,
  },
  keyT: {
    name: 'Phím Tab', cmd: '→ P', height: 'mid', startup: 16, active: 3, recovery: 20, damage: 17,
    reach: 1.55, width: 0.38, onHit: 3, onGuard: -7, effect: 'stun', counterEffect: 'knockdown', advance: 0.4, push: 0.032,
  },
  keyL: {
    name: 'Page Down', cmd: '↓ P', height: 'low', startup: 14, active: 2, recovery: 17, damage: 8,
    reach: 1.4, width: 0.42, onHit: 3, onGuard: -6, effect: 'stun', advance: 0.05, push: 0.015, crouching: true,
  },
  keyU: {
    name: 'Page Up', cmd: '↘ P', height: 'mid', startup: 18, active: 3, recovery: 25, damage: 17,
    reach: 1.3, width: 0.42, onHit: 0, onGuard: -15, effect: 'launch', advance: 0.28, push: 0.013,
  },
  keyB: {
    name: 'Alt F4', cmd: '← K', height: 'mid', startup: 22, active: 3, recovery: 25, damage: 25,
    reach: 1.5, width: 1.15, circular: true, onHit: 0, onGuard: -12, effect: 'knockdown', advance: 0.12, push: 0.052,
  },
  keyG: {
    name: 'Gõ bồi', cmd: '↓ P (địch nằm)', height: 'low', startup: 18, active: 3, recovery: 24, damage: 12,
    reach: 1.75, width: 0.7, onHit: 0, onGuard: -8, effect: 'stun', advance: 0.4, push: 0, ground: true, crouching: true,
  },
  keyS: {
    name: 'Tuyệt chiêu Đập bàn phím', cmd: 'P+K', height: 'mid', startup: 28, active: 4, recovery: 36, damage: 48,
    reach: 1.55, width: 0.45, onHit: 0, onGuard: -23, effect: 'knockdown', advance: 1.3, push: 0.058, super: true,
  },
  bot: { // startup là lúc còn bị ngắt được; phần còn lại do Sim điều khiển. width là nửa bề rộng làn đạn, damage là tổng cả băng
    name: 'Tuyệt chiêu Triệu hồi robot', cmd: 'P+K+G', height: 'mid', startup: 34, active: 1, recovery: 30, damage: 85,
    reach: 0, width: 0.42, onHit: 0, onGuard: 0, effect: 'knockdown', advance: 0, push: 0.045, super: true,
  },
  toe1: {
    name: 'Mũi chân', cmd: 'P', height: 'high', startup: 11, active: 2, recovery: 15, damage: 9,
    reach: 1.35, width: 0.42, onHit: 5, onGuard: -1, effect: 'stun', advance: 0.12, push: 0.018, next: { P: 'toe2' },
  },
  toe2: {
    name: 'Đổi chân', cmd: 'P P', height: 'mid', startup: 12, active: 2, recovery: 17, damage: 10,
    reach: 1.38, width: 0.42, onHit: 4, onGuard: -5, effect: 'stun', advance: 0.2, push: 0.02, next: { P: 'toe3', K: 'toeB' },
  },
  toe3: {
    name: 'Song phi', cmd: 'P P P', height: 'mid', startup: 16, active: 3, recovery: 25, damage: 18,
    reach: 1.45, width: 0.42, onHit: 0, onGuard: -12, effect: 'knockdown', advance: 0.3, push: 0.036,
  },
  toeT: {
    name: 'Duỗi dây đạp thẳng', cmd: '→ P', height: 'mid', startup: 16, active: 3, recovery: 21, damage: 16,
    reach: 1.6, width: 0.38, onHit: 3, onGuard: -8, effect: 'stun', advance: 0.4, push: 0.034, counterEffect: 'knockdown',
  },
  toeL: {
    name: 'Gót quét', cmd: '↓ P', height: 'low', startup: 14, active: 2, recovery: 17, damage: 8,
    reach: 1.35, width: 0.42, onHit: 3, onGuard: -6, effect: 'stun', advance: 0.05, push: 0.015, crouching: true,
  },
  toeU: {
    name: 'Lộn ngược móc', cmd: '↘ P', height: 'mid', startup: 17, active: 3, recovery: 26, damage: 17,
    reach: 1.25, width: 0.42, onHit: 0, onGuard: -15, effect: 'launch', advance: 0.28, push: 0.013,
  },
  toeK: {
    name: 'Vòng cầu trên dây', cmd: 'K', height: 'high', startup: 15, active: 3, recovery: 20, damage: 16,
    reach: 1.5, width: 0.6, onHit: 3, onGuard: -6, effect: 'stun', advance: 0.2, push: 0.03, counterEffect: 'knockdown',
  },
  toeJ: {
    name: 'Xoạc chân bổ gót', cmd: '↑ K', height: 'mid', startup: 24, active: 4, recovery: 22, damage: 20,
    reach: 1.4, width: 0.42, onHit: 0, onGuard: -8, effect: 'knockdown', advance: 0.7, push: 0.03, hop: true,
  },
  toeS: {
    name: 'Quét sàn', cmd: '↓ K', height: 'low', startup: 19, active: 3, recovery: 25, damage: 15,
    reach: 1.45, width: 0.7, onHit: 0, onGuard: -14, effect: 'knockdown', advance: 0.1, push: 0.02, crouching: true,
  },
  toeF: {
    name: 'Đu tới đạp', cmd: '→ K', height: 'mid', startup: 20, active: 3, recovery: 22, damage: 21,
    reach: 1.5, width: 0.42, onHit: 0, onGuard: -9, effect: 'knockdown', advance: 0.8, push: 0.044,
  },
  toeB: {
    name: 'Chong chóng', cmd: '← K', height: 'mid', startup: 21, active: 4, recovery: 25, damage: 22,
    reach: 1.45, width: 1.15, onHit: 0, onGuard: -12, effect: 'knockdown', advance: 0.12, push: 0.048, circular: true,
  },
  toeG: {
    name: 'Thả gót', cmd: '↓ P (địch nằm)', height: 'low', startup: 18, active: 3, recovery: 24, damage: 12,
    reach: 1.75, width: 0.7, onHit: 0, onGuard: -8, effect: 'stun', advance: 0.4, push: 0, ground: true, crouching: true,
  },
  toeH: { // damage là tổng cả cú kẹp và cú quăng
    name: 'Gắp chân quăng', cmd: 'K+G', height: 'mid', startup: 21, active: 3, recovery: 28, damage: 34,
    reach: 1.35, width: 0.42, onHit: 0, onGuard: -17, effect: 'knockdown', advance: 0.45, push: 0.04, hoist: true,
  },
  toeX: {
    name: 'Tuyệt chiêu Lốc xoáy', cmd: 'P+K', height: 'mid', startup: 28, active: 4, recovery: 36, damage: 46,
    reach: 1.5, width: 0.45, onHit: 0, onGuard: -23, effect: 'knockdown', advance: 1.3, push: 0.056, super: true,
  },
  // startup là lúc còn bị ngắt được; phần còn lại do Sim điều khiển. width là nửa bề rộng đường lao
  swoop: {
    name: 'Tuyệt chiêu Đu dây sấm sét', cmd: 'P+K+G', height: 'mid', startup: 34, active: 1, recovery: 30, damage: 84,
    reach: 0, width: 0.5, onHit: 0, onGuard: 0, effect: 'knockdown', advance: 0, push: 0.066, super: true,
  },
  // trồng chuối của B-boy Tèo
  hip1: {
    name: 'Búng chân', cmd: 'P', height: 'high', startup: 11, active: 2, recovery: 15, damage: 10,
    reach: 1.3, width: 0.42, onHit: 5, onGuard: -1, effect: 'stun', advance: 0.14, push: 0.018, next: { P: 'hip2' },
  },
  hip2: {
    name: 'Đổi chân', cmd: 'P P', height: 'mid', startup: 12, active: 2, recovery: 17, damage: 10,
    reach: 1.34, width: 0.42, onHit: 4, onGuard: -5, effect: 'stun', advance: 0.22, push: 0.02, next: { P: 'hip3', K: 'hipB' },
  },
  hip3: {
    name: 'Đạp trời', cmd: 'P P P', height: 'mid', startup: 16, active: 3, recovery: 25, damage: 18,
    reach: 1.4, width: 0.42, onHit: 0, onGuard: -12, effect: 'knockdown', advance: 0.32, push: 0.026,
  },
  hipT: {
    name: 'Duỗi thẳng chân', cmd: '→ P', height: 'mid', startup: 16, active: 3, recovery: 21, damage: 17,
    reach: 1.48, width: 0.38, onHit: 3, onGuard: -8, effect: 'stun', advance: 0.45, push: 0.034, counterEffect: 'knockdown',
  },
  hipL: {
    name: 'Gạt cổ chân', cmd: '↓ P', height: 'low', startup: 14, active: 2, recovery: 17, damage: 8,
    reach: 1.3, width: 0.42, onHit: 3, onGuard: -6, effect: 'stun', advance: 0.08, push: 0.015, crouching: true,
  },
  hipU: {
    name: 'Bật tay hất gót', cmd: '↘ P', height: 'mid', startup: 17, active: 3, recovery: 26, damage: 17,
    reach: 1.25, width: 0.42, onHit: 0, onGuard: -15, effect: 'launch', advance: 0.3, push: 0.013,
  },
  hipK: {
    name: 'Kéo cắt', cmd: 'K', height: 'high', startup: 15, active: 3, recovery: 20, damage: 18,
    reach: 1.42, width: 0.6, onHit: 3, onGuard: -6, effect: 'stun', advance: 0.25, push: 0.03, counterEffect: 'knockdown',
  },
  hipJ: {
    name: 'Nhảy tay bổ gót', cmd: '↑ K', height: 'mid', startup: 24, active: 4, recovery: 22, damage: 21,
    reach: 1.35, width: 0.42, onHit: 0, onGuard: -8, effect: 'knockdown', advance: 0.75, push: 0.03, hop: true,
  },
  hipS: {
    name: 'Xoay compa', cmd: '↓ K', height: 'low', startup: 20, active: 3, recovery: 25, damage: 15,
    reach: 1.4, width: 1.0, onHit: 0, onGuard: -15, effect: 'knockdown', advance: 0.12, push: 0.02, crouching: true, circular: true,
  },
  hipF: {
    name: 'Chống tay đạp đôi', cmd: '→ K', height: 'mid', startup: 20, active: 3, recovery: 22, damage: 22,
    reach: 1.42, width: 0.42, onHit: 0, onGuard: -9, effect: 'knockdown', advance: 0.85, push: 0.028,
  },
  hipB: {
    name: 'Xoay cắt kéo', cmd: '← K', height: 'mid', startup: 22, active: 4, recovery: 25, damage: 23,
    reach: 1.4, width: 1.15, onHit: 0, onGuard: -12, effect: 'knockdown', advance: 0.15, push: 0.03, circular: true,
  },
  hipG: {
    name: 'Thả gót', cmd: '↓ P (địch nằm)', height: 'low', startup: 18, active: 3, recovery: 24, damage: 12,
    reach: 1.75, width: 0.7, onHit: 0, onGuard: -8, effect: 'stun', advance: 0.4, push: 0, ground: true, crouching: true,
  },
  headS: { // xoay đầu mà tiến; trúng thì khoan tiếp mấy vòng. damage là tổng cả lượt
    name: 'Tuyệt chiêu Xoay đầu', cmd: 'P+K', height: 'mid', startup: 28, active: 5, recovery: 34, damage: 48,
    reach: 1.15, width: 0.55, onHit: 0, onGuard: -21, effect: 'knockdown', advance: 1, push: 0.026, super: true, drill: true,
  },
  horse: { // damage là tổng cả mấy vòng chân
    name: 'Tuyệt chiêu Đá ngựa (flare)', cmd: 'P+K+G', height: 'mid', startup: 25, active: 4, recovery: 36, damage: 89,
    reach: 1.35, width: 0.45, onHit: 0, onGuard: -22, effect: 'knockdown', advance: 1.2, push: 0.028, super: true, drill: true,
  },
  // đại đao và ngựa chiến của Tướng Quân
  ma1: {
    name: 'Đâm đao', cmd: 'P', height: 'high', startup: 13, active: 2, recovery: 18, damage: 10,
    reach: 1.8, width: 0.38, onHit: 3, onGuard: -4, effect: 'stun', advance: 0.1, push: 0.02, next: { P: 'ma2' },
  },
  ma2: {
    name: 'Chém tạt', cmd: 'P P', height: 'mid', startup: 14, active: 3, recovery: 19, damage: 12,
    reach: 1.8, width: 0.75, onHit: 3, onGuard: -9, effect: 'stun', advance: 0.18, push: 0.024, next: { P: 'ma3' },
  },
  ma3: {
    name: 'Bổ đại đao', cmd: 'P P P', height: 'mid', startup: 19, active: 3, recovery: 26, damage: 18,
    reach: 1.85, width: 0.4, onHit: 0, onGuard: -13, effect: 'knockdown', advance: 0.25, push: 0.03,
  },
  maT: {
    name: 'Thúc ngựa đâm', cmd: '→ P', height: 'mid', startup: 19, active: 3, recovery: 25, damage: 19,
    reach: 1.95, width: 0.38, onHit: 0, onGuard: -13, effect: 'knockdown', advance: 0.55, push: 0.044,
  },
  maL: {
    name: 'Vớt chân', cmd: '↓ P', height: 'low', startup: 15, active: 2, recovery: 19, damage: 9,
    reach: 1.8, width: 0.4, onHit: 2, onGuard: -9, effect: 'stun', advance: 0.05, push: 0.016, crouching: true,
  },
  maU: {
    name: 'Hất đao', cmd: '↘ P', height: 'mid', startup: 19, active: 3, recovery: 27, damage: 17,
    reach: 1.65, width: 0.42, onHit: 0, onGuard: -16, effect: 'launch', advance: 0.2, push: 0.012,
  },
  maB: {
    name: 'Quay đại đao', cmd: '← K', height: 'mid', startup: 26, active: 4, recovery: 28, damage: 23,
    reach: 1.85, width: 1.4, circular: true, onHit: 0, onGuard: -15, effect: 'knockdown', advance: 0.1, push: 0.05,
  },
  maK: {
    name: 'Ngựa đá vó trước', cmd: 'K', height: 'mid', startup: 13, active: 3, recovery: 20, damage: 14,
    reach: 1.3, width: 0.42, onHit: 3, onGuard: -8, effect: 'stun', counterEffect: 'knockdown', advance: 0.12, push: 0.036,
  },
  maJ: {
    name: 'Chồm hai vó', cmd: '↑ K', height: 'mid', startup: 23, active: 4, recovery: 24, damage: 20,
    reach: 1.4, width: 0.45, onHit: 0, onGuard: -9, effect: 'knockdown', advance: 0.45, push: 0.036,
  },
  maS: {
    name: 'Vó quét', cmd: '↓ K', height: 'low', startup: 20, active: 3, recovery: 26, damage: 14,
    reach: 1.35, width: 0.7, onHit: 0, onGuard: -15, effect: 'knockdown', advance: 0.1, push: 0.016, crouching: true,
  },
  maF: {
    name: 'Ngựa húc', cmd: '→ K', height: 'mid', startup: 17, active: 4, recovery: 22, damage: 20,
    reach: 1.25, width: 0.5, onHit: 0, onGuard: -10, effect: 'knockdown', advance: 0.85, push: 0.046,
  },
  maG: {
    name: 'Vó giẫm', cmd: '↓ P (địch nằm)', height: 'low', startup: 18, active: 3, recovery: 24, damage: 12,
    reach: 1.75, width: 0.7, onHit: 0, onGuard: -8, effect: 'stun', advance: 0.4, push: 0, ground: true, crouching: true,
  },
  maR: {
    name: 'Chồm lên giáng vó', cmd: 'K+G', height: 'mid', startup: 32, active: 4, recovery: 32, damage: 32,
    reach: 1.5, width: 0.55, onHit: 0, onGuard: -18, effect: 'knockdown', advance: 0.5, push: 0.03,
  },
  maX: {
    name: 'Tuyệt chiêu Phi ngựa chém', cmd: 'P+K', height: 'mid', startup: 30, active: 5, recovery: 36, damage: 47,
    reach: 1.85, width: 0.45, onHit: 0, onGuard: -23, effect: 'knockdown', advance: 1.8, push: 0.058, super: true,
  },
  tram: { // startup: ghì cương, ngựa chồm lên hí; active: phi tới; trúng thì quay mông đá hậu. damage là tổng các cú đá
    name: 'Tuyệt chiêu Chiến mã đá hậu', cmd: 'P+K+G', height: 'mid', startup: 50, active: 64, recovery: 40, damage: 84,
    reach: 1.3, width: 0.5, onHit: 0, onGuard: -20, effect: 'knockdown', advance: 0, push: 0.07, super: true, tram: true,
  },
  whirl: { // xuống sàn, quấn dây quanh người đối thủ rồi quay vòng; damage là tổng, xong thì đối thủ còn loạng choạng WHIRL.dizzy khung
    name: 'Quấn dây xoay vòng', cmd: 'P+G', height: 'high', startup: 13, active: 1, recovery: 26, damage: 18,
    reach: 1.25, width: 0.5, onHit: 0, onGuard: 0, effect: 'stun', advance: 0.12, push: 0, throwDir: 'front',
  },
  throwF: {
    name: 'Quật trước', cmd: 'P+G', height: 'high', startup: 10, active: 1, recovery: 24, damage: 40,
    reach: 1.1, width: 0.5, onHit: 0, onGuard: 0, effect: 'knockdown', advance: 0.12, push: 0, throwDir: 'front',
  },
  ddos: { // startup: gõ phím; trúng thì đối thủ đứng hình DDOS.hold khung, thủ không đỡ được, phải bước ngang
    name: 'Tấn công DDoS', cmd: 'P+G (40% năng lượng)', height: 'mid', startup: 46, active: 3, recovery: 20, damage: 0,
    reach: 8, width: 0.45, onHit: 0, onGuard: 0, effect: 'stun', advance: 0, push: 0, ranged: true,
  },
  coffee: { // startup: cầm ly mời, hất ở khung COFFEE.toss, rồi cà phê bay tới nơi mới gây sát thương
    name: 'Hất cà phê nóng', cmd: 'K+G', height: 'mid', startup: 48, active: 5, recovery: 32, damage: 26,
    reach: 2.5, width: 0.5, onHit: 2, onGuard: -14, effect: 'stun', advance: 0.1, push: 0.03, ranged: true,
  },
  orb: { // startup: vận công; xong thì quả cầu tự bay quanh người. damage là mỗi lần chạm
    name: 'Luyện công cầu điện', cmd: 'P+G (20% năng lượng)', height: 'mid', startup: 44, active: 1, recovery: 14, damage: 14,
    reach: 0, width: 0, onHit: 0, onGuard: 0, effect: 'stun', advance: 0, push: 0.035, ranged: true,
  },
  cable: { // startup: lật nắp hầm dưới sàn, lôi dây điện lên rồi lao tới dí; damage là tổng cả lượt giật
    name: 'Dây điện dưới sàn', cmd: 'K+G', height: 'mid', startup: 40, active: 4, recovery: 30, damage: 38,
    reach: 1.25, width: 0.42, onHit: 0, onGuard: -14, effect: 'knockdown', advance: 0, push: 0.05, hoist: true,
  },
  hulk: { // startup: rời võng, xé áo, gồng; active: bước tới, chạm là bóp cổ. damage là tổng cả bóp, quẳng lẫn đập võng
    name: 'Bóp cổ quẳng, vác võng đập', cmd: 'P+G (30% năng lượng)', height: 'high', startup: 66, active: 60, recovery: 46, damage: 58,
    reach: 0.98, width: 0.42, onHit: 0, onGuard: 0, effect: 'knockdown', advance: 0, push: 0.075, climb: true,
  },
  gnp: { // damage là tổng cú vật, các cú đấm và cú chót
    name: 'Vật ngã ground and pound', cmd: 'P+G', height: 'high', startup: 10, active: 1, recovery: 24, damage: 42,
    reach: 1.1, width: 0.5, onHit: 0, onGuard: 0, effect: 'knockdown', advance: 0.12, push: 0, throwDir: 'front',
  },
  throwB: {
    name: 'Quăng qua đầu', cmd: '← P+G', height: 'high', startup: 10, active: 1, recovery: 24, damage: 34,
    reach: 1.1, width: 0.5, onHit: 0, onGuard: 0, effect: 'knockdown', advance: 0.12, push: 0, throwDir: 'back',
  },
};

export const total = (m: Move) => m.startup + m.active - 1 + m.recovery;
