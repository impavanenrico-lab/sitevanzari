// src/components/admin/ProductForm.tsx
'use client'

import { useState } from 'react'
import { useFormState, useFormStatus } from 'react-dom'
import type { ProductState } from '@/actions/products'

type Category = { id: string; name: string }

type Product = {
  id: string
  title: string
  description: string | null
  price: number
  stock: number
  category_id: string | null
  image_url: string | null
  image_path: string | null
}

type Props = {
  // Server Action bound in the page: createProduct OR updateProduct.bind(null, id)
  action: (prev: ProductState, formData: FormData) => Promise<ProductState>
  categories?: Category[]
  product?: Product // present when editing
}

function SubmitButton({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
    >
      {pending ? 'Saving…' : editing ? 'Save changes' : 'Add product'}
    </button>
  )
}

export default function ProductForm({ action, categories = [], product }: Props) {
  const [state, formAction] = useFormState<ProductState, FormData>(action, undefined)
  const [preview, setPreview] = useState<string | null>(product?.image_url ?? null)
  const editing = Boolean(product)

  return (
    <form action={formAction} className="max-w-2xl space-y-6">
      {/* keep old image path so update can clean it up */}
      {product?.image_path && (
        <input type="hidden" name="currentImagePath" value={product.image_path} />
      )}

      {/* Title */}
      <div>
        <label htmlFor="title" className="mb-1 block text-sm font-medium">
          Product Title
        </label>
        <input
          id="title" name="title" type="text" required
          defaultValue={product?.title}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-indigo-500 focus:outline-none"
        />
      </div>

      {/* Manual text description */}
      <div>
        <label htmlFor="description" className="mb-1 block text-sm font-medium">
          Description
        </label>
        <textarea
          id="description" name="description" rows={6} required
          defaultValue={product?.description ?? ''}
          placeholder="Write the product description…"
          className="w-full resize-y rounded-lg border border-gray-300 px-3 py-2 focus:border-indigo-500 focus:outline-none"
        />
      </div>

      {/* Price + Stock */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="price" className="mb-1 block text-sm font-medium">Price</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
            <input
              id="price" name="price" type="number" step="0.01" min="0" required
              defaultValue={product?.price}
              className="w-full rounded-lg border border-gray-300 py-2 pl-7 pr-3 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label htmlFor="stock" className="mb-1 block text-sm font-medium">Stock</label>
          <input
            id="stock" name="stock" type="number" min="0" step="1" required
            defaultValue={product?.stock ?? 0}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Category (optional) */}
      {categories.length > 0 && (
        <div>
          <label htmlFor="categoryId" className="mb-1 block text-sm font-medium">Category</label>
          <select
            id="categoryId" name="categoryId"
            defaultValue={product?.category_id ?? ''}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">— none —</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* Image upload with live preview */}
      <div>
        <label htmlFor="image" className="mb-1 block text-sm font-medium">
          Product Image {editing && <span className="text-gray-500">(leave empty to keep current)</span>}
        </label>
        <input
          id="image" name="image" type="file" accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0]
            setPreview(file ? URL.createObjectURL(file) : product?.image_url ?? null)
          }}
          className="block w-full text-sm text-gray-600 file:mr-4 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-indigo-700 hover:file:bg-indigo-100"
        />
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt="Preview"
            className="mt-3 h-40 w-40 rounded-lg border object-cover"
          />
        )}
      </div>

      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}

      <div className="flex items-center gap-3">
        <SubmitButton editing={editing} />
      </div>
    </form>
  )
}
