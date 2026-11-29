import { canSubmitLinkFromIdentifiers } from '@/use-cases/@Auth/confirm-identifier'
import { getAuditLogsRepository } from './audit-logs-repository'
import { insertLinkMedia } from './link-media'
import type { PreparedLinkMedia } from '@/domain/links/link-media'
import { randomUUID } from 'node:crypto'
import { Prisma, PrismaClient, type Link as PrismaLink } from '@prisma/client'
import {
  enqueueEmbedLink,
  shouldEnqueueEmbedLink,
  type LinkEmbedSnapshot,
} from '@/adapters/queues/enqueue-embed-link'
import { substantiveText } from '@/domain/catalog/index-policy'
import { prisma } from '@/lib/prisma'
import { recordEmbeddingIntent, tryDispatchEmbedding } from '@/use-cases/@Search/embedding-outbox'
import { banAccount } from '@/use-cases/@Admin/ban-account'
import { getCheckoutStore } from '@/use-cases/@Promotions/checkout-store'
import { publishPendingSubmission } from '@/use-cases/@Moderation/settle-submission'
import { queueCaseReview } from '@/use-cases/@Notifications/evolution-operations'
import { facetMatchesProbe, escapeLikePrefix, FACET_ACCENTS, FACET_PLAIN, type SearchFacetProbe } from '@/use-cases/@Search/rank-links'

function scheduleEmbedding(linkId: string, snapshot: LinkEmbedSnapshot): void {
  const intent = recordEmbeddingIntent(linkId, snapshot)
  void tryDispatchEmbedding(intent.id, async () => {
    await enqueueEmbedLink(linkId, intent.id)
  })
}

function linkEmbedSnapshot(row: {
  status: string
  name: string
  description: string
  networkId: string
  nicheId: string
}): LinkEmbedSnapshot {
  return {
    status: row.status,
    name: row.name,
    description: row.description,
    networkId: row.networkId,
    nicheId: row.nicheId,
  }
}

export type LinkStatus =
  | 'DRAFT'
  | 'PENDING_MODERATION'
  | 'PRE_REJECTED'
  | 'PUBLISHED'
  | 'UNAVAILABLE'

export const SLOT_STATUSES: LinkStatus[] = ['PENDING_MODERATION', 'PUBLISHED', 'PRE_REJECTED']
export const LINK_QUOTA = 4

export class DuplicateLinkError extends Error {
  constructor() {
    super('Esse link já está no catálogo.')
  }
}
export const SITEMAP_LINK_CAP = 49_000

export type SitemapLinkRef = {
  id: string
  nicheId: string
  updatedAt: Date
}

export type SubmitterIdentifier = {
  id: string
  kind: 'EMAIL' | 'PHONE'
  normalizedValue: string
  confirmedAt: Date | null
  replacedAt: Date | null
}

export type SubmitterRecord = {
  id: string
  tenantId: string
  name?: string
  role?: 'ADMIN' | 'USER'
  status: 'ACTIVE' | 'BANNED'
  identifiers: SubmitterIdentifier[]
}

export type NetworkRecord = {
  id: string
  tenantId: string
  name: string
  slug: string
  isPublicFacet: boolean
  requiresAge?: boolean
  summary: string | null
  knownHosts: string[]
  updatedAt: Date
}
export type NicheRecord = {
  id: string
  tenantId: string
  name: string
  slug: string
  requiresAge: boolean
  isPublicFacet: boolean
  summary: string | null
  updatedAt: Date
}

export type LinkRecord = {
  cityId?:string|null
  languageTag?:string|null
  modality?:string|null
  discoveryVersion?:number
  mediaVersion?: number
  moderationRevision?: string
  id: string
  tenantId: string
  ownerId: string | null
  canonicalUrl: string
  name: string
  description: string
  networkId: string
  nicheId: string
  otherNote: string | null
  ownerHidden?: boolean
  status: LinkStatus
  occupiesSlot: boolean
  everPublished: boolean
  approvedName: string | null
  approvedDescription: string | null
  createdAt: Date
  updatedAt: Date
}

export type LinkModerationPatch = {
  status: LinkStatus
  occupiesSlot: boolean
  name?: string
  description?: string
  networkId?: string
  nicheId?: string
  everPublished?: boolean
  approvedName?: string | null
  approvedDescription?: string | null
}

export type NewLinkData = Omit<
  LinkRecord,
  | 'id'
  | 'status'
  | 'createdAt'
  | 'updatedAt'
  | 'ownerHidden'
  | 'occupiesSlot'
  | 'everPublished'
  | 'approvedName'
  | 'approvedDescription'
> & {
  ownerId: string
  media?: PreparedLinkMedia[]
}


export type OwnerVisibilityInput = { tenantId: string; ownerId: string; linkId: string; hidden: boolean; requestId: string }
export class OwnerVisibilityError extends Error {
  constructor(public readonly status: number, message: string) { super(message) }
}

