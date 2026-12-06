---
name: cheat-status
description: 只读扫描当前内容项目的 .cheat-state.json、predictions/、videos/ 与 candidates.md，输出库存 Buffer 红绿灯、到期复盘清单、校准置信度进度条与黄金三角健康状态。触发词：“状态”、“看板”、“status”、“我现在该做什么”。
---

# cheat-status — 黄金三角运营状态看板（纯只读无副作用）

任何时刻均可调用，**严禁修改任何文件**。

## 执行步骤

1. 读取 `.cheat-state.json`（若不存在，直接提示运行 `初始化`）。
2. 扫描 `predictions/*.md`（统计真实完成复盘的样本数、检查到期 `pending_retros`、检查超过 30 天未发布的陈旧 `in_progress_session`）、`videos/`（检查最早存货积压天数及未完成 `av-review.md` 成片审片的存货）、`candidates.md`（各 tier 数量）与 `rubric_notes.md`（行数是否超 600 行清算线）。
3. 按紧急度排序输出行动建议（每条附可直接说的触发口令）：
   - 🚨 断更红灯 / 到期未复盘（已过 `T+3d`）
   - ⚠️ 连续同向预测偏差 `>= 3` 次或极端反例（提示 `升级 rubric`）
   - ⚠️ 自评污染标记 `last_prediction_self_scored == true` 或对标未导入 `benchmark_status == "pending"`
   - 🎬 已拍存货尚未做 Gemini 成片视听门控的提醒
   - 📊 校准里程碑（满 5 篇提示首次 `cheat-bump`，满 10 篇提示切换分位数桶，满 30 篇提示可选 SQLite 索引）
