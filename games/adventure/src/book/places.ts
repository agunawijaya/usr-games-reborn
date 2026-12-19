import { Group, type Object3D } from 'three';
import type { RoomScene } from '../scenes/room';

/**
 * Places for things in a scene that did not name its own: a little fan of anchors round each of
 * its drop spots (which know the height of the floor there), or on the floor in front of the
 * reader. Things are shown at the picture book's generous scale.
 */
export function defaultPlaces(scene: RoomScene): Record<string, Object3D> {
  const centres = Object.values(scene.spots).map((spot) => spot.at.clone());
  if (centres.length === 0) {
    const ahead = scene.framing.look.clone().sub(scene.framing.eye).setY(0).normalize();
    centres.push(scene.framing.eye.clone().setY(0).addScaledVector(ahead, 7));
  }
  const places: Record<string, Object3D> = {};
  const fan: [number, number][] = [
    [0, 0],
    [-1.4, 0.5],
    [1.4, 0.4],
    [-0.7, -1.1],
    [0.8, -1.2],
  ];
  centres.forEach((centre, c) => {
    fan.forEach(([dx, dz], i) => {
      const anchor = new Group();
      anchor.name = `floor-${c}-${i}`;
      anchor.position.set(centre.x + dx, centre.y + 0.02, centre.z + dz);
      anchor.scale.setScalar(1.45);
      scene.group.add(anchor);
      places[anchor.name] = anchor;
    });
  });
  return places;
}