export interface LinksRepository {
  setOwnerVisibility(input: OwnerVisibilityInput): Promise<{ id: string; ownerHidden: boolean }>
  findLinkById(id: string): Promise<LinkRecord | null>
  findSubmitter(tenantId: string, userId: string): Promise<SubmitterRecord | null>
  findNetwork(tenantId: string, id: string): Promise<NetworkRecord | null>
  findNiche(tenantId: string, id: string): Promise<NicheRecord | null>
  listNiches(tenantId: string): Promise<NicheRecord[]>
  listNetworks(tenantId: string): Promise<NetworkRecord[]>
  findSearchFacetCandidates(tenantId: string, probe: SearchFacetProbe): Promise<{ niches: NicheRecord[]; networks: NetworkRecord[] }>
  listByOwner(tenantId: string, ownerId: string): Promise<LinkRecord[]>
  listBlocklistTerms(tenantId: string): Promise<string[]>
  listBannedIdentifiers(tenantId: string): Promise<{ phones: string[]; emails: string[] }>
  listBannedUrls(tenantId: string): Promise<string[]>
  /**
   * Counts the owner's slot-occupying links and inserts in one step, so two
   * concurrent submissions cannot both see a free slot. `decide` throws to abort.
   */
  createWithinQuota(
    data: NewLinkData,
    decide: (openSlots: number) => { status: LinkStatus; runAi: boolean },
  ): Promise<LinkRecord>
  updateLinkModeration(linkId: string, patch: LinkModerationPatch): Promise<LinkRecord | null>
  createNiche(input: {
    tenantId: string
    name: string
    slug: string
    requiresAge: boolean
  }): Promise<NicheRecord>
  updateNicheFacet(input: { id: string; tenantId: string; isPublicFacet: boolean }): Promise<NicheRecord | null>
  substantiveCounts(tenantId: string): Promise<{
    niches: Array<{ id: string; count: number }>
    networks: Array<{ id: string; count: number }>
  }>
  listPublicSitemapLinks(tenantId: string): Promise<SitemapLinkRef[]>
  /** Server-only inventory: restricted fields must pass the public SEO projection. */
  listSeoLinks(tenantId: string): Promise<LinkRecord[]>
  updateFacetSummary(input: {
    kind: 'niche' | 'network'
    id: string
    tenantId: string
    summary: string | null
  }): Promise<NicheRecord | NetworkRecord | null>
  applyBan(input: {
    userId: string
    tenantId: string
    actorId: string
    requestId: string
    reason?: string
  }): Promise<{ userStatus: 'BANNED'; refunds: [] } | null>
  cancelActivePromotions(tenantId: string, linkId: string): Promise<number>
}

export class InMemoryLinksRepository implements LinksRepository {
  users: SubmitterRecord[] = []
  networks: NetworkRecord[] = []
  niches: NicheRecord[] = []
  terms: Array<{ tenantId: string; term: string }> = []
  links: LinkRecord[] = []
  promotions: Array<{ id: string; tenantId: string; linkId: string; status: 'ACTIVE' | 'PAUSED' | 'EXPIRED' | 'CANCELLED' }> = []
  bans: Array<{ userId: string; actorId: string; requestId: string; reason: string | null; refunds: [] }> = []

  static seeded(): InMemoryLinksRepository {
    const repo = new InMemoryLinksRepository()
    repo.reset()
    return repo
  }

  reset(): void {
    const tenantId = 'seed-temlinkaqui'
    this.users = []
    this.terms = []
    this.links = []
    this.promotions = []
    this.bans = []
    const updatedAt = new Date('2026-09-01T00:00:00.000Z')
    this.networks = [
      { id: 'net-telegram', tenantId, name: 'Telegram', slug: 'telegram', isPublicFacet: true, summary: null, knownHosts: ['t.me', 'telegram.me'], updatedAt },
      { id: 'net-outro', tenantId, name: 'Outro', slug: 'outro', isPublicFacet: false, summary: null, knownHosts: [], updatedAt },
    ]
    this.niches = [
      { id: 'niche-jogos', tenantId, name: 'Jogos', slug: 'jogos', requiresAge: false, isPublicFacet: true, summary: null, updatedAt },
      { id: 'niche-apostas', tenantId, name: 'Apostas', slug: 'apostas', requiresAge: true, isPublicFacet: true, summary: null, updatedAt },
    ]
  }

  addUser(user: SubmitterRecord): void {
    this.users.push({ ...user, identifiers: user.identifiers.map((row) => ({ ...row })) })
  }

  addTerm(tenantId: string, term: string): void {
    this.terms.push({ tenantId, term })
  }

  addLink(input: Partial<LinkRecord> & { tenantId: string; status: LinkStatus }): LinkRecord {
    const now = new Date()
    const row: LinkRecord = {
      id: randomUUID(),
      ownerId: null,
      canonicalUrl: `https://t.me/${randomUUID()}`,
      name: 'link',
      description: '',
      networkId: 'net-telegram',
      nicheId: 'niche-jogos',
      otherNote: null,
      ownerHidden: false,
      occupiesSlot: true,
      everPublished: input.status === 'PUBLISHED',
      approvedName: input.status === 'PUBLISHED' ? (input.name ?? 'link') : null,
      approvedDescription: input.status === 'PUBLISHED' ? (input.description ?? '') : null,
      createdAt: now,
      updatedAt: now,
      ...input,
    }
    if (row.status === 'PUBLISHED') {
      row.everPublished = true
      row.approvedName = row.name
      row.approvedDescription = row.description
    }
    this.links.push(row)
    return { ...row }
  }

