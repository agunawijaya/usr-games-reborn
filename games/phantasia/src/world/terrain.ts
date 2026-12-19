import { applySway } from './wind';
import { GLSL_NOISE } from './noise';
import {
  BufferAttribute,
  Color,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  type BufferGeometry,
} from 'three';

export interface LandShape {
  /** Height of the ground at a point, in world units. */
  height(x: number, z: number): number;
  /** The ground's paint at a point, written into `out` (linear colour). */
  paint(x: number, z: number, height: number, out: Color): void;
}

/**
 * The ground of one ring: a square heightfield painted with per-vertex colour. Sampling the
 * shape directly (`heightAt`) keeps actors and props exactly on the ground, without raycasts.
 */
export class Terrain {
  readonly mesh: Mesh<BufferGeometry, MeshLambertMaterial>;

  constructor(
    private shape: LandShape,
    size = 170,
    segments = 170,
  ) {
    const geometry = new PlaneGeometry(size, size, segments, segments);
    geometry.rotateX(-Math.PI / 2);
    const positions = geometry.attributes.position as BufferAttribute;
    for (let i = 0; i < positions.count; i++) {
      positions.setY(i, shape.height(positions.getX(i), positions.getZ(i)));
    }
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(positions.count * 3), 3));
    geometry.computeVertexNormals();
    const material = new MeshLambertMaterial({ vertexColors: true });
    applySway(material, 'ground');
    this.mesh = new Mesh(geometry, material);
    this.mesh.receiveShadow = true;
    this.repaint(shape);
  }

  /**
   * Paints detail finer than the vertex grid, per pixel, from the world position: wind-carved
   * snow, crazed lava, wet sand. `glsl` is the body of a function that receives `vec3 colour`
   * and `vec2 p` (world x, z) with the noise helpers in scope, and returns the new colour; it may
   * also set `surfaceEmit` for light the ground gives off itself.
   * `uniforms` are declared and bound for it (floats and colours only).
   */
  paintSurface(glsl: string, uniforms: Record<string, { value: number | Color }> = {}): void {
    const material = this.mesh.material;
    const sway = material.onBeforeCompile.bind(material);
    const declare = Object.entries(uniforms)
      .map(
        ([name, { value }]) => `uniform ${typeof value === 'number' ? 'float' : 'vec3'} ${name};`,
      )
      .join('\n');
    material.onBeforeCompile = (shader, renderer) => {
      sway(shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vSurface;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvSurface = phWorld.xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec2 vSurface;\nvec3 surfaceEmit = vec3(0.0);\n${declare}\n${GLSL_NOISE}\nvec3 surfaceDetail(vec3 colour, vec2 p) {\n${glsl}\n}`,
        )
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.rgb = surfaceDetail(diffuseColor.rgb, vSurface);',
        )
        // A detail may also give off light (glowing cracks), seen by night as well as by day.
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance += surfaceEmit;',
        );
    };
    const key = material.customProgramCacheKey.bind(material);
    material.customProgramCacheKey = () => `${key()}-surface-${glsl.length}-${glsl.slice(0, 40)}`;
    material.needsUpdate = true;
  }

  heightAt(x: number, z: number): number {
    return this.shape.height(x, z);
  }

  /** Repaints the ground, for example when the appearance turns from day to night. */
  repaint(shape: LandShape): void {
    this.shape = shape;
    const geometry = this.mesh.geometry;
    const positions = geometry.attributes.position as BufferAttribute;
    const colours = geometry.attributes.color as BufferAttribute;
    const colour = new Color();
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      shape.paint(x, z, positions.getY(i), colour);
      colours.setXYZ(i, colour.r, colour.g, colour.b);
    }
    colours.needsUpdate = true;
  }
}
