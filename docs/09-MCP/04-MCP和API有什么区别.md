# MCP 和 API 有什么区别？

> 所属专题：MCP · 前置：[MCP 工具、资源和提示是什么](./03-MCP工具资源和提示是什么.md) · 后续：[MCP 和 Function Calling 有什么区别](./05-MCP和Function-Calling有什么区别.md)
>
> 最后核验：2026-12-26

API 是软件接口的广泛概念；MCP 是面向 AI Host 连接外部能力的一套具体开放协议。MCP Server 常在内部调用既有 API，所以两者更多是上下层组合，不是互相淘汰。

## 项目管理 API 怎样被包装成 MCP

项目平台已有 HTTP API，负责创建任务、查询项目和修改状态。一个 MCP Server 可以把其中少量操作包装成工具，并把项目说明作为资源提供给应用。

用户要求“把报销流程改成待审核”。宿主先核对项目和权限，再通过 MCP 请求“修改状态”。服务端把请求转换为项目平台接受的接口参数。平台核验身份和状态转换是否允许，返回更新结果。若平台规定只有部门负责人能发起审核，在宿主里点击确认也不能替代这个条件。

## API、OpenAPI 与 MCP 各自描述什么

API 可以是网络接口、代码库函数或操作系统接口。OpenAPI 以机器可读形式描述 HTTP API 的路径、参数和响应。MCP 则约定 Host、Client、Server 角色，以及版本声明、能力发现、Tools、Resources、Prompts 和消息交互。

| 维度 | 一般 API | MCP |
|---|---|---|
| 范围 | 软件接口的上位概念 | AI 连接场景的具体协议 |
| 调用方 | 任意软件组件 | Host 内 Client 与 MCP Server |
| 能力发现 | 取决于接口与文档 | 协议定义发现方式 |
| 版本兼容 | 各自设计 | 2026-07-28 版逐请求声明版本 |
| 传输 | 可采用多种机制 | 当前规范提供标准传输 |

表格比较的是抽象层次，不表示所有 API 都缺少发现或生命周期。成熟 API 可以自行实现类似能力，只是没有采用 MCP 的统一形状。

## 什么时候直接 API 已经够用

系统只连接一个稳定服务，调用方和接口都由同一团队控制，直接调用业务 API 往往更简单。增加 MCP 层会带来 Server 实现、生命周期、权限映射和运维成本。

当同一能力要被多个 AI Host 发现使用，或一个 Host 要连接许多来源时，统一协议的复用价值更明显。是否使用 MCP，应从集成数量、生态兼容、权限和维护成本判断。

## 版本演进：谁为兼容负责

即使两边都叫“版本升级”，要排查的位置也不同。

按 2026-07-28 版，客户端可以用 `server/discover` 先查支持的版本，也可以直接请求。遵循这套规则的服务端若不支持请求中的版本，会返回版本错误并列出支持的版本。客户端可以改用双方都实现的版本。

若服务端只支持 2025-11-25 版，它还在等 `initialize` 握手，未必能给出上述版本清单。此时要核对客户端是否也支持旧版流程。只把消息里的日期改成旧版日期，补不上缺少的握手。

若项目平台把“待审核”的编码换了，旧版 MCP 工具可能仍然列得出来，却在修改状态时失败。此时要修服务端到业务 API 的转换。如果新接口还要求填写审核人，服务端无法推断，就要相应调整工具参数，让应用补齐信息。

## 两层安全都不能省

Host/MCP 层决定是否向模型提供工具、用户是否同意当前操作；后端 API 仍要验证身份、资源权限、业务规则，还要考虑重复请求的后果。例如，两次相同的创建请求是否会生成两个工单？Host 已确认不能成为后端跳过授权的理由。

反过来，API 有鉴权也不等于模型操作获得用户意图授权。模型可能选错工具或参数，破坏性动作仍需在 Host 侧确认和限制。

导入一份 OpenAPI 文档可以帮助生成适配代码。要让客户端真的能列出和调用工具，还得实现协议消息、选择开放哪些接口，并把用户权限传到正确的业务范围。

## 从这里继续

- [MCP 和 Function Calling 有什么区别](./05-MCP和Function-Calling有什么区别.md)
- [MCP 和 Agent 有什么区别](./06-MCP和Agent有什么区别.md)
- 返回：[知识网络](../../知识网络.md) · [真实问题矩阵](../../真实问题矩阵.md)

## 资料与核验

- [Model Context Protocol Specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28)
- [MCP Architecture overview](https://modelcontextprotocol.io/docs/2026-07-28/learn/architecture)
- [OpenAPI Specification](https://spec.openapis.org/oas/latest.html)
- [MCP Versioning and Compatibility](https://modelcontextprotocol.io/specification/2026-07-28/basic/lifecycle)
