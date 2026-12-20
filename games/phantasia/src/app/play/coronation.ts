import { Color, Sprite, SpriteMaterial, Vector3, type Group, type PerspectiveCamera } from 'three';
import type { AdventurerFigure } from '../../actors/adventurer/figure';
import * as gear from '../../actors/adventurer/gear';
import type { RivalHere } from '../../engine/rivals';
import { THRONE_AT, type ThroneHill } from '../../rings/throne-hill';
import { asGlow, onDetailLayer, softDiscTexture } from '../../stage/layers';
import { GLYPHS } from '../../ui/glyphs';
import { THRONE_FOOTSTOOL_HEIGHT, THRONE_SEAT_FRONT, THRONE_SEAT_HEIGHT } from '../../world/throne';

/**
 * The coronation, the first of the signature moments: the hero takes the throne, the camera
 * circles once, a break in the cloud lights the dais, the crown settles with a chime, the banners
 * lift in a sudden wind, and the rivals near by kneel or turn away by what they remember.
 * With reduced motion it is a still frame: no circling, the crown already set.
 */
export interface CoronationCast {
  ring: ThroneHill;
  hero: AdventurerFigure;
  camera: PerspectiveCamera;
  overlay: HTMLElement;
  /** The rivals standing here, and their figures, for kneeling or leaving. */
  rivals: { rival: RivalHere; figure: AdventurerFigure }[];
  reducedMotion: boolean;
  chime(): void;
}

const LENGTH = 9.5;
const KNEEL_SPOTS = [
  new Vector3(-1.5, 0, THRONE_AT.z + 2.7),
  new Vector3(1.45, 0, THRONE_AT.z + 2.5),
  new Vector3(0.2, 0, THRONE_AT.z + 3.5),
  new Vector3(-2.6, 0, THRONE_AT.z + 3.6),
];
const KNEELERS = new Set(['warm', 'friendly', 'devoted']);

export class Coronation {
  readonly crown: Group;
  /** The light gathering behind the crowned head as the cloud breaks: soft, never a disc. */
  private readonly glow: Sprite;
  private readonly glowMaterial: SpriteMaterial;
  /** Where the queen or king looks: at whoever kneels, or down the hill if nobody does. */
  private readonly gaze = new Vector3();
  private readonly started: number;
  private readonly card: HTMLElement;
  private readonly leavers: AdventurerFigure[] = [];
  private readonly headAt = new Vector3();
  private readonly look = new Vector3();
  private finished = false;

  constructor(
    private readonly cast: CoronationCast,
    now: number,
    words: { title: string; day: number },
  ) {
    this.started = now;
    const { ring, hero } = cast;
    // Hips on the cushion (the seat plus the sitter's own depth); feet flat on the footstool.
    hero.setSeatHeight(THRONE_SEAT_HEIGHT + 0.1, THRONE_FOOTSTOOL_HEIGHT, THRONE_SEAT_FRONT);
    hero.placeAt(THRONE_AT.x, ring.top + 0.04, THRONE_AT.z + 0.08, 0);
    hero.speed = 0;
    hero.setArmed(false);
    hero.setRegalia(true);
    hero.setStance('seated');
    // Calm and proud: eyes open on the people below, not the grin of a won fight.
    hero.setMood('neutral');
    this.crown = onDetailLayer(gear.crown(hero.design.proportions.headSize));
    ring.scene.add(this.crown);

    let spot = 0;
    const kneeling: string[] = [];
    const leaving: string[] = [];
    for (const { rival, figure } of cast.rivals) {
      if (KNEELERS.has(rival.mood) && spot < KNEEL_SPOTS.length) {
        const at = KNEEL_SPOTS[spot++]!;
        figure.placeAt(at.x, ring.groundAt(at.x, at.z) + 0.04, at.z, Math.atan2(THRONE_AT.x - at.x, THRONE_AT.z - at.z));
        figure.speed = 0;
        figure.setStance('kneel');
        kneeling.push(rival.name);
      } else {
        this.leavers.push(figure);
        leaving.push(rival.name);
      }
    }
    const kneelAt = KNEEL_SPOTS.slice(0, Math.max(1, spot));
    this.gaze.set(0, 0, 0);
    for (const at of kneelAt) this.gaze.add(at);
    this.gaze.divideScalar(kneelAt.length).setY(ring.top + 1.0);
    this.glowMaterial = asGlow(new SpriteMaterial({ map: softDiscTexture(), color: new Color(1, 0.9, 0.66), opacity: 0 }));
    this.glow = onDetailLayer(new Sprite(this.glowMaterial));
    this.glow.scale.setScalar(2.4);
    ring.scene.add(this.glow);

    this.card = document.createElement('section');
    this.card.className = 'rw-crowned rw-panel';
    this.card.setAttribute('aria-live', 'polite');
    this.card.innerHTML = `
      <span class="rw-kicker">${GLYPHS.crown} Day ${words.day} · The Throne Hill</span>
      <h1>${words.title}</h1>
      <p>${this.line(kneeling, leaving)}</p>`;
    cast.overlay.append(this.card);
    ring.sunbreak = cast.reducedMotion ? 1 : 0;
  }

