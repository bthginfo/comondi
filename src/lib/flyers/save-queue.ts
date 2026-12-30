// Saves of one design run one after another: each start reads the newest state and the revision the previous save left.

/**
 * Waits until no save is under way and then starts this one. Several callers can wait for the same save (autosave,
 * Ctrl+S, leaving the editor): every one checks again after waking up, so two of them never send the same revision.
 */
export async function serialized<T>(running: { current: Promise<T> | null }, start: () => Promise<T>): Promise<T> {
  while (running.current) await running.current.catch(() => undefined);
  const run = start();
  running.current = run;
  try {
    return await run;
  } finally {
    running.current = null;
  }
}
