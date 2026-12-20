import { createNoise } from './noise';
import { hex3, mix3, paintSurface, smoothstep, type SurfaceMaps } from './surface';

/**
 * Walls and floors of the three deeper biomes, painted in code like the cellar's. The same UV
 * contract as the cellar: a wall texture covers 2 × 2 world units (v = 0 at the floor) and a floor
 * texture 4 × 4 tiles.
 */
const cache = new Map<string, SurfaceMaps>();
const cached = (key: string, make: () => SurfaceMaps) => {
  let hit = cache.get(key);
  if (!hit) {
    hit = make();
    cache.set(key, hit);
  }
  return hit;
};
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Boiler works walls: riveted iron plates, flaking green paint, rust running from every rivet. */
export function rivetedIron(): SurfaceMaps {
  return cached('riveted-iron', () => {
    const n = createNoise('riveted');
    const paint = hex3(0x3e5248);
    const iron = hex3(0x4a3a30);
    const rust = hex3(0x7a3e1e);
    return paintSurface(512, 2.2, (u, v, out) => {
      const up = 1 - v;
      // Plates two to a texture across, four high, with overlapping seams.
      const px = u * 2;
      const py = up * 4;
      const lx = px - Math.floor(px);
      const ly = py - Math.floor(py);
      const seam = Math.min(lx, 1 - lx, (ly < 0.5 ? ly : 1 - ly) * 2.2);
      const plate = smoothstep(0.012, 0.03, seam);
      // Rivets in rows along each seam.
      const rx = (u * 32) % 1;
      const ry = (up * 4) % 1;
      const rivetRow = Math.min(Math.abs(ry - 0.06), Math.abs(ry - 0.94));
      const rivet = smoothstep(0.045, 0.02, Math.hypot(rx - 0.5, rivetRow * 8)) * 1;
      const flake = smoothstep(0.45, 0.62, n.fbm(u * 12, up * 12, 12, 4));
      let c = mix3(paint, iron, flake);
      c = mix3(c, hex3(0x2a2622), (n.fbm(u * 64, up * 64, 64, 3) - 0.5) * 0.5);
      // Rust bleeds down from the rivets and pools along the lower seams.
      const bleed =
        smoothstep(0.55, 0.85, n.fbm(u * 32, up * 3, 32, 3)) *
        smoothstep(0.2, 0.7, rx < 0.5 ? rx * 2 : (1 - rx) * 2);
      const rustMask = Math.max(
        bleed * 0.6,
        smoothstep(0.18, 0, up) * smoothstep(0.4, 0.7, n.fbm(u * 18, up * 18, 18, 3)),
      );
      c = mix3(c, mix3(rust, hex3(0xa8582a), n.value(u * 200, up * 200, 200)), rustMask);
      c = mix3(hex3(0x1a1614), c, 0.35 + plate * 0.65);
      c = mix3(c, hex3(0x6a5a4a), rivet * 0.8);
      out.r = c[0];
      out.g = c[1];
      out.b = c[2];
      out.height = plate * 0.6 + rivet * 0.9 - flake * 0.08;
      out.roughness = 0.7 - rivet * 0.3 + rustMask * 0.25;
      out.metal = (1 - flake) * 0.15 + rivet * 0.5;
      out.ao = 0.5 + plate * 0.5;
    });
  });
}

/** Boiler works floor: steel deck plates with a raised diamond tread, coal dust in the grooves. */
export function steelDeck(): SurfaceMaps {
  return cached('steel-deck', () => {
    const n = createNoise('deck');
    return paintSurface(512, 1.6, (u, v, out) => {
      const px = (u * 4) % 1;
      const py = (v * 4) % 1;
      const seam = Math.min(px, 1 - px, py, 1 - py);
      const plate = smoothstep(0.01, 0.025, seam);
      // Diamond tread: short raised bars at alternating angles.
      const tu = u * 48;
      const tv = v * 48;
      const cell = (Math.floor(tu) + Math.floor(tv)) % 2;
      const fu = tu - Math.floor(tu) - 0.5;
      const fv = tv - Math.floor(tv) - 0.5;
      const along = cell ? fu + fv : fu - fv;
      const across = cell ? fu - fv : fu + fv;
      const tread = smoothstep(0.16, 0.1, Math.abs(across)) * smoothstep(0.4, 0.3, Math.abs(along));
      const dust = smoothstep(0.45, 0.7, n.fbm(u * 10, v * 10, 10, 4));
      const wear = smoothstep(0.55, 0.75, n.fbm(u * 3, v * 3, 3, 3));
      let c = mix3(hex3(0x4e4c4a), hex3(0x2c2a28), n.fbm(u * 40, v * 40, 40, 3) * 0.6);
      c = mix3(c, hex3(0x8a8680), tread * (0.35 + wear * 0.4));
      c = mix3(c, hex3(0x151312), dust * (1 - tread) * 0.85);
      c = mix3(c, hex3(0x6a3a1e), smoothstep(0.7, 0.85, n.fbm(u * 8 + 4, v * 8, 8, 3)) * 0.5);
      c = mix3(hex3(0x121110), c, 0.3 + plate * 0.7);
      out.r = c[0];
      out.g = c[1];
      out.b = c[2];
      out.height = plate * 0.4 + tread * 0.5;
      out.roughness = 0.55 + dust * 0.35 - tread * wear * 0.25;
      out.metal = 0.55 - dust * 0.4;
      out.ao = 0.55 + plate * 0.45;
    });
  });
}

