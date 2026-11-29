import {beforeEach,expect,it,vi} from 'vitest'
const mocks=vi.hoisted(()=>({load:vi.fn(),headers:new Headers()}))
vi.mock('next/headers',()=>({headers:async()=>mocks.headers}))
vi.mock('@/features/profiles/server/load-profile',()=>({loadPublicProfile:mocks.load}))
vi.mock('@/lib/upstream',()=>({tenantHost:(host:string)=>host}))
import {generateMetadata} from './page'
beforeEach(()=>{mocks.headers=new Headers({host:'www.temlinkaqui.com'});mocks.load.mockResolvedValue({restricted:false,slug:'ana',name:'Ana',bio:'Arte',requiresAge:false,seo:{indexable:true}})})
it('consolida www e hostname pessoal no canonical central validado',async()=>{
 const input={params:Promise.resolve({slug:'ana'}),searchParams:Promise.resolve({})}
 expect(await generateMetadata(input)).toMatchObject({robots:{index:true,follow:true},alternates:{canonical:'https://temlinkaqui.com/p/ana'}})
 mocks.headers=new Headers({host:'ana.pages.test','x-profile-hostname':'ana.pages.test','x-profile-tenant-host':'temlinkaqui.com'})
 expect(await generateMetadata(input)).toMatchObject({robots:{index:true,follow:true},alternates:{canonical:'https://temlinkaqui.com/p/ana'}})
})
it('mantém noindex se a API não autoriza e não revela conteúdo do age gate',async()=>{
 mocks.load.mockResolvedValue({restricted:true})
 expect(await generateMetadata({params:Promise.resolve({slug:'ana'}),searchParams:Promise.resolve({})})).toMatchObject({robots:{index:false,follow:false},title:'Conteúdo para maiores de 18 anos',description:undefined})
})
