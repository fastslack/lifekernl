/** The message list: its filters, its colors, and who each row is about. */
import { PALETTE } from "../../../../_shared/components/page/palette.js";

export type Filter = "all" | "draft" | "ready" | "sent" | "failed" | "archived" | "accounts";

export const STATUS_HUE: Record<string, string> = {
  draft: PALETTE.gold,
  ready: PALETTE.cyan,
  sending: PALETTE.sky,
  sent: PALETTE.emerald,
  failed: PALETTE.rose,
  archived: PALETTE.slate,
  pending: PALETTE.orange,
};

const HUES = [PALETTE.emerald, PALETTE.sky, PALETTE.gold, PALETTE.pink, PALETTE.violet, PALETTE.lime, PALETTE.orange, PALETTE.cyan];

/** A steady color per correspondent, so the same person always looks the same. */
export function hueOf(key: string): string {
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length]!;
}

/** "Ana Pérez <ana@x.com>" → "Ana Pérez"; a bare address stays as it is. */
export function personName(address: string): string {
  const named = /^\s*"?([^"<]*?)"?\s*<([^>]*)>/.exec(address);
  return (named ? named[1] || named[2] : address)?.trim() ?? "";
}

/** Who wrote a received message: the stored columns only hold who it was sent to. */
export function senderOf(msg: { metadata?: string | null }): string {
  try {
    const from = (JSON.parse(msg.metadata || "{}") as { from?: unknown }).from;
    return typeof from === "string" ? from : "";
  } catch {
    return "";
  }
}

export function initials(name: string): string {
  const words = name.split("@")[0]!.split(/[\s._-]+/).filter(Boolean);
  return ((words[0]?.[0] ?? "?") + (words[1]?.[0] ?? "")).toUpperCase();
}
