import {Prisma,type PrismaClient} from '@prisma/client'
import {ProfileError} from '@/domain/profiles/profile'
import {publicProfileProjection} from './profiles-repository'
import {prisma} from '@/lib/prisma'

let sitemapDb:PrismaClient|null=process.env.NODE_ENV==='test'?null:prisma
export function setProfileSeoForTest(db:PrismaClient|null){if(process.env.NODE_ENV==='test')sitemapDb=db}
export async function profileSitemapEntries(tenantId:string,capacity=50000){return sitemapDb?indexableProfileEntries(sitemapDb,tenantId,capacity):[]}

/** Discovery is the existing opt-in. Always evaluate the anonymous live projection, regardless of cookies. */
export async function publicProfileSeo(db:PrismaClient,tenantId:string,slug:string) {
 return db.$transaction(async tx=>{
  const row=await tx.profile.findUnique({where:{tenantId_slug:{tenantId,slug}},include:{owner:{select:{status:true,tenantId:true}},discovery:{include:{niche:true}}}})
  if(!row||!row.publication||row.publishedVersion===null||row.owner.status!=='ACTIVE'||row.owner.tenantId!==tenantId||!row.discovery?.enabled)return {indexable:false}
  const niche=row.discovery.niche
  if(row.discovery.nicheId&&(!niche||niche.tenantId!==tenantId||!niche.isPublicFacet||niche.requiresAge))return {indexable:false}
  try {
   const live=await publicProfileProjection(tx,tenantId,slug,false)
   return {indexable:!live.restricted&&!live.requiresAge&&live.items.length>0&&Boolean(live.name.trim())}
  } catch(error) {
   if(error instanceof ProfileError&&[404,422].includes(error.status))return {indexable:false}
   throw error
  }
 },{isolationLevel:'RepeatableRead'})
}

export async function indexableProfileEntries(db:PrismaClient,tenantId:string,capacity=50000) {
 const entries:Array<{path:string;updatedAt:string}>=[]
 let cursor:string|undefined
 while(entries.length<capacity){
  const take=Math.min(100,capacity-entries.length)
  const rows=await db.profile.findMany({where:{tenantId,...(cursor?{id:{gt:cursor}}:{}),publishedVersion:{not:null},AND:[{publication:{not:Prisma.AnyNull}},{publication:{path:['requiresAge'],equals:false}}],discovery:{enabled:true,OR:[{nicheId:null},{niche:{tenantId,isPublicFacet:true,requiresAge:false}}]},owner:{tenantId,status:'ACTIVE'}},select:{id:true,slug:true},orderBy:{id:'asc'},take})
  for(const row of rows)if((await publicProfileSeo(db,tenantId,row.slug)).indexable)entries.push({path:'/p/'+encodeURIComponent(row.slug),updatedAt:''})
  if(rows.length<take)break
  cursor=rows[rows.length-1].id
 }
 return entries
}
