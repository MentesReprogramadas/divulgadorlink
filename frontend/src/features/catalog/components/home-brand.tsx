import { TEM_LINK_AQUI } from '@/domain/site-identity'
import styles from './home-brand.module.css'

export function HomeBrand() {
  return <section className={styles.brand} aria-labelledby="about-tem-link-aqui">
    <h2 id="about-tem-link-aqui">Sobre o Tem Link Aqui</h2>
    <p>Tem Link Aqui é um catálogo de grupos, canais, perfis e sites organizados por rede e assunto. Explore as apresentações para conhecer cada publicação. Quem administra uma comunidade pode <a href="/divulgar">divulgar seu link gratuitamente</a>.</p>
    <nav className={styles.profiles} aria-label="Perfis oficiais do Tem Link Aqui">
      <span>Perfis oficiais:</span>
      {TEM_LINK_AQUI.profiles.map(profile => <a key={profile.name} href={profile.url} target="_blank" rel="me noopener noreferrer" aria-label={`${profile.name} oficial do Tem Link Aqui (abre em nova aba)`}>{profile.name}</a>)}
    </nav>
  </section>
}
