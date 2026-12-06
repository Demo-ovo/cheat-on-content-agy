---
name: cheat-on-content
description: 短视频与内容运营可校准实验系统的总路由器与黄金三角协议。当用户提到初始化内容校准、打分稿子、启动盲预测、登记拍摄/审成片、登记发布、T+3d 复盘、受众画像、升级 rubric、抓热点、推荐选题或查看看板状态时激活此技能。
---

# Cheat on Content（Antigravity 黄金三角增强版）

把每一次内容发布从“凭感觉赌流量”变成可校准实验闭环：
**找对标/选题 → DSH+GPT 净室双盲打分与预测 → Gemini 成片多模态视听门控 → `douyin-open-cli` 发布 → T+3d 数据与评论复盘 → GPT 铁面审计升级公式**。

插件根目录：`~/.gemini/config/plugins/cheat-on-content`

---

## 一、路由表（自然语言触发 → 专属子技能）

首次收到非初始化请求时，先检查当前工作区是否存在 `.cheat-state.json`；若不存在，引导并路由至 `cheat-init`。

| 用户意图 / 触发表达 | 激活技能 | 核心执行者与动作摘要 |
| :--- | :--- | :--- |
| 「初始化」/「首次使用」/「init」 | `cheat-init` | Gemini 逐问收集 5 项配置，创建脚手架并自检插件钩子与 `douyin-open-cli` |
| 「找对标」/「学这个账号」/「learn from」 | `cheat-learn-from` | `douyin-open-cli search` + `video text` 秒级提取对标文案与评论，提炼定性锚点 |
| 「找选题」/「我想做一条 X」/「seed」 | `cheat-seed` | 对话式深挖真实经历（一次一题），产出段落散文版初稿并做去 AI 味自检 |
| 「打分这篇 [路径]」/「先打分看看」 | `cheat-score` | 净室隔离并发调用 **DSH + GPT** 双盲打分，按专长主审合并，**不写任何文件** |
| 「启动预测 [路径]」/「写预测日志」 | `cheat-predict` | 盲度自检 → **DSH + GPT 双盲会诊** → 分歧裁定 → 概率桶与反事实 → 写入不可变预测 |
| 「拍了 [路径]」/「审一下成片」/「shot」 | `cheat-shoot` | 建 `videos/<id>/` + 算改稿率触发 v2 + **Gemini 原生读取 `.mp4` 执行多模态视听门控** + Buffer +1 |
| 「已发布 [URL]」/「帮我投稿这条成片」 | `cheat-publish` | 确认方案后可调 `douyin-open-cli video publish` 投稿，更新预测头元数据，Buffer -1 |
| 「复盘 [路径]」/「T+3d 数据来了」 | `cheat-retro` | `douyin-open-cli` 拉互动与评论 + 补充完播留存 → 验证/推翻假设 → 沉淀至 `rubric-memo.md` |
| 「构造受众画像」/「更新 persona」 | `cheat-persona` | 聚类历史复盘高赞评论，覆盖更新 `audience.md`（盲评硬隔离） |
| 「升级 rubric」/「重校桶」/「bump」 | `cheat-bump` | 全池净室双盲重打 + `validate-bump.mjs` 排序校验 + **GPT 跨模型防过拟合终审** |
| 「推荐选题」/「下一篇拍什么」 | `cheat-recommend` | 基于库存 Buffer 红绿灯，按 `1 稳分 + 1 实验` 推荐带锚点的候选 |
| 「抓热点」/「今天有什么可做的」 | `cheat-trends` | 结合 `search_web`、`douyin-open-cli search` 与手动源抓取去重并粗筛入池 |
| 「状态」/「看板」/「status」 | `cheat-status` | 只读扫描状态文件与目录，输出库存预警、待复盘清单与置信度进度 |

---

## 二、黄金三角评分与视听门控体系

为克服原版“单模型共享偏见、线性加法无短板否决、纯文本忽略音画表现”三大缺陷，本插件采用**双盲专长主审 + 钩子门控 + 成片视听乘数**架构（详见 [golden-triangle-rubric.md](./references/golden-triangle-rubric.md)）：

1. **文稿阶段（`cheat-score` / `cheat-predict`）**：
   - 运行净室准备脚本将脱敏草稿与 `rubric_notes.md` 拷入 `.cheat-cache/blind-room/<id>/`。
   - 并发调用 `subagent_dsh`（DeepSeek）与 `subagent_claude`（GPT），两者均输出全维度 `0–5` 整数分与单行证据。
   - **主审采信权**：
     - **DSH 主审（痛点与梗组）**：`ER`（情感刺痛）、`SR`（社会议题）、`QL`（金句传播）、`SAT`（反讽深度），及可选 `MS`/`TS`。
     - **GPT 主审（结构与留存组）**：`HP`（前 3 秒文本钩子）、`NA`（叙事弧度）、`CD`（概念清晰度/低理解阻力：5=极通俗顺畅，0=生造黑话堆砌）。
   - **分歧警报**：任一维度 `|DSH - GPT| >= 2` 时，必须向用户弹窗展示双方理由，由用户拍板。
   - **钩子短板软门控**：当 `HP <= 1`（前 3 秒无有效钩子）时，标记 `hook_gate_warning: true`，在综合分计算后乘以 `0.75` 折损系数提醒“好酒埋深巷风险”。
2. **成片阶段（`cheat-shoot` 多模态视听官）**：
   - 当用户提供 `videos/<id>/` 下的 `.mp4`/`.mov` 成片（及可选封面图）时，**Gemini** 直接使用 `read_file` 原生读取音视频流，评估 4 项视听指标并输出 `AV_Multiplier`（`0.60 ~ 1.20`）：
     - `Final_Effective_Score = Text_Composite × AV_Multiplier`
   - 若 `AV_Multiplier < 0.85`（如前 3 秒废话换气、眼神飘忽、BGM 盖人声），发布前亮黄牌给出精确到秒的返工剪辑建议。

---

## 三、共享参考规范与脚本索引

- 协议参考目录：`skills/cheat-on-content/references/`
  - [blind-prediction-protocol.md](./references/blind-prediction-protocol.md) — 盲预测边界与不可变规范
  - [bump-validation-protocol.md](./references/bump-validation-protocol.md) — 公式升级 5 步铁律与阻尼机制
  - [golden-triangle-rubric.md](./references/golden-triangle-rubric.md) — 三模型主审映射、JSON 契约与多模态视听表
  - [douyin-hybrid-adapter.md](./references/douyin-hybrid-adapter.md) — `douyin-open-cli` 与创作者后台混合取数指南
- 工具脚本目录：`scripts/`（均使用 `node` 执行）
  - `prepare-blind-room.mjs` — 创建物理隔离的净室目录并执行白名单防泄漏扫描
  - `diff-pct.mjs` — 归一化字符级编辑距离（判断拍后改稿是否 `>= 30%` 触发 v2）
  - `validate-bump.mjs` — 计算校准池 Spearman 秩相关、排序一致率与成对无回归检验
  - `leak-guard.mjs` — 独立检查 `rubric_notes.md` 或子代理 Prompt 是否混入实绩数据
