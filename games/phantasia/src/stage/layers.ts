import {
  AddEquation,
  CanvasTexture,
  CustomBlending,
  OneFactor,
  SrcAlphaFactor,
  ZeroFactor,
  type Material,
  type Object3D,
} from 'three';

/**
 * Two render layers. The canvas layer is the landscape, which goes through the brushwork filter.
 * The detail layer holds what the eye must read sharply (the hero, the creature, falling leaves,
 * the path marker); it is drawn at full resolution and laid over the painting.
 */
export const CANVAS_LAYER = 0;
export const DETAIL_LAYER = 1;
/** Guides drawn over everything (the walk marker): a player must always see where they will go. */
export const OVERLAY_LAYER = 2;

/** Moves an object and all its children onto the detail layer. */
export function onDetailLayer<T extends Object3D>(object: T): T {
  object.traverse((child) => {
    // Lights carried by an actor (a lantern) must keep lighting the landscape too.
    if ((child as { isLight?: boolean }).isLight) child.layers.enableAll();
    else child.layers.set(DETAIL_LAYER);
  });
  return object;
}

/** Moves an object onto the overlay layer, drawn last, untouched by the brush and the fog. */
export function onOverlayLayer<T extends Object3D>(object: T): T {
  object.traverse((child) => {
    child.layers.set(OVERLAY_LAYER);
    const material = (child as { material?: Material }).material;
    if (material) {
      material.depthTest = false;
      material.depthWrite = false;
      material.toneMapped = false;
      (material as Material & { fog?: boolean }).fog = false;
    }
  });
  return object;
}

/**
 * Light that adds to the picture without covering it: colour is added, alpha is left alone, so
 * the composite neither hides the painting behind a glow nor draws an outline round it.
 */
export function asGlow<T extends Material>(material: T): T {
  material.transparent = true;
  material.depthWrite = false;
  material.blending = CustomBlending;
  material.blendEquation = AddEquation;
  material.blendSrc = SrcAlphaFactor;
  material.blendDst = OneFactor;
  material.blendSrcAlpha = ZeroFactor;
  material.blendDstAlpha = OneFactor;
  return material;
}

let softDisc: CanvasTexture | null = null;

/** A soft round falloff, painted once on a small canvas, for glows and halos. */
export function softDiscTexture(): CanvasTexture {
  if (softDisc) return softDisc;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  softDisc = new CanvasTexture(canvas);
  return softDisc;
}
