# Cheat on Content（Antigravity 黄金三角视频运营系统）

> **声明**：本项目基于开源项目 [XBuilderLAB/cheat-on-content](https://github.com/XBuilderLAB/cheat-on-content)（MIT License）进行改进与重构，保留其「打分 → 盲预测 → 发布 → T+3d 复盘 → 进化公式」可校准实验方法论，并针对 Windows / Antigravity 插件生态与短视频真实运营痛点完成了以下四大核心升级：

1. **「黄金三角」异构三模型专长分工**：
   - **DeepSeek (`dsh-subagent`)**：主审本土社会痛点与评论区玩梗传播组（`ER` / `SR` / `QL` / `SAT` / `MS` / `TS`）。
   - **GPT (`claude-subagent`)**：主审前 3 秒钩子、叙事结构与概念清晰度组（`HP` / `NA` / `CD`），并在公式升级时担任 **Channel C 铁面统计审计官**。
   - **Gemini (Antigravity 主控)**：在 `cheat-shoot` 阶段担任**多模态视听总导演**（原生审阅 `.mp4` 音视频流与封面图，输出 `AV_Multiplier` 与秒级剪辑返工建议），并统筹全局流程。
2. **跨平台 Node.js 原生生命周期钩子（`hooks.json`）**：
   - 字节级模拟校验 `edit_file`/`write_file`，物理锁死 `predictions/*.md` 的预测段（同时放行顶部发布元数据更新、`v2` 预测段追加与底部 `## 复盘` 段写入）。
   - 自动拦截向盲评白名单 `rubric_notes.md` 写入实绩数据的泄漏行为。
   - `SessionStart` 开局自动渲染库存 Buffer 红绿灯、到期复盘提醒与置信度看板。
3. **净室物理盲隔离（`prepare-blind-room.mjs`）**：
   - 盲评子代理仅在系统临时目录 `%TEMP%/cheat-blind-room/<id>/` 隔离沙箱（只含 `script.md`、脱敏 `rubric_notes.md` 与确定性盲审包）内以 `read-only` 权限运行，从沙箱层面杜绝读取 `predictions/`、`videos/`、`rubric-memo.md` 与 `audience.md`。
4. **集成 `douyin-open-cli` 官方接口与确定性校验工具**：
   - 免下载、免本地 Whisper 提取对标作品 `high_quality_text` 高质量文案与评论列表，支持确认后直接上传投稿。
   - 补齐原仓库缺失的确定性统计校验器 `scripts/validate-bump.mjs`（自动计算 Spearman 秩相关、排序一致率与成对无回归检验）。

## 快速上手

在任意新建或已有的短视频内容文件夹中打开 Antigravity，直接对助手说：
- `初始化` — 5 分钟完成项目脚手架搭建与三模型环境自检
- `找对标` — 用抖音 CLI 提取对标账号爆款文案与评论基因
- `找选题` — 对话深挖真实经历并生成散文初稿
- `启动预测 scripts/xxx.md` — 触发 DSH + GPT 净室双盲会诊并锁定预测日志
- `拍了 scripts/xxx.md` — 算改稿率 + Gemini 多模态审阅 `.mp4` 成片音画质量
- `已发布` / `复盘` / `升级 rubric` / `状态`

## 上游致谢与开源协议

- **上游项目**：本项目基于 [XBuilderLAB/cheat-on-content](https://github.com/XBuilderLAB/cheat-on-content)（Schema `1.4`）进行改进与二次开发，感谢原作者提出的「盲预测 + 防篡改锁 + 净室复盘进化」核心方法论。
- **开源协议**：沿用上游 [MIT License](LICENSE)。
