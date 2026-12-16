import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { parsers } from 'prettier/plugins/yaml'

const exactVersion = /^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/
const scopes = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies',
]
const registry = 'https://registry.npmjs.org'

function verifyNpm(manifest, lock, file) {
  assert.equal(lock.lockfileVersion, 3, file + ': expected a v3 package lock')
  assert.equal(
    lock.packages[''].name,
    manifest.name,
    file + ': lock belongs to another package',
  )
  for (const scope of scopes) {
    const direct = manifest[scope] ?? {}
    assert.deepEqual(
      lock.packages[''][scope] ?? {},
      direct,
      file + ': mismatched ' + scope,
    )
    for (const [name, version] of Object.entries(direct)) {
      assert.match(
        version,
        exactVersion,
        file + ': pin ' + name + ' to an exact npm version',
      )
      assert.equal(
        lock.packages['node_modules/' + name]?.version,
        version,
        file + ': locked version of ' + name + ' differs',
      )
    }
  }
  for (const [path, entry] of Object.entries(lock.packages)) {
    if (path === '') continue
    const context = file + ': ' + path
    assert.match(
      entry.version,
      exactVersion,
      context + ' lacks an exact version',
    )
    const url = new URL(entry.resolved)
    assert.equal(
      url.origin,
      registry,
      context + ' must resolve from the npm registry',
    )
    assert.ok(
      !url.username &&
        !url.password &&
        !url.search &&
        !url.hash &&
        url.pathname.endsWith('.tgz'),
      context + ' must resolve to an unadorned npm tarball URL',
    )
    assert.match(
      entry.integrity,
      /^sha512-[A-Za-z0-9+/]{86}==$/,
      context + ' lacks SHA-512 integrity',
    )
  }
}

async function validateWorkflow(source, file) {
  const ast = await parsers.yaml.parse(source)
  function visit(node) {
    if (node.type === 'mappingItem' || node.type === 'flowMappingItem') {
      const [key, value] = node.children.map((entry) => entry.children?.[0])
      if (key?.value === 'uses') {
        const ref = value?.value
        assert.ok(
          typeof ref === 'string' &&
            (/^\.\/[\w./-]+$/.test(ref) ||
              /^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/i.test(ref) ||
              /^docker:\/\/[^\s@]+@sha256:[0-9a-f]{64}$/i.test(ref)),
          file + ': external uses must name a full commit SHA or image digest',
        )
      }
      if (key?.value === 'run') {
        assert.doesNotMatch(
          value?.value ?? '',
          /(?:^|[\s;&|])(?:npx\b|npm\s+exec\b)/,
          file + ': invoke the local locked CLI, not npx or npm exec',
        )
      }
    }
    for (const child of node.children ?? []) visit(child)
  }
  visit(ast)
}

const tracked = execFileSync('git', ['ls-files', '-z'], {
  encoding: 'utf8',
}).split('\0')
const json = (path) => JSON.parse(readFileSync(path, 'utf8'))

test('TOOLCHAIN-4 every tracked npm package uses exact pins and a verified-resolution lock', () => {
  const manifests = tracked.filter((path) => /(^|\/)package\.json$/.test(path))
  assert.ok(manifests.includes('package.json'))
  assert.ok(manifests.includes('tools/pages-publish/package.json'))
  for (const path of manifests) {
    const lock = join(dirname(path), 'package-lock.json')
    assert.ok(tracked.includes(lock), path + ': missing committed package lock')
    verifyNpm(json(path), json(lock), path)
  }
})

test('TOOLCHAIN-4 catches manifest and lock edits that could drift together', () => {
  const manifest = json('tools/pages-publish/package.json')
  const lock = json('tools/pages-publish/package-lock.json')
  verifyNpm(manifest, lock, 'release')
  for (const spec of [
    '^4.1.2',
    '4',
    'latest',
    '*',
    'git+https://example.test/repo',
  ]) {
    const badManifest = structuredClone(manifest)
    const badLock = structuredClone(lock)
    badManifest.dependencies.wrangler = spec
    badLock.packages[''].dependencies.wrangler = spec
    assert.throws(
      () => verifyNpm(badManifest, badLock, 'release'),
      /exact npm version/,
    )
  }
  for (const [field, value] of [
    ['resolved', 'https://example.test/wrangler.tgz'],
    ['integrity', ''],
  ]) {
    const bad = structuredClone(lock)
    bad.packages['node_modules/wrangler'][field] = value
    assert.throws(
      () => verifyNpm(manifest, bad, 'release'),
      /npm registry|SHA-512 integrity/,
    )
  }
  const bad = structuredClone(lock)
  bad.packages['node_modules/wrangler'].version = '0.0.0'
  assert.throws(() => verifyNpm(manifest, bad, 'release'), /locked version/)
})

test('TOOLCHAIN-5 checked-in workflows pin Actions and run locally installed CLIs', async () => {
  const workflows = tracked.filter((path) =>
    /^\.github\/workflows\/[^/]+\.ya?ml$/.test(path),
  )
  assert.ok(workflows.includes('.github/workflows/release.yml'))
  for (const path of workflows)
    await validateWorkflow(readFileSync(path, 'utf8'), path)
})

test('TOOLCHAIN-5 rejects floating actions, reusable workflows, containers and remote CLI resolution', async () => {
  const ref = 'a'.repeat(40)
  const jobs = (uses) => 'jobs:\n  a:\n    steps:\n      - uses: ' + uses + '\n'
  await validateWorkflow(jobs('owner/action@' + ref + ' # v1'), 'fixture')
  await validateWorkflow(jobs('./.github/actions/local'), 'fixture')
  await validateWorkflow(
    jobs('docker://example.test/image@sha256:' + 'b'.repeat(64)),
    'fixture',
  )
  for (const source of [
    jobs('owner/action@v1'),
    jobs('docker://example.test/image:latest'),
    'jobs: {a: {uses: "owner/repo/.github/workflows/demo.yml@main"}}\n',
    'jobs:\n  a:\n    steps:\n      - run: |\n          echo hello\n          npx --yes wrangler@4 pages deploy site\n',
    'jobs:\n  a:\n    steps:\n      - run: npm exec --package=wrangler -- wrangler --version\n',
  ])
    await assert.rejects(
      validateWorkflow(source, 'fixture'),
      /full commit SHA|local locked CLI/,
    )
})
test('TOOLCHAIN-4 Renovate proposes exact npm updates while release tooling stays manual', () => {
  const { automerge, packageRules } = json('renovate.json')
  assert.equal(automerge, false)
  assert.ok(
    packageRules.some(
      (rule) =>
        rule.matchManagers?.includes('npm') &&
        rule.rangeStrategy === 'pin' &&
        !rule.matchFileNames,
    ),
  )
  assert.ok(
    packageRules.some(
      (rule) =>
        rule.matchFileNames?.includes('tools/pages-publish/package.json') &&
        rule.addLabels?.includes('no-automerge'),
    ),
  )
})
