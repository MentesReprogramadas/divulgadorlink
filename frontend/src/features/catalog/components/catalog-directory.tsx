import styles from './catalog-directory.module.css'

type Facet = { slug: string; name: string; requiresAge?: boolean }

export function CatalogDirectory({ networks, niches }: { networks: Facet[]; niches: Facet[] }) {
  if (!networks.length && !niches.length) return null
  return <nav className={styles.directory} aria-label="Todas as redes e assuntos">
    <details>
      <summary>Explorar todas as redes e assuntos</summary>
      <div className={styles.columns}>
        {([{ heading: 'Redes', route: 'rede', items: networks }, { heading: 'Assuntos', route: 'nicho', items: niches }] as const).filter(group => group.items.length).map(group => <section key={group.route}>
          <h2>{group.heading}</h2>
          <ul>{group.items.map(item => <li key={item.slug}><a href={`/${group.route}/${encodeURIComponent(item.slug)}`}>{item.name}{item.requiresAge ? ' · 18+' : ''}</a></li>)}</ul>
        </section>)}
      </div>
    </details>
  </nav>
}
