import assert from 'node:assert/strict'
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import {
  buildDigitalEmployeePresetChart,
  DIGITAL_EMPLOYEE_CHART_PRESET_LIMITS,
  explainDigitalEmployeeChartPreset,
  listDigitalEmployeeChartPresets,
} from '../lib/digital-employee-chart-presets.js'

const preset = {
  alias: 'gauge.fixture',
  family: 'measure',
  id: 'G44',
  rendererVerified: false,
  seriesTypes: ['gauge'],
  sourceSha256: 'a'.repeat(64),
  useWhen: 'Compare one metric to a goal',
}
const input = {
  preset: preset.alias,
  title: '<a atId="all">Fixture</a> [example](https://example.invalid)',
  data: { kind: 'measure', max: 10, min: 0, name: 'Score', value: 5 },
}
const fakeDws = String.raw`
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const path = require('node:path');
  const [log, behavior, presetJson, ...args] = process.argv.slice(1);
  const preset = JSON.parse(presetJson);
  const config = process.env.DWS_CONFIG_DIR;
  const op = args[2];
  const payload = fs.readFileSync(0, 'utf8');
  fs.appendFileSync(log, JSON.stringify({args, payload, config}) + '\n');
  assert.equal(process.env.DWS_NO_UPDATE_CHECK, '1');
  assert.equal(path.basename(config), 'config');
  if (process.platform !== 'win32') assert.equal(fs.statSync(path.dirname(config)).mode & 0o777, 0o700);
  assert.deepEqual(args.slice(0, 2), ['aicard', 'chart']);
  assert.deepEqual(args.slice(-2), ['--format', 'json']);
  fs.mkdirSync(config, {recursive: true});
  fs.writeFileSync(path.join(config, 'fake-state'), 'temporary');
  const ok = data => console.log(JSON.stringify({ok: true, outcome: 'success', data}));
  const specData = {kind:'measure', min:0, max:10, name:'Score', value:5};
  if (op === 'list') {
    if (behavior === 'stdoutSize') process.stdout.write('x'.repeat(1024 * 1024));
    else if (behavior === 'badList') ok({presets:[preset, {...preset, alias:'GAUGE.FIXTURE'}]});
    else ok({presets:[preset, {...preset, id:'G73', alias:'gauge.future'}], rendererVerified: false});
  } else if (op === 'explain') {
    assert.equal(payload, '');
    if (behavior === 'badExplain') ok({preset, specVersion: '1.0', chartSpecExample:{presetId:'G99'}});
    else ok({preset, specVersion:'1.0', chartSpecExample:{presetId:preset.id, specVersion:'1.0', title:'Example', data:specData}});
  } else if (op === 'build') {
    assert.deepEqual(args.slice(3, 6), ['--file', '-', '--out']);
    const [cardPath] = args.slice(6);
    assert.equal(path.dirname(cardPath), path.dirname(config));
    const artifactPath = cardPath + '.artifact.json';
    const spec = JSON.parse(payload);
    assert.deepEqual(Object.keys(spec).sort(), ['data','presetId','specVersion','title']);
    assert.equal(spec.presetId, preset.id);
    assert.equal(spec.specVersion, '1.0');
    if (behavior === 'hang') setInterval(() => {}, 500);
    else if (behavior === 'failure') {
      fs.writeFileSync(cardPath, 'partial write: ' + spec.title);
      console.error('private error: ' + spec.title);
      process.exitCode = 3;
    } else {
      const surfaceId = 'chart-' + '1'.repeat(32);
      const summary = spec.title + ': Score (5)';
      const chart = {series:[{type:'gauge', data:[{name:'Score',value:5}]}]};
      if (behavior === 'payloadSize') chart.title = {text: '图'.repeat(45 * 1024)};
      const initial = [{version:'v1.0', createSurface:{surfaceId,
        catalogId:'https://dingtalk.com/card/a2ui/catalogs/public/catalog.json',
        components:[{id:'root', component:'Column', children:['chart','summary']},
          {id:'chart', component:'Chart', data:{path:'/chart'}, fallbackMarkdown:summary.replace('(5)', '\\(5\\)'), height:480},
          {id:'summary', component:'Text', text:{path:'/summary'}, maxLine:8}],
        dataModel:{chart,summary}}}];
      const finish = [{version:'v1.0', updateDataModel:{surfaceId:behavior === 'badFinish' ? 'other-card' : surfaceId, path:'/summary', value:summary}}];
      const annotation = [{surfaceId, componentId:'summary', type:'artifact'}];
      if (behavior === 'badComponent') initial[0].createSurface.components[1].action = {name:'click'};
      const content = messages => JSON.stringify(messages.map(message => JSON.stringify(message)));
      const artifact = {specVersion:'1.0', presetId:preset.id, presetAlias:preset.alias, summary, surfaceId,
        createMessages:initial, finishMessages:finish, finishAnnotations:annotation,
        createContent:behavior === 'badContent' ? '[]' : content(initial), finishContent:content(finish)};
      fs.writeFileSync(cardPath, JSON.stringify(initial));
      if (behavior === 'symlink') fs.symlinkSync(log, artifactPath, 'file');
      else fs.writeFileSync(artifactPath, behavior === 'fileSize' ? ' '.repeat(2 * 1024 * 1024) : JSON.stringify(artifact));
      ok({artifactPath:behavior === 'otherPath' ? log : artifactPath, cardPath, surfaceId, summary,
        presetId:preset.id,presetAlias:preset.alias,written:true,sent:behavior === 'sent',
        preflight:{valid:true,chartValidation:{valid:true,status:'valid'}}});
    }
  } else assert.fail('must only run offline chart commands');
`

