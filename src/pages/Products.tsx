import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ChevronRight, ChevronDown, LayoutList } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import type { CategoryTreeNode, Product } from "@/types/database.types";
import { useLanguageStore } from "@/store/languageStore";
import ProductCard from "@/components/ProductCard";
import PageLoader from "@/components/PageLoader";
import SectionHeading from "@/components/SectionHeading";
import Reveal from "@/components/Reveal";
import Seo from "@/components/Seo";
import AtomSpinner from "@/components/AtomSpinner";
import { cn } from "@/lib/utils";
import { collectSelfAndDescendantIds } from "@/lib/categoryTree";

// Kategoriyada minglab mahsulot bo'lishi mumkin: hammasini birdaniga
// yuklash sekin, PostgREST esa baribir 1000 tadan ko'pini qaytarmaydi.
// Shuning uchun sahifama-sahifa, "Yana ko'rsatish" tugmasi bilan yuklaymiz.
const PAGE_SIZE = 48;

export default function Products() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const searchQuery = searchParams.get("q")?.trim() ?? "";
  const categoryFromUrl = searchParams.get("category");
  const [categories, setCategories] = useState<CategoryTreeNode[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  // Faqat mobil ko'rinishga taalluqli (md+ da katalog CSS orqali doim ochiq).
  const [catalogOpen, setCatalogOpen] = useState(true);
  // Butun sahifa bo'yicha bitta loader — Bosh sahifadagidek, faqat birinchi
  // yuklanishda ko'rinadi (kategoriyalar VA birinchi mahsulot ro'yxati
  // tayyor bo'lguncha), shuning uchun loader navbar/sidebar paydo bo'lishi
  // bilan joyini o'zgartirib "sakramaydi".
  const [initialLoading, setInitialLoading] = useState(true);
  // Keyinchalik kategoriya almashtirilganda/qidiruvda faqat mahsulotlar
  // ro'yxati o'rnida ko'rinadigan kichik loader.
  const [productsLoading, setProductsLoading] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  // Kategoriya/qidiruv almashganda eski so'rov kechikib kelib, yangi
  // natijalarni ustidan yozib yubormasligi uchun.
  const requestId = useRef(0);
  const language = useLanguageStore((s) => s.language);

  function toggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  useEffect(() => {
    supabase
      .rpc("get_category_tree", { p_locale: language })
      .then(({ data }) => {
        setCategories(data ?? []);
        // Kategoriya umuman bo'lmasa, mahsulot so'rovi hech qachon
        // ishga tushmaydi — loader abadiy osilib qolmasligi uchun shu
        // yerning o'zida ham yopamiz.
        if (!data || data.length === 0) setInitialLoading(false);
      });
  }, [language]);

  // Sahifa birinchi ochilganda "hammasi" ko'rinishi o'rniga to'g'ridan-to'g'ri
  // kategoriya tanlangan holda ochiladi: agar URL'da ?category= bo'lsa o'sha,
  // aks holda birinchi (asosiy) kategoriya.
  useEffect(() => {
    if (activeCategory !== null || categories.length === 0) return;
    if (categoryFromUrl && categories.some((c) => c.id === categoryFromUrl)) {
      setActiveCategory(categoryFromUrl);
      setExpandedIds((prev) => new Set(prev).add(categoryFromUrl));
      return;
    }
    const firstRoot = categories.find((c) => !c.parent_id);
    if (firstRoot) setActiveCategory(firstRoot.id);
  }, [categories, activeCategory, categoryFromUrl]);

  function productsQuery() {
    let query = supabase.from("products").select("*", { count: "exact" }).eq("is_active", true);
    if (searchQuery) {
      // Qidiruv butun katalog bo'yicha, tanlangan kategoriyadan qat'i nazar ishlaydi.
      const safeQuery = searchQuery.replace(/[,()%]/g, "");
      query = query.or(
        `name_uz.ilike.%${safeQuery}%,name_ru.ilike.%${safeQuery}%,name_en.ilike.%${safeQuery}%`
      );
    } else {
      // Ota kategoriya tanlanganda uning ichidagi barcha (har qanday
      // chuqurlikdagi) kategoriyalar mahsulotlari ham ko'rinadi — aks holda
      // mahsulotlar faqat pastki kategoriyalarda turgan bo'limlar bo'sh
      // ko'rinardi.
      const ids = [...collectSelfAndDescendantIds(categories, activeCategory!)];
      query = query.in("category_id", ids);
    }
    // Barqaror tartib — aks holda sahifalar orasida takror/tushib qolgan
    // mahsulotlar paydo bo'lishi mumkin.
    return query.order("created_at").order("id");
  }

  useEffect(() => {
    if (!searchQuery && !activeCategory) return;
    const id = ++requestId.current;
    setProductsLoading(true);
    setLoadingMore(false);
    productsQuery()
      .range(0, PAGE_SIZE - 1)
      .then(({ data, count }) => {
        if (id !== requestId.current) return;
        setProducts(data ?? []);
        setTotalCount(count ?? 0);
        setProductsLoading(false);
        setInitialLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory, searchQuery]);

  function loadMore() {
    const id = requestId.current;
    const from = products.length;
    setLoadingMore(true);
    productsQuery()
      .range(from, from + PAGE_SIZE - 1)
      .then(({ data, count }) => {
        if (id !== requestId.current) return;
        setProducts((prev) => [...prev, ...(data ?? [])]);
        if (count != null) setTotalCount(count);
        setLoadingMore(false);
      });
  }

  // get_category_tree() cheksiz chuqurlikdagi daraxtni depth/path bilan
  // qaytaradi — har bir tugunning bolalarini parent_id orqali topamiz.
  const roots = categories.filter((c) => !c.parent_id);
  const childrenOf = (parentId: string) =>
    categories.filter((c) => c.parent_id === parentId);

  function selectCategory(id: string) {
    if (searchQuery) navigate("/products");
    setActiveCategory(id);
  }

  function renderCategoryNode(node: CategoryTreeNode) {
    const children = childrenOf(node.id);
    const isExpanded = expandedIds.has(node.id);
    const isActive = !searchQuery && activeCategory === node.id;
    const isRoot = node.depth === 0;
    return (
      <div key={node.id} className={isRoot ? "mt-1" : ""}>
        <div
          className={cn(
            "flex items-center rounded-md transition-colors duration-200",
            isActive && isRoot && "bg-primary text-primary-foreground",
            isActive && !isRoot && "bg-primary/5 font-medium text-primary",
            !isActive && "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <button
            type="button"
            onClick={() => {
              selectCategory(node.id);
              if (children.length > 0) {
                setExpandedIds((prev) => new Set(prev).add(node.id));
              }
            }}
            style={{ paddingLeft: `${0.75 + node.depth * 1.25}rem` }}
            className={cn(
              "flex-1 pr-2 text-left",
              isRoot ? "py-2.5 text-[15px]" : "py-2 text-sm"
            )}
          >
            {node.name}
          </button>
          {children.length > 0 && (
            <button
              type="button"
              onClick={() => toggleExpand(node.id)}
              aria-label={isExpanded ? t("products.collapse") : t("products.expand")}
              className="shrink-0 p-2.5"
            >
              {isExpanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>
          )}
        </div>
        {isExpanded && children.length > 0 && (
          <div className="py-1">{children.map((child) => renderCategoryNode(child))}</div>
        )}
      </div>
    );
  }

  const seoTitle = searchQuery
    ? t("products.searchResultsTitle", { query: searchQuery })
    : t("products.title");

  if (initialLoading) {
    return (
      <>
        <Seo title={seoTitle} />
        <PageLoader />
      </>
    );
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:py-10 md:flex-row md:gap-8 lg:gap-10">
      <Seo title={seoTitle} />
      {/* ===== SIDEBAR — KATALOG ===== */}
      {/* Mobilda: sarlavhasi bosilganda yig'iladigan, ichida scroll qiladigan
          quti — aks holda uzun daraxt mahsulotlarni ekrandan pastga surardi.
          Desktopda (md+) chapda doim ochiq sobit ustun. */}
      <aside className="w-full shrink-0 overflow-hidden rounded-lg border border-border bg-card shadow-sm md:w-56 md:overflow-visible md:border-0 md:bg-transparent md:shadow-none lg:w-72">
        <button
          type="button"
          onClick={() => setCatalogOpen((v) => !v)}
          aria-expanded={catalogOpen}
          className="flex w-full items-center gap-2.5 px-4 py-3.5 text-left md:pointer-events-none md:mb-3 md:px-0 md:py-0"
        >
          <LayoutList className="h-5 w-5 shrink-0 text-primary md:hidden" />
          <span className="flex-1 text-lg font-semibold md:text-2xl">
            {t("products.catalog")}
          </span>
          <ChevronDown
            className={cn(
              "h-5 w-5 shrink-0 transition-transform duration-200 md:hidden",
              catalogOpen && "rotate-180"
            )}
          />
        </button>

        <div
          className={cn(
            "max-h-[45vh] overflow-y-auto px-2 pb-2 md:block md:max-h-none md:overflow-visible md:p-0",
            catalogOpen ? "block" : "hidden"
          )}
        >
          {roots.map((root) => renderCategoryNode(root))}
        </div>
      </aside>

      {/* ===== MAHSULOTLAR RO'YXATI ===== */}
      <section className="flex-1">
        <SectionHeading>{seoTitle}</SectionHeading>
        {productsLoading ? (
          <PageLoader className="min-h-[30vh] py-12" />
        ) : (
          // lg'da yon paneldagi katalog ~256px joyni egallaydi, shuning uchun
          // 4-ustunga faqat xl'dan o'tamiz — aks holda kartalar siqilib ketadi.
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
            {products.length === 0 && (
              <p className="col-span-full text-sm text-muted-foreground">
                {searchQuery ? t("products.noSearchResults") : t("products.noProducts")}
              </p>
            )}
            {products.map((p, i) => (
              // Faqat birinchi ekranga tushadigan kartalar kechikadi —
              // uzun ro'yxatda har bir kartani navbat bilan kutish
              // sekin va zerikarli ko'rinardi.
              <Reveal key={p.id} delay={Math.min(i % PAGE_SIZE, 7) * 60} className="h-full">
                <ProductCard product={p} />
              </Reveal>
            ))}
          </div>
        )}
        {!productsLoading && products.length > 0 && products.length < totalCount && (
          <div className="mt-8 flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="flex items-center gap-2 rounded-lg border border-border bg-card px-6 py-2.5 text-sm font-medium transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-60"
            >
              {loadingMore && <AtomSpinner size={16} />}
              {t("products.showMore")}
            </button>
            <p className="text-xs text-muted-foreground">
              {t("products.shownOf", { shown: products.length, total: totalCount })}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
