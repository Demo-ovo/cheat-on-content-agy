---
name: cheat-score
description: 对单篇草稿执行轻量探索性双盲打分（DSH 审本土痛点与梗 + GPT 审叙事结构与钩子），仅在聊天中输出评分、主审理由与分歧提示，绝不写入或修改任何预测与状态文件。触发词：“打分这篇 [路径]”、“score this”、“先给稿子打个分”。
---

# cheat-score — 黄金三角双盲探索打分（无副作用）

打分但**不写预测文件、不改 `.cheat-state.json`**，供创作者在定稿前快速评估草稿质量与双模型分歧。

## 执行步骤

### Step 1：前置检查与公式读取
1. 检查当前项目根是否存在 `.cheat-state.json` 与 `rubric_notes.md`（缺失则引导先运行 `cheat-init`）。
2. 读取目标草稿 `<draft-path>` 与 `rubric_notes.md` 中的当前生效公式及维度表。

### Step 2：准备物理隔离净室与脱敏盲评包（Clean-Room Staging）
运行净室准备脚本，自动校验 `rubric_notes.md` 无实绩泄漏，并在系统临时区生成脱离工程树与隐藏目录的独立净室（含确定性拼接的脱敏盲评提示词 `prompt-dsh.txt` 与 `prompt-gpt.txt`）：
```powershell
node "$HOME\.gemini\config\plugins\cheat-on-content\scripts\prepare-blind-room.mjs" --project "<项目根目录绝对路径>" --script "<草稿相对或绝对路径>"
```
脚本输出：`{"ok": true, "blindRoomDir": "...", "dshPromptPath": "...", "gptPromptPath": "...", "articleId": "...", "scriptHash": "..."}`。若报泄漏错误，先提示清理 `rubric_notes.md`。

### Step 3：并发调用 DSH 与 GPT 执行单轮净室盲审
严禁主对话 Gemini 自己拍脑袋打文本分！读取 `dshPromptPath` 与 `gptPromptPath` 的纯文本内容作为各自的 `task`（该内容由确定性脚本仅从 `script.md` 与 `rubric_notes.md` 生成，零对话上下文污染，同时规避了 Claude CLI 在 `dontAsk` 只读模式下对隐藏点目录的访问限制，使单轮推理耗时降至 ~5 秒），以 `blindRoomDir` 为 `cwd`、`permissionMode: "read-only"`，并发调用 `subagent_dsh` 与 `subagent_claude`（省略 `model` 参数，`ephemeral: true`）。

### Step 4：按「黄金三角专长主审制」汇总与分歧检测
解析两个子代理返回的 JSON：
1. **主审采信规则**：
   - **痛点与梗组**（`ER`, `SR`, `QL`, `SAT`, 及可选 `MS`, `TS`）：采信 **DSH（DeepSeek）** 的分数与主理由。
   - **结构与留存组**（`HP`, `NA`, `CD`）：采信 **GPT（`claude-subagent`）** 的分数与主理由。
   - **通用广度**（`AB`，若仍在公式中）：取 `round((DSH + GPT) / 2)`，并在理由中并列双方视角。
2. **跨模型分歧高亮**：计算每个维度的 `delta = |DSH.score - GPT.score|`。凡 `delta >= 2` 的维度，标上 `⚡ 分歧` 徽章，同时列出双方的具体理由，帮助作者看清“辞藻感染力 vs 逻辑兑现度”的反差。
3. **综合分与短板门控计算**：
   - 按 `rubric_notes.md` 当前公式代入采信后的各维整数分算出 `raw_composite`。
   - 若 `HP <= 1`（前 3 秒钩子失效）或 `CD <= 1`（概念过载严重伤完播），提示短板门控折损 `effective_composite = raw_composite × 0.75`。

### Step 5：控制台输出（严禁写文件）
输出清晰表格（维度 | 主审方 | 采信分 | DSH vs GPT | 核心依据），给出 `raw_composite`（及门控提示）与下一步引导（继续改稿或运行 `启动预测` 正式锁盘）。
