import {
  PARENT_UNDEFINED,
  POSITION_UNDEFINED,
  ROOT_OBJ,
  ROOT_ARRAY,
  CELL_SEPARATOR,
} from "./constants.ts";

import type {
  FSONKeyRefs,
  FSONStagingRefValue,
  FSONStagingKeyMap,
  FSONStagingKeyValueResolvedMap,
  FSONStagingKeyRefResolvedMap,
  FSONPrimitive,
  FSONValue,
} from "./constants.ts";

type FlattenMap = Map<FSONKeyRefs, FSONStagingRefValue>;
function newFlattenMap() {
  return new Map<FSONKeyRefs, FSONStagingRefValue>();
}

/**
 * Build array of keys to primitive value
 *
 * e.g.:
 *   - ["a", "b"] => 1 for { a: { b: 1 } }
 *   - ["a", "b"] => 1, ["a", "c"] => 2 for { a: { b: 1, c: 2 } }
 *   - ["a", "b"] => ["a"] for circular reference { a: { b: [Circular] } }
 *   - ["a", "c"] => ["a", "b"]] for same reference { a: { b: [1, 2], c: [1, 2] } }
 *       - ["a", "b"] will always point to the first occurrence of the reference
 */
export function flatten(obj: any): FlattenMap {
  const map = newFlattenMap();
  const seen = new Map<any, FSONKeyRefs>();

  const states = [{ path: [] as FSONKeyRefs, obj }];
  // viva la NO RECURSION
  while (states.length) {
    const current = states.pop()!;
    const { path, obj } = current;
    if (
      seen.has(obj) &&
      obj !== undefined &&
      obj !== null &&
      obj !== false &&
      obj !== true
    ) {
      map.set(path, seen.get(obj)!);
      continue;
    }
    seen.set(obj, path);

    switch (typeof obj) {
      case "object": {
        if (obj === null) {
          map.set(path, null);
          continue;
        }
        break;
      }
      case "string": {
        const stringified = JSON.stringify(obj);
        map.set(path, stringified);
        continue;
      }
      case "number":
      case "boolean": {
        map.set(path, obj);
        continue;
      }
      case "undefined":
      case "function":
      case "symbol":
      case "bigint":
        continue;
    }

    if (Array.isArray(obj)) {
      for (let i = 0; i < obj.length; i++) {
        if (obj[i] === undefined) continue;
        states.push({ path: [...path, i], obj: obj[i] });
      }
    } else {
      for (const key in obj) {
        if (obj[key] === undefined) continue;
        states.push({ path: [...path, key], obj: obj[key] });
      }
    }
  }
  return map;
}

/**
 * Build initial map of primitive value to index,
 * with null, false, true pre-populated for optimization
 */
export function newValueMap(): Map<FSONPrimitive, number> {
  const valueMap = new Map<FSONPrimitive, number>();
  valueMap.set(null, 0);
  valueMap.set(false, 1);
  valueMap.set(true, 2);
  return valueMap;
}

/**
 * @mutates {valueMap} to populate the map with new primitive values found in the flattened map
 */
export function populateValueMap(
  valueMap: Map<FSONPrimitive, number>,
  values: [any, FSONStagingRefValue][],
): void {
  let valueCounter = valueMap.size;
  for (const [, value] of values) {
    if (Array.isArray(value)) continue;
    if (valueMap.has(value)) continue;
    if (valueMap.has(value)) continue;
    valueMap.set(value, valueCounter);
    valueCounter++;
  }
}

/**
 * Iterates through the flattened array to build a staging map of:
 *
 * - [string, -2, value or key array]: object key that points to a value, to be resolved from value map
 * - [number, -2, value or key array]: array index that points to a value, to be resolved from value map
 * - [string, number, number]: object key that points to the next object key or array index
 * - [number, number, number]: array index that points to the next object key or array index
 */
export function buildKeyMaps(
  obj: any,
  flattened: [any, FSONStagingRefValue][],
): FSONStagingKeyMap[] {
  const keyMaps: FSONStagingKeyMap[] = [
    [Array.isArray(obj) ? ROOT_ARRAY : ROOT_OBJ, 1, Object.keys(obj).length],
  ];

  const flattenedIterate = flattened.map(([path, value]) => ({
    path,
    value,
    parent: PARENT_UNDEFINED,
  }));

  while (flattenedIterate.length) {
    const shifted = flattenedIterate.shift()!;
    const { path, value, parent } = shifted;

    if (
      parent !== PARENT_UNDEFINED &&
      keyMaps[parent][1] === PARENT_UNDEFINED
    ) {
      keyMaps[parent][1] = keyMaps.length;
    }

    if (path.length === 1) {
      keyMaps.push([path[0], POSITION_UNDEFINED, value]);
      continue;
    }

    // nested exist
    const commonParents = [shifted];
    while (
      flattenedIterate[0] &&
      flattenedIterate[0].path[0] === path[0] &&
      flattenedIterate[0].parent === parent
    ) {
      commonParents.push(flattenedIterate.shift()!);
    }
    for (const commonParent of commonParents) {
      const nextPath = commonParent.path.slice(1);
      flattenedIterate.push({
        path: nextPath,
        value: commonParent.value,
        parent: keyMaps.length,
      });
    }

    keyMaps.push([
      path[0],
      PARENT_UNDEFINED,
      new Set(commonParents.map((e) => e.path[1])).size,
    ]);
  }
  return keyMaps;
}