  /** Who knelt and who walked away, in a sentence. */
  private line(kneeling: string[], leaving: string[]): string {
    const list = (names: string[]) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
    const parts = ['The crown is yours.'];
    if (kneeling.length) parts.push(`${list(kneeling)} ${kneeling.length === 1 ? 'kneels' : 'kneel'}.`);
    if (leaving.length) parts.push(`${list(leaving)} ${leaving.length === 1 ? 'turns away and walks down the hill' : 'turn away and walk down the hill'}.`);
    return parts.join(' ');
  }

  /** Plays one frame; false once the moment is over and the camera can be handed back. */
  update(now: number, delta: number): boolean {
    const { ring, hero, camera, reducedMotion } = this.cast;
    const t = now - this.started;
    const share = Math.min(1, t / LENGTH);
    // Light breaks through over the first two seconds; the wind rises with the crown.
    ring.sunbreak = reducedMotion ? 1 : Math.min(1, t / 2);
    ring.coronationWind = reducedMotion ? 0.6 : Math.max(0, Math.min(1, (t - 0.8) / 1.2)) * (1 - Math.max(0, t - 7) / 3);
    // Seated for the whole moment: the play controller's end-of-turn reset must not stand the
    // ruler up inside the throne.
    hero.setStance('seated');
    hero.lookAt(t > 2.4 || reducedMotion ? this.gaze : null);
    hero.update(now, delta);
    hero.headTop(this.headAt);
    // Behind the head and a little above it, against the carved sunburst.
    this.glow.position.copy(this.headAt).add(new Vector3(0, -0.05, -0.16));
    this.glowMaterial.opacity = 0.7 * ring.sunbreak;
    // The crown comes down from above the head and settles at two seconds.
    const settle = reducedMotion ? 1 : Math.min(1, Math.max(0, (t - 0.6) / 1.4));
    const eased = 1 - Math.pow(1 - settle, 3);
    this.crown.position.copy(this.headAt).add(new Vector3(0, -hero.design.proportions.headSize * 0.42 + (1 - eased) * 1.4, 0));
    this.crown.rotation.set(-0.06, 0.3 + (1 - eased) * 2.5, 0.04);
    if (!reducedMotion && t - delta < 2 && t >= 2) this.cast.chime();
    for (const { figure } of this.cast.rivals) {
      if (this.leavers.includes(figure)) {
        // Away down the western steps, back turned on the throne.
        figure.facing = Math.atan2(-0.8, 0.55);
        figure.speed = 0.7;
        figure.position.x -= 0.8 * 0.7 * delta;
        figure.position.z += 0.55 * 0.7 * delta;
        figure.position.y = ring.groundAt(figure.position.x, figure.position.z);
      }
      figure.update(now, delta);
    }
    // One slow circle round the throne, ending where the approved frame stands.
    this.look.set(THRONE_AT.x - 0.3, ring.top + 1.3, THRONE_AT.z + 0.2);
    if (reducedMotion) {
      camera.position.set(2.5, ring.top + 2.05, 4.9);
    } else {
      const circle = Math.min(1, t / 7.5);
      const ease = circle * circle * (3 - 2 * circle);
      const end = Math.atan2(2.5, 4.9 - THRONE_AT.z);
      const angle = end - Math.PI * 2 * (1 - ease);
      const radius = 7.3 - Math.sin(ease * Math.PI) * 1.2;
      camera.position.set(THRONE_AT.x + Math.sin(angle) * radius, ring.top + 2.05 + Math.sin(ease * Math.PI) * 1.1, THRONE_AT.z + Math.cos(angle) * radius);
    }
    camera.lookAt(this.look);
    ring.aimFill(camera.position, hero.position);
    if (share >= 1 && !this.finished) {
      this.finished = true;
      ring.sunbreak = 0.4;
      ring.coronationWind = 0.2;
      this.glow.removeFromParent();
      this.cast.hero.lookAt(null);
      setTimeout(() => this.card.remove(), 5000);
      return false;
    }
    return true;
  }

  /** The crown follows the head for as long as the hero rules. */
  wear(): void {
    const { hero } = this.cast;
    hero.headTop(this.headAt);
    this.crown.position.copy(this.headAt).add(new Vector3(0, -hero.design.proportions.headSize * 0.42, 0));
    this.crown.rotation.set(-0.06, hero.facing + 0.3, 0.04);
  }
}
