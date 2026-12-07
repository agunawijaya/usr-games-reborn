import { parseBank, type Subject } from '../bank.ts';
import { directionsFor, type Direction } from '../directions.ts';

export const TINY_BANK = `# a small bank for tests
@id tiny
@title Tiny Europe
@shelf Capitals
@categories Country : Capital : Code
@kind Code flag
@pair Country > Capital
@asof 2026-12-05
@quip One.
@quip Two.
@quip Three.

Austria : Vienna|Wien : at   # k
Belgium : Brussels|Brussel : be   # k
Czechia : Prague|Praha : cz   # k
Denmark : Copenhagen : dk   # k
Estonia : Tallinn : ee   # k
Niger : Niamey : ne   # k
Nigeria : Abuja : ng   # k
Samoa : Apia : ws   # k
Samos : Pythagoreio : sm   # k
`;

export function tinySubject(text: string = TINY_BANK): Subject {
  const { subject, problems } = parseBank(text, 'tiny.txt');
  const errors = problems.filter((problem) => problem.severity === 'error');
  if (!subject || errors.length > 0)
    throw new Error(`fixture bank is broken: ${JSON.stringify(errors)}`);
  return subject;
}

export function findDirection(subject: Subject, ask: string, answer: string): Direction {
  const found = directionsFor(subject).find(
    (direction) => direction.ask.label === ask && direction.answer.label === answer,
  );
  if (!found) throw new Error(`no direction ${ask} > ${answer}`);
  return found;
}
