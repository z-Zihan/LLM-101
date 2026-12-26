# MCP 工具、资源和提示是什么？

> 所属专题：MCP · 前置：[MCP 客户端和服务端是什么](./02-MCP客户端和服务端是什么.md) · 后续：[MCP 和 API 有什么区别](./04-MCP和API有什么区别.md)
>
> 最后核验：2026-12-26

MCP Server 可以暴露三类用途明显不同的能力：Tool 用来请求操作，Resource 用来读取内容，Prompt 用来提供可复用提示模板。把三者统称为 Tool，会让交互方式、权限和风险混在一起。

规范描述了三种典型交互。模型可以提议调用工具，应用负责选择资料，用户可以主动选择提示模板。具体界面可以有其他安排。图里的“可能产生副作用”尤其值得留意，工具也可以只读。

![MCP 三大核心原语 Tools、Resources、Prompts 职责与控制权三分图](../../assets/diagrams/09-mcp/mcp-three-primitives.png)

## Tool：可请求执行的动作

工具会声明名称和输入格式要求（Schema），通常还会提供描述。以创建工单为例，格式可以要求项目编号是整数、标题是文字，但编号恰好填成别的团队也可能符合格式。宿主仍要核对用户意图和权限，服务端还要检查是否允许在那个项目创建工单。

MCP Tool 与普通 AI Tool 的职责相同，区别在于它通过 MCP 的发现和调用机制暴露。Host 可以再把它转换成模型平台支持的 Function Calling 定义。

## Resource：可读取的上下文内容

资源用统一资源标识符（URI）指明要读的对象，客户端用 `resources/read` 请求其内容。它可以表示文件、数据库记录、应用状态或其他内容。Host 决定何时读取、是否展示给用户、以及哪些部分进入模型上下文。

Resource 不自动等于 RAG 或长期 Memory。它提供读取接口；检索、选择、缓存和上下文组织仍由应用设计。URI 能被列出，也不代表当前用户有权读取内容。

## Prompt：可选择的提示模板

客户端用 `prompts/get` 取回模板产生的一组消息，请求时可以带参数。例如 Server 提供“代码审查”模板，用户选择后再填入仓库范围。

MCP Prompt 不是平台隐藏的 System Prompt，也不能强制覆盖 Host 规则。它更像协议化提供的可复用入口，应让用户或应用明确选择。

## 同一份库存数据可以怎样提供

仓库 A 的库存快照有固定标识，应用按标识读取它，很适合做成 Resource。若要让模型按日期、仓库和商品组合查询，可以提供一个只读的查询 Tool。两种方式都能读数据，区别在于调用方要做的是按标识取内容，还是提交参数让服务执行一次查询。

“预占十件”会改变可售数量，需要单独的操作和授权。即使用户选择了“补货建议”模板并填好参数，取到提示消息也没有预占任何商品。

## 为什么拆开后更安全

读取项目说明适合 Resource，创建工单适合 Tool，套用复盘模板适合 Prompt。Host 可以为读取、执行和模板选择设计不同界面：Resource 做访问控制，Tool 做副作用确认，Prompt 展示即将应用的内容。

三类返回都可能不可信。Resource 可能包含 Prompt Injection，Tool Result 可能过时或失败，Prompt 可能夹带不适合当前任务的指令。来源可见、最小权限和日志仍然必要。

工具返回的结果还可以附带资源链接。例如，查询工具给出库存总量和明细文档地址。需要核查某一项时，应用可以再按权限读取原文，不必把整份明细塞进第一次回答。

## 从这里继续

- [MCP 和 API 有什么区别](./04-MCP和API有什么区别.md)
- [MCP 和 Function Calling 有什么区别](./05-MCP和Function-Calling有什么区别.md)
- 返回：[知识网络](../../知识网络.md) · [真实问题矩阵](../../真实问题矩阵.md)

## 资料与核验

- [MCP Specification: Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [MCP Specification: Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources)
- [MCP Specification: Prompts](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts)
