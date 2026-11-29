import {describe,expect,it} from 'vitest'
import {profileMetadata} from './profile-seo'
import type {PublicProfile} from './profile-contract'
const content:PublicProfile={restricted:false,slug:'ana',name:'Ana Artes',bio:'Arte e oficinas de Ana.',avatarAssetId:null,requiresAge:false,primaryItemId:null,categories:[],items:[],publishedRevisionId:1,seo:{indexable:true},locale:'pt-BR',fallbackLocale:'pt-BR',availableLocales:['pt-BR','en']}
describe('SEO do perfil publicado',()=>{
 it('indexa somente a autorização explícita do servidor e usa o domínio principal',()=>{
  expect(profileMetadata(content,'www.temlinkaqui.com',{})).toMatchObject({title:'Ana Artes | Tem Link Aqui',description:content.bio,robots:{index:true,follow:true},alternates:{canonical:'https://temlinkaqui.com/p/ana',languages:{en:'https://temlinkaqui.com/p/ana?locale=en'}}})
  expect(profileMetadata({...content,seo:undefined},'temlinkaqui.com',{}).robots).toEqual({index:false,follow:true})
 })
 it.each(['q','categoryId','cursor'])('não indexa a variante de busca %s',key=>{
  expect(profileMetadata(content,'temlinkaqui.com',{[key]:'value'})).toMatchObject({robots:{index:false,follow:true},alternates:{canonical:'https://temlinkaqui.com/p/ana'}})
 })
 it('não libera conteúdo adulto mesmo com confirmação de idade',()=>{
  expect(profileMetadata({...content,requiresAge:true},'temlinkaqui.com',{}).robots).toEqual({index:false,follow:false})
  expect(profileMetadata({restricted:true},'temlinkaqui.com',{},'ana')).toMatchObject({robots:{index:false,follow:false},title:'Conteúdo para maiores de 18 anos'})
 })
 it('preserva idioma explícito e não indexa idiomas inválidos ou repetidos',()=>{
  expect(profileMetadata({...content,locale:'en'},'temlinkaqui.com',{locale:'en'}).alternates?.canonical).toBe('https://temlinkaqui.com/p/ana?locale=en')
  expect(profileMetadata(content,'temlinkaqui.com',{locale:'de'}).robots).toEqual({index:false,follow:true})
  expect(profileMetadata(content,'temlinkaqui.com',{locale:['en','es']}).robots).toEqual({index:false,follow:true})
 })
})
