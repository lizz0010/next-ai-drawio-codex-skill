# Next AI Draw.io Codex Skill

这是一个非官方社区 Codex 插件，为 [Next AI Draw.io MCP Server](https://github.com/DayuanJiang/next-ai-draw-io/tree/main/packages/mcp-server) 增加模板推荐、需求访谈、质量校验和安全的增量修改工作流。

[English](README.md)

[版本更新记录](CHANGELOG.md)

## 提供的能力

- 绘图前推荐两到三个适合的“结构＋风格”组合。
- 每次只询问一个必要问题，并在生成前确认简短的图表简报。
- 提供流程、架构、交互、数据建模、创意、组织和规划七类共 16 个模板。
- 提供专业蓝、黑白极简、柔和配色、深色技术和手绘白板五种风格。
- 默认由 Codex 直接生成并校验可编辑的 `.drawio` 文件。
- 只有明确要求时才打开浏览器实时预览。
- 增量修改时保留用户的手工调整。
- 检查 XML、ID、引用、几何信息、越界、密度和明显重叠。

## 环境要求

- 支持本地插件的 Codex 或 ChatGPT 桌面应用。
- Node.js 18 或更高版本，且 `npx` 已加入 `PATH`。
- 首次运行时允许 npm 下载固定版本 `@next-ai-drawio/mcp-server@0.2.3`。

## 从 GitHub 安装

将本仓库作为 Codex 插件市场来源，并固定到当前版本：

```powershell
codex plugin marketplace add lizz0010/next-ai-drawio-codex-skill --ref v0.1.0
```

重启 ChatGPT 桌面应用，打开插件目录，选择 **Next AI Draw.io Community**，安装 **Draw.io Diagram Designer**。安装后新建对话，让 Skill 和 MCP 工具完成加载。

本地开发时可以改用仓库目录：

```powershell
codex plugin marketplace add D:\path\to\next-ai-drawio-codex-skill
```

上述市场安装方式遵循 OpenAI 的 [Plugin 打包文档](https://developers.openai.com/plugins/build/plugins)。

## 使用方式

可以显式调用 Skill，也可以直接描述需要的图表：

```text
使用 $design-drawio-diagrams 制作一张电商系统架构图。
把员工入职流程制作成跨部门泳道图。
在我现有的 architecture.drawio 中安全地增加消息队列。
```

Skill 会先推荐模板，询问缺失信息，再展示五到八行简报。获得确认后才会新建或大幅重建图表。默认使用 Codex-only 模式，直接在 `diagrams/` 下生成并校验不覆盖旧文件的 `.drawio`，不会打开浏览器。只有明确说“打开 Draw.io 预览”或“让我手工编辑”时，才进入 MCP 预览模式。需要时可以要求 PNG 或 SVG。

## 验证

运行完整测试和模板目录检查：

```powershell
npm test
npm run validate:catalog
```

维护者还可以检查固定版本 MCP 包及其工具列表：

```powershell
npm run smoke:mcp
```

检查导出的 Draw.io 文件：

```powershell
node skills/design-drawio-diagrams/scripts/validate-drawio.mjs diagrams/example.drawio
node skills/design-drawio-diagrams/scripts/validate-drawio.mjs diagrams/example.drawio --json
```

存在严重错误时命令返回非零退出码；普通排版警告不会让命令失败。

## 限制

- v0.1 不在线抓取模板，也不直接解析复杂 PDF 或 Word 文档。
- 参考图片功能依赖宿主是否支持图片读取。
- 云服务优先使用已验证的 Draw.io 内置形状，否则降级为带服务名称的通用图形。
- 项目固定 MCP 版本以便复现，不复制、分支或打包原项目源码。

## 项目关系与安全

本项目独立开发，未获得 Next AI Draw.io 或 draw.io 维护者的官方背书。项目集成单独发布的 MCP 包，不打包其源码或图标素材。归属说明见 [NOTICE](NOTICE)，安全问题报告方式见 [SECURITY.md](SECURITY.md)。

## 许可证

Apache License 2.0，详见 [LICENSE](LICENSE)。
