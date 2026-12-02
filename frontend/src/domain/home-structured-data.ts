import { siteIdentityForOrigin } from './site-identity'

export function homeStructuredData(
  website: Record<string, string>,
  origin: string,
  ids: string[],
) {
  const site: Record<string, unknown> = { ...website }
  delete site['@context']
  const graph: Array<Record<string, unknown>> = [site]
  const identity = siteIdentityForOrigin(origin)
  if (identity) {
    Object.assign(site, {
      '@id': `${origin}/#website`, name: identity.name, alternateName: identity.alternateNames,
      url: `${origin}/`, publisher: { '@id': `${origin}/#organization` },
    })
    graph.push({
      '@type': 'Organization', '@id': `${origin}/#organization`, name: identity.name,
      url: `${origin}/`, logo: `${origin}/brand/confluencia/simbolo-escuro.svg`,
      sameAs: identity.profiles.map(profile => profile.url),
    })
  }
  if (ids.length > 0) {
    graph.push({
      '@type': 'ItemList',
      itemListElement: ids.map((id, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: `${origin}/link/${id}`,
      })),
    })
  }
  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  }
}
