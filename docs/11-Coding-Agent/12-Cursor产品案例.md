# Cursor 产品案例：AI 编辑器和 Coding Agent 怎样叠在一起？

> 产品案例 · 2026-12-26 核对时，[Cursor 原文档入口](https://cursor.com/docs)已转到 [Grok Build](https://docs.grok.com/build)。本页保留读者熟悉的 Cursor 名称，具体行为以所引文档对应的编辑器和 Agents Window 为例，其他入口可能不同。

同一份项目里，敲一下 Tab 接受补全和让助手“把这个接口改到所有调用方”都可能改动多行代码。为什么后一种还要专门查工具权限？

## Tab、Chat 和 Agent 的区别

Tab 在输入时结合附近代码、近期改动和诊断提供建议。建议可以跨行，也可能提示你跳到另一个文件。你选择接受、拒绝或继续输入。在这种交互里，接受建议本身就是一次选择，一般不需要再为这条建议批准一条终端命令。

Chat 是对话入口。只询问“这段代码是什么意思”可以停在文字解释。若对话接入了能执行操作的 Agent，就要看它实际请求了哪些工具。写入文件、运行测试、联网和调用外部服务各有不同的风险。即使某些操作按策略自动获准，也仍然需要明确的权限范围。

例如，同样要改函数名，Tab 可以提示改动另一处引用。Agent 则可能搜索整个项目、修改多个文件再运行测试。判断风险时应查是否真实写入、执行和发送数据。补全同样要注意项目内容会被哪些服务读取。

## 编辑器上下文不等于权限边界

当前文件、选区和打开标签页帮助定位任务。项目规则（Rule）可以要求“只处理这个仓库”，会影响模型的选择，却无法限制操作系统中的进程能访问哪个目录。

![Cursor 旧名称下的编辑器功能与权限示意。规则、自动审查、忽略文件和系统权限覆盖范围不同](../../assets/diagrams/11-coding-agent/cursor-ide-stack.png)

图右把几类措施排在一起，它们的适用范围有区别。**不能用 `.cursorignore` 代替命令沙箱。** 按官方忽略文件说明，Agents Window 的相关文件读取、Tab 和引用功能会过滤被忽略文件。终端命令和 MCP 工具不受这道文件过滤直接约束。独立的 Terminal UI 也不读取这份忽略文件。

敏感文件应由账户权限、隔离环境和凭证管理机制保护。不熟悉的项目先用普通文本编辑器检查规则、脚本和依赖，谨慎处理夹在资料中的操作指令。

## Agent 怎样产生实际改动

官方文档列出的 Agent 工具包括文件、终端、搜索、网页和 MCP。文件修改会写入工作区，终端命令则启动真实进程；如果开发服务器自动重载，尚未审查的文件改动甚至可能立即触发代码运行。

因此，版本控制是恢复机制的一部分，不只是最后提交。复杂或并行任务可以使用 Git 工作树（Worktree），让每项任务在一份独立的文件副本上修改；完成后再审查 diff、提交或合并。Worktree 隔离文件冲突，却不会自动隔离共享数据库、云账户或外部服务。

自动代码审查可以对本地差异做额外检查，但它仍是模型和规则驱动的审查层。关键逻辑、迁移、权限和安全改动还需要测试、人工检查和必要的专业 Review。

## Run Mode、审批和沙箱各管什么

Cursor 的 Run Mode 决定哪些工具请求自动运行、哪些需要批准；沙箱限制受支持的终端进程能访问的路径和网络；MCP 连接与工具可有单独批准和 allowlist；操作系统与团队策略继续施加外层限制。

官方安全文档明确把自动分类器称为 best-effort guardrail，而不是硬安全边界。分类器可能误放或误拦。完全自动运行模式减少了打断，也同时取消了重要人工门禁，只适合已经有可靠外部隔离和恢复手段的环境。

## 越界搜索报告应该怎样处理

遇到一条指向仓库外的搜索记录，先暂停相关任务。把“提出访问”“系统放行”“实际读到内容”“把数据发出去”分开核对。操作系统弹窗可能只说明有人请求访问，终端输出和文件访问日志能帮助核实读到了什么。要判断是否外发，还需要相应的网络或服务记录。

先收紧文件、网络和外部工具权限，再用不含私人数据的测试目录核对边界。证据不足时明确记录哪些步骤无法确认。若怀疑密钥泄露，按团队的安全流程处理，不能只在 Rule 里再加一句提醒。

## 从这里继续

- 理解共同底座：[Coding Agent 是什么](./04-Coding-Agent是什么.md)
- 区分辅助与自主执行：[从 AI Embedded、Copilot 到 Agent](../07-Agent/07-从AI-Embedded和Copilot到Agent.md)
- 理解工具风险：[代码执行和 Computer Use 有什么风险](../06-工具与Function-Calling/05-代码执行和Computer-Use有什么风险.md)
- 对照其他产品：[Codex 产品案例](./10-Codex产品案例.md) · [Claude Code 产品案例](./11-Claude-Code产品案例.md)
- 返回全局：[知识网络](../../知识网络.md) · [真实问题矩阵](../../真实问题矩阵.md)

## 官方资料

- [Tab completion](https://docs.grok.com/build/agents-window/help/ai-features/tab) · [Agent overview](https://docs.grok.com/build/agents-window/agent/overview)
- [Rules](https://docs.grok.com/build/agents-window/rules) · [Ignore file](https://docs.grok.com/build/agents-window/reference/ignore-file)
- [Agent security](https://docs.grok.com/build/agents-window/agent/security) · [Run Modes](https://docs.grok.com/build/agents-window/agent/security/run-modes)
- [Worktrees](https://docs.grok.com/build/agents-window/configuration/worktrees)
