import type { BufferAttribute } from 'three';
import { BufferGeometry, Color, Float32BufferAttribute, Matrix3, Matrix4, Vector3 } from 'three';
import type { Painter, PaintInfo } from './skin-builder';

/**
 * Collects rigid, vertex-coloured parts into one geometry: a sword, a shield, a helm. The result
 * hangs from a bone as an ordinary mesh.
 */
export class MeshBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  private readonly indices: number[] = [];
  private readonly colour = new Color();
  private readonly point = new Vector3();
  private readonly normal = new Vector3();

  add(geometry: BufferGeometry, paint: Painter | Color, matrix = new Matrix4()): this {
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    const positions = geometry.attributes.position as BufferAttribute;
    const normals = geometry.attributes.normal as BufferAttribute;
    const params = geometry.attributes.param as BufferAttribute | undefined;
    const normalMatrix = new Matrix3().getNormalMatrix(matrix);
    const first = this.positions.length / 3;
    const info: PaintInfo = { position: this.point, normal: this.normal, along: 0, around: 0 };
    for (let i = 0; i < positions.count; i++) {
      this.point.fromBufferAttribute(positions, i).applyMatrix4(matrix);
      this.normal.fromBufferAttribute(normals, i).applyMatrix3(normalMatrix).normalize();
      info.along = params ? params.getX(i) : 0;
      info.around = params ? params.getY(i) : 0;
      if (paint instanceof Color) this.colour.copy(paint);
      else paint(info, this.colour);
      this.positions.push(this.point.x, this.point.y, this.point.z);
      this.normals.push(this.normal.x, this.normal.y, this.normal.z);
      this.colours.push(this.colour.r, this.colour.g, this.colour.b);
    }
    if (geometry.index) {
      for (let i = 0; i < geometry.index.count; i++)
        this.indices.push(first + geometry.index.getX(i));
    } else {
      for (let i = 0; i < positions.count; i++) this.indices.push(first + i);
    }
    return this;
  }

  get isEmpty(): boolean {
    return this.positions.length === 0;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colours, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    return geometry;
  }
}
