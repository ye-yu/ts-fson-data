# FSON Data

`fson-data` is a small package for encoding JavaScript objects and arrays into a compact, line-based FSON format and decoding them back.

## Usage

```ts
import FSON from 'fson-data';

const obj = {
  id: 1001,
  username: 'rafli3',
  profile: {
    firstName: 'Raflie',
    lastName: 'Zainuddin',
  },
};

const fsonText = FSON.stringify(obj);
const decoded = FSON.parse(fsonText);
```

You can also import the functions directly:

```ts
import { stringify, parse } from 'fson-data';

const fsonText = stringify(obj);
const decoded = parse(fsonText);
```

## What `.fson` looks like

A `.fson` file is plain text with three sections:

1. Root header line
   - `.` for object root
   - `_` for array root
   - format: `<root> <position> <size>`
2. Key map rows
   - Object property rows use quoted keys: `"key" <position> <size>` for nested values or `"key" <valueIndex>` for primitives.
   - Array item rows use only position information: `<position> <size>` for nested children or `<valueIndex>` for primitives.
3. A separator line containing `-`
4. Value section
   - One primitive value per line, with JSON-escaped strings or raw numbers/booleans/null.

Example from `tests/fson.ts` output:

```text
. 1 13
"id" 3
"username" 4
"email" 5
"isActive" 2
"age" 6
"phone" 0
"profile" 14 5
"roles" 19 2
"skills" 21 2
"education" 23 1
"projects" 24 2
"preferences" 26 3
"lastLogin" 37
"firstName" 7
"lastName" 8
"gender" 9
"dateOfBirth" 10
"location" 29 3
15
16
32 3
35 3
38 4
42 4
46 4
"notifications" 50 3
"theme" 35
"language" 36
"country" 11
"city" 12
"coordinates" 53 2
"name" 17
"level" 18
"yearsExperience" 19
"name" 20
"level" 21
"yearsExperience" 22
"degree" 23
"institution" 24
"year" 25
"graduated" 2
"name" 26
"status" 27
"technologies" 55 2
"budget" 30
"name" 31
"status" 32
"technologies" 57 2
"budget" 0
"email" 2
"sms" 1
"push" 2
"lat" 13
"lng" 14
28
29
33
34
-
null
false
true
1001
"rafli3"
"rafli@example.com"
29
"Raflie"
"Zainuddin"
"male"
"1996-05-12"
"Malaysia"
"Kuala Lumpur"
3.139
101.6869
"user"
"admin"
"JavaScript"
"advanced"
5
"PyLang"
"intermediate"
3
"Bachelor of Computer Science"
"University Malaya"
2018
true
"Inventory System"
"completed"
"Node.js"
"MongoDB"
15000.75
"AI Chatbot"
"in-progress"
"MLStack"
"TensorFlow"
null
"dark"
"en"
"2026-06-10T14:35:22Z"
```

The first line means the root is an object, with its children starting at row 1 and containing 13 top-level entries. After the `-` separator, each line is a primitive value referenced by the earlier key map rows.

## Same references and circular references

`FSON.stringify()` can serialize inputs that contain:

- repeated object/array references (same object referenced from multiple places)
- circular references (an object or array referencing itself directly or indirectly)

Shared references are encoded by pointing duplicate entries back to the first occurrence and reconstructed during parsing. Circular references are also preserved in the same map structure, so `FSON.parse()` can rebuild reference graphs from `.fson` that was created with `FSON.stringify()`.

## Package exports

The package exports a default object and named functions:

```ts
import FSON from 'fson-data';
FSON.stringify(obj);
FSON.parse(fsonText);
```

```ts
import { stringify, parse } from 'fson-data';
stringify(obj);
parse(fsonText);
```
