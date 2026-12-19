import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  ConeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PointLight,
  RingGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
} from 'three';
import type { AdventurerFigure } from '../../actors/adventurer/figure';
import { onDetailLayer } from '../../stage/layers';
import { GLYPHS } from '../../ui/glyphs';

/**
 * The Circle of Sages takes the hero in, wherever they stand when the level comes: seven pale
 * lights (the sages, present from afar) rise out of the grass in a ring round the hero, walk once
 * round them, gather overhead, and climb away as seven new stars. A ring of light stays a moment
 * on the ground where they stood. With reduced motion it is one still frame: the ring and the
 * lights at the hero's shoulders, the card, a chime.
 */
export interface CircleCast {
  hero: AdventurerFigure;
  /** The scene the lights are added to. */
  scene: Group | { add(object: Group): void };
  groundAt(x: number, z: number): number;
  overlay: HTMLElement;
  night: boolean;
  reducedMotion: boolean;
  chime(): void;
}

const SAGES = 7;
const LENGTH = 8.5;
const STILL_LENGTH = 3.5;
/** The ring's radius round the hero, in metres: close enough to frame a face and the lights. */
const RADIUS = 1.75;

/** How wide each light's glow is, in metres, and how bright at its heart. */
const GLOW_SIZE = 0.75;
const GLOW_STRENGTH = 0.85;

/**
 * A soft round falloff, painted once in code: the glow is a sprite, so it has no edge to read as
 * a disc from any side.
 */
let glowTexture: CanvasTexture | null = null;
function softGlow(): CanvasTexture {
  if (glowTexture) return glowTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const paint = canvas.getContext('2d')!;
  const gradient = paint.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.18, 'rgba(255,255,255,0.55)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,0.14)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  paint.fillStyle = gradient;
  paint.fillRect(0, 0, size, size);
  glowTexture = new CanvasTexture(canvas);
  return glowTexture;
}

interface Light {
  readonly group: Group;
  readonly core: MeshBasicMaterial;
  readonly halo: SpriteMaterial;
  readonly tail: MeshBasicMaterial;
  readonly phase: number;
}

export class CircleWelcome {
  private readonly group = new Group();
  private readonly lights: Light[] = [];
  private readonly floor: MeshBasicMaterial;
  private readonly glow: PointLight;
  private readonly card: HTMLElement;
  private readonly started: number;
  private chimed = false;

