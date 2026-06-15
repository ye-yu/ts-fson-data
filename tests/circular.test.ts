import assert from "node:assert";
import { beforeEach, describe, it } from "node:test";

import { parse } from "../src/parse.ts";
import {
  buildKeyMaps,
  flatten,
  newValueMap,
  populateValueMap,
  resolveRefs,
  resolveValues,
  stringify,
} from "../src/stringify.ts";

function pathKey(path: Array<string | number>) {
  return path.map((part) => String(part)).join(".");
}

describe("circular reference scenario", () => {
  let obj: any;

  beforeEach(() => {
    const profile: any = {
      firstName: "Raflie",
      location: {
        country: "Malaysia",
      },
    };

    obj = {
      id: 1001,
      profile,
      tags: ["user", "admin"],
    };

    profile.user = obj;
    profile.self = profile;
  });

  it("flatten stores circular references as path references", () => {
    const flattened = [...flatten(obj).entries()].map(([path, value]) => [
      pathKey(path),
      value,
    ]);

    const self = flattened.find(([path]) => path === "profile.self");
    const user = flattened.find(([path]) => path === "profile.user");

    assert.ok(self);
    assert.ok(user);
    assert.deepStrictEqual(self![1], ["profile"]);
    assert.deepStrictEqual(user![1], []);
  });

  it("stringify does not throw for circular payloads", () => {
    assert.doesNotThrow(() => stringify(obj));
  });

  it("resolves staged refs so no unresolved markers remain", () => {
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

  it("stringify output remains parseable", () => {
    const encoded = stringify(obj);
    const decoded = parse(encoded);

    assert.strictEqual(decoded.id, obj.id);
    assert.strictEqual(decoded.profile.firstName, obj.profile.firstName);
    assert.deepStrictEqual(decoded.tags, obj.tags);
  });
});
