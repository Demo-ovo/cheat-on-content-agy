# 评分校准白名单笔记（rubric_notes.md）

> **盲测防泄漏铁律**：本文件会被直接拷入 **DSH 与 GPT 盲评净室**。
> 本文件只允许保留**通用公式、抽象维度定义、抽象规律与桶边界**。任何包含具体作品标题、真实播放/点赞实绩、`predictions/` 链接或升级证据表的记录，必须写入同目录的 `rubric-memo.md`（插件 `PreToolUse` 钩子会自动拦截违规写入）。

**当前版本**: `v0`
**Upgrade memos**: 见 [rubric-memo.md](rubric-memo.md)

---

## 一、综合分公式

```text
raw_composite = (ER + SR + QL + SAT + HP + NA + CD + AB) / 8 × 2.0
text_composite = (HP <= 1 or CD <= 1) ? raw_composite × 0.75 : raw_composite
effective_composite = text_composite × AV_Multiplier
```

## 二、当前评分维度 (0–5 整数)

| 维度 | 权重 | 主审方 | 含义 | 核心信号 |
| :--- | :--- | :--- | :--- | :--- |
| `ER` | 1.0 | DSH | 情感刺痛感 | 前 30 秒触发具体、直戳痛处的自我代入 |
| `SR` | 1.0 | DSH | 本土社会议题共振 | 命名观众熟悉但说不出口的结构性处境 |
| `QL` | 1.0 | DSH | 金句独立传播力 | 脱离画面仍可截图/复述的警句 |
| `SAT` | 1.0 | DSH | 反讽与戏谑深度 | 多层反讽或自嘲安全垫（真诚风固定给 3） |
| `HP` | 1.0 | GPT | 前 3 秒文本钩子 | 首句反差场景或悬念（`<=1` 触发 `×0.75` 门控） |
| `NA` | 1.0 | GPT | 叙事弧度与结构 | 铺垫→升级→收束闭合度 |
| `CD` | 1.0 | GPT | 概念清晰度（低阻力） | 通俗顺畅度（`<=1` 黑话堆砌触发 `×0.75` 门控） |
| `AB` | 1.0 | 均值 | 潜在受众广度 | 议题覆盖人群基数 |

## 三、Benchmark-derived initial signals

（待 `cheat-learn-from` 导入对标账号后填入纯定性方向）

## 四、规律沉淀区（仅限通用语言）

（暂无——跑满 5 篇复盘并经 `cheat-bump` 验证后沉淀）

## 五、待验证假设（仅限通用语言）

- [ ] 待首次复盘后补充抽象维度假设

## 六、Bucket 方案（当前：`ratio`）

| Bucket | 倍数范围（相对 `baseline`） | 含义 |
| :--- | :--- | :--- |
| 退步 | < 0.3 × baseline | 低于常态 |
| 持平 | 0.3 - 1.0 × baseline | 基本盘 |
| 命中 | 1.0 - 3.0 × baseline | 有效突破 |
| 小爆 | 3.0 - 10.0 × baseline | 显著破圈 |
| 大爆 | > 10.0 × baseline | 量级跃迁 |

## 七、默认复盘窗口

`RETRO_WINDOW_DAYS = 3`
