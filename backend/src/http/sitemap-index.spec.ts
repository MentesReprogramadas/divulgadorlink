import {beforeEach,expect,it,vi} from 'vitest'
vi.mock('@/repositories/profile-seo',()=>({profileSitemapEntries:vi.fn(async()=>[])}))
import {profileSitemapEntries} from '@/repositories/profile-seo'
import {entriesFrom,indexableEntries} from '@/http/sitemap-index'
import {readSeoInventory} from '@/http/catalog-seo-inventory'
import {getLinksRepository,InMemoryLinksRepository,resetLinksRepositoryForTest} from '@/repositories/links-repository'
import {resetConfigsRepositoryForTest} from '@/repositories/configs-repository'
const tenantId='seed-temlinkaqui'
beforeEach(()=>{vi.restoreAllMocks();resetLinksRepositoryForTest();resetConfigsRepositoryForTest();vi.mocked(profileSitemapEntries).mockReset();vi.mocked(profileSitemapEntries).mockResolvedValue([])})
function repo(){const value=getLinksRepository();if(!(value instanceof InMemoryLinksRepository))throw Error('Expected memory');return value}
it('uses a real eligible modification date and omits it when empty',async()=>{
 const updatedAt=new Date('2026-10-06T00:00:00.000Z')
 repo().addLink({id:'public',tenantId,status:'PUBLISHED',updatedAt})
 expect(entriesFrom(await readSeoInventory(tenantId))[0]).toEqual({path:'/',updatedAt:updatedAt.toISOString()})
 repo().links=[]
 expect(entriesFrom(await readSeoInventory(tenantId))[0]).toEqual({path:'/',updatedAt:''})
})
it('excludes empty facets, unapproved restricted previews and private networks',async()=>{
 repo().addLink({id:'restricted',tenantId,status:'PUBLISHED',nicheId:'niche-apostas'})
 repo().addLink({id:'private',tenantId,status:'PUBLISHED',networkId:'net-outro'})
 expect(entriesFrom(await readSeoInventory(tenantId)).map(row=>row.path)).toEqual(['/','/divulgar','/privacidade','/termos'])
})
it('reserva para perfis somente a capacidade restante do XML',async()=>{
 const catalog=entriesFrom(await readSeoInventory(tenantId))
 vi.mocked(profileSitemapEntries).mockResolvedValue([{path:'/p/ana',updatedAt:''}])
 expect(await indexableEntries(tenantId)).toEqual([...catalog,{path:'/p/ana',updatedAt:''}])
 expect(profileSitemapEntries).toHaveBeenCalledWith(tenantId,50000-catalog.length)
})
it('limita o XML completo a 50000 URLs mesmo com catálogo cheio',async()=>{
 repo().addLink({id:'public',tenantId,status:'PUBLISHED'})
 const link=repo().links.find(row=>row.id==='public')!
 repo().links=Array.from({length:50001},(_,index)=>({...link,id:'public-'+index}))
 vi.spyOn(repo(),'listSeoLinks').mockResolvedValue(repo().links)
 const entries=await indexableEntries(tenantId)
 expect(entries).toHaveLength(50000)
 expect(profileSitemapEntries).toHaveBeenCalledWith(tenantId,0)
})
