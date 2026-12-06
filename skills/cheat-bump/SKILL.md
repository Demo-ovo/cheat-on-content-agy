---
name: cheat-bump
description: 提议并验证升级评分公式（完整 rubric bump）或重新校准播放量分桶边界（--bucket-only）。完整升级强制执行净室全池双盲重打、validate-bump.mjs 排序与无回归硬校验，以及 GPT（claude-subagent）跨模型独立防过拟合终审。触发词：“升级 rubric”、“bump rubric”、“更新公式”、“重校桶”。
---

# cheat-bump — 公式进化与分桶重校（最高风控操作）

严格遵循 [bump-validation-protocol.md](../cheat-on-content/references/bump-validation-protocol.md)。分两条互斥路径：`--bucket-only`（确定性重算分桶边界）与 `--propose`（结构性修改维度/权重/归一化常数）。

---

## 路径 A：完整 Rubric 升级（`--propose` 强制 6 步）

### Step 1：门槛检查与完整新方程展开
- 检查 `in_progress_session == null`，且自上次升级后至少新增 1 篇已复盘校准样本（默认建议总校准池 `>= 5` 篇；若因极端反例提前升级，必须显式标注 `judgment-driven` 理由）。
- 将提议展开为完整数学方程（列明全部维度、权重、归一化除数与短板门控项，禁止只写局部变动）。

### Step 2：校准池全量净室双盲重打（严禁跳过或只重算加权和）
1. 临时构造候选版通用规则文件（绝不含实绩），对 `predictions/*.md` 中所有含完整复盘实绩的校准样本（排除 `Reconstructed`），逐篇调用 `prepare-blind-room.mjs` 准备隔离净室。
2. 对每篇样本读取生成的 `dshPromptPath` 与 `gptPromptPath`，通过 **DSH（`subagent_dsh`）+ GPT（`subagent_claude`，`ephemeral: true`）** 在 `read-only` 净室中单轮盲打各维整数分，将汇总表写入 `.cheat-cache/bump-rescores.json`。

### Step 3：确定性统计硬检验（调用 `validate-bump.mjs`）
运行本插件内置校验器计算排序一致性与成对无回归：
```powershell
node "$HOME\.gemini\config\plugins\cheat-on-content\scripts\validate-bump.mjs" "<.cheat-cache/bump-rescores.json 路径>"
```
- **硬门槛**：容差一致率 `rank_consistency >= 0.80`（`|new_rank - actual_rank| <= 1` 比例 `>= 80%`）且 `pairwise_no_regression == true`（旧公式排对的显著样本对在新公式下未颠倒）。任一不达标 → **立即本地拒绝升级**，绝不允许临时调低 `0.80` 阈值。

### Step 4：Channel C — GPT（`subagent_claude`）独立统计与防过拟合终审（强制）
调用 `subagent_claude`（省略 `model`，`permissionMode: "read-only"`），传入新旧方程、`bump-rescores.json`、`validate-bump.mjs` 统计输出及 `rubric-memo.md` 触发观察：
- 要求 GPT 扮演苛刻的独立审稿人，重点审查：
  1. 样本量与维度自由度是否匹配（是否存在针对单条爆款的事后过拟合）？
  2. 新增或调权维度是否与既有维度严重共线？
  3. 明确输出 `PASS` 或 `REJECT` 及 `>= 100` 字严谨理由。
- 若 GPT 判定 `REJECT` → **升级被否决**，将否决理由记入 `rubric-memo.md` 的 `## 被拒升级 log`。

### Step 5：用户最终确认 + 白名单无泄漏落地与清算（Cleanup Pass）
本地与 GPT 双重 `PASS` 后，向用户展示对照表，待用户明确回复 `yes, bump` 后执行：
1. **更新 `rubric_notes.md`**：更新版本号与公式、通用维度定义；**删除**已被吸收或证伪的旧假设；运行 `leak-guard.mjs` 确认零实绩泄漏（钩子也会同步把关）。
2. **追加 `rubric-memo.md`**：完整写入本次 `vN -> vN+1` 升级 Memo（含真实样本重打对照表、派生证据与 GPT 终审原文）。
3. **校准样本留痕**：在每篇已重打的 `predictions/*.md` 最底部追加 `**Re-scored under vN+1 on YYYY-MM-DD**: composite=X.XX -> Y.YY (blind: dsh+gpt)`。
4. **更新 `.cheat-state.json`**：更新 `rubric_version`、`last_bump_at`、`last_bump_self_audited: false`，清空 `consecutive_directional_errors`。

---

## 路径 B：轻量分桶重校（`--bucket-only`）
不改公式、无需重打分。读取校准池全部 `actual_plays`，按样本量自动派生（`N=1..4` 比率桶 / `N=5..9` 中位数绝对桶 / `N>=10` 分位数桶 `{p30, p60, p85, p95}`），经用户确认后更新 `rubric_notes.md` 的 Bucket 表与 `.cheat-state.json` 的 `baseline_plays`（绝不倒改历史预测文件中的旧桶标签）。
