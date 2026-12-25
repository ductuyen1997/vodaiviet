/** Hậu kỳ: đổ bóng khe (nửa độ phân giải), bloom, chỉnh màu. */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

const vert = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const AO = `
varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 invProj; uniform vec2 px; uniform float proj;
vec3 at(vec2 uv){ vec4 p=invProj*vec4(vec3(uv,texture2D(tDepth,uv).x)*2.-1.,1.); return p.xyz/p.w; }
void main(){
  vec3 p=at(vUv); if(-p.z>45.){ gl_FragColor=vec4(1.,1.,0.,1.); return; }
  // pháp tuyến dựng lại từ độ sâu, chọn phía gần hơn để không lem qua mép
  vec3 r=at(vUv+vec2(px.x,0.)),l=at(vUv-vec2(px.x,0.)),t=at(vUv+vec2(0.,px.y)),b=at(vUv-vec2(0.,px.y));
  vec3 dx=abs(r.z-p.z)<abs(l.z-p.z)?r-p:p-l, dy=abs(t.z-p.z)<abs(b.z-p.z)?t-p:p-b;
  vec3 n=normalize(cross(dx,dy));
  float a0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832, occ=0., R=.38;
  float rad=min(R*proj/-p.z,.16);
  for(int i=0;i<12;i++){
    float k=(float(i)+.5)/12., a=a0+float(i)*2.39996;
    vec3 d=at(vUv+vec2(cos(a)*px.x/px.y,sin(a))*rad*k)-p; float m=length(d);
    occ+=max(0.,dot(n,d)/(m+1e-4)-.12)*smoothstep(R*1.6,R*.3,m);
  }
  gl_FragColor=vec4(clamp(1.-occ/12.*1.9,0.,1.),1.,-p.z/60.,1.);
}`;
const BLUR = `
varying vec2 vUv; uniform sampler2D tAo; uniform vec2 px;
void main(){ vec4 c=texture2D(tAo,vUv); float s=0.,w=0.;
  for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){ vec4 q=texture2D(tAo,vUv+vec2(x,y)*px); float k=exp(-abs(q.z-c.z)*400.); s+=q.x*k; w+=k; }
  gl_FragColor=vec4(s/w,0.,0.,1.); }`;
const FINAL = `
varying vec2 vUv; uniform sampler2D tColor,tAo; uniform float useAo;
void main(){
  vec3 c=texture2D(tColor,vUv).rgb;
  float ao=mix(1.,texture2D(tAo,vUv).x,useAo);
  c*=mix(vec3(.30,.16,.12),vec3(1.),ao); // khe tối ngả nâu ấm
  vec2 q=vUv-.5; c*=1.-dot(q,q)*.75;
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  vec3 g=gl_FragColor.rgb; float l=dot(g,vec3(.2126,.7152,.0722));
  g=mix(vec3(l),g,1.12); g=mix(g,g*g*(3.-2.*g),.18);
  g+=mix(vec3(-.004,.004,.016),vec3(.014,.004,-.012),smoothstep(.1,.8,l));
  gl_FragColor.rgb=max(g,0.);
  #include <colorspace_fragment>
}`;

export class Post {
  private hdr: THREE.WebGLRenderTarget;
  private ao = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private aoSoft = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.55, 1.05);
  private mAo = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: AO, depthTest: false, depthWrite: false, uniforms: { tDepth: { value: null }, invProj: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, proj: { value: 1 } } });
  private mBlur = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: BLUR, depthTest: false, depthWrite: false, uniforms: { tAo: { value: this.ao.texture }, px: { value: new THREE.Vector2() } } });
  private mFinal = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: FINAL, depthTest: false, depthWrite: false, uniforms: { tColor: { value: null }, tAo: { value: this.aoSoft.texture }, useAo: { value: 1 } } });
  private quad = new FullScreenQuad();

  constructor(private useAo: boolean) {
    this.hdr = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });
    this.mFinal.uniforms.useAo.value = useAo ? 1 : 0;
  }

  setSize(w: number, h: number) {
    this.hdr.setSize(w, h);
    this.bloom.setSize(w >> 1, h >> 1);
    if (!this.useAo) return;
    this.ao.setSize(w >> 1, h >> 1); this.aoSoft.setSize(w >> 1, h >> 1);
    this.mAo.uniforms.px.value.set(2 / w, 2 / h); this.mBlur.uniforms.px.value.set(2 / w, 2 / h);
  }

  private pass(r: THREE.WebGLRenderer, m: THREE.Material, to: THREE.WebGLRenderTarget | null) {
    r.setRenderTarget(to); this.quad.material = m; this.quad.render(r);
  }

  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
    r.setRenderTarget(this.hdr); r.render(scene, cam);
    if (this.useAo) {
      this.mAo.uniforms.tDepth.value = this.hdr.depthTexture;
      this.mAo.uniforms.invProj.value.copy(cam.projectionMatrixInverse);
      this.mAo.uniforms.proj.value = cam.projectionMatrix.elements[5] / 2;
      this.pass(r, this.mAo, this.ao); this.pass(r, this.mBlur, this.aoSoft);
    }
    this.bloom.render(r, this.hdr, this.hdr, 0, false);
    this.mFinal.uniforms.tColor.value = this.hdr.texture;
    this.pass(r, this.mFinal, null);
  }

  dispose() {
    this.hdr.depthTexture?.dispose(); this.hdr.dispose(); this.ao.dispose(); this.aoSoft.dispose(); this.bloom.dispose();
    this.mAo.dispose(); this.mBlur.dispose(); this.mFinal.dispose(); this.quad.dispose();
  }
}
