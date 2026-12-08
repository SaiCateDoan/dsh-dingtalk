# 开发约束

- 本仓库只包含 `@dingtalk-real-ai/dsh-dingtalk` 一个入口，不拆分公共 SDK。
- 第一版只适配最新版 DeepSeek Harness 的 `web` profile。
- 使用 Node.js `^22.19.0 || >=24.0.0` 与 pnpm 11；提交前在本地运行 `pnpm run ci`。
- 本仓库是上游 `DingTalk-Real-AI/dsh-dingtalk` 的展示分支，不发布 npm 包，也不启用 GitHub Actions：没有 CI 或 release workflow，不要新增 `.github/workflows`。
- 不得提交真实 Client Secret、二维码、绑定口令、用户消息、内部地址或内网仓库内容。
- `setup`、`doctor`、消息桥接和 NPM tarball 是稳定的行为边界；变更这些行为时应先补测试。
- 包名仍保留 `@dingtalk-real-ai/dsh-dingtalk` 以与上游一致；如需自行发布，必须先改包名、scope 归属和 Trusted Publisher 配置。