/** Catacomb walls: big dressed blocks of pale limestone, worn soft, with soot from old candles. */
export function carvedStone(): SurfaceMaps {
  return cached('carved-stone', () => {
    const n = createNoise('limestone');
    return paintSurface(512, 2.0, (u, v, out) => {
      const up = 1 - v;
      const rows = 5;
      const rowF = up * rows;
      const row = Math.floor(rowF);
      const colF = u * 3 + (row % 2) * 0.5;
      const col = Math.floor(colF);
      const lx = colF - col;
      const ly = rowF - row;
      const wob = (n.value(u * 40, up * 40, 40) - 0.5) * 0.05;
      const edge = Math.min(Math.min(lx, 1 - lx) * 0.6, Math.min(ly, 1 - ly)) + wob;
      const block = smoothstep(0.02, 0.06, edge);
      const id = row * 31 + col;
      const tone = mix3(hex3(0xb8ac94), hex3(0x9a8e78), hash(id));
      // Chisel marks: fine parallel scratches across each block.
      const chisel =
        smoothstep(0.5, 0.9, Math.sin((u * 300 + up * 90 + hash(id) * 10) * 1.3)) * 0.15;
      let c = mix3(tone, hex3(0x6a604e), (n.fbm(u * 24, up * 24, 24, 4) - 0.4) * 0.6 + chisel);
      // Soot climbs from where the candles stood in the niches.
      const soot = smoothstep(0.6, 0.9, n.fbm(u * 6, up * 2, 6, 3)) * smoothstep(0.2, 0.8, up);
      c = mix3(c, hex3(0x2a2420), soot * 0.55);
      // Damp and lichen at the foot.
      c = mix3(
        c,
        hex3(0x5a6a4a),
        smoothstep(0.15, 0, up) * smoothstep(0.5, 0.7, n.fbm(u * 16, up * 16, 16, 3)) * 0.6,
      );
      c = mix3(hex3(0x4a4234), c, 0.4 + block * 0.6);
      out.r = c[0];
      out.g = c[1];
      out.b = c[2];
      out.height = block * 0.7 + n.fbm(u * 48, up * 48, 48, 3) * 0.2;
      out.roughness = 0.9;
      out.ao = 0.45 + block * 0.55;
    });
  });
}

/** Catacomb floor: a worn mosaic of small tiles in borders and rosettes, many missing or cracked. */
export function wornMosaic(): SurfaceMaps {
  return cached('worn-mosaic', () => {
    const n = createNoise('mosaic');
    // Earth colours faded by centuries of dust: the pattern is there if you look, never loud.
    const palette = [
      hex3(0x6a3a2e),
      hex3(0x8a7e66),
      hex3(0x324048),
      hex3(0x7a6e58),
      hex3(0x2e2822),
    ];
    return paintSurface(512, 1.4, (u, v, out) => {
      const tu = u * 64;
      const tv = v * 64;
      const fu = tu - Math.floor(tu);
      const fv = tv - Math.floor(tv);
      const grout = Math.min(fu, 1 - fu, fv, 1 - fv);
      const tile = smoothstep(0.06, 0.14, grout);
      // The pattern: a border band and rosettes, laid out per 4×4-tile texture (one per tile).
      const cu = (u * 4) % 1;
      const cv = (v * 4) % 1;
      const r = Math.hypot(cu - 0.5, cv - 0.5);
      const border = Math.min(cu, 1 - cu, cv, 1 - cv) < 0.07 ? 1 : 0;
      const rosette =
        Math.abs(Math.sin(Math.atan2(cv - 0.5, cu - 0.5) * 6)) * 0.5 + 0.2 > r * 2.2 && r < 0.3
          ? 1
          : 0;
      const ring = Math.abs(r - 0.34) < 0.025 ? 1 : 0;
      const pick = border
        ? 0
        : rosette
          ? r < 0.1
            ? 2
            : 0
          : ring
            ? 2
            : 1 + Math.floor(hash(Math.floor(tu) * 7 + Math.floor(tv)) * 1.3) * 2;
      let c = palette[pick] ?? palette[1]!;
      c = mix3(c, hex3(0x4a4238), (hash(Math.floor(tu) * 13 + Math.floor(tv) * 7) - 0.5) * 0.35);
      // Wear: whole patches where the tesserae are gone, leaving the bedding mortar.
      const lost = smoothstep(0.55, 0.62, n.fbm(u * 6, v * 6, 6, 4));
      c = mix3(c, hex3(0x6a6252), lost);
      const dirt = n.fbm(u * 20, v * 20, 20, 3);
      c = mix3(c, hex3(0x3a342c), smoothstep(0.3, 0.8, dirt) * 0.6);
      const crack = smoothstep(0.92, 0.97, n.ridged(u * 4, v * 4, 4, 4));
      c = mix3(c, hex3(0x1c1814), crack * 0.8);
      c = mix3(hex3(0x3a342c), c, 0.35 + tile * 0.65 * (1 - lost));
      out.r = c[0];
      out.g = c[1];
      out.b = c[2];
      out.height = tile * (1 - lost) * 0.4 - crack * 0.8;
      out.roughness = 0.6 + lost * 0.3;
      out.ao = 0.6 + tile * 0.4 - crack * 0.4;
    });
  });
}

