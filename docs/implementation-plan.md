# DSH DingTalk 发布仓库实施规格

本仓库是 `@dingtalk-real-ai/dsh-dingtalk` 的 DingTalk Real AI 官方公开主线。它以验收通过的源码快照建立干净 initial commit，不继承个人孵化仓库或内网仓库的 Git 历史。

## 第一版范围

- 只发布一个 NPM 包，不发布独立 SDK。
- 只保证兼容最新版本 DeepSeek Harness，并只管理 `web` profile。
- 首选入口为 `npx @dingtalk-real-ai/dsh-dingtalk@latest setup`。
- `setup` 负责 DSH 检查、精确版本插件安装、钉钉应用凭据、DWS 开关、图片模式、管理员绑定和启动提示。
- `doctor` 是只读诊断入口。
- 单个 `dsh web` 实例可启动多个钉钉机器人；各机器人的凭据、Stream、管理员绑定和状态文件相互隔离，单个机器人故障不得阻止其他机器人启动。
- 旧版单机器人配置继续可用，并由 `setup` 安全迁移到 `accounts[]` 与凭据引用。
- macOS 与 Linux 为支持平台，Windows 为实验性平台。

## 已确认的测试边界

1. CLI：用户通过 `setup` 新增或修改指定机器人，以及通过 `doctor` 观察到的分机器人行为。
2. 插件运行时：多机器人连接隔离，以及钉钉消息、绑定、图片和 DSH session 之间的公开行为。
3. 发布物：从干净构建生成的 NPM tarball 能安装到最新 DSH 的临时 `web` profile。

## 发布边界

- 本仓库不启用 GitHub Actions：PR 与 `main` 不自动构建，改动在本地运行 `pnpm run ci` 验证。
- 仓库只允许 squash merge；符合 Conventional Commits 的 PR 标题成为 `main` 上的提交标题。
- 本仓库是展示分支，已移除 NPM 发布自动化：没有 release workflow、`release.config.mjs`、`scripts/verify-release.mjs` 及其测试，也不依赖 semantic-release。
- 包名与 `publishConfig` 仍保留上游取值以保持一致；如需自行发布，请先改包名与 scope 归属，再另行配置 Trusted Publisher。
