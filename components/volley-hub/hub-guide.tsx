"use client"

import Image from "next/image"
import Link from "next/link"
import {
  Activity,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Dumbbell,
  FileText,
  Gauge,
  GitBranch,
  History,
  HelpCircle,
  Route,
  Sparkles,
  Target,
  User,
  Users,
  Users2,
  type LucideIcon,
} from "lucide-react"
import { VOLLEY_MODULES } from "@/lib/hub/modules"
import { HUB_SHOTS, MODULE_STEPS } from "./guide-content"
import { GuideModule } from "./guide-module"
import { HubCard, PageHeader, SectionTitle } from "./ui"

const MODULE_ICONS: Record<string, LucideIcon> = {
  "observe-volleyball": Activity,
  "attack-position": Target,
  "summary-game": ClipboardCheck,
  gestao: Users,
}

const FLOW_STEPS = [
  {
    title: "Colete",
    text: "Registre a partida no Observe Volleyball (ações, origens e destinos), no Attack Position ou na súmula do Summary Game.",
  },
  {
    title: "Importe para o Hub",
    text: "Em Históricos, importe o scout. Ele passa a fazer parte do histórico permanente de atletas e equipes.",
  },
  {
    title: "Analise",
    text: "Acompanhe a evolução na Linha do Tempo e nos índices IPTV, IPF, IGD e VIB.",
  },
  {
    title: "Compartilhe",
    text: "Gere relatórios em PDF e leve o histórico completo de uma atleta com o arquivo portátil .vha.",
  },
]

const HUB_FUNCTIONS: { href: string; title: string; text: string; icon: LucideIcon }[] = [
  {
    href: "/volley-hub/linha-do-tempo",
    title: "Linha do Tempo",
    text: "Evolução de atletas e equipes ao longo das temporadas e competições.",
    icon: GitBranch,
  },
  {
    href: "/volley-hub/historico",
    title: "Históricos",
    text: "Lista de tudo que foi importado e o assistente para importar novos scouts ou arquivos .vha.",
    icon: History,
  },
  {
    href: "/volley-hub/iptv-atleta",
    title: "IPTV Atleta",
    text: "Perfil técnico da atleta: índice, evolução dos fundamentos e avaliação inteligente.",
    icon: User,
  },
  {
    href: "/volley-hub/iptv-equipe",
    title: "IPTV Equipe",
    text: "Índice técnico da equipe, aproveitamento por fundamento e ranking das atletas.",
    icon: Users2,
  },
  {
    href: "/volley-hub/ipf",
    title: "IPF Físico",
    text: "Avaliações físicas da atleta e o índice físico calculado a partir delas.",
    icon: Dumbbell,
  },
  {
    href: "/volley-hub/igd",
    title: "IGD Geral",
    text: "Índice Geral de Desenvolvimento: junta o técnico, o físico e a participação no jogo.",
    icon: Gauge,
  },
  {
    href: "/volley-hub/vib",
    title: "VIB Comparativo",
    text: "Registro por temporada e confronto direto entre atletas.",
    icon: Sparkles,
  },
  {
    href: "/volley-hub/relatorios",
    title: "Relatórios",
    text: "Relatórios em PDF por atleta, prontos para compartilhar.",
    icon: FileText,
  },
]

const GLOSSARY = [
  { term: "IPTV", text: "Índice Prático Técnico de Voleibol (0 a 100), calculado a partir do aproveitamento nos fundamentos do scout." },
  { term: "IPF", text: "Índice Físico (0 a 100), calculado a partir das avaliações físicas cadastradas." },
  { term: "TGP", text: "Participação da atleta no jogo: pontos da atleta divididos pelos pontos da equipe no scout mais recente. Não entra no IPTV." },
  { term: "IGD", text: "Índice Geral de Desenvolvimento: IPTV + IPF + último TGP, recalculado a cada novo scout ou avaliação física." },
  { term: "VIB", text: "Registro de temporada usado para acompanhar a evolução e comparar atletas em confronto direto." },
  { term: ".vha", text: "Arquivo de histórico portátil: leva o histórico de uma atleta ou equipe de um lugar para outro." },
]

const FAQ = [
  {
    q: "Os gráficos do Hub estão vazios. O que fazer?",
    a: "O Hub se alimenta de scouts importados. Abra Históricos e importe um scout do Scout Volleyball, do Observe Volleyball ou um arquivo .vha.",
  },
  {
    q: "Preciso do módulo de Gestão para usar o Hub?",
    a: "Não. A Gestão cuida da rotina do clube (atletas, turmas, presenças, financeiro). Os índices do Hub vêm dos scouts e das avaliações físicas.",
  },
  {
    q: "Como troco o idioma?",
    a: "Pelo seletor de idioma na barra superior. A marca e os nomes dos módulos não são traduzidos.",
  },
  {
    q: "Onde fica o menu com todas as funções?",
    a: "No botão de menu no canto superior esquerdo. Ele abre a cortina lateral com os módulos, as funções do Hub e a sua conta.",
  },
]

