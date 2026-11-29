import type {Metadata} from 'next'
import {publicHost} from '@/domain/crawler-policy'
import type {PublicProfile} from './profile-contract'

export function profileMetadata(content:PublicProfile,tenantHost:string,values:Record<string,string|string[]|undefined>,slug=''):Metadata {
 const restricted=content.restricted||content.requiresAge
 const base='https://'+publicHost(tenantHost)+'/p/'+encodeURIComponent(content.restricted?slug:content.slug)
 const locale=content.restricted?undefined:content.locale
 const suffix=!content.restricted&&locale&&locale!==content.fallbackLocale?'?locale='+locale:''
 const filtered=['q','categoryId','cursor'].some(key=>values[key]!==undefined)
 const invalidLocale=values.locale!==undefined&&(typeof values.locale!=='string'||!['pt-BR','en','es'].includes(values.locale))
 return {
  title:restricted?'Conteúdo para maiores de 18 anos':content.name+' | Tem Link Aqui',
  description:restricted?undefined:content.bio,
  robots:{index:!restricted&&content.seo?.indexable===true&&!filtered&&!invalidLocale,follow:!restricted},
  alternates:{canonical:base+suffix,...(!restricted&&content.availableLocales?{languages:Object.fromEntries(content.availableLocales.map(language=>[language,base+(language===content.fallbackLocale?'':'?locale='+language)]))}:{})},
 }
}
