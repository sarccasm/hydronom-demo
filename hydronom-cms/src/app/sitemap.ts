import type { MetadataRoute } from 'next'
import { getPayload } from 'payload'
import config from '@payload-config'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '')
  const payload = await getPayload({ config })
  const [products, categories] = await Promise.all([
    payload.find({
      collection: 'products',
      depth: 0,
      pagination: false,
      select: { slug: true, updatedAt: true },
      overrideAccess: false,
    }),
    payload.find({
      collection: 'categories',
      depth: 0,
      pagination: false,
      select: { slug: true, updatedAt: true },
      overrideAccess: false,
    }),
  ])

  function entries(docs: Array<{ slug?: unknown; updatedAt?: unknown }>, prefix: string) {
    return docs.flatMap(({ slug, updatedAt }) => {
      if (typeof slug !== 'string' || !slug) return []
      return [{
        url: siteUrl + prefix + encodeURIComponent(slug),
        lastModified: typeof updatedAt === 'string' ? updatedAt : undefined,
      }]
    })
  }

  const staticPages = [
    '/katalog', '/akcii', '/brendy', '/pro-kompaniyu', '/dostavka-ta-oplata',
    '/harantiya', '/kontakty', '/dlya-profesionaliv',
  ]

  return [
    { url: siteUrl + '/' },
    ...staticPages.map((path) => ({ url: siteUrl + path })),
    ...entries(products.docs, '/product/'),
    ...entries(categories.docs, '/c/'),
  ]
}