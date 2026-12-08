# AGENTS.md — Pages 发布规范

- 独立网页正式发布在 C666249/pages 的 main 分支，固定网址 https://c666249.github.io/pages/项目目录/。
- 先读 README.md、PAGES.md、对应目录的 AGENTS.md；涉及 FMV 或 PDV，阅读其各自规范。不要依赖聊天记录。
- 新项目使用独立目录与 index.html，资源尽量相对引用；禁止把无关独立网页塞入 study-hub。
- 已交付的带版本路径必须保留，不可覆盖或重定向到最新版本。Six 历史版本冻结，新增版本独立目录，并更新项目版本登记。
- 可在 projects.json 添加名称、分类、entry（建议入口）、legacy（是否有旧地址）；即使忘记登记，构建也会发现新增顶层网页及其历史版本。PAGES.md 和 index.html 自动生成，不手改。
- 新网页及资源不得发布秘密、凭据、未授权私人资料。修改前核对 localStorage、IndexedDB、Service Worker 作用域及路径兼容性。
- 提交后确认 Pages 工作流成功，检查实际在线地址。不能把仅推送说成已上线。
- Study Hub 正式刷题和知图必须继续更新 C666249/study-hub；不要复制其 Android、题库或正式页面至此。
- 迁移期旧入口只读兼容；未验证新站前不得删除旧项目。旧版本原地址长期保持有效。
