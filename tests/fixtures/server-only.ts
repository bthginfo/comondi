import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** Import first: "server-only" is an empty module here, as it is on the Next.js server. */
const empty = pathToFileURL(path.resolve("node_modules/server-only/empty.js")).href;
registerHooks({
  resolve: (specifier, context, next) =>
    specifier === "server-only" ? { url: empty, shortCircuit: true } : next(specifier, context),
});
