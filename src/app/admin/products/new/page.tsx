// src/app/admin/products/new/page.tsx
import ProductForm from '@/components/admin/ProductForm'
import { createProduct } from '@/actions/products'
import { createClient, requireAdmin } from '@/lib/supabase/server'

export default async function NewProductPage() {
  await requireAdmin() // belt-and-suspenders (middleware already guards /admin)
  const supabase = await createClient()
  const { data: categories } = await supabase.from('categories').select('id, name')

  return (
    <section className="p-6">
      <h1 className="mb-6 text-2xl font-bold">Add product</h1>
      <ProductForm action={createProduct} categories={categories ?? []} />
    </section>
  )
}
