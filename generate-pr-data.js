#!/usr/bin/env node
/**
 * generate-pr-data.js
 * Generate realistic GitHub PR timeline data in MarkWhen (.mw) format.
 *
 * Usage:
 *   node generate-pr-data.js                    # 60 PRs, stdout
 *   node generate-pr-data.js -n 100 -o prs.mw   # 100 PRs to file
 *   node generate-pr-data.js --seed 42          # reproducible
 */

const fs = require('fs')

// ── Seeded PRNG (mulberry32) ──────────────────────────────────────
function createRng(seed) {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ── Config ─────────────────────────────────────────────────────────
const defaults = {
  count: 60,
  seed: Math.floor(Math.random() * 100000),
  output: null, // null = stdout
  yearEnd: new Date(),
}

function parseArgs() {
  const args = process.argv.slice(2)
  const cfg = { ...defaults }
  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '-n': case '--count': cfg.count = parseInt(args[++i]); break
      case '-o': case '--output': cfg.output = args[++i]; break
      case '-s': case '--seed': cfg.seed = parseInt(args[++i]); break
      case '--year': cfg.yearEnd = new Date(parseInt(args[++i]), 11, 31); break
      case '--help': case '-h':
        console.log(`Usage: node generate-pr-data.js [options]
Options:
  -n, --count N     Number of PRs to generate (default: 60)
  -o, --output FILE Output file (default: stdout)
  -s, --seed N      Random seed (default: random)
  --year YYYY       Generate data for a specific year
  --help            Show this help`)
        process.exit(0)
    }
  }
  return cfg
}

// ── Date helpers ──────────────────────────────────────────────────
function toDateStr(d) {
  return d.toISOString().slice(0, 10)
}

