// Post-processes the declarations that `vue-tsc --emitDeclarationOnly` writes
// into dist/. The source is compiled with `moduleResolution: bundler`, so the
// emitted .d.ts files keep extensionless and directory specifiers that
// TypeScript cannot follow under `node16`/`nodenext`, plus CSS side-effect
// imports that point at files the package does not ship.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist')

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })

const unresolved = []

const withExtension = (file, spec) => {
  if (!spec.startsWith('./') && !spec.startsWith('../')) return spec
  if (/\.(c|m)?js$/.test(spec)) return spec
  const target = resolve(dirname(file), spec)
  if (existsSync(`${target}.d.ts`)) return `${spec}.js`
  if (existsSync(join(target, 'index.d.ts'))) return `${spec.replace(/\/$/, '')}/index.js`
  unresolved.push(`${file.slice(dist.length + 1)}: ${spec}`)
  return spec
}

for (const file of walk(dist).filter((f) => f.endsWith('.d.ts'))) {
  const source = readFileSync(file, 'utf8')
  const fixed = source
    .replace(/^import\s+(['"])[^'"\n]+\.css\1;?[ \t]*\r?\n/gm, '')
    .replace(
      /(\bfrom\s*|\bimport\s*\(\s*|^import\s+)(['"])([^'"\n]+)\2/gm,
      (_, lead, quote, spec) => `${lead}${quote}${withExtension(file, spec)}${quote}`,
    )
  if (fixed !== source) writeFileSync(file, fixed)
}

// The package is `type: module`, so every .d.ts is read as ESM. A `require()`
// consumer under node16/nodenext needs a CommonJS declaration entry; these
// shims re-export the ESM declarations of each entry point.
for (const entry of ['index', 'components/fields/wysiwyg/quill/index', 'components/fields/wysiwyg/tinymce/index']) {
  writeFileSync(join(dist, `${entry}.d.cts`), "export * from './index.js';\n")
}

if (unresolved.length) {
  console.error(`fix-dts: cannot resolve ${unresolved.length} specifier(s):\n  ${unresolved.join('\n  ')}`)
  process.exit(1)
}
