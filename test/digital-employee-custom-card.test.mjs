import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildDigitalEmployeeCustomCard,
  DIGITAL_EMPLOYEE_CUSTOM_CARD_GUIDE,
  DIGITAL_EMPLOYEE_CUSTOM_CARD_LIMITS as limits,
} from '../lib/digital-employee-custom-card.js'

const msg = (operation, components) => ({ version: 'v1.0', [operation]: { components } })
const text = (id, value = '业务指标') => ({ id, component: 'Text', text: value })
const column = (id, ...children) => ({ id, component: 'Column', children })
const input = (...components) => ({ summary: '销售简报', messages: [msg('createSurface', components)] })
const decode = (value) => JSON.parse(value).map((message) => JSON.parse(message))

function dashboard() {
  return {
    summary: '  销售完成 82%，总额 120 万  ',
    messages: [
      msg('createSurface', [column('root', 'header', 'grid', 'divider', 'tabs', 'notes')]),
      msg('updateComponents', [
        { id: 'header', component: 'CardHeader', title: '销售简报', theme: 'blue', trailing: 'status' },
        { id: 'status', component: 'Tag', text: '在轨', theme: 'green' },
        { id: 'grid', component: 'GridLayout', columns: 2, children: ['tile', 'row'] },
        { id: 'tile', component: 'Card', child: 'value', backgroundColor: '#fff2eb', padding: 12 },
        {
          id: 'value',
          component: 'Text',
          text: '120 万',
          bold: true,
          sizeToken: 'common_supertitle_text_style__font_size',
        },
        { id: 'row', component: 'Row', children: ['rate'], justify: 'start' },
        { id: 'rate', component: 'ProgressBar', value: 82, showLabel: true },
        { id: 'divider', component: 'Divider', axis: 'horizontal' },
        {
          id: 'tabs',
          component: 'Tabs',
          tabs: [
            { title: '图表', child: 'trend' },
            { title: '表格', child: 'details' },
          ],
        },
        {
          id: 'trend',
          component: 'Chart',
          aspectRatio: '2:1',
          fallbackMarkdown: '无法显示图表',
          data: {
            type: 'lineChart',
            data: [
              { x: '一月', y: 12 },
              { x: '二月', y: 15 },
            ],
          },
        },
        {
          id: 'details',
          component: 'Table',
          zebra: true,
          pagination: true,
          pageSize: 2,
          data: {
            meta: [
              { colKey: 'item', colName: '项目', type: 'text' },
              { colKey: 'value', colName: '金额', type: 'STRING' },
            ],
            data: [{ item: '销售', value: 120 }, { item: '目标', value: 146 }, { item: '预算' }],
          },
        },
        { id: 'notes', component: 'Markdown', content: '## 说明\n- **销售**同比上涨 20%\n- 控制风险' },
      ]),
    ],
  }
}

function rejectsCard(input, reason) {
  assert.throws(
    () => buildDigitalEmployeeCustomCard(input),
    (error) => {
      assert.match(error.message, /^invalid_custom_card at \$/)
      if (reason) assert.match(error.message, reason)
      return true
    },
  )
}

