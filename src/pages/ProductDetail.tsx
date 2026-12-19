import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronLeft, Heart, ShoppingCart } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import type { Product } from "@/types/database.types";
import { useCartStore } from "@/store/cartStore";
import { useFavoritesStore } from "@/store/favoritesStore";
import { useLanguageStore } from "@/store/languageStore";
import { productName, productDescription, productTechParams } from "@/lib/i18n";
import PageLoader from "@/components/PageLoader";
import FadeImage from "@/components/FadeImage";
import Seo from "@/components/Seo";
import AvailabilityBadge from "@/components/AvailabilityBadge";
import { cn } from "@/lib/utils";

// Admin ba'zan barcha xususiyatlarni bitta "Nomi" maydoniga qator-qator
// ("Плотность: 1,35 г/см³" ↵ "ГОСТ: 4461-77") yozib, "Qiymati"ni bo'sh
// qoldiradi. Bunday yozuvni har bir "nom: qiymat" qatori alohida jadval
// qatori bo'ladigan qilib ajratamiz — aks holda hammasi bitta katakka
// tiqilib, ikkinchi ustun bo'sh qolardi.
function toSpecRows(params: Record<string, string> | null | undefined): [string, string][] {
  return Object.entries(params ?? {}).flatMap(([key, value]): [string, string][] => {
    if (value.trim()) return [[key, value]];
    return key
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line): [string, string] => {
        const i = line.indexOf(":");
        return i > 0 ? [line.slice(0, i).trim(), line.slice(i + 1).trim()] : [line, ""];
      });
  });
}

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);
  const addItem = useCartStore((s) => s.addItem);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const isFavorite = useFavoritesStore((s) => (product ? s.isFavorite(product.id) : false));

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    supabase
      .from("products")
      .select("*")
      .eq("id", id)
      .single()
      .then(({ data }) => {
        setProduct(data ?? null);
        setActiveImage(0);
        setLoading(false);
      });
  }, [id]);

  if (loading) {
    return <PageLoader />;
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center">
        <Seo title={t("products.detail.notFound")} noindex />
        <p className="text-muted-foreground">{t("products.detail.notFound")}</p>
        <Link to="/products" className="mt-4 inline-block text-primary hover:underline">
          {t("products.detail.back")}
        </Link>
      </div>
    );
  }

  const images = product.image_urls ?? [];
  const description = productDescription(product, language);
  const techRows = toSpecRows(productTechParams(product, language));

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <Seo title={productName(product, language)} />
      <Link
        to="/products"
        className="mb-5 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
      >
        <ChevronLeft className="h-4 w-4" />
        {t("products.detail.back")}
      </Link>

      <div className="grid gap-6 md:grid-cols-2 md:gap-10">
        <div>
          <div className="aspect-square overflow-hidden rounded-xl border border-border bg-white">
            {images[activeImage] && (
              <FadeImage
                key={images[activeImage]}
                src={images[activeImage]}
                alt={productName(product, language)}
                className="h-full w-full object-cover"
              />
            )}
          </div>
          {images.length > 1 && (
            // 5 ustunli teng tarmoq: kichik rasmlar asosiy rasm kengligini
            // to'liq egallaydi, soni 5 dan oshsa keyingi qatorga o'tadi.
            <div className="mt-3 grid grid-cols-5 gap-2 sm:gap-3">
              {images.map((url, idx) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={cn(
                    "aspect-square overflow-hidden rounded-lg border-2 bg-white transition-colors duration-200",
                    idx === activeImage
                      ? "border-primary"
                      : "border-border hover:border-primary/40"
                  )}
                >
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {productName(product, language)}
            </h1>
            <button
              type="button"
              onClick={() => toggleFavorite(product.id)}
              aria-label={
                isFavorite
                  ? t("products.removeFromFavorites")
                  : t("products.addToFavorites")
              }
              className="shrink-0 rounded-lg border border-border p-2.5 text-muted-foreground transition-colors hover:border-red-200 hover:text-red-500"
            >
              <Heart
                className={cn(
                  "h-5 w-5 transition-transform duration-200",
                  isFavorite && "scale-110 fill-red-500 text-red-500"
                )}
              />
            </button>
          </div>
          <AvailabilityBadge
            availability={product.availability}
            size="md"
            className="mt-3"
          />

          {description && (
            <div className="mt-6">
              <h2 className="mb-2 text-lg font-semibold">{t("products.detail.description")}</h2>
              <p className="whitespace-pre-line leading-relaxed text-muted-foreground">
                {description}
              </p>
            </div>
          )}

          {techRows.length > 0 && (
            <div className="mt-6">
              <h2 className="mb-2 text-lg font-semibold">{t("products.detail.techParams")}</h2>
              <dl className="text-sm">
                {techRows.map(([k, v], i) => (
                  <div
                    key={`${i}-${k}`}
                    className="grid grid-cols-2 gap-4 border-b border-border py-2.5"
                  >
                    {/* whitespace-pre-line — admin panelda kiritilgan qator
                        ko'chirishlari saqlanadi, aks holda HTML ularni
                        oddiy bo'sh joyga aylantirib yuborardi. */}
                    <dt className="min-w-0 whitespace-pre-line break-words text-muted-foreground">
                      {k}
                    </dt>
                    <dd className="min-w-0 whitespace-pre-line break-words font-medium text-foreground">
                      {v}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <button
            onClick={() => addItem(product)}
            className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-lg bg-secondary px-5 py-3.5 text-base font-medium text-secondary-foreground transition hover:opacity-90 active:scale-[0.98]"
          >
            <ShoppingCart className="h-5 w-5" />
            {t("products.addToCart")}
          </button>
        </div>
      </div>
    </div>
  );
}
