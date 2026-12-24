"use client";

import { useState, useEffect } from "react";
import { Icon } from "@/components/icons";
import Modal from "@/components/admin/Modal";
import { api, resolveImageUrl } from "@/lib/api";
import { useApiPath } from "@/lib/useApi";
import type { Product, ProductsResponse } from "@/lib/types/admin";
import ImageUpload from "@/components/admin/ImageUpload";
import NumberInput from "@/components/ui/NumberInput";

function formatRupiah(value: string): string {
  const num = Number(value);
  if (Number.isNaN(num)) return "Rp 0";
  return "Rp " + num.toLocaleString("id-ID");
}

export default function InventoriListView({ mode }: { mode: "admin" | "cashier" }) {
  const canEdit = mode === "admin";
  const canEditStockOnly = mode === "cashier";
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isEditStockMode, setIsEditStockMode] = useState(false);
  const [isCreateMode, setIsCreateMode] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: "", price: "", current_stock: 0, image_url: "" });
  const [stockOnlyValue, setStockOnlyValue] = useState<number | null>(0);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const { data, loading, error, refetch } = useApiPath<{ data: ProductsResponse }>("/api/admin/products");
  const products = data?.data.products ?? [];

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      if (!target?.closest("[data-dropdown-root]")) {
        setOpenDropdownId(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const openDetail = (product: Product) => {
    setSelectedProduct(product);
    setIsEditMode(false);
    setIsEditStockMode(false);
    setIsCreateMode(false);
    setOpenDropdownId(null);
  };

  const openCreate = () => {
    setSelectedProduct(null);
    setEditForm({ name: "", price: "", current_stock: 0, image_url: "" });
    setIsCreateMode(true);
    setIsEditMode(false);
    setIsEditStockMode(false);
    setOpenDropdownId(null);
    setFormError("");
  };

  const openEdit = (product: Product) => {
    setSelectedProduct(product);
    setEditForm({ name: product.name, price: product.price, current_stock: product.current_stock, image_url: product.image_url || "" });
    setIsEditMode(true);
    setIsEditStockMode(false);
    setIsCreateMode(false);
    setOpenDropdownId(null);
    setFormError("");
  };

  const openEditStock = (product: Product) => {
    setSelectedProduct(product);
    setStockOnlyValue(product.current_stock);
    setIsEditStockMode(true);
    setIsEditMode(false);
    setIsCreateMode(false);
    setOpenDropdownId(null);
    setFormError("");
  };

  const handleSaveStockOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || stockOnlyValue === null) return;
    setSaving(true);
    setFormError("");
    try {
      await api(`/api/admin/products/${selectedProduct.product_id}/stock`, {
        method: "PATCH",
        body: { current_stock: Number(stockOnlyValue) },
      });
      closeModal();
      refetch();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal memperbarui stok produk");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Hapus produk ini?")) return;
    try {
      await api(`/api/admin/products/${id}`, { method: "DELETE" });
      setOpenDropdownId(null);
      refetch();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Gagal menghapus produk");
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCreateMode && !selectedProduct) return;
    setSaving(true);
    try {
      if (isCreateMode) {
        await api("/api/admin/products", {
          method: "POST",
          body: {
            name: editForm.name,
            current_stock: Number(editForm.current_stock),
            price: editForm.price,
            image_url: editForm.image_url,
          },
        });
      } else {
        await api(`/api/admin/products/${selectedProduct!.product_id}`, {
          method: "PUT",
          body: {
            name: editForm.name,
            current_stock: Number(editForm.current_stock),
            price: editForm.price,
            image_url: editForm.image_url,
          },
        });
      }
      closeModal();
      refetch();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan produk");
    } finally {
      setSaving(false);
    }
  };

  const closeModal = () => {
    setSelectedProduct(null);
    setIsEditMode(false);
    setIsEditStockMode(false);
    setIsCreateMode(false);
    setFormError("");
  };

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-gray-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-black">Daftar Inventori Produk</h2>
            <p className="mt-0.5 text-xs text-gray-400">{products.length} produk</p>
          </div>
          {canEdit && (
            <button
              onClick={openCreate}
              className="flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-xs font-semibold text-white transition hover:bg-gray-800"
            >
              <Icon name="plus" className="h-4 w-4" />
              Tambah Produk
            </button>
          )}
        </div>

        {loading && <p className="px-5 py-6 text-sm text-gray-400">Memuat data...</p>}
        {error && <p className="px-5 py-6 text-sm text-red-500">{error}</p>}
        {!loading && !error && (
          <div className="overflow-x-auto pb-32">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-gray-100 bg-gray-50/50">
                <tr className="text-left text-xs font-bold uppercase text-gray-500">
                  <th className="px-5 py-4 whitespace-nowrap">PRODUK</th>
                  <th className="px-5 py-4 whitespace-nowrap">ID PRODUK</th>
                  <th className="px-5 py-4 text-right whitespace-nowrap">HARGA</th>
                  <th className="px-5 py-4 text-right whitespace-nowrap">KUANTITAS</th>
                  <th className="px-5 py-4 text-center whitespace-nowrap">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {products.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-6 text-sm text-gray-400">Belum ada produk.</td>
                  </tr>
                )}
                {products.map((item) => (
                  <tr key={item.product_id} className="hover:bg-gray-50/50">
                    <td className="px-5 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100 border border-gray-200">
                          {item.image_url ? (
                            <img src={resolveImageUrl(item.image_url)} alt={item.name} className="h-full w-full object-cover" />
                          ) : (
                            <Icon name="image" className="h-5 w-5 text-gray-400" />
                          )}
                        </div>
                        <div className="font-bold text-black">{item.name}</div>
                      </div>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-gray-500 whitespace-nowrap">{item.product_id}</td>
                    <td className="px-5 py-3 text-right font-medium text-black whitespace-nowrap">{formatRupiah(item.price)}</td>
                    <td className="px-5 py-3 text-right font-medium text-gray-600 whitespace-nowrap">{item.current_stock}</td>
                    <td className="px-5 py-3 text-center relative whitespace-nowrap" data-dropdown-root>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenDropdownId(openDropdownId === item.product_id ? null : item.product_id);
                        }}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 transition hover:bg-gray-100 hover:text-black"
                      >
                        <Icon name="moreVertical" className="h-5 w-5" />
                      </button>

                      {openDropdownId === item.product_id && (
                        <div className="absolute right-8 top-10 z-50 w-36 rounded-xl border border-gray-200 bg-white p-1 shadow-lg">
                          <button
                            onClick={() => openDetail(item)}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-gray-700 hover:bg-gray-50 hover:text-black"
                          >
                            <Icon name="info" className="h-4 w-4" />
                            Lihat Detail
                          </button>
                          {canEditStockOnly && (
                            <button
                              onClick={() => openEditStock(item)}
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-gray-700 hover:bg-gray-50 hover:text-black"
                            >
                              <Icon name="edit" className="h-4 w-4" />
                              Edit Stok
                            </button>
                          )}
                          {canEdit && (
                            <>
                              <button
                                onClick={() => openEdit(item)}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-gray-700 hover:bg-gray-50 hover:text-black"
                              >
                                <Icon name="edit" className="h-4 w-4" />
                                Edit
                              </button>
                              <button
                                onClick={() => handleDelete(item.product_id)}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-50"
                              >
                                <Icon name="trash" className="h-4 w-4" />
                                Hapus
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal isOpen={!!selectedProduct || isCreateMode} onClose={closeModal} title={isCreateMode ? "Tambah Produk" : isEditMode ? "Edit Produk" : isEditStockMode ? "Edit Stok Produk" : "Detail Produk"}>
        {(selectedProduct || isCreateMode) && (
          <div className="space-y-4">
            {!isEditMode && !isEditStockMode && !isCreateMode && (
              <div className="flex h-48 w-48 mx-auto items-center justify-center overflow-hidden rounded-xl bg-gray-100 border border-gray-200">
                {selectedProduct?.image_url ? (
                  <img src={resolveImageUrl(selectedProduct.image_url)} alt={selectedProduct.name} className="h-full w-full object-contain" />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-gray-400">
                    <Icon name="image" className="h-8 w-8" />
                    <span className="text-xs font-medium">No Image Available</span>
                  </div>
                )}
              </div>
            )}

            {isEditStockMode && selectedProduct ? (
              <form onSubmit={handleSaveStockOnly} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="stock-product-name" className="text-sm font-semibold text-black">Produk</label>
                  <input id="stock-product-name" type="text" value={selectedProduct.name} disabled className="w-full rounded-lg border border-gray-300 bg-gray-100 px-3 py-2 text-sm text-gray-500 cursor-not-allowed" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="stock-only-qty" className="text-sm font-semibold text-black">Kuantitas Stok</label>
                  <NumberInput id="stock-only-qty" min={0} required value={stockOnlyValue} onChange={setStockOnlyValue} />
                </div>
                {formError && <p role="alert" className="text-xs font-medium text-red-500">{formError}</p>}
                <div className="mt-2 flex justify-end gap-3 pt-4 border-t border-gray-100">
                  <button type="button" onClick={closeModal} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-black transition hover:bg-gray-50">
                    Batal
                  </button>
                  <button type="submit" disabled={saving || stockOnlyValue === null} className="rounded-lg bg-black px-6 py-2 text-sm font-semibold text-white transition active:scale-95 disabled:opacity-50">
                    {saving ? "Menyimpan..." : "Simpan Stok"}
                  </button>
                </div>
              </form>
            ) : isEditMode || isCreateMode ? (
              <form onSubmit={handleSaveEdit} className="flex flex-col gap-4">
                <ImageUpload 
                  value={editForm.image_url} 
                  onChange={(url) => setEditForm({ ...editForm, image_url: url })} 
                  aspectRatio={1} 
                  label="Gambar Produk (Rasio 1:1)"
                />
                {!isCreateMode && (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="edit-id" className="text-sm font-semibold text-black">ID Produk</label>
                    <input id="edit-id" type="text" value={selectedProduct?.product_id} disabled className="w-full rounded-lg border border-gray-300 bg-gray-100 px-3 py-2 text-sm text-gray-500 cursor-not-allowed" />
                  </div>
                )}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="edit-name" className="text-sm font-semibold text-black">Nama Produk</label>
                  <input id="edit-name" type="text" required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-black outline-none transition focus:border-black" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="edit-price" className="text-sm font-semibold text-black">Harga Produk</label>
                  <NumberInput id="edit-price" min={0} required allowDecimal value={editForm.price} onChange={(v) => setEditForm({ ...editForm, price: v === null ? "" : String(v) })} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="edit-qty" className="text-sm font-semibold text-black">Kuantitas</label>
                  <NumberInput id="edit-qty" min={0} required value={editForm.current_stock} onChange={(v) => setEditForm({ ...editForm, current_stock: v ?? 0 })} />
                </div>
                {formError && <p className="text-xs font-medium text-red-500">{formError}</p>}
                <div className="mt-2 flex justify-end gap-3 pt-4 border-t border-gray-100">
                  <button type="button" onClick={closeModal} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-black transition hover:bg-gray-50">
                    Batal
                  </button>
                  <button type="submit" disabled={saving} className="rounded-lg bg-black px-6 py-2 text-sm font-semibold text-white transition active:scale-95 disabled:opacity-50">
                    {saving ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <span className="text-xs font-bold uppercase text-gray-500">ID Produk</span>
                  <span className="font-semibold text-black">{selectedProduct?.product_id}</span>
                </div>
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <span className="text-xs font-bold uppercase text-gray-500">Nama Produk</span>
                  <span className="font-semibold text-black">{selectedProduct?.name}</span>
                </div>
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <span className="text-xs font-bold uppercase text-gray-500">Harga</span>
                  <span className="font-semibold text-black">{formatRupiah(selectedProduct?.price || "0")}</span>
                </div>
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <span className="text-xs font-bold uppercase text-gray-500">Kuantitas</span>
                  <span className="font-medium text-gray-600">{selectedProduct?.current_stock} Pcs</span>
                </div>
                <div className="flex justify-end pt-2">
                  <button onClick={closeModal} className="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white">Tutup</button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