  async updateLinkModeration(linkId: string, patch: LinkModerationPatch): Promise<LinkRecord | null> {
    const row = this.links.find((item) => item.id === linkId)
    if (!row) return null
    const before = linkEmbedSnapshot(row)
    Object.assign(row, patch, { updatedAt: new Date() })
    if (patch.status === 'PUBLISHED') {
      row.everPublished = true
      row.approvedName = row.name
      row.approvedDescription = row.description
    }
    const after = linkEmbedSnapshot(row)
    if (shouldEnqueueEmbedLink(before, after)) {
      scheduleEmbedding(linkId, after)
    }
    return { ...row }
  }

  async applyBan(input: {
    userId: string
    tenantId: string
    actorId: string
    requestId: string
    reason?: string
  }): Promise<{ userStatus: 'BANNED'; refunds: [] } | null> {
    const user = this.users.find((row) => row.id === input.userId && row.tenantId === input.tenantId)
    if (!user) return null
    const owned = this.links.filter((row) => row.ownerId === input.userId && row.tenantId === input.tenantId)
    const promos = this.promotions.filter((row) => owned.some((link) => link.id === row.linkId))
    const result = banAccount({
      links: owned.map((row) => ({ id: row.id, status: row.status })),
      promotions: promos.map((row) => ({ id: row.id, status: row.status })),
    })
    user.status = 'BANNED'
    for (const promotion of getCheckoutStore().promotions) {
      if (promotion.administrative && promotion.status === 'ACTIVE' && owned.some(link => link.id === promotion.linkId)) promotion.status = 'CANCELLED'
    }
    this.bans.push({
      userId: input.userId,
      actorId: input.actorId,
      requestId: input.requestId,
      reason: input.reason ?? null,
      refunds: result.refunds,
    })
    for (const next of result.links) {
      const row = this.links.find((link) => link.id === next.id)
      if (!row) continue
      row.status = next.status
      row.occupiesSlot = false
    }
    for (const next of result.promotions) {
      const row = this.promotions.find((promotion) => promotion.id === next.id)
      if (row) row.status = next.status
    }
    void input.actorId
    void input.requestId
    void input.reason
    return { userStatus: result.userStatus, refunds: result.refunds }
  }

  async cancelActivePromotions(tenantId: string, linkId: string): Promise<number> {
    let cancelled = 0
    if (this.links.some(link => link.id === linkId && link.tenantId === tenantId)) {
      for (const row of getCheckoutStore().promotions) {
        if (row.linkId === linkId && row.administrative && row.status === 'ACTIVE') { row.status = 'CANCELLED'; cancelled += 1 }
      }
    }
    for (const row of this.promotions) {
      if (row.tenantId !== tenantId || row.linkId !== linkId || !['ACTIVE', 'PAUSED'].includes(row.status)) continue
      row.status = 'CANCELLED'
      cancelled += 1
    }
    return cancelled
  }

  async createNiche(input: {
    tenantId: string
    name: string
    slug: string
    requiresAge: boolean
  }): Promise<NicheRecord> {
    const row: NicheRecord = {
      id: randomUUID(),
      isPublicFacet: !input.requiresAge,
      ...input,
      summary: null,
      updatedAt: new Date(),
    }
    this.niches.push(row)
    return { ...row }
  }

  async updateNicheFacet(input: {
    id: string
    tenantId: string
    isPublicFacet: boolean
  }): Promise<NicheRecord | null> {
    const row = this.niches.find((item) => item.id === input.id && item.tenantId === input.tenantId)
    if (!row) return null
    row.isPublicFacet = input.isPublicFacet
    row.updatedAt = new Date()
    return { ...row }
  }

  async substantiveCounts(tenantId: string): Promise<{
    niches: Array<{ id: string; count: number }>
    networks: Array<{ id: string; count: number }>
  }> {
    return groupFacetCounts(this.substantiveLinks(tenantId))
  }

  async listPublicSitemapLinks(tenantId: string): Promise<SitemapLinkRef[]> {
    return this.links.filter((link) => {
      if (link.tenantId !== tenantId || link.ownerHidden || link.status !== 'PUBLISHED') return false
      if (link.ownerId !== null) {
        const owner = this.users.find((user) => user.id === link.ownerId && user.tenantId === tenantId)
        if (!owner || owner.status === 'BANNED') return false
      }
      const niche = this.niches.find((row) => row.id === link.nicheId && row.tenantId === tenantId)
      return niche?.isPublicFacet === true && !niche.requiresAge
    })
      .sort((left, right) => right.updatedAt.getTime() - left.updatedAt.getTime())
      .slice(0, SITEMAP_LINK_CAP)
      .map((link) => ({ id: link.id, nicheId: link.nicheId, updatedAt: link.updatedAt }))
  }

  private substantiveLinks(tenantId: string): LinkRecord[] {
    return this.links.filter((link) => {
      if (link.tenantId !== tenantId || link.ownerHidden || link.status !== 'PUBLISHED') return false
      if (!substantiveText(link.name, link.description)) return false
      if (link.ownerId !== null) {
        const owner = this.users.find((user) => user.id === link.ownerId)
        if (!owner || owner.status === 'BANNED') return false
      }
      const niche = this.niches.find((row) => row.id === link.nicheId)
      return niche !== undefined && niche.requiresAge !== true
    })
  }

