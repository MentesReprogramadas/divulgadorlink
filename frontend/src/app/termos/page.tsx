import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { LegalArticle } from '@/components/domain/legal-article'
import { requestHost } from '@/domain/crawler-policy'
import { legalDocument } from '@/domain/legal'

export async function generateMetadata(): Promise<Metadata> {
  const headerStore = await headers()
  return {
    title: 'Termos | Tem Link Aqui',
    robots: { index: true, follow: true },
    alternates: { canonical: `https://${requestHost(headerStore.get('x-forwarded-host'), headerStore.get('host'))}/termos` },
  }
}

export default function Page() {
  const { terms } = legalDocument('comercial@contavera.com')
  return <LegalArticle title="Termos" document={terms} other={{ href: '/privacidade', label: 'Privacidade' }} />
}