function toDate(s) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function addDays(d, n) {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

function daysBetween(a, b) {
  return Math.round((b - a) / 86400000)
}

function isWeekend(d) {
  const wd = d.getDay()
  return wd === 0 || wd === 6
}

// ── Templates ─────────────────────────────────────────────────────
const actions = [
  'Add', 'Fix', 'Refactor', 'Update', 'Implement',
  'Improve', 'Remove', 'Migrate', 'Optimize', 'Deprecate',
  'Introduce', 'Rewrite', 'Consolidate', 'Extract', 'Integrate',
]

const targets = [
  'user authentication', 'login redirect bug', 'API client', 'documentation',
  'performance', 'dark mode support', 'memory leak in data pipeline',
  'dependencies', 'unit tests for payment module', 'search functionality',
  'cross-browser compatibility', 'input validation', 'error handling',
  'database queries', 'user list pagination', 'mobile styling',
  'file upload', 'rate limiting', 'README with setup guide',
  'auth token refresh', 'logging middleware', 'caching layer',
  'race condition in concurrent requests', 'data export feature',
  'API documentation', 'state management', 'keyboard shortcuts',
  'null pointer in serializer', 'WebSocket reconnection', 'loading skeletons',
  'CSS grid layout', 'form validation', 'OAuth integration',
  'notification system', 'CI/CD pipeline', 'health check endpoint',
  'config file parser', 'SSR for landing page', 'image optimization',
  'accessibility labels', 'sort order in dropdowns', 'session management',
  'webhook delivery', 'backup rotation script', 'dev container setup',
  'JSON schema validation', 'modal focus trap', 'test coverage for utils',
  'search index rebuild', 'color contrast in dark mode',
]

const authors = ['@alice', '@bob', '@charlie', '@diana', '@eve', '@frank', '@grace', '@henry']

function pick(arr, rng) {
  return arr[Math.floor(rng() * arr.length)]
}

function generateTitle(rng) {
  const pattern = rng()
  if (pattern < 0.4) return `${pick(actions, rng)} ${pick(targets, rng)}`
  if (pattern < 0.65) return `${pick(actions, rng)} ${pick(targets, rng)} in ${pick(['core','admin','api','auth','frontend','backend','mobile','shared'], rng)}`
  if (pattern < 0.8) return `${pick(actions, rng)} ${pick(targets, rng)} (${pick(['part 1','phase 1','redux','take 2','v2'], rng)})`
  return `${pick(['WIP','Draft','RFC'], rng)}: ${pick(actions, rng)} ${pick(targets, rng)}`
}

// ── Timing distributions ──────────────────────────────────────────
function sample(rng, buckets) {
  // buckets: [[prob, val], [prob, val], ...]  probs sum to 1
  const r = rng()
  let acc = 0
  for (const [p, v] of buckets) {
    acc += p
    if (r < acc) return v
  }
  return buckets[buckets.length - 1][1]
}

function nextBusinessDay(d, rng, maxAttempts = 5) {
  let cur = d
  for (let i = 0; i < maxAttempts; i++) {
    if (!isWeekend(cur)) return cur
    cur = addDays(cur, 1)
  }
  return cur
}

// ── Generate one PR's timeline ────────────────────────────────────
function generatePR(prNum, yearStart, yearEnd, rng) {
  // Decide outcome first: merged | closed | open
  const outcomeRoll = rng()
  const outcome =
    outcomeRoll < 0.65 ? 'merged' :
    outcomeRoll < 0.85 ? 'closed' :
                         'open'

  // Creation date: weighted toward weekdays, spread over year
  let created
  for (let attempt = 0; attempt < 20; attempt++) {
    const t = yearStart.getTime() + rng() * (yearEnd.getTime() - yearStart.getTime())
    created = new Date(t)
    // 40% chance of skipping weekends → fewer weekend PRs
    if (!isWeekend(created) || rng() < 0.4) break
  }
  created = nextBusinessDay(created, rng)
  const createdStr = toDateStr(created)

  const author = pick(authors, rng)
  const title = generateTitle(rng)

  const events = []
  const props = {}
  let status = 'open'

  // Event 1: Created
  events.push({
    date: createdStr,
    title: `PR #${prNum} created`,
    tag: 'created',
    props: { author },
  })

  // Time to first review (days)
  const ttr = sample(rng, [
    [0.15, 0],   // same day
    [0.25, 1],   // next day
    [0.20, 2],
    [0.15, 3],
    [0.10, 4],
    [0.08, 5],
    [0.05, 7],
    [0.02, 10],
  ])

  let cursor = addDays(created, ttr)

  // If open, maybe it has no review yet
  if (outcome === 'open' && rng() < 0.3) {
    // No review — just an open PR
    props.status = 'open'
    props.author = author
    props.created = createdStr
    return { prNum, title, start: createdStr, end: createdStr, events, props, status: 'open' }
  }

  // Review might not happen if closed early
  if (outcome === 'closed' && rng() < 0.15) {
    // Closed without any review
    const closeDelay = sample(rng, [[0.3, 0], [0.4, 1], [0.2, 2], [0.1, 3]])
    cursor = addDays(created, closeDelay)
    props.status = 'closed (no merge)'
    props.author = author
    props.created = createdStr
    props.closed = toDateStr(cursor)
    events.push({
      date: toDateStr(cursor),
      title: `PR #${prNum} closed without merge`,
      tag: 'closed',
      props: { reason: pick(['abandoned', 'duplicate', 'superseded', 'no longer needed', 'out of scope'], rng) },
    })
    return { prNum, title, start: createdStr, end: toDateStr(cursor), events, props, status: 'closed' }
  }

  // First review
  if (cursor <= yearEnd) {
    const reviewer = pick(authors.filter(a => a !== author), rng)
    const feedbackTime = daysBetween(created, cursor)
    events.push({
      date: toDateStr(cursor),
      title: 'First review submitted',
      tag: 'review',
      props: { reviewer, feedback_time: `${feedbackTime}d` },
    })

    // Changes requested?
    const needsChanges = outcome === 'closed' ? rng() < 0.6 : rng() < 0.45
    if (needsChanges) {
      cursor = addDays(cursor, 1) // same-day or next-day changes request
      events.push({
        date: toDateStr(cursor),
        title: 'Changes requested',
        tag: 'changes-requested',
        props: { reviewer },
      })

      if (outcome === 'closed') {
        // Maybe closed here
        if (rng() < 0.4) {
          const closeDelay = sample(rng, [[0.4, 0], [0.3, 1], [0.2, 2], [0.1, 3]])
          cursor = addDays(cursor, closeDelay)
          props.status = 'closed (no merge)'
          props.author = author
          props.created = createdStr
          props.closed = toDateStr(cursor)
          events.push({
            date: toDateStr(cursor),
            title: `PR #${prNum} closed without merge`,
            tag: 'closed',
            props: { reason: pick(['abandoned', 'duplicate', 'superseded', 'no longer needed', 'out of scope'], rng) },
          })
          return { prNum, title, start: createdStr, end: toDateStr(cursor), events, props, status: 'closed' }
        }
      }

      // Re-review & approval
      const reReviewDelay = sample(rng, [
        [0.25, 0],
        [0.35, 1],
        [0.25, 2],
        [0.10, 3],
        [0.05, 5],
      ])
      cursor = addDays(cursor, reReviewDelay)
      if (cursor > yearEnd) cursor = yearEnd
      const reReviewTime = reReviewDelay
      events.push({
        date: toDateStr(cursor),
        title: 'Re-review & approval',
        tag: 'approved',
        props: { reviewer, re_review_time: `${reReviewTime}d` },
      })
    } else {
      // Direct approval
      if (rng() < 0.1 && outcome !== 'merged') {
        // Review but no approval and no merge
        props.status = 'stale'
        props.author = author
        props.created = createdStr
        return { prNum, title, start: createdStr, end: toDateStr(cursor), events, props, status: 'stale' }
      }
      events.push({
        date: toDateStr(cursor),
        title: 'Approved',
        tag: 'approved',
        props: { reviewer },
      })
    }

    // Merge or close
    if (outcome === 'merged') {
      const mergeDelay = sample(rng, [
        [0.40, 0],
        [0.30, 1],
        [0.15, 2],
        [0.10, 3],
        [0.05, 5],
      ])
      cursor = addDays(cursor, mergeDelay)
      if (cursor > yearEnd) cursor = yearEnd
      const timeToMerge = daysBetween(created, cursor)
      props.status = 'merged'
      props.author = author
      props.created = createdStr
      props.merged = toDateStr(cursor)
      props.time_to_merge = `${timeToMerge}d`
      events.push({
        date: toDateStr(cursor),
        title: 'Merged to main',
        tag: 'merged',
        props: { merged_by: author },
      })
      return { prNum, title, start: createdStr, end: toDateStr(cursor), events, props, status: 'merged' }
    }

    if (outcome === 'closed') {
      const closeDelay = sample(rng, [[0.3, 0], [0.3, 1], [0.2, 2], [0.15, 3], [0.05, 5]])
      cursor = addDays(cursor, closeDelay)
      if (cursor > yearEnd) cursor = yearEnd
      props.status = 'closed (no merge)'
      props.author = author
      props.created = createdStr
      props.closed = toDateStr(cursor)
      events.push({
        date: toDateStr(cursor),
        title: `PR #${prNum} closed without merge`,
        tag: 'closed',
        props: { reason: pick(['abandoned', 'duplicate', 'superseded', 'no longer needed', 'out of scope'], rng) },
      })
      return { prNum, title, start: createdStr, end: toDateStr(cursor), events, props, status: 'closed' }
    }

    // Open — stop at last event
    props.status = 'open'
    props.author = author
    props.created = createdStr
    return { prNum, title, start: createdStr, end: toDateStr(cursor), events, props, status: 'open' }
  }

  // Fallback — open, no review
  props.status = 'open'
  props.author = author
  props.created = createdStr
  return { prNum, title, start: createdStr, end: createdStr, events, props, status: 'open' }
}

// ── Serialise to MarkWhen ─────────────────────────────────────────
function toMarkwhen(prs, yearStart, yearEnd, seed) {
  const header = `title: GitHub PR Timeline — ${yearStart.getFullYear()}
timezone: UTC
description: Generated PR lifecycle data (seed=${seed}, ${prs.length} PRs, ${yearStart.toISOString().slice(0,10)} / ${yearEnd.toISOString().slice(0,10)})
`

  const lines = [header]

  for (const pr of prs) {
    const tags = pr.status === 'merged' ? ' #merged' :
                 pr.status === 'closed' ? ' #closed' :
                 ' #open'
    lines.push(`## PR #${pr.prNum}: ${pr.title} ${tags}`)

    if (pr.start !== pr.end) {
      lines.push(`${pr.start} / ${pr.end}: PR #${pr.prNum}: ${pr.title}`)
    } else {
      lines.push(`${pr.start}: PR #${pr.prNum}: ${pr.title}`)
    }

    // PR properties
    const propKeys = ['repo', 'author', 'status', 'created', 'merged', 'closed', 'time_to_merge']
    for (const k of propKeys) {
      if (pr.props[k] != null) {
        lines.push(`  ${k}: ${pr.props[k]}`)
      }
    }

    // Events
    for (const ev of pr.events) {
      const tagStr = ev.tag ? ` #${ev.tag}` : ''
      lines.push(`   ${ev.date}: ${ev.title}${tagStr}`)
      const evPropKeys = Object.keys(ev.props)
      for (const k of evPropKeys) {
        lines.push(`    ${k}: ${ev.props[k]}`)
      }
    }

    lines.push('')
  }

  return lines.join('\n')
}

// ── Main ──────────────────────────────────────────────────────────
function main() {
  const cfg = parseArgs()
  const rng = createRng(cfg.seed)

  const yearEnd = cfg.yearEnd
  const yearStart = new Date(yearEnd.getFullYear(), 0, 1)

  // Generate PRs sorted by creation date
  const prs = []
  for (let i = 0; i < cfg.count; i++) {
    const prNum = 100 + i + 1
    prs.push(generatePR(prNum, yearStart, yearEnd, rng))
  }

  // Sort by creation date, then by PR number
  prs.sort((a, b) => a.start.localeCompare(b.start) || a.prNum - b.prNum)

  // Assign sequential titles sorted by date
  // (already have titles assigned, but re-number to match chronological order)
  prs.forEach((pr, i) => {
    pr.prNum = 100 + i + 1
    // Update event titles that reference PR number
    for (const ev of pr.events) {
      ev.title = ev.title.replace(/PR #\d+/, `PR #${pr.prNum}`)
    }
  })

  const output = toMarkwhen(prs, yearStart, yearEnd, cfg.seed)

  if (cfg.output) {
    fs.writeFileSync(cfg.output, output, 'utf-8')
    console.log(`Generated ${cfg.count} PRs → ${cfg.output} (seed=${cfg.seed})`)
  } else {
    console.log(output)
  }
}

if (require.main === 'module') {
  module.exports = { generatePR, toMarkwhen, createRng, defaults }
} else {
  main()
}
