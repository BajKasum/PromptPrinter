import { createApi } from "../../cli/src/api.mjs";
import { configDir, serverUrl } from "../../cli/src/config.mjs";
import { createAuth, createSessionStore } from "../../cli/src/session.mjs";

/**
 * Server, session and requests, all from the terminal app (the build copies its modules into the package). One sign-in serves both:
 * they read the same file under the same lock, and it holds a token for the server that issued it only.
 *
 * `serverSetting` is the extension's own setting. It wins over PROMPTPRINTER_URL, because an editor started from a menu has no such variable.
 */
export function connect({ serverSetting, lang, version, env = process.env, fetch = globalThis.fetch }) {
  const server = serverUrl({ PROMPTPRINTER_URL: serverSetting?.trim() || env.PROMPTPRINTER_URL });
  const api = createApi({
    server,
    version,
    lang,
    // The account's security log should show the editor and not the terminal app.
    fetch: (url, init) => fetch(url, { ...init, headers: { ...init.headers, "user-agent": `promptprinter-vscode/${version}` } }),
  });
  const store = createSessionStore({ dir: configDir(env), server });
  return { server, api, store, auth: createAuth({ store, api }) };
}
