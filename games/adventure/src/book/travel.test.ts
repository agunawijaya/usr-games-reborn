import { Group, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PopUp } from '../paper/hinge';
import { CameraRig, framing } from '../stage/camera';
import type { RoomScene } from '../scenes/room';
import { heading, nudgeAct, restingFraming, type PlacedRoom } from './travel';

/**
 * Owner fix 7: a direction that leads nowhere gives the original's message (the engine's job)
 * and a small nudge-and-bounce of the eye, with no new page and no change of room.
 */

function room(): PlacedRoom {
  const scene: RoomScene = {
    id: 'test-room',
    page: 'cave',
    title: 'A room',
    lines: [],
    group: new Group(),
    popup: new PopUp(),
    framing: framing(new Vector3(0, 5, 12), new Vector3(0, 2, -2)),
    spots: {},
  };
  return { scene, origin: new Vector3(10, 0, 0) };
}

describe('a blocked direction', () => {
  it('leans the eye towards the way tried, then returns it exactly', () => {
    const placed = room();
    const rig = new CameraRig(new PerspectiveCamera());
    const rest = restingFraming(placed);
    rig.current = rest;
    const act = nudgeAct({ rig }, placed, 'west', false);
    act.update(act.length * 0.3);
    const lean = rig.current.eye.clone().sub(rest.eye);
    expect(lean.x).toBeLessThan(-0.1);
    expect(Math.abs(lean.z)).toBeLessThan(1e-9);
    act.update(act.length);
    act.finish?.();
    expect(rig.current.eye.distanceTo(rest.eye)).toBeLessThan(1e-9);
    expect(rig.current.look.distanceTo(rest.look)).toBeLessThan(1e-9);
  });

  it('turns no page and changes no room', () => {
    const placed = room();
    const rig = new CameraRig(new PerspectiveCamera());
    const visibleBefore = placed.scene.group.visible;
    const act = nudgeAct({ rig }, placed, 'up', false);
    for (let t = 0; t <= act.length; t += act.length / 10) act.update(t);
    act.finish?.();
    // The act is given only the camera: it has no way to show a page or another room.
    expect(placed.scene.group.visible).toBe(visibleBefore);
    expect(act.length).toBeLessThan(0.75);
  });

  it('keeps the eye still under reduced motion', () => {
    const placed = room();
    const rig = new CameraRig(new PerspectiveCamera());
    const act = nudgeAct({ rig }, placed, 'north', true);
    expect(act.length).toBe(0);
    act.update(0);
    expect(rig.current.eye.distanceTo(restingFraming(placed).eye)).toBeLessThan(1e-9);
  });

  it('reads the original short forms of the compass', () => {
    expect(heading('n').z).toBe(-1);
    expect(heading('u').y).toBe(1);
    expect(heading('crawl').z).toBe(-1);
  });
});
