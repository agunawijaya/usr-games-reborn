import './fonts';
import { mountGame } from './game-host';

/**
 * The book on its own page: it mounts `src/index.ts` through a stand-in for the Hall's context
 * (see `game-host.ts` for the query options). The faces are the Hall's own, borrowed in `fonts`.
 */

const stand = document.getElementById('app')!;
const host = document.createElement('div');
host.style.cssText = 'position:fixed;inset:0';
stand.replaceWith(host);
mountGame(host);
