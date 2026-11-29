import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CatalogDirectory } from './catalog-directory'

describe('descoberta pública do catálogo', () => {
  it('entrega links HTML de todas as facetas recebidas, inclusive além dos atalhos iniciais', () => {
    const html = renderToStaticMarkup(<CatalogDirectory networks={[{slug:'youtube',name:'YouTube'},{slug:'telegram',name:'Telegram'}]} niches={[{slug:'literatura',name:'Literatura'},{slug:'adulto',name:'Adulto',requiresAge:true}]} />)
    expect(html).toContain('href="/rede/youtube"')
    expect(html).toContain('href="/nicho/literatura"')
    expect(html).toContain('href="/nicho/adulto"')
    expect(html).toContain('Adulto · 18+')
    expect(html).toContain('<details')
    expect(html).not.toContain('undefined')
  })
  it('omite diretório vazio sem inventar redes ou assuntos', () => {
    expect(renderToStaticMarkup(<CatalogDirectory networks={[]} niches={[]} />)).toBe('')
  })
})
