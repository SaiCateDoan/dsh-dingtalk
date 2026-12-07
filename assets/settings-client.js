window.__ModuleLoader__.load({
  id: '@dingtalk-real-ai/dsh-dingtalk',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const ns = 'dsh-dingtalk-settings'
    const fields = {
      employee: [
        ['digitalEmployeeFeatures.businessEvents.todo', 'todo', 'boolean'],
        ['digitalEmployeeFeatures.businessEvents.calendar', 'calendar', 'boolean'],
        ['digitalEmployeeFeatures.businessEvents.approval', 'approval', 'boolean'],
        ['interactionMode', 'interactionMode', ['auto', 'text']],
        ['digitalEmployeeFeatures.maxSendAttemptsPerTask', 'maxSendAttempts', 'number', 1, 100],
      ],
      connector: [
        ['replyMode.direct', 'directReply', ['aicard', 'markdown', 'text']],
        ['replyMode.group', 'groupReply', ['aicard', 'markdown', 'text']],
        ['streaming.enabled', 'streaming', 'boolean'],
        ['streaming.throttleMs', 'throttle', 'number', 0],
        ['streaming.maxCardChars', 'cardSize', 'number', 1],
        ['asyncMode', 'asyncMode', 'boolean'],
        ['ackText', 'ackText', 'text'],
        ['queueAckText', 'queueAckText', 'text'],
        ['imageMode', 'imageMode', ['auto', 'always', 'never']],
        ['emotionFirstResponse', 'emotion', 'boolean'],
        ['rejectNotice', 'rejectNotice', 'boolean'],
      ],
      advanced: [
        ['workspace', 'workspace', 'text'],
        ['markdownTitle', 'markdownTitle', 'text'],
        ['interactionCardTemplateId', 'template', 'text'],
        ['questionTimeoutMs', 'questionTimeout', 'number', 1],
        ['approvalTimeoutMs', 'approvalTimeout', 'number', 1],
        ['tools.enabled', 'tools', 'boolean'],
        ['debug', 'debug', 'boolean'],
      ],
      account: [
        ['enabled', 'enabled', 'boolean'],
        ['senderAccess', 'senderAccess', ['owner', 'allowlist', 'all']],
        ['allowedSenders', 'allowedSenders', 'list'],
        ['groupAccess', 'groupAccess', ['none', 'allowlist', 'all']],
        ['groupAllowlist', 'groupAllowlist', 'list'],
        ['sessionScope', 'sessionScope', ['chat', 'chat-sender']],
      ],
    }
    const dictionaries = {
      en: {
        nav: 'DingTalk',
        intro:
          'Manage digital employee and robot behavior. Use the local setup command to add accounts, change credentials, or bind an administrator.',
        employee: 'Digital employees',
        maxSendAttempts: 'Send attempts per task',
        maxSendAttemptsHint:
          '1–100 (default 12). Text, charts, and cards share this limit. Failed sends count; invalid inputs and card completion updates do not.',
        employeeNote:
          'These preferences apply to all bound digital employees. Business events require the corresponding DingTalk permissions.',
        connector: 'Robot messages',
        access: 'Robot access',
        accessNote:
          'Changes affect who can start tasks through the robot. Choose “Everyone” or “All groups” only if you intend to grant that access.',
        account: 'Robot: {id}',
        legacyAccount: 'Default robot (legacy configuration)',
        advanced: 'Advanced settings',
        save: 'Save changes',
        reload: 'Reload settings',
        retry: 'Retry',
        loading: 'Loading DingTalk settings…',
        saved: 'DingTalk settings saved.',
        saving: 'Saving settings. The connector may reconnect.',
        failed:
          'Settings could not be saved. The profile may be read-only or overridden by another configuration layer.',
        loadFailed:
          'Could not load DingTalk settings. Check that the connector is active and available in this profile.',
        conflict:
          'Settings changed elsewhere. Reload the current settings before saving again; reloading discards this draft.',
        unsupported: 'A setting uses a configuration expression. Change it in the profile configuration instead.',
        invalid: 'Check the setting values. Allowlists support up to 500 lines of 256 characters each.',
        listHint: 'One ID per line',
        todo: 'To-do events',
        calendar: 'Calendar events',
        approval: 'Approval events',
        interactionMode: 'Approval and question interactions',
        directReply: 'Direct reply format',
        groupReply: 'Group reply format',
        streaming: 'Stream AI card replies',
        throttle: 'Streaming interval (ms)',
        cardSize: 'Maximum characters per card',
        asyncMode: 'Acknowledge immediately, reply when finished',
        ackText: 'Immediate acknowledgement',
        queueAckText: 'Queue acknowledgement',
        imageMode: 'Inbound images',
        emotion: 'Show thinking reaction',
        rejectNotice: 'Notify users when access is denied',
        workspace: 'Workspace path',
        markdownTitle: 'Fallback Markdown title',
        template: 'Robot interaction card template ID',
        questionTimeout: 'Question timeout (ms)',
        approvalTimeout: 'Approval timeout (ms)',
        tools: 'Enable DingTalk tools',
        debug: 'Enable connector debug logging',
        enabled: 'Run this robot',
        senderAccess: 'Who can send messages',
        allowedSenders: 'Allowed sender IDs',
        groupAccess: 'Where groups are allowed',
        groupAllowlist: 'Allowed group IDs',
        sessionScope: 'Group conversation scope',
        'interactionMode.auto': 'Prefer A2UI',
        'imageMode.auto': 'Use model capability',
        'senderAccess.owner': 'Administrator only',
        'senderAccess.allowlist': 'Administrator and allowed senders',
        'senderAccess.all': 'Everyone',
        'groupAccess.none': 'No groups',
        'groupAccess.allowlist': 'Allowed groups only',
        'groupAccess.all': 'All groups',
        'sessionScope.chat': 'Shared by the group',
        'sessionScope.chat-sender': 'Separate per group member',
        text: 'Plain text',
        aicard: 'AI card',
        markdown: 'Markdown',
        always: 'Always accept',
        never: 'Never accept',
      },
      zh: {
        nav: '钉钉',
        intro: '管理数字员工和机器人行为。添加账号、修改凭据或绑定管理员，请在本机运行 setup。',
        employee: '数字员工',
        maxSendAttempts: '每次任务的发送上限',
        maxSendAttemptsHint:
          '1–100 次，默认 12 次。文字、图表和卡片共用额度。发出请求即计入，参数错误和卡片完结更新不计入。',
        employeeNote: '这些设置适用于所有已绑定的数字员工。业务事件需要相应的钉钉权限。',
        connector: '机器人消息',
        access: '机器人访问权限',
        accessNote: '更改会影响谁能通过机器人发起任务。仅在确实需要开放权限时选择“所有人”或“所有群”。',
        account: '机器人：{id}',
        legacyAccount: '默认机器人（兼容旧配置）',
        advanced: '高级设置',
        save: '保存更改',
        reload: '重新加载设置',
        retry: '重试',
        loading: '正在加载钉钉设置…',
        saved: '钉钉设置已保存。',
        saving: '正在保存设置，连接器可能会重新连接。',
        failed: '未能保存设置。此配置可能不可编辑，或已被其他配置层覆盖。',
        loadFailed: '无法加载钉钉设置。请检查当前配置中的连接器是否已启用并可用。',
        conflict: '设置已在其他位置更改。请重新加载后再保存；重新加载会丢弃此草稿。',
        unsupported: '此设置使用配置表达式。请在配置文件中修改。',
        invalid: '请检查设置值。白名单最多支持 500 行，每行不超过 256 个字符。',
        listHint: '每行填写一个 ID',
        todo: '待办事件',
        calendar: '日程事件',
        approval: '审批事件',
        interactionMode: '审批与提问交互',
        directReply: '私聊回复格式',
        groupReply: '群聊回复格式',
        streaming: '流式更新 AI 卡片',
        throttle: '流式更新间隔（毫秒）',
        cardSize: '每张卡片字符上限',
        asyncMode: '先回执，任务完成后再回复',
        ackText: '立即回执文案',
        queueAckText: '排队回执文案',
        imageMode: '接收图片',
        emotion: '显示思考表情',
        rejectNotice: '拒绝访问时提示用户',
        workspace: '工作区路径',
        markdownTitle: 'Markdown 兜底标题',
        template: '机器人互动卡片模板 ID',
        questionTimeout: '提问超时（毫秒）',
        approvalTimeout: '审批超时（毫秒）',
        tools: '开启钉钉能力工具',
        debug: '开启连接器调试日志',
        enabled: '运行此机器人',
        senderAccess: '允许发送消息的用户',
        allowedSenders: '发送者白名单 ID',
        groupAccess: '允许使用的群聊',
        groupAllowlist: '群聊白名单 ID',
        sessionScope: '群聊会话隔离',
        'interactionMode.auto': '优先使用 A2UI',
        'imageMode.auto': '根据模型能力判断',
        'senderAccess.owner': '仅管理员',
        'senderAccess.allowlist': '管理员和白名单用户',
        'senderAccess.all': '所有人',
        'groupAccess.none': '禁止群聊',
        'groupAccess.allowlist': '仅白名单群',
        'groupAccess.all': '所有群',
        'sessionScope.chat': '同一个群共享会话',
        'sessionScope.chat-sender': '每个群成员独立会话',
        text: '纯文本',
        aicard: 'AI 卡片',
        markdown: 'Markdown',
        always: '始终接收',
        never: '从不接收',
      },
    }
    const styles = `
      .dsh-dingtalk-settings { color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 20px; }
      .dsh-dingtalk-settings h2, .dsh-dingtalk-settings legend, .dsh-dingtalk-settings summary { font-size: 14px; line-height: 20px; font-weight: 500; margin: 0 0 8px; }
      .dsh-dingtalk-settings .dsh-dingtalk-settings-title { font-size: 16px; line-height: 24px; }
      .dsh-dingtalk-settings p { font-size: 12px; line-height: 18px; margin: 0 0 12px; color: var(--dsw-alias-label-secondary); }
      .dsh-dingtalk-settings fieldset { margin: 0 0 18px; padding: 0 0 0.5rem; border: 0; min-inline-size: 0; }
      .dsh-dingtalk-settings details { margin-bottom: 18px; }
      .dsh-dingtalk-settings label { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; padding: 8px 0; border-bottom: 1px solid var(--dsw-alias-border-l2); }
      .dsh-dingtalk-settings :is(select,input:not([type=checkbox]),textarea,button) { font: inherit; background: var(--dsw-alias-bg-layer-2); color: inherit; border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; padding: 6px 10px; max-inline-size: 100%; }
      .dsh-dingtalk-settings :is(select,input:not([type=checkbox]),textarea) { inline-size: min(100%, 15rem); }
      .dsh-dingtalk-settings textarea { resize: vertical; }
      .dsh-dingtalk-settings button { cursor: pointer; }
      .dsh-dingtalk-settings button:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
      .dsh-dingtalk-settings button:disabled { opacity: 0.55; cursor: default; }
      .dsh-dingtalk-settings [role=alert] { color: var(--dsw-alias-state-error-primary); }
      .dsh-dingtalk-settings-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
    `

    async function call(signal, updates) {
      const path = updates ? 'api/dsh-dingtalk/settings/save' : 'api/dsh-dingtalk/settings'
      const result = await fetch(new URL(path, document.baseURI), {
        signal,
        credentials: 'same-origin',
        cache: 'no-store',
        ...(updates && {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(updates),
        }),
      })
      const body = await result.json()
      if (!result.ok) throw new Error(body.error)
      return body
    }

    function Section({ t }) {
      const [snapshot, setSnapshot] = React.useState(null)
      const [draft, setDraft] = React.useState({ values: {}, accounts: {} })
      const [status, setStatus] = React.useState('loading')
      const [loadKey, setLoadKey] = React.useState(0)
      const pending = React.useRef(null)
      React.useEffect(() => {
        const controller = new AbortController()
        call(controller.signal).then(
          (accepted) => {
            if (controller.signal.aborted) return
            setSnapshot(accepted)
            setStatus('')
          },
          () => {
            if (!controller.signal.aborted) setStatus('loadFailed')
          },
        )
        return () => {
          controller.abort()
          pending.current?.abort()
        }
      }, [loadKey])

      const loading = status === 'loading'
      const saving = status === 'saving'
      const empty = () => ({ values: {}, accounts: {} })
      const reload = () => {
        setDraft(empty())
        setSnapshot(null)
        setStatus('loading')
        setLoadKey((key) => key + 1)
      }
      const onSubmit = async (event) => {
        event.preventDefault()
        if (!snapshot || pending.current || status === 'conflict') return
        const controller = new AbortController()
        pending.current = controller
        setStatus('saving')
        const accounts = Object.fromEntries(Object.entries(draft.accounts).filter(([, row]) => Object.keys(row).length))
        const normalize = (row) =>
          Object.fromEntries(
            Object.entries(row).map(([key, value]) => [
              key,
              key === 'allowedSenders' || key === 'groupAllowlist'
                ? [
                    ...new Set(
                      value
                        .split(/\r?\n/)
                        .map((item) => item.trim())
                        .filter(Boolean),
                    ),
                  ]
                : value,
            ]),
          )
        try {
          const updated = await call(controller.signal, {
            revision: snapshot.revision,
            values: draft.values,
            accounts: Object.fromEntries(Object.entries(accounts).map(([id, row]) => [id, normalize(row)])),
          })
          if (controller.signal.aborted) return
          setSnapshot(updated)
          setDraft(empty())
          setStatus('saved')
        } catch (error) {
          if (controller.signal.aborted) return
          setStatus(['invalid', 'conflict', 'unsupported'].includes(error.message) ? error.message : 'failed')
        } finally {
          if (pending.current === controller) pending.current = null
        }
      }

      const optionLabels = {
        interactionMode: { auto: 'interactionMode.auto' },
        imageMode: { auto: 'imageMode.auto' },
        senderAccess: { owner: 'senderAccess.owner', allowlist: 'senderAccess.allowlist', all: 'senderAccess.all' },
        groupAccess: { none: 'groupAccess.none', allowlist: 'groupAccess.allowlist', all: 'groupAccess.all' },
        sessionScope: { chat: 'sessionScope.chat', 'chat-sender': 'sessionScope.chat-sender' },
      }
      const row = ([key, label, type, min, max], account) => {
        const accepted = (account?.values ?? snapshot.values)[key]
        const original = type === 'list' ? accepted.join('\n') : accepted
        const changes = account
          ? Object.hasOwn(draft.accounts, account.id)
            ? draft.accounts[account.id]
            : {}
          : draft.values
        const value = changes[key] ?? original
        const update = (next) => {
          setDraft((before) => {
            const current =
              account && Object.hasOwn(before.accounts, account.id)
                ? before.accounts[account.id]
                : account
                  ? {}
                  : before.values
            const updated = { ...current, [key]: next }
            if (next === original) delete updated[key]
            return account
              ? { ...before, accounts: { ...before.accounts, [account.id]: updated } }
              : { ...before, values: updated }
          })
          if (status !== 'conflict') setStatus('')
        }
        let input
        if (Array.isArray(type)) {
          input = h(
            'select',
            { value, onChange: (event) => update(event.target.value) },
            type.map((option) =>
              h('option', { key: option, value: option }, t(optionLabels[label]?.[option] ?? option)),
            ),
          )
        } else if (type === 'boolean') {
          input = h('input', { type: 'checkbox', checked: value, onChange: (event) => update(event.target.checked) })
        } else if (type === 'list') {
          input = h('textarea', {
            rows: 2,
            value,
            placeholder: t('listHint'),
            onChange: (event) => update(event.target.value),
          })
        } else if (type === 'number') {
          input = h('input', {
            type,
            min,
            max,
            'aria-describedby': label === 'maxSendAttempts' ? 'dsh-dingtalk-send-limit-hint' : undefined,
            step: 1,
            required: true,
            value,
            onChange: (event) => update(event.target.value === '' ? '' : event.target.valueAsNumber),
          })
        } else {
          input = h('input', { type, maxLength: 4096, value, onChange: (event) => update(event.target.value) })
        }
        const field = h('label', { key }, h('span', null, t(label)), input)
        return label === 'maxSendAttempts'
          ? h(React.Fragment, { key }, field, h('p', { id: 'dsh-dingtalk-send-limit-hint' }, t('maxSendAttemptsHint')))
          : field
      }
      const group = (name, note, children, key = name) =>
        h(
          'fieldset',
          { key, disabled: saving || status === 'conflict' },
          h('legend', null, name),
          note && h('p', null, note),
          children,
        )
      const changed =
        Object.keys(draft.values).length > 0 ||
        Object.values(draft.accounts).some((data) => Object.keys(data).length > 0)
      const error = ['failed', 'loadFailed', 'conflict', 'invalid', 'unsupported'].includes(status)
      return h(
        'section',
        { className: 'dsh-dingtalk-settings', 'aria-busy': saving || loading },
        h('style', null, styles),
        h('h2', { className: 'dsh-dingtalk-settings-title' }, t('nav')),
        h('p', null, t('intro')),
        snapshot
          ? h(
              'form',
              { onSubmit },
              group(
                t('employee'),
                t('employeeNote'),
                fields.employee.map((field) => row(field)),
              ),
              group(
                t('connector'),
                '',
                fields.connector.map((field) => row(field)),
              ),
              h('h2', null, t('access')),
              h('p', null, t('accessNote')),
              snapshot.accounts.map((account) =>
                group(
                  snapshot.legacyAccount ? t('legacyAccount') : t('account', { id: account.id }),
                  '',
                  fields.account
                    .filter(([key]) => key !== 'enabled' || !snapshot.legacyAccount)
                    .map((field) => row(field, account)),
                  account.id,
                ),
              ),
              h(
                'details',
                null,
                h('summary', null, t('advanced')),
                group(
                  '',
                  '',
                  fields.advanced.map((field) => row(field)),
                ),
              ),
              h(
                'div',
                { className: 'dsh-dingtalk-settings-actions' },
                h('button', { type: 'submit', disabled: !changed || saving || status === 'conflict' }, t('save')),
                status === 'conflict' && h('button', { type: 'button', onClick: reload }, t('reload')),
                status && h('p', { role: error ? 'alert' : 'status' }, t(status)),
              ),
            )
          : h(
              React.Fragment,
              null,
              h('p', { role: error ? 'alert' : 'status' }, t(status)),
              !loading && h('button', { type: 'button', onClick: reload }, t('retry')),
            ),
      )
    }

    return {
      inject: ['locale', 'slots'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(ns, dictionaries), 'DingTalk settings translations')
        const t = ctx.locale.bind(ns)
        ctx.slots.inject('settings.section', () =>
          ctx.slots.register(
            {
              name: 'settings.section',
              id: 'dsh-dingtalk',
              order: 45,
              label: () => t('nav'),
              locale: ns,
            },
            Section,
          ),
        )
      },
    }
  },
})
