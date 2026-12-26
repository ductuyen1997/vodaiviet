/** Nét mặt riêng của từng người. Số nào không ghi thì lấy khuôn mặt chung. Độ dài tính bằng mét. */
export interface Visage {
  /** bề ngang mặt */ wide: number; /** hàm bạnh (+) hay thon (−) */ jaw: number; /** cằm dài thêm */ chin: number; /** gò má */ cheek: number; /** má phính (+) hay hóp (−) */ jowl: number; /** gờ lông mày */ ridge: number;
  /** cánh mũi rộng */ noseW: number; /** mũi nhô */ noseOut: number; /** sống mũi cao */ bridge: number; /** chóp mũi thấp xuống */ noseLow: number;
  eyeW: number; eyeH: number; /** đuôi mắt xếch lên (+), cụp xuống (−), radian */ tilt: number; /** hai mắt cách xa thêm */ gap: number; /** mí sụp che mắt 0..1 */ lid: number; iris: string; /** bọng mắt */ bags: number;
  brow: number; /** lông mày xếch */ browTilt: number; /** nhấc lông mày */ browUp: number; /** độ cong */ arch: number;
  mouthW: number; lips: number; /** khóe miệng nhếch lên */ smile: number; /** nhếch một bên */ smirk: number; lip?: string;
  mole?: [number, number]; scar?: [number, number, number, number]; /** râu cằm */ goatee?: boolean; /** chân râu xanh hàm */ shadow: number; /** tàn nhang */ freckles?: boolean; /** nét nữ 0..1: khối mặt mềm, ít mảng tối, mi dài, má hồng */ soft: number;
  /** tóc mái lởm chởm rủ xuống trán */ fringe: number; /** chân tóc lùi cao */ recede: number; /** búi nhỏ sau đầu */ knot?: boolean;
}
export const PLAIN: Visage = { wide: 1, jaw: 0, chin: 0, cheek: 1, jowl: 0, ridge: 1, noseW: 1, noseOut: 1, bridge: 1, noseLow: 0, eyeW: 1, eyeH: 1, tilt: 0, gap: 0, lid: 0, iris: '#2c170d', bags: 0, brow: 1, browTilt: 0, browUp: 0, arch: 1, mouthW: 1, lips: 1, smile: 0, smirk: 0, soft: 0, shadow: 0, fringe: 0, recede: 0 };
const v = (p: Partial<Visage>): Visage => ({ ...PLAIN, ...p });