  async listSeoLinks(tenantId: string): Promise<LinkRecord[]> {
    return this.links.filter((link) => {
      if (link.tenantId !== tenantId || link.ownerHidden || link.status !== 'PUBLISHED') return false
      const niche = this.niches.find((row) => row.id === link.nicheId && row.tenantId === tenantId)
      const network = this.networks.find((row) => row.id === link.networkId && row.tenantId === tenantId)
      const owner = link.ownerId === null || this.users.some((row) => row.id === link.ownerId && row.tenantId === tenantId && row.status === 'ACTIVE')
      return niche?.isPublicFacet === true && network?.isPublicFacet === true && owner
    }).sort((a,b) => b.updatedAt.getTime() - a.updatedAt.getTime()).slice(0,SITEMAP_LINK_CAP).map((row) => ({...row}))
  }

  async updateFacetSummary(input: {
    kind: 'niche' | 'network'
    id: string
    tenantId: string
    summary: string | null
  }): Promise<NicheRecord | NetworkRecord | null> {
    const rows = input.kind === 'niche' ? this.niches : this.networks
    const row = rows.find((item) => item.id === input.id && item.tenantId === input.tenantId)
    if (!row) return null
    row.summary = input.summary
    row.updatedAt = new Date()
    return { ...row }
  }

  async setOwnerVisibility(input: OwnerVisibilityInput) {
    const user = await this.findSubmitter(input.tenantId, input.ownerId)
    if (!user || !canSubmitLinkFromIdentifiers(user.status, user.identifiers)) throw new OwnerVisibilityError(403, 'Confirme seu e-mail e verifique o estado da conta.')
    const link = this.links.find(row => row.id === input.linkId && row.tenantId === input.tenantId && row.ownerId === input.ownerId)
    if (!link) throw new OwnerVisibilityError(404, 'Link não encontrado.')
    if (Boolean(link.ownerHidden) !== input.hidden) {
      await getAuditLogsRepository().create({ tenantId: input.tenantId, actorId: input.ownerId, action: 'link.visibility.updated', entityType: 'link', entityId: link.id, before: { ownerHidden: Boolean(link.ownerHidden) }, after: { ownerHidden: input.hidden }, requestId: input.requestId })
      link.ownerHidden = input.hidden
    }
    return { id: link.id, ownerHidden: Boolean(link.ownerHidden) }
  }

  async findLinkById(id: string): Promise<LinkRecord | null> {
    const row = this.links.find((item) => item.id === id)
    return row ? { ...row } : null
  }

  async findSubmitter(tenantId: string, userId: string): Promise<SubmitterRecord | null> {
    const user = this.users.find((row) => row.id === userId && row.tenantId === tenantId)
    return user ? { ...user, identifiers: user.identifiers.map((row) => ({ ...row })) } : null
  }

  async findNetwork(tenantId: string, id: string): Promise<NetworkRecord | null> {
    const row = this.networks.find((item) => item.id === id && item.tenantId === tenantId)
    return row ? { ...row } : null
  }

  async findNiche(tenantId: string, id: string): Promise<NicheRecord | null> {
    const row = this.niches.find((item) => item.id === id && item.tenantId === tenantId)
    return row ? { ...row } : null
  }

  async listNiches(tenantId: string): Promise<NicheRecord[]> {
    return this.niches.filter((item) => item.tenantId === tenantId).map((item) => ({ ...item }))
  }

  async listNetworks(tenantId: string): Promise<NetworkRecord[]> {
    return this.networks.filter((item) => item.tenantId === tenantId).map((item) => ({ ...item }))
  }

  async findSearchFacetCandidates(tenantId: string, probe: SearchFacetProbe): Promise<{ niches: NicheRecord[]; networks: NetworkRecord[] }> {
    const visible = (item: { tenantId: string; isPublicFacet: boolean; slug: string; name: string }) =>
      item.tenantId === tenantId && item.isPublicFacet && facetMatchesProbe(item, probe)
    return {
      niches: this.niches.filter(visible).map((item) => ({ ...item })),
      networks: this.networks.filter(visible).map((item) => ({ ...item })),
    }
  }

  async listByOwner(tenantId: string, ownerId: string): Promise<LinkRecord[]> {
    return this.links
      .filter((item) => item.tenantId === tenantId && item.ownerId === ownerId)
      .map((item) => ({ ...item }))
  }

  async listBlocklistTerms(tenantId: string): Promise<string[]> {
    return this.terms.filter((item) => item.tenantId === tenantId).map((item) => item.term)
  }

  async listBannedIdentifiers(tenantId: string): Promise<{ phones: string[]; emails: string[] }> {
    const identifiers = this.users
      .filter((user) => user.tenantId === tenantId && user.status === 'BANNED')
      .flatMap((user) => user.identifiers)
    return {
      phones: identifiers.filter((row) => row.kind === 'PHONE').map((row) => row.normalizedValue),
      emails: identifiers.filter((row) => row.kind === 'EMAIL').map((row) => row.normalizedValue),
    }
  }

