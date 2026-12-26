import * as biomes from './textures/biomes';
import * as cellar from './textures/cellar';
import * as cloth from './textures/cloth';
import { paintBand, type Band, type PaintedSurface, type Painting } from './textures/painting';
import { sculptBody, type Body, type BodySpec } from './sculpt/body';

/**
 * The slow jobs of making a scene, described by plain data so that a worker can be handed one.
 * Everything imported here ends up in the worker's bundle too, so none of it may use three.js.
 */
const { paintStrands, ...cellarPaintings } = cellar;
const PAINTINGS = { ...cellarPaintings, ...biomes, ...cloth };

export type PaintingName = keyof typeof PAINTINGS;

export interface SurfaceJob<N extends PaintingName = PaintingName> {
  kind: 'surface';
  name: N;
  args: Parameters<(typeof PAINTINGS)[N]>;
  band: Band;
}

export type Job =
  | SurfaceJob
  | { kind: 'strands'; density: number; size: number }
  | { kind: 'body'; spec: BodySpec };

export interface JobResults {
  surface: PaintedSurface;
  strands: Uint8Array<ArrayBuffer>;
  body: Body;
}

export type JobResult = JobResults[Job['kind']];

/** Carries out a job in small steps, so that it can also be done in between a page's frames. */
export function carryOut(job: Job): Generator<void, JobResult, void> {
  switch (job.kind) {
    case 'surface': {
      const recipe = PAINTINGS[job.name] as (...args: unknown[]) => Painting;
      return paintBand(recipe(...job.args), job.band);
    }
    case 'strands':
      return paintStrands(job.density, job.size);
    case 'body':
      return sculptBody(job.spec);
  }
}
