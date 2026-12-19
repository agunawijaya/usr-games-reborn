import {
  BackSide,
  FrontSide,
  Group,
  Mesh,
  PlaneGeometry,
  type Material,
  type Vector3,
} from 'three';
import type { PaperStock } from '../paper/materials';
import type { PageKind } from '../paper/palette';
import { cavePageFace } from '../paper/prints';
import { paperGrain } from '../paper/textures';

/** Matches the grain's own tiling on world-sized UVs. */
const GRAIN_PER_UNIT = 0.22;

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
  private readonly leafFront: Material;
  private readonly leafBackFace: Material;
  /** Leaves beyond the first, made the first time the book is riffled. */
  private readonly spares: { leaf: Mesh; geometry: PlaneGeometry }[] = [];
  /** The dark page under the leaf: the cave page, seen only where the leaf has lifted. */
  private readonly bed: Mesh;

  constructor(stock: PaperStock) {
    this.surface = sheet(stock, 'surface');
    this.cave = sheet(stock, 'cave');
    this.cave.position.y = -0.002;
    this.leafGeometry = new PlaneGeometry(LEAF_WIDTH, LEAF_DEPTH, COLUMNS, ROWS);
    // The leaf's UVs span it once (for the cave print on its back), so its front grain is
    // repeated to stay paper-sized.
    const grain = paperGrain().map.clone();
    grain.repeat.set(LEAF_WIDTH * GRAIN_PER_UNIT, LEAF_DEPTH * GRAIN_PER_UNIT);
    const front = stock.face('leaf', { face: grain });
    front.side = FrontSide;
    // The back of the leaf is the cave page's own printed paper, so the turn shows a real page.
    const caveFace = cavePageFace('cave-page');
    const back = stock.face('caveSheet', { face: caveFace });
    back.side = BackSide;
    this.leafFront = front;
    this.leafBackFace = back;
    this.leaf = this.makeLeaf(this.leafGeometry);
    this.leaf.visible = false;
    const bedGeometry = new PlaneGeometry(LEAF_WIDTH, LEAF_DEPTH);
    this.bed = new Mesh(bedGeometry, stock.face('caveSheet', { face: caveFace }));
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
    for (const spare of this.spares) spare.leaf.visible = false;
    this.bed.visible = false;
  }

  /**
   * The surface leaf over the cave page, `turned` from 0 (lying over the room) to 1 (turned over
   * to the left). The near corner leads and the leaf curls as it goes, like a page lifted by hand.
   */
  turn(room: Vector3, turned: number): void {
    this.showBed(room);
    this.leaf.visible = turned < 0.999;
    if (this.leaf.visible) poseLeaf(this.leafGeometry, room, turned, 0);
  }

  /**
   * Several leaves flicked over in a row: `turned[i]` is how far leaf `i` has gone. Over a bed of
   * the other page (`onBed`) a leaf lying still covers the room until its turn comes; without one
   * (the same page both ends) a leaf is only seen while it is moving.
   */
  riffle(room: Vector3, turned: readonly number[], onBed: boolean): void {
    if (onBed) this.showBed(room);
    else this.bed.visible = false;
    this.leafCount(turned.length);
    turned.forEach((amount, i) => {
      const geometry = i === 0 ? this.leafGeometry : this.spares[i - 1]!.geometry;
      const leaf = i === 0 ? this.leaf : this.spares[i - 1]!.leaf;
      leaf.visible = amount < 0.999 && (onBed || amount > 0.001);
      // The leaves that go first lie on top, so a lifting leaf never sinks into the ones beneath.
      if (leaf.visible) poseLeaf(geometry, room, amount, (turned.length - i) * 0.006);
    });
    for (const spare of this.spares.slice(Math.max(0, turned.length - 1)))
      spare.leaf.visible = false;
  }

  private showBed(room: Vector3): void {
    this.surface.visible = true;
    this.cave.visible = false;
    this.bed.visible = true;
    this.bed.position.set(room.x, 0.006, room.z - LEAF_FAR + LEAF_DEPTH / 2);
  }

  private makeLeaf(geometry: PlaneGeometry): Mesh {
    const leaf = new Mesh(geometry, this.leafFront);
    const back = new Mesh(geometry, this.leafBackFace);
    for (const side of [leaf, back]) {
      side.castShadow = true;
      side.receiveShadow = true;
      // Its vertices move every frame of a turn, so its stored bounds would cull it wrongly.
      side.frustumCulled = false;
    }
    leaf.add(back);
    return leaf;
  }

  private leafCount(count: number): void {
    while (this.spares.length < count - 1) {
      const geometry = new PlaneGeometry(LEAF_WIDTH, LEAF_DEPTH, COLUMNS, ROWS);
      const leaf = this.makeLeaf(geometry);
      leaf.visible = false;
      this.group.add(leaf);
      this.spares.push({ leaf, geometry });
    }
  }
}

/**
 * Bends a leaf's grid into `turned` (0 lying over the room, 1 turned over to the left). The near
 * corner leads and the leaf curls as it goes, like a page lifted by hand.
 */
function poseLeaf(geometry: PlaneGeometry, room: Vector3, turned: number, lift: number): void {
  const spineX = room.x - LEAF_WIDTH / 2;
  const position = geometry.getAttribute('position');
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
      position.setXYZ(index, spineX + x, y + 0.012 + 0.02 * p + lift, z);
    }
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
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
