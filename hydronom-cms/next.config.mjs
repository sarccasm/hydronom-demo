import { withPayload } from '@payloadcms/next/withPayload'

const isProduction = process.env.NODE_ENV === 'production'

// Статична демонстраційна версія для GitHub Pages (див. scripts/build-static-demo.mjs).
// Збирається окремо від робочого сайту: інша адреса, окрема тека збірки.
const isStaticDemo = process.env.DEMO_STATIC === 'true'
const demoBasePath = process.env.DEMO_BASE_PATH ?? '/hydronom-demo/preview'

/** Заголовки безпеки для всіх відповідей. */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  // Забороняє вбудовувати сайт у чужі сторінки, чужі форми й плагіни; скрипти не обмежує.
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  ...(isProduction ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }] : []),
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_BASE_PATH: isStaticDemo ? demoBasePath : '',
    NEXT_PUBLIC_DEMO: isStaticDemo ? 'true' : 'false',
  },
  ...(isStaticDemo ? { basePath: demoBasePath, trailingSlash: true, distDir: '.next-demo' } : {}),
  images: {
    unoptimized: true,
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
}

export default withPayload(nextConfig)
