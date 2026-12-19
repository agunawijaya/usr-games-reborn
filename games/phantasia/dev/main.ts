import './fonts';
import { mountGame } from './game-host';

/** The game on its own page, as the Hall will run it. `game-host.ts` lists the URL switches. */
mountGame(document.getElementById('game')!);
Object.assign(window, { __ready: true });
