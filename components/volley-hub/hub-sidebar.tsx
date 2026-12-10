"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  Activity,
  Target,
  ClipboardCheck,
  Users,
  GitBranch,
  History,
  User,
  Users2,
  FileText,
  Dumbbell,
  Gauge,
  Sparkles,
  BookOpen,
  LogOut,
  ShieldCheck,
  Menu,
  X,
  ExternalLink,
  type LucideIcon,
} from "lucide-react"
import { VolleyTechLogo } from "@/components/hub/volley-tech-logo"
import { VOLLEY_MODULES } from "@/lib/hub/modules"
import { clearStoredUser, getStoredUser } from "@/lib/auth"
import { createClient } from "@/lib/supabase/client"
import { isAdminEmail } from "@/lib/subscription"
import { useLanguage } from "@/lib/i18n/provider"
import { LanguageSwitcher } from "./language-switcher"

const MODULE_ICONS: Record<string, LucideIcon> = {
  "attack-position": Target,
  "summary-game": ClipboardCheck,
  gestao: Users,
}

const hubItems: { href: string; labelKey: string; icon: LucideIcon; exact?: boolean }[] = [
  { href: "/volley-hub/linha-do-tempo", labelKey: "nav.timeline", icon: GitBranch },
  { href: "/volley-hub/historico", labelKey: "nav.history", icon: History },
  { href: "/volley-hub/iptv-atleta", labelKey: "nav.iptvAthlete", icon: User },
  { href: "/volley-hub/iptv-equipe", labelKey: "nav.iptvTeam", icon: Users2 },
  { href: "/volley-hub/ipf", labelKey: "nav.ipf", icon: Dumbbell },
  { href: "/volley-hub/igd", labelKey: "nav.igd", icon: Gauge },
  { href: "/volley-hub/vib", labelKey: "nav.vib", icon: Sparkles },
  { href: "/volley-hub/relatorios", labelKey: "nav.reports", icon: FileText },
]

export function HubSidebar() {
  const pathname = usePathname()
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const [displayName, setDisplayName] = useState("Treinador")
  const [isAdmin, setIsAdmin] = useState(false)

  // Fecha a cortina ao navegar (mobile).
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  useEffect(() => {
    const u = getStoredUser()
    setDisplayName(u?.name || u?.email?.split("@")[0] || "Treinador")
    setIsAdmin(isAdminEmail(u?.email))
  }, [])

  async function handleSignOut() {
    try {
      await createClient().auth.signOut()
    } catch {
      // ignora erro de signOut
    }
    clearStoredUser()
    window.location.assign("/")
  }

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(href + "/")

  return (
    <>
      {/* Barra superior: abre a cortina (em todas as telas) */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-[var(--hub-border)] bg-[var(--hub-bg)]/90 px-4 py-3 backdrop-blur-md">
        <button
          onClick={() => setOpen(true)}
          className="rounded-lg border border-[var(--hub-border)] p-2 text-[var(--hub-text)] hover:border-[var(--hub-accent)]"
          aria-label={t("nav.openMenu")}
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2">
          <VolleyTechLogo className="h-6 w-6" />
          <span className="font-semibold tracking-tight">
            Volley <span className="text-[var(--hub-accent)]">Tech</span>
          </span>
        </div>
        <div className="ml-auto">
          <LanguageSwitcher />
        </div>
      </header>

      {/* Overlay da cortina */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Cortina / barra lateral */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-[var(--hub-border)] bg-[var(--hub-bg-deep)] shadow-2xl transition-transform duration-300 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Logo + fechar (mobile) */}
        <div className="flex items-center justify-between px-5 pb-4 pt-5">
          <Link href="/" className="flex items-center gap-2.5">
            <VolleyTechLogo className="h-10 w-10" />
            <span className="leading-tight">
              <span className="block font-bold tracking-tight">
                VOLLEY <span className="text-[var(--hub-accent)]">TECH</span>
              </span>
              <span className="block text-[10px] uppercase tracking-widest text-[var(--hub-muted)]">
                {t("nav.centerOfIntelligence")}
              </span>
            </span>
          </Link>
          <button
            onClick={() => setOpen(false)}
            className="rounded-lg p-1.5 text-[var(--hub-muted)] hover:text-[var(--hub-text)]"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {/* Dashboard (página inicial do Hub) */}
          <Link
            href="/"
            className={`mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              isActive("/", true)
                ? "bg-[var(--hub-accent)] text-[var(--hub-bg)]"
                : "text-[var(--hub-muted)] hover:bg-[var(--hub-surface)] hover:text-[var(--hub-text)]"
            }`}
          >
            <LayoutDashboard className="h-4 w-4" />
            {t("nav.dashboard")}
          </Link>

          {/* Módulos Volley Tech (aponta para os módulos existentes) */}
          <p className="px-3 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-widest text-[var(--hub-muted)]">
            {t("nav.modules")}
          </p>
          {VOLLEY_MODULES.map((m) => {
            const Icon = MODULE_ICONS[m.key] ?? Activity
            return (
              <Link
                key={m.key}
                href={m.href}
                className="group mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[var(--hub-muted)] transition-colors hover:bg-[var(--hub-surface)] hover:text-[var(--hub-text)]"
              >
                <Icon className="h-4 w-4" />
                <span className="flex-1 truncate">{m.title}</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-60" />
              </Link>
            )
          })}

          {/* Funções do Hub */}
          <p className="px-3 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-widest text-[var(--hub-muted)]">
            {t("nav.hub")}
          </p>
          {hubItems.map((item) => {
            const active = isActive(item.href, item.exact)
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                  active
                    ? "bg-[var(--hub-accent)] font-bold text-[var(--hub-bg)]"
                    : "text-[var(--hub-muted)] hover:bg-[var(--hub-surface)] hover:text-[var(--hub-text)]"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t(item.labelKey)}
              </Link>
            )
          })}

          {/* Guia do app (introdução e funcionalidades) */}
          <p className="px-3 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-widest text-[var(--hub-muted)]">
            {t("nav.help")}
          </p>
          <Link
            href="/volley-hub/guia"
            className={`mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
              isActive("/volley-hub/guia")
                ? "bg-[var(--hub-accent)] font-bold text-[var(--hub-bg)]"
                : "text-[var(--hub-muted)] hover:bg-[var(--hub-surface)] hover:text-[var(--hub-text)]"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            {t("nav.guide")}
          </Link>

          {/* Conta */}
          <p className="px-3 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-widest text-[var(--hub-muted)]">
            {t("nav.account")}
          </p>
          {isAdmin && (
            <Link
              href="/admin"
              className="mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[var(--hub-muted)] transition-colors hover:bg-[var(--hub-surface)] hover:text-[var(--hub-text)]"
            >
              <ShieldCheck className="h-4 w-4" />
              {t("nav.admin")}
            </Link>
          )}
          <button
            onClick={handleSignOut}
            className="mb-0.5 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-[var(--hub-muted)] transition-colors hover:bg-[var(--hub-surface)] hover:text-[var(--hub-text)]"
          >
            <LogOut className="h-4 w-4" />
            {t("nav.signOut")}
          </button>
        </nav>

        {/* Identidade do usuário */}
        <div className="border-t border-[var(--hub-border)] p-4">
          <div className="flex items-center gap-3 px-1">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--hub-accent)]/15 text-sm font-semibold text-[var(--hub-accent)]">
              {displayName.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-[var(--hub-text)]">{displayName}</p>
              <p className="text-xs text-[var(--hub-muted)]">{t("nav.coach")}</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
