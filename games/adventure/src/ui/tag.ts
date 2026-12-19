/**
 * The paper tag that opens where the reader clicks a thing in the picture: its name and the
 * verbs that make sense for it. Choosing one types the command, exactly as the chips do.
 */
export class ThingTag {
  readonly element = document.createElement('div');

  constructor(private readonly onCommand: (line: string) => void) {
    this.element.className = 'thing-tag';
    this.element.setAttribute('role', 'dialog');
    this.element.hidden = true;
    this.element.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') this.hide();
    });
  }

  show(name: string, verbs: readonly string[], x: number, y: number): void {
    const title = document.createElement('p');
    title.className = 'thing-tag-name';
    title.textContent = name;
    const buttons = verbs.map((verb) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'chip';
      button.textContent = verb;
      button.addEventListener('click', () => {
        this.hide();
        this.onCommand(`${verb} ${name}`);
      });
      return button;
    });
    this.element.replaceChildren(title, ...buttons);
    this.element.setAttribute('aria-label', name);
    this.element.style.left = `${x}px`;
    this.element.style.top = `${y}px`;
    this.element.hidden = false;
    buttons[0]?.focus({ preventScroll: true });
  }

  hide(): void {
    this.element.hidden = true;
  }
}