  async listBannedUrls(tenantId: string): Promise<string[]> {
    const banned = new Set(
      this.users
        .filter((user) => user.tenantId === tenantId && user.status === 'BANNED')
        .map((user) => user.id),
    )
    return this.links
      .filter((link) => link.tenantId === tenantId && link.ownerId !== null && banned.has(link.ownerId))
      .map((link) => link.canonicalUrl)
  }

  async createWithinQuota(
    data: NewLinkData,
    decide: (openSlots: number) => { status: LinkStatus; runAi: boolean },
  ): Promise<LinkRecord> {
    const used = this.links.filter(
      (link) =>
        link.tenantId === data.tenantId &&
        link.ownerId === data.ownerId &&
        SLOT_STATUSES.includes(link.status) &&
        link.occupiesSlot,
    ).length
    if (this.links.some((link) => link.tenantId === data.tenantId && link.canonicalUrl === data.canonicalUrl && link.occupiesSlot)) {
      throw new DuplicateLinkError()
    }
    const { status } = decide(LINK_QUOTA - used)
    return this.addLink({ ...data, status })
  }
}

export class PrismaLinksRepository implements LinksRepository {
  constructor(readonly client: PrismaClient) {}

  async setOwnerVisibility(input: OwnerVisibilityInput) {
    return this.client.$transaction(async tx => {
      // Serialize with suspension and checkout, always locking the account before its link.
      await tx.$queryRaw`SELECT id FROM users WHERE id=${input.ownerId} AND "tenantId"=${input.tenantId} FOR UPDATE`
      const user = await tx.user.findFirst({ where: { id: input.ownerId, tenantId: input.tenantId }, include: { identifiers: true } })
      if (!user || !canSubmitLinkFromIdentifiers(user.status, user.identifiers)) throw new OwnerVisibilityError(403, 'Confirme seu e-mail e verifique o estado da conta.')
      await tx.$queryRaw`SELECT id FROM links WHERE id=${input.linkId} AND "tenantId"=${input.tenantId} AND "ownerId"=${input.ownerId} FOR UPDATE`
      const link = await tx.link.findFirst({ where: { id: input.linkId, tenantId: input.tenantId, ownerId: input.ownerId } })
      if (!link) throw new OwnerVisibilityError(404, 'Link não encontrado.')
      if (link.ownerHidden !== input.hidden) {
        await tx.link.update({ where: { id: link.id }, data: { ownerHidden: input.hidden } })
        await tx.auditLog.create({ data: { tenantId: input.tenantId, actorId: input.ownerId, action: 'link.visibility.updated', entityType: 'link', entityId: link.id, before: { ownerHidden: link.ownerHidden }, after: { ownerHidden: input.hidden }, requestId: input.requestId } })
      }
      return { id: link.id, ownerHidden: input.hidden }
    })
  }

  async findLinkById(id: string): Promise<LinkRecord | null> {
    const row = await this.client.link.findUnique({ where: { id }, include: seoReviewInclude })
    return row ? toLinkRecord(row) : null
  }

  async findSubmitter(tenantId: string, userId: string): Promise<SubmitterRecord | null> {
    const user = await this.client.user.findFirst({
      where: { id: userId, tenantId },
      include: { identifiers: true },
    })
    if (!user) {
      return null
    }
    return {
      id: user.id,
      tenantId: user.tenantId,
      name: user.name,
      role: user.role,
      status: user.status,
      identifiers: user.identifiers.map((row) => ({
        id: row.id,
        kind: row.kind,
        normalizedValue: row.normalizedValue,
        confirmedAt: row.confirmedAt,
        replacedAt: row.replacedAt,
      })),
    }
  }

  async findNetwork(tenantId: string, id: string): Promise<NetworkRecord | null> {
    return this.client.network.findFirst({
      where: { id, tenantId },
      select: { id: true, tenantId: true, name: true, slug: true, isPublicFacet: true, requiresAge: true, summary: true, knownHosts: true, updatedAt: true },
    })
  }

  async findNiche(tenantId: string, id: string): Promise<NicheRecord | null> {
    return this.client.niche.findFirst({
      where: { id, tenantId },
      select: {
        id: true,
        tenantId: true,
        name: true,
        slug: true,
        requiresAge: true,
        isPublicFacet: true,
        summary: true,
        updatedAt: true,
      },
    })
  }

  async listNetworks(tenantId: string): Promise<NetworkRecord[]> {
    return this.client.network.findMany({
      where: { tenantId },
      select: { id: true, tenantId: true, name: true, slug: true, isPublicFacet: true, requiresAge: true, summary: true, knownHosts: true, updatedAt: true },
    })
  }

