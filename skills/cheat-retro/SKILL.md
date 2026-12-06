---
name: cheat-retro
description: 发布满 T+3 天后的数据回收与深度复盘。优先使用 douyin-open-cli 拉取作品互动与高赞评论，结合后台完播率数据逐项验证或推翻盲预测假设，将实绩观察沉淀至 rubric-memo.md 与 script_patterns.md。触发词：“复盘 [路径]”、“retro”、“T+3d 数据来了”。
---

# cheat-retro — T+3d 混合数据回收与假设证伪复盘

不复盘的预测等于占星。本技能只向预测文件的 `## 复盘` 段追加内容，绝不修改上方的任何 `## 预测` 段；所有带实绩与片名的规律观察一律写入 `rubric-memo.md`，严禁污染 `rubric_notes.md` 白名单。

## 执行流程

### Phase 0：锁定区快照与时间窗口校验
1. 定位目标 `predictions/<YYYY-MM-DD>_<id>_<short>.md`（未传参时默认取 `.cheat-state.json` 中 `pending_retros[0]`）。
2. 检查文件头部的 `Published at`：若未满 `RETRO_WINDOW_DAYS`（默认 3 天），提醒剩余天数；若用户坚持提前复盘，标记 `early_retro: true`。
3. 识别最后一个有效的 `## 预测 vN` 段作为本次对账基线。

### Phase 1：混合通道数据与评论回收（落盘 `videos/<同名>/report.md`）
对抖音平台优先采用 **`douyin-open-cli` + 创作者后台留存补充** 混合方案（详见 [douyin-hybrid-adapter.md](../cheat-on-content/references/douyin-hybrid-adapter.md)）：
1. **官方 CLI 自动拉取**：
   - 运行 `douyin-open-cli video get --video-id <Aweme ID>` 获取基础作品状态与公开互动计数（点赞、评论、分享、收藏等）。
   - 运行 `douyin-open-cli comment list --video-id <Aweme ID> --page-size 50 --page-token 0` 拉取评论列表并按点赞降序提取 Top 20 高赞评论。
2. **后台私有指标补齐（播放量 / 完播率 / 5s 留存 / 涨粉）**：
   - 由于开放平台接口不含创作者中心私有完播率与流量池转化指标（或公开包未返回精确 `play_count`），向用户请求粘贴后台核心四数（播放量、完播率、5s 完播率、净涨粉）或直接发送一张**抖音创作者中心单条数据分析截图**（由 Gemini 原生 `read_file` 自动 OCR 提取指标！）；若用户需要浏览器自动抓取，也可委派内置 `browser` 子代理读取已登录的创作者后台。
3. **评论硬门槛**：若完全无评论数据且非关闭评论区，拒绝草率结案——评论区的模因造句（`MS`）与情绪寄存是区分“标题党”与“真共鸣”的唯一显微镜。
4. 将完整数据与 Top 20 评论写入 `videos/<同名>/report.md`。

### Phase 2：黄金三角联合复盘诊断
1. 计算派生比率：**赞播比、评播比、分播比、藏播比**。
2. 对 Top 评论做 3–5 类聚类（模因变体复读 / 个人经历对号入座 / @好友转发暗示 / 观点反驳 / 离题噪声）并统计占比。
3. **分离“文稿偏差”与“视听/算法偏差”（核心升级）**：
   - 对照 `videos/<同名>/av-review.md`（如有）与后台完播率：若文稿 `HP=5` 但前 5 秒留存极低且 `AV_Hook` 曾预警前 2 秒拖沓，归因为**视听执行折损**而非文稿公式失效！避免错杀好公式。
   - 可调用 **GPT（`subagent_claude`, `read-only`）** 辅助核查预测段中的每一条「反事实场景」与「关键校准假设」，逐条给出 `验证 ✅` 或 `推翻 ❌`（必须附具体比率数据，禁用“基本符合”等和稀泥措辞）。

### Phase 3：落盘复盘段与双轨沉淀
1. 用 `edit_file` 将复盘报告追加至预测文件的 `## 复盘` 段。
2. **更新 `rubric-memo.md`**：将本篇带真实片名、实绩倍数与评论证据的维度观察追加到 `## 观察记录`（若与历史观察累计 `>= 2` 样本同向，升格至 `## 重大跨样本观察`）。**绝不写入 `rubric_notes.md`**。
3. **更新 `script_patterns.md`**：若 `cheat-shoot` 记录了改稿差异且实绩验证改稿有效，经用户确认后追加至写作模式库。

### Phase 4：状态更新与升级触发检测
更新 `.cheat-state.json`：`calibration_samples + 1`、从 `pending_retros` 移除本篇、更新 `consecutive_directional_errors`（实绩偏离中枢 `> +25%` 记 `"low"`，`< -25%` 记 `"high"`）。当连续 `>= 3` 次同向偏差或单次出现 `>= 5x` 极端反例时，主动提示用户运行 `升级 rubric`（`cheat-bump`）。
