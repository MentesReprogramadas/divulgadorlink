export const TEM_LINK_AQUI = {
  origin: 'https://temlinkaqui.com',
  name: 'Tem Link Aqui',
  alternateNames: ['TemLinkAqui', 'temlinkaqui.com'],
  homeTitle: 'Tem Link Aqui | Grupos, canais e links por categoria',
  profiles: [
    { name: 'Instagram', url: 'https://www.instagram.com/temlinkaquii/' },
    { name: 'Facebook', url: 'https://www.facebook.com/profile.php?id=61595382535740' },
  ],
} as const

export function siteIdentityForOrigin(origin: string) {
  return origin === TEM_LINK_AQUI.origin ? TEM_LINK_AQUI : null
}
