// src/app/page.tsx — pagina principala (storefront)
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const supabase = await createClient()
  const { data: products } = await supabase
    .from('products')
    .select('id, title, slug, price, image_url')
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(24)

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Proiect Vanzari</h1>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/login" className="text-indigo-600 hover:underline">Log in</Link>
          <Link href="/signup" className="rounded-lg bg-indigo-600 px-3 py-1.5 text-white hover:bg-indigo-700">
            Sign up
          </Link>
        </nav>
      </header>

      {(!products || products.length === 0) ? (
        <p className="rounded-lg border border-dashed p-10 text-center text-gray-500">
          Niciun produs încă. Adaugă primul din <Link href="/admin/products/new" className="text-indigo-600 underline">panoul de admin</Link>.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <Link
              key={p.id}
              href={`/product/${p.slug}`}
              className="group rounded-xl border bg-white p-3 transition hover:shadow-md"
            >
              <div className="mb-3 aspect-square overflow-hidden rounded-lg bg-gray-100">
                {p.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.image_url}
                    alt={p.title}
                    className="h-full w-full object-cover transition group-hover:scale-105"
                  />
                )}
              </div>
              <h2 className="line-clamp-2 text-sm font-medium">{p.title}</h2>
              <p className="mt-1 font-semibold text-indigo-600">
                {Number(p.price).toFixed(2)} lei
              </p>
            </Link>
          ))}
        </div>
      )}
    </main>
  )
}
