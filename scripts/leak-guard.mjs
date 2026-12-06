import { readFileSync } from 'node:fs'
import { scanRubricLeaks } from './prepare-blind-room.mjs'

function main() {
  const mode = process.argv[2]
  const target = process.argv[3]
  if (!mode || !target) {
    console.error('usage: node leak-guard.mjs <rubric|prompt> <file_or_text>')
    process.exit(2)
  }

  if (mode === 'rubric') {
    const text = readFileSync(target, 'utf8')
    const leaks = scanRubricLeaks(text)
    console.log(JSON.stringify({ ok: leaks.length === 0, leaks }, null, 2))
    process.exit(leaks.length === 0 ? 0 : 1)
  }

  if (mode === 'prompt') {
    const leakRe = /播放量|点赞数|评论数|实绩|实际播放|retro|复盘|\d+(?:\.\d+)?\s*[wW万]/i
    const hit = target.match(leakRe)
    console.log(JSON.stringify({ ok: !hit, matched: hit ? hit[0] : null }))
    process.exit(hit ? 1 : 0)
  }

  console.error(`unknown mode: ${mode}`)
  process.exit(2)
}

main()
