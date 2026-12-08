# DSH 数字员工 Channel

数字员工是与现有机器人平级的独立 Channel。机器人模式不依赖 DWS；只有启用了 `digitalEmployees[]` 的员工才要求本机安装兼容 DWS。普通消息使用文本事件和文本引用回复；审批／提问默认优先 A2UI，能力缺失时降级文字。多员工隔离运行。

> 发布门禁：DSH fake 已对齐 DWS 的真实 ready、snake_case 事件、统一 JSON envelope 与 Channel 命令路径。仍须固定 DWS/DSH/DEAP 精确 SHA 做真实组织联合验收；缺少任一能力或本地审计不可写时，该员工 fail-closed，机器人和其他员工不受影响。

## 接入与配置

DWS 是唯一创建和绑定入口：

```text
dws dingtalk-tag connect --agent-uuid <uuid> --channel dsh
```

DWS 完成授权码交换并将 Refresh Token 写入独立 Profile 后，通过 stdin 调用：

```text
dsh-dingtalk digital-employee register --stdin --json
```

注册文档固定为 `schemaVersion: 1`，包含 `agentUuid`、展示名、精确 `corpId:userId` Profile、当前用户的 `operatorOpenDingTalkId`、`protocolVersion: 1` 和可选 `bindingRevision`（旧绑定默认为 0）。注册是加锁、原子、幂等的，只更新目标员工；任何 Token、AuthCode、Secret、可执行路径或未知字段都会被拒绝。

## 已连接员工与记忆

DSH Web 左栏的「钉钉」管理账号、发布和连接；「已连接员工」管理本机已绑定员工的记忆和 DSH 插件。管理页使用 DWS 查验当前可用的账号是否为该员工的已发布主管；如果员工不在列表中，先在「钉钉」检查主管账号和本机绑定。运行停止但仍绑定的员工也可以管理。

| 记忆 | 用途和范围                                                                                                                                                                                                                    |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 用户 | 同一本机安装内，同一组织、同一钉钉身份共享一个文本段。员工工具仅可访问当前发言人的记录；已验证的本机管理者可管理共享记录。群里不应公开用户记忆正文。                                                                          |
| 事实 | 每条事实有正文、创建和更新时间，按关键词检索。默认每员工 200 条，可设为 1–1000；超限或降低上限时按创建顺序淘汰最旧记录，编辑不改变顺序。聊天写入的事实只向原会话开放；控制台新增的事实可供该员工各会话读取。                  |
| 业务 | 每个员工独立保存流程，使用稳定的 `dingtalk-workflow-…` Skill 名称加载。流程可记录历史误区、适用条件、修正后的步骤。员工只在绑定主管私聊中可持久化流程更新，管理页也可增改删。流程不授予权限；不要在流程中保存凭据或个人资料。 |

聊天使用 `dingtalk_employee_memory` 按需读写用户记忆、检索或记录事实、查找或更新业务流程，再用预设提供的 `skill` 工具加载流程。聊天不会把每条消息自动归档成记忆；记忆正文按需读取，不默认附到模型上下文。不同员工的业务 Skills 不写入共享工作区，也不注册到 Host 层。控制台更新在下一次聊天任务中可见；删除记忆或业务流程不会删除已经进入会话记录的历史工具结果。插件将这些数据保存在本机插件状态目录；备份用户记忆也需保留同目录下的 `employee-identity.key` 才能维持身份关联。插件解绑不会自动删除记忆。

## 发言人身份与业务授权

数字员工聊天上下文仅新增发言人的本机匿名 ID、DWS 提供的昵称（有值时）和私聊／群聊类型。DWS 1.0.71 的 IM 事件没有职位、部门或发送者 OAuth Token；不会猜测这些字段。同一组织中收到相同 OpenDingTalkId 时匿名 ID 稳定；钉钉返回不同 OpenDingTalkId 时不按昵称合并。