test('compiles a complex dashboard into transport-ready static initial/finish messages', () => {
  const original = dashboard()
  const before = JSON.stringify(original)
  const built = buildDigitalEmployeeCustomCard(original)
  assert.equal(built.summary, '销售完成 82%，总额 120 万')
  assert.equal(JSON.stringify(original), before)
  const initial = decode(built.initial)
  assert.equal(initial.length, 1)
  const { version, createSurface } = initial[0]
  const { surfaceId, catalogId, dataModel, components } = createSurface
  assert.equal(version, 'v1.0')
  assert.match(surfaceId, /^dsh-custom-[\da-f-]{36}$/)
  assert.notEqual(surfaceId, decode(buildDigitalEmployeeCustomCard(original).initial)[0].createSurface.surfaceId)
  assert.equal(catalogId, 'https://dingtalk.com/card/a2ui/catalogs/public/catalog.json')
  assert.deepEqual(dataModel, {})
  assert.deepEqual(components[0].children, ['header', 'grid', 'divider', 'tabs', 'notes', 'dsh-host-summary'])
  assert.deepEqual(
    components.find(({ id }) => id === 'trend'),
    original.messages[1].updateComponents.components.find(({ id }) => id === 'trend'),
  )
  assert.deepEqual(decode(built.finish), [
    {
      version: 'v1.0',
      updateComponents: { surfaceId, components: [{ id: 'dsh-host-summary', component: 'Text', text: built.summary }] },
    },
  ])
  assert.deepEqual(JSON.parse(built.annotations), [{ surfaceId, componentId: 'dsh-host-summary', type: 'artifact' }])
})

test('synthesizes a host wrapper only for a non-Column or hidden root', () => {
  const built = buildDigitalEmployeeCustomCard(input(text('root')))
  assert.deepEqual(decode(built.initial)[0].createSurface.components, [
    column('root', 'dsh-host-content', 'dsh-host-summary'),
    text('dsh-host-content'),
    text('dsh-host-summary', built.summary),
  ])
  const hidden = input({ ...column('root', 'child'), visible: false }, text('child'))
  const { components } = decode(buildDigitalEmployeeCustomCard(hidden).initial)[0].createSurface
  assert.equal(components[0].id, 'root')
  assert.equal(components[1].visible, false)
})

test('guide contains an accepted JSON example', () => {
  const example = DIGITAL_EMPLOYEE_CUSTOM_CARD_GUIDE.match(/提交 (\{.*\})。/u)?.[1]
  assert.ok(example)
  assert.doesNotThrow(() => buildDigitalEmployeeCustomCard(JSON.parse(example)))
})

test('rejects transport overrides, actions, bindings, extensions and unknown protocols', () => {
  for (const fields of [{ recipient: 'someone' }, { extension: {} }, { atAll: true }, { a2uiAnnotations: [] }])
    rejectsCard({ ...input(text('root')), ...fields })
  for (const fields of [
    { surfaceId: 'spoof' },
    { catalogId: 'https://example.com/card' },
    { dataModel: {} },
    { extension: {} },
  ]) {
    const card = input(text('root'))
    Object.assign(card.messages[0].createSurface, fields)
    rejectsCard(card)
  }
  for (const version of ['v0.9', 'v1.1', null]) {
    const card = input(text('root'))
    card.messages[0].version = version
    rejectsCard(card)
  }
  for (const later of [
    { version: 'v1.0', updateDataModel: { path: '/secret', value: 'value' } },
    { version: 'v1.0', deleteSurface: {} },
    { version: 'v1.0', updateComponents: { components: [text('more')], surfaceId: 'elsewhere' } },
    { version: 'v1.0', createSurface: {} },
  ]) {
    const card = input(text('root'))
    card.messages.push(later)
    rejectsCard(card)
  }
  for (const component of [
    { ...text('root'), onLinkClick: { event: { name: 'example' } } },
    { ...text('root'), metadata: { click: true } },
    { ...text('root'), catalogId: 'custom' },
    { ...text('root'), icon: { url: 'https://example.com/pixel.png' } },
    { id: 'root', component: 'CardHeader', title: '标题', icon: 'asset' },
    { ...column('root', 'child'), action: { call: 'openUrl' } },
    { id: 'root', component: 'Tabs', tabs: [{ title: 'tab', child: 'child', action: { event: { name: 'tab' } } }] },
    { id: 'root', component: 'Column', children: { path: '/items', componentId: 'child' } },
    { id: 'root', component: 'Image', url: 'data:image/png;base64,AA' },
    { id: 'root', component: 'Button', child: 'child' },
    text('root', { path: '/data' }),
    text('root', { call: 'promptText' }),
  ])
    rejectsCard(input(component))
})

