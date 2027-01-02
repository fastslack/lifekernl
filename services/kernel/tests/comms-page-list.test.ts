import { describe, expect, test } from "bun:test";
import { hueOf, initials, personName, senderOf } from "../assets/extensions/people/comms/frontend/src/list.js";
import { fieldsOf, payloadOf, sameFields } from "../assets/extensions/people/comms/frontend/src/fields.js";

describe("comms page: who a row is about", () => {
  test("reads the name out of an address", () => {
    expect(personName("Ana Torres <ana@example.com>")).toBe("Ana Torres");
    expect(personName('"Torres, Ana" <ana@example.com>')).toBe("Torres, Ana");
    expect(personName("<ana@example.com>")).toBe("ana@example.com");
    expect(personName("ana@example.com")).toBe("ana@example.com");
    expect(personName("")).toBe("");
  });
  test("a received message names its sender, whatever its metadata holds", () => {
    expect(senderOf({ metadata: '{"from":"Ana <ana@example.com>"}' })).toBe("Ana <ana@example.com>");
    expect(senderOf({ metadata: "not json" })).toBe("");
    expect(senderOf({ metadata: null })).toBe("");
  });
  test("initials and color hold for any input", () => {
    expect(initials("Ana Torres")).toBe("AT");
    expect(initials("sales@example.com")).toBe("S");
    expect(initials("")).toBe("?");
    expect(hueOf("ana")).toBe(hueOf("ana"));
  });
});

describe("comms page: the fields of a message", () => {
  test("a draft's nulls become empty fields, and no edit means no change", () => {
    const f = fieldsOf({ subject: "Hi", account_id: null });
    expect(f.account_id).toBe("");
    expect(sameFields(f, { ...f })).toBe(true);
    expect(sameFields(f, { ...f, subject: "Hey" })).toBe(false);
  });
  test("only an email says which account it leaves from", () => {
    const f = fieldsOf({ account_id: "a", body: "x" });
    expect(payloadOf(f, "email").account_id).toBe("a");
    expect("account_id" in payloadOf(f, "whatsapp")).toBe(false);
    expect("account_id" in payloadOf(fieldsOf(), "email")).toBe(false);
  });
});
