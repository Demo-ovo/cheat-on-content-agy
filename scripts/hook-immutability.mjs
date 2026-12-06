import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

function readStdin() {
  try {
    return readFileSync(0, 'utf8')
  } catch {
    return ''
  }
}

function normalizeFsPath(p) {
  if (!p || typeof p !== 'string') return ''
  let resolved = p.trim()
  if (resolved.startsWith('file://')) {
    try {
      resolved = fileURLToPath(resolved)
    } catch {
      resolved = resolved.replace(/^file:\/\/\/?/, '')
    }
  }
  resolved = path.resolve(resolved)
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

function isInsideDir(targetNorm, baseNorm) {
  if (!targetNorm || !baseNorm) return false
  if (targetNorm === baseNorm) return true
  const sep = path.sep
  const prefix = baseNorm.endsWith(sep) ? baseNorm : baseNorm + sep
  return targetNorm.startsWith(prefix)
}

function getWorkspaceRoots(payload) {
  const roots = []
  if (typeof payload?.cwd === 'string' && payload.cwd.trim()) {
    roots.push(payload.cwd.trim())
  }
  if (Array.isArray(payload?.workspacePaths)) {
    for (const wp of payload.workspacePaths) {
      if (typeof wp === 'string' && wp.trim()) roots.push(wp.trim())
    }
  }
  return roots
}

function isInsideAnyWorkspace(targetPath, payload) {
  const roots = getWorkspaceRoots(payload)
  if (roots.length === 0) return false
  const targetNorm = normalizeFsPath(targetPath)
  return roots.some((r) => isInsideDir(targetNorm, normalizeFsPath(r)))
}

function findCheatProjectRoot(filePath) {
  let cur = path.dirname(path.resolve(filePath))
  for (let i = 0; i < 6; i++) {
    if (existsSync(path.join(cur, '.cheat-state.json'))) return cur
    const parent = path.dirname(cur)
    if (parent === cur) break
    cur = parent
  }
  return null
}

function isPredictionMarkdown(filePath) {
  const relParts = path.resolve(filePath).split(path.sep)
  const fileName = relParts[relParts.length - 1] || ''
  if (!fileName.toLowerCase().endsWith('.md')) return false
  const parentDir = (relParts[relParts.length - 2] || '').toLowerCase()
  return parentDir === 'predictions'
}

function isRubricNotes(filePath) {
  return path.basename(filePath).toLowerCase() === 'rubric_notes.md'
}

/**
 * Simulate Antigravity edit_file / write_file in memory so we inspect the EXACT resulting text.
 * Never relies on substring heuristics that can be tricked by boundary-spanning edits.
 */
function simulateResultingContent(toolName, args, origContent) {
  if (toolName === 'write_file') {
    const content = typeof args?.Content === 'string' ? args.Content : ''
    if (args?.Append === true) {
      return { ok: true, nextContent: origContent + content, isOverwrite: false }
    }
    if (args?.Overwrite === true) {
      return { ok: true, nextContent: content, isOverwrite: true }
    }
    // write_file without Append or Overwrite on an existing file fails natively anyway
    return { ok: false, reason: 'existing_file_without_overwrite' }
  }

  if (toolName === 'edit_file') {
    const edits = Array.isArray(args?.Edits) && args.Edits.length > 0
      ? args.Edits
      : [{ Target: args?.Target, Replacement: args?.Replacement }]

    let mutated = origContent
    for (const edit of edits) {
      const target = typeof edit?.Target === 'string' ? edit.Target : ''
      const replacement = typeof edit?.Replacement === 'string' ? edit.Replacement : ''
      if (!target) continue
      if (!mutated.includes(target)) {
        return { ok: false, reason: 'target_not_found' }
      }
      mutated = mutated.split(target).join(replacement)
    }
    return { ok: true, nextContent: mutated, isOverwrite: false }
  }

  return { ok: true, nextContent: origContent, isOverwrite: false }
}

/**
 * Locate the immutable body bounds in a prediction file:
 * - Starts at the first `## 预测...` / `## Prediction...` heading (or `## 输入快照` if present above `## 预测`)
 * - Ends at `## 复盘` / `## Retrospective` (or EOF if missing)
 */
function getPredictionBounds(content) {
  const lines = content.split('\n')
  let offset = 0
  let startIdx = -1
  let hasPredictionHeading = false
  let retroIdx = -1

  for (const line of lines) {
    const trimmed = line.replace(/\r$/, '')
    if (/^##\s+(输入快照|预测|Prediction)([^a-zA-Z]|$)/.test(trimmed)) {
      if (startIdx === -1) startIdx = offset
      if (/^##\s+(预测|Prediction)([^a-zA-Z]|$)/.test(trimmed)) {
        hasPredictionHeading = true
      }
    } else if (hasPredictionHeading && /^##\s+(复盘|Retrospective)([^a-zA-Z]|$)/.test(trimmed)) {
      retroIdx = offset
      break
    }
    offset += line.length + 1
  }

  if (!hasPredictionHeading || startIdx === -1) {
    return null
  }
  const endIdx = retroIdx === -1 ? content.length : retroIdx
  return { startIdx, endIdx, hasRetro: retroIdx !== -1 }
}

/**
 * Normalize line endings for comparison so CRLF vs LF alone doesn't cause false alarms,
 * while still catching any single character change inside the locked prediction body.
 */
function normLf(s) {
  return s.replace(/\r\n/g, '\n')
}

function checkPredictionImmutability(filePath, toolName, args) {
  if (!existsSync(filePath)) {
    // Creating a brand-new prediction file is always allowed
    return { allowed: true }
  }

  const origRaw = readFileSync(filePath, 'utf8')
  const orig = normLf(origRaw)
  const boundsBefore = getPredictionBounds(orig)
  if (!boundsBefore) {
    // File exists without a prediction section yet (e.g. empty placeholder) -> allow writing v1
    return { allowed: true }
  }

  if (toolName === 'write_file' && args?.Append !== true) {
    return {
      allowed: false,
      reason:
        `[cheat-on-content] 🚫 已拦截：禁止使用 write_file 覆盖已有预测文件 (${path.basename(filePath)})。\n` +
        `违反原则 #1（盲预测不可变）：预测一旦落盘，预测段永远不可修改。\n` +
        `• 追加复盘请用 edit_file 修改 "## 复盘" 段；\n` +
        `• 登记发布元数据请用 edit_file 修改顶部 metadata 段；\n` +
        `• 如需重做预测，请新建 "${filePath.replace(/\.md$/i, '_redo.md')}" 并保留原文件。`,
    }
  }

  // Normalize args to LF for deterministic simulation against LF-normalized original
  const normArgs = JSON.parse(JSON.stringify(args || {}), (_k, v) =>
    typeof v === 'string' ? normLf(v) : v,
  )
  const sim = simulateResultingContent(toolName, normArgs, orig)
  if (!sim.ok) {
    // Let the tool itself report target_not_found or missing Overwrite
    return { allowed: true }
  }

  const next = sim.nextContent
  const boundsAfter = getPredictionBounds(next)
  if (!boundsAfter) {
    return {
      allowed: false,
      reason:
        `[cheat-on-content] 🚫 已拦截：本次编辑删除或破坏了 ${path.basename(filePath)} 的 "## 预测" 段！\n` +
        `违反原则 #1（盲预测不可变）。请仅编辑顶部元数据段或 "## 复盘" 段。`,
    }
  }

  const lockedBefore = orig.slice(boundsBefore.startIdx, boundsBefore.endIdx)
  const lockedAfter = next.slice(boundsAfter.startIdx, boundsAfter.endIdx)

  if (lockedBefore === lockedAfter) {
    // Only header metadata (above startIdx) or ## 复盘 / bottom (at/after endIdx) changed!
    return { allowed: true }
  }

  // Special case: `/cheat-predict` v2 mode appends a new `## 预测 v2` block immediately before `## 复盘`
  // while preserving 100% of `lockedBefore` verbatim as a prefix!
  if (lockedAfter.startsWith(lockedBefore)) {
    const appendedBlock = lockedAfter.slice(lockedBefore.length).trim()
    if (/^##\s+(预测|Prediction)\s+v[2-9]\d*/.test(appendedBlock)) {
      return { allowed: true }
    }
  }

  return {
    allowed: false,
    reason:
      `[cheat-on-content] 🚫 已拦截：检测到试图修改 ${path.basename(filePath)} 的锁定预测区（## 预测 ~ ## 复盘 之间）！\n` +
      `违反原则 #1（盲预测不可变）：预测写完落盘后任何字符不可篡改。\n` +
      `替代做法：\n` +
      `• 拍后改稿重判：在 "## 复盘" 之前追加全新的 "## 预测 v2" 段，原 v1 段必须一字不改保留；\n` +
      `• 事后发现笔误：在 "## 复盘" 段注明修正；\n` +
      `• 重新预测：新建 "${filePath.replace(/\.md$/i, '_redo.md')}"。`,
  }
}

function checkRubricWhitelistLeak(filePath, toolName, args) {
  const projectRoot = findCheatProjectRoot(filePath)
  if (!projectRoot) return { allowed: true }

  const orig = existsSync(filePath) ? normLf(readFileSync(filePath, 'utf8')) : ''
  const normArgs = JSON.parse(JSON.stringify(args || {}), (_k, v) =>
    typeof v === 'string' ? normLf(v) : v,
  )
  const sim = simulateResultingContent(toolName, normArgs, orig)
  if (!sim.ok) return { allowed: true }

  const lines = sim.nextContent.split('\n')
  const leaks = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line || line.startsWith('>')) continue
    // Allow bucket boundary definitions (e.g. `| 命中 | 30-100w | 45% |` or `baseline = ...`)
    if (/^\|\s*(底部|基础盘|命中|小爆|大爆|爆款|现象级|退步|持平)\s*\|/.test(line)) continue
    if (
      /predictions\/[^\s)]+\.md/.test(line) ||
      /实绩\s*[:：]?\s*\d/.test(line) ||
      /实际播放\s*[:：]?\s*\d/.test(line) ||
      /播放(?:量|数)?\s*[:：]\s*\d/.test(line) ||
      (/升级\s*Memo/i.test(line) && /^##\s+v\d/i.test(line))
    ) {
      leaks.push(`L${i + 1}: ${line.slice(0, 80)}`)
    }
  }

  if (leaks.length > 0) {
    return {
      allowed: false,
      reason:
        `[cheat-on-content] 🚫 盲测白名单防泄漏拦截（rubric_notes.md）：\n` +
        `rubric_notes.md 是盲评子代理（DSH / GPT）的白名单文件，严禁写入真实样本实绩、predictions/ 链接或升级 Memo！\n` +
        `触发行：\n  ${leaks.slice(0, 3).join('\n  ')}\n` +
        `请将带真实片名与实绩数据的观察记录、升级 Memo 写入 "rubric-memo.md"，在 "rubric_notes.md" 中仅保留抽象通用规则。`,
    }
  }

  return { allowed: true }
}

