# Function Calling 是什么？

> 你现在的位置：[AI 工具](./02-AI工具到底是什么.md) → **Function Calling** → [Agent](../07-Agent/01-Agent到底是什么.md)
>
> 所属专题：工具与 Function Calling · 主路线衔接：[Agent 到底是什么](../07-Agent/01-Agent到底是什么.md)

模型回复“我来查一下”，订单系统里发生了什么？可能什么也没发生。函数调用（Function Calling）让模型按约定的结构提出调用请求，写明函数名和参数。外部应用读取并检查请求，再决定是否执行。

## 从查询订单看完整循环

先看图里的天气查询。应用在第 4 步检查请求，通过后才会在第 5 步访问天气服务。

![Function Calling 四方握手泳道时序图（用户、宿主、LLM、外部 API）](../../assets/diagrams/06-tools-mcp/function-calling-sequence.png)

第 8 步省略了应用转发答案的过程。图里的气温和降雨情况都是示意。要回答“今天会下雨吗”，还得知道第 6 步返回的是今天的预报，还是某一刻的观测。若只有当前观测，就只能报告当时的天气。若第 4 步校验失败，应用可以拒绝调用，也就没有这份天气结果。

换成查订单，应用先提供函数定义：`get_order_status` 用订单号查询状态，输入 `order_id` 必须是字符串。用户问“A1024 到哪了”，模型提出的请求可以简化成下面这份 JSON 示意。实际接口还可能带调用标识，参数也可能先编码为字符串。

```json
{
  "name": "get_order_status",
  "arguments": {
    "order_id": "A1024"
  }
}
```

此时还没有查订单。宿主要确认当前用户有权访问 A1024，再调用业务函数，把“已发货”或错误状态作为工具结果送回模型。

假设模型同时请求查询两笔订单，第二笔先返回。应用要用调用标识把结果配回各自的请求，不能按先后顺序硬配。若第一笔超时，就只能报告第二笔的状态。

## Schema 能保证什么

函数定义通常包含名称、用途说明和参数 Schema。Schema 可以规定字段类型、枚举范围、必填项和嵌套结构，帮助模型输出可解析数据，也方便宿主做第一层校验。

它不能证明业务意图正确。`amount: 1000` 是合法数字，不代表用户同意付款；`path: "/data/file"` 是合法字符串，不代表模型有权删除文件。权限检查、业务规则和副作用确认必须在模型之外。

即使平台提供“严格结构化输出”，它通常解决的是格式遵循，不应被理解为事实、权限与安全全部通过。模型仍可能选择错误函数或填入语义上不合理的合法值。

## Tool Calling、Function Calling 和 API

Tool 是系统提供的能力。Function Calling 是用函数名和结构化参数请求能力的一种常见接口。Tool Calling 常是更宽泛的平台术语，可能覆盖函数、搜索、代码执行等多类工具；具体字段应以平台当前文档为准。

API 则负责软件间实际交互。常见链路是：模型把自然语言转成函数参数，宿主再调用外部 API。Function Calling 背后也可以是本地函数，不要求经过网络。

OpenAPI 可以描述一个 HTTP API 的路径和 Schema，MCP 可以让宿主发现并调用远端工具；它们和 Function Calling 处于相邻层，却不是互相替代的同义词。

## 多次调用怎样变成 Agent 行为

一次调用通常是“请求—执行—返回”。Agent 会保留目标和状态，根据结果决定下一步：先搜索订单，再读取物流，发现异常后请求人工处理。循环、停止条件和失败恢复由宿主编排，不是 Function Calling 这一个机制自动提供。

模型可能一次请求多个独立工具，也可能必须等待前一项结果才能生成下一项参数。并行能降低延迟，但有依赖或副作用时要保持顺序。宿主需要为每次调用设置唯一标识，正确匹配请求与结果。

## 安全边界怎样落地

把模型输出视为不可信输入。先验证函数是否在允许列表，再校验 Schema、用户权限、资源范围和业务条件。写操作要检查是否需要人工确认，以及重复提交同一请求是否仍只产生一次预期效果。后一种性质叫幂等。调用标识能配对请求和结果，不能自动保证业务系统会去掉重复退款。

工具结果同样是不可信外部数据，不能让网页或文件里的文字越权改变系统指令。日志应区分“模型提出”“宿主批准”“工具执行”“业务确认”四种状态，避免 UI 把建议误报为成功。

## 从这里继续

- 主路线下一站：[Agent 到底是什么](../07-Agent/01-Agent到底是什么.md)
- 回看能力包装：[AI 工具到底是什么](./02-AI工具到底是什么.md)
- 理解软件边界：[API 到底是什么](./01-API到底是什么.md)
- 回看历史位置：[从 RAG、工具调用到 Coding Agent](../../history/03-从RAG工具调用到Coding-Agent.md)
- 返回全局：[知识网络](../../知识网络.md) · [真实问题矩阵](../../真实问题矩阵.md)

## 资料与核验

- [OpenAI: Function calling](https://developers.openai.com/api/docs/guides/function-calling)
- [Model Context Protocol Specification: Tools](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)
- [JSON Schema Core](https://json-schema.org/draft/2020-12/json-schema-core)
- [OpenAPI Specification](https://spec.openapis.org/oas/latest.html)
