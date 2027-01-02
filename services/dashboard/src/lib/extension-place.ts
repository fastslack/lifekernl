/**
 * Where an extension is used: in an office, by agents, as a connection to
 * something outside, as an app of its own, by the system, or on the look.
 *
 * The manifest `type` does not say it — Growth (an office), Telegram (a
 * connection) and Tasks (an app) are all `module` — so it is read from what
 * the manifest ships, and then from its category.
 */

export type ExtensionPlace = 'office' | 'agent' | 'connection' | 'app' | 'system' | 'look';

/** Display order. */
export const PLACES: ExtensionPlace[] = ['office', 'agent', 'connection', 'app', 'system', 'look'];

export const PLACE_ICON: Record<ExtensionPlace, string> = {
  office: '🏢', agent: '✦', connection: '⇄', app: '▦', system: '⚙', look: '◐',
};

/** An extension made for an office the user created says so with this tag. */
export const FOR_OFFICE_TAG = 'for-office';

/** The manifest fields the rule reads. */
export interface PlacedManifest {
  category?: string;
  tags?: string[];
  office?: string;
  agents?: string[];
  frontend?: { officeTabs?: unknown[] };
}

const BY_TYPE: Record<string, ExtensionPlace> = {
  office: 'office',
  skill: 'agent', 'agent-bundle': 'agent', flow: 'agent', template: 'agent',
  channel: 'connection',
  'llm-provider': 'system', 'db-driver': 'system', 'sandbox-driver': 'system',
  theme: 'look', suite: 'look',
};

const BY_CATEGORY: Record<string, ExtensionPlace> = {
  channels: 'connection', integration: 'connection', social: 'connection',
  agents: 'system', ai: 'system', automation: 'system', security: 'system', system: 'system',
};

/** Modules whose category says something else than where they are used. */
const BY_SLUG: Record<string, ExtensionPlace> = {
  bol: 'connection', monta: 'connection', twitter: 'connection', 'mcp-bridge': 'connection',
  'github-channel': 'connection', 'gitlab-channel': 'connection', 'gitea-channel': 'connection',
  clips: 'system', 'rss-registry': 'system',
};

export function placeOf(type: string, slug: string, manifest: PlacedManifest | null | undefined): ExtensionPlace {
  const m = manifest ?? {};
  if (m.office || m.frontend?.officeTabs?.length || m.tags?.includes(FOR_OFFICE_TAG)) return 'office';
  if (BY_TYPE[type]) return BY_TYPE[type];
  if (m.agents?.length) return 'agent';
  return BY_SLUG[slug] ?? BY_CATEGORY[m.category ?? ''] ?? 'app';
}

export interface PlaceSection<T> {
  place: ExtensionPlace;
  total: number;
  cards: T[];
}

/**
 * Cards cut into sections, in display order, by name. A section longer than
 * `cap` shows its first cards until it is opened; `cap` 0 shows everything.
 */
export function placeSections<T extends { place: ExtensionPlace; name: string }>(
  cards: T[], open: Partial<Record<ExtensionPlace, boolean>>, cap: number,
): PlaceSection<T>[] {
  return PLACES.flatMap((place) => {
    const all = cards.filter((c) => c.place === place).sort((a, b) => a.name.localeCompare(b.name));
    if (!all.length) return [];
    return [{ place, total: all.length, cards: cap && !open[place] ? all.slice(0, cap) : all }];
  });
}
