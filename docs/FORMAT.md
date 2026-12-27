# Historia package format v1

The portable file and repository package have the same JSON shape. All files use UTF-8:

```json
{"narrative":{"version":1},"files":[{"name":"cover.webp","base64":"…"}]}
```

The fragment illustrates the envelope. See [the complete example](example-package.json) for a valid package. The formal JSON Schema uses draft 2020-12. Build to generate `dist/schema/package-v1.json`, or consult the [published schema](https://proftug4.github.io/Historia/schema/package-v1.json).

## Object types

Translations are objects with the keys `pt` and `en`. Both are required. Narrative text allows paragraphs separated by blank lines. No HTML or Markdown interpretation takes place. IDs are lowercase ASCII slugs with single hyphens between components and at most 80 characters. They are unique within their collection. All references are package-local unless a field is explicitly an HTTPS URL.

| Object | Required fields | Optional fields |
|---|---|---|
| Narrative | `version` (integer 1), `id`, bilingual `title`, `summary`, `scope`, `cover` (resource ID), bilingual arrays `regions` and `themes`, and lists `periods`, `categories`, `sources`, `resources`, `events` | `places`, `routes`, `territories`, `entities`, `entityLinks`, `context`, `eventLinks`, `indicators`, `tour` |
| Period | `id`, bilingual `title`, inclusive numeric years `start`, `end` | |
| Category | `id`, bilingual `title` | |
| Source | `id`, string `title`, `publisher`, HTTPS `url` | bilingual `note` |
| Resource | `id`, bilingual `title`, `description`, `kind`, string `creator`, `credit`, `license`, source IDs `sources` | local `file`, HTTPS `rights` |
| Event | `id`, bilingual `title`, `body`, date object `start`, category ID `category`, `certainty`, source IDs `sources` | date `end`, Boolean `approximate`, lists of IDs `places`, `entities`, `resources` |
| Place | `id`, bilingual `title`, `coordinate`, source IDs `sources` | bilingual `body` |
| Route | `id`, bilingual `title`, at least two ordered place IDs `points`, source IDs `sources` | bilingual `body`, event ID `event` |
| Territory | `id`, bilingual `title`, `boundary`, inclusive years `start` and `end`, `geometry` (one or more outer rings of coordinates), source IDs `sources` | bilingual `body` |
| Entity | `id`, bilingual `title`, `body`, `kind`, source IDs `sources` | |
| Entity relation | `id`, entity IDs `from` and `to`, bilingual `body`, `certainty`, source IDs `sources` | |
| Event relation | `id`, event IDs `from` and `to`, `kind`, bilingual `body`, `certainty`, source IDs `sources` | |
| Context entry | `id`, bilingual `title`, `body`, `certainty`, source IDs `sources` | |
| Indicator | `id`, bilingual `title`, `body`, bilingual `columns`, `rows`, `certainty`, source IDs `sources` | bilingual `unit`, integer `chartColumn` |
| Indicator row | bilingual `label`, `cells` (finite numbers or translations), source IDs `sources` | |
| Tour stop | `id`, bilingual `title`, `body`, source IDs `sources` | event ID `event` |

Use `certainty` values `documented`, `estimate`, `interpretation`, `hypothesis`, and `disputed`. Resource kinds are `photograph`, `document`, `map`, `artwork`, `diagram`, and `reconstruction`. Entity kinds are `person`, `institution`, `people`, `organisation`, and `programme`. Event relation kinds are `cause`, `consequence`, `association`, and `comparison`. Boundary kinds are `documented`, `approximate`, and `contemporary`.

## Dates, maps and comparisons

A date is `{"year":-44,"month":3,"day":15}`. Omit unsubstantiated month or day values. There is no year zero. Negative years denote BCE. Use proleptic Gregorian calendar fields for machine ordering and explain any historical calendar difference in the prose. Dates must fall inside the narrative’s outermost period limits. The view positions lower-precision dates at the earliest available point and shows ranges proportionally. Simultaneous events appear on separate lanes.

Coordinates are WGS84 longitude then latitude in decimal degrees. Use a description to note the approximate nature of a location or route. Territory records may overlap in time. Explain the date and evidence underlying each geometry. Omit boundaries where the evidence does not support a polygon at the display scale.

The first table column displays the row label. Each subsequent column needs one value. `chartColumn:1` draws bars from the first data cell, after the row label. Chart values must be fully comparable, nonnegative numbers with a stated unit.

## Files and publication

`files` is an array of unique file names and Base64 strings. Each file must be referenced by a resource and every `resource.file` must be included. Use JPEG, PNG, WebP or PDF under 8 MiB each and at most 24 MiB in total. Names use lowercase ASCII letters, digits and hyphens, with one recognized extension. The cover is a local image. Other resources can use an institutional reference as an external catalogue entry. Files are inert data at import time; PDF resources are offered as downloads.

Place the exported JSON at `content/<narrative.id>/package.json`. Run `npm run validate` and `npm run build`. Keep permanent narrative and event IDs stable. Optional sections are displayed only when their respective lists contain data.
