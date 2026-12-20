import * as THREE from 'three';

/**
 * The memory layer. Every environment material samples a small per-tile mask by world position:
 * 0 for tiles never seen, 1 for tiles remembered but not lit now. Remembered surfaces glow
 * faintly with a cool, desaturated version of their own colour, so the player can read the map
 * they walked without the lantern; unseen tiles stay black. Creatures never use these
 * materials, so nothing alive shows in memory.
 *
 * In play the mask also says which tiles are known at all (green channel): surfaces on tiles the
 * hero has never seen draw black whatever lights them, so a bulb in an unexplored room gives
 * nothing away. Staged scenes leave that gate off.
 */
export interface MemoryLayer {
  /** `remembered`: seen before but not in view now. `known`: ever seen (in view counts). */
  setTile(x: number, z: number, remembered: boolean | number, known?: boolean): void;
  /** Turns the never-seen-is-black rule on (play) or off (staged scenes). */
  setGate(on: boolean): void;
  /** Uploads changes; call once after a batch of setTile calls. */
  commit(): void;
  setLook(tint: THREE.ColorRepresentation, strength: number): void;
}

const uniforms = {
  uMemoryMask: { value: null as THREE.DataTexture | null },
  uMemoryOrigin: { value: new THREE.Vector2(0, 0) },
  uMemorySize: { value: new THREE.Vector2(1, 1) },
  uMemoryTint: { value: new THREE.Color(0x8aa0c0) },
  uMemoryStrength: { value: 0.0 },
  uMemoryGate: { value: 0 },
};

export function createMemoryLayer(width: number, depth: number): MemoryLayer {
  const data = new Uint8Array(width * depth * 4);
  const texture = new THREE.DataTexture(data, width, depth, THREE.RGBAFormat);
  // Linear filtering blends the mask across tile edges, so memory fades instead of stepping.
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  uniforms.uMemoryMask.value = texture;
  uniforms.uMemoryGate.value = 0;
  // Tile (x, z) is centred on world (x, z), so the mask starts half a tile before it.
  uniforms.uMemoryOrigin.value.set(-0.5, -0.5);
  uniforms.uMemorySize.value.set(width, depth);
  return {
    setTile(x, z, remembered, known = true) {
      if (x < 0 || z < 0 || x >= width || z >= depth) return;
      const i = (z * width + x) * 4;
      data[i] =
        typeof remembered === 'number'
          ? Math.round(THREE.MathUtils.clamp(remembered, 0, 1) * 255)
          : remembered
            ? 255
            : 0;
      data[i + 1] = known ? 255 : 0;
    },
    setGate(on) {
      uniforms.uMemoryGate.value = on ? 1 : 0;
    },
    commit() {
      texture.needsUpdate = true;
    },
    setLook(tint, strength) {
      uniforms.uMemoryTint.value.set(tint);
      uniforms.uMemoryStrength.value = strength;
    },
  };
}

/**
 * Teaches a standard material to show the memory layer. Idempotent. `ragged` wobbles the edge of
 * what is known, for natural rock, where a ruler-straight tile edge would draw boxes in the dark.
 */
export function withMemory<T extends THREE.MeshStandardMaterial>(
  material: T,
  options: { ragged?: boolean } = {},
): T {
  if (material.userData.memory) return material;
  material.userData.memory = true;
  const ragged = options.ragged === true;
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMemoryWorld;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vMemoryWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vMemoryWorld;
        uniform sampler2D uMemoryMask; uniform vec2 uMemoryOrigin; uniform vec2 uMemorySize;
        uniform vec3 uMemoryTint; uniform float uMemoryStrength; uniform float uMemoryGate;
        vec2 memoryAt(vec3 world) {
          vec2 p = world.xz;
          ${
            ragged
              ? `p += 0.32 * vec2(
                  sin(p.x * 2.3 + p.y * 1.7) + 0.5 * sin(p.y * 4.1 - p.x * 1.3 + world.y * 2.0),
                  sin(p.y * 2.1 - p.x * 1.9) + 0.5 * sin(p.x * 3.7 + p.y * 2.9 - world.y * 1.7)) / 1.5;`
              : ''
          }
          return (p - uMemoryOrigin) / uMemorySize;
        }`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        // Never-seen ground and walls are not drawn at all in play: drawn black they would still
        // stand between the camera and the hero, an unexplored tunnel hiding the person exploring.
        if (uMemoryGate > 0.5 && texture2D(uMemoryMask, memoryAt(vMemoryWorld)).g < 0.5) discard;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec2 memoryUv = memoryAt(vMemoryWorld);
        float remembered = texture2D(uMemoryMask, memoryUv).r;
        // A floor under the luma: dark brick and soot must still show as a dim map, not vanish.
        float memoryLuma = max(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)), 0.14);
        // Higher surfaces fade out, so remembered walls read as outlines, not lit rooms.
        float memoryHeight = 1.0 - smoothstep(0.2, 2.4, vMemoryWorld.y) * 0.6;
        totalEmissiveRadiance += uMemoryTint * memoryLuma * remembered * uMemoryStrength * memoryHeight;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
          // Never-seen tiles are black: the filtered mask puts the edge on the tile boundary.
          float known = texture2D(uMemoryMask, memoryAt(vMemoryWorld)).g;
          outgoingLight *= mix(1.0, smoothstep(0.35, 0.65, known), uMemoryGate);
        }
        #include <opaque_fragment>`,
      );
  };
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${previousKey()}|memory${ragged ? '-ragged' : ''}`;
  return material;
}
