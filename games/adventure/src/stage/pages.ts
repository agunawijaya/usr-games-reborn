import { Group, Mesh, PlaneGeometry, type Vector3 } from 'three';
import type { PaperStock } from '../paper/materials';
import type { PageKind } from '../paper/palette';

/**
 * The paper the rooms fold out of. The surface page (daylight paper) and the cave page (dark
 * paper) are two sheets of the same book. Going down a level turns one page-sized leaf of daylight
 * paper over, like a page of a book, to show a dark page beneath it; the cream book stays round
 * the edges so the reader sees it is a page turning. Once the cave room stands, the whole sheet is
 * the cave page.
 */

const SHEET_SIZE = 420;
/** The turning leaf: about the size of the spread the reader sees. */
const LEAF_WIDTH = 27;
const LEAF_DEPTH = 24;
/** How far the leaf's far edge sits behind the room's centre; the rest comes towards the reader. */
const LEAF_FAR = 14;
const COLUMNS = 60;
const ROWS = 12;

export class Pages {
  readonly group = new Group();
  private readonly surface: Mesh;
  private readonly cave: Mesh;
  private readonly leaf: Mesh;
  private readonly leafGeometry: PlaneGeometry;
  /** The dark page under the leaf: the cave page, seen only where the leaf has lifted. */
  private readonly bed: Mesh;

  constructor(stock: PaperStock) {
    this.surface = sheet(stock, 'surface');
    this.cave = sheet(stock, 'cave');
    this.cave.position.y = -0.002;
    this.leafGeometry = new PlaneGeometry(LEAF_WIDTH, LEAF_DEPTH, COLUMNS, ROWS);
    this.leaf = new Mesh(this.leafGeometry, stock.face('leaf', { twoSided: true }));
    this.leaf.castShadow = true;
    this.leaf.receiveShadow = true;
    this.leaf.visible = false;
    // Its vertices move every frame of a turn, so its stored bounds would cull it wrongly.
    this.leaf.frustumCulled = false;
    scaleUvs(this.leafGeometry, LEAF_WIDTH, LEAF_DEPTH);
    const bedGeometry = new PlaneGeometry(LEAF_WIDTH, LEAF_DEPTH);
    scaleUvs(bedGeometry, LEAF_WIDTH, LEAF_DEPTH);
    this.bed = new Mesh(bedGeometry, stock.face('caveSheet'));
    this.bed.rotation.x = -Math.PI / 2;
    this.bed.receiveShadow = true;
    this.bed.visible = false;
    this.group.add(this.surface, this.cave, this.leaf, this.bed);
    this.show('surface');
  }

  show(page: PageKind): void {
    this.surface.visible = page === 'surface';
    this.cave.visible = page === 'cave';
    this.leaf.visible = false;
    this.bed.visible = false;
  }

  /**
   * The surface leaf over the cave page, `turned` from 0 (lying over the room) to 1 (turned over
   * to the left). The near corner leads and the leaf curls as it goes, like a page lifted by hand.
   */
  turn(room: Vector3, turned: number): void {
    this.surface.visible = true;
    this.cave.visible = false;
    this.bed.visible = true;
    this.bed.position.set(room.x, 0.006, room.z - LEAF_FAR + LEAF_DEPTH / 2);
    this.leaf.visible = turned < 0.999;
    if (!this.leaf.visible) return;
    const spineX = room.x - LEAF_WIDTH / 2;
    const position = this.leafGeometry.getAttribute('position');
    for (let row = 0; row <= ROWS; row++) {
      const across = row / ROWS; // 0 at the far edge, 1 nearest the reader
      const lead = 0.28 * across;
      const p = Math.min(1, Math.max(0, turned * (1 + lead) - lead * 0.5 * (1 - turned)));
      const bend = 0.45 * Math.sin(Math.PI * p);
      const spineAngle = Math.PI * p * (1 - bend * 0.6);
      const edgeAngle = Math.min(Math.PI, Math.PI * p * (1 + bend));
      const z = room.z - LEAF_FAR + across * LEAF_DEPTH;
      for (let column = 0; column <= COLUMNS; column++) {
        const s = (column / COLUMNS) * LEAF_WIDTH;
        const [x, y] = curl(s, spineAngle, edgeAngle);
        const index = row * (COLUMNS + 1) + column;
        // A hair above the cave page so the two never flicker against each other.
        position.setXYZ(index, spineX + x, y + 0.012 + 0.02 * p, z);
      }
    }
    position.needsUpdate = true;
    this.leafGeometry.computeVertexNormals();
  }
}

function sheet(stock: PaperStock, page: PageKind): Mesh {
  const mesh = new Mesh(
    new PlaneGeometry(SHEET_SIZE, SHEET_SIZE),
    stock.face(page === 'surface' ? 'surfaceSheet' : 'caveSheet'),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  scaleUvs(mesh.geometry, SHEET_SIZE, SHEET_SIZE);
  return mesh;
}

/** Plane UVs span 0–1 whatever the size; scale them so the grain stays paper-sized. */
function scaleUvs(geometry: PlaneGeometry, width: number, depth: number): void {
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width, uv.getY(i) * depth);
}

/**
 * A point `s` along a leaf whose angle grows evenly from the spine to the free edge: an arc of
 * constant curvature, which is how a sheet of paper bends when it is lifted by one edge.
 */
function curl(s: number, spineAngle: number, edgeAngle: number): [number, number] {
  const k = (edgeAngle - spineAngle) / LEAF_WIDTH;
  if (Math.abs(k) < 1e-5) return [s * Math.cos(spineAngle), s * Math.sin(spineAngle)];
  const angle = spineAngle + k * s;
  return [
    (Math.sin(angle) - Math.sin(spineAngle)) / k,
    (Math.cos(spineAngle) - Math.cos(angle)) / k,
  ];
}
