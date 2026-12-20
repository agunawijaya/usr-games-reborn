/// <reference lib="webworker" />
import { answer } from './coach-brain';
import type { ToCoach } from './wire';

/** The Coach's worker: every long think happens here, never on the page's main thread. */
self.onmessage = (event: MessageEvent<ToCoach>) => {
  self.postMessage(answer(event.data));
};
