import { cn } from "@/lib/utils";

// Sayt bo'ylab yagona sarlavha ko'rinishi: qisqa teal aksent chizig'i +
// kattalashtirilgan sarlavha. `action` — sarlavha qatorining o'ng
// tomonidagi ixtiyoriy havola (masalan "Все товары →").
export default function SectionHeading({
  children,
  action,
  className,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-6 flex items-end justify-between gap-4", className)}>
      <div>
        {/* bg-secondary emas: light/dark temada --primary va --secondary
            o'rin almashadi, shuning uchun qorong'i temada bu chiziq to'q
            navy bo'lib fonda ko'rinmay qolardi. brand-teal esa ikkala
            temada ham bir xil aksent bo'lib turadi. */}
        <span className="mb-3 block h-1 w-10 rounded-full bg-brand-teal" />
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{children}</h2>
      </div>
      {action && <div className="shrink-0 pb-1">{action}</div>}
    </div>
  );
}
