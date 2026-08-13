# Next AI Draw.io Codex 技能

先规划，再看三张真实 SVG 方案并选择，最后在对话中直接得到经过校验的 SVG 预览、本地 `.drawio` 编辑链接和在线 Draw.io 编辑链接。

这是一个非官方社区 Codex 插件，用于增强 [Next AI Draw.io MCP Server](https://github.com/DayuanJiang/next-ai-draw-io/tree/main/packages/mcp-server)。它不是 Draw.io 或 Next AI 的官方项目。

[English](README.md) · [版本更新记录](CHANGELOG.md)

![电商架构示例](docs/screenshots/03-architecture.svg)

## 为什么做这个项目

很多绘图代理只返回源文件，没有可比较的视觉方案，或者在处理中自动跳出浏览器。这个插件把“先看效果”变成固定流程：

- 新建或大幅重构前进入规划并确认简要需求；
- 恰好生成三张结构和风格都不同的真实候选 SVG；
- 正式结果先在聊天内显示 SVG，再给编辑链接；
- 同一份图表规格同时生成 SVG 和可编辑 `.drawio`，避免内容漂移；
- 生成点击后才打开的 diagrams.net 在线编辑 URL，不自动启动浏览器或 MCP；
- 只有用户明确要求实时 Draw.io 会话时才使用 MCP。

## 示例画廊

以下六张 SVG 都由共享渲染器生成，并保留无障碍标题和描述。

| 流程图 | 泳道图 | 架构图 |
| --- | --- | --- |
| ![流程图](docs/screenshots/01-flowchart.svg) | ![泳道图](docs/screenshots/02-swimlane.svg) | ![架构图](docs/screenshots/03-architecture.svg) |

| 时序图 | ERD | 路线图 |
| --- | --- | --- |
| ![时序图](docs/screenshots/04-sequence.svg) | ![ERD](docs/screenshots/05-erd.svg) | ![路线图](docs/screenshots/06-roadmap.svg) |

## 工作原理

新图或大幅重构固定执行：

1. 支持时从 Plan Mode 开始。Plan Mode 只负责需求发现；写候选文件前切换到 Default mode。宿主不支持切换时，执行等价的内部规划。
2. 只澄清会改变结果的信息，并确认 5-8 行简报。
3. 在 `diagrams/<slug>/candidates/` 下生成恰好三张 SVG。核心业务内容保持一致，但结构和风格都要变化；每张图写明名称、适用场景和一项取舍。
4. 在对话中显示三张图，用户选择 1/2/3 或要求调整。用户选择前不生成正式图。
5. 用被选规格同时生成最终 SVG 和 `.drawio`，校验 XML；已有文件使用 `-v2`、`-v3` 等后缀，不覆盖旧版本。
6. 交付顺序固定为：聊天内 SVG → 名称/结构/风格/校验 → 本地编辑链接 → 在线 Draw.io 编辑 URL。

小幅增量修改跳过三图选型：先读取现有图，保留手工内容，直接重新生成最终预览和文件。

## 支持的结构和风格

目录包含 16 种结构：流程图、泳道图、架构图、系统上下文、时序图、ERD、领域模型、数据流、组织结构、职责图、思维导图、时间线、路线图、依赖图、规划矩阵和概念图。5 种风格为专业蓝、单色、粉彩、深色技术和自然有机。

## 从 GitHub 安装

要求：支持本地插件的 Codex 或 ChatGPT 桌面端、Node.js 18 或更高版本、PATH 中的 `npx`。首次安装会下载固定版本 `@next-ai-drawio/mcp-server@0.2.3`，可能需要网络。

```powershell
codex plugin marketplace add lizz0010/next-ai-drawio-codex-skill --ref v0.3.0
```

重启 ChatGPT 桌面端，安装 **Draw.io Diagram Designer**，再开始新任务，确保加载新 Skill。

本地开发：

```powershell
codex plugin marketplace add D:\path\to\next-ai-drawio-codex-skill
```

## 快速开始

```text
使用 $design-drawio-diagrams 设计 WMS 收货流程图。
从 Plan Mode 开始，给我三张不同结构的架构候选图，并等待我选择。
我选择第 2 张，请生成最终 SVG 预览、本地 .drawio 链接和在线 Draw.io 编辑链接。
修改已有 returns.drawio 时跳过候选，保留人工备注。
```

最终交付优先显示预览：先给内嵌 SVG，再给图名/结构/风格/校验、本地 `.drawio` 链接和 `[在 Draw.io 在线编辑](https://app.diagrams.net/...)`。在线 URL 在用户点击后才生效。

Live preview is explicit only；默认 Codex-only mode 不会自动打开浏览器。

## 输出和编辑方式

| 方式 | 用户看到的内容 | 浏览器/MCP 副作用 |
| --- | --- | --- |
| Codex-only mode | 内嵌 SVG、本地 `.drawio`、在线编辑 URL | 无 |
| 在线 URL | 用户点击后在 diagrams.net 打开同一 XML | 只在点击后离开 Codex |
| MCP 实时会话 | 交互式 Draw.io 和手工编辑 | 仅明确请求后启动，可能打开浏览器 |

默认产物：

```text
diagrams/<slug>/<slug>.svg
diagrams/<slug>/<slug>.drawio
diagrams/<slug>/candidates/01-<direction>.svg
diagrams/<slug>/candidates/02-<direction>.svg
diagrams/<slug>/candidates/03-<direction>.svg
```

## 架构

```text
图表规格
   ├── 可访问 SVG 预览
   ├── 经过校验的可编辑 .drawio
   └── 压缩后的 diagrams.net #create= 编辑 URL
```

`skills/design-drawio-diagrams/scripts/render-diagram.mjs` 只使用 Node 内置模块。它读取页面、分组、节点、连线、标签、坐标、结构和风格语义，再从同一对象生成 SVG 与 Draw.io XML。在线 URL 使用 `zlib.deflateRawSync()`，不会调用 MCP。`references/diagram-spec.md` 是按需加载的规格参考；流程本身只在一个权威 Skill 中定义。

## 渐进加载、校验与安全

Skill 先读目录，再按需读选中的结构/风格指南和云厂商图形参考；只有实时会话前才读 MCP 参考。生成的 SVG 含 `<title>`、`<desc>`、`role="img"` 和 `aria-labelledby`。现有校验器检查 XML 结构、ID、引用、几何、边界、密度和重叠警告。渲染器在写入前校验最终 XML，并且从不覆盖旧文件。

仓库固定 MCP 版本，不修改上游源码，明确声明非官方，保留人工编辑，不会未经授权上传或发布图表。图片参考需要宿主支持图像检查；复杂 PDF/Word 提取不在范围内；在线 URL 过大时仍提供本地 `.drawio` 链接。

## 开发和贡献

```powershell
npm install
npm test
npm run check
```

`npm run check` 执行 Node 测试和目录校验。使用 `node scripts/generate-gallery.mjs` 重新生成画廊。MCP smoke/E2E 需要网络、浏览器和 MCP 环境，不属于默认质量门禁。

也可以直接校验：`node skills/design-drawio-diagrams/scripts/validate-drawio.mjs diagrams/example.drawio`。

贡献请使用独立分支，保持 MCP 版本固定，先写行为测试，同时更新中英文 README 和 `CHANGELOG.md`，并附校验证据。详见 [CONTRIBUTING.md](CONTRIBUTING.md)、[SECURITY.md](SECURITY.md) 和 [NOTICE](NOTICE)。

## 版本更新记录

详见 [CHANGELOG.md](CHANGELOG.md)。`0.3.0` 新增规划、三张真实 SVG 候选、用户选择、预览优先交付、SVG/.drawio 共享渲染、被动 diagrams.net 链接和显式 MCP 实时会话。

## 许可证

Apache License 2.0，见 [LICENSE](LICENSE)。
