import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useCartStore } from "@/store/cartStore";
import { useLanguageStore } from "@/store/languageStore";
import { productName, productDescription } from "@/lib/i18n";
import { supabase } from "@/lib/supabaseClient";
import { Minus, Plus, Trash2 } from "lucide-react";
import AtomSpinner from "@/components/AtomSpinner";
import SectionHeading from "@/components/SectionHeading";
import Seo from "@/components/Seo";

// Supabase'dan qaytadigan xatolar (PostgrestError, StorageError) doim ham
// native Error emas — shuning uchun instanceof tekshiruvi ba'zida
// muvaffaqiyatsiz bo'ladi. Har ikkalasidan ham xabar matnini olamiz.
function errorMessage(err: unknown): string {
  if (err && typeof err === "object" && "message" in err) {
    return String((err as { message: unknown }).message);
  }
  return String(err);
}

const inputClass =
  "w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-foreground/80">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </span>
      {children}
    </label>
  );
}

export default function Cart() {
  const { t } = useTranslation();
  const { items, updateQuantity, removeItem, clearCart, totalAmount } =
    useCartStore();
  const language = useLanguageStore((s) => s.language);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [form, setForm] = useState({ full_name: "", phone: "", email: "", comment: "" });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (items.length === 0) return;
    setSubmitting(true);

    try {
      // ID'larni oldindan o'zimiz yaratamiz — shunda yozilgan qatorni
      // "qaytarib o'qish" (RETURNING/select) shart emas, va anonim
      // mijozlarga customers/orders jadvalidan o'qish huquqi berish
      // kerak bo'lmaydi (bu boshqa mijozlarning shaxsiy ma'lumotlarini
      // oshkor qilib qo'yishi mumkin edi).
      const customerId = crypto.randomUUID();
      const orderId = crypto.randomUUID();

      // 1. Mijozni yaratamiz
      const { error: custErr } = await supabase.from("customers").insert({
        id: customerId,
        full_name: form.full_name,
        phone: form.phone,
        email: form.email || null,
      });
      if (custErr) throw custErr;

      // 2. Buyurtmani yaratamiz
      const { error: orderErr } = await supabase.from("orders").insert({
        id: orderId,
        customer_id: customerId,
        total_amount: totalAmount(),
        comment: form.comment || null,
      });
      if (orderErr) throw orderErr;

      // 3. Buyurtma tarkibidagi mahsulotlarni saqlaymiz
      const orderItems = items.map((i) => ({
        order_id: orderId,
        product_id: i.product.id,
        quantity: i.quantity,
        price_at_order: i.product.price,
      }));
      const { error: itemsErr } = await supabase
        .from("order_items")
        .insert(orderItems);
      if (itemsErr) throw itemsErr;

      // Telegram botga xabar yuborish — Supabase Database Webhook orqali
      // avtomatik ishlaydi (orders jadvaliga INSERT bo'lganda Edge Function chaqiriladi).
      // Frontendda qo'shimcha kod yozish shart emas.

      clearCart();
      setSuccess(true);
    } catch (err) {
      console.error(err);
      const code = err && typeof err === "object" && "code" in err ? (err as { code: unknown }).code : null;
      if (code === "23503") {
        alert(t("cart.staleItemsError"));
      } else {
        alert(`${t("cart.errorAlert")}\n\n${errorMessage(err)}`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <Seo title={t("cart.successTitle")} noindex />
        <h2 className="text-2xl font-bold text-primary">{t("cart.successTitle")}</h2>
        <p className="mt-2 text-muted-foreground">{t("cart.successText")}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      <Seo title={t("cart.title")} noindex />
      <SectionHeading>{t("cart.title")}</SectionHeading>

      {items.length === 0 ? (
        <p className="text-muted-foreground">{t("cart.empty")}</p>
      ) : (
        <>
          <div className="space-y-3">
            {items.map(({ product, quantity }) => {
              const description = productDescription(product, language);
              return (
                // Mobil: rasm chapda, o'ngda nom/narx va ostida miqdor+o'chirish.
                // sm+: bitta qator — rasm | ma'lumot | miqdor | o'chirish.
                <div
                  key={product.id}
                  className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 rounded-xl border border-border bg-card p-3 transition-colors duration-200 hover:border-primary/30 sm:grid-cols-[auto_1fr_auto_auto] sm:gap-x-6 sm:p-4"
                >
                  <Link
                    to={`/products/${product.id}`}
                    className="row-span-2 h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-white sm:row-span-1 sm:h-24 sm:w-24"
                  >
                    {product.image_urls?.[0] && (
                      <img
                        src={product.image_urls[0]}
                        alt={productName(product, language)}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </Link>

                  <div className="min-w-0">
                    <Link
                      to={`/products/${product.id}`}
                      className="line-clamp-2 font-semibold transition-colors hover:text-primary"
                    >
                      {productName(product, language)}
                    </Link>
                    {description && (
                      <p className="mt-1 hidden text-sm text-muted-foreground sm:line-clamp-2">
                        {description}
                      </p>
                    )}
                    <p className="mt-1.5 text-lg font-bold text-primary">
                      {product.price.toLocaleString()} {t("common.currency")}
                    </p>
                  </div>

                  <div className="col-start-2 flex items-center justify-between gap-4 sm:col-start-auto sm:contents">
                    <div className="inline-flex items-center divide-x divide-border overflow-hidden rounded-lg border border-border">
                      <button
                        type="button"
                        onClick={() => updateQuantity(product.id, Math.max(1, quantity - 1))}
                        aria-label="−"
                        className="px-2.5 py-2 transition-colors hover:bg-muted"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-10 py-2 text-center text-sm font-medium">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(product.id, quantity + 1)}
                        aria-label="+"
                        className="px-2.5 py-2 transition-colors hover:bg-muted"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(product.id)}
                      className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-500"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
            <span className="text-xl font-bold sm:text-2xl">
              {t("cart.total", { amount: totalAmount().toLocaleString() })}
            </span>
            {!showForm && (
              <button
                onClick={() => setShowForm(true)}
                className="w-full rounded-lg bg-primary px-10 py-3 font-medium text-primary-foreground transition hover:opacity-90 active:scale-[0.98] sm:w-auto"
              >
                {t("cart.checkout")}
              </button>
            )}
          </div>

          {showForm && (
            <form
              onSubmit={handleSubmit}
              className="mt-6 rounded-xl border border-border bg-card p-4 sm:p-6"
            >
              <h3 className="mb-4 text-lg font-semibold">{t("cart.formTitle")}</h3>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label={t("cart.fullName")} required>
                  <input
                    required
                    placeholder={t("cart.fullNamePlaceholder")}
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Field label={t("cart.phone")} required>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    placeholder="+998 90 123 45 67"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value.replace(/[^\d+]/g, "") })
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label={t("cart.email")}>
                  <input
                    type="email"
                    placeholder="example@mail.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Field label={t("cart.comment")}>
                  <textarea
                    placeholder={t("cart.commentPlaceholder")}
                    value={form.comment}
                    onChange={(e) => setForm({ ...form, comment: e.target.value })}
                    className={inputClass}
                    rows={3}
                  />
                </Field>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-secondary px-5 py-3 font-medium text-secondary-foreground transition hover:opacity-90 active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100"
              >
                {submitting && <AtomSpinner size={18} />}
                {submitting ? t("cart.submitting") : t("cart.submit")}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