async function fixture(t, behavior = 'ok') {
  const dir = await mkdtemp(join(tmpdir(), 'preset-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const log = join(dir, 'calls.ndjson')
  await writeFile(log, '')
  return {
    options: {
      dwsCommand: process.execPath,
      dwsArgsPrefix: ['-e', fakeDws, '--', log, behavior, JSON.stringify(preset)],
    },
    calls: async () => (await readFile(log, 'utf8')).trim().split('\n').filter(Boolean).map(JSON.parse),
  }
}

async function assertCleaned(f) {
  const calls = await f.calls()
  assert(calls.length > 0)
  for (const call of calls) await assert.rejects(access(dirname(call.config)), { code: 'ENOENT' })
  return calls
}

function decode(content) {
  const result = JSON.parse(content)
  assert(result.every((message) => typeof message === 'string'))
  return result.map((message) => JSON.parse(message))
}

test('discovers installed preset IDs and explains the actual CLI example by alias', async (t) => {
  const f = await fixture(t)
  const found = await listDigitalEmployeeChartPresets(f.options)
  assert.deepEqual(
    found.map(({ id, alias }) => [id, alias]),
    [
      [preset.id, preset.alias],
      ['G73', 'gauge.future'],
    ],
  )
  const explained = await explainDigitalEmployeeChartPreset(preset.alias, f.options)
  assert.deepEqual(explained.preset, preset)
  assert.deepEqual(explained.chartSpecExample, {
    specVersion: '1.0',
    presetId: preset.id,
    title: 'Example',
    data: input.data,
  })
  const [list, explain] = await assertCleaned(f)
  assert.deepEqual(list.args, ['aicard', 'chart', 'list', '--format', 'json'])
  assert.deepEqual(explain.args, ['aicard', 'chart', 'explain', preset.alias, '--format', 'json'])
  assert.notEqual(list.config, explain.config)
})

test('builds a bounded, dispatch-ready card offline and removes the private workspace', async (t) => {
  const f = await fixture(t)
  const result = await buildDigitalEmployeePresetChart(input, f.options)
  const [{ createSurface }] = decode(result.initial)
  assert.deepEqual(
    createSurface.dataModel.chart.series.map(({ type }) => type),
    ['gauge'],
  )
  assert(!createSurface.components[1].fallbackMarkdown.includes(input.title))
  assert(createSurface.dataModel.summary.includes(input.title))
  assert.deepEqual(decode(result.finish), [
    {
      version: 'v1.0',
      updateDataModel: { surfaceId: createSurface.surfaceId, path: '/summary', value: createSurface.dataModel.summary },
    },
  ])
  assert.deepEqual(JSON.parse(result.annotations), [
    { surfaceId: createSurface.surfaceId, componentId: 'summary', type: 'artifact' },
  ])
  const [explain, build] = await assertCleaned(f)
  assert.deepEqual(explain.args, ['aicard', 'chart', 'explain', preset.alias, '--format', 'json'])
  assert.deepEqual(build.args.slice(0, 6), ['aicard', 'chart', 'build', '--file', '-', '--out'])
  assert(!build.args.some((arg) => arg.includes(input.title)))
  assert.deepEqual(JSON.parse(build.payload), {
    specVersion: '1.0',
    presetId: preset.id,
    title: input.title,
    data: input.data,
  })
  assert.equal(explain.config, build.config)
})

test('rejects flag operands, non-JSON data, and oversized UTF-8 facts before spawning', async (t) => {
  const f = await fixture(t)
  let getterCalled = false
  const getter = {
    ...input.data,
    get extra() {
      getterCalled = true
    },
  }
  const cyclic = { ...input.data }
  cyclic.self = cyclic
  for (const bad of [
    { ...input, profile: 'other:account' },
    { ...input, preset: '--help' },
    { ...input, data: { ...input.data, value: Infinity } },
    { ...input, data: cyclic },
    { ...input, data: getter },
    { ...input, data: JSON.parse('{"kind":"measure","__proto__":{}}') },
    { ...input, title: 'newline\ncontrol' },
    { ...input, data: { ...input.data, name: '字'.repeat(DIGITAL_EMPLOYEE_CHART_PRESET_LIMITS.specBytes / 2) } },
  ])
    await assert.rejects(buildDigitalEmployeePresetChart(bad, f.options), /chart_preset_(input|data|spec_too_large)/)
  assert(!getterCalled)
  await assert.rejects(explainDigitalEmployeeChartPreset('--help', f.options), /invalid_chart_preset_selector/)
  assert.deepEqual(await f.calls(), [])
})

test('rejects bad registry envelopes and caps stdout, cleaning both paths', async (t) => {
  for (const [behavior, expected] of [
    ['badList', /invalid_chart_preset_dws_result/],
    ['stdoutSize', /chart_preset_dws_output_too_large/],
  ]) {
    const f = await fixture(t, behavior)
    await assert.rejects(listDigitalEmployeeChartPresets(f.options), expected)
    await assertCleaned(f)
  }
  const f = await fixture(t, 'badExplain')
  await assert.rejects(explainDigitalEmployeeChartPreset(preset.alias, f.options), /invalid_chart_preset_dws_result/)
  await assertCleaned(f)
})

test('rejects unsafe or oversized artifacts, and removes partial files after build errors', async (t) => {
  const invalid = /invalid_chart_preset_dws_result/
  for (const [behavior, expected] of [
    ['fileSize', invalid],
    ['otherPath', invalid],
    ['badFinish', invalid],
    ['badComponent', invalid],
    ['badContent', invalid],
    ['sent', invalid],
    ['payloadSize', /chart_preset_payload_too_large/],
    ['failure', /^Error: chart_preset_build_failed$/],
    ...(process.platform === 'win32' ? [] : [['symlink', invalid]]),
  ]) {
    const f = await fixture(t, behavior)
    await assert.rejects(buildDigitalEmployeePresetChart(input, f.options), expected, behavior)
    assert.equal((await assertCleaned(f)).length, 2)
  }
})

test('aborts a live offline build and removes its private workspace before returning', async (t) => {
  const f = await fixture(t, 'hang')
  const controller = new AbortController()
  const aborter = setInterval(async () => {
    if ((await f.calls()).length >= 2) controller.abort()
  }, 25)
  const deadline = setTimeout(() => controller.abort(), 4_000)
  try {
    await assert.rejects(
      buildDigitalEmployeePresetChart(input, { ...f.options, signal: controller.signal }),
      /chart_preset_aborted/,
    )
    assert.equal((await assertCleaned(f)).length, 2)
  } finally {
    clearInterval(aborter)
    clearTimeout(deadline)
  }
})
