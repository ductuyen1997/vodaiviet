import { expect, it } from 'vitest';
import { ACTIONS, defaults, parse, rebind } from '../src/keys';

it('đổi sang phím trống', () => {
  expect(rebind(defaults(), 'solo', 'p', 'KeyU').solo.p).toEqual(['KeyU']);
});
it('trùng phím thì đổi chỗ, kể cả giữa hai người chơi', () => {
  const a = rebind(defaults(), 'solo', 'u', 'KeyS').solo;
  expect([a.u, a.d]).toEqual([['KeyS'], ['KeyW']]);
  const b = rebind(defaults(), 'p1', 'p', 'ArrowUp');
  expect([b.p1.p, b.p2.u]).toEqual([['ArrowUp'], ['KeyF']]);
  expect(b.solo).toEqual(defaults().solo);
});
it('trùng phím phụ thì chỉ bỏ phím phụ', () => {
  expect(rebind(defaults(), 'solo', 'u', 'KeyF').solo.p).toEqual(['KeyJ']);
});
it('đổi ngẫu nhiên nhiều lần vẫn không trùng và không trống', () => {
  let b = defaults();
  const codes = [...'ABCDEFGHIJKL'].map(c => 'Key' + c);
  for (let i = 0; i < 500; i++) {
    b = rebind(b, i % 2 ? 'p1' : 'p2', ACTIONS[(i * 5) % 7][0], codes[(i * 7 + (i >> 3)) % codes.length]);
    const all = [...Object.values(b.p1), ...Object.values(b.p2)];
    expect(all.every(k => k.length > 0)).toBe(true);
    expect(new Set(all.flat()).size).toBe(all.flat().length);
  }
});
it('không nhận phím dành riêng; dữ liệu hỏng thì về mặc định', () => {
  expect(rebind(defaults(), 'solo', 'p', 'Escape')).toEqual(defaults());
  for (const bad of [null, '{', '{}', '{"solo":{"u":[]}}']) expect(parse(bad)).toEqual(defaults());
  const mine = rebind(defaults(), 'p2', 'k', 'KeyO');
  expect(parse(JSON.stringify(mine))).toEqual(mine);
});
