import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const LATEST_SCHEMA = '1.4'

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

function deriveConfidence(n) {
  const samples = Number.isFinite(n) ? n : 0
  if (samples <= 0) return '🔴 极低（冷启动纯纪律采集）'
  if (samples <= 2) return '🟠 低（中枢 ±50%，看方向不看绝对值）'
  if (samples <= 5) return '🟡 偏低（中枢 ±40%，可作参考）'
  if (samples <= 10) return '🟢 中（中枢 ±25%，可参与决策）'
  if (samples <= 20) return '🟢 较高（中枢 ±15%，量表趋稳）'
  return '🔵 高（中枢 ±10%，数据驱动）'
}

function deriveBufferStatus(shootsCount, cadenceDays) {
  if (cadenceDays == null || !Number.isFinite(Number(cadenceDays))) {
    return {
      label: `📦 库存 Buffer：${shootsCount} 篇（灵活节奏，无断更警戒）`,
      warning: '',
    }
  }
  const c = Number(cadenceDays)
  const bufferDays = shootsCount * c
  if (bufferDays < 1) {
    return {
      label: `📦 库存 Buffer：${shootsCount} 篇 🔴 红（按 ${c}d 节奏 < 1 天预备）`,
      warning: '🚨 **断更警戒**：下个发布日可能断更，今天建议至少拍 1 条稳分稿。',
    }
  }
  if (bufferDays <= 2) {
    return {
      label: `📦 库存 Buffer：${shootsCount} 篇 🟠 橙（约 ${bufferDays} 天预备）`,
      warning: '',
    }
  }
  if (bufferDays <= 5) {
    return {
      label: `📦 库存 Buffer：${shootsCount} 篇 🟢 绿（约 ${bufferDays} 天预备，健康）`,
      warning: '',
    }
  }
  return {
    label: `📦 库存 Buffer：${shootsCount} 篇 🔵 蓝（约 ${bufferDays} 天预备，积压）`,
    warning: '📦 **存货积压**：建议暂停拍摄，优先走发布与 T+3d 复盘。',
  }
}

function computeDueRetros(projectDir, pendingRetros, retroWindowDays = 3) {
  if (!Array.isArray(pendingRetros) || pendingRetros.length === 0) {
    return '⏰ 待复盘：无'
  }
  const nowMs = Date.now()
  let dueCount = 0
  let earliestDate = ''
  for (const rel of pendingRetros) {
    const full = path.resolve(projectDir, String(rel))
    if (!existsSync(full)) continue
    try {
      const text = readFileSync(full, 'utf8')
      const m = text.match(/^\*\*Published at\*\*:\s*(.+)$/m)
      if (m) {
        const pubMs = Date.parse(m[1].trim())
        if (!Number.isNaN(pubMs)) {
          const ageDays = (nowMs - pubMs) / 86400000
          if (ageDays >= retroWindowDays) {
            dueCount++
            const datePart = m[1].trim().slice(0, 10)
            if (!earliestDate || datePart < earliestDate) earliestDate = datePart
          }
        }
      }
    } catch {
      // ignore unreadable file
    }
  }
  if (dueCount > 0) {
    return `⏰ 待复盘：**${dueCount} 篇已到期**（最早发布：${earliestDate}）`
  }
  return `⏰ 待复盘：${pendingRetros.length} 篇（未满 T+${retroWindowDays}d 窗口）`
}

function extractTopCandidates(projectDir) {
  const candPath = path.join(projectDir, 'candidates.md')
  if (!existsSync(candPath)) {
    return '🎯 候选池：（空 — 说「找选题」或「抓热点」补充）'
  }
  try {
    const text = readFileSync(candPath, 'utf8')
    const matches = [...text.matchAll(/^###\s+(?:\[[^\]]+\]\s*)?(.+)$/gm)]
      .slice(0, 3)
      .map((m) => m[1].trim())
    if (matches.length === 0) {
      return '🎯 候选池：（空 — 说「找选题」或「抓热点」补充）'
    }
    return `🎯 候选 Top ${matches.length}：${matches.join(' / ')}`
  } catch {
    return '🎯 候选池：（读取失败）'
  }
}

function main() {
  const raw = readStdin()
  let payload = {}
  try {
    payload = raw ? JSON.parse(raw) : {}
  } catch {
    payload = {}
  }

  const projectDir = findProjectDir(payload)
  if (!projectDir) {
    process.stdout.write('{}')
    return
  }

  let state
  try {
    state = JSON.parse(readFileSync(path.join(projectDir, '.cheat-state.json'), 'utf8'))
  } catch {
    process.stdout.write('{}')
    return
  }

  const schemaVersion = state.schema_version || 'unknown'
  const rubricVersion = state.rubric_version || 'v0'
  const samples = Number(state.calibration_samples || 0)
  const shoots = Array.isArray(state.shoots) ? state.shoots : []
  const pendingRetros = Array.isArray(state.pending_retros) ? state.pending_retros : []
  const retroWindow = Number(state.retro_window_days || 3)

  const buffer = deriveBufferStatus(shoots.length, state.target_publish_cadence_days)
  const retroLine = computeDueRetros(projectDir, pendingRetros, retroWindow)
  const candLine = extractTopCandidates(projectDir)
  const confidence = deriveConfidence(samples)

  const lines = [
    `**🎛️ Cheat on Content · 黄金三角运营看板** *(Rubric \`${rubricVersion}\` | 样本 \`${samples}\` | ${confidence})*`,
    `- ${buffer.label}`,
    `- ${retroLine}`,
    `- ${candLine}`,
    `- 🤝 分工在线：**DSH**（痛点与梗） · **GPT**（叙事结构与审计） · **Gemini**（成片视听与抖音 CLI）`,
  ]

  if (buffer.warning) lines.push(`- ${buffer.warning}`)
  if (schemaVersion !== LATEST_SCHEMA) {
    lines.push(`- ⚠️ Schema 版本为 \`${schemaVersion}\`（期望 \`${LATEST_SCHEMA}\`），建议检查迁移。`)
  }
  if (state.last_prediction_self_scored === true) {
    lines.push(`- ⚠️ 上次预测跳过了双盲子代理（自评污染标记中），下次走正常 \`启动预测\` 自动清除。`)
  }

  const userMarkdown = lines.join('\n')
  const systemText =
    `[cheat-on-content SessionStart 状态注入]\n` +
    `${userMarkdown}\n` +
    `（仅作背景同步：请勿未经用户指令擅自启动子技能，等待用户的本轮具体请求。）`

  process.stdout.write(
    JSON.stringify({
      injectSteps: [
        {
          systemMessage: {
            systemMessage: systemText,
            metadata: {
              user_markdown: userMarkdown,
            },
          },
        },
      ],
    }),
  )
}

main()
