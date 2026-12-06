import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

function readStdin() {
  try {
    return readFileSync(0, 'utf8')
  } catch {
    return ''
  }
}

function resolveDir(raw) {
  if (!raw || typeof raw !== 'string') return null
  let p = raw.trim()
  if (p.startsWith('file://')) {
    try {
      p = fileURLToPath(p)
    } catch {
      p = p.replace(/^file:\/\/\/?/, '')
    }
  }
  return path.resolve(p)
}

function findProjectDir(payload) {
  const candidates = []
  if (payload?.cwd) candidates.push(resolveDir(payload.cwd))
  if (Array.isArray(payload?.workspacePaths)) {
    for (const wp of payload.workspacePaths) {
      const r = resolveDir(wp)
      if (r) candidates.push(r)
    }
  }
  for (const dir of candidates) {
    if (dir && existsSync(path.join(dir, '.cheat-state.json'))) {
      return dir
    }
  }
  return null
}

function main() {
  const raw = readStdin()
  let payload = {}
  try {
    payload = raw ? JSON.parse(raw) : {}
  } catch {
    process.stdout.write('{}')
    return
  }

  const projectDir = findProjectDir(payload)
  if (!projectDir) {
    process.stdout.write('{}')
    return
  }

  try {
    const cacheDir = path.join(projectDir, '.cheat-cache')
    mkdirSync(cacheDir, { recursive: true })

    const eventName = payload.hookEventName || 'unknown'
    const toolName = payload?.toolCall?.name || null
    const filePath = payload?.toolCall?.args?.Path || null
    const hasError = Boolean(payload?.error)
    const promptChars = typeof payload?.lastUserInput === 'string' ? payload.lastUserInput.length : 0

    const record = {
      ts: new Date().toISOString(),
      event: eventName,
      tool: toolName,
      file: filePath ? path.relative(projectDir, filePath).replace(/\\/g, '/') : null,
      error: hasError,
      prompt_chars: promptChars,
      termination_reason: payload?.terminationReason || null,
    }

    appendFileSync(path.join(cacheDir, 'usage.jsonl'), JSON.stringify(record) + '\n', 'utf8')
  } catch {
    // Passive logger must never fail or block the agent loop
  }

  process.stdout.write('{}')
}

main()
