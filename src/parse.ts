import { ROOT_OBJ, ROOT_ARRAY, CELL_SEPARATOR } from "./constants.ts";

function parseArrayPosition(
  row: string,
  rowRef: number,
): [number] | [number, number] {
  const parts = row.split(CELL_SEPARATOR);
  if (parts.length === 1) {
    const position = Number(parts[0]);
    if (isNaN(position)) {
      throw new Error(
        `FSON parse error at row ${rowRef}: expected position to be a number in "${row}"`,
      );
    }
    return [position];
  }
  if (parts.length === 2) {
    const position = Number(parts[0]);
    const size = Number(parts[1]);
    if (isNaN(position) || isNaN(size)) {
      throw new Error(
        `FSON parse error at row ${rowRef}: expected position and size to be numbers in "${row}"`,
      );
    }
    return [position, size];
  }
  throw new Error(
    `FSON parse error at row ${rowRef}: expected row to have 1 or 2 parts separated by space in "${row}"`,
  );
}

function parseObjectPosition(
  row: string,
  rowRef: number,
): [string, number] | [string, number, number] {
  const parts = row.split(CELL_SEPARATOR);
  if (parts.length === 2) {
    const position = String(parts[0]);
    const size = Number(parts[1]);
    if (isNaN(size)) {
      throw new Error(
        `FSON parse error at row ${rowRef}: expected size to be number in "${row}"`,
      );
    }
    return [position, size];
  }
  if (parts.length === 3) {
    const key = parts[0];
    const position = Number(parts[1]);
    const size = Number(parts[2]);
    if (isNaN(position) || isNaN(size)) {
      throw new Error(
        `FSON parse error at row ${rowRef}: expected position and size to be numbers in "${row}"`,
      );
    }
    return [key, position, size];
  }
  throw new Error(
    `FSON parse error at row ${rowRef}: expected row to have 1, 2, or 3 parts separated by space in "${row}"`,
  );
}

function parseRow(
  value: string,
  indexRef: number,
): {
  position: number;
  size: number | undefined;
  key: string | number;
  type: "object" | "array";
} {
  if (value.startsWith('"')) {
    let index = 0;
    do {
      index++;
    } while (
      index < value.length &&
      (value[index] !== '"' || value[index - 1] === "\\")
    );
    if (index >= value.length) {
      throw new Error(
        `FSON parse error at row ${indexRef}: expected closing quote for key in "${value}"`,
      );
    }
    const key = JSON.parse(value.slice(0, index + 1));
    const rest = value.slice(index + 1).trim();
    const [position, size] = parseArrayPosition(rest, indexRef);
    return {
      position,
      size,
      key: key,
      type: "object",
    };
  } else {
    const [position, size] = parseArrayPosition(value, indexRef);
    return {
      position,
      size,
      key: indexRef,
      type: "array",
    };
  }
}

export function parseRootRow(str: string) {
  const parsed = parseObjectPosition(str, 0) as [string, number, number];

  const [rootType, rootPosition, rootSize] = parsed;

  if (rootType !== ROOT_OBJ && rootType !== ROOT_ARRAY) {
    throw new Error(
      "FSON parse error: expected first line to start with '.' or '_'",
    );
  }
  if (isNaN(rootPosition)) {
    throw new Error(
      "FSON parse error: expected second element of first line to be a number",
    );
  }
  if (isNaN(rootSize)) {
    throw new Error(
      "FSON parse error: expected third element of first line to be a number",
    );
  }

  return {
    type: rootType,
    position: rootPosition,
    size: rootSize,
  };
}

export function parse(str: string): any {
  const splitted = str.split("\n");
  const root = parseRootRow(splitted[0]);

  const valueSeparatorIndex = splitted.indexOf("-");
  const keyMaps = splitted.slice(0, valueSeparatorIndex);
  const valueMap = splitted.slice(valueSeparatorIndex + 1);
  const seen = new Set<number>();
  const objMap = new Map<number, any>();

  const constructed = {
    root: root.type === ROOT_OBJ ? {} : [],
  };

  const states = [
    {
      position: root.position,
      size: root.size,
      parent: constructed as any,
      key: "root" as number | string,
    },
  ];
  let indexRef = 0;
  while (states.length) {
    const current = states.shift()!;
    const { position, size, parent, key } = current;
    if (seen.has(position)) {
      parent[key] = objMap.get(position);
      continue;
    }
    seen.add(position);
    const rows = keyMaps.slice(position, position + size);
    for (const row of rows) {
      const parsedRow = parseRow(row, ++indexRef);
      if (typeof parsedRow.size === "undefined") {
        // primitive
        const value = JSON.parse(valueMap[parsedRow.position]);

        if (Array.isArray(parent[key])) {
          parent[key].push(value);
        } else {
          parent[key][parsedRow.key] = value;
        }
        continue;
      }

      const peekType = parseRow(
        keyMaps.slice(
          parsedRow.position,
          parsedRow.position + parsedRow.size,
        )[0],
        indexRef,
      );

      const innerParent = peekType.type === "object" ? {} : [];
      if (Array.isArray(parent[key])) {
        const arrayKey = parent[key].length;
        parent[key].push(innerParent);
        states.push({
          position: parsedRow.position,
          size: parsedRow.size,
          parent: parent[key],
          key: arrayKey,
        });
      } else {
        parent[key][parsedRow.key] = innerParent;
        states.push({
          position: parsedRow.position,
          size: parsedRow.size,
          parent: parent[key],
          key: parsedRow.key,
        });
      }
    }
  }
  return constructed.root;
}
