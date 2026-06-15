export const PARENT_UNDEFINED = -1;
export const POSITION_UNDEFINED = -2;

export const ROOT_OBJ = ".";
export const ROOT_ARRAY = "_";
export const CELL_SEPARATOR = " ";

export type FSONHeader = [typeof ROOT_OBJ | typeof ROOT_ARRAY, number, number];
export type FSONKeyRefs = (string | number)[];

export type FSONPrimitive = string | number | boolean | null;
export type FSONStagingRefValue = FSONPrimitive | FSONKeyRefs;

export type FSONStagingKeyMap =
  | [string, -2, FSONStagingRefValue]
  | [number, -2, FSONStagingRefValue]
  | [string, number, number]
  | [number, number, number];

export type FSONStagingKeyValueResolvedMap =
  | [string, -2, FSONKeyRefs]
  | [number, -2, FSONKeyRefs]
  | [string, number]
  | [number, number]
  | [string, number, number]
  | [number, number, number];

export type FSONStagingKeyRefResolvedMap =
  | [string, number]
  | [number, number]
  | [string, number, number]
  | [number, number, number];

export type FSONValue = string | number | boolean;

export type FSONStagingRef =
  | [string | number, number, number]
  | [string | number, number, FSONStagingRefValue];
export type FSONStagingValueResolvedRef =
  | [string | number, number, number]
  | [string | number, number, FSONKeyRefs];

export type FSONValueSeparator = ["-"];
export const FSON_VALUE_SEPARATOR: FSONValueSeparator = ["-"];
