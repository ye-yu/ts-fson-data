import { parse } from "./parse.ts";
import { stringify } from "./stringify.ts";

const FSON = {
  stringify,
  parse,
};

export default FSON;
export { stringify, parse };
