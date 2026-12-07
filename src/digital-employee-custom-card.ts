import { randomUUID } from 'node:crypto'

const PUBLIC_CATALOG = 'https://dingtalk.com/card/a2ui/catalogs/public/catalog.json'
const HOST_SUMMARY_ID = 'dsh-host-summary'
const HOST_CONTENT_ID = 'dsh-host-content'

export const DIGITAL_EMPLOYEE_CUSTOM_CARD_LIMITS = Object.freeze({
  summary: 160,
  messages: 8,
  components: 64,
  depth: 10,
  children: 16,
  tabs: 8,
  text: 800,
  markdown: 1400,
  chartPoints: 80,
  piePoints: 24,
  tableColumns: 8,
  tableRows: 48,
  bytes: 48 * 1024,
})
const limits = DIGITAL_EMPLOYEE_CUSTOM_CARD_LIMITS

export const DIGITAL_EMPLOYEE_CUSTOM_CARD_GUIDE = `静态复杂卡片：提交 {"summary":"概述与降级文案","messages":[{"version":"v1.0","createSurface":{"components":[{"id":"root","component":"Column","children":["title","rate"]},{"id":"title","component":"Text","text":"完成率","bold":true},{"id":"rate","component":"ProgressBar","value":82,"showLabel":true}]}}]}。
所有组件必须构成一棵以 root 为根的树：ID 只能用字母、数字、下划线、短横线，以字母开头；不得重复、循环、共享或悬空。也可把组件放在后续 {"version":"v1.0","updateComponents":{"components":[...]}} 消息中（只能添加、不能覆盖）。
布局：Column、Row {children:["组件ID",...]，可选 gap/padding/align/justify}；Card {child:"组件ID"，可选 padding}；GridLayout {children:[...],columns:2}；Tabs {tabs:[{title:"标题",child:"组件ID"}]}。可用 CardHeader {title:"标题",theme:"blue"}、Divider {axis:"horizontal"}。
文本与指标：Text {text:"数值或正文",bold:true,variant:"body"}、Markdown {content:"## 标题\\n- **重点**"}、Tag {text:"状态",theme:"green"}、ProgressBar {value:82,showLabel:true}（0–100）。
Chart {data:{type:"histogram",data:[{x:"一月",y:12},{x:"二月",y:15}]},aspectRatio:"2:1"}。也支持 lineChart / pieChart，x 可为数值或文字，y 必须是有限数值；折线/柱状点可选 type 指定系列。
Table {data:{meta:[{colKey:"name",colName:"项目",type:"text"},{colKey:"value",colName:"值",type:"text"}],data:[{name:"销售",value:12}]},zebra:true}。单元格只支持文字和数字。
仅支持上述静态公开组件与字段，不支持链接、图片、HTML、@提及、事件、动作、模板、函数、数据绑定、外部资源或自定义目录；不得传入 surfaceId、catalogId、recipient、extension 等宿主字段。Markdown 限基础排版，不含链接、图片、引用标记、HTML/实体或反斜线。上限：${limits.summary} 字摘要、${limits.messages} 条消息、${limits.components} 个组件、${limits.depth} 层、${limits.bytes / 1024} KiB。`

export interface BuiltDigitalEmployeeCustomCard {
  summary: string
  initial: string
  finish: string
  annotations: string
}

type Check<T = unknown> = (value: unknown, path: string) => T
type Fields = Readonly<Record<string, Check>>
type Dict = Record<string, unknown>

function fail(path: string, reason: string): never {
  // Don't echo arbitrary values or keys from a model payload into replies or logs.
  throw new Error(`invalid_custom_card at ${path}: ${reason}`)
}

function record(value: unknown, path: string, limit: number): Dict {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(path, 'expected a JSON object')
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) fail(path, 'expected a plain JSON object')
  const keys = Reflect.ownKeys(value)
  if (keys.length > limit) fail(path, 'too many fields')
  const result: Dict = Object.create(null)
  for (const key of keys) {
    if (typeof key !== 'string' || key === '__proto__' || key === 'constructor' || key === 'prototype')
      fail(path, 'invalid field name')
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) fail(path, 'expected a JSON field')
    result[key] = descriptor.value
  }
  return result
}

function shape(required: Fields, optional: Fields = {}): Check<Dict> {
  const requiredKeys = Object.keys(required)
  return (value, path) => {
    const source = record(value, path, requiredKeys.length + Object.keys(optional).length)
    const result: Dict = Object.create(null)
    for (const key of Object.keys(source)) {
      const check = Object.hasOwn(required, key)
        ? required[key]
        : Object.hasOwn(optional, key)
          ? optional[key]
          : undefined
      if (!check) fail(path, 'unknown field')
      result[key] = check(source[key], `${path}.${key}`)
    }
    for (const key of requiredKeys) if (!Object.hasOwn(result, key)) fail(`${path}.${key}`, 'required field')
    return result
  }
}