test('rejects unsafe literal markup, invisible controls and remote resources in all nested slots', () => {
  for (const literal of [
    '<a atId="all">@所有人</a>',
    '＜img src=x＞',
    '<@id>',
    '&#60;img&#62;',
    '&lt;img&gt;',
    '![图](/remote)',
    '[链接][ref]',
    '[相对链接](//example.invalid)',
    'https://example.invalid',
    'example.com',
    'data:text/html,unsafe',
    'javascript:noop',
    'user@example.invalid',
    '${dsh}',
    '{{dynamic}}',
    'abc\u0000',
    'text\u202e',
  ]) {
    rejectsCard(input(text('root', literal)), /unsafe literal/u)
    rejectsCard(input({ id: 'root', component: 'Markdown', content: literal }), /unsafe literal/u)
  }
  rejectsCard({ ...input(text('root')), summary: '<main>' }, /unsafe literal/u)
  const chart = dashboard()
  chart.messages[1].updateComponents.components.find(({ id }) => id === 'trend').data.data[0].x =
    'https://example.invalid'
  rejectsCard(chart, /unsafe literal/u)
  const table = dashboard()
  table.messages[1].updateComponents.components.find(({ id }) => id === 'details').data.data[0].item = '<img src=x>'
  rejectsCard(table, /unsafe literal/u)
})

test('rejects unsupported chart options/table cell types and invalid metric values', () => {
  const chart = (data, extra = {}) => input({ id: 'root', component: 'Chart', data, ...extra })
  const table = (type, value) =>
    input({
      id: 'root',
      component: 'Table',
      data: { meta: [{ colKey: 'x', colName: '项目', type }], data: [{ x: value }] },
    })
  for (const y of [Infinity, NaN, '120']) rejectsCard(chart({ type: 'histogram', data: [{ x: 'A', y }] }))
  for (const y of [-1, 0]) rejectsCard(chart({ type: 'pieChart', data: [{ x: 'A', y }] }))
  rejectsCard(chart({ type: 'pieChart', data: [{ x: 'A', y: 1, type: 'series' }] }))
  rejectsCard(chart({ type: 'lineChart', data: [{ x: 'A', y: 1 }], config: { formatter: 'anything' } }))
  rejectsCard(chart({ series: [{ type: 'pie', data: [7] }] }))
  rejectsCard(
    chart({
      type: 'lineChart',
      data: [
        { x: 'A', y: 1 },
        { x: 'A', y: 2 },
      ],
    }),
    /duplicate/u,
  )
  rejectsCard(chart({ type: 'histogram', data: [{ x: 'A', y: 1 }] }, { height: 200, aspectRatio: '2:1' }))
  assert.doesNotThrow(() =>
    buildDigitalEmployeeCustomCard(
      chart({
        type: 'pieChart',
        data: [
          { x: 'A', y: 3 },
          { x: 'B', y: 0 },
        ],
      }),
    ),
  )
  assert.doesNotThrow(() =>
    buildDigitalEmployeeCustomCard(
      chart({
        type: 'histogram',
        data: [
          { x: 'A', y: 3, type: 'sales' },
          { x: 'A', y: 0, type: 'budget' },
        ],
      }),
    ),
  )
  for (const type of ['link', 'button', 'OBJECT', 'tag', 'microApp', 'NUMBER']) rejectsCard(table(type, 12))
  rejectsCard(table('text', { event: { name: 'cell' } }))
  rejectsCard(input({ id: 'root', component: 'ProgressBar', value: 101 }))
  rejectsCard(
    input({
      id: 'root',
      component: 'Table',
      data: { meta: [{ colKey: 'x', colName: '组', type: 'text' }], data: [{ y: 0 }] },
    }),
    /unknown table column/u,
  )
})

