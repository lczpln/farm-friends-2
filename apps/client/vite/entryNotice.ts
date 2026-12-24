import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { inlineImage } from './deployImages'
import { versionedUrl } from '../src/scenes/versionedUrl'
import { PNG } from 'pngjs'
import type { Plugin } from 'vite'
import type { AtelierFontData } from '../src/ui/atelierFont'

/** The TakenOverPanel art and type, usable before Phaser and even when Cache Storage is unavailable.
 * Embed just the fixed lines, not three full glyph atlases. The native controls keep their accessible names. */
export function entryNotice(publicDir: string, versions: Record<string, string> = {}, deploy = false) {
  const art = join(publicDir, 'assets/atelier')
  const scene = (name: string) => inlineImage(readFileSync(join(art, 'cenas', name + '.png')), deploy)
  function font(name: string) {
    const file = join(art, 'fontes', name)
    const info: AtelierFontData = JSON.parse(readFileSync(file + '.json', 'utf8'))
    const atlas = PNG.sync.read(readFileSync(file + '.png'))
    return (text: string, width = 344) => {
      const glyphs = [...text].map((letter) => info.chars[letter]!)
      const line = new PNG({ width: glyphs.reduce((n, g) => n + g.xadvance, 0) + 2, height: info.lineHeight })
      let pen = 1
      for (const g of glyphs) {
        PNG.bitblt(atlas, line, g.x, g.y, g.w, g.h, pen + g.xoffset, info.base + g.yoffset)
        pen += g.xadvance
      }
      // The panel title uses the button face tinted with the parchment's dark ink.
      if (name === 'botao') for (let i = 0; i < line.data.length; i += 4) line.data.set([48, 20, 15], i)
      return `<img width="${line.width}" height="${line.height}" style="width:${((100 * line.width) / width).toFixed(3)}%" alt="${text}" src="${inlineImage(PNG.sync.write(line), deploy)}">`
    }
  }
  const heading = font('botao'),
    label = font('rotulo'),
    caption = font('hud')
  const css = `
    .notice{width:min(94vw,356px,90vh);box-sizing:border-box;border:0;padding:6px;background:transparent url(${scene('hud-aviso')}) center/100% 100%;image-rendering:pixelated;filter:drop-shadow(0 4px 0 #30140f66)}
    .notice-body{margin:0;background:url(${scene('hud-aviso-papel')}) center/100% 100%;padding:8px 0;display:flex;flex-direction:column;align-items:center;gap:8px}
    .notice img{display:block;height:auto;max-width:98%;margin:auto}
    .notice h2,.notice p{width:100%;margin:0}
    .notice p{opacity:.8}
    section.notice .notice-body{gap:13px}
    .notice-action{display:grid;grid-template-columns:100%;place-items:center;padding:0;border:0;cursor:pointer;width:70%;min-height:44px;background:transparent url(${scene('ui-botao')}) center/100% 100%;touch-action:manipulation}
    .notice-action:focus-visible{outline:2px solid #844016;outline-offset:1px}
    .notice-action:active{transform:translateY(2px)}
    .notice-body [hidden]{display:none}
    dialog.notice::backdrop{background:#170c0066}
  `
  const retry = caption('Tentar de novo', 240)
  const offline = `<section class="notice"><div class="notice-body">
    <h2>${heading('Sem conexão')}</h2>
    <p>${label('Conecte-se para jogar.')}</p>
    <a class="notice-action" href="./">${retry}</a>
    </div></section>`
  const download = `<style>${css}</style><dialog id="download-error" class="notice" aria-labelledby="download-title">
    <form method="dialog" class="notice-body">
      <h2 id="download-title">${heading('Falha ao baixar')}</h2>
      <p>${label('Confira a conexão e')}${label('o espaço livre.')}</p>
      <p hidden>${label('Conecte-se para jogar.')}</p>
      <button class="notice-action" value="retry" autofocus>${retry}</button>
      <button class="notice-action" value="skip">${caption('Jogar sem baixar', 240)}</button>
    </form>
  </dialog>`
  const template = readFileSync(join(publicDir, 'sw.js'), 'utf8')
  const marker = "'__ENTRY_NOTICE__'"
  if (!template.includes(marker)) throw new Error('Offline worker notice placeholder is missing')
  const sunrise = versionedUrl('assets/atelier/cenas/pwa-amanhecer.png', versions)
  const wideSunrise = versionedUrl('assets/atelier/cenas/pwa-amanhecer-largo.png', versions)
  const worker = template.replace(marker, () =>
    JSON.stringify({ css, offline, sunrise, wideSunrise, sign: scene('pwa-placa') }),
  )
  return { download, worker }
}

export function entryNoticePlugin(
  publicDir: string,
  versions: Record<string, string> | undefined,
  deploy: boolean,
): Plugin {
  const notice = entryNotice(publicDir, versions, deploy)
  return {
    name: 'ff2-entry-notice',
    transformIndexHtml(html) {
      return html.replace('<!-- download notice -->', () => notice.download)
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: notice.worker })
    },
  }
}