function list<T>(item: Check<T>, min: number, max: number): Check<T[]> {
  return (value, path) => {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) fail(path, 'expected a JSON array')
    const length = value.length
    if (length < min || length > max || Reflect.ownKeys(value).length !== length + 1)
      fail(path, `expected a dense array of ${min}–${max} items`)
    const result: T[] = []
    for (let index = 0; index < length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value'))
        fail(`${path}[${index}]`, 'expected a JSON item')
      result.push(item(descriptor.value, `${path}[${index}]`))
    }
    return result
  }
}

function enumeration<const T extends readonly string[]>(...values: T): Check<T[number]> {
  return (value, path) => {
    if (typeof value !== 'string' || !values.includes(value)) fail(path, `expected ${values.join(' | ')}`)
    return value
  }
}

function number(min: number, max: number, integer = false): Check<number> {
  return (value, path) => {
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < min ||
      value > max ||
      (integer && !Number.isInteger(value))
    )
      fail(path, `expected a ${integer ? 'whole number' : 'number'} in ${min}–${max}`)
    return value
  }
}

const bool: Check<boolean> = (value, path) => {
  if (typeof value !== 'boolean') fail(path, 'expected a boolean')
  return value
}

function literal(max: number, mode: 'single' | 'multiline' | 'markdown' = 'single'): Check<string> {
  return (value, path) => {
    if (typeof value !== 'string' || value.length > max || !value.trim())
      fail(path, `expected text up to ${max} characters`)
    const normalized = value.normalize('NFKC')
    const controls = mode === 'single' ? /[\u0000-\u001f]/u : /[\u0000-\u0009\u000b-\u001f]/u
    if (
      controls.test(normalized) ||
      /[\u007f-\u009f\u2028\u2029\p{Bidi_Control}\p{Surrogate}]/u.test(normalized) ||
      /[<>]|&(?:#|[a-z][a-z0-9]*;)|\$\{|\{\{|\}\}|\]\s*[([]|\b[a-z][a-z\d+.-]*:\/|(?:https?|data|javascript|vbscript|file|dingtalk|mailto)\s*:|\/\/|\bwww\.|\b[a-z\d-]+(?:\.[a-z\d-]+)*\.[a-z]{2,63}\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}/iu.test(
        normalized,
      ) ||
      (mode === 'markdown' && /[\[\]\\&]/u.test(normalized))
    )
      fail(path, 'unsafe literal markup, links, or control characters')
    return value
  }
}

