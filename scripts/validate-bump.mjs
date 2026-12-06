import { readFileSync } from 'node:fs'

/**
 * Deterministic statistical validator for `/cheat-bump --propose`.
 * Input JSON format:
 * {
 *   "threshold": 0.8,
 *   "samples": [
 *     { "id": "abc", "title": "...", "old_composite": 8.24, "new_composite": 9.11, "actual_plays": 711000 }
 *   ]
 * }
 */
function assignRanksDesc(values) {
  const indexed = values.map((v, idx) => ({ v, idx })).sort((a, b) => b.v - a.v)
  const ranks = new Array(values.length)
  let i = 0
  while (i < indexed.length) {
    let j = i
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) j++
    const avgRank = (i + 1 + (j + 1)) / 2
    for (let k = i; k <= j; k++) ranks[indexed[k].idx] = avgRank
    i = j + 1
  }
  return ranks
}

function spearman(x, y) {
  const n = x.length
  if (n < 2) return 1
  const rx = assignRanksDesc(x)
  const ry = assignRanksDesc(y)
  const meanX = rx.reduce((s, v) => s + v, 0) / n
  const meanY = ry.reduce((s, v) => s + v, 0) / n
  let num = 0
  let denX = 0
  let denY = 0
  for (let i = 0; i < n; i++) {
    const dx = rx[i] - meanX
    const dy = ry[i] - meanY
    num += dx * dy
    denX += dx * dx
    denY += dy * dy
  }
  const den = Math.sqrt(denX * denY)
  return den === 0 ? 0 : Number((num / den).toFixed(4))
}

function main() {
  const inputPath = process.argv[2]
  if (!inputPath) {
    console.error('usage: node validate-bump.mjs <bump-rescores.json>')
    process.exit(2)
  }

  const data = JSON.parse(readFileSync(inputPath, 'utf8'))
  const threshold = typeof data.threshold === 'number' ? data.threshold : 0.8
  const samples = Array.isArray(data.samples) ? data.samples : []
  if (samples.length < 3) {
    console.log(
      JSON.stringify({
        ok: false,
        passed: false,
        reason: `校准样本数不足（当前 ${samples.length}，最少需要 3 篇才能计算排序一致性）。`,
      }),
    )
    process.exit(1)
  }

  const oldScores = samples.map((s) => Number(s.old_composite))
  const newScores = samples.map((s) => Number(s.new_composite))
  const actuals = samples.map((s) => Number(s.actual_plays))

  const oldRanks = assignRanksDesc(oldScores)
  const newRanks = assignRanksDesc(newScores)
  const actualRanks = assignRanksDesc(actuals)

  let withinOne = 0
  const table = samples.map((s, idx) => {
    const delta = Math.abs(newRanks[idx] - actualRanks[idx])
    if (delta <= 1.0) withinOne++
    return {
      id: s.id,
      title: s.title,
      old_composite: oldScores[idx],
      new_composite: newScores[idx],
      actual_plays: actuals[idx],
      old_rank: oldRanks[idx],
      new_rank: newRanks[idx],
      actual_rank: actualRanks[idx],
      rank_delta: delta,
    }
  })

  const rankConsistency = Number((withinOne / samples.length).toFixed(4))
  const regressions = []
  for (let i = 0; i < samples.length; i++) {
    for (let j = i + 1; j < samples.length; j++) {
      // Ignore near-ties in actual plays (<15% difference is platform traffic noise)
      const hi = Math.max(actuals[i], actuals[j])
      const lo = Math.min(actuals[i], actuals[j])
      if (lo > 0 && hi / lo < 1.15) continue
      const actualDiff = actuals[i] - actuals[j]
      const oldDiff = oldScores[i] - oldScores[j]
      const newDiff = newScores[i] - newScores[j]
      const oldCorrect = (actualDiff > 0 && oldDiff > 0) || (actualDiff < 0 && oldDiff < 0)
      const newReversed = (actualDiff > 0 && newDiff < 0) || (actualDiff < 0 && newDiff > 0)
      if (oldCorrect && newReversed) {
        regressions.push({
          pair: [samples[i].title || samples[i].id, samples[j].title || samples[j].id],
          actual: [actuals[i], actuals[j]],
          old_composite: [oldScores[i], oldScores[j]],
          new_composite: [newScores[i], newScores[j]],
        })
      }
    }
  }

  const pairwiseNoRegression = regressions.length === 0
  const spearmanOld = spearman(oldScores, actuals)
  const spearmanNew = spearman(newScores, actuals)
  const passed = rankConsistency >= threshold && pairwiseNoRegression

  console.log(
    JSON.stringify(
      {
        ok: true,
        passed,
        threshold,
        sample_count: samples.length,
        rank_consistency: rankConsistency,
        spearman_old: spearmanOld,
        spearman_new: spearmanNew,
        pairwise_no_regression: pairwiseNoRegression,
        regressions,
        table,
      },
      null,
      2,
    ),
  )
  process.exit(passed ? 0 : 1)
}

main()
