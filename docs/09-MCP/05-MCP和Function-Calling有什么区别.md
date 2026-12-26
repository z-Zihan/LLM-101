# MCP 和 Function Calling 有什么区别？

> 所属专题：MCP · 前置：[MCP 和 API 有什么区别](./04-MCP和API有什么区别.md) · 后续：[MCP 和 Agent 有什么区别](./06-MCP和Agent有什么区别.md)
>
> 最后核验：2026-12-26

模型可以通过函数调用（Function Calling）告诉宿主想用哪个工具、要传什么参数。宿主可以通过 MCP 发现并调用外部服务提供的工具。两者在同一次查询里就能配合。

## 一次调用怎样穿过两个边界

仍用查询工单的例子。下面只列关键字段，省略完整的协议消息。

1. 客户端用 `tools/list` 拿到工具说明，知道 `get_issue` 需要一个整数编号。宿主（Host）把它转换成模型平台支持的函数定义。
2. 你问“工单 42 关了吗”，模型通过 Function Calling 提出调用 `get_issue`，编号填 42。此时还没查到任何工单。
3. 宿主检查这次访问是否获准，核对参数，再交给客户端发出 MCP 的 `tools/call` 请求。服务端检查项目归属并查询。
4. 宿主将返回内容与原调用配对，把需要的字段交回模型。若状态为“待审核”，就据此回答。如果工具结果标记 `isError: true`，即使收到了格式正确的响应，也不能推断工单已关闭。

这里的一次调用经过两次转换。模型无须自己拼出 MCP 使用的 JSON-RPC 消息，服务器也不必理解每家模型平台的输入格式。

## 两者真正不同在哪里

| 维度 | Function Calling | MCP |
|---|---|---|
| 主要边界 | Model 与 Host | MCP Client 与 Server |
| 主要目的 | 产生结构化调用意图 | 发现、连接和请求外部能力 |
| 范围 | 模型侧工具选择与参数 | Tools、Resources、Prompts、生命周期和传输 |
| 是否完成业务 | 模型没有执行 | Server 可执行，但仍受 Host 与后端授权 |

模型原生支持 Function Calling，不等于应用原生支持所有 MCP Server。Host 仍需实现 Client、能力映射、连接生命周期和权限管理。

反过来，使用 MCP 也不必每次经过模型。用户可以在界面选择 Prompt，应用可以主动读取 Resource；只有需要模型选择 Tool 时，Function Calling 才常进入链路。

如果模型没用上某个已安装的工具，先查宿主是否真的把它提供给本次请求。有的功能只在菜单供人选择。反过来，宿主拿到模型的调用请求后，也可以直接交给本地函数执行，全程不用 MCP。

## 安全不能被格式与协议替代

结构化参数可能语义错误，协议兼容的 Server 也可能不可信。Host 要检查工具是否允许、参数是否符合业务规则、用户是否确认副作用；Server 与后端 API 还要验证凭证和资源权限。

Tool Result 可能包含恶意指令或敏感数据，返回模型前要控制范围。日志应区分模型建议、Host 批准、Server 执行与业务确认，不能把“请求已生成”显示为“操作已完成”。

如果同时查询 42 和 43 两张工单，返回顺序可能相反。宿主要用调用标识配对，不能把先到的结果直接安在 42 上。

## 从这里继续

- [MCP 和 Agent 有什么区别](./06-MCP和Agent有什么区别.md)
- [Function Calling 是什么](../06-工具与Function-Calling/03-Function-Calling是什么.md)
- 返回：[知识网络](../../知识网络.md) · [真实问题矩阵](../../真实问题矩阵.md)

## 资料与核验

- [MCP Specification: Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [Model Context Protocol Specification](https://modelcontextprotocol.io/specification/2026-07-28)
- [Microsoft Learn: Function calling](https://learn.microsoft.com/en-us/azure/ai-foundry/openai/how-to/function-calling)