/** Deep hollows walls: natural rock in tilted strata, wet sheen, veins of pale mineral. */
export function caveRock(): SurfaceMaps {
  return cached('cave-rock', () => {
    const n = createNoise('cave');
    return paintSurface(512, 2.6, (u, v, out) => {
      const up = 1 - v;
      const strata = Math.sin((up * 14 + u * 3 + n.fbm(u * 4, up * 4, 4, 3) * 2.5) * Math.PI);
      const layer = smoothstep(-0.2, 0.6, strata);
      const lumps = n.fbm(u * 10, up * 10, 10, 5);
      let c = mix3(hex3(0x3a3a40), hex3(0x5a5654), layer * 0.6 + lumps * 0.3);
      const vein = smoothstep(0.93, 0.98, n.ridged(u * 6 + 3, up * 6, 6, 4));
      c = mix3(c, hex3(0xa8b0b8), vein * 0.32);
      const wet = smoothstep(0.5, 0.8, n.fbm(u * 3, up * 1.2, 3, 3));
      c = mix3(c, hex3(0x22242a), wet * 0.35);
      // Glow-moss in the cracks near the floor, faint teal.
      const glowMoss =
        smoothstep(0.25, 0, up) * smoothstep(0.6, 0.75, n.fbm(u * 30, up * 30, 30, 3));
      c = mix3(c, hex3(0x3a8a7a), glowMoss * 0.7);
      out.r = c[0];
      out.g = c[1];
      out.b = c[2];
      out.height = lumps * 0.8 + layer * 0.3 + vein * 0.1;
      out.roughness = 0.85 - wet * 0.55;
      out.ao = 0.4 + lumps * 0.6;
    });
  });
}

/** Deep hollows floor: uneven stone worn smooth by water, gravel in the dips, wet patches. */
export function caveFloor(): SurfaceMaps {
  return cached('cave-floor', () => {
    const n = createNoise('cave-floor');
    return paintSurface(512, 1.8, (u, v, out) => {
      const big = n.fbm(u * 5, v * 5, 5, 4);
      const pebbles = n.cells(u * 120, v * 120, 120);
      const pebble = smoothstep(0.4, 0.25, pebbles.near) * smoothstep(0.45, 0.25, big);
      let c = mix3(hex3(0x4a4848), hex3(0x2e2e32), big * 0.7);
      c = mix3(c, mix3(hex3(0x6a6460), hex3(0x8a827a), hash(pebbles.id)), pebble * 0.8);
      const wet = smoothstep(0.35, 0.2, big);
      c = mix3(c, hex3(0x1a1c22), wet * 0.4);
      c = mix3(c, hex3(0x4a6a62), smoothstep(0.7, 0.85, n.fbm(u * 18, v * 18, 18, 3)) * 0.4);
      out.r = c[0];
      out.g = c[1];
      out.b = c[2];
      out.height = big * 0.9 + pebble * 0.3;
      out.roughness = 0.8 - wet * 0.6;
      out.ao = 0.5 + big * 0.5;
    });
  });
}

/** The Wizard's sanctum floor: black polished stone inlaid with a pale silver circle-work. */
export function sanctumFloor(): SurfaceMaps {
  return cached('sanctum-floor', () => {
    const n = createNoise('sanctum');
    return paintSurface(512, 0.8, (u, v, out) => {
      const fu = (u * 4) % 1;
      const fv = (v * 4) % 1;
      const r = Math.hypot(fu - 0.5, fv - 0.5);
      const a = Math.atan2(fv - 0.5, fu - 0.5);
      const ring =
        smoothstep(0.012, 0.004, Math.abs(r - 0.42)) + smoothstep(0.008, 0.002, Math.abs(r - 0.32));
      const spoke =
        smoothstep(0.03, 0.0, Math.abs(Math.sin(a * 4))) * (r > 0.32 && r < 0.42 ? 1 : 0) * 0.8;
      const inlay = Math.min(1, ring + spoke);
      let c = mix3(hex3(0x14121a), hex3(0x241e2e), n.fbm(u * 12, v * 12, 12, 4) * 0.8);
      c = mix3(c, hex3(0x3a3050), smoothstep(0.75, 0.95, n.ridged(u * 3, v * 3, 3, 4)) * 0.5);
      c = mix3(c, hex3(0xb8b0d8), inlay);
      out.r = c[0];
      out.g = c[1];
      out.b = c[2];
      out.height = inlay * 0.2;
      out.roughness = 0.18 + (1 - inlay) * 0.1;
      out.metal = inlay * 0.8;
      out.ao = 1;
    });
  });
}
