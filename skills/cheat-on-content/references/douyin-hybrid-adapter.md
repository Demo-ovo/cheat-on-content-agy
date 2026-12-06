# 抖音官方 CLI 与创作者后台混合数据规范（Douyin Hybrid Adapter）

原项目 `douyin-session` 依赖 500MB Playwright + Chromium 拦截创作者中心前端接口并模拟滚屏抓评论，极易因抖音前端 DOM / 接口改版崩溃；原项目 `whisper` 则需下载视频跑本地 1.5GB 模型。

本插件优先调用本机已安装的 **`douyin-open-cli`**（默认位于 `%LOCALAPPDATA%\douyin-open-cli\bin\douyin-open-cli.exe`，详细参数遵循全局 `douyin-open-cli` 技能），并对开放接口未覆盖的创作者私有留存指标提供轻量补偿通道。

---

## 一、各业务场景通道映射表

| 运营动作 | 首选官方 CLI 命令 | 替代的原项目重依赖 | 备注与权限说明 |
| :--- | :--- | :--- | :--- |
| **账号登录核验** | `douyin-open-cli auth status` / `auth login --begin` | Playwright `.auth/` Cookie 持久化 | 需扫码时展示二维码图片供用户确认 |
| **对标视频搜索** | `douyin-open-cli search video --keyword ...` | 手动找链接 | 支持按最多点赞 `sort_type=1` 与时间窗口筛选 |
| **对标文案提取** | `douyin-open-cli video text --video-id <ID>` | 微信小程序手动复制 / 本地 `whisper-cpp` | 直接返回服务端 `high_quality_text`，秒级零损耗 |
| **本账号作品列表** | `douyin-open-cli video list --count 20` | `crawler.py` 拦截 `work_list` | 用于核对已发作品与 `Aweme ID` |
| **作品详情与公开互动** | `douyin-open-cli video get --video-id <ID>` | `crawler.py` 拦截视频详情 | 注意用字符串/大整数处理 64 位 ID，禁转浮点数 |
| **高赞评论与回复拉取** | `douyin-open-cli comment list --video-id <ID> --page-size 50 --page-token 0` | Playwright 滚屏 60 次抓评论 | 稳定结构化分页，直接服务 `cheat-retro` 与 `cheat-persona` |
| **成片上传与正式投稿** | `video upload-image` + `video upload` + `video publish` | 原项目无投稿能力（仅手工贴链接） | **写操作红线**：必须先向用户展示完整投稿方案并获明确确认后才可执行 |

---

## 二、创作者中心私有指标补偿方案（完播率 / 5s 留存 / 精确播放量）

`douyin-open-cli` 调用的是抖音开放平台接口，不包含创作者中心后台独有的**完播率、3s/5s 留存率、平均播放时长、主页转粉率与自然推荐占比**（且部分公开接口未必返回精确 `play_count`）。在 `cheat-retro` 复盘时按以下优先级补齐：

1. **方式 1（最快 · 零配置推荐）**：请用户在手机/网页打开抖音创作者中心单条作品数据页，**直接发一张截图到聊天窗**，由 Gemini 原生 `read_file` 自动识别播放量、完播率、5s 留存与净涨粉数，与 `douyin-open-cli` 拉回的 Top 评论自动合并写入 `videos/<id>/report.md`。
2. **方式 2（全自动浏览器代理）**：当用户希望全自动采集后台页面时，委派 Antigravity 内置 `browser` 子代理访问已登录的 `creator.douyin.com` 读取对应作品的数据面板。
3. **方式 3（纯文本粘贴兜底）**：用户直接口述如 `播放 42w / 完播 18.5% / 5s留存 54%`。
