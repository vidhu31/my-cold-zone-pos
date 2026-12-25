"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { StockMovementType } from "@prisma/client";
import {
  Boxes,
  Edit2,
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
import { LowStockBanner } from "@/components/shared/low-stock-banner";
import { StatusBanner } from "@/components/shared/status-banner";

const DEFAULT_INGREDIENT_CATEGORIES = [
  "Flavour Bottles",
  "Bakery & Base",
  "Dairy & Ice Cream",
  "Soda & Beverages",
  "Cups & Packaging",
];

const COMMON_UNITS = ["bottle", "pack", "kg", "liter", "box", "tub", "pcs"];

export interface IngredientDTO {
  id: string;
  name: string;
  category: string;
  unitName: string;
  purchasePrice: string;
  stockQty: string;
  minStockLevel: string;
  expiryDate: string | null;
  notes: string | null;
  isActive: boolean;
}

export interface IngredientMovementDTO {
  id: string;
  ingredientName: string;
  unitName: string;
  type: StockMovementType;
  quantityDelta: string;
  balanceAfter: string;
  reason: string | null;
  createdAt: string;
}

interface IngredientStockManagerProps {
  currencySymbol: string;
  ingredients: IngredientDTO[];
  movements: IngredientMovementDTO[];
}

interface IngredientFormState {
  id?: string;
  name: string;
  category: string;
  unitName: string;
  purchasePrice: string;
  stockQty: string;
  minStockLevel: string;
  expiryDate: string;
  notes: string;
  isActive: boolean;
}

export function IngredientStockManager({
  currencySymbol,
  ingredients,
  movements,
}: IngredientStockManagerProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [banner, setBanner] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<IngredientFormState>({
    name: "",
    category: DEFAULT_INGREDIENT_CATEGORIES[0],
    unitName: "bottle",
    purchasePrice: "0.00",
    stockQty: "0",
    minStockLevel: "2",
    expiryDate: "",
    notes: "",
    isActive: true,
  });

  const [adjustTarget, setAdjustTarget] = useState<IngredientDTO | null>(null);
  const [adjustType, setAdjustType] = useState<StockMovementType>(StockMovementType.ADJUSTMENT_IN);
  const [adjustQty, setAdjustQty] = useState("1");
  const [adjustReason, setAdjustReason] = useState("");
  const [adjustSaving, setAdjustSaving] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>(DEFAULT_INGREDIENT_CATEGORIES);
    for (const item of ingredients) {
      set.add(item.category);
    }
    return Array.from(set);
  }, [ingredients]);

  const lowStockItems = useMemo(
    () =>
      ingredients.filter(
        (item) => item.isActive && Number(item.stockQty) <= Number(item.minStockLevel)
      ),
    [ingredients]
  );

  const filteredIngredients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ingredients.filter((item) => {
      const catOk = categoryFilter === "ALL" || item.category === categoryFilter;
      const queryOk =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return catOk && queryOk;
    });
  }, [ingredients, search, categoryFilter]);

  function openNewModal() {
    setForm({
      name: "",
      category: DEFAULT_INGREDIENT_CATEGORIES[0],
      unitName: "bottle",
      purchasePrice: "0.00",
      stockQty: "0",
      minStockLevel: "2",
      expiryDate: "",
      notes: "",
      isActive: true,
    });
    setModalOpen(true);
  }

  function openEditModal(item: IngredientDTO) {
    setForm({
      id: item.id,
      name: item.name,
      category: item.category,
      unitName: item.unitName,
      purchasePrice: item.purchasePrice,
      stockQty: item.stockQty,
      minStockLevel: item.minStockLevel,
      expiryDate: item.expiryDate ? item.expiryDate.slice(0, 10) : "",
      notes: item.notes ?? "",
      isActive: item.isActive,
    });
    setModalOpen(true);
  }

  async function handleSaveIngredient(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setSaving(true);
    try {
      const url = form.id ? `/api/ingredients/${form.id}` : "/api/ingredients";
      const method = form.id ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "error", message: data.error ?? "Failed to save ingredient." });
        return;
      }

      setModalOpen(false);
      setBanner({
        type: "success",
        message: form.id ? "Stock item updated." : "Ingredient added to Stock.",
      });
      router.refresh();
    } catch {
      setBanner({ type: "error", message: "Network error while saving stock item." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteIngredient(item: IngredientDTO) {
    setBanner(null);
    try {
      const res = await fetch(`/api/ingredients/${item.id}`, { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "error", message: data.error ?? "Failed to delete item." });
        return;
      }
      setBanner({ type: "success", message: `Removed "${item.name}" from Stock.` });
      router.refresh();
    } catch {
      setBanner({ type: "error", message: "Network error while deleting stock item." });
    }
  }

  async function handleAdjustSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    setBanner(null);
    setAdjustSaving(true);
    try {
      const res = await fetch(`/api/ingredients/${adjustTarget.id}/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: adjustType,
          quantity: adjustQty,
          reason: adjustReason,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setBanner({ type: "error", message: data.error ?? "Failed to update stock." });
        return;
      }

      const name = adjustTarget.name;
      setAdjustTarget(null);
      setAdjustQty("1");
      setAdjustReason("");
      setBanner({ type: "success", message: `Stock updated for ${name}.` });
      router.refresh();
    } catch {
      setBanner({ type: "error", message: "Network error while updating stock." });
    } finally {
      setAdjustSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Ingredients &amp; Supplies Stock</h1>
          <p className="text-sm text-muted-foreground">
            Track flavour bottles, brownie bases, waffle mix, milk, ice cream, and cups/boxes.
          </p>
        </div>
        <Button className="h-11" onClick={openNewModal}>
          <Plus className="h-4 w-4" />
          Add Ingredient / Supply
        </Button>
      </div>

      {banner && <StatusBanner type={banner.type} message={banner.message} />}

      <LowStockBanner items={lowStockItems} />

      {/* Category Filter Pills */}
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
          All Stock ({ingredients.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={
              categoryFilter === cat
                ? "min-h-10 shrink-0 whitespace-nowrap rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                : "min-h-10 shrink-0 whitespace-nowrap rounded-lg border bg-card px-4 py-2 text-sm font-medium hover:bg-muted"
            }
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Ingredients Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Boxes className="h-4 w-4" />
              Raw Stock List ({filteredIngredients.length})
            </CardTitle>
            <div className="relative">
              <Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search flavour, brownie, cup..."
                className="h-11 w-64 pl-9 text-sm"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredIngredients.length === 0 ? (
            <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              No stock items here yet. Click <strong>Add Ingredient / Supply</strong> to add flavour bottles, brownie base, cups, etc.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ingredient / Supply</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Cost / Unit</TableHead>
                  <TableHead>In Stock</TableHead>
                  <TableHead>Min Alert</TableHead>
                  <TableHead>Expiry</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredIngredients.map((item) => {
                  const isLow = Number(item.stockQty) <= Number(item.minStockLevel);
                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="font-medium">{item.name}</div>
                        {item.notes && (
                          <div className="text-xs text-muted-foreground">{item.notes}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{item.category}</Badge>
                      </TableCell>
                      <TableCell>
                        {currencySymbol}
                        {item.purchasePrice} / {item.unitName}
                      </TableCell>
                      <TableCell>
                        <Badge variant={isLow ? "warning" : "success"}>
                          {item.stockQty} {item.unitName}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {item.minStockLevel} {item.unitName}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {item.expiryDate ? item.expiryDate.slice(0, 10) : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-10 px-3"
                            onClick={() => {
                              setAdjustTarget(item);
                              setAdjustType(StockMovementType.ADJUSTMENT_IN);
                              setAdjustQty("1");
                              setAdjustReason("New purchase received");
                            }}
                          >
                            <PackagePlus className="h-4 w-4" />
                            + In
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-10 px-3"
                            onClick={() => {
                              setAdjustTarget(item);
                              setAdjustType(StockMovementType.ADJUSTMENT_OUT);
                              setAdjustQty("1");
                              setAdjustReason("Used in kitchen");
                            }}
                          >
                            <MinusCircle className="h-4 w-4" />
                            - Used
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-10 w-10"
                            onClick={() => openEditModal(item)}
                            title="Edit ingredient"
                            aria-label="Edit ingredient"
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-10 w-10"
                            onClick={() => handleDeleteIngredient(item)}
                            title="Delete ingredient"
                            aria-label="Delete ingredient"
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

      {/* Stock Movement Log */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Recent Stock In / Used History</CardTitle>
          <CardDescription>Tracks deliveries, kitchen usage, damaged, and expired stock.</CardDescription>
        </CardHeader>
        <CardContent>
          {movements.length === 0 ? (
            <p className="text-sm text-muted-foreground">No stock updates recorded yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Ingredient</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Change</TableHead>
                  <TableHead>Balance</TableHead>
                  <TableHead>Reason</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movements.map((m) => {
                  const isPos = Number(m.quantityDelta) >= 0;
                  return (
                    <TableRow key={m.id}>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(m.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="font-medium">{m.ingredientName}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{m.type}</Badge>
                      </TableCell>
                      <TableCell
                        className={
                          isPos ? "font-semibold text-emerald-700" : "font-semibold text-red-700"
                        }
                      >
                        {isPos ? `+${m.quantityDelta}` : m.quantityDelta} {m.unitName}
                      </TableCell>
                      <TableCell>
                        {m.balanceAfter} {m.unitName}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{m.reason ?? "—"}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Ingredient Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {form.id ? "Edit Stock Item" : "Add Ingredient / Supply"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveIngredient} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ing-name">Ingredient / Supply Name</Label>
                <Input
                  id="ing-name"
                  placeholder="e.g. Mint Mojito Syrup Bottle, Brownie Bread, Waffle Mix"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ing-cat">Category</Label>
                  <Select
                    id="ing-cat"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ing-unit">Unit</Label>
                  <Select
                    id="ing-unit"
                    value={form.unitName}
                    onChange={(e) => setForm({ ...form, unitName: e.target.value })}
                  >
                    {COMMON_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ing-cost">Purchase Cost ({currencySymbol} / {form.unitName})</Label>
                  <Input
                    id="ing-cost"
                    inputMode="decimal"
                    className="h-11"
                    value={form.purchasePrice}
                    onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                    required
                  />
                </div>

                {!form.id && (
                  <div className="space-y-1.5">
                    <Label htmlFor="ing-qty">Opening Quantity</Label>
                    <Input
                      id="ing-qty"
                      inputMode="decimal"
                      className="h-11"
                      value={form.stockQty}
                      onChange={(e) => setForm({ ...form, stockQty: e.target.value })}
                      required
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="ing-min">Low-Stock Alert Level</Label>
                  <Input
                    id="ing-min"
                    inputMode="decimal"
                    className="h-11"
                    value={form.minStockLevel}
                    onChange={(e) => setForm({ ...form, minStockLevel: e.target.value })}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ing-exp">Expiry Date (Optional)</Label>
                  <Input
                    id="ing-exp"
                    type="date"
                    value={form.expiryDate}
                    onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ing-notes">Notes (Optional)</Label>
                <Input
                  id="ing-notes"
                  placeholder="e.g. 750ml bottle / supplier note"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : form.id ? "Save Changes" : "Add to Stock"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Adjust Ingredient Stock Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Update Stock — {adjustTarget.name}</h2>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-sm text-muted-foreground">
              Current Stock:{" "}
              <strong>
                {adjustTarget.stockQty} {adjustTarget.unitName}
              </strong>
            </p>
            <form onSubmit={handleAdjustSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ing-adj-type">Action</Label>
                <Select
                  id="ing-adj-type"
                  value={adjustType}
                  onChange={(e) => setAdjustType(e.target.value as StockMovementType)}
                >
                  <option value={StockMovementType.ADJUSTMENT_IN}>Add New Stock (+)</option>
                  <option value={StockMovementType.ADJUSTMENT_OUT}>Used / Consumed (-)</option>
                  <option value={StockMovementType.DAMAGED}>Damaged / Spilled (-)</option>
                  <option value={StockMovementType.EXPIRED}>Expired (-)</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ing-adj-qty">Quantity ({adjustTarget.unitName})</Label>
                <Input
                  id="ing-adj-qty"
                  inputMode="decimal"
                  className="h-11"
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ing-adj-reason">Reason</Label>
                <Input
                  id="ing-adj-reason"
                  placeholder="e.g. Received 6 bottles, finished in shift"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setAdjustTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={adjustSaving}>
                  {adjustSaving ? "Saving..." : "Update Stock"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
