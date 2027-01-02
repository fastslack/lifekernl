import { describe, expect, it } from "bun:test";
import { MASK, publicRow, publicSettings } from "../src/modules/extensions/public-row.js";
import type { InstalledExtension } from "../src/modules/extensions/types.js";

const row = (settings: unknown, manifest: unknown = {}) =>
  ({ id: "x", slug: "x", settings_json: JSON.stringify(settings), manifest_json: JSON.stringify(manifest) }) as unknown as InstalledExtension;

describe("extension rows in the HTTP API", () => {
  it("masks secrets by name and keeps the rest", () => {
    expect(publicSettings(row({
      tunnel_token: "abc", apiKey: "abc", oauthToken: "abc", clientSecret: "abc", password: "abc",
      autostart: "1", allowedNumbers: "+1", defaultModel: "m", max_tokens: 5, connectedAt: "2026", baseUrl: "",
    }))).toEqual({
      tunnel_token: MASK, apiKey: MASK, oauthToken: MASK, clientSecret: MASK, password: MASK,
      autostart: "1", allowedNumbers: "+1", defaultModel: "m", max_tokens: 5, connectedAt: "2026", baseUrl: "",
    });
  });
  it("masks nested values and whole objects under a secret name", () => {
    expect(publicSettings(row({ accounts: [{ name: "a", token: "abc" }], credentials: { user: "u", pass: "abc" } })))
      .toEqual({ accounts: [{ name: "a", token: MASK }], credentials: MASK });
  });
  it("masks what the manifest declares as secret, with or without its prefix", () => {
    const m = { settings: { fields: [{ key: "ext.x.pairing", type: "secret" }, { key: "room", type: "string" }] } };
    expect(publicSettings(row({ pairing: "abc", "ext.x.pairing": "abc", room: "r" }, m))).toEqual({ pairing: MASK, "ext.x.pairing": MASK, room: "r" });
  });
  it("an unset secret still reads as unset, and broken JSON as no settings", () => {
    expect(publicSettings(row({ token: "" }))).toEqual({ token: "" });
    expect(publicSettings({ settings_json: "{", manifest_json: "{" } as never)).toEqual({});
  });
  it("the raw column carries no secret either, and the stored row is untouched", () => {
    const r = row({ tunnel_token: "abc" });
    expect(publicRow(r).settings_json).not.toContain("abc");
    expect(r.settings_json).toContain("abc");
  });
});
