import { useTranslation } from "react-i18next";
import { CheckCircle2, Clock } from "lucide-react";
import type { ProductAvailability } from "@/types/database.types";
import { cn } from "@/lib/utils";

// "Mavjud" — yashil, "Buyurtma asosida" — sariq. Savatchada eski (status
// ustuni qo'shilishidan oldin saqlangan) mahsulotlarda qiymat bo'lmasligi
// mumkin — ular "mavjud" deb ko'rsatiladi (bazadagi default bilan bir xil).
export default function AvailabilityBadge({
  availability,
  size = "sm",
  className,
}: {
  availability: ProductAvailability | null | undefined;
  size?: "sm" | "md";
  className?: string;
}) {
  const { t } = useTranslation();
  const onOrder = availability === "on_order";
  const Icon = onOrder ? Clock : CheckCircle2;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-medium",
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm",
        onOrder
          ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
          : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
        className
      )}
    >
      <Icon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
      {t(`products.availability.${onOrder ? "on_order" : "in_stock"}`)}
    </span>
  );
}
