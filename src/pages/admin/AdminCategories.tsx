import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/lib/supabaseClient";
import type { Category } from "@/types/database.types";
import { useLanguageStore } from "@/store/languageStore";
import {
  categoryDisplayName,
  collectSelfAndDescendantIds,
  compareCategories,
  flattenCategoryTree,
} from "@/lib/categoryTree";
import {
  Plus,
  Trash2,
  Pencil,
  FolderPlus,
  ChevronRight,
  ChevronDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import PageLoader from "@/components/PageLoader";

const emptyForm = { name_uz: "", name_ru: "", name_en: "", parent_id: "" };

export default function AdminCategories() {
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [reordering, setReordering] = useState(false);

  function toggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function load() {
    const { data } = await supabase.from("categories").select("*");
    setCategories([...(data ?? [])].sort(compareCategories));
  }

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(false);
  }

  function startEdit(c: Category) {
    setForm({
      name_uz: c.name_uz ?? "",
      name_ru: c.name_ru ?? "",
      name_en: c.name_en ?? "",
      parent_id: c.parent_id ?? "",
    });
    setEditingId(c.id);
    setShowForm(true);
  }

  function startAddSub(parentId: string) {
    setForm({ ...emptyForm, parent_id: parentId });
    setEditingId(null);
    setShowForm(true);
  }

  // Yangi (yoki boshqa otaga ko'chirilgan) kategoriya o'sha ota ichida
  // ro'yxat oxiriga tushadi.
  function nextSortOrder(parentId: string | null) {
    const orders = categories
      .filter((c) => c.parent_id === parentId)
      .map((c) => c.sort_order ?? 0);
    return orders.length ? Math.max(...orders) + 1 : 1;
  }

  // Kategoriyani bir ota ichida yuqoriga/pastga suradi. Barcha qo'shnilar
  // 1..n qilib qayta raqamlanadi — shunda bo'sh yoki takrorlangan
  // sort_order qiymatlari ham to'g'rilanib ketadi.
  async function move(c: Category, direction: -1 | 1) {
    const siblings = childrenOf(c.parent_id);
    const index = siblings.findIndex((s) => s.id === c.id);
    const target = index + direction;
    if (target < 0 || target >= siblings.length) return;

    const reordered = [...siblings];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    const changes = reordered
      .map((s, i) => ({ id: s.id, sort_order: i + 1, prev: s.sort_order }))
      .filter((x) => x.sort_order !== x.prev);

    const previous = categories;
    const newOrder = new Map(changes.map((x) => [x.id, x.sort_order]));
    setCategories(
      categories
        .map((cat) =>
          newOrder.has(cat.id) ? { ...cat, sort_order: newOrder.get(cat.id)! } : cat
        )
        .sort(compareCategories)
    );

    setReordering(true);
    const results = await Promise.all(
      changes.map((x) =>
        supabase.from("categories").update({ sort_order: x.sort_order }).eq("id", x.id)
      )
    );
    setReordering(false);

    const failed = results.find((r) => r.error);
    if (failed?.error) {
      console.error(failed.error);
      setCategories(previous);
      alert(`Xatolik: ${failed.error.message}`);
      load();
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parentId = form.parent_id || null;
    const editing = editingId ? categories.find((c) => c.id === editingId) : null;
    const parentChanged = !editing || editing.parent_id !== parentId;
    const payload = {
      name_uz: form.name_uz,
      name_ru: form.name_ru,
      name_en: form.name_en,
      parent_id: parentId,
      ...(parentChanged ? { sort_order: nextSortOrder(parentId) } : {}),
    };

    const { error } = editingId
      ? await supabase.from("categories").update(payload).eq("id", editingId)
      : await supabase.from("categories").insert(payload);

    if (error) {
      console.error(error);
      alert(`Xatolik: ${error.message}`);
      return;
    }

    resetForm();
    load();
  }

  async function handleDelete(id: string) {
    if (!confirm(t("admin.categories.confirmDelete"))) return;
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) {
      console.error(error);
      alert(`Xatolik: ${error.message}`);
      return;
    }
    load();
  }

  // Tahrirlanayotgan kategoriyani o'z-o'ziga yoki o'z avlodiga "ota" qilib
  // tanlashning oldini olish uchun ular "Ota kategoriya" ro'yxatidan chiqarib
  // tashlanadi (tsiklga yo'l qo'ymaslik uchun).
  const excludeIds = editingId
    ? collectSelfAndDescendantIds(categories, editingId)
    : new Set<string>();
  const categoryOptions = flattenCategoryTree(categories, language, excludeIds);

  const rootCategories = categories.filter((c) => !c.parent_id);
  // categories allaqachon compareCategories bo'yicha saralangan.
  const childrenOf = (id: string | null) => categories.filter((c) => c.parent_id === id);

  function renderCategoryRow(c: Category, depth: number, index: number, count: number) {
    const children = childrenOf(c.id);
    const isExpanded = expandedIds.has(c.id);
    return (
      <div key={c.id}>
        <div
          style={{ paddingLeft: `${depth * 1.25}rem` }}
          className="flex items-center justify-between border-t border-border py-2.5 first:border-t-0"
        >
          <div className="flex items-center gap-1">
            {children.length > 0 ? (
              <button
                type="button"
                onClick={() => toggleExpand(c.id)}
                aria-label={isExpanded ? t("admin.categories.collapse") : t("admin.categories.expand")}
                className="p-1 text-muted-foreground hover:text-foreground"
              >
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </button>
            ) : (
              <span className="w-6" />
            )}
            <span className="font-medium">{categoryDisplayName(c, language)}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => move(c, -1)}
              disabled={reordering || index === 0}
              aria-label={t("admin.categories.moveUp")}
              title={t("admin.categories.moveUp")}
              className="text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => move(c, 1)}
              disabled={reordering || index === count - 1}
              aria-label={t("admin.categories.moveDown")}
              title={t("admin.categories.moveDown")}
              className="mr-2 text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
            <button
              onClick={() => startAddSub(c.id)}
              aria-label={t("admin.categories.addSub")}
              title={t("admin.categories.addSub")}
              className="text-secondary hover:opacity-70"
            >
              <FolderPlus className="h-4 w-4" />
            </button>
            <button onClick={() => startEdit(c)} className="text-primary hover:opacity-70">
              <Pencil className="h-4 w-4" />
            </button>
            <button onClick={() => handleDelete(c.id)} className="text-red-500 hover:opacity-70">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
        {isExpanded &&
          children.map((child, i) => renderCategoryRow(child, depth + 1, i, children.length))}
      </div>
    );
  }

  if (loading) {
    return <PageLoader />;
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("admin.categories.title")}</h1>
        <button
          onClick={() => (showForm ? resetForm() : setShowForm(true))}
          className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          {showForm ? t("admin.categories.cancel") : t("admin.categories.add")}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-8 space-y-4 rounded-lg border border-border bg-card p-5"
        >
          {!editingId &&
            (() => {
              const parent = categories.find((c) => c.id === form.parent_id);
              return (
                parent && (
                  <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
                    {t("admin.categories.addingSubTo", {
                      name: categoryDisplayName(parent, language),
                    })}
                  </p>
                )
              );
            })()}

          <div className="grid gap-3 sm:grid-cols-3">
            <input
              placeholder={t("admin.categories.nameUz")}
              value={form.name_uz}
              onChange={(e) => setForm({ ...form, name_uz: e.target.value })}
              className="rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
            <input
              required
              placeholder={t("admin.categories.nameRu")}
              value={form.name_ru}
              onChange={(e) => setForm({ ...form, name_ru: e.target.value })}
              className="rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
            <input
              placeholder={t("admin.categories.nameEn")}
              value={form.name_en}
              onChange={(e) => setForm({ ...form, name_en: e.target.value })}
              className="rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>

          <select
            value={form.parent_id}
            onChange={(e) => setForm({ ...form, parent_id: e.target.value })}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">{t("admin.categories.noParent")}</option>
            {categoryOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {"  ".repeat(c.depth)}
                {c.depth > 0 ? "— " : ""}
                {c.label}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="rounded-md bg-secondary px-5 py-2.5 text-sm font-medium text-secondary-foreground hover:opacity-90"
          >
            {editingId ? t("admin.categories.save") : t("admin.categories.submitAdd")}
          </button>
        </form>
      )}

      <div className="rounded-lg border border-border bg-card px-4">
        {rootCategories.length === 0 && (
          <p className="py-4 text-sm text-muted-foreground">
            {t("admin.categories.noCategories")}
          </p>
        )}
        {rootCategories.map((c, i) => renderCategoryRow(c, 0, i, rootCategories.length))}
      </div>
    </div>
  );
}
