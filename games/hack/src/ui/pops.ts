import * as THREE from 'three';
import './pops.css';

/**
 * Damage numbers that rise from whoever was struck and fade within a second: amber when the hero
 * lands a blow, red when the hero is hurt, a quiet grey "miss". They follow the creature on screen.
 */
export type PopTone = 'dealt' | 'taken' | 'miss';

export interface Pops {
  pop(at: THREE.Vector3, text: string, tone: PopTone): void;
  update(dt: number, camera: THREE.Camera, reduced: boolean): void;
  clear(): void;
}

const LIFE = 0.9;

export function createPops(host: HTMLElement): Pops {
  const layer = document.createElement('div');
  layer.className = 'dw-pops';
  layer.setAttribute('aria-hidden', 'true');
  host.append(layer);
  const live: { element: HTMLElement; at: THREE.Vector3; age: number }[] = [];
  const screen = new THREE.Vector3();
  return {
    pop(at, text, tone) {
      const element = document.createElement('span');
      element.className = `dw-pop dw-pop-${tone}`;
      element.textContent = text;
      layer.append(element);
      // A little sideways scatter, so two blows in a row do not print on top of each other.
      live.push({
        element,
        at: at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.3, 1.1, 0)),
        age: 0,
      });
    },
    update(dt, camera, reduced) {
      const { clientWidth: w, clientHeight: h } = host;
      for (let i = live.length - 1; i >= 0; i -= 1) {
        const p = live[i]!;
        p.age += dt;
        if (p.age >= LIFE) {
          p.element.remove();
          live.splice(i, 1);
          continue;
        }
        screen.copy(p.at).project(camera);
        const rise = reduced ? 0 : p.age * 46;
        p.element.style.transform = `translate(${((screen.x + 1) / 2) * w}px, ${((1 - screen.y) / 2) * h - rise}px) translate(-50%, -50%)`;
        p.element.style.opacity = String(Math.min(1, (LIFE - p.age) / 0.3));
      }
    },
    clear() {
      live.length = 0;
      layer.remove();
    },
  };
}
