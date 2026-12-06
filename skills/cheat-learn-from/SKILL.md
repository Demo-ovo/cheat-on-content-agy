---
name: cheat-learn-from
description: 从对标账号导入样本（文案 + 互动数据 + 高赞评论 + 主观印象），拆解写作 pattern 与初始 rubric 定性锚点并写入 benchmark.md、script_patterns.md 与 rubric_notes.md。优先支持 douyin-open-cli 免下载提取服务端高质量文案。触发词：“找对标”、“学这个账号”、“拆这几个对标视频”、“learn from”。
---

# cheat-learn-from — 对标账号导入与定性锚点拆解

最少导入 **3 条**样本（推荐 5–10 条，涵盖高表现代表作 / 普通中位 / 低表现三档），为冷启动账号建立初始参照系。

## 执行流程

### Phase 0：检查已有对标状态
读取 `.cheat-state.json` 的 `benchmark_status`：若已为 `"imported"`，询问用户是 `--append`（追加样本）、`--replace`（归档旧 `benchmark.md` 到 `benchmark.archived/` 后新建）还是仅查看。

### Phase 1：选择采集通道（`douyin-open-cli` 优先）
本机已配备抖音开放平台 CLI（`$exe = "$env:LOCALAPPDATA\douyin-open-cli\bin\douyin-open-cli.exe"`，配套规范参考 `douyin-open-cli` 技能）：
1. **通道 A（推荐 · 抖音官方 CLI 直提）**：
   - 用户提供对标账号关键词或抖音视频链接/作品 ID（如 URL `https://www.douyin.com/video/<aweme_id>`）。
   - 用 `& $exe search users` / `search video` 查找作品列表，用 `& $exe video get --video-id <ID>` 拉基础详情，用 `& $exe video text --video-id <ID>` **直接提取服务端 `high_quality_text` 高质量文案**（免下载视频、免跑本地 Whisper），并用 `& $exe comment list --video-id <ID> --page-size 20 --page-token 0` 拉高赞评论。
   - 若开放接口未返回精确播放量或某项权限未开通，仅请用户口头补充播放量级即可。
2. **通道 B（跨平台手动粘贴 / 本地成片多模态提取）**：
   - 支持直接粘贴文案与四项互动数，或将下载到 `samples/<账号名>/<id>/source.mp4` 的视频交由 Gemini `read_file` / `gemini-api transcribe` 直接转写并附带视听节奏拆解。

### Phase 2：逐条询问用户的「主观印象标签」（不可跳过）
对每条样本询问用户：
- 属于 `a) 高表现代表作（你想做成这样的）` / `b) 普通水准` / `c) 低表现或不想模仿的反例`？
- 一句话原因是什么？（主观品味与客观流量的错位本身就是核心信号。）

### Phase 3：黄金三角联合拆解（DSH 拆痛点与梗 + GPT 拆叙事骨架）
将收集到的 `samples/<账号名>/<video-id>/{transcript.md, meta.md}` 汇总后，调用：
- **DSH（`subagent_dsh`, `read-only`）**：拆解对标账号的高赞痛点切口（`ER`/`SR`）、金句句式（`QL`）、反讽手法（`SAT`）与评论区复读梗机制（`MS`）。
- **GPT（`subagent_claude`, `read-only`）**：拆解对标账号的前 3 秒钩子类型分布（`HP`）、段落推进弧线（`NA`）与单句信息密度（`CD`）。
- **严格铁律**：只输出**定性信号**（如“高表现样本全部满足 ER>=4 且前两句必有具体生活物件”），**绝不在 5–10 条对标样本上直接拟合数值权重**（防止过拟合别人账号的粉丝基数）。

### Phase 4：用户 Review 后落盘
经用户确认 `ok` 后写入：
1. `benchmark.md`：账号画像、样本表与定性结论。
2. `samples/<账号名>/<video-id>/`：`transcript.md` 与 `meta.md` 持久化归档。
3. `script_patterns.md`：追加 `## 对标 [<账号名>] 借鉴（Imported, untested on my channel）` 候选模式（实拍验证 >=2 次后再转正）。
4. `rubric_notes.md`：更新 `## Benchmark-derived initial signals` 纯定性描述段（**严禁写入具体播放数字或片名**，遵守白名单防泄漏协议）。
5. `.cheat-state.json`：更新 `benchmark_status: "imported"`, `benchmark_name`, `benchmark_sample_count`。
