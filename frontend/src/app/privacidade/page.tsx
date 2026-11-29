import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { LegalArticle } from '@/components/domain/legal-article'
import { requestHost } from '@/domain/crawler-policy'
import { legalDocument } from '@/domain/legal'

export async function generateMetadata(): Promise<Metadata> {
  const headerStore = await headers()
  return {
    title: 'Privacidade | Tem Link Aqui',
    robots: { index: true, follow: true },
    alternates: { canonical: `https://${requestHost(headerStore.get('x-forwarded-host'), headerStore.get('host'))}/privacidade` },
  }
}

export default function Page() {
  const { privacy } = legalDocument('comercial@contavera.com')
  return <LegalArticle title="Privacidade" document={privacy} other={{ href: '/termos', label: 'Termos' }} />
}
