import { useTranslation } from "react-i18next";
import { Phone, Mail, MapPin } from "lucide-react";
import SectionHeading from "@/components/SectionHeading";
import Reveal from "@/components/Reveal";
import Seo from "@/components/Seo";

const PHONE_DISPLAY = "+998 88 888 28 38";
const PHONE_HREF = "tel:+998888882838";
const EMAIL = "risingchemicals@gmail.com";

export default function Contact() {
  const { t } = useTranslation();

  const items = [
    { icon: MapPin, title: t("contact.addressTitle"), value: t("contact.addressValue") },
    { icon: Phone, title: t("contact.phoneTitle"), value: PHONE_DISPLAY, href: PHONE_HREF },
    { icon: Mail, title: t("contact.emailTitle"), value: EMAIL, href: `mailto:${EMAIL}` },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-12">
      <Seo title={t("contact.title")} />
      <SectionHeading className="mb-8">{t("contact.title")}</SectionHeading>

      {/* md+: chapda 3 ta karta, o'ngda xarita. Xarita kartalar ustunining
          balandligiga cho'ziladi (items-stretch), shuning uchun ikkala ustun
          pastki chetda bir tekis tugaydi. */}
      <div className="grid gap-5 md:grid-cols-[1fr_1.5fr] md:gap-6">
        <div className="flex flex-col gap-4 sm:gap-5">
          {items.map(({ icon: Icon, title, value, href }, i) => (
            <Reveal key={title} delay={i * 70}>
              <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-sm sm:gap-5 sm:p-6">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary sm:h-16 sm:w-16">
                  <Icon className="h-5 w-5 sm:h-7 sm:w-7" />
                </div>
                <div className="min-w-0">
                  <p className="text-lg font-semibold sm:text-xl">{title}</p>
                  {href ? (
                    <a
                      href={href}
                      className="break-all text-muted-foreground transition-colors hover:text-primary sm:text-lg"
                    >
                      {value}
                    </a>
                  ) : (
                    <p className="text-muted-foreground sm:text-lg">{value}</p>
                  )}
                </div>
              </div>
            </Reveal>
          ))}
        </div>

        <div className="h-72 overflow-hidden rounded-xl border border-border shadow-sm sm:h-96 md:h-auto md:min-h-[420px]">
          <iframe
            title={t("contact.addressTitle")}
            src="https://www.google.com/maps?q=41.224861,69.323861&z=17&output=embed"
            className="h-full w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>
    </div>
  );
}
