import { fontsReady } from './fonts';
import { stageScene } from './scenes';

/**
 * The workbench. `?game` mounts the whole game in a stand-in Hall (see game-host.ts).
 * `?scene=<name>&look=night|day` stages one moment with the real renderer and interface for the
 * hero frames; `&still` renders a settled frame and stops, for screenshots. `?demo` and `?poster`
 * show the Hall's attract mode and poster (see showpiece-host.ts).
 */
type Ready = { __ready?: boolean };
const params = new URLSearchParams(location.search);

void fontsReady()
  .then(() =>
    params.has('game')
      ? import('./game-host').then(({ mountGame }) => mountGame(document.getElementById('stage')!))
      : params.has('demo') || params.has('poster')
        ? import('./showpiece-host').then(({ mountShowpiece }) =>
            mountShowpiece(document.getElementById('stage')!, params),
          )
        : stageScene(document.getElementById('stage')!, params),
  )
  .then(() =>
    requestAnimationFrame(() => requestAnimationFrame(() => ((window as Ready).__ready = true))),
  );
