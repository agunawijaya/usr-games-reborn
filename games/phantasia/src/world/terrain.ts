import { applySway } from './wind';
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
