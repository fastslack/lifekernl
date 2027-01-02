/** What a person edits on a message, as the API names it. */
export interface Fields {
  account_id: string;
  recipients_to: string;
  recipients_cc: string;
  recipients_bcc: string;
  subject: string;
  body: string;
}

export function fieldsOf(c: Partial<Record<keyof Fields, string | null>> = {}): Fields {
  return {
    account_id: c.account_id ?? "",
    recipients_to: c.recipients_to ?? "",
    recipients_cc: c.recipients_cc ?? "",
    recipients_bcc: c.recipients_bcc ?? "",
    subject: c.subject ?? "",
    body: c.body ?? "",
  };
}

/** The same fields ready to send: only an email carries the account it leaves from. */
export function payloadOf(f: Fields, channel: string): Partial<Fields> {
  const { account_id, ...rest } = f;
  return channel === "email" && account_id ? { ...rest, account_id } : rest;
}

export function sameFields(a: Fields, b: Fields): boolean {
  return (Object.keys(a) as (keyof Fields)[]).every((k) => a[k] === b[k]);
}
