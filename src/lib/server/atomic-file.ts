import { randomUUID } from "node:crypto";
import { readFile, rename, stat, unlink, writeFile } from "node:fs/promises";

type FileOperations = { rename: typeof rename; unlink: typeof unlink; wait: (milliseconds: number) => Promise<void> };
const operations: FileOperations = {
  rename,
  unlink,
  wait: milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds)),
};
const transient = new Set(["EACCES", "EPERM", "EBUSY"]);

/** Keep the committed file intact while Windows briefly locks an atomic rename. */
export async function replaceLocalFile(temporary: string, destination: string, io: FileOperations = operations) {
  let committed = false;
  try {
    for (let attempt = 0; ; attempt++) {
      try {
        await io.rename(temporary, destination);
        committed = true;
        return;
      } catch (error) {
        if (attempt >= 4 || !transient.has((error as NodeJS.ErrnoException).code ?? "")) throw error;
        await io.wait(25 * 2 ** attempt);
      }
    }
  } finally {
    if (!committed) await io.unlink(temporary).catch(() => undefined);
  }
}

const lockWait = 20;
const lockStale = 10_000;

const fileAge = (file: string) =>
  stat(file).then(
    info => Date.now() - info.mtimeMs,
    () => 0,
  );

/** One waiting process at a time looks again and removes the lock, so nobody removes the fresh lock of a faster one. */
async function removeStale(lock: string, staleMs: number) {
  const guard = lock + ".takeover";
  try {
    await writeFile(guard, "", { flag: "wx", mode: 0o600 });
  } catch {
    if ((await fileAge(guard)) > staleMs) await unlink(guard).catch(() => undefined);
    await operations.wait(lockWait);
    return;
  }
  try {
    if ((await fileAge(lock)) > staleMs) await unlink(lock).catch(() => undefined);
  } finally {
    await unlink(guard).catch(() => undefined);
  }
}

/**
 * Runs `action` while holding `<file>.lock`, so that several processes (dev server, build workers, scripts) never
 * overwrite each other's read-modify-write of the same local file. Holders need milliseconds; a lock left behind by a
 * killed process is taken over after `staleMs`.
 */
export async function withFileLock<T>(file: string, action: () => Promise<T>, staleMs = lockStale): Promise<T> {
  const lock = file + ".lock";
  const owner = randomUUID();
  const deadline = Date.now() + staleMs * 3;
  for (;;) {
    try {
      await writeFile(lock, owner, { flag: "wx", mode: 0o600 });
      break;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? "";
      // Windows reports a lock that is just being removed as a permission error.
      const busy = code === "EEXIST" || (process.platform === "win32" && transient.has(code));
      if (!busy || Date.now() > deadline) throw error;
      if ((await fileAge(lock)) > staleMs) await removeStale(lock, staleMs);
      else await operations.wait(lockWait / 2 + Math.random() * lockWait);
    }
  }
  try {
    return await action();
  } finally {
    if ((await readFile(lock, "utf8").catch(() => "")) === owner) await unlink(lock).catch(() => undefined);
  }
}