  constructor(
    private readonly cast: CircleCast,
    now: number,
    words: { name: string; day: number },
  ) {
    this.started = now;
    const { hero, night } = cast;
    // Moonlit silver by night, a cool dawn white by day: never the Grail's gold, which comes later.
    const tint = new Color(night ? 0xcfe0ff : 0xf4f1ff);
    const ground = cast.groundAt(hero.position.x, hero.position.z);
    this.group.position.set(hero.position.x, ground, hero.position.z);

    this.floor = new MeshBasicMaterial({
      color: tint,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const ring = new Mesh(
      new RingGeometry(RADIUS - 0.09, RADIUS + 0.09, 96).rotateX(-Math.PI / 2),
      this.floor,
    );
    ring.position.y = 0.12;
    this.group.add(ring);

    for (let k = 0; k < SAGES; k++) this.lights.push(this.makeLight(tint, k / SAGES));

    this.glow = new PointLight(tint, 0, 7, 1.4);
    this.glow.position.y = 1.6;
    this.group.add(this.glow);
    cast.scene.add(onDetailLayer(this.group));

    hero.speed = 0;
    hero.setMood('win');

    this.card = document.createElement('section');
    this.card.className = 'rw-crowned rw-panel';
    this.card.setAttribute('aria-live', 'polite');
    this.card.innerHTML = `
      <span class="rw-kicker">${GLYPHS.sage} Day ${words.day} · The Circle of Sages</span>
      <h1>Sage ${escapeText(words.name)}</h1>
      <p>Seven lights come to stand round you, and then go home to the sky. The crown is laid down; three lives and old powers are yours, and the Farglass can show you where the Grail lies.</p>`;
    cast.overlay.append(this.card);
  }

  private makeLight(tint: Color, phase: number): Light {
    const group = new Group();
    const core = new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const halo = new SpriteMaterial({
      map: softGlow(),
      color: tint,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new Sprite(halo);
    sprite.scale.setScalar(GLOW_SIZE);
    group.add(sprite);
    const tail = new MeshBasicMaterial({
      color: tint,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    group.add(new Mesh(new SphereGeometry(0.045, 12, 8), core));
    // A faint wake below each light as it rises, pointing back the way it came.
    const wake = new Mesh(new ConeGeometry(0.06, 0.7, 10, 1, true).rotateX(Math.PI), tail);
    wake.position.y = -0.38;
    group.add(wake);
    this.group.add(group);
    return { group, core, halo, tail, phase };
  }

  /** Plays one frame; false once the moment is over. */
  update(now: number, delta: number): boolean {
    const { hero, reducedMotion } = this.cast;
    const t = now - this.started;
    hero.update(now, delta);
    if (!this.chimed && (reducedMotion || t >= 1.6)) {
      this.chimed = true;
      this.cast.chime();
    }
    if (reducedMotion) this.still();
    else this.moving(t);
    const length = reducedMotion ? STILL_LENGTH : LENGTH;
    if (t < length) return true;
    this.group.removeFromParent();
    setTimeout(() => this.card.remove(), 4000);
    return false;
  }

  /** Reduced motion: the lights already at the hero's shoulders, the ring at full. */
  private still(): void {
    this.floor.opacity = 0.55;
    this.glow.intensity = 2.2;
    for (const light of this.lights) {
      const angle = light.phase * Math.PI * 2;
      light.group.position.set(Math.sin(angle) * RADIUS, 1.45, Math.cos(angle) * RADIUS);
      light.core.opacity = 0.95;
      light.halo.opacity = GLOW_STRENGTH;
      light.tail.opacity = 0;
    }
  }

  /**
   * Rise (0–1.6 s), walk once round (1.6–5.6 s), gather overhead (5.6–6.8 s), climb away
   * (6.8–8.5 s). Each light starts a little after the one before, so the ring fills like a breath.
   */
  private moving(t: number): void {
    const ease = (x: number) => x * x * (3 - 2 * x);
    const clamp = (x: number) => Math.min(1, Math.max(0, x));
    const ringIn = clamp(t / 1.2);
    const ringOut = clamp((t - 6.2) / 2);
    this.floor.opacity = 0.55 * ringIn * (1 - ringOut);
    this.glow.intensity = (this.cast.night ? 3 : 1.8) * ringIn * (1 - clamp((t - 6.8) / 1.6));
    for (const light of this.lights) {
      const local = t - light.phase * 0.7;
      const rise = ease(clamp(local / 1.6));
      const walk = ease(clamp((local - 1.6) / 4));
      const gather = ease(clamp((local - 5.6) / 1.2));
      const climb = clamp((local - 6.8) / 1.7);
      const angle = (light.phase + walk) * Math.PI * 2;
      const radius = RADIUS * (1 - gather * 0.82);
      const height = 0.1 + rise * 1.35 + gather * 0.95 + climb * climb * 9;
      light.group.position.set(Math.sin(angle) * radius, height, Math.cos(angle) * radius);
      const fade = 1 - clamp((local - 7.6) / 0.9);
      light.core.opacity = 0.95 * rise * fade;
      const flicker = 1 + Math.sin(local * 5 + light.phase * 9) * 0.15;
      light.halo.opacity = GLOW_STRENGTH * flicker * rise * fade;
      // The wake shows only while a light is moving up.
      light.tail.opacity = 0.3 * (rise < 1 ? 1 - rise : climb) * fade;
    }
  }

  /** Cuts the moment short (the scene is leaving). */
  destroy(): void {
    this.group.removeFromParent();
    this.card.remove();
  }
}

function escapeText(text: string): string {
  return text.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!,
  );
}
