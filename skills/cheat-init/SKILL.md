---
name: cheat-init
description: 初始化 cheat-on-content 视频运营校准项目。当用户首次说“初始化”、“init”、“首次使用”或当前工作区缺少 .cheat-state.json 时激活，完成交互问答、目录脚手架创建以及钩子与抖音 CLI 环境自检。
---

# cheat-init — 项目初始化与脚手架搭建

插件根目录：`~/.gemini/config/plugins/cheat-on-content`
模板目录：`~/.gemini/config/plugins/cheat-on-content/skills/cheat-on-content/templates`
初始量表目录：`~/.gemini/config/plugins/cheat-on-content/skills/cheat-on-content/starter-rubrics`

## 执行步骤

### Phase 0：检测当前工作区状态
1. 检查当前工作区根目录是否已有 `.cheat-state.json`：
   - 若已存在，明确提示用户并询问是否确认重置配置（绝不静默覆盖）。
   - 若不存在，继续 Phase 1。

### Phase 1：管理预期（直白说明）
向用户简要说明两件事：
1. **前 5 篇属于冷启动数据采集期**（预测误差约 `±50%`，核心价值是建立盲预测与复盘纪律，系统会用 🔴🟠🟡🟢🔵 如实标注置信度）。
2. **本系统已启用黄金三角分工**：**DSH** 审本土痛点与梗、**GPT** 审叙事结构与统计审计、**Gemini** 审 `.mp4` 成片视听与编排 `douyin-open-cli`。强烈建议稍后导入 3–10 条对标账号作品作为初始锚点。

### Phase 2：收集核心配置（使用 `ask_question` 或简明逐项确认）
收集以下 5 项决策并映射为标准枚举值：
1. **内容形态 `content_form`**：
   - `"opinion-video"`（观点/口播视频，默认推荐，`rubric_form_mismatch: false`）
   - `"tutorial-builder"` / `"long-essay"` / `"short-text"` / `"podcast"` / `"other"` / `"mixed"`（其余标 `rubric_form_mismatch: true`）
2. **典型视频时长 `typical_duration_seconds`**：`30`（<1min）/ `90`（1–3min）/ `240`（3–5min，默认）/ `450`（5–10min）/ `900`（10min+）
3. **目标发布频率 `target_publish_cadence_days`**：`1`（日更）/ `2`（隔日更）/ `7`（周更）/ `null`（灵活节奏，关闭断更红灯）
4. **账号历史与平台**：
   - 是否发过作品（未发过则 `calibration_samples: 0`；已发过询问是否用 `douyin-open-cli video list` 拉取最近作品作为非盲历史参考 `Reconstructed retrospective`）
   - 数据回收默认设为 `"adapter"`，`enabled_perf_adapters: ["douyin-open-cli"]`
5. **对标账号计划 `benchmark_status`**：
   - `"now"`（脚手架建完后立即接力执行 `cheat-learn-from`，落盘后改为 `"imported"`）
   - `"pending"`（稍后导入，`cheat-status` 会提醒）
   - `"none"`（跳过对标，纯等权 `v0` 起步）

### Phase 3：创建项目脚手架（边创建边说明用途）
1. **`.gitignore`**：从 `templates/gitignore.template` 复制（若已有 `.gitignore` 则追加缺失敏感项 `.auth*/`、`.cheat-secrets.json`、`.cheat-cache/`，保留 `scripts/`、`predictions/`、`videos/` 入库作不可变历史）。
2. **`.cheat-state.json`**：写入完整 JSON 状态（`schema_version: "1.4"`, `skill_version: "1.0.0-agy"`, `rubric_version: "v0"`, `hooks_installed: true`, 本地 `+08:00` ISO 时间戳 `initialized_at` 等）。
3. **`rubric_notes.md`**：根据 `content_form` 从 `starter-rubrics/<form>-zero.md` 复制（默认 `opinion-video-zero.md`，仅含通用公式、8 维定义与比率桶方案，严禁含实绩）。
4. **`rubric-memo.md`**：从 `templates/rubric-memo.template.md` 复制（专存复盘观察与升级 Memo）。
5. **`script_patterns.md`**、**`audience.md`**、**`WORKFLOW.md`**、**`STATUS.md`**（以及当 `benchmark_status != "none"` 时的 **`benchmark.md`**）：从 `templates/` 复制对应骨架。
6. **创建四个标准目录**：`scripts/`、`predictions/`、`videos/`、`samples/`（各放空 `.gitkeep`）。

### Phase 4：环境与黄金三角健康自检（必跑，如实汇报）
1. **插件钩子自检**：将一段模拟修改 `predictions/_test.md` 中 `## 预测` 段的 JSON 通过 stdin 喂给 `node "$HOME\.gemini\config\plugins\cheat-on-content\scripts\hook-immutability.mjs"`（测试模拟或验证脚本返回 `decision: "deny"`），确认防篡改锁正常。
2. **子代理连通性自检**：调用 `dsh_health_check` 与 `claude_health_check`（零 Token 探针），确认 **DSH** 与 **GPT** 均在线。
3. **抖音 CLI 检测**：检查 `$env:LOCALAPPDATA\douyin-open-cli\bin\douyin-open-cli.exe` 是否存在，以及 `auth status` 登录状态（若未登录仅温和提示“后续需要拉对标或发作品时可扫码登录”，不阻塞初始化）。

### Phase 5：收尾与下一步引导
- 若用户选择了“现在导对标”，无缝进入 `cheat-learn-from`。
- 否则输出清晰的日常口令速查表（`找选题` → `打分这篇` → `启动预测` → `拍了（含成片视听审片）` → `已发布` → `复盘`）。