受信任的业务执行插件可注入 Host 服务 `dingtalkEmployeeAuthorizations`，在工具执行回调内调用 `ctx.dingtalkEmployeeAuthorizations.current(exec)`。传入**宿主传给工具的原始 execution 对象**，不要接受模型传入的身份参数。返回值包含该入站回合已验证的发言人 OpenDingTalkId、员工／绑定版本、DWS Profile、会话类型和投递授权策略；该记录只在宿主进程内有效，回合结束、取消或员工停止后不可读取。普通 Web 会话、通知任务和未匹配的调用不返回身份。它是钉钉入站主体，不是业务系统的访问令牌；业务插件须在服务端独立校验下游权限，不得把返回值放进模型工具输出或日志。

## 按员工分配 DSH 插件

在 DSH Web 左栏打开「已连接员工」，选择员工，再打开「DSH 插件」并保存分配。每个员工默认不启用任何可选插件，也可以保存空选择来取消全部分配。保存后从下一条聊天任务生效，包括已有会话；不打断正在执行的任务，不需要重启。分配随当前绑定版本保存；重新绑定产生新版本时需重新分配。

这里管理的是**员工专用 Agent 能力**，不是 DSH 全局插件开关。管理员先安装可信的 DSH 能力包；包的 Host 入口只注册能力声明，工具、提示词等能力由 Agent 插件在任务开始时挂载、结束后卸载。没有安装这类能力包时，管理区会显示空列表。原有 Agent 预设、Host 插件、普通机器人和仅允许发送通知的业务事件不受该设置影响。不要把仅供某些员工使用的能力同时注册在 Host 或通用预设里。此机制不是对第三方插件代码的安全沙箱。

能力包可按下面的方式声明一个可分配插件。在包的 `cordis.patch.yml` 中安装此 Host 入口，`agent.js` 实现通常的 Cordis Agent 插件（例如使用 `ctx.tools.register` 注册工具；异步初始化需要由 `apply` 等待完成）。注册 ID 应稳定、唯一，采用小写字母、数字和连字符，例如 `expense-review`。

```js
import * as expenseReview from './agent.js'

export const inject = ['dingtalkEmployeePlugins']

export function apply(ctx) {
  ctx.effect(() =>
    ctx.dingtalkEmployeePlugins.register({
      id: 'expense-review',
      name: '报销审核',
      description: '提供报销单核验和审批建议。',
      plugin: expenseReview,
    }),
  )
}
```

## 员工级生命周期

DWS 是 binding 与运行期望的权威。用户使用 `dws dingtalk-tag connect status/list/stop/restart/unbind/rebind`；DSH 负责实际运行和释放，不管理 DWS Token。

DSH 提供 `digital-employee runtime --stdin --json` 私有机器入口。输入为 protocolVersion、action（prepare/start/status/stop/release）、agentUuid、dwsProfile、bindingRevision；由 `DSH_DINGTALK_STATE_DIR` 下的私有 Unix socket 交给当前宿主。目录 0700、socket 0600；同一目录仅一个控制宿主。宿主不可达返回 unknown，不能视为已停。

启动先探测 `bindingAccessPolicy=true`，再读 DWS `channel binding --stdin`，核对身份、绑定版本、running 期望及明确的 `accessPolicy`。仅接受 `platform` 或 `local_allowlist`，缺失或未知策略提示升级并拒绝启动；策略只能来自已验证的绑定响应，不能由员工配置自填。平台策略还须返回可信的员工 `selfOpenDingTalkId`，用于过滤未经过插件发送账本的自身消息；DWS 优先读取匹配绑定的本地自身身份，旧绑定缺失时仅用员工自身 Profile 查询一次自己，不查询主管或可见范围。随后持有 DWS 内部 Profile lease，才启动 Consumer。lease 与原生 Adapter 共享运行锁，同机同配置目录互斥。旧 DSH 宿主没有该协议，升级时必须先正常退出旧宿主。

