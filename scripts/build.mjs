import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'
import { geraSite } from './site.mjs'

// Relative links and embedded scripts let each page run from a project
// subpath or a local folder. Each page keeps the license of its dependencies.
const read = file => readFile(file, 'utf8')
const license = await read('LICENSE')
const threeLicense = await read('node_modules/three/LICENSE')
const notices = '\n<!-- Flora Brasil (motor de vegetação: WeedsJS, de maxliebscher)\n' + license.trim() + '\n\nThree.js\n' + threeLicense.trim() + '\n-->\n'

await mkdir('dist', { recursive: true })
// O site publicado é só o Flora Brasil. As demos originais do motor WeedsJS
// (index, plants, moss...) continuam em lab/ para o desenvolvimento.
for (const [page, entry, saida] of [['brasil', 'brasil', 'index']]) {
  const html = await read('lab/' + page + '.html')
  const bundle = await build({
    configFile: false,
    build: {
      write: false,
      lib: { entry: 'lab/' + entry + '.js', formats: ['es'] }
    }
  })
  const { output } = Array.isArray(bundle) ? bundle[0] : bundle
  if (output.length !== 1 || !output[0].isEntry) throw new Error('Expected one inline module')
  const tag = '<script type="module" src="./' + entry + '.js"></script>'
  if (!html.includes(tag)) throw new Error('Missing module tag in ' + page)
  const js = output[0].code.replaceAll('</script', '<\\/script')
  const content = html.replace(tag, () => '<script type="module">' + js + '</script>')
  await writeFile('dist/' + saida + '.html', content + notices)
}

// Os sons do laboratório brasileiro ficam fora da página única, em dist/sons.
await cp('lab/sons', 'dist/sons', { recursive: true })

// Páginas estáticas para busca e IA, imagem de compartilhamento e o GIF.
await geraSite('dist')
await cp('docs/midia/og.png', 'dist/og.png')
await cp('docs/midia/flora-brasil-demo.gif', 'dist/midia/flora-brasil-demo.gif')
