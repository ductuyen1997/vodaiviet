/** Quả cầu điện của Thầy Bảy: lõi trắng, vỏ xanh cuộn, quầng sáng. Tia điện quanh cầu do View vẽ. */
import * as THREE from 'three';
import { star, tex } from './textures';

const glow = (o: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o });

export class Orb {
  readonly root = new THREE.Group();
  /** bán kính hiện tại (mét) */
  size = 0;
  private core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.85, 1.35), fog: false }));
  private shells = [0.145, 0.175].map(r => new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), glow({ color: 0x3f8cff, wireframe: r > 0.16, opacity: r > 0.16 ? 0.5 : 0.35 })));
  private halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(star()), color: 0x5fa8ff, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  constructor() { this.halo.scale.setScalar(0.85); this.root.add(this.core, ...this.shells, this.halo); this.root.visible = false; }

  set(x: number, y: number, z: number, k: number, time: number) {
    const s = Math.max(0.05, k) * (1 + Math.sin(time * 0.5) * 0.05); this.size = 0.17 * s;
    this.root.visible = true; this.root.position.set(x, y, z); this.root.scale.setScalar(s);
    this.shells[0].rotation.set(time * 0.11, time * 0.17, 0); this.shells[1].rotation.set(-time * 0.09, time * 0.07, time * 0.13); this.halo.material.rotation = time * 0.05;
  }
}