受管 `local_agent` 信任钉钉平台投递授权：私聊可见即可聊，撤销可见性后已有会话也不再投递；群聊只处理原生 @ 当前员工的消息。平台保证切换员工类型后停止向旧绑定投递，切回须重新绑定。插件不逐条查询可见范围，也不依赖主管 Profile 迁移或主管登录状态来启动。DWS 仍在启动和每次发送前核对绑定身份与状态。lease 失败只记录固定 `employee_lease_unavailable`，不透传原始 stdout/stderr、message/hint/cause。

停止顺序：禁止新任务并丢弃未执行队列 → 取消审批/问题等待 → 停 Consumer → 取消并 dispose 本 Channel 自己创建/恢复的 Agent → 等待回合、事件与所有下行调用结束 → 移除监听 → 最后释放 lease。借用 Web UI 所有的运行实例会被拒绝，不 dispose 其他实例。无法确认释放时保留阻塞状态，不承诺换绑成功。

旧会话没有被其他宿主持有时，数字员工仍按原会话 ID 恢复。如果原会话已在 Web 等其他入口被激活，连接器不接管原 Agent；仅在本地审计和会话事件能验证历史属于该钉钉会话时，才从已完成的回合续接，并在新会话创建及审计成功后切换钉钉会话绑定。原会话和不属于该钉钉会话的后续输入不受影响。恢复失败、历史无法验证或绑定写入失败时保留原绑定，不静默创建空会话；任务审计记录脱敏失败码。

A2UI 与文字审批/问答都随目标员工停止取消。决定审计和终态卡片更新排空后才确认释放；迟到回复与重连期间完成的旧入站不能恢复 ready，仅真实订阅就绪才能恢复连接状态。

正常释放由宿主向 lease stdin 写入 `released` 确认。在 POSIX 上，租约和员工的订阅、回复等 DWS 子进程与宿主终端进程组分离，但仍由宿主等待退出。这样 Ctrl+C 或进程组 SIGTERM 不会在宿主完成清理前打断租约。通过交互式 `dsh-dingtalk setup` 重启 Web 宿主时，会先通过私有控制入口等待已启用数字员工停止，再向宿主发送 SIGTERM，不更改 DWS 的运行期望。请勿重复发停止信号或用强杀代替正常退出。

异常 EOF 或 lease 崩溃在 DWS 留下私有隔离标记。DSH 在对应实例的 Consumer、Agent 和下行全部停止后，会在本机保存停止凭据，再向 lease 确认释放。若 DSH 在两步之间退出，「恢复 DSH 连接」可以向 DWS 提供与现有隔离标记精确匹配的停止凭据，由 DWS 持有运行锁核验和清除标记，再用原绑定启动。没有匹配凭据时仍保持阻塞；不根据 PID 消失、超时或空注册表推断释放，不提供强制接管。

插件通过 Cordis `ctx.effect` 管理控制入口和机器人 Stream 的获取与释放；卸载、重载和宿主正常退出会等待异步清理，包括仍在初始化的资源。不能用普通 `ctx.on('dispose')` 事件代替该生命周期。退出宽限内无法完成释放时仍按异常退出处理；升级插件不会自动清除旧版本遗留的租约隔离标记。

release 在上述停止完成后删除目标注册配置；普通 stop 保留配置。DWS 停止期望会在宿主重启时再次校验，旧配置不会绕过新 bindingRevision 复活员工。独立机器人仍不依赖 DWS，不重启整个宿主。

注销必须显式确认：

```text
dsh-dingtalk digital-employee unregister --agent-uuid <uuid> --json --yes
```

注册后运行交互式 `setup`，选择“管理数字员工 operator 与白名单”。通过 DWS manage/connect 管理的 local_agent 信任平台按已发布可见范围授权投递，额外私聊白名单和群白名单不参与授权；其他本地场景默认只有 operator 可私聊。配置只保存稳定身份和 Profile selector，不保存 DWS 凭据。

## DWS/DSH 协议

DSH 启动每个员工前先执行只读能力探测，要求 DWS 同时声明：

- Event Consume；
- `chatDelivery=true`（通用 chat 文本回复与 operator 私聊）；
- `bindingAccessPolicy=true`（启动绑定访问策略）；
- `auditMode=local_required`；
- `protocolVersion: 1`。

