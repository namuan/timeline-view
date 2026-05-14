# PR Timeline — MarkWhen

Generate and visualize pull request lifecycle timelines in [MarkWhen](https://markwhen.com) format.

## Files

| File | Description |
|---|---|
| `index.html` | Self-contained timeline viewer — open directly in browser |
| `generate-pr-data.js` | Generate realistic PR data with correct event sequencing |
| `build.js` | Bundle a `.mw` file into `index.html` |
| `pr-timeline-2026.mw` | Sample data: 60 PRs (39 merged, 10 closed, 11 open) |

## Workflow

```sh
# Generate fresh PR data
node generate-pr-data.js -n 60 -o my-data.mw

# Bundle into self-contained HTML
node build.js -i my-data.mw -o index.html

# Open the viewer
open index.html
```

### Generator options

```
-n, --count N     Number of PRs (default: 60)
-o, --output FILE Output file (default: stdout)
-s, --seed N      Random seed for reproducible output
--year YYYY       Generate data for a specific year
```

### Data model

Each PR follows a strict event sequence enforced by the generator:

```
created → review → [changes → re-review →] approval → merge/close
```

Outcome distribution: ~65% merged, ~20% closed, ~10% open. Review and re-review times follow realistic weighted distributions with weekend avoidance.
