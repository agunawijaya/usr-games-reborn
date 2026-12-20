// The set: a forme on the imposing stone.
//   floor   — the compositor's ruled make-up sheet, 59 x 22 squares ruled in
//             non-photo blue; the type stands on it
//   stains  — a canvas layer of spilt ink (crashes), persistent per level
//   marks   — a canvas layer of pencil: preview ghosts, danger hatching,
//             crash circles, the teleport move-mark, deleatur strokes
//   chase   — the iron frame, wooden furniture and brass quoins around it
//   stone   — the dark slab it all lies on
// World units: one square = 1. Square (row y, col x) is centred at
// (x - 30, 0, y - 11.5); rows grow toward the camera.

import * as THREE from 'three';
import { makeupSheet, stone, metalRough, mapleSideGrain } from './textures.js';
import { COLS, ROWS } from '../engine/constants.js';

export const MARK_PX = 24; // pencil canvas pixels per square
export const STAIN_PX = 20;
export const cellX = (x) => x - 30;
export const cellZ = (y) => y - 11.5;

export function buildForme(scene, quality) {
  const W = COLS, H = ROWS; // 59 x 22
  const group = new THREE.Group();
  scene.add(group);

  // --- floor: the ruled make-up sheet the type stands on
  const sheet = makeupSheet(W, H, quality === 'lite' ? 16 : quality === 'low' ? 24 : 32);
  const floorMat = new THREE.MeshStandardMaterial({
    map: sheet.map, roughnessMap: sheet.roughnessMap, normalMap: sheet.normalMap,
    normalScale: new THREE.Vector2(0.5, 0.5), roughness: 1, metalness: 0, envMapIntensity: 0.3,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // --- overlay canvases (ink stains, pencil marks)
  const mkLayer = (px, y, mat) => {
    const c = document.createElement('canvas');
    c.width = W * px;
    c.height = H * px;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 - y * 10, ...mat });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    mesh.receiveShadow = true;
    mesh.renderOrder = 1 + y * 1000;
    group.add(mesh);
    // Kept on the CPU on purpose: these layers are redrawn and re-uploaded many times a second
    // during a crash, and uploading a GPU-backed 2D canvas forces a read-back stall every time.
    return { canvas: c, ctx: c.getContext('2d', { willReadFrequently: true }), tex: t, mesh, px };
  };
  const stains = mkLayer(STAIN_PX, 0.002, { roughness: 0.3, metalness: 0.0 });
  const marks = mkLayer(MARK_PX, 0.004, { roughness: 0.6, metalness: 0.1 });

  // --- furniture (wooden spacers) and the iron chase
  const furnGrain = mapleSideGrain(256, 17);
  const furnMat = new THREE.MeshStandardMaterial({ map: furnGrain.map, roughnessMap: furnGrain.roughnessMap, normalMap: furnGrain.normalMap, color: 0x9c7a55, roughness: 1 });
  furnGrain.map.wrapS = furnGrain.map.wrapT = THREE.RepeatWrapping;
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2b2e, metalness: 0.85, roughness: 1, roughnessMap: metalRough(256, 53, 0.42, 0.2), envMapIntensity: 0.9 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb38f47, metalness: 1, roughness: 1, roughnessMap: metalRough(128, 57, 0.32, 0.18) });
  const fw = 0.9, fh = 0.3, cw = 1.1, ch = 0.46;
  const box = (w, h, d, m, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  // furniture strips, split into lengths like real furniture
  const strips = (len, along, fixed, horizontal) => {
    let pos = -len / 2;
    let k = 0;
    while (pos < len / 2 - 0.01) {
      const piece = Math.min(len / 2 - pos, [10, 6, 8, 12, 5][k++ % 5]);
      const c = pos + piece / 2;
      if (horizontal) box(piece - 0.04, fh, fw, furnMat, c, fh / 2, fixed);
      else box(fw, fh, piece - 0.04, furnMat, fixed, fh / 2, c);
      pos += piece;
    }
  };
  strips(W + 2 * fw, 0, -H / 2 - fw / 2, true);
  strips(W + 2 * fw, 0, H / 2 + fw / 2, true);
  strips(H, 0, -W / 2 - fw / 2, false);
  strips(H, 0, W / 2 + fw / 2, false);
  // chase
  const oW = W + 2 * fw, oH = H + 2 * fw;
  box(oW + 2 * cw, ch, cw, ironMat, 0, ch / 2, -oH / 2 - cw / 2);
  box(oW + 2 * cw, ch, cw, ironMat, 0, ch / 2, oH / 2 + cw / 2);
  box(cw, ch, oH, ironMat, -oW / 2 - cw / 2, ch / 2, 0);
  box(cw, ch, oH, ironMat, oW / 2 + cw / 2, ch / 2, 0);
  // quoins: brass wedges locking the forme (right side and bottom)
  for (const z of [-6, 5]) {
    const q = box(0.5, 0.36, 2.2, brassMat, W / 2 + fw * 0.5, 0.18, z);
    q.rotation.y = 0.04;
  }
  for (const x of [-18, 16]) box(2.2, 0.36, 0.5, brassMat, x, 0.18, H / 2 + fw * 0.5);

  // --- the imposing stone
  const st = stone(512);
  st.map.repeat.set(10, 6);
  st.roughnessMap.repeat.set(10, 6);
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(260, 160), new THREE.MeshStandardMaterial({ map: st.map, roughnessMap: st.roughnessMap, roughness: 1, metalness: 0.1, envMapIntensity: 0.4 }));
  slab.rotation.x = -Math.PI / 2;
  slab.position.y = -0.02;
  slab.receiveShadow = true;
  group.add(slab);

  return {
    group, floor, stains, marks,
    size: { W, H, outerW: oW + 2 * cw, outerH: oH + 2 * cw },
    dispose() { group.traverse((o) => { o.geometry?.dispose?.(); }); },
  };
}
