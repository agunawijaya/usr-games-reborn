import * as THREE from 'three';

/**
 * A leather wing: an arm bone to the wrist, long finger bones fanning out, and a membrane between
 * them whose trailing edge sags into scallops between the fingers, so the wing reads as a blade
 * with a torn, living edge. Built for the left side (+x); `side` -1 mirrors it. The wing's root is
 * the shoulder; rotate the returned group's z to fold and beat it.
 */
export function leatherWing(
  span: number,
  side: 1 | -1,
  membrane: THREE.Material,
  bone: THREE.Material,
  fingers = 4,
): THREE.Group {
  const group = new THREE.Group();
  const wrist = new THREE.Vector3(side * span * 0.38, span * 0.22, span * 0.02);
  const tips: THREE.Vector3[] = [];
  for (let i = 0; i < fingers; i += 1) {
    const t = i / (fingers - 1);
    const angle = 0.55 - t * 1.6;
    const reach = span * (0.66 - t * 0.18);
    tips.push(
      new THREE.Vector3(
        wrist.x + side * Math.cos(angle) * reach,
        wrist.y + Math.sin(angle) * reach,
        wrist.z - t * span * 0.25,
      ),
    );
  }
  const body = new THREE.Vector3(0, -span * 0.12, -span * 0.32);
  // Membrane: fan triangles from the wrist, with each gap between finger tips bowed inwards.
  const positions: number[] = [];
  const edge: THREE.Vector3[] = [tips[0]!];
  for (let i = 0; i < tips.length; i += 1) {
    const a = tips[i]!;
    const b = i + 1 < tips.length ? tips[i + 1]! : body;
    for (let k = 1; k <= 6; k += 1) {
      const t = k / 6;
      const p = a
        .clone()
        .lerp(b, t)
        .lerp(wrist, Math.sin(t * Math.PI) * 0.22);
      edge.push(p);
    }
  }
  edge.unshift(new THREE.Vector3(0, 0, 0));
  for (let i = 1; i < edge.length - 1; i += 1)
    positions.push(...wrist.toArray(), ...edge[i]!.toArray(), ...edge[i + 1]!.toArray());
  positions.push(0, 0, 0, ...wrist.toArray(), ...edge[1]!.toArray());
  positions.push(0, 0, 0, ...edge[edge.length - 1]!.toArray(), ...wrist.toArray());
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  sheet.computeVertexNormals();
  const skin = new THREE.Mesh(sheet, membrane);
  skin.castShadow = true;
  group.add(skin);
  // Bones: forearm to the wrist, then each finger, tapering to a hooked claw at the leading tip.
  const rod = (from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number) => {
    const length = from.distanceTo(to);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(r1, r0, length, 6).translate(0, length / 2, 0),
      bone,
    );
    mesh.position.copy(from);
    mesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      to.clone().sub(from).normalize(),
    );
    mesh.castShadow = true;
    group.add(mesh);
  };
  rod(new THREE.Vector3(), wrist, span * 0.035, span * 0.025);
  tips.forEach((tip, i) => rod(wrist, tip, span * 0.02, span * (i === 0 ? 0.012 : 0.006)));
  const claw = new THREE.Mesh(new THREE.ConeGeometry(span * 0.022, span * 0.09, 6), bone);
  claw.position.copy(wrist).add(new THREE.Vector3(side * span * 0.02, span * 0.05, 0));
  claw.rotation.z = side * -0.6;
  group.add(claw);
  return group;
}
