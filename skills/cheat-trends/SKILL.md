---
name: cheat-trends
description: 从全网实时搜索（search_web）、抖音开放 CLI（douyin-open-cli search）及用户手动粘贴源抓取最新热点话题，去重后按当前 rubric 粗打分并择优写入 candidates.md。触发词：“抓热点”、“fetch trends”、“今天有什么可做的”。
---

# cheat-trends — 多源热点抓取与候选入池

1. **多通道采集（单源失败优雅降级，绝不中断）**：
   - **`douyin-search`**：若本机 `douyin-open-cli` 已授权搜索 scope，按账号垂类关键词调用 `douyin-open-cli search all --keyword <词> --publish-time 7 --sort-type 1` 获取近 7 天抖音真实高赞议题。
   - **`web-trends`**：使用 Antigravity 内置 `search_web` 检索微博/知乎/B站/科技社区近 24–72 小时高讨论度话题。
   - **`manual-paste`**：永远可用的兜底通道，支持用户粘贴看到的链接或标题。
2. **三层去重**：计算 `sha256` 12 位 ID，与 `candidates.md`、`predictions/*.md` 以及 `.cheat-cache/trends-history.jsonl` 中已拒绝项比对去重。
3. **快速粗筛（标注 `rough, snapshot-based`）**：按 `rubric_notes.md` 当前维度粗打分（过滤 `< 6.0` 的低潜项），展示列表供用户勾选（`all` / 序号 / `none`）。
4. **落盘**：选中项写入 `candidates.md`，全部抓取记录追加至 `.cheat-cache/trends-history.jsonl`，并更新 `.cheat-state.json` 的 `last_trends_run_at`。
