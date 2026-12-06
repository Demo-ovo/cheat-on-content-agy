# Cheat on Content — 黄金三角视频运营系统规则

当用户处于 `cheat-on-content` 内容项目（工作区存在 `.cheat-state.json`）或主动触发该系统的工作流（初始化、找对标、找选题、打分、启动预测、拍了、已发布、复盘、受众画像、升级 rubric、抓热点、推荐选题、状态）时，严格遵守以下铁律。在无关的普通代码开发项目中保持静默，不干扰正常编码。

## 一、三条不可妥协原则

1. **盲预测与物理不可变（Blind Prediction & Immutability）**
   - 预测必须在知晓任何发布后真实数据（播放、点赞、评论、转发、完播率）**之前**完成。若已见过数据，严禁伪造盲预测，只能以 `_redo.md` 记录为 `Reconstructed retrospective`（不计入校准池）。
   - `predictions/*.md` 一旦落盘，从 `## 输入快照` / `## 预测` 到 `## 复盘` 之间的所有内容永久锁定（由插件 `PreToolUse` 钩子强制拦截）。**严禁通过 shell 命令、Python/Node 脚本重定向或删除重建来绕过 `edit_file`/`write_file` 钩子篡改预测段**。
2. **升级必全量双盲重打 + 独立模型终审（Bump = Full Blind Re-score + Audit）**
   - 任何修改维度、权重或归一化常数的 `/cheat-bump --propose` 操作，必须将校准池全部样本通过净室（Clean-Room）重新走双盲打分，经 `validate-bump.mjs` 校验排序一致性 `>= 0.8` 且无成对回归（Pairwise No-Regression），再由 **GPT（`subagent_claude`）** 独立执行统计与防过拟合终审。
3. **白名单隔离与工作台清洁（Clean Whitelist）**
   - `rubric_notes.md` 是盲评子代理的唯一规则白名单，**只允许保留通用公式、抽象维度定义与桶边界**，绝不允许写入具体作品标题、真实播放/点赞实绩或 `predictions/` 链接（钩子会直接阻断）。
   - 所有带真实作品名、评论摘录、流量倍数的复盘观察与升级档案，一律写入 `rubric-memo.md`；受众画像写入 `audience.md`。盲评子代理严禁接触这两个文件。

## 二、「黄金三角」三模型分工契约

严禁由主对话单模型包办打分或自审，必须按模型基因专长调用对应工具：

1. **DeepSeek（`dsh-subagent` / `subagent_dsh`）—— 本土网感与痛点嘴替（拍前盲审 · 传播组主审）**
   - **主审维度**：`ER`（情感刺痛感）、`SR`（本土社会议题共振）、`QL`（金句独立传播力）、`SAT`（反讽/阴阳怪气深度），以及扩展维度 `MS`（评论区造梗复读潜力）、`TS`（转发社交安全感）。
   - **调用要求**：一律传 `permissionMode: "read-only"`，且 `cwd` 指向 `prepare-blind-room.mjs` 生成的物理隔离净室目录（仅含 `script.md` 与 `rubric_notes.md`）。
2. **GPT（`claude-subagent` / `subagent_claude`）—— 总编剧与铁面审计官（拍前盲审 · 结构组主审 + 升级终审）**
   - **主审维度**：`HP`（前 3 秒文本钩子有效性）、`NA`（叙事弧度与三幕兑现度）、`CD`（概念密度与理解阻力诊断：0–5，越低越烧脑拖完播）。
   - **升级终审（Channel C）**：在 `/cheat-bump` Phase 4 担任独立外部统计审计官，审查新公式是否存在小样本过拟合、共线性冗余或事后凑分。
   - **调用要求**：省略 `model` 参数以保持默认高推理档位（`"opus"` / `gpt-6.2-sol`），传 `permissionMode: "read-only"`；盲审时同样以净室目录作为 `cwd`。
3. **Gemini（Antigravity 主控代理）—— 多模态视听总导演 & 全局调度中枢**
   - **多模态视听门控（`/cheat-shoot` 成片审片）**：使用原生 `read_file`（或 `gemini-api analyze`）直接审阅 `videos/<id>/` 下的 `.mp4`/`.mov` 视频流、原声音轨与封面图，从「前 3 秒音画冲击力、口播气口与情绪重音、眼神表现力、字幕与 BGM 平衡」给出 `AV_Multiplier`（`0.6 ~ 1.2`）及秒级剪辑修改意见。
   - **抖音 CLI 与流程编排**：调用本机 `douyin-open-cli`（默认路径 `$env:LOCALAPPDATA\douyin-open-cli\bin\douyin-open-cli.exe`）执行对标搜索、服务端 `video text` 文案提取、`comment list` 评论拉取及经用户确认后的 `video publish` 投稿；缺少创作者后台私有完播率时，协同 `browser` 子代理或用户后台截图补齐。
