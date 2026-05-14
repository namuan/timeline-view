#!/usr/bin/env node
/**
 * build.js — Bundle a .mw file into a self-contained HTML file.
 *
 * Usage:
 *   node build.js                    # uses pr-timeline-2026.mw → index.html
 *   node build.js -i data.mw -o out.html
 */

const fs = require('fs')
const path = require('path')

const TEMPLATE = path.join(__dirname, 'index.html')

function escapeJS(str) {
  return str
    .replace(/\\/g, '\\\\')
    .replace(/`/g, '\\`')
    .replace(/\$/g, '\\$')
}

function build(mwFile, outFile) {
  const mw = fs.readFileSync(mwFile, 'utf-8')
  let html = fs.readFileSync(TEMPLATE, 'utf-8')

  // Remove any existing __INLINED_MW injection
  html = html.replace(/<script>window\.__INLINED_MW = `[\s\S]*?`<\/script>\s*/g, '')

  // Inject fresh
  const inject = `<script>window.__INLINED_MW = \`${escapeJS(mw)}\`</script>`
  html = html.replace('</head>', inject + '</head>')

  fs.writeFileSync(outFile, html, 'utf-8')
  console.log(`Built ${outFile} (${(fs.statSync(outFile).size / 1024).toFixed(0)} KB) — open directly in your browser`)
}

const args = process.argv.slice(2)
let mwFile = 'pr-timeline-2026.mw'
let outFile = 'index.html'

for (let i = 0; i < args.length; i++) {
  if (args[i] === '-i') mwFile = args[++i]
  else if (args[i] === '-o') outFile = args[++i]
  else if (args[i] === '--help' || args[i] === '-h') {
    console.log('Usage: node build.js [-i input.mw] [-o output.html]')
    process.exit(0)
  }
}

build(mwFile, outFile)
