"use client";

import { useCallback, useState } from "react";
import { useApp, useQuery } from "@/lib/store";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Field, SelectField } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import {
  Package, AlertTriangle, Plus, Minus, Trash2, Edit, RotateCcw,
  FolderOpen, Search, ArrowUpDown,
} from "lucide-react";
import type { InventoryItem, InventoryCategory } from "@/lib/types";

type Tab = "all" | "low" | "categories";
type StockAction = "restock" | "usage" | "waste" | "adjustment";

const UNITS = ["kg", "g", "liter", "ml", "piece", "pack", "bottle", "dozen", "box"];
const REASONS: { value: StockAction; label: string }[] = [
  { value: "restock", label: "Restock" },
  { value: "usage", label: "Usage" },
  { value: "waste", label: "Waste" },
  { value: "adjustment", label: "Adjustment" },
];

export default function InventoryPage() {
  const { t, locale } = useApp();
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("");

  // Modals
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [stockItem, setStockItem] = useState<InventoryItem | null>(null);
  const [showAddCat, setShowAddCat] = useState(false);

  // Stock change form
  const [stockChange, setStockChange] = useState(0);
  const [stockReason, setStockReason] = useState<StockAction>("restock");
  const [stockNote, setStockNote] = useState("");

  // Add/edit form
  const [formName, setFormName] = useState("");
  const [formUnit, setFormUnit] = useState("kg");
  const [formMinStock, setFormMinStock] = useState(0);
  const [formCostPerUnit, setFormCostPerUnit] = useState(0);
  const [formCategoryId, setFormCategoryId] = useState("");
  const [formQuantity, setFormQuantity] = useState(0);
  const [catName, setCatName] = useState("");

  const { data: items, reload: reloadItems } = useQuery<InventoryItem[]>(
    `/api/inventory${filterCat ? `?categoryId=${filterCat}` : ""}`,
  );
  const { data: categories, reload: reloadCats } = useQuery<InventoryCategory[]>("/api/inventory/categories");

  const l = useCallback(
    (item: { name: string; nameAm?: string; nameOm?: string }) =>
      (locale === "am" && item.nameAm) || (locale === "om" && item.nameOm) || item.name,
    [locale],
  );

  const filteredItems = (items ?? []).filter((item) => {
    if (tab === "low" && !item.isLowStock) return false;
    if (search && !item.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const lowCount = (items ?? []).filter((i) => i.isLowStock).length;

  // ─── Handlers ─────────────────────────────────────────────────────────

  const openAdd = () => {
    setFormName(""); setFormUnit("kg"); setFormMinStock(0);
    setFormCostPerUnit(0); setFormCategoryId(""); setFormQuantity(0);
    setEditItem(null); setShowAdd(true);
  };

  const openEdit = (item: InventoryItem) => {
    setFormName(item.name); setFormUnit(item.unit); setFormMinStock(item.minStock);
    setFormCostPerUnit(item.costPerUnit); setFormCategoryId(item.categoryId || "");
    setFormQuantity(item.quantity);
    setEditItem(item); setShowAdd(true);
  };

  const openStockChange = (item: InventoryItem) => {
    setStockItem(item); setStockChange(0); setStockReason("restock"); setStockNote("");
  };

  const saveItem = async () => {
    if (!formName.trim()) return;
    try {
      if (editItem) {
        await api(`/api/inventory/${editItem.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: formName, unit: formUnit, minStock: formMinStock,
            costPerUnit: formCostPerUnit, categoryId: formCategoryId || null,
          }),
        });
      } else {
        await api("/api/inventory", {
          method: "POST",
          body: JSON.stringify({
            name: formName, unit: formUnit, minStock: formMinStock,
            costPerUnit: formCostPerUnit, categoryId: formCategoryId || null,
            quantity: formQuantity,
          }),
        });
      }
      setShowAdd(false);
      void reloadItems();
    } catch { /* handled */ }
  };

  const deleteItem = async (id: string) => {
    if (!confirm("Delete this inventory item?")) return;
    try {
      await api(`/api/inventory/${id}`, { method: "DELETE" });
      void reloadItems();
    } catch { /* handled */ }
  };

  const submitStockChange = async () => {
    if (!stockItem || stockChange === 0) return;
    const change = stockReason === "usage" || stockReason === "waste" ? -Math.abs(stockChange) : Math.abs(stockChange);
    try {
      await api(`/api/inventory/${stockItem.id}/log`, {
        method: "POST",
        body: JSON.stringify({ change, reason: stockReason, note: stockNote }),
      });
      setStockItem(null);
      void reloadItems();
    } catch { /* handled */ }
  };

  const saveCategory = async () => {
    if (!catName.trim()) return;
    try {
      await api("/api/inventory/categories", {
        method: "POST",
        body: JSON.stringify({ name: catName }),
      });
      setCatName("");
      setShowAddCat(false);
      void reloadCats();
    } catch { /* handled */ }
  };

  const deleteCategory = async (id: string) => {
    if (!confirm("Delete this category?")) return;
    try {
      await api(`/api/inventory/categories/${id}`, { method: "DELETE" });
      void reloadCats();
    } catch { /* handled */ }
  };

  return (
    <div className="inv">
      <header className="inv__header">
        <div className="inv__title">
          <Package size={24} />
          <h1>{t("nav.inventory" as never) || "Inventory"}</h1>
          {lowCount > 0 && (
            <span className="inv__alert-badge">
              <AlertTriangle size={14} /> {lowCount} low
            </span>
          )}
        </div>
        <Button onClick={openAdd}><Plus size={16} /> Add Item</Button>
      </header>

      {/* Tabs */}
      <div className="inv__tabs">
        {([
          { key: "all" as Tab, label: "All Items", icon: <Package size={14} /> },
          { key: "low" as Tab, label: `Low Stock (${lowCount})`, icon: <AlertTriangle size={14} /> },
          { key: "categories" as Tab, label: "Categories", icon: <FolderOpen size={14} /> },
        ]).map((t) => (
          <button
            key={t.key}
            className={`inv__tab ${tab === t.key ? "inv__tab--active" : ""}`}
            onClick={() => setTab(t.key)}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Items tab */}
      {(tab === "all" || tab === "low") && (
        <>
          <div className="inv__filters">
            <div className="inv__search">
              <Search size={16} />
              <input
                placeholder="Search items..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="inv__cat-filter"
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
            >
              <option value="">All Categories</option>
              {(categories ?? []).map((c) => (
                <option key={c.id} value={c.id}>{l(c)}</option>
              ))}
            </select>
          </div>

          {filteredItems.length === 0 ? (
            <div className="inv__empty">
              <Package size={48} strokeWidth={1} />
              <p>{tab === "low" ? "No low stock items" : "No inventory items yet"}</p>
            </div>
          ) : (
            <div className="inv__list">
              {filteredItems.map((item) => (
                <div key={item.id} className={`inv__row ${item.isLowStock ? "inv__row--low" : ""}`}>
                  <div className="inv__row-info">
                    <strong>{l(item)}</strong>
                    {item.categoryName && <small className="inv__cat-badge">{item.categoryName}</small>}
                  </div>
                  <div className="inv__row-stock">
                    <div className="inv__stock-bar">
                      <div
                        className="inv__stock-fill"
                        style={{
                          width: `${item.minStock > 0 ? Math.min(100, (item.quantity / (item.minStock * 2)) * 100) : 100}%`,
                          background: item.isLowStock ? "#ef4444" : "#22c55e",
                        }}
                      />
                    </div>
                    <span className="inv__stock-text">
                      {item.quantity} {item.unit}
                      {item.minStock > 0 && <small> (min: {item.minStock})</small>}
                    </span>
                  </div>
                  <div className="inv__row-cost">
                    {item.costPerUnit > 0 && <span>ETB {item.costPerUnit.toFixed(2)}/{item.unit}</span>}
                  </div>
                  <div className="inv__row-actions">
                    <button title="Restock" onClick={() => openStockChange(item)} className="inv__action-btn inv__action-btn--restock">
                      <RotateCcw size={14} />
                    </button>
                    <button title="Record usage" onClick={() => { openStockChange(item); setStockReason("usage"); }} className="inv__action-btn inv__action-btn--usage">
                      <Minus size={14} />
                    </button>
                    <button title="Edit" onClick={() => openEdit(item)} className="inv__action-btn">
                      <Edit size={14} />
                    </button>
                    <button title="Delete" onClick={() => deleteItem(item.id)} className="inv__action-btn inv__action-btn--danger">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Categories tab */}
      {tab === "categories" && (
        <div className="inv__categories">
          <Button size="sm" onClick={() => setShowAddCat(true)} style={{ marginBottom: "1rem" }}>
            <Plus size={14} /> Add Category
          </Button>
          {(categories ?? []).length === 0 ? (
            <div className="inv__empty">
              <FolderOpen size={48} strokeWidth={1} />
              <p>No categories yet</p>
            </div>
          ) : (
            <div className="inv__cat-list">
              {(categories ?? []).map((cat) => (
                <div key={cat.id} className="inv__cat-row">
                  <FolderOpen size={16} />
                  <span>{l(cat)}</span>
                  <button onClick={() => deleteCategory(cat.id)} className="inv__action-btn inv__action-btn--danger">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add/Edit Item Modal */}
      {showAdd && (
        <Modal open title={editItem ? "Edit Item" : "Add Inventory Item"} onClose={() => setShowAdd(false)}>
          <div className="inv__modal-form">
            <Field label="Name" value={formName} onChange={(e) => setFormName(e.target.value)} />
            <SelectField label="Unit" value={formUnit} onChange={(e) => setFormUnit(e.target.value)}>
              {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </SelectField>
            <SelectField label="Category" value={formCategoryId} onChange={(e) => setFormCategoryId(e.target.value)}>
              <option value="">None</option>
              {(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </SelectField>
            {!editItem && (
              <Field label="Initial Quantity" type="number" value={String(formQuantity)} onChange={(e) => setFormQuantity(Number(e.target.value))} />
            )}
            <Field label="Min Stock Level" type="number" value={String(formMinStock)} onChange={(e) => setFormMinStock(Number(e.target.value))} />
            <Field label="Cost per Unit (ETB)" type="number" value={String(formCostPerUnit)} onChange={(e) => setFormCostPerUnit(Number(e.target.value))} />
            <Button onClick={saveItem} disabled={!formName.trim()}>
              {editItem ? "Update" : "Create"}
            </Button>
          </div>
        </Modal>
      )}

      {/* Stock Change Modal */}
      {stockItem && (
        <Modal open title={`Stock Change: ${stockItem.name}`} onClose={() => setStockItem(null)}>
          <p style={{ color: "var(--lux-text-muted)", marginBottom: "1rem" }}>
            Current: {stockItem.quantity} {stockItem.unit}
          </p>
          <div className="inv__modal-form">
            <SelectField label="Reason" value={stockReason} onChange={(e) => setStockReason(e.target.value as StockAction)}>
              {REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </SelectField>
            <Field label={`Quantity (${stockItem.unit})`} type="number" value={String(stockChange)} onChange={(e) => setStockChange(Number(e.target.value))} />
            <Field label="Notes (optional)" value={stockNote} onChange={(e) => setStockNote(e.target.value)} />
            <Button onClick={submitStockChange} disabled={stockChange === 0}>
              {stockReason === "restock" || stockReason === "adjustment" ? (
                <><Plus size={14} /> Add Stock</>
              ) : (
                <><Minus size={14} /> Remove Stock</>
              )}
            </Button>
          </div>
        </Modal>
      )}

      {/* Add Category Modal */}
      {showAddCat && (
        <Modal open title="Add Category" onClose={() => setShowAddCat(false)}>
          <div className="inv__modal-form">
            <Field label="Category Name" value={catName} onChange={(e) => setCatName(e.target.value)} />
            <Button onClick={saveCategory} disabled={!catName.trim()}>Create</Button>
          </div>
        </Modal>
      )}

      <style>{`
        .inv { padding: 1.5rem; max-width: 1100px; margin: 0 auto; }
        .inv__header {
          display: flex; justify-content: space-between; align-items: center;
          margin-bottom: 1.25rem;
        }
        .inv__title { display: flex; align-items: center; gap: 0.75rem; }
        .inv__title h1 { margin: 0; font-size: 1.35rem; }
        .inv__alert-badge {
          display: inline-flex; align-items: center; gap: 0.25rem;
          background: var(--lux-badge); color: white;
          padding: 0.2rem 0.6rem; border-radius: 1rem;
          font-size: 0.75rem; font-weight: 600;
        }
        .inv__tabs {
          display: flex; gap: 0.25rem; margin-bottom: 1rem;
          border-bottom: 1px solid var(--lux-border);
          padding-bottom: 0;
        }
        .inv__tab {
          display: flex; align-items: center; gap: 0.3rem;
          padding: 0.6rem 1rem; border: none; background: none;
          cursor: pointer; font-size: 0.85rem; font-weight: 500;
          border-bottom: 2px solid transparent;
          transition: all 0.15s; color: var(--lux-text-muted);
        }
        .inv__tab--active { color: var(--lux-primary); border-bottom-color: var(--lux-primary); }
        .inv__filters {
          display: flex; gap: 0.75rem; margin-bottom: 1rem; flex-wrap: wrap;
        }
        .inv__search {
          display: flex; align-items: center; gap: 0.5rem;
          padding: 0.5rem 0.75rem; border: 1px solid var(--lux-border);
          border-radius: 8px; flex: 1; min-width: 200px;
          background: var(--lux-surface);
        }
        .inv__search input { border: none; outline: none; flex: 1; background: none; font-size: 0.875rem; }
        .inv__cat-filter {
          padding: 0.5rem; border: 1px solid var(--lux-border);
          border-radius: 8px; font-size: 0.85rem; background: var(--lux-surface);
        }
        .inv__list { display: flex; flex-direction: column; gap: 0.5rem; }
        .inv__row {
          display: grid; grid-template-columns: 1fr 200px 100px auto;
          align-items: center; gap: 0.75rem; padding: 0.75rem 1rem;
          background: var(--lux-surface); border-radius: 10px;
          border: 1px solid var(--lux-border);
          transition: border-color 0.15s;
        }
        .inv__row:hover { border-color: var(--lux-primary); }
        .inv__row--low { border-left: 3px solid #ef4444; }
        @media (max-width: 768px) {
          .inv__row { grid-template-columns: 1fr; gap: 0.5rem; }
        }
        .inv__row-info strong { display: block; font-size: 0.9rem; }
        .inv__cat-badge {
          display: inline-block; background: var(--lux-bg);
          padding: 0.1rem 0.4rem; border-radius: 4px;
          font-size: 0.7rem; color: var(--lux-text-muted); margin-top: 0.1rem;
        }
        .inv__stock-bar {
          width: 100%; height: 6px; border-radius: 3px;
          background: var(--lux-bg); overflow: hidden; margin-bottom: 0.25rem;
        }
        .inv__stock-fill { height: 100%; border-radius: 3px; transition: width 0.3s; }
        .inv__stock-text { font-size: 0.8rem; font-weight: 500; }
        .inv__stock-text small { color: var(--lux-text-muted); }
        .inv__row-cost { font-size: 0.8rem; color: var(--lux-text-muted); }
        .inv__row-actions { display: flex; gap: 0.25rem; }
        .inv__action-btn {
          width: 30px; height: 30px; border-radius: 6px;
          border: 1px solid var(--lux-border);
          background: none; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          transition: all 0.15s; color: var(--lux-text);
        }
        .inv__action-btn:hover { background: var(--lux-bg); }
        .inv__action-btn--restock:hover { color: #22c55e; border-color: #22c55e; }
        .inv__action-btn--usage:hover { color: #eab308; border-color: #eab308; }
        .inv__action-btn--danger:hover { color: #ef4444; border-color: #ef4444; }
        .inv__empty {
          text-align: center; padding: 3rem 0; color: var(--lux-text-muted);
        }
        .inv__empty p { margin: 0.75rem 0 0; }
        .inv__categories { padding-top: 0.5rem; }
        .inv__cat-list { display: flex; flex-direction: column; gap: 0.5rem; }
        .inv__cat-row {
          display: flex; align-items: center; gap: 0.75rem;
          padding: 0.75rem 1rem; background: var(--lux-surface);
          border-radius: 10px; border: 1px solid var(--lux-border);
        }
        .inv__cat-row span { flex: 1; font-weight: 500; }
        .inv__modal-form { display: flex; flex-direction: column; gap: 0.75rem; margin-top: 1rem; }
      `}</style>
    </div>
  );
}
