---
name: cheat-predict
description: 为定稿生成不可变的盲预测日志（predictions/*.md）。包含盲度硬自检、DSH+GPT 净室双盲会诊、分歧人工裁定、同档时长锚点对比、概率分布桶与反事实假设，落盘后由插件钩子物理锁死预测段。触发词：“启动预测 [路径]”、“start prediction”、“给这稿子打分并预测”。
---

# cheat-predict — 黄金三角双盲预测与不可变落盘

严格执行 [blind-prediction-protocol.md](../cheat-on-content/references/blind-prediction-protocol.md)。一旦见过该作品发布后的任何真实表现数据，严禁写盲预测（只能改走 `_redo.md` 记为 `Reconstructed retrospective`）。

## 执行流程

### Phase 0：盲度硬自检与 v1/v2 模式判定
1. **规范化草稿路径**：确认输入在 `scripts/<YYYY-MM-DD>_<id>_<short>.md`（若在外部路径，询问用户并协助归档到 `scripts/`，`<id>` 为首次内容 `sha256` 前 12 位）。
2. **盲度核验**：
   - 询问用户该作品是否已发布、是否看过任何播放/点赞/评论数据；同时自检当前对话上下文是否出现过该作品的实绩数字。
   - 若已发满 `RETRO_WINDOW_DAYS`（默认 3 天）或已见过任何数据 → **立即拒绝写盲预测**，引导走 `_redo.md` 档案路径。
3. **v1 / v2 自动检测**：
   - 检查 `predictions/<同名>.md` 是否存在且已含 `## 预测` 段：
     - 不存在 → **v1 新建模式**（`Prediction Basis: pre_shoot`）。
     - 已存在 → **v2 追加模式**（`Prediction Basis: post_shoot_pre_publish`，对比新旧 `Script Hash`，仅在 `## 复盘` 前插入 `## 预测 v2`，绝不覆盖 v1）。

### Phase 1：净室准备 + DSH & GPT 双盲会诊
1. 读取 `.cheat-state.json` 获取 `rubric_version`、`calibration_samples`、`typical_duration_seconds`、`baseline_plays`，派生当前 Confidence 等级，并核对稿件字数是否与目标时长严重偏离（偏差 >50% 时提醒用户）。
2. 运行净室准备脚本：
   ```powershell
   node "$HOME\.gemini\config\plugins\cheat-on-content\scripts\prepare-blind-room.mjs" --project "<项目根绝对路径>" --script "<草稿路径>"
   ```
3. 读取脚本生成的 `dshPromptPath` 与 `gptPromptPath` 纯文本内容分别作为 `task`（由确定性代码从脱敏白名单与原稿拼接，零后视污染且单轮极速返回），以 `blindRoomDir` 为 `cwd`、`permissionMode: "read-only"`，**并发调用**：
   - `subagent_dsh`（DeepSeek — 痛点与梗组主审：`ER`, `SR`, `QL`, `SAT`, 及可选 `MS`, `TS`）
   - `subagent_claude`（GPT，省略 `model`，设 `ephemeral: true` — 结构与留存组主审：`HP`, `NA`, `CD`）
   *(仅当用户显式传 `--skip-blind` 时才允许跳过子代理，此时必须在 `.cheat-state.json` 标记 `last_prediction_self_scored: true`。)*

### Phase 2：跨模型分歧裁定（`|DSH - GPT| >= 2`）
1. 按黄金三角主审规则生成默认建议分表，并记录全维度 `BlindScore Disagreement`（含 `{dim, owner, primary_score, dsh, gpt, delta}`）。
2. 若任一维度 `|DSH - GPT| >= 2`，先向用户展示分歧对照表（双方打分与原文证据）：
   - `a)` 采信专长主审默认分
   - `b)` 采信另一方模型分
   - `c)` 用户手动指定该维度分数（记入 `User Override`）

### Phase 3：锚点对比 + 概率分布桶 + 反事实与关键假设（Gemini 主控编排）
1. **锚点对比**：扫描 `predictions/*.md`（排除 `Reconstructed`），优先在时长 `±20%` 内找 2–4 个 `composite ±0.5` 的已复盘样本列对照表；若样本不足 2 个，保留 `## 锚点对比` 标题并诚实写明 `N/A（冷启动样本不足）`。
2. **Bucket 与概率分布**：按 `rubric_notes.md` 当前桶方案（第 1 篇默认桶 / 第 2–4 篇比率桶 / 成熟期绝对或分位桶）给出最可能桶、桶内中枢点估计，以及**总和严格为 100%** 的各桶概率分布（样本少时分布必须更平缓，主桶通常 35%–60%，严禁虚报 90%+）。
3. **反事实场景与关键校准假设**：明确写出落入高桶/主桶/低桶/崩盘桶分别验证或推翻哪条维度假设，并写明相对上一篇/锚点的倍数赌注。

### Phase 4：落盘前完整草案 Review（必经确认）
在写文件前（因为一旦落盘钩子就会锁死预测段！），向用户一次性展示完整预测草案。
- 用户回 `ok` / `确认` → 进入 Phase 5 落盘。
- 用户调整某维度或中枢数值 → 连锁重算 `composite` 与概率分布（原 AI 值与用户修改值记入 `User Override`），再次确认后落盘。

### Phase 5：不可变落盘与状态更新
1. 参考 `templates/prediction.template.md` 写入：
   - **v1 模式**：用 `write_file` 创建 `predictions/<YYYY-MM-DD>_<id>_<short>.md`，头部完整记录 `BlindScored By: dsh+gpt-golden-triangle` 与 `BlindScore Disagreement` JSON，末尾必须包含占位的 `## 复盘` 段（供钩子识别锁定边界）。
   - **v2 模式**：用 `edit_file` 匹配 `## 复盘`，在其上方插入 `## 预测 v2 (replaces v1; basis=post_shoot_pre_publish)` 完整块并原样保留 `## 复盘`（插件钩子会自动校验 v1 段前缀一字未改后放行）。
2. 更新 `.cheat-state.json` 的 `in_progress_session`（若走了正常双盲且上次 `last_prediction_self_scored` 为 `true`，在此重置为 `false`）。
3. 输出落盘路径、锁定提示与下一步指引（拍完剪完后说 `拍了 scripts/...` 进入成片多模态视听门控）。