export function HubGuide() {
  return (
    <div>
      <PageHeader
        eyebrow="Introdução"
        title="Guia do app"
        description="Tudo sobre o Volley Tech em um só lugar: como o app funciona, o que cada módulo faz e como usar cada função do Hub."
      />

      <section className="mb-10">
        <SectionTitle eyebrow="Visão geral" title="Como o app funciona" />
        <p className="mb-5 max-w-3xl text-pretty text-sm leading-relaxed text-[var(--hub-muted)]">
          O Volley Tech reúne coleta, gestão e inteligência do voleibol. Os módulos coletam e organizam os dados; o Hub
          guarda o histórico permanente e transforma tudo em índices, evolução e relatórios.
        </p>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FLOW_STEPS.map((step, i) => (
            <li
              key={step.title}
              className="rounded-2xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)] p-4"
            >
              <span className="flex size-7 items-center justify-center rounded-lg bg-[var(--hub-accent-soft)] font-mono text-sm font-black text-[var(--hub-accent)]">
                {i + 1}
              </span>
              <h3 className="mt-3 text-sm font-extrabold uppercase tracking-wide text-[var(--hub-text)]">
                {step.title}
              </h3>
              <p className="mt-1 text-pretty text-xs leading-relaxed text-[var(--hub-muted)]">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mb-10">
        <SectionTitle eyebrow="Módulos" title="O que cada módulo faz e como usar" />
        <p className="mb-4 max-w-3xl text-pretty text-sm leading-relaxed text-[var(--hub-muted)]">
          Cada passo mostra a tela real do app. Toque na imagem para abri-la em tamanho maior.
        </p>
        <nav aria-label="Ir para um módulo" className="mb-5 flex flex-wrap gap-2">
          {VOLLEY_MODULES.map((m) => {
            const Icon = MODULE_ICONS[m.key] ?? Activity
            return (
              <a
                key={m.key}
                href={`#guia-${m.key}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--hub-border-strong)] bg-[var(--hub-surface)] px-3 py-1.5 text-xs font-bold text-[var(--hub-text)] transition-colors hover:border-[var(--hub-accent)] hover:text-[var(--hub-accent)]"
              >
                <Icon className="size-3.5" />
                {m.title}
              </a>
            )
          })}
        </nav>
        <div className="flex flex-col gap-6">
          {VOLLEY_MODULES.map((m) => (
            <GuideModule
              key={m.key}
              id={`guia-${m.key}`}
              title={m.title}
              tag={m.tag}
              description={m.description}
              href={m.href}
              icon={MODULE_ICONS[m.key] ?? Activity}
              steps={MODULE_STEPS[m.key] ?? []}
            />
          ))}
        </div>
      </section>

      <section className="mb-10">
        <SectionTitle eyebrow="Hub" title="Funções do Hub" />
        <div className="grid gap-3 sm:grid-cols-2">
          {HUB_FUNCTIONS.map((fn) => {
            const Icon = fn.icon
            const shot = HUB_SHOTS[fn.href]
            return (
              <Link
                key={fn.href}
                href={fn.href}
                className="group flex flex-col gap-3 rounded-2xl border border-[var(--hub-border-strong)] bg-[var(--hub-surface)] p-4 transition-colors hover:border-[var(--hub-accent)]"
              >
                <span className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--hub-accent-soft)]">
                    <Icon className="size-4 text-[var(--hub-accent)]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-extrabold uppercase tracking-wide text-[var(--hub-text)]">
                      {fn.title}
                    </span>
                    <span className="mt-0.5 block text-pretty text-xs leading-relaxed text-[var(--hub-muted)]">
                      {fn.text}
                    </span>
                  </span>
                  <ArrowRight className="mt-1 size-4 shrink-0 text-[var(--hub-muted)] transition-colors group-hover:text-[var(--hub-accent)]" />
                </span>
                {shot && (
                  <Image
                    src={shot.src}
                    alt={shot.alt}
                    width={1440}
                    height={900}
                    sizes="(min-width: 640px) 50vw, 100vw"
                    className="h-auto w-full rounded-lg border border-[var(--hub-border)]"
                  />
                )}
              </Link>
            )
          })}
        </div>
      </section>

      <section className="mb-10">
        <HubCard title="Glossário dos índices" description="Os termos que aparecem no Hub." icon={BookOpen}>
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {GLOSSARY.map((g) => (
              <div key={g.term}>
                <dt className="font-mono text-sm font-black text-[var(--hub-accent)]">{g.term}</dt>
                <dd className="mt-0.5 text-pretty text-sm leading-relaxed text-[var(--hub-muted)]">{g.text}</dd>
              </div>
            ))}
          </dl>
        </HubCard>
      </section>

      <section>
        <HubCard title="Dúvidas frequentes" description="Respostas rápidas para começar." icon={HelpCircle}>
          <div className="divide-y divide-[var(--hub-border)]">
            {FAQ.map((item) => (
              <details key={item.q} className="group py-3 first:pt-0 last:pb-0">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-[var(--hub-text)] [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <Route className="size-4 shrink-0 text-[var(--hub-muted)] transition-transform group-open:rotate-90 group-open:text-[var(--hub-accent)]" />
                </summary>
                <p className="mt-2 text-pretty text-sm leading-relaxed text-[var(--hub-muted)]">{item.a}</p>
              </details>
            ))}
          </div>
        </HubCard>
      </section>
    </div>
  )
}
