/** Nhạc nền chỉ gồm trống và tiếng hô, viết bằng chữ để dễ sửa. Không phụ thuộc WebAudio.
 *  Mỗi ô nhịp 16 móc kép: X mạnh, x nhẹ, '.' nghỉ; các ô cách nhau bằng '|'. */

/** dai: trống đại, cai: trống cái, con: trống con, cac: gõ tang trống, hay: hô "Hây!", ho: hô "Hô!" trầm */
export type Inst = 'dai' | 'cai' | 'con' | 'cac' | 'hay' | 'ho';
/** tense = chỉ vang lúc gay cấn */
export interface Note { inst: Inst; vel: number; tense?: boolean }
export type TrackId = 'menu' | 'fight';
export interface Track { bpm: number; steps: Note[][] }

class Sheet {
  steps: Note[][];
  constructor(bars: number) { this.steps = Array.from({ length: bars * 16 }, () => []); }
  /** lặp mẫu trống từ ô from tới trước ô to */
  drum(from: number, to: number, inst: Inst, vel: number, text: string, tense = false) {
    const bars = text.split('|');
    for (let b = from; b < to; b++) {
      const p = bars[(b - from) % bars.length];
      if (p.length !== 16) throw new Error(`Ô trống phải đủ 16 móc kép: ${p}`);
      [...p].forEach((c, k) => { if (c !== '.') this.steps[b * 16 + k].push({ inst, vel: c === 'X' ? vel : vel * 0.55, ...(tense && { tense }) }); });
    }
  }
}

const GALLOP = 'X.xxX.xxX.xxX.xx';
const ROLL = 'X.xxX.xxX.xxX.xx|X.xxX.xxX.xxX.xx|X.X.X.X.X.X.X.X.|XxXxXxXxXXXXXXXX';

/** Trình đơn: trống khai hội, đĩnh đạc rồi rộn dần */
function menuTrack(): Track {
  const s = new Sheet(16);
  // 0-4: trống đại gọi, tiếng hô đáp
  s.drum(0, 4, 'dai', 1, 'X.....X.X.......|X.....X.X...x.x.');
  s.drum(0, 4, 'ho', 0.7, '............X...|................');
  // 4-12: trống cái và trống con vào nhịp
  s.drum(4, 12, 'dai', 0.9, 'X.......x.......|X.......X.....x.');
  s.drum(4, 12, 'cai', 0.7, 'X..x..X.X...x...|X..x..X.X.x.X.xx');
  s.drum(8, 12, 'con', 0.45, GALLOP);
  s.drum(4, 12, 'ho', 0.7, '................|................|................|............X...');
  // 12-16: hô dồn, rồi hồi trống nối về đầu
  s.drum(12, 16, 'dai', 1, 'X.......X.......|X.......X.......|X...X...X...X...|X...X...X.X.X.X.');
  s.drum(12, 16, 'cai', 0.75, 'X.xxX.xxX.......|X.xxX.xxX.......|X.xxX.xxX.xxX.xx|X.X.X.X.XXXXXXXX');
  s.drum(12, 14, 'hay', 0.7, '............X...');
  s.drum(0, 16, 'cac', 0.45, '....x.......x...|....x.......x.xx');
  return { bpm: 104, steps: s.steps };
}

/** Trận đấu: trống trận */
function fightTrack(): Track {
  const s = new Sheet(32);
  const beat = 'X..x..X.X..x..X.|X..x..X.X.X.xxXx';
  // 0-4: mở màn
  s.drum(0, 4, 'dai', 1, 'X.......X.......|X.......X.......|X...X...X...X...|X...X...X.X.X.X.');
  s.drum(0, 4, 'cai', 0.9, 'X.xxX.xxX.......|X.xxX.xxX.......|X.xxX.xxX.xxX.xx|X.X.X.X.XXXXXXXX');
  s.drum(0, 2, 'hay', 0.9, '............X...');
  // 4-12: nhịp phi ngựa
  s.drum(4, 12, 'dai', 0.95, 'X.......x.......|X.......X.....x.');
  s.drum(4, 12, 'cai', 0.85, beat);
  s.drum(4, 12, 'con', 0.5, GALLOP);
  s.drum(4, 12, 'hay', 0.8, '................|................|................|............X...');
  // 12-16: trống con đối đáp trống cái
  s.drum(12, 16, 'con', 0.8, 'X.xxX.xxX.X.....|................|XxXxX.X.X.X.....|................');
  s.drum(12, 16, 'cai', 1, '................|X.xxX.xxX.X.....|................|XxXxX.X.X.X.X.X.');
  s.drum(12, 16, 'dai', 0.95, 'X...............|X.......X.......');
  s.drum(12, 16, 'ho', 0.9, '............X...');
  // 16-24: đảo phách, dồn hơn
  s.drum(16, 24, 'dai', 1, 'X.....X...X.....|X.....X...X.X...');
  s.drum(16, 24, 'cai', 0.85, 'X..X..X..X..X.X.|X..X..X..X..XXXX');
  s.drum(16, 24, 'con', 0.5, 'x.xXx.xXx.xXx.xX');
  s.drum(16, 24, 'ho', 0.8, 'X...............|................');
  s.drum(16, 24, 'hay', 0.8, '................|............X...');
  // 24-28: hồi trống dài; 28-32: cao trào, hô theo từng nhịp
  s.drum(24, 28, 'cai', 1, ROLL);
  s.drum(24, 28, 'dai', 0.95, 'X.......X.......|X.......X.......|X...X...X...X...|X.X.X.X.X.X.X.X.');
  s.drum(28, 32, 'dai', 1, 'X.......X.......|X.......X...X...');
  s.drum(28, 32, 'cai', 0.95, beat);
  s.drum(28, 32, 'con', 0.6, GALLOP);
  s.drum(28, 32, 'hay', 0.9, '....X.......X...|....X.......X...|....X.......X...|....X...X...X...');

  s.drum(4, 32, 'cac', 0.45, '..x...x...x...x.');
  // lúc gay cấn: thêm một lớp trống dồn và tiếng hô
  s.drum(0, 32, 'con', 0.5, '.x.x.x.x.x.x.x.x', true);
  s.drum(0, 32, 'dai', 0.6, '....X.......X...', true);
  s.drum(0, 28, 'ho', 0.6, '................|....X...........', true);
  return { bpm: 140, steps: s.steps };
}

export const TRACKS: Record<TrackId, Track> = { menu: menuTrack(), fight: fightTrack() };
