import { describe, expect, it } from 'vitest'
import { homeStructuredData } from './home-structured-data'
import { siteIdentityForOrigin, TEM_LINK_AQUI } from './site-identity'

describe('identidade pública do Tem Link Aqui', () => {
  it('conecta WebSite, organização e os dois perfis confirmados sem alterar a fonte', () => {
    const website = { '@context':'https://schema.org', '@type':'WebSite', name:'Tem Link Aqui', url:'https://temlinkaqui.com/' }
    const data = homeStructuredData(website,TEM_LINK_AQUI.origin,['public-link'])
    expect(data['@graph'][0]).toMatchObject({name:'Tem Link Aqui',alternateName:['TemLinkAqui','temlinkaqui.com'],publisher:{'@id':'https://temlinkaqui.com/#organization'}})
    expect(data['@graph'][1]).toMatchObject({'@type':'Organization',sameAs:['https://www.instagram.com/temlinkaquii/','https://www.facebook.com/profile.php?id=61595382535740']})
    expect(data['@graph'][2]).toMatchObject({'@type':'ItemList'})
    expect(website).not.toHaveProperty('publisher')
  })
  it('não associa outro tenant ou subdomínio à organização e aos perfis da marca', () => {
    for (const origin of ['https://outro.example','https://temlinkaqui.com.outro.example','https://pagina.temlinkaqui.com']) {
      expect(siteIdentityForOrigin(origin)).toBeNull()
      const data = homeStructuredData({'@type':'WebSite',name:'Outro catálogo'},origin,[])
      expect(data['@graph']).toEqual([{'@type':'WebSite',name:'Outro catálogo'}])
    }
  })
})
