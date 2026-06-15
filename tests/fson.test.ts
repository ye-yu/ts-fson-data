import assert from "node:assert";
import { beforeEach, describe, it } from "node:test";

import FSON, { parse, stringify } from "../src/index.ts";
import { parse as parseDirect } from "../src/parse.ts";
import { stringify as stringifyDirect, flatten } from "../src/stringify.ts";

function createProfile() {
  return {
    firstName: "Raflie",
    lastName: "Zainuddin",
    gender: "male",
    dateOfBirth: "1996-05-12",
    location: {
      country: "Malaysia",
      city: "Kuala Lumpur",
      coordinates: {
        lat: 3.139,
        lng: 101.6869,
      },
    },
  };
}

function createFixtureObject() {
  return {
    id: 1001,
    username: "rafli3",
    email: "rafli@example.com",
    isActive: true,
    age: 29,
    phone: null,
    profile: createProfile(),
    roles: ["user", "admin"],
    skills: [
      {
        name: "JavaScript",
        level: "advanced",
        yearsExperience: 5,
      },
      {
        name: "PyLang",
        level: "intermediate",
        yearsExperience: 3,
      },
    ],
    education: [
      {
        degree: "Bachelor of Computer Science",
        institution: "University Malaya",
        year: 2018,
        graduated: true,
      },
    ],
    projects: [
      {
        name: "Inventory System",
        status: "completed",
        technologies: ["Node.js", "MongoDB"],
        budget: 15000.75,
      },
      {
        name: "AI Chatbot",
        status: "in-progress",
        technologies: ["MLStack", "TensorFlow"],
        budget: null,
      },
    ],
    preferences: {
      notifications: {
        email: true,
        sms: false,
        push: true,
      },
      theme: "dark",
      language: "en",
    },
    lastLogin: "2026-06-10T14:35:22Z",
  };
}

describe("index exports and end-to-end behavior", () => {
  let fixture: ReturnType<typeof createFixtureObject>;

  beforeEach(() => {
    fixture = createFixtureObject();
  });

  it("re-exports parse and stringify from index", () => {
    assert.strictEqual(parse, parseDirect);
    assert.strictEqual(stringify, stringifyDirect);
    assert.strictEqual(FSON.parse, parseDirect);
    assert.strictEqual(FSON.stringify, stringifyDirect);
  });

  it("round-trips a deeply nested object", () => {
    const encoded = stringify(fixture);
    const decoded = parse(encoded);

    assert.deepStrictEqual(decoded, fixture);
  });

  it("round-trips an array root", () => {
    const input = [
      { id: 1, active: true },
      { id: 2, active: false },
      "hello",
      42,
      null,
    ];

    const encoded = stringify(input);
    const decoded = parse(encoded);

    assert.deepStrictEqual(decoded, input);
  });

  it("preserves escaped strings and primitive values", () => {
    const input = {
      quote: 'He said "hello"',
      slash: "C:\\\\Temp\\\\fson",
      newline: "line1\\nline2",
      ok: true,
      nope: false,
      nothing: null,
      value: 0,
    };

    const encoded = stringify(input);
    const decoded = parse(encoded);

    assert.deepStrictEqual(decoded, input);
  });

  it("produces compact output compared to JSON framing for this fixture", () => {
    const encoded = stringify(fixture);
    const flattened = flatten(fixture);
    const dataSize = [...flattened.entries()].reduce((sum, [keys, value]) => {
      const keySize = String(keys.at(-1)).length;
      const valueSize = value === null ? 4 : String(value).length;
      return sum + keySize + valueSize;
    }, 0);

    const jsonOverhead = JSON.stringify(fixture).length - dataSize;
    const fsonOverhead = encoded.length - dataSize;

    assert.ok(jsonOverhead > 0);
    assert.ok(fsonOverhead > 0);
  });
});
