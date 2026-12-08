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

    const consoleNs = 'dsh-dingtalk-console'
    const consoleDictionaries = {
      en: {
        refreshedAt: 'Last refreshed: {time}',
        notRefreshed: 'Not refreshed yet',
        nav: 'DingTalk',
        intro: 'Sign in to DingTalk to manage accounts, publishing, visibility, and employee connections to DSH.',
        connectedNav: 'Connected employees',
        connectedIntro: 'Manage memory and DSH plugins for digital employees connected to this DSH host.',
        connectedEmpty:
          'No connected employees could be verified. On the DingTalk page, check that the supervisor account is signed in and that the employee is connected to this host.',
        connectedSections: 'Employee management sections',
        discardChanges: 'Discard unsaved changes?',
        discardEmployeeChanges: 'Switching employees discards your unsaved memory or plugin changes.',
        discardRefreshChanges: 'Refreshing the employee list discards your unsaved memory or plugin changes.',
        discardMemoryTypeChanges: 'Changing memory type discards your unsaved fact limit.',
        unsavedMemory: 'Unsaved memory changes.',
        serviceStopping: 'Stopping',
        serviceRegistered: 'Registered',
        serviceFailed: 'Failed',
        serviceBlocked: 'Blocked',
        serviceDegraded: 'Degraded',
        publishingState: 'Publishing',
        unpublishedState: 'Unpublished',
        connectedChoose: 'Connected employee',
        connectedOption: '{employee} · {profile}',
        connectedUnavailable:
          'This DSH host does not support the connected employees page yet. Update the connector and restart DSH Web.',
        memory: 'Memory',
        memoryKind: 'Memory type',
        'memory.user': 'User memory',
        'memory.fact': 'Employee facts',
        'memory.business': 'Business workflows',
        'memoryNote.user':
          'User memory is shared across connected employees on this host. Changes here affect each employee that uses it.',
        'memoryNote.fact': 'Facts apply only to this employee.',
        'memoryNote.business': 'Business workflows apply only to this employee.',
        memorySearch: 'Search memory',
        memorySearchGo: 'Search',
        memoryClearSearch: 'Clear search',
        memoryEmpty: 'No memory records yet.',
        memoryNoMatch: 'No memory records match your search.',
        memoryResults: '{first}–{last} of {total}',
        memoryUpdated: 'Updated {time}',
        memoryAdd: 'Add record',
        memoryEdit: 'Edit',
        memoryDelete: 'Delete',
        memoryEditRecord: 'Edit record',
        memorySave: 'Save record',
        memoryText: 'Content',
        memoryTitle: 'Workflow title',
        memorySaved: 'Memory record saved.',
        memoryDeleted: 'Memory record deleted.',
        memoryMissing: 'This record no longer exists. Refresh the list and choose another record.',
        memoryConfirmDelete: 'Permanently delete this memory record: “{record}”?',
        memoryConfirmUserDelete:
          'Permanently delete memory for user {id}? This affects all connected employees that use this memory.',
        memoryOutcomeUnknown: 'The change may have been saved. Refresh memory to check before trying again.',
        memoryLimit: 'Saved fact limit',
        memoryLimitHelp:
          'Store 1–1,000 facts for this employee. Lowering the limit immediately removes the oldest facts beyond the new limit.',
        memorySaveLimit: 'Save limit',
        memoryConfirmLimit:
          'Set the fact limit to {limit}? If there are more facts than this, the oldest will be permanently removed.',
        memoryLimitSaved: 'Fact limit saved.',
        account: 'DingTalk account',
        region: 'DingTalk edition',
        cn: 'Mainland China',
        intl: 'International',
        signIn: 'Sign in with DingTalk',
        addAccount: 'Sign in to another account',
        profile: 'DingTalk account profile',
        profileOption: '{name} ({profile})',
        authenticated: 'This account is signed in.',
        notAuthenticated: 'This account is not signed in. Sign in again to manage its employees.',
        expiredToken: 'The access token has expired. Sign in again to manage this account’s employees.',
        audienceUnknown:
          'DWS has not shown the current publish audience. Verify the visibility in DingTalk before publishing, or set a new visibility below.',
        audienceVerified: 'Draft visibility reported by DingTalk: {visibility}.',
        audienceChecking: 'Checking draft visibility…',
        audienceLastSaved:
          'Last saved from this view: {visibility}. Verify the current visibility before publishing if it may have changed elsewhere.',
        audienceSelected: '{users} user IDs and {departments} department IDs',
        confirmAudienceUnknown:
          'The current audience has not been verified. Continue only if you have verified visibility in DingTalk.',
        confirmAudienceSaved: 'Last saved from this view: {visibility}. Changes made elsewhere are not reflected here.',
        checkingAccount: 'Checking account sign-in…',
        accountCheckFailed: 'Could not check sign-in for this account. Refresh accounts to try again.',
        manage: 'Manage',
        closeDetails: 'Close details',
        newVisibility: 'New visibility',
        selectVisibility: 'Select visibility',
        running: 'Running',
        notRunning: 'Stopped',
        serviceStarting: 'Starting',
        unknown: 'Unknown',
        publishedState: 'Published',
        draft: 'Draft',
        offline: 'Offline',
        restartRequired: 'The connection is registered but not running yet. Restart the DSH host to activate it.',
        noAccounts: 'No signed-in accounts. Sign in to list or create digital employees.',
        missingCli: 'DingTalk WorkSpace (DWS) CLI is not available on the DSH host. Install it there, then refresh.',
        refreshAccounts: 'Refresh accounts',
        refreshList: 'Refresh list',
        cancelLogin: 'Cancel sign-in',
        openAuthorization: 'Open DingTalk authorization',
        authorizationCode: 'Authorization code:',
        awaiting: 'Open DingTalk to authorize sign-in. Enter the code if prompted, then return here.',
        starting: 'Starting DingTalk sign-in…',
        succeeded: 'DingTalk sign-in completed.',
        cancelled: 'DingTalk sign-in cancelled.',
        logCli: 'DWS CLI is unavailable on the DSH host.',
        logDenied: 'DingTalk sign-in failed or was denied. Try signing in again.',
        logTimeout: 'DingTalk sign-in expired. Start again to get a new code.',
        logOutput:
          'This version of DWS CLI did not provide a supported authorization link. Update the CLI and try again.',
        pollError: 'Could not check sign-in. Refresh accounts to check again.',
        employees: 'Digital employees',
        empty: 'No digital employees on this page.',
        previous: 'Previous page',
        next: 'Next page',
        page: 'Page {page}',
        createTitle: 'Create a digital employee',
        create: 'Create employee',
        name: 'Name',
        description: 'Description',
        details: 'Manage {employee}',
        employeeId: 'Employee ID',
        visibility: 'Visibility',
        all: 'Entire organization',
        partial: 'Selected people or departments',
        userIds: 'User IDs (one per line)',
        deptIds: 'Department IDs (one per line)',
        saveVisibility: 'Save visibility',
        visibilityHint:
          'Saving replaces the current visibility rules. For restricted access, include everyone who should keep access.',
        publish: 'Publish',
        connect: 'Connect to DSH',
        stop: 'Stop DSH connection',
        connection: 'Connection status: {status}',
        noStatus: 'Connection status unavailable. Refresh details before taking action.',
        refreshDetails: 'Refresh details',
        checkingDetails: 'Refreshing details…',
        unbound: 'Not connected to this DSH host',
        publishFirst: 'Publish this employee before connecting it to DSH.',
        resumeConnection: 'Resume DSH connection',
        restartConnection: 'Restart DSH connection',
        confirmRestart: 'Restart the DSH connection for {employee} in {profile}?',
        plugins: 'DSH plugins',
        pluginsNote:
          'Only agent-scoped plugins designated by the administrator can be selected; host-wide plugins are not managed here. Changes apply to this employee’s next task.',
        noPlugins:
          'No administrator-enabled employee plugins are available on this DSH host. If you expected a plugin, contact your DSH administrator.',
        reloadPlugins: 'Reload plugins',
        confirmReloadPlugins: 'Discard your unsaved plugin changes and reload the saved selection?',
        savePlugins: 'Save plugins',
        confirmPlugins: 'Save the selected DSH plugins for “{employee}” in “{profile}”?',
        pluginsSaving: 'Saving plugin selection…',
        pluginsSaved: 'Plugin selection saved.',
        pluginsUnsaved: 'Unsaved changes.',
        pluginsChanged: 'The DSH binding or plugin selection changed. Reload plugins to review the current selection.',
        pluginsLoadFailed: 'Could not load DSH plugins for this employee. Reload plugins to try again.',
        pluginsInvalid: 'The selected plugins are no longer valid. Reload plugins to review the available options.',
        pluginsSaveFailed: 'Could not save the plugin selection. Reload plugins to check the current selection.',
        pluginsUnavailable:
          'The running DSH host does not support employee plugin management yet. After updating the connector, restart DSH Web and refresh this page.',
        pluginsOutcomeUnknown: 'The changes may have been saved. Reload plugins to check the current selection.',
        restartingResult: 'Restart requested. Check the connection status below.',
        registeredState: 'Registered but not active. If the DSH host needs a reload, reload it, then refresh details.',
        transitionState: 'Connection is changing state',
        degradedState: 'Connected but not ready',
        loading: 'Loading…',
        working: 'Working…',
        cancel: 'Cancel',
        confirm: 'Confirm',
        confirmCreate: 'Create “{employee}” in DingTalk account “{profile}”?',
        confirmVisibility: 'Replace visibility for “{employee}” in “{profile}” with “{visibility}”?',
        confirmPublish: 'Publish “{employee}” in “{profile}” to the people allowed by its visibility rules?',
        confirmConnect: 'Connect “{employee}” in “{profile}” to this DSH host?',
        confirmStop:
          'Stop the DSH connection for “{employee}” in “{profile}”? The employee will no longer be able to use this DSH connection.',
        created: 'Digital employee created: {employee}.',
        visibilitySaved: 'Visibility rules saved.',
        published: 'Digital employee published.',
        connected: 'DWS accepted the connection request. Check the connection status to verify it.',
        stopped: 'DWS accepted the stop request. Check the connection status to verify it.',
        invalidCreate: 'Enter a name (1–30 characters) and description (1–300 characters) without control characters.',
        invalidVisibility:
          'Enter at least one user or department ID. Use up to 100 IDs per list; each ID must start with a letter or number and contain only letters, numbers, periods, underscores, or hyphens (maximum 128 characters).',
        invalid: 'Check the values you entered and try again.',
        confirmation_required: 'Confirm the operation before continuing.',
        unavailable: 'The DingTalk console is not available in this profile.',
        profile_not_found: 'This account profile is no longer available. Refresh accounts and sign in again if needed.',
        busy: 'Another DingTalk operation is in progress. Wait for it to finish and try again.',
        not_bound: 'This employee is not connected to this DSH host.',
        forbidden: 'This DSH browser session is not allowed to perform that operation.',
        failed: 'The DingTalk request failed. Refresh to check the current state before retrying.',
        previous_host_release_unconfirmed:
          'DSH could not verify that the previous runtime finished stopping. To avoid a duplicate connection, recovery was blocked. Ask your DSH administrator to check the previous runtime.',
        outcome_unknown:
          'DingTalk may have applied the change, but the result could not be confirmed. Refresh and check the current state before trying again.',
      },
      zh: {
        refreshedAt: '上次刷新：{time}',
        notRefreshed: '尚未刷新',
        nav: '钉钉',
        intro: '登录钉钉以管理账号、员工发布、可见范围和 DSH 连接。',
        connectedNav: '已连接的数字员工',
        connectedIntro: '管理已接入此 DSH 主机的数字员工的记忆和 DSH 插件。',
        connectedEmpty: '没有可验证的已连接员工。请在钉钉页面确认员工的主管账号已登录，并确认员工已接入此主机。',
        connectedSections: '员工管理分区',
        discardChanges: '放弃未保存的更改？',
        discardEmployeeChanges: '切换员工将放弃未保存的记忆或插件更改。',
        discardRefreshChanges: '刷新员工列表将放弃未保存的记忆或插件更改。',
        discardMemoryTypeChanges: '切换记忆类型将放弃未保存的事实存储上限。',
        unsavedMemory: '有未保存的记忆更改。',
        serviceStopping: '正在停止',
        serviceRegistered: '已登记',
        serviceFailed: '失败',
        serviceBlocked: '受阻',
        serviceDegraded: '降级运行',
        publishingState: '正在发布',
        unpublishedState: '未发布',
        connectedChoose: '已连接的员工',
        connectedOption: '{employee} · {profile}',
        connectedUnavailable: '此 DSH 主机尚不支持已连接员工页面。请更新连接器并重启 DSH Web。',
        memory: '记忆',
        memoryKind: '记忆类型',
        'memory.user': '用户记忆',
        'memory.fact': '员工事实',
        'memory.business': '业务流程',
        'memoryNote.user': '此主机上已连接的员工共享用户记忆。修改会影响使用此记忆的所有员工。',
        'memoryNote.fact': '事实仅供此员工使用。',
        'memoryNote.business': '业务流程仅供此员工使用。',
        memorySearch: '搜索记忆',
        memorySearchGo: '搜索',
        memoryClearSearch: '清除搜索',
        memoryEmpty: '暂无记忆记录。',
        memoryNoMatch: '没有符合搜索条件的记忆记录。',
        memoryResults: '第 {first}–{last} 条，共 {total} 条',
        memoryUpdated: '更新于 {time}',
        memoryAdd: '新增记录',
        memoryEdit: '编辑',
        memoryDelete: '删除',
        memoryEditRecord: '编辑记录',
        memorySave: '保存记录',
        memoryText: '内容',
        memoryTitle: '业务流程标题',
        memorySaved: '记忆记录已保存。',
        memoryDeleted: '记忆记录已删除。',
        memoryMissing: '此记录已不存在，请刷新列表后重新选择。',
        memoryConfirmDelete: '永久删除这条记忆记录：「{record}」？',
        memoryConfirmUserDelete: '永久删除用户 {id} 的记忆？此操作将影响所有使用此记忆的已连接员工。',
        memoryOutcomeUnknown: '更改可能已保存，请刷新记忆并检查后重试。',
        memoryLimit: '事实存储上限',
        memoryLimitHelp: '此员工可存储 1–1,000 条事实。降低上限后，超出上限的最早记录会立即删除。',
        memorySaveLimit: '保存上限',
        memoryConfirmLimit: '将事实存储上限设为 {limit} 条？超出上限的最早记录会被永久删除。',
        memoryLimitSaved: '事实存储上限已保存。',
        account: '钉钉账号',
        region: '钉钉版本',
        cn: '中国大陆版',
        intl: '国际版',
        signIn: '登录钉钉',
        addAccount: '登录其他账号',
        profile: '钉钉账号配置',
        profileOption: '{name}（{profile}）',
        authenticated: '此账号已登录。',
        notAuthenticated: '此账号未登录。请重新登录后管理数字员工。',
        expiredToken: '访问令牌已过期，请重新登录后管理此账号的数字员工。',
        audienceUnknown: 'DWS 未显示当前发布受众。请先在钉钉中核对可见范围，或在下方设置新的范围。',
        audienceVerified: '钉钉返回的草稿可见范围：{visibility}。',
        audienceChecking: '正在查询草稿可见范围…',
        audienceLastSaved: '在此页面上次保存的范围：{visibility}。若可能在其他位置有改动，请在发布前核对当前范围。',
        audienceSelected: '{users} 个用户 ID、{departments} 个部门 ID',
        confirmAudienceUnknown: '当前受众未核实。请先在钉钉中核对可见范围，再继续发布。',
        confirmAudienceSaved: '在此页面上次保存的范围：{visibility}。不包含其他位置的更改。',
        checkingAccount: '正在检查账号登录状态…',
        accountCheckFailed: '无法检查此账号的登录状态，请刷新账号重试。',
        manage: '管理',
        closeDetails: '关闭详情',
        newVisibility: '新的可见范围',
        selectVisibility: '请选择可见范围',
        running: '运行中',
        notRunning: '已停止',
        serviceStarting: '正在启动',
        unknown: '未知',
        publishedState: '已发布',
        draft: '草稿',
        offline: '已下线',
        restartRequired: '连接已注册但尚未运行，请重启 DSH 主机以启用。',
        noAccounts: '暂无已登录账号。登录后可查看或创建数字员工。',
        missingCli: 'DSH 主机上无法使用 DingTalk WorkSpace（DWS）CLI。请在主机上安装后刷新。',
        refreshAccounts: '刷新账号',
        refreshList: '刷新列表',
        cancelLogin: '取消登录',
        openAuthorization: '打开钉钉授权页面',
        authorizationCode: '授权码：',
        awaiting: '请打开钉钉完成授权。如页面提示，请输入授权码，完成后返回此处。',
        starting: '正在启动钉钉登录…',
        succeeded: '钉钉登录成功。',
        cancelled: '已取消钉钉登录。',
        logCli: 'DSH 主机上无法使用 DWS CLI。',
        logDenied: '钉钉登录失败或未获授权，请重新登录。',
        logTimeout: '钉钉登录已过期。请重新登录以获取新的授权码。',
        logOutput: '此版本的 DWS CLI 未提供受支持的授权链接。请更新 CLI 后重试。',
        pollError: '无法查询登录进度，请刷新账号重试。',
        employees: '数字员工',
        empty: '本页没有数字员工。',
        previous: '上一页',
        next: '下一页',
        page: '第 {page} 页',
        createTitle: '创建数字员工',
        create: '创建员工',
        name: '名称',
        description: '简介',
        details: '管理「{employee}」',
        employeeId: '员工 ID',
        visibility: '可见范围',
        all: '整个组织',
        partial: '指定人员或部门',
        userIds: '用户 ID（每行一个）',
        deptIds: '部门 ID（每行一个）',
        saveVisibility: '保存可见范围',
        visibilityHint: '保存将覆盖当前可见范围。如选择指定人员或部门，请包含所有应保留使用权限的人员。',
        publish: '发布',
        connect: '连接到 DSH',
        stop: '停止 DSH 连接',
        connection: '连接状态：{status}',
        noStatus: '暂无法确认连接状态，请刷新详情后再操作。',
        refreshDetails: '刷新详情',
        checkingDetails: '正在刷新详情…',
        unbound: '未连接到此 DSH 主机',
        publishFirst: '发布此数字员工后，才能接入 DSH。',
        resumeConnection: '恢复 DSH 连接',
        restartConnection: '重启 DSH 连接',
        confirmRestart: '要重启「{profile}」中「{employee}」的 DSH 连接吗？',
        plugins: 'DSH 插件',
        pluginsNote: '仅可选择管理员指定的 Agent 级插件，此处不管理宿主级插件。更改将在此员工下次任务时生效。',
        noPlugins: '此 DSH 主机暂无管理员启用的员工插件。如需使用某个插件，请联系 DSH 管理员。',
        reloadPlugins: '重新加载插件',
        confirmReloadPlugins: '放弃未保存的插件更改并重新加载已保存的选择吗？',
        savePlugins: '保存插件',
        confirmPlugins: '保存为「{profile}」中「{employee}」选择的 DSH 插件吗？',
        pluginsSaving: '正在保存插件选择…',
        pluginsSaved: '插件选择已保存。',
        pluginsUnsaved: '有未保存的更改。',
        pluginsChanged: 'DSH 绑定或插件选择已变更。请重新加载插件并查看当前选择。',
        pluginsLoadFailed: '无法加载此员工的 DSH 插件，请重新加载后重试。',
        pluginsInvalid: '所选插件已不可用，请重新加载并查看可选插件。',
        pluginsSaveFailed: '未能保存插件选择，请重新加载并检查当前选择。',
        pluginsUnavailable: '当前运行的 DSH 尚不支持员工插件管理。更新钉钉连接器后，请重启 DSH Web 并刷新页面。',
        pluginsOutcomeUnknown: '更改可能已保存，请重新加载并检查当前选择。',
        restartingResult: '已提交重启请求，请查看下方连接状态。',
        registeredState: '已登记但尚未激活。如需重载 DSH 宿主，重载后请刷新详情。',
        transitionState: '连接正在切换状态',
        degradedState: '连接尚未就绪',
        loading: '正在加载…',
        working: '正在处理…',
        cancel: '取消',
        confirm: '确认',
        confirmCreate: '在钉钉账号「{profile}」中创建「{employee}」？',
        confirmVisibility: '将「{profile}」中的「{employee}」的可见范围替换为「{visibility}」？',
        confirmPublish: '发布「{profile}」中的「{employee}」？可见范围内的人员将可以使用该员工。',
        confirmConnect: '将「{profile}」中的「{employee}」连接到此 DSH 主机？',
        confirmStop: '停止「{profile}」中的「{employee}」的 DSH 连接？停止后，该员工将无法通过此连接使用 DSH。',
        created: '已创建数字员工「{employee}」。',
        visibilitySaved: '已保存可见范围。',
        published: '已发布数字员工。',
        connected: 'DWS 已接受连接请求。请查询连接状态以确认结果。',
        stopped: 'DWS 已接受停止请求。请查询连接状态以确认结果。',
        invalidCreate: '请输入 1–30 个字符的名称和 1–300 个字符的简介，请勿输入控制字符。',
        invalidVisibility:
          '请至少输入一个用户或部门 ID。每个列表最多 100 个 ID；ID 须以字母或数字开头，只能包含字母、数字、句点、下划线或短横线，最长 128 个字符。',
        invalid: '请检查输入后重试。',
        confirmation_required: '请确认操作后再继续。',
        unavailable: '当前配置无法使用钉钉控制台。',
        profile_not_found: '此账号配置已不可用。请刷新账号，必要时重新登录。',
        busy: '另一个钉钉操作正在进行，请稍后重试。',
        not_bound: '此员工未连接到此 DSH 主机。',
        forbidden: '当前 DSH 浏览器会话无权执行此操作。',
        failed: '钉钉请求失败。重试前请先刷新并确认当前状态。',
        previous_host_release_unconfirmed:
          '无法安全恢复 DSH 连接：未找到与旧实例匹配的停止凭据。为避免双实例，已保留原连接保护，请联系 DSH 管理员核查。',
        outcome_unknown: '钉钉可能已应用更改，但无法确认结果。请刷新并检查当前状态后再重试。',
      },
    }

    const consoleStyles = `
      .dsh-dingtalk-console { height: 100%; overflow: auto; box-sizing: border-box; padding: 28px clamp(20px, 4vw, 48px) 48px; color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 20px; }
      .dsh-dingtalk-console .ddc-content { max-inline-size: 960px; margin-inline: auto; }
      .dsh-dingtalk-console section { margin-block-start: 28px; }
      .dsh-dingtalk-console :is(h1,h2,h3,p,dl,dd,ul) { margin: 0; }
      .dsh-dingtalk-console h1 { font-size: 24px; line-height: 32px; font-weight: 600; }
      .dsh-dingtalk-console h2 { font-size: 16px; line-height: 24px; font-weight: 600; }
      .dsh-dingtalk-console h3 { font-size: 14px; line-height: 20px; font-weight: 600; }
      .dsh-dingtalk-console :is(p,dl) { color: var(--dsw-alias-label-secondary); }
      .dsh-dingtalk-console .ddc-stack { display: grid; gap: 10px; min-inline-size: 0; }
      .dsh-dingtalk-console .ddc-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
      .dsh-dingtalk-console .ddc-login-form { align-items: flex-end; }
      .dsh-dingtalk-console .ddc-between { justify-content: space-between; }
      .dsh-dingtalk-console :is(input,select,textarea,button) { font: inherit; color: inherit; background: var(--dsw-alias-bg-base); border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; min-block-size: 32px; box-sizing: border-box; padding: 5px 10px; max-inline-size: 100%; }
      .dsh-dingtalk-console button { cursor: pointer; }
      .dsh-dingtalk-console button.ddc-primary { border-color: transparent; color: var(--dsw-alias-label-primary-foreground); background: var(--dsw-alias-button-primary-fill); }
      .dsh-dingtalk-console button.ddc-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
      .dsh-dingtalk-console button.ddc-danger { color: var(--dsw-alias-state-error-primary); }
      .dsh-dingtalk-console button:not(.ddc-primary):hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
      .dsh-dingtalk-console button:disabled { opacity: .5; cursor: default; }
      .dsh-dingtalk-console label { display: grid; gap: 4px; justify-items: start; }
      .dsh-dingtalk-console label :is(input,textarea) { inline-size: min(100%, 34rem); }
      .dsh-dingtalk-console .ddc-plugin { display: flex; align-items: flex-start; gap: 8px; overflow-wrap: anywhere; }
      .dsh-dingtalk-console .ddc-plugin input { flex: none; inline-size: auto; min-block-size: 0; margin: 3px 0 0; }
      .dsh-dingtalk-console .ddc-plugin-meta { display: block; color: var(--dsw-alias-label-secondary); font-size: 12px; }
      .dsh-dingtalk-console textarea { resize: vertical; }
      .dsh-dingtalk-console fieldset { border: 0; padding: 0; margin: 0; min-inline-size: 0; }
      .dsh-dingtalk-console fieldset legend { padding: 0; margin-block-end: 6px; }
      .dsh-dingtalk-console summary { cursor: pointer; padding-block: 5px; }
      .dsh-dingtalk-console details[open] summary { margin-block-end: 8px; }
      .dsh-dingtalk-console .ddc-card { padding: 12px 16px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 12px; }
      .dsh-dingtalk-console .ddc-list { list-style: none; padding: 0; }
      .dsh-dingtalk-console .ddc-list li { overflow-wrap: anywhere; }
      .dsh-dingtalk-console .ddc-inline-detail { border-block-start: 1px solid var(--dsw-alias-border-l2); padding-block-start: 12px; }
      .dsh-dingtalk-console .ddc-memory-text { white-space: pre-wrap; max-block-size: 12rem; overflow: auto; }
      .dsh-dingtalk-console .ddc-memory-limit { inline-size: 7rem; }
      .dsh-dingtalk-console li > .ddc-row button { margin-inline-start: auto; }
      .dsh-dingtalk-console :is([role=alert], a, code, select) { overflow-wrap: anywhere; }
      .dsh-dingtalk-console a { color: var(--dsw-alias-link); text-decoration: underline; }
      .dsh-dingtalk-console [role=alert] { color: var(--dsw-alias-state-error-primary); }
      .dsh-dingtalk-console dialog { box-sizing: border-box; inline-size: min(calc(100% - 32px), 440px); padding: 20px; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l2); border-radius: 16px; overflow-wrap: anywhere; }
      .dsh-dingtalk-console dialog::backdrop { background: var(--dsw-alias-bg-mask-1); }
      .dsh-dingtalk-console dialog .ddc-row { justify-content: flex-end; }
      @media (pointer: coarse) { .dsh-dingtalk-console :is(input,textarea,select) { font-size: max(1em, 16px); } }
    `
    const activeLogin = (state) => state === 'starting' || state === 'awaiting_authorization'
    const loginReasons = {
      cli_unavailable: 'logCli',
      authorization_failed: 'logDenied',
      timeout: 'logTimeout',
      unsupported_output: 'logOutput',
    }
    const consoleErrors = new Set([
      'invalid',
      'confirmation_required',
      'unavailable',
      'failed',
      'profile_not_found',
      'previous_host_release_unconfirmed',
      'outcome_unknown',
      'plugins_changed',
      'memory_not_found',
      'busy',
      'not_bound',
      'forbidden',
    ])
    const errorKey = (error) => (consoleErrors.has(error?.message) ? error.message : 'failed')

    async function consoleRequest(path, signal, payload) {
      const action = path === 'dws/employee' ? payload?.action : undefined
      const unverified = ['setPlugins', 'memory.save', 'memory.delete', 'memory.config'].includes(action)
        ? 'outcome_unknown'
        : 'failed'
      const response = await fetch(new URL('api/dsh-dingtalk/' + path, document.baseURI), {
        signal,
        credentials: 'same-origin',
        cache: 'no-store',
        ...(payload === undefined
          ? {}
          : {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(payload),
            }),
      }).catch(() => {
        throw new Error(unverified)
      })
      if (response.status === 401 || response.status === 403) throw new Error('forbidden')
      const body = await response.json().catch(() => null)
      if (!response.ok) {
        // An older Host may use the same route but reject these read actions as unknown.
        if (
          ['listPlugins', 'listConnected'].includes(action) &&
          (response.status === 404 || (response.status === 400 && body?.error === 'invalid'))
        )
          throw new Error('unavailable')
        throw new Error(body?.error || (response.status === 404 ? 'unavailable' : unverified))
      }
      if (body === null) throw new Error(unverified)
      return body
    }

    // Per-tab memory only. Never cache login challenges or write responses.
    const consoleTtl = 30 * 60 * 1000
    const consoleCache = new Map()
    let consoleEpoch = 0
    const cacheKey = (path, payload) => JSON.stringify([path, payload])
    const cached = (path, payload) => consoleCache.get(cacheKey(path, payload))
    function invalidateConsole(predicate) {
      ++consoleEpoch
      for (const key of consoleCache.keys()) if (predicate(...JSON.parse(key))) consoleCache.delete(key)
    }
    async function consoleRead(path, signal, payload, force = false) {
      const key = cacheKey(path, payload)
      const entry = consoleCache.get(key)
      if (!force && entry && !entry.stale && Date.now() - entry.at < consoleTtl) return entry
      const epoch = consoleEpoch
      try {
        const value = await consoleRequest(path, signal, payload)
        const result = { value, at: Date.now() }
        if (!signal.aborted && epoch === consoleEpoch) {
          consoleCache.delete(key)
          consoleCache.set(key, result)
          if (consoleCache.size > 200) consoleCache.delete(consoleCache.keys().next().value)
        }
        return result
      } catch (error) {
        if (error?.message === 'forbidden') invalidateConsole(() => true)
        throw error
      }
    }
    const refreshLabel = (t, at) => (at ? t('refreshedAt', { time: new Date(at).toLocaleString() }) : t('notRefreshed'))

    function useConsoleRequest() {
      const current = React.useRef(null)
      const [busy, setBusy] = React.useState(false)
      React.useEffect(
        () => () => {
          current.current?.abort()
          current.current = null
        },
        [],
      )
      const run = React.useCallback(async (operation, onError) => {
        if (current.current) return
        const controller = new AbortController()
        current.current = controller
        setBusy(true)
        try {
          await operation(controller.signal)
        } catch (error) {
          if (!controller.signal.aborted) onError(errorKey(error))
        } finally {
          if (current.current === controller) {
            current.current = null
            setBusy(false)
          }
        }
      }, [])
      return { busy, run }
    }

    function verificationLink(raw) {
      try {
        const url = new URL(raw)
        return url.protocol === 'https:' &&
          !url.username &&
          !url.password &&
          !url.port &&
          /^login\.dingtalk\.(?:com|io)$/i.test(url.hostname)
          ? url.href
          : undefined
      } catch {
        return undefined
      }
    }

    function ConsoleIcon({ size = 16 }) {
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': true },
        h('path', {
          d: 'M3 3.5c2.5 6 7.5 8.2 13.4 9L14 16h2.6L15 21l6-7.2h-3.1l2.2-3.4c.8-1.3.1-2.3-1.3-2.6C13.4 6.9 8 5.4 3 3.5Zm1.1 5.4c1.3 3.4 4.6 5.7 8.7 6.4l1.4-2c-3.9-.7-7.5-2-10.1-4.4Zm2.5 5.4c1.1 2.2 2.8 3.4 5.1 3.9l1.1-1.8c-2.3-.3-4.4-1-6.2-2.1Z',
        }),
      )
    }

    function ConnectedEmployeesIcon({ size = 16 }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.5,
          strokeLinecap: 'round',
          'aria-hidden': true,
        },
        h('circle', { cx: 9, cy: 7, r: 3 }),
        h('path', { d: 'M3 20v-2a6 6 0 0 1 12 0v2M16 4.5a3 3 0 0 1 0 5.5m2 3a5 5 0 0 1 3 5v2' }),
      )
    }

    function ConsolePage({ t }) {
      const [cli, setCli] = React.useState(() => cached('dws/status')?.value ?? null)
      const [accountAt, setAccountAt] = React.useState(() => cached('dws/accounts')?.at)
      const [accounts, setAccounts] = React.useState(() => cached('dws/accounts')?.value.accounts ?? [])
      const [profile, setProfile] = React.useState(() => {
        const rows = cached('dws/accounts')?.value.accounts ?? []
        return rows.find((item) => item.current)?.profile ?? rows[0]?.profile ?? ''
      })
      const [region, setRegion] = React.useState('cn')
      const [login, setLogin] = React.useState({ state: 'idle' })
      const [issue, setIssue] = React.useState('')
      const [pollFailed, setPollFailed] = React.useState(false)
      const [refreshKey, setRefreshKey] = React.useState(0)
      const [accountAuth, setAccountAuth] = React.useState(null)
      const { run, busy } = useConsoleRequest()
      const isLoggingIn = activeLogin(login.state)
      const refreshAccounts = React.useCallback(async (signal, preferCurrent = false, force = false) => {
        const { value: status, at: statusAt } = await consoleRead('dws/status', signal, undefined, force)
        if (signal.aborted) return
        setCli(status)
        const snapshot = status.installed ? await consoleRead('dws/accounts', signal, undefined, force) : null
        const next = snapshot?.value.accounts ?? []
        if (signal.aborted) return
        setAccounts(next)
        setAccountAt(snapshot?.at ?? statusAt)
        setProfile((previous) => {
          const current = next.find((account) => account.current)?.profile
          if (preferCurrent && current) return current
          return next.some((account) => account.profile === previous) ? previous : (current ?? next[0]?.profile ?? '')
        })
      }, [])
      const refresh = React.useCallback(
        (force = false) => {
          setIssue('')
          void run(async (signal) => {
            if (force) {
              invalidateConsole((path, payload) => path !== 'dws/employee' || payload?.action !== 'status')
              // Keep a marker for statuses previously requested so expanded rows revalidate them too.
              for (const [key, entry] of consoleCache) consoleCache.set(key, { ...entry, stale: true })
            }
            await refreshAccounts(signal, false, force)
            const state = await consoleRequest('login', signal)
            if (!signal.aborted) {
              setLogin(state)
              setPollFailed(false)
              setRefreshKey((value) => value + 1)
            }
          }, setIssue)
        },
        [run, refreshAccounts],
      )
      React.useEffect(() => {
        refresh()
        const timer = setInterval(() => {
          const snapshot = cached('dws/accounts') ?? cached('dws/status')
          if (!snapshot || Date.now() - snapshot.at >= consoleTtl) refresh(true)
        }, 30_000)
        return () => clearInterval(timer)
      }, [refresh])

      React.useEffect(() => {
        if (!profile) return
        const controller = new AbortController()
        const cachedAuth = cached('dws/auth-status', { profile })
        if (cachedAuth && Date.now() - cachedAuth.at < consoleTtl) setAccountAuth(cachedAuth.value)
        consoleRead('dws/auth-status', controller.signal, { profile }).then(
          ({ value }) => {
            if (!controller.signal.aborted) setAccountAuth(value)
          },
          (error) => {
            if (controller.signal.aborted) return
            const forbidden = errorKey(error) === 'forbidden'
            if (forbidden) {
              setAccounts([])
              setAccountAt(undefined)
              setProfile('')
              setIssue('forbidden')
            }
            setAccountAuth({ profile, error: true })
          },
        )
        return () => controller.abort()
      }, [profile, refreshKey])

      React.useEffect(() => {
        if (!isLoggingIn || busy || pollFailed) return
        const controller = new AbortController()
        let timer
        const poll = async () => {
          try {
            const next = await consoleRequest('login', controller.signal)
            if (controller.signal.aborted) return
            setLogin(next)
            if (activeLogin(next.state)) timer = setTimeout(poll, 1000)
            else if (next.state === 'succeeded') {
              void run(async (signal) => {
                invalidateConsole(() => true)
                await refreshAccounts(signal, true, true)
                if (!signal.aborted) setRefreshKey((value) => value + 1)
              }, setIssue)
            }
          } catch {
            if (!controller.signal.aborted) setPollFailed(true)
          }
        }
        timer = setTimeout(poll, 1000)
        return () => {
          clearTimeout(timer)
          controller.abort()
        }
      }, [isLoggingIn, busy, pollFailed, run, refreshAccounts])

      const updateLogin = (action) => {
        setIssue('')
        void run(async (signal) => {
          const next = await consoleRequest('login/' + action, signal, action === 'start' ? { region } : {})
          if (signal.aborted) return
          setPollFailed(false)
          setLogin(next)
          if (next.state === 'succeeded') {
            invalidateConsole(() => true)
            await refreshAccounts(signal, true, true)
            if (!signal.aborted) setRefreshKey((value) => value + 1)
          }
        }, setIssue)
      }
      const loginMessage = {
        starting: 'starting',
        awaiting_authorization: 'awaiting',
        succeeded: 'succeeded',
        cancelled: 'cancelled',
        failed: Object.hasOwn(loginReasons, login.reason) ? loginReasons[login.reason] : 'logDenied',
      }[login.state]
      const link = login.state === 'awaiting_authorization' && verificationLink(login.verificationUrl)
      const auth = profile && accountAuth?.profile === profile ? accountAuth : null
      const canManage = auth?.authenticated === true && auth.tokenValid !== false
      return h(
        'div',
        { className: 'dsh-dingtalk-console' },
        h('style', null, consoleStyles),
        h(
          'div',
          { className: 'ddc-content' },
          h('header', null, h('h1', null, t('nav')), h('p', null, t('intro'))),
          h(
            'section',
            { className: 'ddc-stack', 'aria-busy': busy },
            h(
              'div',
              { className: 'ddc-row ddc-between' },
              h('h2', null, t('account')),
              h('button', { type: 'button', disabled: busy, onClick: () => refresh(true) }, t('refreshAccounts')),
            ),
            h('p', null, refreshLabel(t, accountAt)),
            !cli && busy && h('p', { role: 'status' }, t('loading')),
            cli?.installed === false && h('p', null, t('missingCli')),
            cli?.installed && accounts.length === 0 && h('p', null, t('noAccounts')),
            accounts.length > 0 &&
              h(
                'label',
                null,
                t('profile'),
                h(
                  'select',
                  { value: profile, onChange: (event) => setProfile(event.target.value) },
                  accounts.map((account) => {
                    const name = [account.corpName, account.userName].filter(Boolean).join(' · ')
                    return h(
                      'option',
                      { key: account.profile, value: account.profile },
                      name ? t('profileOption', { name, profile: account.profile }) : account.profile,
                    )
                  }),
                ),
              ),
            profile &&
              h(
                'p',
                { role: auth?.error ? 'alert' : 'status' },
                t(
                  !auth
                    ? 'checkingAccount'
                    : auth.error
                      ? 'accountCheckFailed'
                      : !auth.authenticated
                        ? 'notAuthenticated'
                        : auth.tokenValid === false
                          ? 'expiredToken'
                          : 'authenticated',
                ),
              ),
            cli?.installed &&
              !isLoggingIn &&
              h(
                'form',
                {
                  className: 'ddc-row ddc-login-form',
                  onSubmit: (event) => {
                    event.preventDefault()
                    updateLogin('start')
                  },
                },
                h(
                  'label',
                  null,
                  t('region'),
                  h(
                    'select',
                    { disabled: busy, value: region, onChange: (event) => setRegion(event.target.value) },
                    ['cn', 'intl'].map((option) => h('option', { key: option, value: option }, t(option))),
                  ),
                ),
                h(
                  'button',
                  { className: 'ddc-sign-in', disabled: busy, type: 'submit' },
                  t(accounts.length ? 'addAccount' : 'signIn'),
                ),
              ),
            loginMessage && h('p', { role: login.state === 'failed' ? 'alert' : 'status' }, t(loginMessage)),
            link &&
              h(
                'div',
                { className: 'ddc-row' },
                h('a', { href: link, target: '_blank', rel: 'noreferrer noopener' }, t('openAuthorization')),
                login.userCode && h('span', null, t('authorizationCode'), ' ', h('code', null, login.userCode)),
              ),
            isLoggingIn &&
              h(
                'div',
                null,
                h('button', { type: 'button', disabled: busy, onClick: () => updateLogin('cancel') }, t('cancelLogin')),
              ),
            pollFailed && h('p', { role: 'alert' }, t('pollError')),
            issue && h('p', { role: 'alert' }, t(issue)),
          ),
          canManage && h(EmployeePanel, { key: profile, t, profile, refreshKey }),
        ),
      )
    }

    const idPattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/
    const controlCharacters = /[\x00-\x1f\x7f-\x9f]/u
    const ids = (text) => [
      ...new Set(
        text
          .split(/\r?\n/)
          .map((id) => id.trim())
          .filter(Boolean),
      ),
    ]
    const employeeName = (employee) => employee.name || employee.agentUuid
    const labelStatus = (t, status) => {
      const known = {
        running: 'running',
        stopped: 'notRunning',
        starting: 'serviceStarting',
        stopping: 'serviceStopping',
        registered: 'serviceRegistered',
        failed: 'serviceFailed',
        blocked: 'serviceBlocked',
        degraded: 'serviceDegraded',
        publishing: 'publishingState',
        unpublished: 'unpublishedState',
        unknown: 'unknown',
        published: 'publishedState',
        online: 'publishedState',
        draft: 'draft',
        dev: 'draft',
        offline: 'offline',
      }
      return typeof status === 'string' && Object.hasOwn(known, status.toLowerCase())
        ? t(known[status.toLowerCase()])
        : t('unknown')
    }

    function ConfirmDialog({ t, title, text, note, onConfirm, onCancel }) {
      const dialog = React.useRef(null)
      const cancel = React.useRef(null)
      const titleId = React.useId()
      const textId = React.useId()
      React.useEffect(() => {
        const element = dialog.current
        const previous = element.ownerDocument.activeElement
        element.showModal()
        cancel.current?.focus()
        return () => {
          if (element.open) element.close()
          if (previous?.isConnected) previous.focus()
        }
      }, [])
      return h(
        'dialog',
        {
          ref: dialog,
          'aria-labelledby': titleId,
          'aria-describedby': textId,
          onCancel: (event) => {
            event.preventDefault()
            onCancel()
          },
        },
        h(
          'div',
          { className: 'ddc-stack' },
          h('h2', { id: titleId }, title),
          h('div', { id: textId, className: 'ddc-stack' }, h('p', null, text), note && h('p', null, note)),
          h(
            'div',
            { className: 'ddc-row' },
            h('button', { type: 'button', ref: cancel, onClick: onCancel }, t('cancel')),
            h('button', { type: 'button', className: 'ddc-primary', onClick: onConfirm }, t('confirm')),
          ),
        ),
      )
    }

    async function employeePluginRequest(signal, action, profile, agentUuid, options) {
      const response = await consoleRequest('dws/employee', signal, { action, profile, agentUuid, ...options })
      if (
        response?.agentUuid !== agentUuid ||
        typeof response.version !== 'string' ||
        !/^[a-f0-9]{64}(?![\s\S])/.test(response.version) ||
        !Array.isArray(response.plugins) ||
        !response.plugins.every(
          (plugin) =>
            typeof plugin?.id === 'string' &&
            typeof plugin.enabled === 'boolean' &&
            (plugin.name == null || typeof plugin.name === 'string') &&
            (plugin.description == null || typeof plugin.description === 'string'),
        ) ||
        new Set(response.plugins.map((plugin) => plugin.id)).size !== response.plugins.length
      )
        throw new Error(action === 'setPlugins' ? 'outcome_unknown' : 'failed')
      return response
    }

    function EmployeePlugins({ t, profile, employee, busy, run, onUnbound, onDirtyChange, headingRef }) {
      const agentUuid = employee.agentUuid
      const [snapshot, setSnapshot] = React.useState(null)
      const [draft, setDraft] = React.useState(new Set())
      const [revision, setRevision] = React.useState(0)
      const [issue, setIssue] = React.useState('')
      const [saved, setSaved] = React.useState(false)
      const [confirming, setConfirming] = React.useState(null)
      const [saving, setSaving] = React.useState(false)
      const accept = (next) => {
        setSnapshot(next)
        setDraft(new Set(next.plugins.filter((plugin) => plugin.enabled).map((plugin) => plugin.id)))
      }
      React.useEffect(() => {
        const controller = new AbortController()
        employeePluginRequest(controller.signal, 'listPlugins', profile, agentUuid).then(
          (next) => {
            if (!controller.signal.aborted) accept(next)
          },
          (error) => {
            if (controller.signal.aborted) return
            const key = errorKey(error)
            if (key === 'not_bound') onUnbound(agentUuid)
            setIssue(key === 'failed' || key === 'invalid' ? 'pluginsLoadFailed' : key)
          },
        )
        return () => controller.abort()
      }, [profile, agentUuid, revision, onUnbound])

      const reload = () => {
        setSnapshot(null)
        setSaved(false)
        setIssue('')
        setRevision((value) => value + 1)
      }
      const toggle = (id, checked) => {
        setDraft((before) => {
          const next = new Set(before)
          if (checked) next.add(id)
          else next.delete(id)
          return next
        })
        setSaved(false)
      }
      const changed = snapshot?.plugins.some((plugin) => plugin.enabled !== draft.has(plugin.id)) ?? false
      React.useEffect(() => onDirtyChange(changed), [changed, onDirtyChange])
      const loading = !snapshot && !issue
      const requiresReload = [
        'outcome_unknown',
        'forbidden',
        'invalid',
        'failed',
        'unavailable',
        'plugins_changed',
      ].includes(issue)
      const issueLabel =
        {
          invalid: 'pluginsInvalid',
          plugins_changed: 'pluginsChanged',
          failed: 'pluginsSaveFailed',
          unavailable: 'pluginsUnavailable',
          outcome_unknown: 'pluginsOutcomeUnknown',
        }[issue] ?? issue
      const disabled = busy
      const save = () => {
        setConfirming(null)
        if (!changed || disabled || requiresReload) return
        const pluginIds = snapshot.plugins.filter((plugin) => draft.has(plugin.id)).map((plugin) => plugin.id)
        void run(
          async (signal) => {
            setSaving(true)
            setIssue('')
            try {
              const next = await employeePluginRequest(signal, 'setPlugins', profile, agentUuid, {
                pluginIds,
                version: snapshot.version,
                confirm: true,
              })
              if (!signal.aborted) {
                accept(next)
                setSaved(true)
              }
            } finally {
              if (!signal.aborted) setSaving(false)
            }
          },
          (key) => {
            if (key === 'not_bound') onUnbound(agentUuid)
            setIssue(key)
          },
        )
      }
      if (issue === 'not_bound') return null
      return h(
        'form',
        {
          className: 'ddc-stack ddc-inline-detail',
          onSubmit: (event) => {
            event.preventDefault()
            if (changed && !disabled && !requiresReload) setConfirming('save')
          },
        },
        h(
          'fieldset',
          { className: 'ddc-stack', disabled, 'aria-busy': loading || saving },
          h('legend', null, h('h3', { ref: headingRef, tabIndex: -1 }, t('plugins'))),
          h('p', null, t('pluginsNote')),
          snapshot?.plugins.length === 0 && h('p', null, t('noPlugins')),
          !requiresReload &&
            snapshot?.plugins.map((plugin) =>
              h(
                'label',
                { key: plugin.id, className: 'ddc-plugin' },
                h('input', {
                  type: 'checkbox',
                  checked: draft.has(plugin.id),
                  onChange: (event) => toggle(plugin.id, event.target.checked),
                }),
                h(
                  'span',
                  null,
                  plugin.name || h('code', null, plugin.id),
                  plugin.name && plugin.name !== plugin.id && h('code', { className: 'ddc-plugin-meta' }, plugin.id),
                  plugin.description && h('span', { className: 'ddc-plugin-meta' }, plugin.description),
                ),
              ),
            ),
          h(
            'div',
            { className: 'ddc-row' },
            !!snapshot?.plugins.length &&
              !requiresReload &&
              h('button', { type: 'submit', disabled: !changed }, t('savePlugins')),
            h(
              'button',
              {
                type: 'button',
                onClick: () => (changed ? setConfirming('reload') : reload()),
                disabled: loading,
              },
              t('reloadPlugins'),
            ),
            !busy && changed && !issue && h('p', null, t('pluginsUnsaved')),
          ),
        ),
        h(
          'p',
          { role: 'status' },
          saving ? t('pluginsSaving') : loading ? t('loading') : saved ? t('pluginsSaved') : null,
        ),
        issue && h('p', { role: 'alert' }, t(issueLabel)),
        confirming &&
          h(ConfirmDialog, {
            t,
            title: t(confirming === 'reload' ? 'reloadPlugins' : 'savePlugins'),
            text:
              confirming === 'reload'
                ? t('confirmReloadPlugins')
                : t('confirmPlugins', { employee: employeeName(employee), profile }),
            onCancel: () => setConfirming(null),
            onConfirm:
              confirming === 'reload'
                ? () => {
                    setConfirming(null)
                    if (!disabled) reload()
                  }
                : save,
          }),
      )
    }

    const memoryKinds = ['user', 'fact', 'business']
    const connectedKey = ({ agentUuid, profile }) => JSON.stringify([profile, agentUuid])
    const employeeAction = (signal, action, fields) => consoleRequest('dws/employee', signal, { action, ...fields })

    async function listConnectedEmployees(signal) {
      const { employees } = await employeeAction(signal, 'listConnected')
      if (
        !Array.isArray(employees) ||
        !employees.every(
          (employee) =>
            typeof employee?.profile === 'string' &&
            employee.profile.length > 0 &&
            typeof employee.agentUuid === 'string' &&
            employee.agentUuid.length > 0 &&
            (employee.name == null || typeof employee.name === 'string'),
        ) ||
        new Set(employees.map(connectedKey)).size !== employees.length
      )
        throw new Error('failed')
      return employees
    }

    function ConnectedEmployeesPage({ t }) {
      const [employees, setEmployees] = React.useState(null)
      const [selectedKey, setSelectedKey] = React.useState('')
      const [issue, setIssue] = React.useState('')
      const [loadedAt, setLoadedAt] = React.useState(null)
      const [memoryDirty, setMemoryDirty] = React.useState(false)
      const [pluginsDirty, setPluginsDirty] = React.useState(false)
      const [confirmation, setConfirmation] = React.useState(null)
      const [revision, setRevision] = React.useState(0)
      const memoryHeading = React.useRef(null)
      const pluginsHeading = React.useRef(null)
      const dirty = memoryDirty || pluginsDirty
      const { busy: loading, run: runList } = useConsoleRequest()
      const { busy, run } = useConsoleRequest()
      const refresh = React.useCallback(() => {
        void runList(
          async (signal) => {
            setIssue('')
            const next = await listConnectedEmployees(signal)
            if (signal.aborted) return
            setEmployees(next)
            setLoadedAt(Date.now())
            setSelectedKey((previous) =>
              next.some((employee) => connectedKey(employee) === previous)
                ? previous
                : next[0]
                  ? connectedKey(next[0])
                  : '',
            )
          },
          (key) => {
            if (key === 'forbidden' || key === 'unavailable') setEmployees(null)
            setIssue(key === 'unavailable' ? 'connectedUnavailable' : key)
          },
        )
      }, [runList])
      React.useEffect(refresh, [refresh])
      const clearDrafts = React.useCallback(() => {
        setMemoryDirty(false)
        setPluginsDirty(false)
        setRevision((previous) => previous + 1)
      }, [])
      const onUnbound = React.useCallback(() => {
        setIssue('not_bound')
        setEmployees(null)
        clearDrafts()
      }, [clearDrafts])
      React.useEffect(() => {
        if (!dirty) return
        const warn = (event) => {
          event.preventDefault()
          event.returnValue = true
        }
        window.addEventListener('beforeunload', warn)
        return () => window.removeEventListener('beforeunload', warn)
      }, [dirty])
      const perform = (action) => {
        setConfirmation(null)
        clearDrafts()
        if (action.type === 'refresh') refresh()
        else setSelectedKey(action.key)
      }
      const requestSwitch = (action) => {
        if (dirty) setConfirmation(action)
        else perform(action)
      }
      const employee = employees?.find((row) => connectedKey(row) === selectedKey)
      return h(
        'div',
        { className: 'dsh-dingtalk-console' },
        h('style', null, consoleStyles),
        h(
          'div',
          { className: 'ddc-content' },
          h('header', null, h('h1', null, t('connectedNav')), h('p', null, t('connectedIntro'))),
          h(
            'section',
            { className: 'ddc-stack', 'aria-busy': loading },
            h(
              'div',
              { className: 'ddc-row ddc-between' },
              h('p', null, refreshLabel(t, loadedAt)),
              h(
                'button',
                { type: 'button', disabled: loading || busy, onClick: () => requestSwitch({ type: 'refresh' }) },
                t('refreshList'),
              ),
            ),
            loading && h('p', { role: 'status' }, t('loading')),
            issue && h('p', { role: 'alert' }, t(issue)),
            employees?.length === 0 && h('p', null, t('connectedEmpty')),
            employee &&
              h(
                React.Fragment,
                null,
                h(
                  'label',
                  null,
                  t('connectedChoose'),
                  h(
                    'select',
                    {
                      value: selectedKey,
                      disabled: busy || loading,
                      onChange: (event) => requestSwitch({ type: 'employee', key: event.target.value }),
                    },
                    employees.map((row) =>
                      h(
                        'option',
                        { key: connectedKey(row), value: connectedKey(row) },
                        t('connectedOption', {
                          employee: employeeName(row),
                          profile: row.profile,
                        }),
                      ),
                    ),
                  ),
                ),
                h('p', null, t('employeeId'), ': ', h('code', null, employee.agentUuid)),
                employee.status && h('p', null, t('connection', { status: labelStatus(t, employee.status) })),
                h(
                  'nav',
                  { className: 'ddc-row', 'aria-label': t('connectedSections') },
                  h('button', { type: 'button', onClick: () => memoryHeading.current?.focus() }, t('memory')),
                  h('button', { type: 'button', onClick: () => pluginsHeading.current?.focus() }, t('plugins')),
                ),
                h(EmployeeMemory, {
                  key: `memory:${selectedKey}:${revision}`,
                  t,
                  employee,
                  busy: busy || loading,
                  run,
                  onUnbound,
                  onDirtyChange: setMemoryDirty,
                  headingRef: memoryHeading,
                }),
                h(EmployeePlugins, {
                  key: `plugins:${selectedKey}:${revision}`,
                  t,
                  profile: employee.profile,
                  employee,
                  busy: busy || loading,
                  run,
                  onUnbound,
                  onDirtyChange: setPluginsDirty,
                  headingRef: pluginsHeading,
                }),
              ),
            confirmation &&
              h(ConfirmDialog, {
                t,
                title: t('discardChanges'),
                text: t(confirmation.type === 'refresh' ? 'discardRefreshChanges' : 'discardEmployeeChanges'),
                onCancel: () => setConfirmation(null),
                onConfirm: () => perform(confirmation),
              }),
          ),
        ),
      )
    }

    const memoryRecordLabel = ({ id, title, text }) => {
      const chars = Array.from((title || text).trim().replace(/\s+/gu, ' ') || id)
      return chars.length > 72 ? `${chars.slice(0, 72).join('')}…` : chars.join('')
    }

    const isMemoryRecord = (record) =>
      typeof record?.id === 'string' &&
      record.id.length > 0 &&
      typeof record.text === 'string' &&
      typeof record.updatedAt === 'string' &&
      Number.isFinite(Date.parse(record.updatedAt)) &&
      (record.title == null || typeof record.title === 'string')

    async function employeeMemoryRequest(signal, employee, action, options) {
      const { agentUuid, profile } = employee
      const response = await employeeAction(signal, action, { profile, agentUuid, ...options })
      const validLimit = Number.isInteger(response?.limit) && response.limit >= 1 && response.limit <= 1000
      if (action === 'memory.list') {
        if (
          !Array.isArray(response?.items) ||
          !response.items.every(isMemoryRecord) ||
          new Set(response.items.map(({ id }) => id)).size !== response.items.length ||
          !Number.isInteger(response.total) ||
          response.total < response.items.length ||
          !Number.isInteger(response.pageSize) ||
          response.pageSize < 1 ||
          response.items.length > response.pageSize ||
          (options.kind === 'fact' && !validLimit)
        )
          throw new Error('failed')
      } else if (
        (action === 'memory.save' && (!isMemoryRecord(response) || (options.id && response.id !== options.id))) ||
        (action === 'memory.delete' && typeof response?.deleted !== 'boolean') ||
        (action === 'memory.config' && (!validLimit || response.limit !== options.limit))
      )
        throw new Error('outcome_unknown')
      return response
    }

    function EmployeeMemory({ t, employee, busy, run, onUnbound, onDirtyChange, headingRef }) {
      const [kind, setKind] = React.useState('user')
      const [search, setSearch] = React.useState('')
      const [query, setQuery] = React.useState('')
      const [offset, setOffset] = React.useState(0)
      const [revision, setRevision] = React.useState(0)
      const [snapshot, setSnapshot] = React.useState(null)
      const [issue, setIssue] = React.useState('')
      const [notice, setNotice] = React.useState('')
      const [editor, setEditor] = React.useState(null)
      const [limitDraft, setLimitDraft] = React.useState(null)
      const [confirmation, setConfirmation] = React.useState(null)
      const [refreshRequired, setRefreshRequired] = React.useState(false)
      const editorId = React.useId()
      const headingId = React.useId()
      const loading = !snapshot && !issue
      const disabled = busy || loading || refreshRequired
      const writesDisabled = disabled || !snapshot
      const limit = limitDraft ?? (snapshot?.limit === undefined ? '' : String(snapshot.limit))
      const limitDirty =
        kind === 'fact' && limitDraft !== null && (snapshot === null || Number(limitDraft) !== snapshot.limit)
      const dirty = !!editor || limitDirty
      React.useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])
      const { agentUuid, profile } = employee

      React.useEffect(() => {
        const controller = new AbortController()
        employeeMemoryRequest(controller.signal, { agentUuid, profile }, 'memory.list', { kind, query, offset }).then(
          (next) => {
            if (controller.signal.aborted) return
            if (offset > 0 && next.items.length === 0) {
              setOffset(Math.max(0, Math.floor((next.total - 1) / next.pageSize) * next.pageSize))
              return
            }
            setSnapshot(next)
          },
          (error) => {
            if (controller.signal.aborted) return
            const key = errorKey(error)
            if (key === 'not_bound') onUnbound()
            setIssue(key)
          },
        )
        return () => controller.abort()
      }, [agentUuid, profile, kind, query, offset, revision, onUnbound])

      const reload = () => {
        setIssue('')
        setSnapshot(null)
        setRefreshRequired(false)
        setRevision((value) => value + 1)
      }
      const selectKind = (value) => {
        setEditor(null)
        setLimitDraft(null)
        setSearch('')
        setQuery('')
        setOffset(0)
        setKind(value)
        setNotice('')
        reload()
      }
      const applySearch = (value) => {
        if (editor || disabled) return
        setQuery(value.trim())
        setOffset(0)
        setNotice('')
        reload()
      }
      const write = (action, fields, success) => {
        if (writesDisabled) return
        setIssue('')
        setNotice('')
        void run(
          async (signal) => {
            const result = await employeeMemoryRequest(signal, employee, action, fields)
            if (signal.aborted) return
            setNotice(action === 'memory.delete' && !result.deleted ? 'memoryMissing' : success)
            setEditor(null)
            if (action === 'memory.config') setLimitDraft(null)
            reload()
            headingRef.current?.focus()
          },
          (key) => {
            if (key === 'not_bound') onUnbound()
            if (key === 'forbidden') {
              setSnapshot(null)
              setEditor(null)
              setLimitDraft(null)
            }
            if (key === 'outcome_unknown' || key === 'memory_not_found') setRefreshRequired(true)
            setIssue({ outcome_unknown: 'memoryOutcomeUnknown', memory_not_found: 'memoryMissing' }[key] ?? key)
          },
        )
      }
      const submitEditor = (event) => {
        event.preventDefault()
        if (!editor?.text.trim() || (kind === 'business' && !editor.title.trim())) return
        write(
          'memory.save',
          {
            kind,
            ...(editor.id && { id: editor.id }),
            text: editor.text,
            ...(kind === 'business' && { title: editor.title }),
          },
          'memorySaved',
        )
      }
      const confirmWrite = () => {
        const target = confirmation
        setConfirmation(null)
        if (target.limit !== undefined)
          write('memory.config', { limit: target.limit, confirm: true }, 'memoryLimitSaved')
        else write('memory.delete', { kind, id: target.id, confirm: true }, 'memoryDeleted')
      }
      return h(
        'section',
        { className: 'ddc-stack ddc-inline-detail', 'aria-labelledby': headingId, 'aria-busy': loading || busy },
        h('h2', { id: headingId, ref: headingRef, tabIndex: -1 }, t('memory')),
        h(
          'label',
          null,
          t('memoryKind'),
          h(
            'select',
            {
              value: kind,
              disabled: busy || !!editor,
              onChange: (event) => {
                const value = event.target.value
                if (limitDirty) setConfirmation({ kind: value })
                else selectKind(value)
              },
            },
            memoryKinds.map((value) => h('option', { key: value, value }, t(`memory.${value}`))),
          ),
        ),
        h('p', null, t(`memoryNote.${kind}`)),
        h(
          'form',
          {
            className: 'ddc-row ddc-login-form',
            onSubmit: (event) => {
              event.preventDefault()
              applySearch(search)
            },
          },
          h(
            'label',
            null,
            t('memorySearch'),
            h('input', {
              type: 'search',
              value: search,
              maxLength: 120,
              disabled: disabled || !!editor,
              onChange: (event) => setSearch(event.target.value),
            }),
          ),
          h('button', { type: 'submit', disabled: disabled || !!editor }, t('memorySearchGo')),
          (search || query) &&
            h(
              'button',
              {
                type: 'button',
                disabled: disabled || !!editor,
                onClick: () => {
                  setSearch('')
                  applySearch('')
                },
              },
              t('memoryClearSearch'),
            ),
        ),
        h(
          'div',
          { className: 'ddc-row' },
          h(
            'button',
            {
              type: 'button',
              disabled: busy || loading || (!!editor && !refreshRequired),
              onClick: () => {
                setNotice('')
                reload()
              },
            },
            t('refreshList'),
          ),
          kind !== 'user' &&
            h(
              'button',
              {
                type: 'button',
                className: 'ddc-primary',
                disabled: writesDisabled || !!editor,
                onClick: () => setEditor({ text: '', title: '' }),
              },
              t('memoryAdd'),
            ),
        ),
        loading && h('p', { role: 'status' }, t('loading')),
        issue && h('p', { role: 'alert' }, t(issue)),
        dirty && !busy && h('p', null, t('unsavedMemory')),
        notice && h('p', { role: 'status' }, t(notice)),
        editor &&
          h(
            'form',
            { className: 'ddc-card ddc-stack', onSubmit: submitEditor, 'aria-labelledby': editorId },
            h('h3', { id: editorId }, t(editor.id ? 'memoryEditRecord' : 'memoryAdd')),
            kind === 'user' && h('p', null, h('code', null, editor.id)),
            kind === 'business' &&
              h(
                'label',
                null,
                t('memoryTitle'),
                h('input', {
                  autoFocus: true,
                  required: true,
                  maxLength: 80,
                  value: editor.title,
                  disabled: writesDisabled,
                  onChange: (event) => setEditor({ ...editor, title: event.target.value }),
                }),
              ),
            h(
              'label',
              null,
              t('memoryText'),
              h('textarea', {
                autoFocus: kind !== 'business',
                required: true,
                maxLength: 4000,
                rows: 6,
                value: editor.text,
                disabled: writesDisabled,
                onChange: (event) => setEditor({ ...editor, text: event.target.value }),
              }),
            ),
            h(
              'div',
              { className: 'ddc-row' },
              h('button', { type: 'submit', className: 'ddc-primary', disabled: writesDisabled }, t('memorySave')),
              h(
                'button',
                {
                  type: 'button',
                  disabled: busy,
                  onClick: () => {
                    setEditor(null)
                    headingRef.current?.focus()
                  },
                },
                t('cancel'),
              ),
            ),
          ),
        snapshot &&
          (snapshot.items.length === 0
            ? h('p', null, t(query ? 'memoryNoMatch' : 'memoryEmpty'))
            : h(
                'ul',
                { className: 'ddc-list ddc-stack' },
                snapshot.items.map((record) =>
                  h(
                    'li',
                    { key: record.id, className: 'ddc-card ddc-stack' },
                    record.title && h('h3', null, record.title),
                    kind === 'user' && h('h3', null, h('code', null, record.id)),
                    h(
                      'p',
                      null,
                      h(
                        'time',
                        { dateTime: record.updatedAt },
                        t('memoryUpdated', { time: new Date(record.updatedAt).toLocaleString() }),
                      ),
                    ),
                    h('p', { className: 'ddc-memory-text', tabIndex: 0 }, record.text),
                    h(
                      'div',
                      { className: 'ddc-row' },
                      h(
                        'button',
                        {
                          type: 'button',
                          disabled: writesDisabled || !!editor,
                          onClick: () => setEditor({ ...record, title: record.title || '' }),
                        },
                        t('memoryEdit'),
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          disabled: writesDisabled || !!editor,
                          className: 'ddc-danger',
                          onClick: () => setConfirmation({ id: record.id, label: memoryRecordLabel(record) }),
                        },
                        t('memoryDelete'),
                      ),
                    ),
                  ),
                ),
              )),
        snapshot?.total > 0 &&
          h(
            'div',
            { className: 'ddc-row' },
            h(
              'button',
              {
                type: 'button',
                disabled: disabled || !!editor || !offset,
                onClick: () => {
                  setOffset(Math.max(0, offset - snapshot.pageSize))
                  setNotice('')
                  reload()
                },
              },
              t('previous'),
            ),
            h(
              'span',
              null,
              t('memoryResults', { first: offset + 1, last: offset + snapshot.items.length, total: snapshot.total }),
            ),
            h(
              'button',
              {
                type: 'button',
                disabled: disabled || !!editor || offset + snapshot.items.length >= snapshot.total,
                onClick: () => {
                  setOffset(offset + snapshot.pageSize)
                  setNotice('')
                  reload()
                },
              },
              t('next'),
            ),
          ),
        kind === 'fact' &&
          snapshot &&
          h(
            'form',
            {
              className: 'ddc-card ddc-stack',
              onSubmit: (event) => {
                event.preventDefault()
                const value = Number(limit)
                if (
                  !writesDisabled &&
                  !editor &&
                  Number.isInteger(value) &&
                  value >= 1 &&
                  value <= 1000 &&
                  value !== snapshot.limit
                )
                  setConfirmation({ limit: value })
              },
            },
            h(
              'label',
              null,
              t('memoryLimit'),
              h('input', {
                type: 'number',
                className: 'ddc-memory-limit',
                min: 1,
                max: 1000,
                required: true,
                value: limit,
                disabled: writesDisabled || !!editor,
                onChange: (event) =>
                  setLimitDraft(event.target.value === String(snapshot.limit) ? null : event.target.value),
              }),
            ),
            h('p', null, t('memoryLimitHelp')),
            h(
              'div',
              null,
              h(
                'button',
                { type: 'submit', disabled: writesDisabled || !!editor || Number(limit) === snapshot.limit },
                t('memorySaveLimit'),
              ),
            ),
          ),
        confirmation &&
          h(ConfirmDialog, {
            t,
            title: t(
              confirmation.kind
                ? 'discardChanges'
                : confirmation.limit !== undefined
                  ? 'memorySaveLimit'
                  : 'memoryDelete',
            ),
            text: confirmation.kind
              ? t('discardMemoryTypeChanges')
              : confirmation.limit !== undefined
                ? t('memoryConfirmLimit', { limit: confirmation.limit })
                : kind === 'user'
                  ? t('memoryConfirmUserDelete', { id: confirmation.id })
                  : t('memoryConfirmDelete', { record: confirmation.label }),
            onCancel: () => setConfirmation(null),
            onConfirm: confirmation.kind
              ? () => {
                  setConfirmation(null)
                  selectKind(confirmation.kind)
                }
              : confirmWrite,
          }),
      )
    }

    function EmployeePanel({ t, profile, refreshKey }) {
      const [page, setPage] = React.useState(1)
      const [revision, setRevision] = React.useState(0)
      const [list, setList] = React.useState(
        () => cached('dws/employee', { action: 'list', profile, page: 1, pageSize: 20 })?.value ?? null,
      )
      const [listAt, setListAt] = React.useState(
        () => cached('dws/employee', { action: 'list', profile, page: 1, pageSize: 20 })?.at,
      )
      const [listIssue, setListIssue] = React.useState('')
      const [selected, setSelected] = React.useState(null)
      const [confirmation, setConfirmation] = React.useState(null)
      const [feedback, setFeedback] = React.useState(null)
      const [connection, setConnection] = React.useState(null)
      const [detailRevision, setDetailRevision] = React.useState(0)
      const [detailPending, setDetailPending] = React.useState(false)
      const [lastVisibility, setLastVisibility] = React.useState(null)
      const [remoteAudience, setRemoteAudience] = React.useState(null)
      const [createOpen, setCreateOpen] = React.useState(false)
      const [name, setName] = React.useState('')
      const [description, setDescription] = React.useState('')
      const [visibility, setVisibility] = React.useState('')
      const [users, setUsers] = React.useState('')
      const [departments, setDepartments] = React.useState('')
      const { run, busy } = useConsoleRequest()
      const pendingList = !listIssue && !list
      const clearSelected = () => {
        setSelected(null)
        setRemoteAudience(null)
        setConnection(null)
        setVisibility('')
        setUsers('')
        setDepartments('')
      }
      React.useEffect(() => {
        const controller = new AbortController()
        const payload = { action: 'list', profile, page, pageSize: 20 }
        setListIssue('')
        consoleRead('dws/employee', controller.signal, payload).then(
          ({ value, at }) => {
            if (!controller.signal.aborted) {
              setList(value)
              setListAt(at)
            }
          },
          (error) => {
            if (!controller.signal.aborted) setListIssue(errorKey(error))
          },
        )
        return () => controller.abort()
      }, [profile, page, revision, refreshKey])

      const selectedId = selected?.agentUuid
      React.useEffect(() => {
        if (!selectedId) return
        const controller = new AbortController()
        const agentUuid = selectedId
        const request = (action) =>
          consoleRead('dws/employee', controller.signal, { action, profile, agentUuid }, action === 'status')
        setDetailPending(true)
        Promise.allSettled([request('audience'), request('status')]).then(([audience, status]) => {
          if (controller.signal.aborted) return
          setRemoteAudience(
            audience.status === 'fulfilled'
              ? { ...audience.value.value, agentUuid, at: audience.value.at }
              : { agentUuid },
          )
          setConnection(status.status === 'fulfilled' ? { ...status.value.value, at: status.value.at } : { agentUuid })
          setDetailPending(false)
        })
        return () => controller.abort()
      }, [profile, selectedId, revision, refreshKey, detailRevision])

      const refreshDetails = () => {
        invalidateConsole(
          (path, body) => path === 'dws/employee' && body?.profile === profile && body.agentUuid === selectedId,
        )
        setDetailPending(true)
        setDetailRevision((value) => value + 1)
      }

      const changePage = (next) => {
        const entry = cached('dws/employee', { action: 'list', profile, page: next, pageSize: 20 })
        setList(entry?.value ?? null)
        setListAt(entry?.at)
        setPage(next)
      }
      const refreshList = (agentUuid) => {
        invalidateConsole(
          (path, body) =>
            path === 'dws/employee' &&
            body?.profile === profile &&
            (body.action === 'list' || !agentUuid || body.agentUuid === agentUuid),
        )
        setRevision((value) => value + 1)
      }
      const fail = (key) => setFeedback({ key, error: true })
      const onCreate = (event) => {
        event.preventDefault()
        const value = name.trim()
        const summary = description.trim()
        if (
          !value ||
          !summary ||
          [...value].length > 30 ||
          [...summary].length > 300 ||
          controlCharacters.test(value) ||
          controlCharacters.test(summary)
        ) {
          fail('invalidCreate')
          return
        }
        setConfirmation({ action: 'create', name: value, description: summary })
      }
      const onVisibility = (event) => {
        event.preventDefault()
        if (!selected || !visibility) return
        const userIds = visibility === 'PARTIAL' ? ids(users) : []
        const deptIds = visibility === 'PARTIAL' ? ids(departments) : []
        if (
          visibility === 'PARTIAL' &&
          ((!userIds.length && !deptIds.length) ||
            [userIds, deptIds].some((group) => group.length > 100 || group.some((id) => !idPattern.test(id))))
        ) {
          fail('invalidVisibility')
          return
        }
        setConfirmation({
          action: 'visibility',
          agentUuid: selected.agentUuid,
          visibility,
          ...(visibility === 'PARTIAL' ? { userIds, deptIds } : {}),
        })
      }
      const perform = (details) => {
        setConfirmation(null)
        setFeedback(null)
        void run(
          async (signal) => {
            const action = details.action
            const { checkedAudience: _checkedAudience, ...command } = details
            const result = await consoleRequest('dws/employee', signal, { ...command, profile, confirm: true })
            if (signal.aborted) return
            if (action === 'create') {
              setName('')
              setDescription('')
              setCreateOpen(false)
              if (page !== 1) changePage(1)
              setSelected({ agentUuid: result.agentUuid, name: details.name, description: details.description })
              setConnection(null)
              setVisibility('')
              setUsers('')
              setDepartments('')
              setFeedback({ key: 'created', args: { employee: details.name } })
            } else if (action === 'connect' || action === 'stop' || action === 'restart') {
              setConnection(result)
              setFeedback({
                key: result.restartRequired
                  ? 'restartRequired'
                  : action === 'connect'
                    ? 'connected'
                    : action === 'restart'
                      ? 'restartingResult'
                      : 'stopped',
              })
            } else {
              if (action === 'visibility')
                setLastVisibility({
                  agentUuid: details.agentUuid,
                  visibility: details.visibility,
                  users: details.userIds?.length ?? 0,
                  departments: details.deptIds?.length ?? 0,
                })
              setFeedback({ key: action === 'publish' ? 'published' : 'visibilitySaved' })
            }
            refreshList(details.agentUuid)
          },
          (error) => {
            if (error === 'outcome_unknown') {
              refreshList(details.agentUuid)
              if (['connect', 'stop', 'restart'].includes(details.action)) setConnection(null)
            }
            if (details.action === 'visibility') {
              setLastVisibility(null)
              setRemoteAudience({ agentUuid: details.agentUuid })
            }
            fail(error)
          },
        )
      }
      const draft = remoteAudience?.agentUuid === selectedId ? remoteAudience : null
      const knownAudience =
        draft?.visibility === 'ALL'
          ? t('all')
          : draft?.visibility === 'PARTIAL' && Number.isInteger(draft.userCount) && Number.isInteger(draft.deptCount)
            ? t('audienceSelected', { users: draft.userCount, departments: draft.deptCount })
            : undefined
      const savedAudience =
        lastVisibility?.agentUuid === selectedId && lastVisibility
          ? lastVisibility.visibility === 'ALL'
            ? t('all')
            : t('audienceSelected', lastVisibility)
          : undefined
      const audienceKey = knownAudience
        ? 'audienceVerified'
        : !draft
          ? 'audienceChecking'
          : savedAudience
            ? 'audienceLastSaved'
            : 'audienceUnknown'
      const audience = knownAudience ?? savedAudience
      const confirmationText =
        confirmation &&
        t(
          {
            create: 'confirmCreate',
            visibility: 'confirmVisibility',
            publish: 'confirmPublish',
            connect: 'confirmConnect',
            stop: 'confirmStop',
            restart: 'confirmRestart',
          }[confirmation.action],
          {
            employee: confirmation.name ?? (selected ? employeeName(selected) : ''),
            profile,
            visibility: t(confirmation.visibility === 'ALL' ? 'all' : 'partial'),
          },
        )
      const button = (key, onClick, props = {}) =>
        h('button', { type: 'button', disabled: busy, onClick, ...props }, t(key))
      const confirmAction = (action) => {
        const agentUuid = selected.agentUuid
        if (action !== 'publish') return setConfirmation({ action, agentUuid })
        void run(async (signal) => {
          const { value, at } = await consoleRead(
            'dws/employee',
            signal,
            { action: 'audience', profile, agentUuid },
            true,
          )
          if (signal.aborted) return
          setRemoteAudience({ ...value, agentUuid, at })
          setConfirmation({
            action,
            agentUuid,
            checkedAudience:
              value.visibility === 'ALL'
                ? t('all')
                : value.visibility === 'PARTIAL' &&
                    Number.isInteger(value.userCount) &&
                    Number.isInteger(value.deptCount)
                  ? t('audienceSelected', { users: value.userCount, departments: value.deptCount })
                  : undefined,
          })
        }, fail)
      }
      const listSelection = (employee) => {
        clearSelected()
        setFeedback(null)
        if (selectedId !== employee.agentUuid) setSelected(employee)
      }
      const state = connection?.agentUuid === selectedId ? connection?.status : undefined
      const transitioning = ['starting', 'stopping'].includes(state)
      const registered = connection?.restartRequired === true || state === 'registered'
      const degraded =
        ['degraded', 'failed', 'blocked'].includes(state) ||
        (state === 'running' && (connection.transportReady === false || connection.executorReady === false))
      const statusLine = t(
        detailPending
          ? 'checkingDetails'
          : state === 'unbound'
            ? 'unbound'
            : registered
              ? 'registeredState'
              : transitioning
                ? 'transitionState'
                : degraded
                  ? 'degradedState'
                  : !state || state === 'unknown'
                    ? 'noStatus'
                    : 'connection',
        { status: labelStatus(t, state) },
      )
      const published = ['online', 'published'].includes(
        list?.employees.find((employee) => employee.agentUuid === selectedId)?.status?.toLowerCase(),
      )
      const connectionAction =
        registered || transitioning
          ? null
          : state === 'unbound' && published
            ? ['connect', 'connect']
            : ['stopped', 'blocked'].includes(state) && connection.bindingState === 'bound'
              ? ['restart', 'resumeConnection']
              : state === 'running' && connection.bindingState === 'bound'
                ? ['stop', 'stop']
                : ['degraded', 'failed'].includes(state) && connection.bindingState === 'bound'
                  ? ['restart', 'restartConnection']
                  : null
      const detailId = React.useId()
      const detail =
        selected &&
        h(
          'div',
          { className: 'ddc-stack ddc-inline-detail', id: detailId, 'aria-busy': busy || detailPending },
          h(
            'div',
            { className: 'ddc-row ddc-between' },
            h('h3', null, t('details', { employee: employeeName(selected) })),
            button('refreshDetails', refreshDetails, { disabled: busy || detailPending }),
          ),
          h('p', null, t('employeeId'), ': ', h('code', null, selected.agentUuid)),
          h(
            'form',
            { onSubmit: onVisibility },
            h(
              'fieldset',
              { className: 'ddc-stack', disabled: busy },
              h('legend', null, t('visibility')),
              h('p', { role: 'status' }, t(audienceKey, { visibility: audience })),
              draft?.at && h('p', null, refreshLabel(t, draft.at)),
              h('p', null, t('visibilityHint')),
              h(
                'label',
                null,
                t('newVisibility'),
                h(
                  'select',
                  { required: true, value: visibility, onChange: (event) => setVisibility(event.target.value) },
                  [
                    ['', 'selectVisibility'],
                    ['ALL', 'all'],
                    ['PARTIAL', 'partial'],
                  ].map(([value, key]) => h('option', { key, value }, t(key))),
                ),
              ),
              visibility === 'PARTIAL' &&
                h(
                  React.Fragment,
                  null,
                  h(
                    'label',
                    null,
                    t('userIds'),
                    h('textarea', {
                      rows: 2,
                      maxLength: 12900,
                      value: users,
                      onChange: (event) => setUsers(event.target.value),
                    }),
                  ),
                  h(
                    'label',
                    null,
                    t('deptIds'),
                    h('textarea', {
                      rows: 2,
                      maxLength: 12900,
                      value: departments,
                      onChange: (event) => setDepartments(event.target.value),
                    }),
                  ),
                ),
              h('div', null, h('button', { type: 'submit', disabled: !visibility }, t('saveVisibility'))),
            ),
          ),
          h(
            'div',
            { className: 'ddc-row' },
            button('publish', () => confirmAction('publish'), { disabled: busy || !draft }),
            connectionAction &&
              button(connectionAction[1], () => confirmAction(connectionAction[0]), {
                disabled: busy || detailPending,
                ...(connectionAction[0] === 'stop' ? { className: 'ddc-danger' } : {}),
              }),
          ),
          h('p', { role: 'status' }, statusLine),
          !detailPending && state === 'unbound' && !published && h('p', null, t('publishFirst')),
          connection?.at && h('p', null, refreshLabel(t, connection.at)),
        )
      return h(
        'section',
        { className: 'ddc-stack' },
        h(
          'div',
          { className: 'ddc-row ddc-between' },
          h('h2', null, t('employees')),
          button(
            'refreshList',
            () => {
              refreshList()
              setFeedback(null)
            },
            { disabled: busy || pendingList },
          ),
        ),
        h(
          'details',
          { open: createOpen, onToggle: (event) => setCreateOpen(event.currentTarget.open) },
          h('summary', null, t('createTitle')),
          h(
            'form',
            { onSubmit: onCreate },
            h(
              'fieldset',
              { className: 'ddc-stack', disabled: busy },
              h(
                'label',
                null,
                t('name'),
                h('input', {
                  required: true,
                  value: name,
                  maxLength: 60,
                  onChange: (event) => setName(event.target.value),
                }),
              ),
              h(
                'label',
                null,
                t('description'),
                h('input', {
                  required: true,
                  value: description,
                  maxLength: 600,
                  onChange: (event) => setDescription(event.target.value),
                }),
              ),
              h('div', null, h('button', { type: 'submit', className: 'ddc-primary' }, t('create'))),
            ),
          ),
        ),
        h('div', { role: 'status' }, busy && t('working')),
        feedback && h('p', { role: feedback.error ? 'alert' : 'status' }, t(feedback.key, feedback.args)),
        h('p', null, refreshLabel(t, listAt)),
        pendingList && h('p', { role: 'status' }, t('loading')),
        listIssue && h('p', { role: 'alert' }, t(listIssue)),
        list &&
          (list.employees.length === 0
            ? h('p', null, t('empty'))
            : h(
                'ul',
                { className: 'ddc-list ddc-stack' },
                list.employees.map((employee) =>
                  h(
                    'li',
                    { key: employee.agentUuid, className: 'ddc-card ddc-stack' },
                    h(
                      'div',
                      { className: 'ddc-row' },
                      h('h3', null, employeeName(employee)),
                      employee.status && h('p', null, labelStatus(t, employee.status)),
                      button(
                        selectedId === employee.agentUuid ? 'closeDetails' : 'manage',
                        () => listSelection(employee),
                        {
                          'aria-label': `${t(selectedId === employee.agentUuid ? 'closeDetails' : 'manage')}: ${employeeName(employee)}`,
                          'aria-expanded': selectedId === employee.agentUuid,
                          'aria-controls': selectedId === employee.agentUuid ? detailId : undefined,
                        },
                      ),
                    ),
                    employee.description && h('p', null, employee.description),
                    selectedId === employee.agentUuid && detail,
                  ),
                ),
              )),
        (page > 1 || list?.hasMore) &&
          h(
            'div',
            { className: 'ddc-row' },
            button(
              'previous',
              () => {
                clearSelected()
                setFeedback(null)
                changePage(page - 1)
              },
              { disabled: busy || pendingList || page <= 1 },
            ),
            h('span', null, t('page', { page })),
            button(
              'next',
              () => {
                clearSelected()
                setFeedback(null)
                changePage(page + 1)
              },
              { disabled: busy || pendingList || !list?.hasMore },
            ),
          ),
        confirmation &&
          h(ConfirmDialog, {
            t,
            title: t('confirm'),
            text: confirmationText,
            note:
              confirmation.action === 'publish'
                ? t(confirmation.checkedAudience ? 'audienceVerified' : 'confirmAudienceUnknown', {
                    visibility: confirmation.checkedAudience,
                  })
                : undefined,
            onCancel: () => setConfirmation(null),
            onConfirm: () => perform(confirmation),
          }),
      )
    }

    return {
      inject: ['locale', 'slots'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(consoleNs, consoleDictionaries), 'DingTalk console translations')
        const consoleT = ctx.locale.bind(consoleNs)
        for (const [id, label, order, Page, Icon] of [
          ['dsh-dingtalk', 'nav', 20, ConsolePage, ConsoleIcon],
          ['dsh-dingtalk-connected-employees', 'connectedNav', 21, ConnectedEmployeesPage, ConnectedEmployeesIcon],
        ]) {
          ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: id, locale: consoleNs }, Page))
          ctx.slots.inject('sidebar.panellist', () =>
            ctx.slots.register(
              { name: 'sidebar.panellist', id, order, label: () => consoleT(label), locale: consoleNs },
              Icon,
            ),
          )
        }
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
