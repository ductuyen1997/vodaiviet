/** Danh sách sân đấu. Sân chỉ là hình ảnh: luật chơi và kích thước đài ở đâu cũng như nhau. */
import type * as THREE from 'three';
import { Village, type Stage } from './stage';
import { Scaffold } from './scaffold';
import { Palace } from './palace';

export const PLACES = {
  dinh: { name: 'Sân đình', about: 'Hội làng, cờ ngũ sắc, dân làng reo hò', make: Village },
  phap: { name: 'Pháp trường', about: 'Trời âm u, lính canh giáo mác, quan giám trảm ngồi xem', make: Scaffold },
  cung: { name: 'Cung điện triều đình', about: 'Thảm rồng trước ngai vàng, trăm quan đứng chầu', make: Palace },
} satisfies Record<string, { name: string; about: string; make: new (r: THREE.WebGLRenderer) => Stage }>;
export type PlaceId = keyof typeof PLACES;
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];
