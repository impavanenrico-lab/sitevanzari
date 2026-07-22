/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone', // necesar pentru Dockerfile; inofensiv pe Vercel
  images: {
    remotePatterns: [
      // imaginile produselor din Supabase Storage
      { protocol: 'https', hostname: '*.supabase.co' },
    ],
  },
}

module.exports = nextConfig