export const VISAGE = {
  // trẻ, sáng sủa, tóc mái rủ
  lam: v({ wide: 1.01, jaw: 0.06, eyeW: 1.06, eyeH: 1.22, brow: 1.1, browTilt: 0.08, arch: 0.7, smile: 0.0025, bridge: 1.2, noseW: 0.9, fringe: 0.026, iris: '#3a2010' }),
  // mặt vuông, mũi tẹt gãy, môi dày, sẹo gò má
  som: v({ wide: 1.09, jaw: 0.26, chin: 0.002, cheek: 2.2, ridge: 2, noseW: 1.55, noseOut: 0.72, bridge: 0.4, eyeH: 0.82, brow: 1.7, browUp: -0.004, arch: 0.4, mouthW: 1.12, lips: 1.55, scar: [0.052, -0.012, 0.036, -0.034], shadow: 0.35 }),
  // mặt choắt, cằm nhọn, mắt ti hí xếch, cười khẩy
  tu: v({ wide: 0.93, jaw: -0.14, chin: 0.009, jowl: -1, cheek: 1.6, noseW: 0.85, noseOut: 1.15, eyeH: 0.72, eyeW: 1.04, tilt: 0.2, brow: 0.75, browTilt: 0.24, arch: 0.4, mouthW: 0.95, lips: 0.8, smirk: 0.006 }),
  // má hóp, mắt cụp hiền, lông mày bạc rậm
  bay: v({ wide: 0.96, jaw: -0.02, chin: 0.006, jowl: -1.7, cheek: 2.8, ridge: 1.7, noseW: 1.1, noseOut: 1.25, noseLow: 0.004, eyeH: 0.76, tilt: -0.2, lid: 0.3, bags: 1, brow: 1.9, browTilt: -0.16, arch: 1.3, lips: 0.6 }),
  // mặt tròn, má phính, mắt một mí, cười toe
  kha: v({ wide: 1.08, jaw: 0.14, chin: -0.005, jowl: 1.3, ridge: 0.4, noseW: 1.3, noseOut: 0.85, bridge: 0.6, eyeW: 0.9, eyeH: 0.72, gap: 0.002, lid: 0.25, brow: 1.05, browUp: 0.005, arch: 1.2, mouthW: 1.3, lips: 1.25, smile: 0.006 }),
  // mặt dài, mũi cao, mắt một mí sắc, môi mỏng, tóc búi gọn
  ken: v({ wide: 0.95, jaw: 0.12, chin: 0.008, cheek: 1.5, jowl: -0.6, ridge: 1.5, noseW: 0.78, noseOut: 1.2, bridge: 1.7, eyeW: 1.12, eyeH: 0.62, tilt: 0.12, lid: 0.2, brow: 0.95, browTilt: 0.16, browUp: -0.003, arch: 0.25, mouthW: 0.95, lips: 0.6, smile: -0.002, recede: 0.014, knot: true }),
  // mặt bầu, mũi to đỏ, má xệ
  ong: v({ wide: 1.07, jaw: 0.2, chin: -0.002, jowl: 1.6, noseW: 1.6, noseOut: 1.25, noseLow: 0.003, brow: 1.8, browTilt: -0.1, lips: 1.1, mouthW: 1.1, bags: 1 }),
  // mặt xương, cằm nhỏ, mắt to thâm quầng, lông mày nhướng
  dev: v({ wide: 0.96, jaw: -0.08, chin: -0.006, jowl: 0.3, ridge: 0.3, noseW: 0.95, noseOut: 1.1, bridge: 1.1, eyeW: 1.02, eyeH: 1.3, tilt: -0.08, bags: 1.4, brow: 0.8, browUp: 0.007, browTilt: -0.12, arch: 1.4, mouthW: 0.8, lips: 0.85, smile: -0.001, freckles: true }),
  // nữ: hàm thon, mũi nhỏ, mắt to, mày lá liễu
  may: v({ soft: 1, wide: 0.99, jaw: -0.05, chin: -0.013, ridge: 0, cheek: 0.7, jowl: 0.5, noseW: 0.6, noseOut: 0.62, bridge: 0.45, noseLow: -0.003, eyeW: 1.22, eyeH: 1.62, tilt: 0.09, gap: 0.0012, brow: 0.55, browUp: 0.011, arch: 1.1, mouthW: 0.74, lips: 1.15, smile: 0.003, lip: '#d8434a' }),
  // mũi rộng, môi đầy, râu dê
  hip: v({ wide: 1.03, jaw: 0.04, chin: 0.004, cheek: 2, ridge: 1.2, noseW: 1.45, noseOut: 1, bridge: 0.7, eyeW: 1.1, eyeH: 1.12, gap: 0.0015, brow: 1.3, browTilt: 0.05, arch: 1.1, mouthW: 1.18, lips: 1.6, smile: 0.004, goatee: true, iris: '#1e100a' }),
  // mặt phì, cằm nọng, mắt híp liếc, nốt ruồi
  hoi: v({ wide: 1.1, jaw: 0.3, chin: -0.003, jowl: 2.2, ridge: 0.7, noseW: 1.25, noseOut: 1.35, bridge: 1.3, noseLow: 0.005, eyeW: 0.95, eyeH: 0.6, tilt: 0.16, lid: 0.3, bags: 1, brow: 0.9, browTilt: 0.32, browUp: 0.004, arch: 0.8, mouthW: 1.05, lips: 0.75, smirk: 0.007, mole: [-0.034, -0.05] }),
  // mặt chữ điền, mắt phượng mày ngài, da sạm nắng gió
  tuong: v({ wide: 1.04, jaw: 0.2, chin: 0.003, cheek: 1.7, ridge: 1.8, noseW: 1.05, noseOut: 1.2, bridge: 1.6, eyeW: 1.14, eyeH: 0.72, tilt: 0.24, brow: 1.8, browTilt: 0.34, browUp: -0.002, arch: 0.4, lips: 0.9, smile: -0.003, scar: [-0.05, 0.02, -0.03, -0.02] }),
  // người phụ
  quan: v({ wide: 1.08, jaw: 0.22, cheek: 1.6, ridge: 2, noseW: 1.2, eyeH: 0.9, brow: 2.1, browTilt: 0.3, browUp: -0.004, arch: 0.3, smile: -0.005, lips: 0.8 }),
  linh1: v({ wide: 1.05, jaw: 0.16, noseW: 1.25, eyeH: 0.8, brow: 1.4, smile: -0.003, shadow: 0.4 }),
  linh2: v({ wide: 0.95, jaw: -0.06, chin: 0.006, jowl: -1, noseW: 0.95, eyeH: 0.95, tilt: -0.1, brow: 0.9 }),
  tieu: v({ wide: 1.05, jaw: 0.1, chin: -0.008, jowl: 1.5, ridge: 0, noseW: 0.9, noseOut: 0.7, bridge: 0.5, eyeH: 1.35, brow: 0.8, browUp: 0.005, mouthW: 0.85, smile: 0.004 }),
  de: v({ wide: 1.04, jaw: 0.1, noseW: 1.2, eyeH: 0.8, tilt: 0.08, brow: 1.2, lips: 1.2, smile: 0.003, mole: [0.03, -0.045] }),
  tro1: v({ wide: 1.04, jaw: 0.14, noseW: 1.15, eyeH: 0.9, brow: 1.4, chin: -0.003 }),
  tro2: v({ soft: 0.8, chin: -0.008, wide: 0.95, jaw: -0.12, noseW: 0.75, noseOut: 0.8, eyeH: 1.25, brow: 0.65, browUp: 0.005, mouthW: 0.88, ridge: 0.2 }),
};
