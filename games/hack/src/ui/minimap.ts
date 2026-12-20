import type { TileMap } from '../render/world/room';

/**
 * The remembered map: only tiles the hero has seen, drawn like a hand sketch in the explorer's
 * notebook. Floors are soft fills, walls are lines along the edges they share with a floor, and
 * the hero and the pet are dots. Nothing alive but those two ever shows here.
 */
export interface MinimapView {
  map: TileMap;
  remembered(x: number, z: number): boolean;
  hero: { x: number; z: number };
  pet?: { x: number; z: number };
  stairs?: { x: number; z: number };
  appearance: 'night' | 'day';
}

const STYLE = {
  night: {
    floor: 'rgba(140,160,190,0.28)',
    corridor: 'rgba(140,160,190,0.18)',
    wall: 'rgba(255,205,140,0.55)',
    hero: '#ffb45e',
    pet: '#e8c9a0',
    stairs: '#9fb6d8',
  },
  day: {
    floor: 'rgba(90,72,52,0.16)',
    corridor: 'rgba(90,72,52,0.1)',
    wall: 'rgba(60,44,28,0.75)',
    hero: '#9a3a0c',
    pet: '#6a4a2a',
    stairs: '#2f4f7a',
  },
} as const;

export function drawMinimap(canvas: HTMLCanvasElement, view: MinimapView): void {
  const g = canvas.getContext('2d')!;
  const style = STYLE[view.appearance];
  g.clearRect(0, 0, canvas.width, canvas.height);
  // Fit what is remembered, not the whole floor: early on, one room fills the panel.
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (let z = 0; z < view.map.depth; z += 1) {
    for (let x = 0; x < view.map.width; x += 1) {
      if (!view.map.isOpen(x, z) || !view.remembered(x, z)) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
  }
  if (minX === Infinity) return;
  const spanX = Math.max(maxX - minX + 3, 12);
  const spanZ = Math.max(maxZ - minZ + 3, 8);
  const cell = Math.min(canvas.width / spanX, canvas.height / spanZ);
  const ox = (canvas.width - (maxX - minX + 1) * cell) / 2 - minX * cell;
  const oz = (canvas.height - (maxZ - minZ + 1) * cell) / 2 - minZ * cell;
  const at = (x: number, z: number) => [ox + x * cell, oz + z * cell] as const;
  for (let z = 0; z < view.map.depth; z += 1) {
    for (let x = 0; x < view.map.width; x += 1) {
      if (!view.map.isOpen(x, z) || !view.remembered(x, z)) continue;
      const [px, pz] = at(x, z);
      g.fillStyle = view.map.at(x, z) === '#' ? style.corridor : style.floor;
      g.fillRect(px, pz, cell + 0.5, cell + 0.5);
    }
  }
  g.strokeStyle = style.wall;
  g.lineWidth = Math.max(2, cell * 0.16);
  g.lineCap = 'round';
  g.beginPath();
  for (let z = 0; z < view.map.depth; z += 1) {
    for (let x = 0; x < view.map.width; x += 1) {
      if (!view.map.isOpen(x, z) || !view.remembered(x, z) || view.map.at(x, z) === '#') continue;
      const [px, pz] = at(x, z);
      const edge = (x0: number, z0: number, x1: number, z1: number) => {
        g.moveTo(x0, z0);
        g.lineTo(x1, z1);
      };
      if (view.map.at(x, z - 1) === 'w') edge(px, pz, px + cell, pz);
      if (view.map.at(x, z + 1) === 'w') edge(px, pz + cell, px + cell, pz + cell);
      if (view.map.at(x - 1, z) === 'w') edge(px, pz, px, pz + cell);
      if (view.map.at(x + 1, z) === 'w') edge(px + cell, pz, px + cell, pz + cell);
    }
  }
  g.stroke();
  const dot = (p: { x: number; z: number }, colour: string, radius: number) => {
    const [px, pz] = at(p.x, p.z);
    g.fillStyle = colour;
    g.beginPath();
    g.arc(px + cell / 2, pz + cell / 2, radius, 0, Math.PI * 2);
    g.fill();
  };
  if (view.stairs) {
    const [px, pz] = at(view.stairs.x, view.stairs.z);
    g.strokeStyle = style.stairs;
    g.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      g.beginPath();
      g.moveTo(px + cell * 0.2, pz + cell * (0.3 + i * 0.2));
      g.lineTo(px + cell * 0.8, pz + cell * (0.3 + i * 0.2));
      g.stroke();
    }
  }
  if (view.pet) dot(view.pet, style.pet, cell * 0.24);
  if (view.appearance === 'night') {
    const [px, pz] = at(view.hero.x, view.hero.z);
    const halo = g.createRadialGradient(
      px + cell / 2,
      pz + cell / 2,
      0,
      px + cell / 2,
      pz + cell / 2,
      cell * 1.8,
    );
    halo.addColorStop(0, 'rgba(255,180,94,0.45)');
    halo.addColorStop(1, 'rgba(255,180,94,0)');
    g.fillStyle = halo;
    g.fillRect(px - cell * 2, pz - cell * 2, cell * 5, cell * 5);
  }
  dot(view.hero, style.hero, cell * 0.32);
}