事件进程固定使用参数数组启动，不经过 shell；A2UI 能力预检通过时还订阅 `user_card_action_triggered`，控制回调独立于模型任务队列：

```text
dws --profile <corpId:userId> event consume
  user_im_message_receive_o2o_all
  user_im_message_receive_at
  --flatten --format ndjson
```

以上为 `platform` 策略；`local_allowlist` 仍订阅 `user_im_message_receive_group_all` 并应用原本地群白名单。

DSH 同时排空 stdout/stderr，只有 ready 行匹配 `^\[event\] ready(?:\s|$)` 后才接受 NDJSON；允许 `event_count`、`bus_pid` 等后缀。`--flatten` 事件不要求额外 schemaVersion，直接消费真实 snake_case 字段：

```json
{
  "type": "user_im_message_receive_o2o_all",
  "event_id": "stable-event-id",
  "message_id": "open-message-id",
  "conversation_id": "open-conversation-id",
  "sender_open_dingtalk_id": "stable-sender-id",
  "sender": "display-name",
  "content": "message text",
  "event_time": "timestamp"
}
```

启动探测必须满足 `capabilities.chatDelivery=true`，缺少时拒绝启动并提示升级 DWS。回复使用 `chat +messages-reply`，主管私聊使用 `chat +messages-send --open-dingtalk-id <固定主管>`；正文参数为 `-`，配合 `--body-stdin --wait-delivery --employee-context <绑定 JSON>`。绑定上下文包含 agentUuid、channel、bindingRevision，DWS 在发送前重新核对 bound/running 状态和固定主管。connect 已授权的宿主传 `--yes`，chat 自身的确认规则保持生效。`dingtalk-tag channel reply` 和 `channel operator-private` 已删除，双方须配套升级。chat 支持当前直接回执与成功 envelope。发送失败或状态未知均不切换入口重发。仅当 DWS 确认是在引用回复的发送前查询阶段遇到 `430104` 限流时，等待后用原幂等键尝试一次；仍限流则标记为未发送，不把员工连接标记为故障。`--allowed-users` 控制入站触发权限，不能代替固定主管。正文不会进入 argv、环境变量、配置、日志、运行状态或测试快照。回复结果必须回传 `openMessageId`、`conversationId`、`deliveryStatus` 和原幂等键。`deliveryStatus: unknown` 不自动重发，避免重复消息。

### 回执超时的 IM 故障提示

DWS 对同一发送任务的回执最多等待 2 秒；中途恢复就正常完成，不发送故障提示。若 DWS 最终以结构化 `delivery_unknown` 错误退出，插件先将员工保持在 fail-closed 状态，再向原会话引用原消息尝试发送一次固定中文提示：送达状态未确认、原回复可能已经送达、请勿重复执行，以及错误类型和 `DE-` 开头的排查编号。不透传服务端自由文本、凭据或原回复正文；也不将未知送达描述为任务执行失败。

故障提示继续使用相同 Profile、绑定校验和 `chat +messages-reply --wait-delivery`，有独立幂等键，并在发送前审计、持久化领取记录。同一事件在账本保留范围内最多尝试一次提示（与其他去重记录相同，最多保留 10,000 条），重启后也不会再次提示。绑定停止或变更、审计或账本不可写时不绕过校验。通知自身失败或送达未知只落本地记录，不递归通知、不重发原文、不恢复员工 ready，也不把原任务记为成功。正常停止会等待通知及其审计完成。

提示自身也需要发送和查询回执，所以整体处理可能超过原回复的 2 秒等待预算。同一 IM 通道完全不可用时，无法保证故障提示送达；此时依靠本地日志排查。其他错误类别、取消、非结构化错误不会误触发这条回执超时通知。

审计由 DSH 按员工写入本地 JSONL，目录 `0700`、文件 `0600` 并加锁；只包含事件、Session、操作类型、工具名、状态、时间、回复消息 ID、trace ID、diagnosticId 和 failureCode 等元数据，不含消息正文。本地审计不可写时不开始新任务；未来远程转发只能是可选 best-effort 扩展。

