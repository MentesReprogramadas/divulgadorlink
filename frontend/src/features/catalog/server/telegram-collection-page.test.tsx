import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CollectionPage from '@/app/descobrir/[slug]/page'
import { loadCatalog } from '@/lib/catalog-page'

vi.mock('@/lib/catalog-page', () => ({ loadCatalog: vi.fn() }))
vi.mock('next/navigation', () => ({ notFound: () => { throw Error('not-found') } }))
vi.mock('@/components/domain/facet-catalog', () => ({ FacetCatalog: ({ children }: { children: ReactNode }) => <main>{children}</main> }))
afterEach(() => vi.clearAllMocks())

describe('guia da coleção adulta Telegram', () => {
  async function html(robots = 'index,follow', rating: string | undefined = 'adult', query: Record<string,string> = {}, slug = 'telegram-adulto-18') {
    vi.mocked(loadCatalog).mockResolvedValue({ status: 200, body: { seo: { robots, rating } } })
    return renderToStaticMarkup(await CollectionPage({ params: Promise.resolve({ slug }), searchParams: Promise.resolve(query) }))
  }
  it('entrega orientação pública e caminhos para a rede e o nicho no HTML inicial', async () => {
    const document = await html()
    expect(document).toContain('Como escolher grupos e canais adultos no Telegram +18')
    expect(document).toContain('href="/rede/telegram"')
    expect(document).toContain('href="/nicho/adulto"')
    expect(document).not.toContain('t.me/')
  })
  it('não repete o guia em paginação, filtros ou coleções sem classificação adulta indexável', async () => {
    for (const document of [await html('noindex,follow'), await html('index,follow', 'general'), await html('index,follow','adult',{cursor:'two'}), await html('index,follow','adult',{languageTag:'pt'}), await html('index,follow','adult',{},'outra-colecao')]) {
      expect(document).not.toContain('telegram-adult-guide')
    }
  })
})
