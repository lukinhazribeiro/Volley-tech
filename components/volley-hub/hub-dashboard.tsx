"use client"

import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { VOLLEY_MODULES, type VolleyModule } from "@/lib/hub/modules"
import { useLanguage } from "@/lib/i18n/provider"

/** Cards de linha superior ocupam 2 de 6 colunas; os da linha inferior ocupam 3. */
const CARD_SPAN: Record<string, string> = {
  "observe-volleyball": "lg:col-span-2",
  "scout-action": "lg:col-span-2",
  "summary-game": "lg:col-span-2",
  "attack-position": "lg:col-span-3",
  gestao: "sm:col-span-2 lg:col-span-3",
}

/** O Observe Volleyball já traz o logotipo na própria imagem. */
const TITLE_IN_IMAGE = new Set(["observe-volleyball"])

function ModuleCard({ module: m }: { module: VolleyModule }) {
  const { t } = useLanguage()
  const [first, ...rest] = m.title.split(" ")
  const titleInImage = TITLE_IN_IMAGE.has(m.key)

  return (
    <Link
      href={m.href}
      aria-label={m.title}
      className={`group relative flex flex-col overflow-hidden rounded-2xl border border-[var(--hub-accent)]/50 bg-[var(--hub-bg-deep)] shadow-[0_0_22px_-8px_var(--hub-accent)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--hub-accent)] hover:shadow-[0_0_34px_-6px_var(--hub-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hub-accent)] ${
        CARD_SPAN[m.key] ?? ""
      }`}
    >
      <div className="relative h-44 overflow-hidden sm:h-48">
        <img
          src={m.image || "/placeholder.svg"}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--hub-bg-deep)] via-transparent to-transparent" />
        <ArrowUpRight className="absolute right-3 top-3 h-5 w-5 text-[var(--hub-text)] opacity-0 drop-shadow transition-opacity group-hover:opacity-90" />
      </div>

      <div className={`relative flex flex-1 flex-col px-4 pb-4 ${titleInImage ? "pt-1" : "-mt-9"}`}>
        {titleInImage ? (
          <h3 className="sr-only">{m.title}</h3>
        ) : (
          <h3 className="text-2xl font-extrabold italic leading-[1.05] tracking-tight sm:text-3xl">
            <span className="block text-[var(--hub-text)]">{first}</span>
            <span className="block text-[var(--hub-accent)]">{rest.join(" ")}</span>
          </h3>
        )}
        {m.subtitleKey ? (
          <p className="mt-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--hub-accent)]">
            {t(m.subtitleKey)}
          </p>
        ) : null}
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--hub-muted)] text-pretty">
          {t(`module.${m.key}.description`)}
        </p>
      </div>
    </Link>
  )
}

export function HubDashboard() {
  const { t } = useLanguage()

  return (
    <div>
      <section className="relative mb-6 overflow-hidden rounded-3xl border border-[var(--hub-border)] bg-[var(--hub-bg-deep)]">
        <img
          src="/images/hub-central-hero.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-y-0 right-0 h-full w-full object-cover object-right sm:w-[75%]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[var(--hub-bg-deep)] via-[var(--hub-bg-deep)]/80 to-transparent sm:via-[var(--hub-bg-deep)]/55" />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[var(--hub-bg-deep)]/70 to-transparent" />

        <div className="relative max-w-xl px-5 py-10 sm:px-8 sm:py-14 lg:py-16">
          <p className="text-2xl font-medium italic text-[var(--hub-text)] sm:text-3xl">{t("dashboard.hero.kicker")}</p>
          <h1 className="mt-1 text-5xl font-extrabold italic leading-[0.95] tracking-tight text-balance sm:text-6xl">
            <span className="block text-[var(--hub-text)]">{t("dashboard.hero.title1")}</span>
            <span className="block text-[var(--hub-accent)]">{t("dashboard.hero.title2")}</span>
          </h1>
          <p className="mt-4 max-w-sm text-sm italic leading-relaxed text-[var(--hub-muted)] sm:text-base text-pretty">
            {t("dashboard.hero.subtitle")}
          </p>
          <span className="mt-5 block h-0.5 w-20 rounded-full bg-[var(--hub-accent)]" aria-hidden="true" />
        </div>
      </section>

      <section aria-label={t("nav.modules")} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {VOLLEY_MODULES.map((m) => (
          <ModuleCard key={m.key} module={m} />
        ))}
      </section>
    </div>
  )
}
