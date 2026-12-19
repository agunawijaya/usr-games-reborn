import { describe, expect, it } from 'vitest';
import { Group } from 'three';
import { createRng } from '@usr-games/kit';
import { PaperStock } from '../paper/materials';
import { ThingsLayer } from './things';

const LAMP = { object: 2, state: 0 };

function room() {
  const places = { 'floor-a': new Group(), 'floor-b': new Group() };
  for (const [name, place] of Object.entries(places)) place.name = name;
  return places;
}

describe('the things layer', () => {
  it('keeps a thing that is put down again before it finished folding away', () => {
    const layer = new ThingsLayer(new PaperStock(), createRng('things'));
    const places = room();
    layer.show('room', places, [LAMP], new Set(), 1);
    layer.update(2, false);
    // Taken, then dropped again a moment later, while its fold-away is still running.
    layer.show('room', places, [], new Set(), 2.0);
    layer.show('room', places, [LAMP], new Set([2]), 2.1);
    layer.update(3, false);
    const lamp = Object.values(places).flatMap((place) => place.children);
    expect(lamp.map((piece) => piece.name)).toEqual(['thing-2']);
  });

  it('takes a thing off the page once its fold-away has finished', () => {
    const layer = new ThingsLayer(new PaperStock(), createRng('things'));
    const places = room();
    layer.show('room', places, [LAMP], new Set(), 1);
    layer.update(2, false);
    layer.show('room', places, [], new Set(), 2.0);
    layer.update(3, false);
    expect(Object.values(places).flatMap((place) => place.children)).toHaveLength(0);
  });
});
