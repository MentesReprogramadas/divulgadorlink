import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { HomeBrand } from './home-brand'

it('renderiza vínculos oficiais como links HTML acessíveis sem incorporar rastreamento social', () => {
  const html = renderToStaticMarkup(<HomeBrand />)
  expect(html).toContain('Sobre o Tem Link Aqui')
  expect(html).toContain('href="https://www.instagram.com/temlinkaquii/"')
  expect(html).toContain('href="https://www.facebook.com/profile.php?id=61595382535740"')
  expect(html).toContain('rel="me noopener noreferrer"')
  expect(html).toContain('Facebook oficial do Tem Link Aqui (abre em nova aba)')
  expect(html).not.toContain('<iframe')
  expect(html).not.toContain('<script')
})