## 本地运行与隔离

- `platform`：启动时从 DWS 已验证绑定确定。私聊消息经过平台可见范围授权后才投递，群聊只接受原生 @ 当前员工；均不再逐条查询 `channel binding`、visibility 或通讯录，不叠加本地白名单。
- `local_allowlist`：单聊接受 operator 或 `allowedDirectSenders`，群聊接受 `allowedGroups`，保持已有群消息触发语义。未知策略、缺少 `bindingAccessPolicy` 能力或绑定身份不符拒绝启动，须配套升级 DWS，不降级为默认放行。
- 未授权消息静默丢弃，只上报无正文的拒绝审计。
- 敏感操作优先通过 operator 私聊的 A2UI 卡片审批；能力不可用时使用 operator 私聊一次性确认码。白名单普通成员不能批准。
- 会话键包含 `agentUuid + conversationId`；`chat-sender` 还包含发送者身份。
- 每个员工拥有独立的进程、Queue、Session binding、事件 ledger、发送消息 ledger 和 `0700/0600` 状态目录。
- 先按已验证员工自身 `selfOpenDingTalkId` 过滤自发消息，再按 `eventId` 持久化去重；已发送 `openMessageId` 额外阻断回复回环。
- 启动失败按 DWS `retryable=false/true/unknown` 执行 `0/2/1` 次重试。
- 停止时先关闭 stdin，等待优雅退出，再发送 SIGTERM；正常路径不使用 SIGKILL。

`tools.enabled` 只控制 DWS Agent 工具，不控制数字员工 Channel。

## 诊断

`doctor` 和 `doctor --json` 按员工输出：

- `agentUuid`、精确 DWS Profile 和协议版本；
- 白名单数量；
- 能力探测、ready 和单聊/群聊订阅；
- 最近事件、回复和本地审计是否被观察到；
- 脱敏失败码。

诊断不输出 operator、白名单具体身份、凭据或聊天正文。

用户反馈 IM 中的 `DE-...` 编号后，在宿主日志（DWH 通常为 `var/<employee>/logs/agent.log`）中查找 `delivery_failure_notice diagnosticId=DE-...`，并在插件状态目录下的 `digital-employees/<agentUuid>/audit/<agentUuid>.jsonl` 查相同 `diagnosticId`。`reply_delivery_unknown` 记录原回执失败，`delivery_failure_notice` 记录提示的 `claimed/delivered/unknown/failed` 结果；结合审计中的 eventId、sessionId、时间定位 DWS `logs/dws.log` 的原始业务错误。排查编号属于插件本地关联键，不是服务端 trace ID；最终 `delivery_unknown` 不一定含最后一次服务端错误码，不能据此认定一定是 `1001`。本地审计无法落盘时，宿主日志会尽力记录安全的准备或审计失败状态。

## 发布与验收边界

联合验收使用固定 DSH/DWS/DEAP SHA，依次覆盖机器人无 DWS 基线、一次 connect、四类白名单消息、唯一 Session/回复/审计、重启恢复、双员工隔离和故障注入。完整步骤见 [验收清单](acceptance-checklist.md)。

业务 ack/replay/cursor 未完成前只能声明“可用 MVP”，不能承诺 exactly-once 或不丢消息。A2UI 审批／提问的能力要求、降级条件与局限见 [交互说明](a2ui-interactions.md)。普通回复的 AI Card、图片、文件、语音和无 DWS 运行模式仍后置。

## 本地联合验收

构建 DWS 后，设置 `DWS_JOINT_BINARY` 为其绝对路径，运行 `node --test test/digital-employee-chat-delivery.test.mjs`。测试使用真实 DWS 子进程、隔离绑定目录与本机受控 MCP，验证回复、主管私聊、未知回执及绑定/会话校验；不发送真实钉钉消息。未设置该变量时，常规测试只执行新旧能力协商与失败不重发的模拟用例。
