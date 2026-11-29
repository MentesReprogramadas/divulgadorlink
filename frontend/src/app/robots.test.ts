import {afterEach,beforeEach,expect,it,vi} from 'vitest'
const mocks=vi.hoisted(()=>({host:'temlinkaqui.com',resolve:vi.fn()}))
vi.mock('next/headers',()=>({headers:async()=>new Headers({host:mocks.host})}))
vi.mock('@/features/profile-hosts/server/resolve-host',()=>({resolvePersonalHost:mocks.resolve}))
import robots from './robots'
beforeEach(()=>{vi.stubEnv('PROFILE_HOST_BASES','{"pages.test":"temlinkaqui.com"}');mocks.host='ana.pages.test';mocks.resolve.mockReset()})
afterEach(()=>vi.unstubAllEnvs())
it('permite rastreamento de host pessoal verificado para ler canonical e noindex',async()=>{
 mocks.resolve.mockResolvedValue({mode:'PAGE',slug:'ana',tenantHost:'temlinkaqui.com'})
 expect(await robots()).toMatchObject({rules:{allow:['/','/p/ana']}})
 expect((await robots()).sitemap).toBeUndefined()
})
it('bloqueia host pessoal desconhecido e fallback',async()=>{
 mocks.resolve.mockResolvedValue(null)
 expect(await robots()).toEqual({rules:{userAgent:'*',disallow:'/'}})
 mocks.resolve.mockResolvedValue({mode:'FALLBACK',slug:'ana'})
 expect(await robots()).toEqual({rules:{userAgent:'*',disallow:'/'}})
})
it('publica sitemap no domínio principal',async()=>{
 mocks.host='www.temlinkaqui.com'
 expect((await robots()).sitemap).toBe('https://temlinkaqui.com/sitemap.xml')
 expect(mocks.resolve).not.toHaveBeenCalled()
})
