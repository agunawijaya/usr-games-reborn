import { DIALECTS, type Dialect } from '../engine/latin/pigout';
import { CALM_PROMPTS, type DrillPace } from '../engine/drill/drill';
import { SUSPECTS } from '../engine/gossip/cast';
import type { ObjectId, SuspectId } from '../engine/gossip/types';

/**
 * The album: one page per mystery you have heard (a missing thing and its culprit, best score
 * kept), and one sticker per dialect, earned by a perfect Calm round in it.
 */

export interface AlbumStory {
  /** `mysteryKey`: the missing thing and the culprit. */
  key: string;
  title: string;
  object: ObjectId;
  culprit: SuspectId;
  /** The day it was heard, `YYYY-MM-DD`. */
  date: string;
  right: number;
  of: number;
  daily: boolean;
}

export interface Sticker {
  /** The most answers right in one Calm round in this dialect. */
  right: number;
  perfect: boolean;
}

export type Stickers = Record<Dialect, Sticker>;

export interface Album {
  stories: AlbumStory[];
  stickers: Stickers;
}

const OBJECT_IDS: readonly string[] = ['boots', 'hat', 'bucket', 'scarf'];
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

const count = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;

export function emptyStickers(): Stickers {
  return {
    berkeley: { right: 0, perfect: false },
    yay: { right: 0, perfect: false },
    hay: { right: 0, perfect: false },
  };
}

export function emptyAlbum(): Album {
  return { stories: [], stickers: emptyStickers() };
}

export function isAlbumStory(value: unknown): value is AlbumStory {
  if (typeof value !== 'object' || value === null) return false;
  const story = value as Partial<AlbumStory>;
  return (
    typeof story.key === 'string' &&
    typeof story.title === 'string' &&
    typeof story.object === 'string' &&
    OBJECT_IDS.includes(story.object) &&
    SUSPECTS.some((s) => s.id === story.culprit) &&
    typeof story.date === 'string' &&
    DATE_KEY.test(story.date) &&
    typeof story.right === 'number' &&
    typeof story.of === 'number' &&
    typeof story.daily === 'boolean'
  );
}

/** Whether `candidate` should replace `kept` for the same mystery: better score, then later day. */
function beats(candidate: AlbumStory, kept: AlbumStory): boolean {
  if (candidate.right !== kept.right) return candidate.right > kept.right;
  return candidate.date >= kept.date;
}

/** At most one story per key, newest day first (a tie keeps the order it was added in). */
function tidy(stories: readonly AlbumStory[]): AlbumStory[] {
  const best = new Map<string, AlbumStory>();
  for (const story of stories) {
    const kept = best.get(story.key);
    if (!kept || beats(story, kept)) best.set(story.key, story);
  }
  return [...best.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function addStory(album: Album, story: AlbumStory): Album {
  return { ...album, stories: tidy([story, ...album.stories]) };
}

/** A Calm round of Decode or Encode: a perfect one earns the dialect's sticker. */
export function addSticker(
  album: Album,
  round: { dialect: Dialect; pace: DrillPace; prompts: number; right: number },
): Album {
  if (round.pace !== 'calm' || round.prompts !== CALM_PROMPTS) return album;
  const current = album.stickers[round.dialect];
  const right = Math.min(CALM_PROMPTS, Math.max(current.right, round.right));
  return {
    ...album,
    stickers: {
      ...album.stickers,
      [round.dialect]: { right, perfect: current.perfect || round.right >= CALM_PROMPTS },
    },
  };
}

export function stickersFrom(value: unknown): Stickers {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Partial<
    Record<Dialect, Partial<Sticker>>
  >;
  const stickers = emptyStickers();
  for (const dialect of DIALECTS) {
    const right = Math.min(CALM_PROMPTS, count(raw[dialect]?.right));
    stickers[dialect] = {
      right,
      perfect: raw[dialect]?.perfect === true && right === CALM_PROMPTS,
    };
  }
  return stickers;
}

/** Repairs whatever was saved; a corrupt save gives an empty album. */
export function albumFrom(value: unknown): Album {
  if (typeof value !== 'object' || value === null) return emptyAlbum();
  const raw = value as Partial<Album>;
  const stories = Array.isArray(raw.stories) ? raw.stories.filter(isAlbumStory) : [];
  return {
    stories: tidy(
      stories.map((s) => ({ ...s, right: count(s.right), of: Math.max(1, count(s.of)) })),
    ),
    stickers: stickersFrom(raw.stickers),
  };
}
