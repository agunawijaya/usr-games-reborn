import { definePackages } from '@usr-games/kit';

/** The twelve packages the owner approved (§3.10). Phase C wires the rest into play. */
export const PACKAGES = definePackages('phantasia', [
  { id: 'first-steps', title: 'First steps', description: 'Win your first fight.', tier: 'core' },
  { id: 'mapmaker', title: 'Mapmaker', description: 'Walk three of the rings.', tier: 'core' },
  {
    id: 'crowned',
    title: 'Crowned',
    description: 'Take the throne on the Throne Hill.',
    tier: 'core',
  },
  {
    id: 'good-name',
    title: 'Good name',
    description: 'Help five travellers on the road.',
    tier: 'core',
  },
  {
    id: 'sharp-wits',
    title: 'Sharp wits',
    description: 'Win three battles of wits.',
    tier: 'core',
  },
  { id: 'quest-complete', title: 'Quest complete', description: 'Finish a quest.', tier: 'core' },
  {
    id: 'circle-seat',
    title: 'Circle seat',
    description: 'Take a seat in the Circle of Sages.',
    tier: 'extra',
  },
  {
    id: 'every-road',
    title: 'Every road',
    description: 'Set out once as each of the six classes.',
    tier: 'extra',
  },
  {
    id: 'generous-ruler',
    title: 'Generous ruler',
    description: 'Win three rivals over with gifts.',
    tier: 'extra',
  },
  {
    id: 'back-from-the-edge',
    title: 'Back from the edge',
    description: 'Stand at the boundary stones, and turn back.',
    tier: 'extra',
  },
  {
    id: 'grail-finder',
    title: 'Grail finder',
    description: 'Become the Lightbearer.',
    tier: 'rare',
  },
  {
    id: 'beyond-the-mist',
    title: 'Beyond the mist',
    description: 'Cross into the mist and last ten days.',
    tier: 'rare',
  },
]);
