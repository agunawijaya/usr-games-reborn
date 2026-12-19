/**
 * Before the book is built: can this browser draw it? The pop-up book needs WebGL 2. Where it is
 * missing (switched off, blocked for an old graphics driver, or a remote desktop without a GPU)
 * the reader gets a plain paper card that says so, never a blank page.
 */

export function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return canvas.getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

export interface Notice {
  title: string;
  body: string;
}

export const NO_WEBGL: Notice = {
  title: 'The book cannot open here',
  body:
    'Underfold draws its pages with WebGL, and this browser has it switched off or cannot use the ' +
    'graphics card. Turning on hardware acceleration in the browser settings usually fixes it; ' +
    'another browser may work too.',
};

export const BROKEN_START: Notice = {
  title: 'The book stuck shut',
  body: 'Something went wrong while the pages were being cut. Reloading usually opens it.',
};

/** Replaces whatever is in `host` with a centred paper card carrying the notice. */
export function showNotice(host: HTMLElement, notice: Notice): void {
  const card = document.createElement('div');
  card.className = 'book-notice';
  card.setAttribute('role', 'alert');
  const title = document.createElement('h1');
  title.textContent = notice.title;
  const body = document.createElement('p');
  body.textContent = notice.body;
  card.append(title, body);
  host.replaceChildren(card);
}
