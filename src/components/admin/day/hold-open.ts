/**
 * An empty line on the card stands open only while somebody writes beside it. The mouse leaves the field between
 * pressing and releasing: the line would close, the button under the pointer move away and the click hit nothing. So
 * whatever is open when the pointer goes down keeps its height (`data-held`) until the click has arrived.
 */
export function holdOpen(root: HTMLElement, open: string) {
  const page = root.ownerDocument;
  const held = new Set<Element>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const release = () => {
    clearTimeout(timer);
    for (const line of held) line.removeAttribute("data-held");
    held.clear();
  };
  const press = () => {
    clearTimeout(timer);
    for (const line of root.querySelectorAll(open)) {
      line.setAttribute("data-held", "");
      held.add(line);
    }
  };
  // Not every press becomes a click (right button, marked text), and a finger reports its click a little later.
  const lift = () => {
    clearTimeout(timer);
    timer = setTimeout(release, 500);
  };
  const steps = [
    ["pointerdown", press],
    ["pointerup", lift],
    ["pointercancel", release],
    ["click", release],
  ] as const;
  for (const [name, step] of steps) page.addEventListener(name, step, { capture: true });
  return () => {
    release();
    for (const [name, step] of steps) page.removeEventListener(name, step, { capture: true });
  };
}
