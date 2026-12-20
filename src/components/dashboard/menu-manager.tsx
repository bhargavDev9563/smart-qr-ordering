"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Pencil,
  Plus,
  Trash2,
  X,
  Power,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VegIcon } from "@/components/shared/veg-icon";
import { FoodImage } from "@/components/shared/food-image";
import {
  createMenuItem,
  deleteMenuItem,
  updateMenuItem,
  type MenuItemInput,
} from "@/lib/api";
import { cn, formatINR } from "@/lib/utils";
import { MENU_CATEGORIES, type MenuCategory, type MenuItem } from "@/types/database";

const EMPTY_FORM: MenuItemInput = {
  name: "",
  description: "",
  price: 200,
  category: "Main Course",
  image:
    "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800&auto=format&fit=crop&q=80",
  spicy_level: 1,
  is_available: true,
  stock: 20,
};

export function MenuManager({
  items,
  onChanged,
}: {
  items: MenuItem[];
  onChanged: () => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [form, setForm] = useState<MenuItemInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  function openAdd() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(item: MenuItem) {
    setEditing(item);
    setForm({
      name: item.name,
      description: item.description,
      price: item.price,
      category: item.category,
      image: item.image,
      spicy_level: item.spicy_level,
      is_available: item.is_available,
      stock: item.stock,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault;
    if (!form.name.trim()) {
      toast.error("Please enter item name");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateMenuItem(editing.id, form);
        toast.success(`Updated ${form.name}`);
      } else {
        await createMenuItem(form);
        toast.success(`Added ${form.name} to menu`);
      }
      setModalOpen(false);
      onChanged;
    } catch (err) {
      console.error(err);
      toast.error("Failed to save menu item");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleAvailability(item: MenuItem) {
    try {
      await updateMenuItem(item.id, { is_available: !item.is_available });
      toast.success(
        item.is_available
          ? `${item.name} marked Out of Stock`
          : `${item.name} is back in stock!`
      );
      onChanged;
    } catch (err) {
      console.error(err);
      toast.error("Could not update availability");
    }
  }

  async function handleRestock(item: MenuItem) {
    try {
      await updateMenuItem(item.id, { stock: 20, is_available: true });
      toast.success(`Restocked ${item.name} to 20 units`);
      onChanged;
    } catch (err) {
      console.error(err);
      toast.error("Could not restock");
    }
  }

  async function handleDelete(item: MenuItem) {
    try {
      await deleteMenuItem(item.id);
      toast.success(`Deleted ${item.name}`);
      onChanged;
    } catch (err) {
      console.error(err);
      toast.error("Could not delete item");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            Menu Management 
          </h2>
          <p className="text-xs text-zinc-400">
            {items.length} dishes - Add, edit, delete, toggle stock status
          </p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="h-4 w-4" />
          Add New Dish
        </Button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-border bg-surface-elevated text-xs uppercase tracking-wider text-zinc-400">
            <tr>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {items.map((item) => {
              const lowStock = item.stock < 5;
              return (
                <tr key={item.id} className="hover:bg-surface-elevated/50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-border">
                        <FoodImage src={item.image} alt={item.name} />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <VegIcon />
                          <span className="font-semibold text-white">
                            {item.name}
                          </span>
                        </div>
                        <p className="line-clamp-1 max-w-[260px] text-xs text-zinc-500">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-zinc-300">{item.category}</td>
                  <td className="px-4 py-3 font-bold text-saffron">
                    {formatINR(item.price)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "font-bold",
                          lowStock ? "text-red-400" : "text-zinc-200"
                        )}
                      >
                        {item.stock}
                      </span>
                      {lowStock && (
                        <button
                          onClick={() => handleRestock(item)}
                          className="inline-flex items-center gap-1 rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-300 hover:bg-red-500/30"
                        >
                          <AlertTriangle className="h-3 w-3" />
                          Restock +20
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={item.is_available ? "success" : "danger"}>
                      {item.is_available ? "In Stock" : "Out of Stock"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleToggleAvailability(item)}
                        title="Toggle Out of Stock"
                      >
                        <Power className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openEdit(item)}
                        title="Edit item"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDelete(item)}
                        title="Delete item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-border bg-surface p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-lg font-extrabold text-white">
                {editing ? "Edit Menu Item" : "Add New Menu Item"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-elevated text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <Label>Dish Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Paneer Lababdar"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Description</Label>
              <textarea
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                rows={2}
                placeholder="Short appetizing description..."
                className="w-full rounded-xl border border-border bg-surface-elevated p-3 text-sm text-white placeholder:text-zinc-500 focus:border-saffron focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Price (Rs.)</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.price}
                  onChange={(e) =>
                    setForm({ ...form, price: Number(e.target.value) })
                  }
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Stock Qty</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.stock}
                  onChange={(e) =>
                    setForm({ ...form, stock: Number(e.target.value) })
                  }
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      category: e.target.value as MenuCategory,
                    })
                  }
                  className="h-11 w-full rounded-xl border border-border bg-surface-elevated px-3 text-sm text-white focus:border-saffron focus:outline-none"
                >
                  {MENU_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Spicy Level (0-3)</Label>
                <select
                  value={form.spicy_level}
                  onChange={(e) =>
                    setForm({ ...form, spicy_level: Number(e.target.value) })
                  }
                  className="h-11 w-full rounded-xl border border-border bg-surface-elevated px-3 text-sm text-white focus:border-saffron focus:outline-none"
                >
                  <option value={0}>0 - Mild</option>
                  <option value={1}>1 - Light</option>
                  <option value={2}>2 - Medium</option>
                  <option value={3}>3 - Spicy</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Image URL (Unsplash)</Label>
              <Input
                value={form.image}
                onChange={(e) => setForm({ ...form, image: e.target.value })}
                placeholder="https://images.unsplash.com/..."
              />
            </div>

            <div className="flex items-center gap-6 pt-1">
              <label className="flex items-center gap-2 text-sm text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_available}
                  onChange={(e) =>
                    setForm({ ...form, is_available: e.target.checked })
                  }
                  className="h-4 w-4 accent-saffron"
                />
                Available for Order
              </label>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : editing ? "Save Changes" : "Add Dish"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
