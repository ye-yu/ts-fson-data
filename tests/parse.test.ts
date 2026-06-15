import assert from "node:assert";
import { beforeEach, describe, it } from "node:test";

import { parse, parseRootRow } from "../src/parse.ts";
import { stringify } from "../src/stringify.ts";

describe("parseRootRow", () => {
  it("parses object root rows", () => {
    assert.deepStrictEqual(parseRootRow(". 4 2"), {
      type: ".",
      position: 4,
      size: 2,
    });
  });

  it("parses array root rows", () => {
    assert.deepStrictEqual(parseRootRow("_ 1 5"), {
      type: "_",
      position: 1,
      size: 5,
    });
  });

  it("throws for invalid root type", () => {
    assert.throws(() => parseRootRow("x 1 1"), /expected first line to start/);
  });

  it("throws for invalid root position", () => {
    assert.throws(
      () => parseRootRow(". abc 1"),
      /expected position and size to be numbers/,
    );
  });

  it("throws for invalid root size", () => {
    assert.throws(
      () => parseRootRow(". 1 abc"),
      /expected position and size to be numbers/,
    );
  });
});

describe("parse", () => {
  let fixture: {
    user: {
      id: number;
      name: string;
      active: boolean;
      tags: string[];
      address: {
        city: string;
        zip: number;
      };
    };
    count: number;
    note: string;
    maybe: null;
  };

  beforeEach(() => {
    fixture = {
      user: {
        id: 7,
        name: "Raflie \"Dev\"",
        active: true,
        tags: ["backend", "ts"],
        address: {
          city: "Kuala Lumpur",
          zip: 50000,
        },
      },
      count: 10,
      note: "line1\\nline2",
      maybe: null,
    };
  });

  it("round-trips a nested object payload", () => {
    const encoded = stringify(fixture);
    const decoded = parse(encoded);

    assert.deepStrictEqual(decoded, fixture);
  });

  it("round-trips array payloads", () => {
    const input = ["alpha", 123, false, null, { level: 7, inner: [2, 3] }];
    const encoded = stringify(input);

    assert.deepStrictEqual(parse(encoded), input);
  });

  it("throws on malformed quoted key rows", () => {
    const malformed = [
      ". 1 1",
      '"unterminated 1',
      "-",
      "null",
    ].join("\n");

    assert.throws(() => parse(malformed), /expected closing quote/);
  });

  it("throws on malformed numeric position rows", () => {
    const malformed = [
      ". 1 1",
      '"a" nope',
      "-",
      "1",
    ].join("\n");

    assert.throws(
      () => parse(malformed),
      /expected position and size|expected size|expected position/,
    );
  });
});
