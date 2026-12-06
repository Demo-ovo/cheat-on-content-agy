---
name: cheat-shoot
description: 登记视频拍摄与剪辑完成，计算拍摄稿改稿率决定是否触发 v2 预测，并由 Gemini 担任“多模态视听官”原生审阅 .mp4 成片与封面图，最后更新库存 Buffer +1。触发词：“拍了 [路径]”、“录完了”、“审一下成片”、“shot it”。
---

# cheat-shoot — 拍摄登记 + 改稿检测 + Gemini 多模态视听门控

本技能把作品从「已写盲预测」推进到「成片入库待发布（Buffer +1）」，并由 **Gemini 多模态视听总导演** 补齐原版纯看文字稿的最大盲区。

## 执行流程

### Phase 0：前置校验（先预测，后拍片）
1. 解析对应的 `scripts/<YYYY-MM-DD>_<id>_<short>.md` 与 `predictions/<同名>.md`。
2. 若 `predictions/<同名>.md` 不存在 → **拒绝登记**，要求先运行 `cheat-predict` 完成盲预测（拍完看完画面再补预测会导致后视污染）。
3. 检查 `.cheat-state.json` 的 `shoots[]` 是否已登记过同一目录，避免重复入队。

### Phase 1：创建 `videos/<同名>/` 并核对实际拍摄稿（Diff 检测）
1. 创建 `videos/<YYYY-MM-DD>_<id>_<short>/` 目录。
2. 询问用户实际口播/拍摄词与 `scripts/` 初稿是否一致：
   - **一致**：复制 `scripts/<同名>.md` 为 `videos/<同名>/script.md`，`script_consistency: "consistent"`, `script_diff_pct: 0`。
   - **有修改**（或稍后从成片音轨提取口播词比对）：保存实际拍摄稿至 `videos/<同名>/script.md`，运行归一化字符级差异计算脚本：
     ```powershell
     node "$HOME\.gemini\config\plugins\cheat-on-content\scripts\diff-pct.mjs" "<原草稿路径>" "<实际拍摄稿路径>"
     ```
     - 若 `diff_pct >= 30`：强烈建议并调用 `cheat-predict`（`mode: v2`）在原预测文件的 `## 复盘` 前追加 `## 预测 v2`。
     - 若 `diff_pct < 30`：告知改稿比例，询问用户是否需要追加 v2（默认沿用 v1）。
   - **彻底推翻重拍**：引导走 `_redo` 新建流程，退出当前登记。

### Phase 2：Gemini「多模态视听官」成片门控（核心增强）
询问用户是否已剪出 `.mp4`/`.mov` 成片（及可选封面图）放入 `videos/<同名>/`（或给出本地路径）：

- **若用户提供了成片文件**：
  1. **原生音视频审阅**：优先使用 Antigravity 内置 `read_file` 直接读取视频文件与封面图（若文件超过内联大小上限，调用 `gemini-api files upload <path> --wait` + `gemini-api analyze -i <URI>`）。
  2. **四维视听体检（0–5 整数分 + 精确到秒的时间戳证据）**：
     - **`AV_Hook`（黄金前 3 秒音画抓人度）**：前 3 秒首帧画面构图/字幕冲击力、第一句起音是否有废话/深呼吸拖沓、视觉变化节奏。
     - **`AV_Vocal`（口播气口与情绪张力）**：语速快慢、换气停顿是否顺畅、金句处是否有重音/停顿留白、是否存在浓重“念提词器面瘫感”。
     - **`AV_Visual`（画面节奏与表现力）**：人物眼神是否定焦镜头、肢体/表情自然度、B-roll/花字切换是否匹配信息密度、字幕是否遮挡主体或超出抖音安全区。
     - **`AV_Cover`（封面与混音协调度）**：封面标题点击欲（如有封面）、BGM 情绪匹配度及人声/背景乐音量比（BGM 是否盖人声）。
  3. **计算视听执行乘数 `AV_Multiplier`**：
     - `AV_Avg = (AV_Hook × 1.5 + AV_Vocal × 1.5 + AV_Visual + AV_Cover) / 5.0`
     - 映射为乘数：`AV_Multiplier = round(0.60 + (AV_Avg / 5.0) × 0.60, 2)`（范围 `0.60 ~ 1.20`，`3.3` 分约为 `1.00` 基准无损，`5.0` 分为 `1.20` 神级演绎加成，`< 2.2` 分即 `< 0.85` 触发黄牌返工预警）。
     - 若 `AV_Hook <= 1`（前 3 秒音画直接劝退），强制封顶 `AV_Multiplier <= 0.75` 并亮红灯。
  4. **落盘视听审片报告**：写入 `videos/<同名>/av-review.md`，列出四维打分、`AV_Multiplier`、`Effective_Composite = Text_Composite × AV_Multiplier`，以及**精确到 `mm:ss` 的可落地返工剪辑清单**（如 `00:00–00:01.8 建议直接剪掉低头看稿动作`）。
- **若用户暂未剪出成片（仅登记拍完）**：
  - 允许先入库（标记 `av_reviewed: false`, `av_multiplier: null`），并提醒在运行 `cheat-publish` 正式投稿前可随时说“审一下成片 `videos/<同名>/xxx.mp4`”补做视听门控。

### Phase 3：更新 `.cheat-state.json` 库存队列并报告 Buffer 状态
将新条目推入 `state.shoots[]`（含 `video_folder`, `prediction_file`, `shot_at`, `script_consistency`, `script_diff_pct`, `v2_prediction_written`, `av_reviewed`, `av_multiplier`），计算最新库存篇数与红/橙/绿/蓝断更预警色并展示给用户。
