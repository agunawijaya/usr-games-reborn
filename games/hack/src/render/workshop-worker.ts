/// <reference lib="webworker" />
import { carryOut, type Job, type JobResult } from './jobs';

/** One helper of the workshop: does a job off the page's thread and hands over the result. */
self.onmessage = ({ data: job }: MessageEvent<Job>) => {
  const steps = carryOut(job);
  let step = steps.next();
  while (!step.done) step = steps.next();
  self.postMessage(step.value, buffersOf(step.value));
};

/** Handed over, not copied: a large texture is four megabytes. */
function buffersOf(result: JobResult): ArrayBuffer[] {
  const arrays: ArrayBufferView<ArrayBuffer>[] = ArrayBuffer.isView(result)
    ? [result]
    : Object.values(result);
  return arrays.map((array) => array.buffer);
}
