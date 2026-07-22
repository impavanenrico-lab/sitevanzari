// src/actions/products.ts
'use server'

import { z } from 'zod'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient, requireAdmin } from '@/lib/supabase/server'

export type ProductState = { error?: string } | undefined

const BUCKET = 'product-images'

const ProductSchema = z.object({
  title: z.string().min(2, 'Title is too short'),
  description: z.string().min(1, 'Description is required'), // manual text description
  price: z.coerce.number().positive('Price must be greater than 0'),
  stock: z.coerce.number().int().min(0, 'Stock cannot be negative'),
  categoryId: z.string().uuid().optional(),
})

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

// Uploads a File to Storage, returns { path, url } or null if no file given.
async function uploadImage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  image: File | null,
) {
  if (!image || image.size === 0) return null

  const ext = image.name.split('.').pop() ?? 'jpg'
  const path = `products/${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, image, { cacheControl: '3600', upsert: false })
  if (error) throw new Error(error.message)

  const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
  return { path, url }
}

// ---- CREATE ----------------------------------------------------------------
export async function createProduct(
  _prev: ProductState,
  formData: FormData,
): Promise<ProductState> {
  await requireAdmin()
  const supabase = await createClient()

  const parsed = ProductSchema.safeParse({
    title: formData.get('title'),
    description: formData.get('description'),
    price: formData.get('price'),
    stock: formData.get('stock'),
    categoryId: (formData.get('categoryId') as string) || undefined,
  })
  if (!parsed.success) return { error: parsed.error.errors[0].message }

  let uploaded: { path: string; url: string } | null = null
  try {
    uploaded = await uploadImage(supabase, formData.get('image') as File | null)
  } catch (e) {
    return { error: (e as Error).message }
  }

  const { error } = await supabase.from('products').insert({
    title: parsed.data.title,
    slug: slugify(parsed.data.title),
    description: parsed.data.description,
    price: parsed.data.price,
    stock: parsed.data.stock,
    category_id: parsed.data.categoryId ?? null,
    image_url: uploaded?.url ?? null,
    image_path: uploaded?.path ?? null,
  })

  if (error) {
    // Roll back the orphaned upload if the DB insert failed.
    if (uploaded) await supabase.storage.from(BUCKET).remove([uploaded.path])
    return { error: error.message }
  }

  revalidatePath('/admin/products')
  redirect('/admin/products')
}

// ---- UPDATE ----------------------------------------------------------------
export async function updateProduct(
  id: string,
  _prev: ProductState,
  formData: FormData,
): Promise<ProductState> {
  await requireAdmin()
  const supabase = await createClient()

  const parsed = ProductSchema.safeParse({
    title: formData.get('title'),
    description: formData.get('description'),
    price: formData.get('price'),
    stock: formData.get('stock'),
    categoryId: (formData.get('categoryId') as string) || undefined,
  })
  if (!parsed.success) return { error: parsed.error.errors[0].message }

  const update: Record<string, unknown> = {
    title: parsed.data.title,
    slug: slugify(parsed.data.title),
    description: parsed.data.description,
    price: parsed.data.price,
    stock: parsed.data.stock,
    category_id: parsed.data.categoryId ?? null,
  }

  // Only replace the image if a new file was provided.
  const image = formData.get('image') as File | null
  if (image && image.size > 0) {
    try {
      const uploaded = await uploadImage(supabase, image)
      if (uploaded) {
        update.image_url = uploaded.url
        update.image_path = uploaded.path
        // Remove the old file if we have its path.
        const oldPath = formData.get('currentImagePath') as string | null
        if (oldPath) await supabase.storage.from(BUCKET).remove([oldPath])
      }
    } catch (e) {
      return { error: (e as Error).message }
    }
  }

  const { error } = await supabase.from('products').update(update).eq('id', id)
  if (error) return { error: error.message }

  revalidatePath('/admin/products')
  redirect('/admin/products')
}

// ---- DELETE ----------------------------------------------------------------
export async function deleteProduct(id: string, imagePath?: string | null) {
  await requireAdmin()
  const supabase = await createClient()

  const { error } = await supabase.from('products').delete().eq('id', id)
  if (error) throw new Error(error.message)

  if (imagePath) await supabase.storage.from(BUCKET).remove([imagePath])
  revalidatePath('/admin/products')
}
