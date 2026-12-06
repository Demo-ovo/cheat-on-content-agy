# Cheat on Content（黄金三角版）插件交付与审批报告

- **插件版本**：`1.0.0`（基于上游 Schema `1.4` 重构增强）
- **安装目录**：`~/.gemini/config/plugins/cheat-on-content`
- **交付日期**：2026-12-06
- **联调状态**：✅ 通过（Language Server 已挂载 14 项技能、1 份全局规则与 `hooks.json`；8 项钩子边界测试与 DSH×GPT 净室双盲联调全绿）

## 一、三模型黄金三角分工定案

1. **DeepSeek (`dsh-subagent`)** — 本土痛点与玩梗组主审：`ER`、`SR`、`QL`、`SAT`（及扩展 `MS`/`TS`）。
2. **GPT (`claude-subagent` / `gpt-6.2-sol`)** — 总编剧结构组主审：`HP`、`NA`、`CD`（概念清晰度），兼任 `cheat-bump` Channel C 跨模型防过拟合终审官。
3. **Gemini (`Antigravity` 主控)** — `cheat-shoot` 成片 `.mp4` 原生音视频多模态视听官（输出 `AV_Multiplier` `0.60~1.20` 与秒级剪辑返工建议），并统筹 `douyin-open-cli` 数据/评论/投稿与状态流转。

## 二、联调关键验证摘要

- **防篡改与防泄漏钩子（`scripts/hook-immutability.mjs`）**：内存模拟校验 `edit_file`/`write_file`，实测通过新建放行、Header 元数据放行、`v2` 追加放行、`## 复盘` 追加放行、`## 预测 v1` 篡改阻断、整文件覆盖阻断、`rubric_notes.md` 实绩泄漏阻断及工作区外 `ask` 保护共 8 项断言。
- **净室隔离优化（`scripts/prepare-blind-room.mjs`）**：联调中捕获 Claude CLI 在 `dontAsk` 只读模式下限制读取 `.` 开头隐藏目录的问题，已迁至系统临时区 `%TEMP%\cheat-blind-room\<id>` 并生成确定性单轮盲评包，实测 GPT 单轮 `12.9s`、DSH `17.7s` 稳定返回严格 JSON，并成功在《PPT 第七页的加油猫猫》测试稿上检出 `QL` 维度的 `|Δ|=2` 跨模型分歧。
- **统计校验器补齐（`scripts/validate-bump.mjs`）**：补齐原项目未实现的 Spearman 秩相关、排序一致率（`>= 0.80`）与成对无回归（Pairwise No-Regression）自动校验脚本。