test('enforces a single bounded reference tree and global payload limits', () => {
  rejectsCard(input(text('away')), /missing root/u)
  rejectsCard(input(text('root'), text('away')), /unreachable/u)
  rejectsCard(input(column('root', 'missing')), /unknown child/u)
  rejectsCard(input(column('root', 'child', 'child'), text('child')), /repeated child/u)
  rejectsCard(input(column('root', 'branch', 'child'), column('branch', 'child'), text('child')), /multiple parents/u)
  rejectsCard(input(column('root', 'branch'), column('branch', 'root')), /cycle/u)
  rejectsCard(input(text('root'), text('root')), /duplicate/u)
  rejectsCard(input(column('root', 'dsh-host-summary')), /reserved/u)
  rejectsCard(
    input(
      ...Array.from({ length: limits.depth + 1 }, (_, i) =>
        i < limits.depth ? column(i ? `depth${i}` : 'root', `depth${i + 1}`) : text(`depth${i}`),
      ),
    ),
    /too deep/u,
  )
  rejectsCard(
    {
      summary: '摘要',
      messages: Array.from({ length: limits.messages + 1 }, () => msg('createSurface', [text('root')])),
    },
    /dense array/u,
  )
  rejectsCard(
    {
      summary: '摘要',
      messages: [
        msg(
          'createSurface',
          Array.from({ length: limits.components }, (_, i) => text(`c${i}`)),
        ),
        msg('updateComponents', [text('root')]),
      ],
    },
    /too many components/u,
  )
  const ids = Array.from({ length: limits.children }, (_, i) => `child${i}`)
  rejectsCard(
    input(
      column('root', ...ids),
      ...ids.map((id) => ({ id, component: 'Markdown', content: '销'.repeat(limits.markdown - 1) })),
    ),
    /serialized card is too large/u,
  )
})

test('does not invoke model-defined properties or serialization hooks', () => {
  let called = false
  const trap = () => {
    called = true
    throw new Error('unreachable')
  }
  const node = text('root')
  Object.defineProperty(node, 'text', { get: trap, enumerable: true })
  rejectsCard(input(node), /expected a JSON field/u)
  rejectsCard(input({ ...text('root'), toJSON: trap }))
  const model = input(text('root'))
  Object.defineProperty(model.messages, '0', { get: trap, enumerable: true })
  rejectsCard(model, /expected a JSON item/u)
  rejectsCard(
    input(JSON.parse('{"component":"Text","id":"root","text":"value","__proto__":{}}')),
    /invalid field name/u,
  )
  assert.equal(called, false)
})

test('DWS offline lint accepts emitted protocol and reference closure', (t) => {
  const dws = process.env.DSH_TEST_DWS_A2UI
  if (!dws) return t.skip('Set DSH_TEST_DWS_A2UI to a local DWS executable for offline protocol lint')
  const built = buildDigitalEmployeeCustomCard(dashboard())
  const temp = mkdtempSync(join(tmpdir(), 'dsh-custom-card-test-'))
  try {
    const file = join(temp, 'card.json')
    writeFileSync(file, JSON.stringify([...decode(built.initial), ...decode(built.finish)]))
    const lint = spawnSync(
      dws,
      ['aicard', 'lint', '--file', file, '--preflight', 'new-card', '--emit', '--format', 'json'],
      {
        env: { ...process.env, DWS_NO_UPDATE_CHECK: '1' },
        encoding: 'utf8',
        timeout: 30_000,
      },
    )
    assert.ifError(lint.error)
    assert.equal(lint.status, 0, `${lint.stdout}\n${lint.stderr}`)
    const { data } = JSON.parse(lint.stdout)
    assert.equal(data.valid, true)
    assert.equal(data.preflight.valid, true)
    assert.deepEqual(data.preflight.diagnostics, [])
    assert.deepEqual(data.a2uiMessages.map(JSON.parse), [...decode(built.initial), ...decode(built.finish)])
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
})
