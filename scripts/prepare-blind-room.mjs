import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

function parseArgs(argv) {
  const out = {}
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--project' && argv[i + 1]) {
      out.project = argv[++i]
    } else if (argv[i] === '--script' && argv[i + 1]) {
      out.script = argv[++i]
    } else if (argv[i] === '--rubric' && argv[i + 1]) {
      out.rubric = argv[++i]
    }
  }
  return out
}

export function scanRubricLeaks(text) {
  const lines = text.replace(/\r/g, '').split('\n')
  const leaks = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line || line.startsWith('>')) continue
    if (/^\|\s*(底部|基础盘|命中|小爆|大爆|爆款|现象级|退步|持平)\s*\|/.test(line)) continue
    if (
      /predictions\/[^\s)]+\.md/.test(line) ||
      /实绩\s*[:：]?\s*\d/.test(line) ||
      /实际播放\s*[:：]?\s*\d/.test(line) ||
      /播放(?:量|数)?\s*[:：]\s*\d/.test(line) ||
      (/升级\s*Memo/i.test(line) && /^##\s+v\d/i.test(line))
    ) {
      leaks.push({ line: i + 1, snippet: line.slice(0, 90) })
    }
  }
  return leaks
}

function buildBlindPrompt(roleLabel, rubricText, scriptContent) {
  return [
    `你是黄金三角盲审中的「${roleLabel}」。`,
    `下方仅提供脱敏规则白名单 <RUBRIC_NOTES> 与待审拍前文稿 <SCRIPT_DRAFT>，不包含任何发布后实绩或历史上下文。`,
    `请严格按 <RUBRIC_NOTES> 当前生效的评分维度（含 ER, SR, QL, SAT, HP, NA, CD, AB，以及若已启用的 MS/TS），对 <SCRIPT_DRAFT> 逐维给出 0-5 整数分、置信度（high|medium|low）以及 30 字以内引用原文词句的具体理由。`,
    `只输出严格合法的 JSON（不要 Markdown 代码块围栏，根节点必须是 {）：`,
    `{"rubric_version":"v0","dimensions":{"ER":{"score":0,"confidence":"high","reason":"..."},"SR":{"score":0,"confidence":"medium","reason":"..."},"QL":{"score":0,"confidence":"high","reason":"..."},"SAT":{"score":0,"confidence":"high","reason":"..."},"HP":{"score":0,"confidence":"high","reason":"..."},"NA":{"score":0,"confidence":"medium","reason":"..."},"CD":{"score":0,"confidence":"high","reason":"..."},"AB":{"score":0,"confidence":"medium","reason":"..."}}}`,
    ``,
    `<RUBRIC_NOTES>`,
    rubricText.trim(),
    `</RUBRIC_NOTES>`,
    ``,
    `<SCRIPT_DRAFT>`,
    scriptContent.trim(),
    `</SCRIPT_DRAFT>`,
  ].join('\n')
}

function main() {
  const args = parseArgs(process.argv)
  const projectDir = path.resolve(args.project || process.cwd())
  if (!args.script) {
    console.error(JSON.stringify({ ok: false, error: 'Missing --script <path>' }))
    process.exit(2)
  }

  const scriptPath = path.isAbsolute(args.script)
    ? args.script
    : path.resolve(projectDir, args.script)
  const rubricPath = args.rubric
    ? (path.isAbsolute(args.rubric) ? args.rubric : path.resolve(projectDir, args.rubric))
    : path.join(projectDir, 'rubric_notes.md')

  if (!existsSync(scriptPath)) {
    console.error(JSON.stringify({ ok: false, error: `Script file not found: ${scriptPath}` }))
    process.exit(3)
  }
  if (!existsSync(rubricPath)) {
    console.error(JSON.stringify({ ok: false, error: `Rubric file not found: ${rubricPath}` }))
    process.exit(3)
  }

  const rubricText = readFileSync(rubricPath, 'utf8')
  const leaks = scanRubricLeaks(rubricText)
  if (leaks.length > 0) {
    console.log(
      JSON.stringify({
        ok: false,
        refusal: 'rubric_whitelist_contaminated',
        leaks,
        message: 'rubric_notes.md 存在实绩泄漏信号，请先将实绩与案例抽离至 rubric-memo.md 后再执行净室盲评。',
      }),
    )
    process.exit(1)
  }

  const scriptContent = readFileSync(scriptPath, 'utf8')
  const scriptHash = createHash('sha256').update(scriptContent, 'utf8').digest('hex').slice(0, 12)

  const baseName = path.basename(scriptPath, path.extname(scriptPath))
  const idMatch = baseName.match(/^\d{4}-\d{2}-\d{2}_([a-f0-9]{8,16})_/i)
  const articleId = idMatch ? idMatch[1] : scriptHash

  // Place clean room in OS temp (outside project tree and free of hidden dot-directories like .cheat-cache/.gemini
  // that Claude Code CLI blocks under `--permission-mode dontAsk`).
  const blindRoomDir = path.join(os.tmpdir(), 'cheat-blind-room', articleId)
  mkdirSync(blindRoomDir, { recursive: true })

  for (const entry of readdirSync(blindRoomDir)) {
    try {
      unlinkSync(path.join(blindRoomDir, entry))
    } catch {
      // ignore
    }
  }

  copyFileSync(scriptPath, path.join(blindRoomDir, 'script.md'))
  copyFileSync(rubricPath, path.join(blindRoomDir, 'rubric_notes.md'))

  const dshPromptPath = path.join(blindRoomDir, 'prompt-dsh.txt')
  const gptPromptPath = path.join(blindRoomDir, 'prompt-gpt.txt')
  writeFileSync(dshPromptPath, buildBlindPrompt('本土痛点与传播组主审（DSH）', rubricText, scriptContent), 'utf8')
  writeFileSync(gptPromptPath, buildBlindPrompt('总编剧与结构组主审（GPT）', rubricText, scriptContent), 'utf8')

  console.log(
    JSON.stringify({
      ok: true,
      articleId,
      scriptHash,
      blindRoomDir,
      dshPromptPath,
      gptPromptPath,
      filesStaged: ['script.md', 'rubric_notes.md', 'prompt-dsh.txt', 'prompt-gpt.txt'],
    }),
  )
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('prepare-blind-room.mjs')) {
  main()
}
