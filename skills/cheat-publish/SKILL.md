---
name: cheat-publish
description: 登记作品已发布（更新预测文件顶部元数据、扣减库存 Buffer -1、加入待复盘队列），并支持在用户明确确认方案后调用 douyin-open-cli 完成视频与封面的正式上传投稿。触发词：“已发布 [URL]”、“帮我投稿这条视频”、“publish”。
---

# cheat-publish — 发布投稿与元数据登记（Buffer -1）

本技能支持**「事后贴链接登记」**与**「通过 `douyin-open-cli` 正式上传投稿 + 自动登记」**两种路径，全程严禁触碰预测文件中的 `## 预测` 锁定段。

## 执行流程

### Phase 0：定位预测文件与成片目录
1. 从用户参数或 `.cheat-state.json` 的 `in_progress_session` / `shoots[]` 定位目标 `predictions/<YYYY-MM-DD>_<id>_<short>.md` 与 `videos/<同名>/`。
2. 若该作品尚未执行 `cheat-shoot`（或成片未做 Gemini 视听门控 `av_reviewed: false`），温和提示是否先审一遍成片视听质量，尊重用户最终决定。

### Phase 1：分流——已自行发布 vs 调用 `douyin-open-cli` 投稿

#### 路径 A：用户已在平台发布，提供 URL 或作品 ID
- 解析平台（`douyin` / `bilibili` / `xhs` / `wechat_channels` / `youtube` 等）与平台作品 ID（如抖音 `aweme_id`）。
- 询问或确认实际发布时间（默认当前本地 ISO 8601 `+08:00` 时间）。

#### 路径 B：用户要求使用 `douyin-open-cli` 直接投稿抖音
严格遵守 `douyin-open-cli` 技能安全规范：
1. **先展示完整投稿确认单，严禁未确认先上传**：
   - 明确列出：本地视频文件路径与大小、封面方案（指定秒数 `cover_tsp` 或本地封面图片文件）、目标登录账号（通过 `douyin-open-cli auth status` 核验）、完整标题与 `#话题` 文案、可见范围（`private_status`: 0 公开 / 1 私密 / 2 好友）。
   - 询问用户：“确认按以上方案上传并投稿到抖音吗？”
2. **获得用户明确肯定确认后执行**（Windows PowerShell 下用无 BOM UTF-8 JSON 文件传 `--data @FILE`）：
   - 如有自定义封面图：`& $exe video upload-image --file "<封面路径>" --yes` 获取 `image_id`。
   - 上传视频并发布：`& $exe video upload --file "<成片路径>" --yes` 获取加密 `video_id`，再调 `& $exe video publish --data "@publish.json" --yes`（注意：超时或 `WRITE_OUTCOME_UNKNOWN` 时先调 `video list` 核实，绝不盲目自动重发！）。
   - 从返回结果或 `video list` 提取真实 `aweme_id` 与链接。

### Phase 2：更新预测文件顶部 Metadata（不动 `## 预测` 段）
使用 `edit_file` **仅在第一个 `## ` 标题上方**追加发布元数据（插件钩子会自动校验锁定区未变后放行）：
```markdown
**Published at**: 2026-12-06T11:00:00+08:00
**Platform**: douyin
**URL**: https://www.douyin.com/video/<aweme_id>
**Video Folder**: videos/<YYYY-MM-DD>_<id>_<short>/
**Aweme ID**: <aweme_id>
```

### Phase 3：更新 `.cheat-state.json` 并报告库存与复盘日
1. `in_progress_session` 置为 `null`，更新 `last_published_at`、`last_published_file`、`last_published_platform_id`。
2. 将该预测文件加入 `pending_retros[]`，并从 `shoots[]` 移除对应项（库存 `Buffer -1`）。
3. 输出最新 Buffer 红绿灯状态（若跌入 🔴 红灯提醒及时补拍）及计划复盘日期（`T+3d`）。
