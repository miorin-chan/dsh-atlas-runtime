import assert from 'node:assert/strict'
import { readFile, realpath, stat } from 'node:fs/promises'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const root = new URL('../', import.meta.url)
const members = [
  { id: 'dsh-byo-service-hosts', enabled: false },
  { id: 'dsh-acp-agents', enabled: false },
] as const
const locales = ['de', 'en', 'es', 'fr', 'ja', 'pt', 'ru', 'zh'] as const

const read = (path: string) => readFile(new URL(path, root), 'utf8')

interface TopLevelRowSummary {
  id: string
  name: string
  disabled?: boolean
  hasConfig: boolean
  blockText: string
}

function parseTopLevelInsertRows(patch: string): TopLevelRowSummary[] {
  const rows: TopLevelRowSummary[] = []
  let current: { id: string; name: string; disabled?: boolean; hasConfig: boolean; lines: string[] } | undefined
  let sawInsert = false

  for (const rawLine of patch.split(/\r?\n/u)) {
    const trimmed = rawLine.trim()
    if (trimmed === '' || trimmed.startsWith('#')) continue
    if (trimmed === '- insert:') {
      sawInsert = true
      continue
    }
    const rowStart = /^ {4}- id:\s*(.+)$/u.exec(rawLine)
    if (rowStart) {
      if (current !== undefined) {
        rows.push({
          id: current.id,
          name: current.name,
          ...(current.disabled === undefined ? {} : { disabled: current.disabled }),
          hasConfig: current.hasConfig,
          blockText: current.lines.join('\n'),
        })
      }
      current = {
        id: rowStart[1]!.trim().replace(/^['"]|['"]$/gu, ''),
        name: '',
        hasConfig: false,
        lines: [rawLine],
      }
      continue
    }
    if (current === undefined) continue
    current.lines.push(rawLine)
    const nameMatch = /^ {6}name:\s*(.+)$/u.exec(rawLine)
    if (nameMatch) {
      current.name = nameMatch[1]!.trim().replace(/^['"]|['"]$/gu, '')
      continue
    }
    const disabledMatch = /^ {6}disabled:\s*(true|false)$/u.exec(rawLine)
    if (disabledMatch) {
      current.disabled = disabledMatch[1] === 'true'
      continue
    }
    if (/^ {6}config:\s*$/u.test(rawLine)) {
      current.hasConfig = true
    }
  }
  assert.equal(sawInsert, true, 'cordis.patch.yml should contain - insert:')
  if (current !== undefined) {
    rows.push({
      id: current.id,
      name: current.name,
      ...(current.disabled === undefined ? {} : { disabled: current.disabled }),
      hasConfig: current.hasConfig,
      blockText: current.lines.join('\n'),
    })
  }
  return rows
}

test('inserts both opt-in runtime member rows in order plus the aggregate runtime row', async () => {
  const manifest = JSON.parse(await read('package.json'))
  const names = members.map(({ id }) => `@miorin/${id}`)
  assert.equal(manifest.name, '@miorin/dsh-atlas-runtime')
  assert.equal(manifest.version, '0.2.0')
  assert.equal(manifest.publishConfig?.access, 'public')
  assert.equal(manifest.exports['.'], './index.js')
  assert.equal(manifest.exports['./client'], './client.js')
  assert.deepEqual(manifest.dsh.bundle, { patch: './cordis.patch.yml' })
  assert.equal(manifest.dsh.client.platform, 'web')
  assert.equal(manifest.dsh.client.immediately, true)
  assert.deepEqual(manifest.dsh.aggregate, {
    version: 1,
    runtimeRowId: 'dsh-atlas-runtime',
    plugins: names,
    defaults: Object.fromEntries(members.map(({ id, enabled }) => [`@miorin/${id}`, enabled])),
  })

  const rows = parseTopLevelInsertRows(await read(manifest.dsh.bundle.patch))
  assert.deepEqual(
    rows.map(({ id, name, disabled }) => ({ id, name, ...(disabled === undefined ? {} : { disabled }) })),
    [
      { id: 'dsh-byo-service-hosts', name: '@miorin/dsh-byo-service-hosts', disabled: true },
      { id: 'dsh-acp-agents', name: '@miorin/dsh-acp-agents', disabled: true },
      { id: 'dsh-atlas-runtime', name: '@miorin/dsh-atlas-runtime' },
    ],
  )

  const acpRow = rows.find(row => row.id === 'dsh-acp-agents')!
  assert.equal(acpRow.hasConfig, true, 'dsh-acp-agents row should preserve its config block')
  assert.match(acpRow.blockText, /profiles:/u)
  assert.match(acpRow.blockText, /id:\s*codex/u)
  assert.match(acpRow.blockText, /id:\s*claude/u)
  assert.match(acpRow.blockText, /id:\s*antigravity/u)
})

for (const { id } of members) {
  const name = `@miorin/${id}`
  test(`resolves ${name} runtime exports`, async () => {
    const pkg = JSON.parse(await read('package.json'))
    const spec = pkg.dependencies?.[name]
    const installed = await realpath(new URL(`node_modules/${name}/`, root))
    if (typeof spec === 'string' && spec.startsWith('link:')) {
      const checkout = await realpath(new URL(`../${id}/`, root))
      assert.equal(installed, checkout)
    }
    const manifest = JSON.parse(await read(`node_modules/${name}/package.json`))
    assert.equal(manifest.name, name)
    for (const entry of [name, `${name}/client`, `${name}/locale/en.json`, `${name}/icon`]) {
      assert.ok((await stat(fileURLToPath(import.meta.resolve(entry)))).isFile(), entry)
    }
  })
}

test('declares packaged localized meta.detail documents for all 8 locales', async () => {
  const manifest = JSON.parse(await read('package.json'))
  assert.ok(manifest.files.includes('docs/DETAIL.*.md'), 'docs/DETAIL.*.md should be listed in package.json files')
  for (const code of locales) {
    const data = JSON.parse(await read(`locale/${code}.json`)) as { meta?: { title?: string; detail?: string } }
    assert.equal(typeof data.meta?.title, 'string')
    assert.equal(data.meta?.detail, `docs/DETAIL.${code}.md`)
    assert.ok((await stat(fileURLToPath(new URL(data.meta.detail, root)))).isFile(), data.meta.detail)
  }
})

test('loads built index.js and client.js via ModuleLoader envelope', async () => {
  const hostMod = await import(new URL('index.js', root).href) as { name?: unknown; apply?: unknown }
  assert.equal(hostMod.name, '@miorin/dsh-atlas-runtime')
  assert.equal(typeof hostMod.apply, 'function')

  const clientCode = await read('client.js')
  let loaded: { id: string; factory: (req: (id: string) => unknown) => Record<string, unknown> } | undefined
  vm.runInNewContext(clientCode, {
    window: { __ModuleLoader__: { load(payload: typeof loaded) { loaded = payload } } },
  })
  assert.equal(loaded?.id, '@miorin/dsh-atlas-runtime')
  const mod = loaded!.factory(id => {
    if (id === 'react') {
      return {
        Fragment: Symbol('Fragment'),
        createElement: () => null,
        useEffect: () => {},
        useId: () => 'id',
        useRef: (v: unknown) => ({ current: v }),
        useState: (v: unknown) => [v, () => {}],
        useSyncExternalStore: (_sub: unknown, get: () => unknown) => get(),
      }
    }
    if (id === '@deepseek-ai/dsh-client-ui-primitives') {
      return {
        Button: () => null,
        IconChevronRightOutlineRegular: () => null,
        IconChevronsUpDownOutlineMedium: () => null,
        Modal: () => null,
        PluginArtworkSubagent: () => null,
        Switch: () => null,
        Tooltip: ({ children }: { children: unknown }) => children,
      }
    }
    throw new Error(`unexpected require: ${id}`)
  }) as { inject: readonly string[]; apply: (ctx: unknown) => void }
  assert.deepEqual([...mod.inject], ['locale', 'slots', 'remote', 'remote.pluginManager'])
  assert.equal(typeof mod.apply, 'function')
})
