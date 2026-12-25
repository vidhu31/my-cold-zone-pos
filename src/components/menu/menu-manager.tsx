"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { StockMovementType } from "@prisma/client";
import {
  ClipboardList,
  Edit2,
  FolderPlus,
  Layers,
  MinusCircle,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBanner } from "@/components/shared/status-banner";

export interface MenuCategoryDTO {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  productCount: number;
}

export interface MenuProductDTO {
  id: string;
  name: string;
  barcode: string | null;
  sku: string | null;
  description: string | null;
  categoryId: string;
  categoryName: string;
  unitName: string;
  purchaseUnit: string;
  unitsPerCase: number;
  purchasePrice: string;
  sellingPrice: string;
  taxRate: string | null;
  trackStock: boolean;
  stockQty: number;
  minStockLevel: number;
  isActive: boolean;
}

interface MenuManagerProps {
  currencySymbol: string;
  categories: MenuCategoryDTO[];
  products: MenuProductDTO[];
}

interface ProductFormState {
  id?: string;
  name: string;
  categoryId: string;
  barcode: string;
  sku: string;
  description: string;
  unitName: string;
  purchaseUnit: string;
  unitsPerCase: string;
  purchasePrice: string;
  sellingPrice: string;
  taxRate: string;
  trackStock: boolean;
  stockQty: string;
  minStockLevel: string;
  isActive: boolean;
}

interface CategoryFormState {
  id?: string;
  name: string;
  description: string;
  isActive: boolean;
}

