import type {PrismaClient} from '@prisma/client'
import {expect,it,vi} from 'vitest'
vi.mock('./profiles-repository',()=>({publicProfileProjection:vi.fn()}))
import {publicProfileProjection} from './profiles-repository'
import {indexableProfileEntries} from './profile-seo'

it('não consulta perfis quando o XML já está cheio',async()=>{
 const findMany=vi.fn()
 expect(await indexableProfileEntries({profile:{findMany}} as unknown as PrismaClient,'tenant',0)).toEqual([])
 expect(findMany).not.toHaveBeenCalled()
})
it('pagina pela capacidade restante, rejeita projeção restrita e para após preencher o orçamento',async()=>{
 const findMany=vi.fn().mockResolvedValueOnce([{id:'1',slug:'restrito'},{id:'2',slug:'publico'}]).mockResolvedValueOnce([{id:'3',slug:'segundo'}])
 const tx={profile:{findUnique:vi.fn().mockResolvedValue({publication:{},publishedVersion:1,owner:{status:'ACTIVE',tenantId:'tenant'},discovery:{enabled:true,nicheId:null,niche:null}})}}
 const db={profile:{findMany},$transaction:async(work:(value:typeof tx)=>Promise<unknown>)=>work(tx)} as unknown as PrismaClient
 vi.mocked(publicProfileProjection).mockResolvedValueOnce({restricted:true}).mockResolvedValue({restricted:false,requiresAge:false,name:'Público',items:[{}]} as unknown as Awaited<ReturnType<typeof publicProfileProjection>>)
 expect(await indexableProfileEntries(db,'tenant',2)).toEqual([{path:'/p/publico',updatedAt:''},{path:'/p/segundo',updatedAt:''}])
 expect(findMany).toHaveBeenCalledTimes(2)
 expect(findMany.mock.calls[0][0]).toMatchObject({take:2,where:{tenantId:'tenant',owner:{status:'ACTIVE'},discovery:{enabled:true}}})
 expect(findMany.mock.calls[1][0]).toMatchObject({take:1,where:{id:{gt:'2'}}})
 expect(publicProfileProjection).toHaveBeenCalledWith(tx,'tenant','restrito',false)
})
