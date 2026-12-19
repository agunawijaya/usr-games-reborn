import type { Action, Outcome, SagaState } from '../engine/types';

/**
 * Estimated real seconds a newcomer spends on each kind of action, so a simulated saga can be
 * measured in minutes of play instead of in engine steps. The numbers are a considered guess at
 * a first-time player's pace: reading a screen, moving the pointer, watching the picture settle.
 */
export const SECONDS = {
  /** Making a hero and reading the short tutorial. */
  begin: 120,
  walkInScene: 12,
  /** Walking to the edge and watching the cloud rise over the next scene. */
  crossToNextCell: 20,
  journeyStart: 15,
  journeyPerCell: 4,
  card: 6,
  perFoeAction: 4,
  wits: 12,
  tradingPost: 40,
  eventOrChoice: 15,
  waymarker: 8,
  rest: 6,
  /** Pressing the button, the creature walking in, a glance at its danger band. */
  seekFight: 5,
  /** A refused click costs a moment of confusion, not nothing. */
  refused: 2,
} as const;

/** The travel animation shows a few legs and then cuts to the arrival, however long the road. */
const JOURNEY_SHOWN_LEGS = 6;

function legsOf(outcome: Outcome): number {
  const trip = outcome.happenings.find((happening) => happening.kind === 'journeyed');
  return trip && trip.kind === 'journeyed' ? trip.legs : 0;
}

function count(outcome: Outcome, kind: string): number {
  return outcome.happenings.filter((happening) => happening.kind === kind).length;
}

/** What one action cost the player, given the state it was played in and what it caused. */
export function secondsFor(action: Action, before: SagaState, outcome: Outcome): number {
  if (count(outcome, 'refused') > 0) return SECONDS.refused;
  const foeActions = count(outcome, 'foe-acted') * SECONDS.perFoeAction;
  switch (action.kind) {
    case 'walk':
      return SECONDS.walkInScene;
    case 'cross':
      return SECONDS.crossToNextCell;
    case 'journey':
      return (
        SECONDS.journeyStart +
        SECONDS.journeyPerCell * Math.min(legsOf(outcome), JOURNEY_SHOWN_LEGS)
      );
    case 'rest':
      return SECONDS.rest;
    case 'card':
      return SECONDS.card + foeActions;
    case 'wits-answer':
      return SECONDS.wits + foeActions;
    case 'visit':
      return action.landmark === 'trading-post'
        ? SECONDS.tradingPost
        : action.landmark === 'waymarker'
          ? SECONDS.waymarker
          : 0;
    case 'choose':
      return before.pending?.kind === 'trading-post' ? 0 : SECONDS.eventOrChoice;
    case 'meet':
    case 'after-duel':
    case 'power':
    case 'touch-grail':
    case 'cloak':
    case 'teleport':
      return SECONDS.eventOrChoice;
    case 'seek-fight':
      return SECONDS.seekFight;
    case 'ruler-word':
    case 'gentle-start':
    case 'engage':
    case 'leave':
      return 0;
  }
}

/**
 * A steady player has the screens by heart: the same actions take this share of a newcomer's
 * seconds. The long-saga report uses it; the first-saga report does not.
 */
export const EXPERIENCED_SHARE = 0.8;