export function MenuManager({
  currencySymbol: sym,
  categories,
  products,
}: MenuManagerProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"items" | "categories">("items");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [banner, setBanner] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [productSaving, setProductSaving] = useState(false);
  const [productForm, setProductForm] = useState<ProductFormState>({
    name: "",
    categoryId: categories[0]?.id ?? "",
    barcode: "",
    sku: "",
    description: "",
    unitName: "glass",
    purchaseUnit: "batch",
    unitsPerCase: "1",
    purchasePrice: "0.00",
    sellingPrice: "50.00",
    taxRate: "",
    trackStock: false,
    stockQty: "0",
    minStockLevel: "5",
    isActive: true,
  });

  // Category modal state
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [categorySaving, setCategorySaving] = useState(false);
  const [categoryForm, setCategoryForm] = useState<CategoryFormState>({
    name: "",
    description: "",
    isActive: true,
  });

  // Product stock adjust modal
  const [stockTarget, setStockTarget] = useState<MenuProductDTO | null>(null);
  const [stockType, setStockType] = useState<StockMovementType>(StockMovementType.ADJUSTMENT_IN);
  const [stockQtyInput, setStockQtyInput] = useState("1");
  const [stockReason, setStockReason] = useState("Restocked");
  const [stockSaving, setStockSaving] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catOk = categoryFilter === "ALL" || p.categoryId === categoryFilter;
      const queryOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.barcode ?? "").toLowerCase().includes(q) ||
        (p.sku ?? "").toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q);
      return catOk && queryOk;
    });
  }, [products, search, categoryFilter]);

  function openNewProduct() {
    setBanner(null);
    setProductForm({
      name: "",
      categoryId: categories[0]?.id ?? "",
      barcode: "",
      sku: "",
      description: "",
      unitName: "glass",
      purchaseUnit: "batch",
      unitsPerCase: "1",
      purchasePrice: "0.00",
      sellingPrice: "50.00",
      taxRate: "",
      trackStock: false,
      stockQty: "0",
      minStockLevel: "5",
      isActive: true,
    });
    setProductModalOpen(true);
  }

  function openEditProduct(p: MenuProductDTO) {
    setBanner(null);
    setProductForm({
      id: p.id,
      name: p.name,
      categoryId: p.categoryId,
      barcode: p.barcode ?? "",
      sku: p.sku ?? "",
      description: p.description ?? "",
      unitName: p.unitName,
      purchaseUnit: p.purchaseUnit,
      unitsPerCase: String(p.unitsPerCase),
      purchasePrice: p.purchasePrice,
      sellingPrice: p.sellingPrice,
      taxRate: p.taxRate ?? "",
      trackStock: p.trackStock,
      stockQty: String(p.stockQty),
      minStockLevel: String(p.minStockLevel),
      isActive: p.isActive,
    });
    setProductModalOpen(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setProductSaving(true);
    try {
      const url = productForm.id ? `/api/products/${productForm.id}` : "/api/products";
      const method = productForm.id ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: productForm.name,
          categoryId: productForm.categoryId,
          barcode: productForm.barcode,
          sku: productForm.sku,
          description: productForm.description,
          unitName: productForm.unitName,
          purchaseUnit: productForm.purchaseUnit,
          unitsPerCase: Number(productForm.unitsPerCase) || 1,
          purchasePrice: productForm.purchasePrice || "0",
          sellingPrice: productForm.sellingPrice,
          taxRate: productForm.taxRate,
          trackStock: productForm.trackStock,
          stockQty: Number(productForm.stockQty) || 0,
          minStockLevel: Number(productForm.minStockLevel) || 0,
          isActive: productForm.isActive,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "error", message: data.error ?? "Failed to save menu item." });
        return;
      }

      setProductModalOpen(false);
      setBanner({
        type: "success",
        message: productForm.id ? "Menu item updated." : "Menu item added.",
      });
      router.refresh();
    } catch {
      setBanner({ type: "error", message: "Network error while saving menu item." });
    } finally {
      setProductSaving(false);
    }
  }

  async function handleDeleteProduct(p: MenuProductDTO) {
    setBanner(null);
    try {
      const res = await fetch(`/api/products/${p.id}`, { method: "DELETE" });
      const data = (await res.json()) as { archived?: boolean; error?: string };
      if (!res.ok) {
        setBanner({ type: "error", message: data.error ?? "Failed to remove menu item." });
        return;
      }
      setBanner({
        type: "success",
        message: data.archived
          ? `"${p.name}" archived (used on past bills).`
          : `"${p.name}" deleted from menu.`,
      });
      router.refresh();
    } catch {
      setBanner({ type: "error", message: "Network error while removing menu item." });
    }
  }

  async function handleAdjustProductStock(e: React.FormEvent) {
    e.preventDefault();
    if (!stockTarget) return;
    setBanner(null);
    setStockSaving(true);
    try {
      const res = await fetch(`/api/products/${stockTarget.id}/stock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: stockType,
          quantity: Number(stockQtyInput),
          reason: stockReason,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "error", message: data.error ?? "Failed to update stock." });
        return;
      }
      const name = stockTarget.name;
      setStockTarget(null);
      setStockQtyInput("1");
      setStockReason("Restocked");
      setBanner({ type: "success", message: `Stock updated for "${name}".` });
      router.refresh();
    } catch {
      setBanner({ type: "error", message: "Network error while updating item stock." });
    } finally {
      setStockSaving(false);
    }
  }

  function openNewCategory() {
    setBanner(null);
    setCategoryForm({ name: "", description: "", isActive: true });
    setCategoryModalOpen(true);
  }

  function openEditCategory(cat: MenuCategoryDTO) {
    setBanner(null);
    setCategoryForm({
      id: cat.id,
      name: cat.name,
      description: cat.description ?? "",
      isActive: cat.isActive,
    });
    setCategoryModalOpen(true);
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setCategorySaving(true);
    try {
      const url = categoryForm.id ? `/api/categories/${categoryForm.id}` : "/api/categories";
      const method = categoryForm.id ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(categoryForm),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "error", message: data.error ?? "Failed to save category." });
        return;
      }
      setCategoryModalOpen(false);
      setBanner({
        type: "success",
        message: categoryForm.id ? "Category updated." : "Category created.",
      });
      router.refresh();
    } catch {
      setBanner({ type: "error", message: "Network error while saving category." });
    } finally {
      setCategorySaving(false);
    }
  }

  async function handleDeleteCategory(cat: MenuCategoryDTO) {
    setBanner(null);
    try {
      const res = await fetch(`/api/categories/${cat.id}`, { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "error", message: data.error ?? "Failed to delete category." });
        return;
      }
      setBanner({ type: "success", message: `Deleted category "${cat.name}".` });
      router.refresh();
    } catch {
      setBanner({ type: "error", message: "Network error while deleting category." });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Menu &amp; Categories</h1>
          <p className="text-sm text-muted-foreground">
            Add new drinks, edit prices, hide sold-out items, or organize categories right from your tablet.
          </p>
        </div>
        {tab === "items" ? (
          <Button
            className="h-11"
            onClick={openNewProduct}
            disabled={categories.length === 0}
          >
            <Plus className="h-4 w-4" />
            Add Menu Item
          </Button>
        ) : (
          <Button className="h-11" onClick={openNewCategory}>
            <FolderPlus className="h-4 w-4" />
            Add Category
          </Button>
        )}
      </div>

      {banner && <StatusBanner type={banner.type} message={banner.message} />}

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("items")}
          className={
            tab === "items"
              ? "inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
              : "inline-flex h-11 items-center gap-2 rounded-lg border bg-card px-4 text-sm font-medium hover:bg-muted"
          }
        >
          <ClipboardList className="h-4 w-4" />
          Menu Items ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("categories")}
          className={
            tab === "categories"
              ? "inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
              : "inline-flex h-11 items-center gap-2 rounded-lg border bg-card px-4 text-sm font-medium hover:bg-muted"
          }
        >
          <Layers className="h-4 w-4" />
          Categories ({categories.length})
        </button>
      </div>

      {/* TAB 1: MENU ITEMS */}
      {tab === "items" && (
        <>
          <div className="thin-scrollbar flex gap-2 overflow-x-auto pb-2">
            <button
              type="button"
              onClick={() => setCategoryFilter("ALL")}
              className={
                categoryFilter === "ALL"
                  ? "min-h-10 shrink-0 whitespace-nowrap rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                  : "min-h-10 shrink-0 whitespace-nowrap rounded-lg border bg-card px-4 py-2 text-sm font-medium hover:bg-muted"
              }
            >
              All ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={
                  categoryFilter === cat.id
                    ? "min-h-10 shrink-0 whitespace-nowrap rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                    : "min-h-10 shrink-0 whitespace-nowrap rounded-lg border bg-card px-4 py-2 text-sm font-medium hover:bg-muted"
                }
              >
                {cat.name}
              </button>
            ))}
          </div>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle className="text-base">
                  Menu Items ({filteredProducts.length})
                </CardTitle>
                <div className="relative">
                  <Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search item, SKU, barcode..."
                    className="h-11 w-64 pl-9 text-sm"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {filteredProducts.length === 0 ? (
                <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
                  No menu items found. Tap <strong>Add Menu Item</strong> to create one.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Stock</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProducts.map((p) => {
                      const isLow = p.trackStock && p.stockQty <= p.minStockLevel;
                      return (
                        <TableRow key={p.id} className={!p.isActive ? "opacity-60" : undefined}>
                          <TableCell>
                            <div className="font-medium">{p.name}</div>
                            {(p.sku || p.barcode) && (
                              <div className="font-mono text-[11px] text-muted-foreground">
                                {[p.sku, p.barcode].filter(Boolean).join(" • ")}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{p.categoryName}</Badge>
                          </TableCell>
                          <TableCell className="font-semibold">
                            {sym}
                            {p.sellingPrice}
                            <span className="ml-1 text-xs font-normal text-muted-foreground">
                              / {p.unitName}
                            </span>
                          </TableCell>
                          <TableCell>
                            {p.trackStock ? (
                              <Badge variant={isLow ? "warning" : "success"}>
                                {p.stockQty} {p.unitName}
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">Made to order</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={p.isActive ? "success" : "secondary"}>
                              {p.isActive ? "Active" : "Hidden"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex gap-1.5">
                              {p.trackStock && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-10 px-2.5"
                                    onClick={() => {
                                      setStockTarget(p);
                                      setStockType(StockMovementType.ADJUSTMENT_IN);
                                      setStockQtyInput("1");
                                      setStockReason("Restocked");
                                    }}
                                  >
                                    <PackagePlus className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-10 px-2.5"
                                    onClick={() => {
                                      setStockTarget(p);
                                      setStockType(StockMovementType.ADJUSTMENT_OUT);
                                      setStockQtyInput("1");
                                      setStockReason("Adjustment");
                                    }}
                                  >
                                    <MinusCircle className="h-4 w-4" />
                                  </Button>
                                </>
                              )}
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-10 w-10"
                                onClick={() => openEditProduct(p)}
                                aria-label={`Edit ${p.name}`}
                              >
                                <Edit2 className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-10 w-10"
                                onClick={() => handleDeleteProduct(p)}
                                aria-label={`Delete ${p.name}`}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* TAB 2: CATEGORIES */}
      {tab === "categories" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Categories ({categories.length})</CardTitle>
            <CardDescription>
              Categories appear as scrollable tabs on the POS screen.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {categories.length === 0 ? (
              <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
                No categories yet. Tap <strong>Add Category</strong> to create one.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category Name</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categories.map((cat) => (
                    <TableRow key={cat.id} className={!cat.isActive ? "opacity-60" : undefined}>
                      <TableCell className="font-medium">{cat.name}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {cat.description ?? "—"}
                      </TableCell>
                      <TableCell>{cat.productCount}</TableCell>
                      <TableCell>
                        <Badge variant={cat.isActive ? "success" : "secondary"}>
                          {cat.isActive ? "Active" : "Hidden"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex gap-1.5">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-10 w-10"
                            onClick={() => openEditCategory(cat)}
                            aria-label={`Edit ${cat.name}`}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-10 w-10"
                            onClick={() => handleDeleteCategory(cat)}
                            disabled={cat.productCount > 0}
                            title={
                              cat.productCount > 0
                                ? "Move or remove items in this category first"
                                : "Delete category"
                            }
                            aria-label={`Delete ${cat.name}`}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-xl border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {productForm.id ? "Edit Menu Item" : "Add Menu Item"}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="prod-name">Item Name</Label>
                  <Input
                    id="prod-name"
                    className="h-11"
                    placeholder="e.g. Mango Mojito"
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-cat">Category</Label>
                  <Select
                    id="prod-cat"
                    className="h-11"
                    value={productForm.categoryId}
                    onChange={(e) => setProductForm({ ...productForm, categoryId: e.target.value })}
                    required
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-unit">Unit</Label>
                  <Input
                    id="prod-unit"
                    className="h-11"
                    placeholder="glass, pcs, cone"
                    value={productForm.unitName}
                    onChange={(e) => setProductForm({ ...productForm, unitName: e.target.value })}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-price">Selling Price ({sym})</Label>
                  <Input
                    id="prod-price"
                    inputMode="decimal"
                    className="h-11"
                    value={productForm.sellingPrice}
                    onChange={(e) =>
                      setProductForm({ ...productForm, sellingPrice: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-cost">Cost Price ({sym})</Label>
                  <Input
                    id="prod-cost"
                    inputMode="decimal"
                    className="h-11"
                    value={productForm.purchasePrice}
                    onChange={(e) =>
                      setProductForm({ ...productForm, purchasePrice: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-sku">SKU (Optional)</Label>
                  <Input
                    id="prod-sku"
                    className="h-11"
                    placeholder="e.g. MCZ-NEW-1"
                    value={productForm.sku}
                    onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-barcode">Barcode (Optional)</Label>
                  <Input
                    id="prod-barcode"
                    className="h-11"
                    value={productForm.barcode}
                    onChange={(e) => setProductForm({ ...productForm, barcode: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="prod-tax">Custom Tax % (Optional — blank uses shop default)</Label>
                  <Input
                    id="prod-tax"
                    inputMode="decimal"
                    className="h-11"
                    placeholder="e.g. 5 or leave blank"
                    value={productForm.taxRate}
                    onChange={(e) => setProductForm({ ...productForm, taxRate: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-5 w-5 rounded border-input"
                    checked={productForm.trackStock}
                    onChange={(e) =>
                      setProductForm({ ...productForm, trackStock: e.target.checked })
                    }
                  />
                  Track item quantity on sale
                </label>

                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-5 w-5 rounded border-input"
                    checked={productForm.isActive}
                    onChange={(e) =>
                      setProductForm({ ...productForm, isActive: e.target.checked })
                    }
                  />
                  Visible on POS menu
                </label>
              </div>

              {productForm.trackStock && (
                <div className="grid gap-4 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2">
                  {!productForm.id && (
                    <div className="space-y-1.5">
                      <Label htmlFor="prod-stock">Opening Stock</Label>
                      <Input
                        id="prod-stock"
                        inputMode="numeric"
                        className="h-11"
                        value={productForm.stockQty}
                        onChange={(e) =>
                          setProductForm({ ...productForm, stockQty: e.target.value })
                        }
                      />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label htmlFor="prod-min-stock">Min Stock Alert</Label>
                    <Input
                      id="prod-min-stock"
                      inputMode="numeric"
                      className="h-11"
                      value={productForm.minStockLevel}
                      onChange={(e) =>
                        setProductForm({ ...productForm, minStockLevel: e.target.value })
                      }
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={() => setProductModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" className="h-11" disabled={productSaving}>
                  {productSaving ? "Saving..." : productForm.id ? "Save Changes" : "Add Item"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Category Modal */}
      {categoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {categoryForm.id ? "Edit Category" : "Add Category"}
              </h2>
              <button
                type="button"
                onClick={() => setCategoryModalOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="cat-name">Category Name</Label>
                <Input
                  id="cat-name"
                  className="h-11"
                  placeholder="e.g. Fresh Juices"
                  value={categoryForm.name}
                  onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cat-desc">Description (Optional)</Label>
                <Input
                  id="cat-desc"
                  className="h-11"
                  value={categoryForm.description}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, description: e.target.value })
                  }
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-5 w-5 rounded border-input"
                  checked={categoryForm.isActive}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, isActive: e.target.checked })
                  }
                />
                Visible on POS screen
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={() => setCategoryModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" className="h-11" disabled={categorySaving}>
                  {categorySaving ? "Saving..." : categoryForm.id ? "Save Changes" : "Add Category"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Stock Adjust Modal */}
      {stockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Adjust Stock — {stockTarget.name}</h2>
              <button
                type="button"
                onClick={() => setStockTarget(null)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-sm text-muted-foreground">
              Current Stock:{" "}
              <strong>
                {stockTarget.stockQty} {stockTarget.unitName}
              </strong>
            </p>
            <form onSubmit={handleAdjustProductStock} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="p-adj-type">Action</Label>
                <Select
                  id="p-adj-type"
                  className="h-11"
                  value={stockType}
                  onChange={(e) => setStockType(e.target.value as StockMovementType)}
                >
                  <option value={StockMovementType.ADJUSTMENT_IN}>Add Stock (+)</option>
                  <option value={StockMovementType.ADJUSTMENT_OUT}>Remove Stock (-)</option>
                  <option value={StockMovementType.DAMAGED}>Damaged (-)</option>
                  <option value={StockMovementType.EXPIRED}>Expired (-)</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-adj-qty">Quantity</Label>
                <Input
                  id="p-adj-qty"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  className="h-11"
                  value={stockQtyInput}
                  onChange={(e) => setStockQtyInput(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-adj-reason">Reason</Label>
                <Input
                  id="p-adj-reason"
                  className="h-11"
                  value={stockReason}
                  onChange={(e) => setStockReason(e.target.value)}
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={() => setStockTarget(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" className="h-11" disabled={stockSaving}>
                  {stockSaving ? "Saving..." : "Update Stock"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
