// npm run sync-rules            copies the shared rules into the backend (src/rules)
// npm run sync-rules -- --check only says whether they are the same (exit code 1 if not)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const FILES = ['balance', 'economy', 'fall', 'catalog', 'game']
const to = resolve('../Jump-down-a-hole-backend/src/rules')
const check = process.argv.includes('--check')
let old = 0
if (!check) mkdirSync(to, { recursive: true })
for (const f of FILES) {
  // Node wants file endings in imports.
  const text = `// Copied from the game (src/hole/${f}.ts) by \`npm run sync-rules\`. Do not edit here.\n${readFileSync(`src/hole/${f}.ts`, 'utf8').replace(/\r\n/g, '\n').replace(/from '\.\/(\w+)'/g, "from './$1.js'")}`
  const path = `${to}/${f}.ts`
  if (existsSync(path) && readFileSync(path, 'utf8').replace(/\r\n/g, '\n') === text) continue
  old++
  if (check) console.log(`${f}.ts differs`)
  else writeFileSync(path, text)
}
console.log(check ? (old ? 'Run npm run sync-rules' : 'Backend rules are up to date') : `${old} file(s) copied`)
process.exitCode = check && old ? 1 : 0
