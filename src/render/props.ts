/** Đồ nghề của Khá Bảnh và đệ: chai thủy tinh, củ tỏi. */
import * as THREE from 'three';
import { loft, smooth, type Ring } from './shapes';

const glass = () => new THREE.MeshPhysicalMaterial({ color: 0x2f9a4c, emissive: 0x0c3a1a, roughness: 0.08, transparent: true, opacity: 0.78, side: THREE.DoubleSide, clearcoat: 1 });
const NECK: Ring[] = [[-0.05, 0.013, 0.013], [-0.035, 0.0165, 0.0165], [0.05, 0.0165, 0.0165], [0.085, 0.022, 0.022], [0.12, 0.038, 0.038]];

/** chai cầm ở cổ, thân hướng +y; broken: chỉ còn nửa chai với mép răng cưa */
export function buildBottle(broken: boolean) {
  const g = new THREE.Group(), geo = loft(broken ? [...smooth(NECK), [0.16, 0.041, 0.041], [0.2, 0.041, 0.041]] : [...smooth(NECK), [0.16, 0.041, 0.041], [0.28, 0.041, 0.041], [0.285, 0.034, 0.034], [0.286, 0.002, 0.002]], 18);
  if (broken) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.19) p.setY(i, 0.17 + [0.045, 0, 0.03, 0.005, 0.055, 0.01][(i % 19) % 6]);
    geo.computeVertexNormals();
  }
  const body = new THREE.Mesh(geo, glass()); body.castShadow = true;
  const label = new THREE.Mesh(loft([[0.135, 0.0425, 0.0425], [0.18, 0.0425, 0.0425]], 18), new THREE.MeshStandardMaterial({ color: 0xf0e2b8, roughness: 0.8, side: THREE.DoubleSide }));
  g.add(body); if (!broken) g.add(label);
  return g;
}

/** củ tỏi: các tép phồng quanh trục, vỏ trắng ngà ánh tím, cuống hướng −y (phía trong lòng bàn tay), rễ hướng +y */
export function buildGarlic() {
  const geo = new THREE.SphereGeometry(1, 40, 24), p = geo.attributes.position, col = new Float32Array(p.count * 3), white = new THREE.Color(0xf6efdf), purple = new THREE.Color(0xa777a0), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), lobe = Math.abs(Math.cos(a * 3.5)), stem = Math.max(0, -y - 0.55) / 0.45;
    const r = 0.041 * (0.84 + 0.16 * Math.sqrt(lobe)) * (1 - 0.35 * stem);
    p.setXYZ(i, x * r, y * 0.035 - stem * stem * 0.024 - (y > 0.9 ? 0.004 : 0), z * r);
    c.copy(white).lerp(purple, 0.5 * (1 - Math.sqrt(lobe)) + 0.3 * stem + 0.08 * Math.sin(a * 21)); col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })); m.castShadow = true;
  return m;
}
