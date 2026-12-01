"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent, MouseEvent } from "react";
import { fetchJson } from "@/lib/api-client";
import { useAuth } from "@/modules/auth/AuthProvider";
import { uploadCatalogImage } from "@/lib/storage-upload";
import type { AdminLookDto, AdminProductDto, LookCreateInput } from "@/modules/catalog/catalog.schemas";

type Pin = { productId: string; productName: string; pinX: number; pinY: number };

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

export default function AdminLooksPage() {
  const { idToken } = useAuth();
  const [looks, setLooks] = useState<AdminLookDto[]>([]);
  const [products, setProducts] = useState<AdminProductDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [modelImageUrl, setModelImageUrl] = useState("");
  const [discount, setDiscount] = useState("10");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [pins, setPins] = useState<Pin[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!idToken) return;
    setLoading(true);
    setListError(null);
    try {
      const [lookRes, productRes] = await Promise.all([
        fetchJson<{ looks: AdminLookDto[] }>("/api/admin/looks", { token: idToken }),
        fetchJson<{ products: AdminProductDto[] }>("/api/admin/products", { token: idToken }),
      ]);
      setLooks(lookRes.looks);
      setProducts(productRes.products);
    } catch (err) {
      setListError(err instanceof Error ? err.message : "Failed to load looks");
    } finally {
      setLoading(false);
    }
  }, [idToken]);

  useEffect(() => {
    void load();
  }, [load]);

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setSubtitle("");
    setSlug("");
    setSlugTouched(false);
    setModelImageUrl("");
    setDiscount("10");
    setSortOrder("0");
    setIsActive(true);
    setPins([]);
    setSelectedProductId("");
    setFormError(null);
  }

  function openCreate() {
    resetForm();
    setFormOpen(true);
  }

  function openEdit(look: AdminLookDto) {
    setEditingId(look.id);
    setTitle(look.title);
    setSubtitle(look.subtitle);
    setSlug(look.slug);
    setSlugTouched(true);
    setModelImageUrl(look.modelImageUrl);
    setDiscount(String(look.bundleDiscountPct));
    setSortOrder(String(look.sortOrder));
    setIsActive(look.isActive);
    setPins(
      [...look.items]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((i) => ({ productId: i.productId, productName: i.productName, pinX: i.pinX, pinY: i.pinY })),
    );
    setSelectedProductId("");
    setFormError(null);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    resetForm();
  }

  async function onImageSelected(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setFormError(null);
    try {
      setModelImageUrl(await uploadCatalogImage(file, { removeBackground: false }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploading(false);
    }
  }

  function onImageClick(e: MouseEvent<HTMLDivElement>) {
    if (!selectedProductId) {
      setFormError("Select a product first, then click the image to pin it.");
      return;
    }
    const product = products.find((p) => p.id === selectedProductId);
    if (!product) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pinX = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10;
    const pinY = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;
    setFormError(null);
    setPins((prev) => {
      const next: Pin = { productId: product.id, productName: product.name, pinX, pinY };
      const exists = prev.some((p) => p.productId === product.id);
      return exists ? prev.map((p) => (p.productId === product.id ? next : p)) : [...prev, next];
    });
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    if (!modelImageUrl) {
      setFormError("Upload a model image.");
      return;
    }
    if (pins.length === 0) {
      setFormError("Pin at least one product on the image.");
      return;
    }
    const pct = Number.parseInt(discount, 10);
    const order = Number.parseInt(sortOrder, 10);
    if (!Number.isInteger(pct) || pct < 0 || pct > 90) {
      setFormError("Bundle discount must be a whole number from 0 to 90.");
      return;
    }
    if (!Number.isInteger(order)) {
      setFormError("Sort order must be a whole number.");
      return;
    }

    const body: LookCreateInput = {
      slug: slug.trim(),
      title: title.trim(),
      subtitle: subtitle.trim(),
      modelImageUrl,
      bundleDiscountPct: pct,
      sortOrder: order,
      isActive,
      items: pins.map((p, index) => ({
        productId: p.productId,
        pinX: p.pinX,
        pinY: p.pinY,
        sortOrder: index,
      })),
    };

    setSaving(true);
    try {
      await fetchJson<{ look: AdminLookDto }>(editingId ? `/api/admin/looks/${editingId}` : "/api/admin/looks", {
        method: editingId ? "PATCH" : "POST",
        token: idToken,
        body: JSON.stringify(body),
      });
      setNotice(editingId ? "Look updated." : "Look created.");
      closeForm();
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(look: AdminLookDto) {
    if (!window.confirm(`Delete look "${look.title}"?`)) return;
    setNotice(null);
    try {
      await fetchJson<{ result: "deleted" }>(`/api/admin/looks/${look.id}`, { method: "DELETE", token: idToken });
      setNotice(`"${look.title}" was deleted.`);
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Looks</h1>
        <button type="button" className={btnPrimary} onClick={openCreate}>
          New look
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
          aria-label={editingId ? "Edit look" : "Create look"}
          className="mt-6 space-y-5 rounded-2xl border border-neutral-200 bg-white p-5"
        >
          <h2 className="text-lg font-semibold">{editingId ? "Edit look" : "New look"}</h2>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="l-title" className="mb-1 block text-sm font-medium">Title</label>
              <input
                id="l-title"
                required
                className={inputClass}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (!slugTouched) setSlug(slugify(e.target.value));
                }}
              />
            </div>
            <div>
              <label htmlFor="l-slug" className="mb-1 block text-sm font-medium">Slug</label>
              <input
                id="l-slug"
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
              <label htmlFor="l-sub" className="mb-1 block text-sm font-medium">Subtitle</label>
              <input id="l-sub" className={inputClass} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} />
            </div>
            <div>
              <label htmlFor="l-disc" className="mb-1 block text-sm font-medium">Bundle discount (%)</label>
              <input id="l-disc" type="number" min={0} max={90} className={inputClass} value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </div>
            <div>
              <label htmlFor="l-sort" className="mb-1 block text-sm font-medium">Sort order</label>
              <input id="l-sort" type="number" className={inputClass} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Active (visible in the store)
          </label>

          <div>
            <label htmlFor="l-image" className="mb-1 block text-sm font-medium">Model image</label>
            <input id="l-image" type="file" accept="image/*" className="text-sm" onChange={(e) => void onImageSelected(e.target.files?.[0])} />
            {uploading && <p className="mt-1 text-xs text-neutral-500">Uploading…</p>}
          </div>

          {modelImageUrl && (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
              <div>
                <label htmlFor="l-product" className="mb-1 block text-sm font-medium">Product to pin</label>
                <select
                  id="l-product"
                  className={`${inputClass} mb-3`}
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                >
                  <option value="">Select a product…</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.isActive ? "" : " (archived)"}
                    </option>
                  ))}
                </select>
                <div
                  role="button"
                  tabIndex={0}
                  aria-label="Model image. Click to place a pin for the selected product."
                  onClick={onImageClick}
                  className="relative cursor-crosshair overflow-hidden rounded-xl border border-neutral-200"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={modelImageUrl} alt="Look model" draggable={false} className="block h-auto w-full select-none" />
                  {pins.map((p) => (
                    <span
                      key={p.productId}
                      title={p.productName}
                      style={{ left: `${p.pinX}%`, top: `${p.pinY}%` }}
                      className={`pointer-events-none absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-[#171717] text-sm font-bold leading-none text-white shadow ${
                        p.productId === selectedProductId ? "ring-2 ring-amber-400" : ""
                      }`}
                    >
                      +
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-xs text-neutral-500">
                  Pick a product, then click the image. Clicking again with the same product moves its pin.
                </p>
              </div>

              <div>
                <h3 className="mb-2 text-sm font-medium">Pins ({pins.length})</h3>
                {pins.length === 0 ? (
                  <p className="text-sm text-neutral-500">No pins yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {pins.map((p) => (
                      <li key={p.productId} className="flex items-center justify-between gap-3 rounded-lg border border-neutral-200 px-3 py-2 text-sm">
                        <div>
                          <p className="font-medium">{p.productName}</p>
                          <p className="text-xs tabular-nums text-neutral-500">
                            x {p.pinX}% · y {p.pinY}%
                          </p>
                        </div>
                        <button
                          type="button"
                          className="text-sm text-red-600 underline"
                          aria-label={`Remove pin for ${p.productName}`}
                          onClick={() => setPins((prev) => prev.filter((x) => x.productId !== p.productId))}
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {formError && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {formError}
            </p>
          )}

          <div className="flex gap-2">
            <button type="submit" className={btnPrimary} disabled={saving || uploading}>
              {saving ? "Saving…" : editingId ? "Save changes" : "Create look"}
            </button>
            <button type="button" className={btnGhost} onClick={closeForm}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {listError && (
        <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {listError}
        </p>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {loading ? (
          <p className="text-sm text-neutral-500">Loading…</p>
        ) : looks.length === 0 ? (
          <p className="text-sm text-neutral-500">No looks yet.</p>
        ) : (
          looks.map((look) => (
            <article key={look.id} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={look.modelImageUrl} alt={look.title} className="h-56 w-full object-cover object-top" />
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold">{look.title}</h2>
                    <p className="text-xs text-neutral-500">{look.subtitle}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${look.isActive ? "bg-emerald-100 text-emerald-800" : "bg-neutral-200 text-neutral-700"}`}>
                    {look.isActive ? "Active" : "Hidden"}
                  </span>
                </div>
                <p className="mt-2 text-xs text-neutral-600">
                  {look.items.length} pins · {look.bundleDiscountPct}% bundle discount · order {look.sortOrder}
                </p>
                <div className="mt-3 flex gap-4">
                  <button type="button" className="text-sm underline" onClick={() => openEdit(look)} aria-label={`Edit ${look.title}`}>
                    Edit
                  </button>
                  <button type="button" className="text-sm text-red-600 underline" onClick={() => void onDelete(look)} aria-label={`Delete ${look.title}`}>
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