  async findSearchFacetCandidates(tenantId: string, probe: SearchFacetProbe): Promise<{ niches: NicheRecord[]; networks: NetworkRecord[] }> {
    if (!probe.exact) return { niches: [], networks: [] }
    const keys = [...new Set([probe.exact, ...probe.tokens])]
    const pattern = probe.prefix ? `${escapeLikePrefix(probe.prefix)}%` : null
    const nameFold = Prisma.sql`lower(translate(name, ${FACET_ACCENTS}, ${FACET_PLAIN}))`
    const slugFold = Prisma.sql`lower(slug)`
    const matched = pattern
      ? Prisma.sql`${slugFold} IN (${Prisma.join(keys)}) OR ${nameFold} IN (${Prisma.join(keys)}) OR ${slugFold} LIKE ${pattern} ESCAPE '\\' OR ${nameFold} LIKE ${pattern} ESCAPE '\\'`
      : Prisma.sql`${slugFold} IN (${Prisma.join(keys)}) OR ${nameFold} IN (${Prisma.join(keys)})`
    const [niches, networks] = await Promise.all([
      this.client.$queryRaw<NicheRecord[]>`
        SELECT id, "tenantId", name, slug, "requiresAge", "isPublicFacet"
        FROM niches
        WHERE "tenantId" = ${tenantId} AND "isPublicFacet" = true AND (${matched})
      `,
      this.client.$queryRaw<NetworkRecord[]>`
        SELECT id, "tenantId", name, slug, "requiresAge", "isPublicFacet"
        FROM networks
        WHERE "tenantId" = ${tenantId} AND "isPublicFacet" = true AND (${matched})
      `,
    ])
    return { niches, networks }
  }

  async listByOwner(tenantId: string, ownerId: string): Promise<LinkRecord[]> {
    const rows = await this.client.link.findMany({ where: { tenantId, ownerId } })
    return rows.map((row) => toLinkRecord(row))
  }

  async listNiches(tenantId: string): Promise<NicheRecord[]> {
    return this.client.niche.findMany({
      where: { tenantId },
      select: {
        id: true,
        tenantId: true,
        name: true,
        slug: true,
        requiresAge: true,
        isPublicFacet: true,
        summary: true,
        updatedAt: true,
      },
    })
  }

  async substantiveCounts(tenantId: string): Promise<{
    niches: Array<{ id: string; count: number }>
    networks: Array<{ id: string; count: number }>
  }> {
    const [niches, networks] = await Promise.all([
      this.client.$queryRaw<Array<{ id: string; count: number }>>`
        SELECT l."nicheId" AS id, COUNT(*)::int AS count
        FROM links l
        JOIN niches n ON n.id = l."nicheId"
        LEFT JOIN users u ON u.id = l."ownerId"
        WHERE ${substantiveLinkFilter(tenantId)}
        GROUP BY l."nicheId"
      `,
      this.client.$queryRaw<Array<{ id: string; count: number }>>`
        SELECT l."networkId" AS id, COUNT(*)::int AS count
        FROM links l
        JOIN niches n ON n.id = l."nicheId"
        LEFT JOIN users u ON u.id = l."ownerId"
        WHERE ${substantiveLinkFilter(tenantId)}
        GROUP BY l."networkId"
      `,
    ])
    return {
      niches: niches.map((row) => ({ id: row.id, count: Number(row.count) })),
      networks: networks.map((row) => ({ id: row.id, count: Number(row.count) })),
    }
  }

  async listPublicSitemapLinks(tenantId: string): Promise<SitemapLinkRef[]> {
    const rows = await this.client.$queryRaw<Array<{ id: string; nicheId: string; updatedAt: Date }>>`
      SELECT l.id, l."nicheId", l."updatedAt"
      FROM links l
      JOIN niches n ON n.id = l."nicheId"
      LEFT JOIN users u ON u.id = l."ownerId"
      WHERE l."tenantId" = ${tenantId}
        AND l.status = 'PUBLISHED'
        AND l."ownerHidden" = false
        AND n."tenantId" = ${tenantId}
        AND n."isPublicFacet" = true
        AND n."requiresAge" = false
        AND (l."ownerId" IS NULL OR (u."tenantId" = ${tenantId} AND u.status <> 'BANNED'))
      ORDER BY l."updatedAt" DESC
      LIMIT ${SITEMAP_LINK_CAP}
    `
    return rows.map((row) => ({
      id: row.id,
      nicheId: row.nicheId,
      updatedAt: row.updatedAt instanceof Date ? row.updatedAt : new Date(row.updatedAt),
    }))
  }

