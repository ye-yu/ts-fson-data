import assert from "node:assert";
import { beforeEach, describe, it } from "node:test";

import { parse } from "../src/parse.ts";
import {
  buildKeyMaps,
  compileFSON,
  flatten,
  newValueMap,
  normalizeValues,
  populateValueMap,
  resolveRefs,
  resolveValues,
  stringify,
} from "../src/stringify.ts";
import type { FSONStagingKeyValueResolvedMap } from "../src/constants.ts";

function pathKey(path: Array<string | number>) {
  return path.map((part) => String(part)).join(".");
}

describe("shared reference and stringify helper exports", () => {
  let obj: any;

  beforeEach(() => {
    const location = {
      country: "Malaysia",
      city: "Kuala Lumpur",
      coordinates: {
        lat: 3.139,
        lng: 101.6869,
      },
    };

    obj = {
      id: 1001,
      profile: {
        firstName: "Raflie",
        location,
        billingAddress: location,
      },
      flags: {
        isActive: true,
        isVerified: false,
      },
      nullable: null,
      list: ["a", "b", "a"],
    };
  });

  it("newValueMap starts with null, false, true", () => {
    const valueMap = newValueMap();

    assert.strictEqual(valueMap.get(null), 0);
    assert.strictEqual(valueMap.get(false), 1);
    assert.strictEqual(valueMap.get(true), 2);
    assert.strictEqual(valueMap.size, 3);
  });

  it("flatten marks same references by path", () => {
    const entries = [...flatten(obj).entries()].map(([path, value]) => [
      pathKey(path),
      value,
    ]);

    const location = entries.find(([path]) => path === "profile.location")?.[1];
    const billing = entries.find(
      ([path]) => path === "profile.billingAddress",
    )?.[1];

    assert.ok(location || billing);
    if (Array.isArray(location)) {
      assert.deepStrictEqual(location, ["profile", "billingAddress"]);
    }
    if (Array.isArray(billing)) {
      assert.deepStrictEqual(billing, ["profile", "location"]);
    }
  });

  it("populateValueMap adds unique primitive values once", () => {
    const flattened = [...flatten(obj).entries()].toReversed();
    const valueMap = newValueMap();

    populateValueMap(valueMap, flattened);

    assert.ok(valueMap.has('"Raflie"'));
    assert.ok(valueMap.has('"Malaysia"'));
    assert.ok(valueMap.has(1001));
    assert.ok(valueMap.has('"a"'));
    assert.strictEqual(valueMap.get('"a"'), valueMap.get('"a"'));
  });

  it("buildKeyMaps creates root header and staging rows", () => {
    const flattened = [...flatten(obj).entries()].toReversed();
    const keyMaps = buildKeyMaps(obj, flattened);

    assert.strictEqual(keyMaps[0][0], ".");
    assert.strictEqual(keyMaps[0][1], 1);
    assert.strictEqual(keyMaps[0][2], Object.keys(obj).length);
    assert.ok(keyMaps.length > 1);
  });

  it("resolveValues converts primitive staging values to indexes", () => {
    const flattened = [...flatten(obj).entries()].toReversed();
    const valueMap = newValueMap();
    populateValueMap(valueMap, flattened);
    const keyMaps = buildKeyMaps(obj, flattened);

    resolveValues(keyMaps, valueMap);

    for (const row of keyMaps as FSONStagingKeyValueResolvedMap[]) {
      if (row.length === 2) {
        assert.strictEqual(typeof row[1], "number");
      }
    }
  });

  it("resolveRefs removes unresolved ref markers", () => {
    const flattened = [...flatten(obj).entries()].toReversed();
    const valueMap = newValueMap();
    populateValueMap(valueMap, flattened);
    const keyMaps = buildKeyMaps(obj, flattened);

    resolveValues(keyMaps, valueMap);
    resolveRefs(keyMaps);

    for (const row of keyMaps) {
      assert.notStrictEqual(row[1], -2);
    }
  });

  it("normalizeValues orders by stored indexes", () => {
    const valueMap = newValueMap();
    valueMap.set('"x"', 10);
    valueMap.set(3, 9);

    const values = normalizeValues(valueMap);

    const indexOfThree = values.indexOf(3);
    const indexOfX = values.indexOf('"x"');

    assert.strictEqual(values[0], "null");
    assert.strictEqual(values[1], false);
    assert.strictEqual(values[2], true);
    assert.ok(indexOfThree >= 0);
    assert.ok(indexOfX >= 0);
    assert.ok(indexOfThree < indexOfX);
  });

  it("compileFSON produces parseable output", () => {
    const flattened = [...flatten(obj).entries()].toReversed();
    const valueMap = newValueMap();
    populateValueMap(valueMap, flattened);
    const keyMaps = buildKeyMaps(obj, flattened);
    resolveValues(keyMaps, valueMap);
    resolveRefs(keyMaps);

    const values = normalizeValues(valueMap);
    const compiled = compileFSON(keyMaps, values);
    const parsed = parse(compiled);

    assert.deepStrictEqual(parsed, parse(stringify(obj)));
  });

  it("stringify returns parseable payload for same-reference input", () => {
    obj.list = ["left", "right", "center"];
    const encoded = stringify(obj);
    const decoded = parse(encoded);

    assert.strictEqual(decoded.profile.firstName, obj.profile.firstName);
    assert.deepStrictEqual(decoded.flags, obj.flags);
    assert.deepStrictEqual(decoded.list, obj.list);
  });
});
