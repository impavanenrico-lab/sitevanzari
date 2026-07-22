// src/app/admin/products/[id]/edit/page.tsx
import { notFound } from 'next/navigation'
import ProductForm from '@/components/admin/ProductForm'
import { updateProduct } from '@/actions/products'
import { createClient, requireAdmin } from '@/lib/supabase/server'

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireAdmin()
  const { id } = await params
  const supabase = await createClient()

  const [{ data: product }, { data: categories }] = await Promise.all([
    supabase.from('products').select('*').eq('id', id).single(),
    supabase.from('categories').select('id, name'),
  ])
  if (!product) notFound()

  // Bind the product id so ProductForm can call it with (prevState, formData).
  const boundUpdate = updateProduct.bind(null, id)

  return (
    <section className="p-6">
      <h1 className="mb-6 text-2xl font-bold">Edit product</h1>
      <ProductForm action={boundUpdate} product={product} categories={categories ?? []} />
    </section>
  )
}