  async listSeoLinks(tenantId: string): Promise<LinkRecord[]> {
    const rows = await this.client.link.findMany({
      include: seoReviewInclude,
      where: {
        tenantId, ownerHidden: false, status: 'PUBLISHED',
        niche: { tenantId, isPublicFacet: true },
        network: { tenantId, isPublicFacet: true },
        OR: [{ ownerId: null }, { owner: { tenantId, status: 'ACTIVE' } }],
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      take: SITEMAP_LINK_CAP,
    })
    return rows.map(toLinkRecord)
  }

  async updateFacetSummary(input: {
    kind: 'niche' | 'network'
    id: string
    tenantId: string
    summary: string | null
  }): Promise<NicheRecord | NetworkRecord | null> {
    if (input.kind === 'niche') {
      const result = await this.client.niche.updateMany({
        where: { id: input.id, tenantId: input.tenantId },
        data: { summary: input.summary },
      })
      if (result.count === 0) return null
      return this.findNiche(input.tenantId, input.id)
    }
    const result = await this.client.network.updateMany({
      where: { id: input.id, tenantId: input.tenantId },
      data: { summary: input.summary },
    })
    if (result.count === 0) return null
    return this.findNetwork(input.tenantId, input.id)
  }

  async listBlocklistTerms(tenantId: string): Promise<string[]> {
    const rows = await this.client.blocklistTerm.findMany({
      where: { tenantId },
      select: { term: true },
    })
    return rows.map((row) => row.term)
  }

  async listBannedIdentifiers(tenantId: string): Promise<{ phones: string[]; emails: string[] }> {
    const rows = await this.client.userIdentifier.findMany({
      where: { tenantId, user: { tenantId, status: 'BANNED' } },
      select: { kind: true, normalizedValue: true },
    })
    return {
      phones: rows.filter((row) => row.kind === 'PHONE').map((row) => row.normalizedValue),
      emails: rows.filter((row) => row.kind === 'EMAIL').map((row) => row.normalizedValue),
    }
  }

  async listBannedUrls(tenantId: string): Promise<string[]> {
    const rows = await this.client.link.findMany({
      where: { tenantId, owner: { tenantId, status: 'BANNED' } },
      select: { canonicalUrl: true },
    })
    return rows.map((row) => row.canonicalUrl)
  }

  async createWithinQuota(
    data: NewLinkData,
    decide: (openSlots: number) => { status: LinkStatus; runAi: boolean },
  ): Promise<LinkRecord> {
    return this.client.$transaction(
      async (tx) => {
        const used = await tx.link.count({
          where: {
            tenantId: data.tenantId,
            ownerId: data.ownerId,
            status: { in: SLOT_STATUSES },
            occupiesSlot: true,
          },
        })
        const duplicate = await tx.link.findFirst({
          where: { tenantId: data.tenantId, canonicalUrl: data.canonicalUrl, occupiesSlot: true },
          select: { id: true },
        })
        if (duplicate) throw new DuplicateLinkError()
        const { status, runAi } = decide(LINK_QUOTA - used)
        const { media, ...linkData } = data
        const created = await tx.link.create({ data: { ...linkData, status, occupiesSlot: true } })
        if (media?.length) await insertLinkMedia(tx, created.tenantId, created.id, media)
        if (status === 'PENDING_MODERATION') {
          if (runAi) {
            const config = await tx.config.findUnique({ where: { tenantId_key: { tenantId: created.tenantId, key: 'MODERATION_AUTO_APPROVE_THRESHOLD' } } })
            if (config?.value.trim() && Number(config.value) === 0) {
              const published = await publishPendingSubmission(tx, created.id, { verdict: null, threshold: 0 })
              if (published) return toLinkRecord(published)
            }
          }
          const review = await tx.moderationCase.create({ data: { tenantId: created.tenantId, linkId: created.id } })
          await queueCaseReview(tx, review.id)
        }
        return toLinkRecord(created)
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    )
  }

  async updateLinkModeration(linkId: string, patch: LinkModerationPatch): Promise<LinkRecord | null> {
    const existing = await this.client.link.findUnique({ where: { id: linkId } })
    if (!existing) return null
    const before = linkEmbedSnapshot(existing)
    const data: Prisma.LinkUncheckedUpdateInput = {
      status: patch.status,
      occupiesSlot: patch.occupiesSlot,
    }
    if (patch.name !== undefined) data.name = patch.name
    if (patch.description !== undefined) data.description = patch.description
    if (patch.networkId !== undefined) data.networkId = patch.networkId
    if (patch.nicheId !== undefined) data.nicheId = patch.nicheId
    if (patch.status === 'PUBLISHED') {
      data.everPublished = true
      data.approvedName = patch.name ?? existing.name
      data.approvedDescription = patch.description ?? existing.description
    }
    const updated = await this.client.$transaction(async (tx) => {
      const row = await tx.link.update({ where: { id: linkId }, data })
      if (row.status === 'PENDING_MODERATION') {
        const review = await tx.moderationCase.findFirst({ where: { linkId, closedAt: null } })
        if (review) await queueCaseReview(tx, review.id)
      }
      const after = linkEmbedSnapshot(row)
      if (shouldEnqueueEmbedLink(before, after)) {
        await tx.link.update({ where: { id: linkId }, data: { embeddingState: 'PENDING' } })
        await tx.embeddingJob.create({
          data: {
            tenantId: row.tenantId,
            linkId,
            snapshotName: after.name,
            snapshotDescription: after.description,
            snapshotNetworkId: after.networkId,
            snapshotNicheId: after.nicheId,
          },
        })
      }
      return row
    })
    const after = linkEmbedSnapshot(updated)
    if (shouldEnqueueEmbedLink(before, after)) {
      scheduleEmbedding(linkId, after)
    }
    return toLinkRecord(updated)
  }

  async createNiche(input: {
    tenantId: string
    name: string
    slug: string
    requiresAge: boolean
  }): Promise<NicheRecord> {
    return this.client.niche.create({
      data: { ...input, isPublicFacet: !input.requiresAge },
      select: NICHE_SELECT,
    })
  }

  async updateNicheFacet(input: {
    id: string
    tenantId: string
    isPublicFacet: boolean
  }): Promise<NicheRecord | null> {
    const result = await this.client.niche.updateMany({
      where: { id: input.id, tenantId: input.tenantId },
      data: { isPublicFacet: input.isPublicFacet },
    })
    if (result.count === 0) return null
    return this.findNiche(input.tenantId, input.id)
  }

  async applyBan(input: {
    userId: string
    tenantId: string
    actorId: string
    requestId: string
    reason?: string
  }): Promise<{ userStatus: 'BANNED'; refunds: [] } | null> {
    return this.client.$transaction(async (tx) => {
      const user = await tx.user.findFirst({ where: { id: input.userId, tenantId: input.tenantId } })
      if (!user) return null
      const links = await tx.link.findMany({ where: { ownerId: input.userId, tenantId: input.tenantId } })
      const promotions = await tx.promotion.findMany({
        where: { tenantId: input.tenantId, link: { ownerId: input.userId } },
      })
      const result = banAccount({
        links: links.map((row) => ({ id: row.id, status: row.status })),
        promotions: promotions.map((row) => ({ id: row.id, status: row.status })),
      })
      await tx.user.update({ where: { id: user.id }, data: { status: 'BANNED' } })
      for (const link of result.links) {
        await tx.link.update({
          where: { id: link.id },
          data: { status: link.status, occupiesSlot: false },
        })
      }
      for (const promotion of result.promotions) {
        if (promotion.status === 'CANCELLED') {
          await tx.promotion.update({ where: { id: promotion.id }, data: { status: 'CANCELLED' } })
        }
      }
      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          actorId: input.actorId,
          action: 'account.ban',
          entityType: 'User',
          entityId: input.userId,
          before: { status: user.status },
          after: { status: 'BANNED', reason: input.reason ?? null, refunds: [] },
          requestId: input.requestId,
        },
      })
      return { userStatus: result.userStatus, refunds: result.refunds }
    })
  }

  async cancelActivePromotions(tenantId: string, linkId: string): Promise<number> {
    const result = await this.client.promotion.updateMany({
      where: { tenantId, linkId, status: { in: ['ACTIVE', 'PAUSED'] } },
      data: { status: 'CANCELLED' },
    })
    return result.count
  }
}