/**
 * @mutates {keyMaps} to resolve the primitive value references as indicated by -2
 */
export function resolveValues(
  keyMaps: FSONStagingKeyMap[],
  valueMap: Map<FSONPrimitive, number>,
  // @ts-expect-error ts(2677) mutate for optimization
): asserts keyMaps is FSONStagingKeyValueResolvedMap[] {
  const mutatedKeyMaps = keyMaps as FSONStagingKeyValueResolvedMap[];
  for (const r of mutatedKeyMaps) {
    if (r[1] !== POSITION_UNDEFINED) continue;
    const v = r[2] as FSONStagingKeyValueResolvedMap;
    if (!Array.isArray(v)) {
      r.length = 2;
      r[1] = valueMap.get(v)!;
      continue;
    }
  }
}

/**
 * @mutates {keyMaps} to resolve the key references as indicated by -2
 */
export function resolveRefs(
  keyMaps: FSONStagingKeyValueResolvedMap[],
): asserts keyMaps is FSONStagingKeyRefResolvedMap[] {
  // resolve same ref/circular after values is fully populated
  for (const r of keyMaps) {
    if (r[1] !== POSITION_UNDEFINED) continue;
    const v = r[2];
    if (!Array.isArray(v)) continue;
    const rootBoundaries = keyMaps[0][2];
    if (typeof rootBoundaries !== "number") {
      // sum ting wong
      console.warn("FSON error: root boundary is not configured");
      r.length = 2;
      r[1] = 0; // set null then
      continue;
    }

    let mapper: [number, number | undefined] = [1, rootBoundaries];
    for (let i = 0; i < v.length; i++) {
      const map = v[i];
      const sliced = keyMaps.slice(mapper[0], mapper[0] + mapper[1]!);
      const search = sliced.find((e) => e[0] === map);
      if (!search) {
        // sum ting wong
        console.warn("FSON error: mapper is not configured", v);
        mapper = [POSITION_UNDEFINED, POSITION_UNDEFINED];
        break;
      }

      if (
        i !== v.length - 1 &&
        (typeof search[1] !== "number" || typeof search[2] !== "number")
      ) {
        // sum ting wong, only the last of `v` can make mapper[1] undefined
        console.warn("FSON error: mapper is not configured", v, map, mapper);
        mapper = [POSITION_UNDEFINED, POSITION_UNDEFINED];
        break;
      }

      mapper[0] = search[1];
      mapper[1] = search[2] as number | undefined;
    }

    if (mapper[0] === POSITION_UNDEFINED || mapper[1] === POSITION_UNDEFINED) {
      // sum ting wong
      console.warn("FSON error: mapper is not configured", v, mapper);
      r.length = 2;
      r[1] = 0; // set null then
      continue;
    }

    if (mapper[1] === undefined) {
      // pointing to value
      r.pop();
      r[r.length - 1] = mapper[0];
    } else {
      r[r.length - 2] = mapper[0];
      r[r.length - 1] = mapper[1];
    }
  }
}

export function normalizeValues(
  valueMap: Map<FSONPrimitive, number>,
): FSONValue[] {
  return [...valueMap.entries()]
    .toSorted((a, b) => a[1] - b[1])
    .map((e) => (e[0] === null ? "null" : e[0]));
}

export function compileFSON(
  keyMaps: FSONStagingKeyRefResolvedMap[],
  values: FSONValue[],
) {
  return [
    ...keyMaps.map((e, i) => {
      if (i === 0) {
        return e.join(CELL_SEPARATOR);
      }
      if (typeof e[0] === "number") {
        return e.slice(1).join(CELL_SEPARATOR);
      }
      return [JSON.stringify(e[0]), ...e.slice(1)].join(CELL_SEPARATOR);
    }),
    "-",
    ...values,
  ].join("\n");
}

export function compileCSV(
  keyMaps: FSONStagingKeyRefResolvedMap[],
  values: FSONValue[],
) {
  const csvRows: any[] = keyMaps.map((e) => {
    const cloned = [...e];
    cloned[0] = JSON.stringify(cloned[0]);
    if (e.length !== 2) {
      return cloned;
    }
    return [...cloned, ""];
  });
  for (let i = 0; i < values.length; i++) {
    csvRows[i] ??= [];
    csvRows[i][3] = values[i];
  }
  return [
    ["key", "position", "size", "value"],
    ...csvRows.map((row) => {
      return row.length !== 4 ? [...row, ""] : row.join(",");
    }),
  ].join("\n");
}

export function stringify(obj: any): string {
  const flattened = [...flatten(obj).entries()].toReversed();
  const valueMap = newValueMap();
  populateValueMap(valueMap, flattened);

  const keyMaps = buildKeyMaps(obj, flattened);
  resolveValues(keyMaps, valueMap);
  resolveRefs(keyMaps);

  const values = normalizeValues(valueMap);
  return compileFSON(keyMaps, values);
}

export function stringifyCSV(obj: any) {
  const flattened = [...flatten(obj).entries()].toReversed();
  const valueMap = newValueMap();
  populateValueMap(valueMap, flattened);

  const keyMaps = buildKeyMaps(obj, flattened);
  resolveValues(keyMaps, valueMap);
  resolveRefs(keyMaps);

  const values = normalizeValues(valueMap);
  return compileCSV(keyMaps, values);
}
