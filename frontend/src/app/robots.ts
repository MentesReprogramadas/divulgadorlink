import {resolvePersonalHost} from '@/features/profile-hosts/server/resolve-host'
import {personalHostTarget} from '@/features/profile-hosts/host-routing'
import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'
import { PRIVATE_PATHS, requestHost } from '@/domain/crawler-policy'

export const dynamic = 'force-dynamic'

export default async function robots(): Promise<MetadataRoute.Robots> {
  const headerStore = await headers()
  if(personalHostTarget(headerStore.get('host')??'')){
    const resolved=await resolvePersonalHost(headerStore.get('host')??'')
    return resolved&&'mode' in resolved&&resolved.mode==='PAGE'?{rules:{userAgent:'*',allow:['/','/p/'+resolved.slug],disallow:PRIVATE_PATHS}}:{rules:{userAgent:'*',disallow:'/'}}
  }
  const host = requestHost(headerStore.get('x-forwarded-host'), headerStore.get('host'))
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: PRIVATE_PATHS,
    },
    sitemap: `https://${host}/sitemap.xml`,
  }
}
