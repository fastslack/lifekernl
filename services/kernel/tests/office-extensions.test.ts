import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runMigrations } from "../src/core/db/migrations.js";
import { agentsMigrations } from "../src/modules/agents/migrations.js";
import { AgentService } from "../src/modules/agents/service.js";
import { AgentsFacade } from "../src/modules/agents/extension-facade.js";
import { dispatchUninstall, installMissingOffice, type InstallerDeps } from "../src/modules/extensions/installer.js";
import type { ExtensionManifest } from "../src/modules/extensions/types.js";
import { EventBus } from "../src/core/event-bus.js";

let db: InstanceType<typeof Database>;
let service: AgentService;
let facade: AgentsFacade;
let dir: string;

beforeEach(() => {
  db = new Database(":memory:");
  db.run("PRAGMA foreign_keys = ON");
  runMigrations(db, "agents", agentsMigrations);
  db.run("CREATE TABLE installed_extensions (id TEXT PRIMARY KEY, type TEXT NOT NULL)");
  db.run("INSERT INTO installed_extensions VALUES ('ext-a','module'), ('ext-b','module'), ('ext-skill','skill')");
  service = new AgentService(db, new EventBus());
  facade = new AgentsFacade(db);
  dir = mkdtempSync(join(tmpdir(), "office-ext-"));
});
afterEach(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });

const flow = (id: string) => service.listFlows().find((f) => f.id === id);
const manifest = (type: string, extra: object = {}) => ({ id: "ext-a", slug: "a", type, ...extra }) as unknown as ExtensionManifest;
const deps = () => ({ db, agentsFacade: facade }) as unknown as InstallerDeps;

describe("extensions added to an office", () => {
  it("links several, once each, and unlinks one", () => {
    const office = service.createFlow({ name: "Video" });
    expect(flow(office.id)!.linked_extension_ids).toEqual([]);
    for (const id of ["ext-a", "ext-b", "ext-a"]) expect(service.linkExtension(office.id, id)).toBe(true);
    expect([...flow(office.id)!.linked_extension_ids!].sort()).toEqual(["ext-a", "ext-b"]);
    expect(service.unlinkExtension(office.id, "ext-a")).toBe(true);
    expect(service.unlinkExtension(office.id, "ext-a")).toBe(false);
    expect(flow(office.id)!.linked_extension_ids).toEqual(["ext-b"]);
  });

  it("refuses what is not installed, what no office takes, and an unknown office", () => {
    const office = service.createFlow({ name: "Video" });
    expect(() => service.linkExtension(office.id, "nope")).toThrow("Invalid");
    expect(() => service.linkExtension(office.id, "ext-skill")).toThrow("Invalid");
    expect(service.linkExtension("nope", "ext-a")).toBe(false);
  });

  it("the extension that created the office is not added again", async () => {
    await facade.installOfficeFromPayload({ slug: "a-office", name: "A", __extension_id: "ext-a" });
    expect(service.linkExtension("a-office", "ext-a")).toBe(true);
    expect(flow("a-office")!.linked_extension_ids).toEqual([]);
  });
});

describe("uninstalling a module that brought an office", () => {
  it("switches its office off and keeps the team, and leaves offices it was only added to", async () => {
    await facade.installOfficeFromPayload({ slug: "a-office", name: "A", __extension_id: "ext-a" });
    const inside = service.createAgent({ name: "Scout", flow_id: "a-office" });
    const other = service.createFlow({ name: "Mine" });
    service.linkExtension(other.id, "ext-a");
    const outside = service.createAgent({ name: "Helper", flow_id: other.id });
    const mine = service.createAgent({ name: "Own", flow_id: other.id });
    db.prepare("UPDATE agents SET source_extension_id = 'ext-a' WHERE id IN (?, ?)").run(inside.id, outside.id);

    await dispatchUninstall(manifest("module"), dir, deps());

    expect(flow("a-office")!.paused).toBe(1);
    expect(service.getAgent(inside.id)!.active).toBe(1);
    expect(service.isAgentOfficePaused(inside.id)).toBe(true);
    expect(flow(other.id)!.paused).toBe(0);
    expect(service.getAgent(outside.id)!.active).toBe(0);
    expect(service.getAgent(mine.id)!.active).toBe(1);
  });
});

describe("an office extension seeded before agents were ready", () => {
  const office = () => {
    mkdirSync(join(dir, "office"), { recursive: true });
    writeFileSync(join(dir, "office", "t.json"), JSON.stringify({ slug: "t-office", name: "T" }));
    return manifest("office", { office: "office/t.json" });
  };

  it("gets its office once, switched off", async () => {
    expect(await installMissingOffice(office(), dir, deps(), "official")).toBe(true);
    expect(flow("t-office")!.paused).toBe(1);
    service.setFlowPaused("t-office", false);
    expect(await installMissingOffice(office(), dir, deps(), "official")).toBe(false);
    expect(flow("t-office")!.paused).toBe(0);
  });

  it("does not bring back an office the user deleted", async () => {
    await installMissingOffice(office(), dir, deps(), "official");
    service.deleteFlow("t-office");
    expect(await installMissingOffice(office(), dir, deps(), "official")).toBe(false);
    expect(flow("t-office")).toBeUndefined();
  });
});
