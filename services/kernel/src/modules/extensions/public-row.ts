/**
 * An installed extension as the HTTP API returns it: the stored row without
 * the secrets its settings hold.
 *
 * `settings_json` is where extensions keep tunnel tokens and API keys. The
 * list used to return it verbatim, twice (raw and parsed), to any dashboard
 * session. Nothing in the dashboard needs the values: each extension reads
 * and writes its own settings through its own routes.
 */
import { jsonObject } from "../../core/helpers.js";
import type { InstalledExtension } from "./types.js";

export const MASK = "***";

/** Setting names that hold a secret, in any casing: apiKey, tunnel_token, ACCESS_KEY… */
const SECRET_NAME =
  /token|secret|passw(or)?d|passphrase|credential|cookie|bearer|private|(api|access|auth|signing|encryption|client|session)[_-]?key|webhook[_-]?url|dsn|connection[_-]?string|^(key|pat|pin|auth)$/i;

function maskIn(value: unknown, declared: ReadonlySet<string>): unknown {
  if (Array.isArray(value)) return value.map((v) => maskIn(v, declared));
  if (!value || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    const secret = declared.has(k) || SECRET_NAME.test(k);
    // Numbers and flags are limits and switches (`max_tokens`, `token_set`).
    out[k] = secret && v !== null && v !== "" && typeof v !== "number" && typeof v !== "boolean" ? MASK : maskIn(v, declared);
  }
  return out;
}

/** The settings with every secret replaced, by name or because the manifest declares the field `secret`. */
export function publicSettings(row: Pick<InstalledExtension, "settings_json" | "manifest_json">): Record<string, unknown> {
  const fields = jsonObject<{ settings?: { fields?: Array<{ key?: string; type?: string }> } }>(row.manifest_json).settings?.fields;
  const declared = new Set<string>();
  for (const f of Array.isArray(fields) ? fields : []) {
    if (f?.type !== "secret" || !f.key) continue;
    declared.add(f.key);
    declared.add(f.key.slice(f.key.lastIndexOf(".") + 1)); // declared as `ext.<slug>.<name>`, stored as `<name>`
  }
  return maskIn(jsonObject(row.settings_json), declared) as Record<string, unknown>;
}

/** The row, safe to send: `settings_json` carries the masked settings. */
export function publicRow<T extends InstalledExtension>(row: T): T {
  return { ...row, settings_json: JSON.stringify(publicSettings(row)) };
}