const summaryText = literal(limits.summary)
const shortText = literal(120)
const plainText = literal(limits.text, 'multiline')
const markdown = literal(limits.markdown, 'markdown')
const id: Check<string> = (value, path) => {
  if (typeof value !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/u.test(value) || value.startsWith('dsh-host-'))
    fail(path, 'invalid or reserved component ID')
  return value
}
const color: Check<string> = (value, path) => {
  if (typeof value !== 'string' || !/^#[a-fA-F0-9]{6}$/u.test(value)) fail(path, 'expected an RGB hex color')
  return value
}
const metric = number(-Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER)
const spacing = number(0, 64)
const maxLine = number(1, 12, true)
const children = list(id, 1, limits.children)
const colorStyle = {
  backgroundColor: color,
  borderColor: color,
  borderWidth: number(0, 8),
  cornerRadius: spacing,
  padding: spacing,
}
const flexStyle = {
  ...colorStyle,
  gap: spacing,
  align: enumeration('start', 'center', 'end', 'stretch'),
  justify: enumeration('start', 'center', 'end', 'spaceAround', 'spaceBetween', 'spaceEvenly'),
}
const commonStyle = { weight: number(0, 12), visible: bool }

const chartData: Check = (value, path) => {
  const data = shape({
    type: enumeration('histogram', 'lineChart', 'pieChart'),
    data: list(
      shape({ x: (x, p) => (typeof x === 'number' ? metric(x, p) : shortText(x, p)), y: metric }, { type: shortText }),
      1,
      limits.chartPoints,
    ),
  })(value, path)
  const points = data.data as Array<{ x: string | number; y: number; type?: string }>
  if (data.type === 'pieChart') {
    if (
      points.length > limits.piePoints ||
      points.some((point) => point.y < 0 || point.type !== undefined) ||
      !points.some((point) => point.y > 0)
    )
      fail(path, 'pie requires at most 24 nonnegative points, no series, and a positive total')
  }
  const seen = new Set<string>()
  for (const { x, type } of points) {
    const point = JSON.stringify([x, type ?? null])
    if (seen.has(point)) fail(path, 'duplicate category in the same series')
    seen.add(point)
  }
  return data
}

const columnKey: Check<string> = (value, path) => {
  if (
    typeof value !== 'string' ||
    !/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/u.test(value) ||
    ['constructor', 'prototype', 'toJSON'].includes(value)
  )
    fail(path, 'invalid table column key')
  return value
}
const tableData: Check = (value, path) => {
  const data = record(value, path, 2)
  if (!Object.hasOwn(data, 'meta') || !Object.hasOwn(data, 'data')) fail(path, 'expected meta and data')
  const meta = list(
    shape({ colKey: columnKey, colName: shortText, type: enumeration('text', 'STRING', 'string') }),
    1,
    limits.tableColumns,
  )(data.meta, `${path}.meta`)
  const columns = new Set(meta.map((col) => col.colKey as string))
  if (columns.size !== meta.length) fail(`${path}.meta`, 'duplicate table column')
  const rows = list(
    (row, p) => {
      const source = record(row, p, columns.size)
      for (const key of Object.keys(source)) {
        if (!columns.has(key)) fail(p, 'unknown table column')
        const cell = source[key]
        source[key] = typeof cell === 'number' ? metric(cell, p) : cell === '' ? cell : shortText(cell, p)
      }
      return source
    },
    0,
    limits.tableRows,
  )(data.data, `${path}.data`)
  return { meta, data: rows }
}

// Explicit per-component fields from `dws aicard explain`. Dynamic slots accept literals only.
function component(name: string, required: Fields, optional: Fields = {}, common: Fields = commonStyle) {
  return shape({ id, component: enumeration(name), ...required }, { ...common, ...optional })
}
const componentSchemas = {
  Column: component('Column', { children }, flexStyle),
  Row: component('Row', { children }, flexStyle),
  Card: component('Card', { child: id }, colorStyle),
  GridLayout: component(
    'GridLayout',
    { children },
    { columns: number(1, 6, true), columnGap: spacing, rowGap: spacing, itemHeight: number(1, 320) },
  ),
  Tabs: component('Tabs', { tabs: list(shape({ title: shortText, child: id }), 1, limits.tabs) }),
  CardHeader: component(
    'CardHeader',
    { title: shortText },
    {
      trailing: id,
      theme: enumeration('blue', 'red', 'orange', 'green', 'pink', 'purple', 'yellow', 'water', 'olive'),
    },
    { visible: bool },
  ),
  Divider: component(
    'Divider',
    {},
    { axis: enumeration('horizontal', 'vertical'), borderColor: color, borderWidth: number(0, 8) },
  ),
  Text: component(
    'Text',
    { text: plainText },
    {
      bold: bool,
      italic: bool,
      strikeThrough: bool,
      maxLine,
      variant: enumeration('body', 'caption'),
      sizeToken: enumeration(
        'common_supertitle_text_style__font_size',
        'common_h1_text_style__font_size',
        'common_h2_text_style__font_size',
        'common_h3_text_style__font_size',
        'common_body_text_style__font_size',
        'common_description_text_style__font_size',
        'common_footnote_text_style__font_size',
      ),
      customLightColor: color,
      customDarkColor: color,
    },
  ),
  Markdown: component('Markdown', { content: markdown }),
  Tag: component(
    'Tag',
    { text: shortText },
    {
      theme: enumeration('black', 'blue', 'gray', 'green', 'orange', 'red'),
      variant: enumeration('filled', 'hollow'),
      maxWidth: number(1, 600),
    },
  ),
  ProgressBar: component(
    'ProgressBar',
    { value: number(0, 100) },
    {
      labelPosition: enumeration('start', 'inside', 'end'),
      rounded: bool,
      showLabel: bool,
      size: enumeration('medium', 'small'),
      variant: enumeration('bar', 'block'),
      customLightColor: color,
      customDarkColor: color,
    },
  ),
  Chart: component(
    'Chart',
    { data: chartData },
    { height: number(40, 640), aspectRatio: enumeration('1:1', '2:1', '4:3', '16:9'), fallbackMarkdown: markdown },
  ),
  Table: component(
    'Table',
    { data: tableData },
    {
      cellPadding: spacing,
      maxLine,
      pageIndex: number(0, limits.tableRows - 1, true),
      pageSize: number(1, limits.tableRows, true),
      pagination: bool,
      scrollAreaWidth: number(1, 1200),
      zebra: bool,
      fallbackMarkdown: markdown,
    },
  ),
} satisfies Record<string, Check<Dict>>

type StaticComponent = Dict & { id: string; component: keyof typeof componentSchemas }
const checkComponent: Check<StaticComponent> = (value, path) => {
  const raw = record(value, path, 18)
  const kind = raw.component
  if (typeof kind !== 'string' || !Object.hasOwn(componentSchemas, kind))
    fail(`${path}.component`, 'unsupported component')
  const result = componentSchemas[kind as keyof typeof componentSchemas](raw, path) as StaticComponent
  if (result.component === 'Chart' && result.height !== undefined && result.aspectRatio !== undefined)
    fail(path, 'chart height and aspectRatio are mutually exclusive')
  return result
}
const checkVersion = enumeration('v1.0')
function validateInput(input: unknown) {
  const components: StaticComponent[] = []
  let bytes = 0
  const collectComponent: Check<StaticComponent> = (value, path) => {
    if (components.length >= limits.components) fail(path, 'too many components')
    const result = checkComponent(value, path)
    // Charge the actual JSON representation, including escape sequences and Unicode byte length.
    bytes += Buffer.byteLength(JSON.stringify(result), 'utf8')
    if (bytes > limits.bytes) fail(path, 'serialized card is too large')
    components.push(result)
    return result
  }
  const checkCreate = shape({
    version: checkVersion,
    createSurface: shape({}, { components: list(collectComponent, 0, limits.components) }),
  })
  const checkUpdate = shape({
    version: checkVersion,
    updateComponents: shape({ components: list(collectComponent, 1, limits.components) }),
  })
  const checkInput = shape({
    summary: summaryText,
    messages: list(
      (value, path) => (path === '$.messages[0]' ? checkCreate(value, path) : checkUpdate(value, path)),
      1,
      limits.messages,
    ),
  })
  const valid = checkInput(input, '$')
  return { summary: (valid.summary as string).trim(), components }
}

function references(component: StaticComponent): string[] {
  switch (component.component) {
    case 'Card':
      return [component.child as string]
    case 'GridLayout':
    case 'Column':
    case 'Row':
      return component.children as string[]
    case 'Tabs':
      return (component.tabs as Array<{ child: string }>).map(({ child }) => child)
    case 'CardHeader':
      return component.trailing === undefined ? [] : [component.trailing as string]
    default:
      return []
  }
}

function validateTree(components: StaticComponent[]): StaticComponent {
  const byId = new Map<string, StaticComponent>()
  for (const node of components) {
    if (byId.has(node.id)) fail('$.messages', 'duplicate component ID')
    byId.set(node.id, node)
  }
  const root = byId.get('root')
  if (!root) fail('$.messages', 'missing root component')
  const parents = new Set<string>(['root'])
  const visit = (node: StaticComponent, depth: number) => {
    if (depth > limits.depth) fail('$.messages', 'component tree is too deep')
    for (const target of references(node)) {
      const child = byId.get(target)
      if (!child) fail('$.messages', 'unknown child component')
      if (parents.has(target)) fail('$.messages', 'cycle, repeated child, or multiple parents')
      parents.add(target)
      visit(child, depth + 1)
    }
  }
  visit(root, 1)
  if (parents.size !== components.length) fail('$.messages', 'unreachable component')
  return root
}

function content(...messages: object[]): string {
  return JSON.stringify(messages.map((message) => JSON.stringify(message)))
}

/** Validate model-authored definitions, then emit a fresh static snapshot and a trusted FINISH update. */
export function buildDigitalEmployeeCustomCard(input: unknown): BuiltDigitalEmployeeCustomCard {
  const { summary, components } = validateInput(input)
  const root = validateTree(components)
  // The model never supplies transport/control IDs or artifact annotation fields.
  const surfaceId = `dsh-custom-${randomUUID()}`
  const summaryComponent = { id: HOST_SUMMARY_ID, component: 'Text', text: summary }
  if (root.component === 'Column' && root.visible !== false)
    root.children = [...(root.children as string[]), HOST_SUMMARY_ID]
  else {
    root.id = HOST_CONTENT_ID
    components.unshift({ id: 'root', component: 'Column', children: [HOST_CONTENT_ID, HOST_SUMMARY_ID] })
  }
  const initial = content({
    version: 'v1.0',
    createSurface: {
      surfaceId,
      catalogId: PUBLIC_CATALOG,
      dataModel: {},
      components: [...components, summaryComponent],
    },
  })
  if (Buffer.byteLength(initial, 'utf8') > limits.bytes) fail('$.messages', 'serialized card is too large')
  const finish = content({ version: 'v1.0', updateComponents: { surfaceId, components: [summaryComponent] } })
  return {
    summary,
    initial,
    finish,
    annotations: JSON.stringify([{ surfaceId, componentId: HOST_SUMMARY_ID, type: 'artifact' }]),
  }
}
