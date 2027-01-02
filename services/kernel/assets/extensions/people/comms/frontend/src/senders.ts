/** Which mail accounts a message can go out from, and which one to start on. */

export interface SenderAccount {
  id: string;
  email: string;
  label: string;
  status?: string;
}

/**
 * The accounts worth offering: a receive-only one cannot send. `current` is
 * kept whatever its state, so a draft never shows a sender it does not have.
 */
export function senderOptions(accounts: SenderAccount[], current = ""): SenderAccount[] {
  return accounts.filter((a) => a.status !== "read_only" || a.id === current);
}

/** The wanted account when it can send, else the first (the API lists the default first). */
export function initialSender(accounts: SenderAccount[], wanted = ""): string {
  const options = senderOptions(accounts);
  return (options.find((a) => a.id === wanted) ?? options[0])?.id ?? "";
}

export function senderLabel(a: SenderAccount): string {
  return a.label && a.label !== a.email ? `${a.label} <${a.email}>` : a.email;
}
