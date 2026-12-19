/**
 * The element that carries a book's look (`data-look`) and the reader's text size: the book's own
 * root, never the page's <html>, so inside the Hall the book's tokens stay in the book. Given an
 * element inside a book, it is that book's root (the Hall may show several attract books at once).
 */
export function lookRoot(inside?: Element | null): HTMLElement {
  return (
    inside?.closest<HTMLElement>('.uf-root') ??
    document.querySelector<HTMLElement>('.uf-root') ??
    document.documentElement
  );
}
