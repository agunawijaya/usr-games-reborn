import { MeshStandardMaterial, type Material, type Mesh, type Object3D } from 'three';
import type { PaperStock } from '../paper/materials';

/**
 * Takes pieces off the page for good (a forgotten room, a dwarf gone) and frees what they held
 * on the graphics card. A long journey visits sixty-odd rooms; kept, they grew the page by about
 * two megabytes each (owner item 30, numbers in NOTES.md). A room the reader comes back to is
 * built again from the same seed, so it looks just as it did.
 *
 * The things' cutouts are not the room's: they move from room to room with the reader and are
 * left whole for the things layer to stand somewhere else.
 */
export function freePieces(group: Object3D, stock: PaperStock): void {
  group.removeFromParent();
  const geometries = new Set<{ dispose(): void }>();
  const materials = new Set<Material>();
  const collect = (node: Object3D): void => {
    if (/^thing-\d+$/.test(node.name)) return;
    const drawn = node as Partial<Mesh>;
    if (drawn.geometry) geometries.add(drawn.geometry);
    const material = drawn.material;
    if (material)
      for (const each of Array.isArray(material) ? material : [material]) materials.add(each);
    for (const child of node.children) collect(child);
  };
  collect(group);
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) {
    if (material instanceof MeshStandardMaterial) stock.release(material);
    else material.dispose();
  }
}
