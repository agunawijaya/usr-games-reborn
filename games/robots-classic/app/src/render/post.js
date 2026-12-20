// Post: the scene is rendered to a half-float target, then one full-screen
// pass does depth of field (only during chain slow motion), ACES tone
// mapping, a warm lift in the shadows, vignette and fine film grain.
// High quality only; Low and Lite render straight to the screen.

import * as THREE from 'three';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 res;
uniform float time, focus, focusDepth, exposure, near, far;
float linDepth(float d){ float z = d * 2.0 - 1.0; return (2.0 * near * far) / (far + near - z * (far - near)); }
vec3 RRTAndODTFit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c){
  const mat3 I = mat3(vec3(0.59719,0.07600,0.02840), vec3(0.35458,0.90834,0.13383), vec3(0.04823,0.01566,0.83777));
  const mat3 O = mat3(vec3(1.60475,-0.10208,-0.00327), vec3(-0.53108,1.10813,-0.07276), vec3(-0.07367,-0.00605,1.07602));
  c *= exposure / 0.6; c = I * c; c = RRTAndODTFit(c); c = O * c; return clamp(c, 0.0, 1.0);
}
vec3 srgb(vec3 c){ return mix(c * 12.92, pow(c, vec3(1.0/2.4)) * 1.055 - 0.055, step(0.0031308, c)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec3 col = texture2D(tColor, vUv).rgb;
  if (focus > 0.01) {
    float d = linDepth(texture2D(tDepth, vUv).r);
    float coc = clamp(abs(d - focusDepth) / (focusDepth * 0.22), 0.0, 1.0) * focus;
    if (coc > 0.02) {
      vec3 acc = col; float wsum = 1.0;
      float r = coc * 9.0;
      for (int i = 0; i < 20; i++) {
        float fi = float(i);
        float a = fi * 2.39996;
        float rr = sqrt((fi + 0.5) / 20.0) * r;
        vec2 o = vec2(cos(a), sin(a)) * rr / res;
        acc += texture2D(tColor, vUv + o).rgb; wsum += 1.0;
      }
      col = acc / wsum;
    }
  }
  col = aces(col);
  // warm lift in the shadows, like tungsten on paper
  col += vec3(0.012, 0.008, 0.002) * (1.0 - col);
  vec2 q = vUv - 0.5;
  float vig = smoothstep(0.95, 0.25, length(q * vec2(1.1, 1.25)));
  col *= mix(0.62, 1.0, vig);
  col = srgb(col);
  col += (hash(vUv * res + time) - 0.5) * 0.018;
  gl_FragColor = vec4(col, 1.0);
}`;

export class Post {
  constructor(renderer) {
    this.r = renderer;
    const gl = renderer.getContext();
    this.samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
    this.rt = null;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: null }, tDepth: { value: null }, res: { value: new THREE.Vector2(1, 1) },
        time: { value: 0 }, focus: { value: 0 }, focusDepth: { value: 60 }, exposure: { value: renderer.toneMappingExposure },
        near: { value: 1 }, far: { value: 500 },
      },
      vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, toneMapped: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
    this.qs = new THREE.Scene();
    this.qs.add(this.quad);
    this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.v = new THREE.Vector3();
  }

  setSize(w, h) {
    w = Math.max(1, Math.floor(w)); h = Math.max(1, Math.floor(h));
    if (this.rt) { this.rt.dispose(); this.rt.depthTexture.dispose(); }
    const depth = new THREE.DepthTexture(w, h);
    depth.type = THREE.UnsignedIntType;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.samples, depthTexture: depth, colorSpace: THREE.LinearSRGBColorSpace });
    this.mat.uniforms.tColor.value = this.rt.texture;
    this.mat.uniforms.tDepth.value = depth;
    this.mat.uniforms.res.value.set(w, h);
  }

  render(scene, camera, { focus = 0, focusPoint } = {}) {
    const r = this.r;
    const tm = r.toneMapping;
    r.toneMapping = THREE.NoToneMapping; // done in the pass
    r.setRenderTarget(this.rt);
    r.render(scene, camera);
    r.setRenderTarget(null);
    r.toneMapping = tm;
    const u = this.mat.uniforms;
    u.time.value = (performance.now() / 1000) % 100;
    u.focus.value = focus;
    u.near.value = camera.near;
    u.far.value = camera.far;
    u.exposure.value = r.toneMappingExposure;
    if (focusPoint) u.focusDepth.value = this.v.copy(focusPoint).applyMatrix4(camera.matrixWorldInverse).z * -1;
    r.render(this.qs, this.qc);
  }
}
