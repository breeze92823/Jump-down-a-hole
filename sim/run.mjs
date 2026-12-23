// npm run sim            plays the whole game with src/hole/balance.ts, checks the
//                        pacing rules and writes docs/HOLE_SIMULATION.md
// npm run sim -- --tune  first re-fits every layer's `price` to its `opensAt`
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const BALANCE = 'src/hole/balance.ts'
const BUNDLE = resolve('node_modules/.cache/hole-sim.mjs')
let version = 0
async function load() {
  await build({ entryPoints: ['sim/report.ts'], bundle: true, platform: 'node', format: 'esm', outfile: BUNDLE, logLevel: 'warning' })
  return import(`${pathToFileURL(BUNDLE)}?v=${version++}`)
}

let sim = await load()
if (process.argv.includes('--tune')) {
  const prices = sim.tune()
  let i = 0
  const text = readFileSync(BALANCE, 'utf8').replace(/(toughness: \d+, price: )[\d.]+/g, (_, head) => head + prices[i++])
  if (i !== prices.length) throw new Error(`Found ${i} layer prices, expected ${prices.length}`)
  writeFileSync(BALANCE, text)
  console.log('New prices:', prices.join(' '))
  sim = await load()
}
const { markdown, checks } = sim.report()
writeFileSync('docs/HOLE_SIMULATION.md', markdown)
for (const c of checks) console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${c.rule}: ${c.result}`)
process.exitCode = checks.every((c) => c.ok) ? 0 : 1
