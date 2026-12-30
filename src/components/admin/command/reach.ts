/**
 * The last step of a command: the area is open, now its field gets the cursor or its button is pressed. An area may
 * still be on its way, so this waits a moment for the place. Whoever goes on by hand meanwhile keeps the focus.
 */
const PATIENCE = 6000;

function whenThere(find: () => HTMLElement | null | undefined, run: (element: HTMLElement) => void) {
  const start = performance.now();
  let stopped = false;
  const stop = () => {
    stopped = true;
    window.removeEventListener("keydown", stop, true);
    window.removeEventListener("pointerdown", stop, true);
  };
  const look = () => {
    if (stopped) return;
    const element = document.querySelector("dialog:modal") ? null : find();
    if (element && element.getClientRects().length) {
      stop();
      run(element);
    } else if (performance.now() - start < PATIENCE) requestAnimationFrame(look);
    else stop();
  };
  // The key or the click that chose the command is over with the next frame.
  requestAnimationFrame(() => {
    window.addEventListener("keydown", stop, true);
    window.addEventListener("pointerdown", stop, true);
    look();
  });
}

const main = () => document.getElementById("cms-main");
const CONTROL = "input:not([type=hidden]), select, textarea, button";

/** Puts the cursor into a field of the settings: by its `data-setting`, or by the label as it is on the screen. */
export function reachField({ id, label }: { id: string; label: string }) {
  whenThere(
    () => {
      const place = main()?.querySelector<HTMLElement>(`[data-setting="${CSS.escape(id)}"]`);
      if (place) return place.matches(CONTROL) ? place : (place.querySelector<HTMLElement>(CONTROL) ?? place);
      for (const name of main()?.querySelectorAll<HTMLElement>(".cms-label") ?? []) {
        if (name.textContent?.trim() !== label) continue;
        const control = name.closest(".cms-field, .cms-toggle-row")?.querySelector<HTMLElement>(CONTROL);
        if (control) return control;
      }
    },
    control => {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      control.scrollIntoView({ block: "center", behavior: calm ? "instant" : "smooth" });
      control.focus({ preventScroll: true });
      if (control instanceof HTMLInputElement && /^(text|tel|email|url|search|)$/.test(control.type)) {
        const end = control.value.length;
        // Fields of the type e-mail know no position of the cursor.
        if (control.type !== "email") control.setSelectionRange(end, end);
      }
      const place = control.closest<HTMLElement>(".cms-field, .cms-toggle-row, [data-setting]");
      if (!place) return;
      place.dataset.reached = "";
      window.setTimeout(() => delete place.dataset.reached, 1800);
    },
  );
}

/** Presses the button that opens a dialog or begins something new. */
export function reachButton(selector: string) {
  whenThere(
    () => main()?.querySelector<HTMLElement>(selector),
    button => {
      button.focus({ preventScroll: true });
      button.click();
    },
  );
}

/** After a command that only opened a view, the keyboard goes on inside it. */
export function reachView() {
  requestAnimationFrame(() => {
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest(".cms-command-line, .cms-dock")) return;
    main()?.focus({ preventScroll: true });
  });
}
