// src/app/admin/layout.tsx — shell pentru zona de admin (verifica rolul din nou)
import Link from 'next/link'
import { requireAdmin } from '@/lib/supabase/server'
import { logout } from '@/actions/auth'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await requireAdmin() // middleware pazeste deja /admin; aici e verificarea dubla

  return (
    <div className="min-h-screen">
      <aside className="flex items-center justify-between border-b bg-white px-6 py-3">
        <div className="flex items-center gap-6">
          <Link href="/admin/products" className="font-bold">Admin</Link>
          <Link href="/admin/products" className="text-sm text-gray-600 hover:text-gray-900">Produse</Link>
          <Link href="/" className="text-sm text-gray-600 hover:text-gray-900">Vezi magazinul</Link>
        </div>
        <form action={logout}>
          <button className="text-sm text-red-600 hover:underline">Log out</button>
        </form>
      </aside>
      <div className="mx-auto max-w-6xl">{children}</div>
    </div>
  )
}
