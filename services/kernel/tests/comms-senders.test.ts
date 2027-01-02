import { describe, expect, test } from "bun:test";
import { initialSender, senderLabel, senderOptions } from "../assets/extensions/people/comms/frontend/src/senders.js";

const main = { id: "a", email: "main@example.com", label: "main@example.com", status: "ok" };
const shop = { id: "b", email: "shop@example.com", label: "Shop", status: "ok" };
const readOnly = { id: "c", email: "news@example.com", label: "News", status: "read_only" };

describe("comms senders", () => {
  test("a receive-only account is not offered, unless the draft already has it", () => {
    expect(senderOptions([main, readOnly]).map((a) => a.id)).toEqual(["a"]);
    expect(senderOptions([main, readOnly], "c").map((a) => a.id)).toEqual(["a", "c"]);
  });
  test("starts on the wanted account, else on the first that can send", () => {
    expect(initialSender([main, shop], "b")).toBe("b");
    expect(initialSender([main, shop], "gone")).toBe("a");
    expect(initialSender([readOnly, shop], "c")).toBe("b");
    expect(initialSender([])).toBe("");
  });
  test("names the account once", () => {
    expect(senderLabel(main)).toBe("main@example.com");
    expect(senderLabel(shop)).toBe("Shop <shop@example.com>");
  });
});
