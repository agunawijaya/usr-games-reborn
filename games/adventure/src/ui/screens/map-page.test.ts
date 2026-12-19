// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import type { RoomRecipe } from '../../rooms/recipe';
import { MapPage } from './map-page';

function recipe(
  location: number,
  title: string,
  region: string,
  x: number,
  y: number,
  level = 0,
): RoomRecipe {
  const page = region === 'surface' ? 'surface' : 'cave';
  return {
    location,
    title,
    region,
    page,
    shape: page === 'surface' ? 'open' : 'chamber',
    size: 'medium',
    features: [],
    map: { x, y, level },
  } as unknown as RoomRecipe;
}

// Locations 1 to 3 are linked by the travel table (building, valley, hill); 20 is a maze room.
const RECIPES = new Map<number, RoomRecipe>([
  [1, recipe(1, 'Road end', 'surface', 0, 0)],
  [2, recipe(2, 'Hill', 'surface', 1, 0)],
  [3, recipe(3, 'Building', 'surface', 0, 1)],
  [20, recipe(20, 'Twisty maze', 'maze-alike', 2, 2)],
  [30, recipe(30, 'Deep hall', 'upper-cave', 0, 0, 1)],
]);

function make() {
  const onLabel = vi.fn();
  const onClose = vi.fn();
  const page = new MapPage({ recipes: RECIPES, onLabel, onClose, reducedMotion: true });
  document.body.replaceChildren(page.element);
  return { page, onLabel, onClose };
}

const titles = (page: MapPage) =>
  [...page.element.querySelectorAll('.map-tab')].map((node) => node.textContent);

describe('MapPage', () => {
  it('draws only the visited rooms', () => {
    const { page } = make();
    page.render({ visited: [1, 2], current: 1, labels: {} });
    expect(titles(page).sort()).toEqual(['Hill', 'Road end']);
  });

  it('rings the current room and joins visited rooms the travel table connects', () => {
    const { page } = make();
    page.render({ visited: [1, 2, 3], current: 2, labels: {} });
    expect(page.element.querySelectorAll('.current-ring')).toHaveLength(1);
    expect(page.element.querySelector('.map-card.current')?.getAttribute('data-location')).toBe(
      '2',
    );
    expect(page.element.querySelectorAll('.pencil-line').length).toBeGreaterThan(0);
  });

  it('draws no line to a room that is not visited', () => {
    const { page } = make();
    page.render({ visited: [1], current: 1, labels: {} });
    expect(page.element.querySelectorAll('.pencil-line')).toHaveLength(0);
  });

  it('fogs maze rooms, with an editable label and no lines', () => {
    const { page, onLabel } = make();
    page.render({ visited: [1, 20], current: 20, labels: { 20: 'dead end?' } });
    const fog = page.element.querySelector('.map-card.foggy')!;
    expect(fog).not.toBeNull();
    expect(fog.querySelector('.map-tab')).toBeNull();
    const input = fog.querySelector<HTMLInputElement>('input')!;
    expect(input.value).toBe('dead end?');
    input.value = 'skeleton';
    input.dispatchEvent(new Event('input'));
    expect(onLabel).toHaveBeenCalledWith(20, 'skeleton');
    expect(page.element.querySelectorAll('.pencil-line')).toHaveLength(0);
  });

  it('switches level tabs and follows the current room level', () => {
    const { page } = make();
    page.render({ visited: [1, 30], current: 1, labels: {} });
    expect(titles(page)).toEqual(['Road end']);
    const tabs = page.element.querySelectorAll<HTMLButtonElement>('.map-level');
    expect(tabs).toHaveLength(2);
    tabs[1]!.click();
    expect(titles(page)).toEqual(['Deep hall']);
    page.render({ visited: [1, 30], current: 30, labels: {} });
    expect(titles(page)).toEqual(['Deep hall']);
  });

  it('toggles and closes on Escape', () => {
    const { page, onClose } = make();
    page.toggle();
    expect(page.isOpen).toBe(true);
    page.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(page.isOpen).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
    page.toggle();
    page.toggle();
    expect(page.isOpen).toBe(false);
  });
});