const NICHE_SELECT = {
  id: true,
  tenantId: true,
  name: true,
  slug: true,
  requiresAge: true,
  isPublicFacet: true,
  summary: true,
  updatedAt: true,
} as const

function substantiveLinkFilter(tenantId: string): Prisma.Sql {
  return Prisma.sql`
    l."tenantId" = ${tenantId}
    AND l.status = 'PUBLISHED'
    AND l."ownerHidden" = false
    AND n."requiresAge" = false
    AND (l."ownerId" IS NULL OR u.status <> 'BANNED')
    AND char_length(btrim(l.description)) >= 80
    AND btrim(l.description) <> btrim(l.name)
  `
}

function groupFacetCounts(rows: Array<{ nicheId: string; networkId: string }>): {
  niches: Array<{ id: string; count: number }>
  networks: Array<{ id: string; count: number }>
} {
  const niches = new Map<string, number>()
  const networks = new Map<string, number>()
  for (const row of rows) {
    niches.set(row.nicheId, (niches.get(row.nicheId) ?? 0) + 1)
    networks.set(row.networkId, (networks.get(row.networkId) ?? 0) + 1)
  }
  return {
    niches: [...niches].map(([id, count]) => ({ id, count })),
    networks: [...networks].map(([id, count]) => ({ id, count })),
  }
}

const seoReviewInclude = { moderationCases: { select: { id: true, updatedAt: true, closedAt: true }, orderBy: { id: 'asc' as const } } } as const

function toLinkRecord(row: PrismaLink & { moderationCases?: Array<{ id: string; updatedAt: Date; closedAt: Date | null }> }): LinkRecord {
  return {
    id: row.id,
    tenantId: row.tenantId,
    ownerId: row.ownerId,
    canonicalUrl: row.canonicalUrl,
    name: row.name,
    description: row.description,
    cityId: row.cityId,
    languageTag: row.languageTag,
    modality: row.modality,
    discoveryVersion: row.discoveryVersion,
    mediaVersion: row.mediaVersion,
    moderationRevision: row.moderationCases ? JSON.stringify(row.moderationCases.map(review => [review.id, review.updatedAt.toISOString(), review.closedAt?.toISOString() ?? null])) : undefined,
    networkId: row.networkId,
    nicheId: row.nicheId,
    otherNote: row.otherNote,
    ownerHidden: row.ownerHidden,
    status: row.status,
    occupiesSlot: row.occupiesSlot,
    everPublished: row.everPublished,
    approvedName: row.approvedName,
    approvedDescription: row.approvedDescription,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

let linksRepository: LinksRepository =
  process.env.NODE_ENV === 'test'
    ? InMemoryLinksRepository.seeded()
    : new PrismaLinksRepository(prisma)

export function getLinksRepository(): LinksRepository {
  return linksRepository
}

export function setLinksRepositoryForTest(repository: LinksRepository): void {
  if (process.env.NODE_ENV !== 'test') return
  linksRepository = repository
}

export function resetLinksRepositoryForTest(): void {
  if (process.env.NODE_ENV !== 'test') {
    return
  }
  const repo = linksRepository
  if (repo instanceof InMemoryLinksRepository) {
    repo.reset()
  }
}
