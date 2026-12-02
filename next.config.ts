import type { NextConfig } from 'next'

const config: NextConfig = {
  serverExternalPackages: ['@electric-sql/pglite'],
  images: { localPatterns: [{ pathname: '/api/images/**' }] },
}
export default config