function main() {
  const raw = readStdin()
  if (!raw.trim()) {
    process.stdout.write(JSON.stringify({ decision: 'allow' }))
    return
  }

  let payload
  try {
    payload = JSON.parse(raw)
  } catch {
    process.stdout.write(JSON.stringify({ decision: 'allow' }))
    return
  }

  const toolName = payload?.toolCall?.name || ''
  const args = payload?.toolCall?.args || {}
  const targetPath = args?.Path || ''

  if (!targetPath || (toolName !== 'edit_file' && toolName !== 'write_file')) {
    process.stdout.write(JSON.stringify({ decision: 'allow' }))
    return
  }

  // Never auto-allow file writes outside the active workspace; defer to Antigravity's native prompt
  const inWorkspace = isInsideAnyWorkspace(targetPath, payload)
  const passDecision = inWorkspace ? 'allow' : 'ask'

  if (process.env.CHEAT_BYPASS_IMMUTABILITY === '1') {
    process.stderr.write('[cheat-on-content] ⚠️ CHEAT_BYPASS_IMMUTABILITY=1 单次放行已记录。\n')
    process.stdout.write(JSON.stringify({ decision: passDecision }))
    return
  }

  if (isPredictionMarkdown(targetPath)) {
    const res = checkPredictionImmutability(targetPath, toolName, args)
    if (!res.allowed) {
      process.stdout.write(JSON.stringify({ decision: 'deny', reason: res.reason }))
      return
    }
  }

  if (isRubricNotes(targetPath)) {
    const res = checkRubricWhitelistLeak(targetPath, toolName, args)
    if (!res.allowed) {
      process.stdout.write(JSON.stringify({ decision: 'deny', reason: res.reason }))
      return
    }
  }

  process.stdout.write(JSON.stringify({ decision: passDecision }))
}

main()
