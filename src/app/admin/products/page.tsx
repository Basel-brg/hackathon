"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { fetchJson } from "@/lib/api-client";
import { useAuth } from "@/modules/auth/AuthProvider";
import { formatPrice } from "@/lib/format";
import { uploadCatalogImage } from "@/lib/storage-upload";
import { CATEGORIES } from "@/modules/catalog/catalog.schemas";
import type {
  AdminProductDto,
  CategoryValue,
  ProductCreateInput,
} from "@/modules/catalog/catalog.schemas";

type VariantRow = { size: string; stock: string };

const CLOTHING_SIZES = ["S", "M", "L", "XL"];
const SNEAKER_SIZES = ["40", "41", "42", "43", "44"];

function toCategory(value: string): CategoryValue | null {
  return CATEGORIES.find((c) => c === value) ?? null;
}

function presetRows(category: CategoryValue): VariantRow[] {
  const sizes = category === "SNEAKER" ? SNEAKER_SIZES : CLOTHING_SIZES;
  return sizes.map((size) => ({ size, stock: "10" }));
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const inputClass =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm focus:border-[#171717] focus:outline-none";
const btnPrimary =
  "rounded-full bg-[#171717] px-5 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50";
const btnGhost =
  "rounded-full border border-neutral-300 bg-white px-4 py-2 text-sm font-medium hover:border-[#171717] disabled:opacity-50";

export default function AdminProductsPage() {
  const { idToken } = useAuth();
  const [products, setProducts] = useState<AdminProductDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategoryValue | "ALL">("ALL");

  // form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<CategoryValue>("HOODIE");
  const [priceDollars, setPriceDollars] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [secondaryImageUrls, setSecondaryImageUrls] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [rows, setRows] = useState<VariantRow[]>(presetRows("HOODIE"));
  const [rowsTouched, setRowsTouched] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setQ(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    if (!idToken) return;
    setLoading(true);
    setListError(null);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (categoryFilter !== "ALL") params.set("category", categoryFilter);
      const qs = params.toString();
      const res = await fetchJson<{ products: AdminProductDto[] }>(
        `/api/admin/products${qs ? `?${qs}` : ""}`,
        { token: idToken },
      );
      setProducts(res.products);
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Failed to load products");
    } finally {
      setLoading(false);
    }
  }, [q, categoryFilter, idToken]);

  useEffect(() => {
    void load();
  }, [load]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setSlug("");
    setSlugTouched(false);
    setDescription("");
    setCategory("HOODIE");
    setPriceDollars("");
    setImageUrl("");
    setSecondaryImageUrls([]);
    setIsActive(true);
    setRows(presetRows("HOODIE"));
    setRowsTouched(false);
    setFormError(null);
  }

  function openCreate() {
    resetForm();
    setFormOpen(true);
  }

  function openEdit(p: AdminProductDto) {
    setEditingId(p.id);
    setName(p.name);
    setSlug(p.slug);
    setSlugTouched(true);
    setDescription(p.description);
    setCategory(p.category);
    setPriceDollars((p.priceCents / 100).toFixed(2));
    setImageUrl(p.imageUrl);
    setSecondaryImageUrls(p.secondaryImageUrls);
    setIsActive(p.isActive);
    setRows(p.variants.map((v) => ({ size: v.size, stock: String(v.stock) })));
    setRowsTouched(true);
    setFormError(null);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    resetForm();
  }

  function onNameChange(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  function onCategoryChange(value: string) {
    const next = toCategory(value);
    if (!next) return;
    setCategory(next);
    if (!rowsTouched) setRows(presetRows(next));
  }

  function updateRow(index: number, patch: Partial<VariantRow>) {
    setRowsTouched(true);
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  async function onImageSelected(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setFormError(null);
    try {
      const url = await uploadCatalogImage(file);
      setImageUrl(url);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const price = Number.parseFloat(priceDollars);
    if (!Number.isFinite(price) || price <= 0) {
      setFormError("Enter a price greater than 0.");
      return;
    }
    if (!imageUrl) {
      setFormError("Upload a product image.");
      return;
    }
    const variants: { size: string; stock: number }[] = [];
    for (const r of rows) {
      const size = r.size.trim();
      const stock = Number.parseInt(r.stock, 10);
      if (!size || !Number.isInteger(stock) || stock < 0) {
        setFormError("Every size needs a name and a stock of 0 or more.");
        return;
      }
      variants.push({ size, stock });
    }
    if (variants.length === 0) {
      setFormError("Add at least one size.");
      return;
    }
    if (new Set(variants.map((v) => v.size)).size !== variants.length) {
      setFormError("Sizes must be unique.");
      return;
    }

    const body: ProductCreateInput = {
      slug: slug.trim(),
      name: name.trim(),
      description: description.trim(),
      category,
      priceCents: Math.round(price * 100),
      imageUrl,
      secondaryImageUrls,
      isActive,
      variants,
    };

    setSaving(true);
    try {
      const url = editingId ? `/api/admin/products/${editingId}` : "/api/admin/products";
      await fetchJson<{ product: AdminProductDto }>(url, {
        method: editingId ? "PATCH" : "POST",
        token: idToken,
        body: JSON.stringify(body),
      });
      setNotice(editingId ? "Product updated." : "Product created.");
      closeForm();
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(p: AdminProductDto) {
    if (!window.confirm(`Delete "${p.name}"? If it has past orders it will be archived instead.`)) return;
    setNotice(null);
    try {
      const res = await fetchJson<{ result: "deleted" | "archived" }>(`/api/admin/products/${p.id}`, {
        method: "DELETE",
        token: idToken,
      });
      setNotice(
        res.result === "deleted"
          ? `"${p.name}" was deleted.`
          : `"${p.name}" has past orders, so it was archived (hidden from the store) instead of deleted.`,
      );
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Products</h1>
        <button type="button" className={btnPrimary} onClick={openCreate}>
          New product
        </button>
      </div>

      {notice && (
        <p role="status" className="mt-4 rounded-lg border border-neutral-200 bg-white px-4 py-3 text-sm">
          {notice}
        </p>
      )}

      {formOpen && (
        <form
          onSubmit={onSubmit}
          aria-label={editingId ? "Edit product" : "Create product"}
          className="mt-6 space-y-5 rounded-2xl border border-neutral-200 bg-white p-5"
        >
          <h2 className="text-lg font-semibold">{editingId ? "Edit product" : "New product"}</h2>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="p-name" className="mb-1 block text-sm font-medium">Name</label>
              <input id="p-name" required className={inputClass} value={name} onChange={(e) => onNameChange(e.target.value)} />
            </div>
            <div>
              <label htmlFor="p-slug" className="mb-1 block text-sm font-medium">Slug</label>
              <input
                id="p-slug"
                required
                className={inputClass}
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="p-desc" className="mb-1 block text-sm font-medium">Description</label>
              <textarea id="p-desc" required rows={3} className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div>
              <label htmlFor="p-cat" className="mb-1 block text-sm font-medium">Category</label>
              <select id="p-cat" className={inputClass} value={category} onChange={(e) => onCategoryChange(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="p-price" className="mb-1 block text-sm font-medium">Price (USD)</label>
              <input
                id="p-price"
                required
                inputMode="decimal"
                placeholder="49.90"
                className={inputClass}
                value={priceDollars}
                onChange={(e) => setPriceDollars(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="p-image" className="mb-1 block text-sm font-medium">Image</label>
            <input
              id="p-image"
              type="file"
              accept="image/*"
              className="text-sm"
              onChange={(e) => void onImageSelected(e.target.files?.[0])}
            />
            {uploading && <p className="mt-1 text-xs text-neutral-500">Uploading…</p>}
            {imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt="Product preview" className="mt-3 h-40 w-32 rounded-lg border border-neutral-200 object-cover" />
            )}
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Sizes & stock</legend>
            <div className="space-y-2">
              {rows.map((r, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    aria-label={`Size ${i + 1}`}
                    className={`${inputClass} max-w-28`}
                    value={r.size}
                    onChange={(e) => updateRow(i, { size: e.target.value })}
                  />
                  <input
                    aria-label={`Stock for size ${r.size || i + 1}`}
                    type="number"
                    min={0}
                    className={`${inputClass} max-w-28`}
                    value={r.stock}
                    onChange={(e) => updateRow(i, { stock: e.target.value })}
                  />
                  <button
                    type="button"
                    className="text-sm text-red-600 hover:underline"
                    onClick={() => {
                      setRowsTouched(true);
                      setRows((prev) => prev.filter((_, idx) => idx !== i));
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                className={btnGhost}
                onClick={() => {
                  setRowsTouched(true);
                  setRows((prev) => [...prev, { size: "", stock: "0" }]);
                }}
              >
                Add size
              </button>
              <button
                type="button"
                className={btnGhost}
                onClick={() => {
                  setRowsTouched(true);
                  setRows(presetRows(category));
                }}
              >
                Reset to {category === "SNEAKER" ? "40–44" : "S–XL"}
              </button>
            </div>
          </fieldset>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Active (visible in the store)
          </label>

          {formError && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {formError}
            </p>
          )}

          <div className="flex gap-2">
            <button type="submit" className={btnPrimary} disabled={saving || uploading}>
              {saving ? "Saving…" : editingId ? "Save changes" : "Create product"}
            </button>
            <button type="button" className={btnGhost} onClick={closeForm}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <div>
          <label htmlFor="f-search" className="sr-only">Search products</label>
          <input
            id="f-search"
            type="search"
            placeholder="Search products…"
            className={`${inputClass} w-64`}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="f-cat" className="sr-only">Filter by category</label>
          <select
            id="f-cat"
            className={`${inputClass} w-44`}
            value={categoryFilter}
            onChange={(e) => {
              const next = toCategory(e.target.value);
              setCategoryFilter(next ?? "ALL");
            }}
          >
            <option value="ALL">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {listError && (
        <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {listError}
        </p>
      )}

      <div className="mt-4 overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-neutral-200 text-xs uppercase tracking-wide text-neutral-500">
            <tr>
              <th scope="col" className="px-4 py-3">Product</th>
              <th scope="col" className="px-4 py-3">Category</th>
              <th scope="col" className="px-4 py-3">Price</th>
              <th scope="col" className="px-4 py-3">Stock</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-neutral-500">Loading…</td></tr>
            ) : products.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-neutral-500">No products found.</td></tr>
            ) : (
              products.map((p) => (
                <tr key={p.id} className="border-b border-neutral-100 last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.imageUrl} alt="" className="h-12 w-10 rounded object-cover" />
                      <div>
                        <p className="font-medium">{p.name}</p>
                        <p className="text-xs text-neutral-500">{p.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{p.category}</td>
                  <td className="px-4 py-3 tabular-nums">{formatPrice(p.priceCents)}</td>
                  <td className="px-4 py-3 tabular-nums">{p.totalStock}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${p.isActive ? "bg-emerald-100 text-emerald-800" : "bg-neutral-200 text-neutral-700"}`}>
                      {p.isActive ? "Active" : "Archived"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" className="mr-3 text-sm underline" onClick={() => openEdit(p)} aria-label={`Edit ${p.name}`}>
                      Edit
                    </button>
                    <button type="button" className="text-sm text-red-600 underline" onClick={() => void onDelete(p)} aria-label={`Delete ${p.name}`}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
