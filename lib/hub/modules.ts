/**
 * Volley Hub — catálogo dos módulos Volley Tech.
 *
 * O Hub apenas APONTA para os módulos existentes (não os altera). Usado tanto
 * pela barra lateral quanto pelos cards da central do dashboard. A ordem aqui
 * é a ordem exibida no Hub: três cards em cima e dois embaixo.
 */

export interface VolleyModule {
  key: string
  title: string
  tag: string
  description: string
  /** Chave de tradução do subtítulo exibido logo abaixo do título (opcional). */
  subtitleKey?: string
  href: string
  image: string
  /** Cor de destaque do módulo. */
  accent: string
  features: string[]
}

export const VOLLEY_MODULES: VolleyModule[] = [
  {
    key: "observe-volleyball",
    title: "Observe Volleyball",
    tag: "Coleta integrada",
    description: "Dois coletores conectados para ações, origens e destinos da partida.",
    subtitleKey: "module.observe-volleyball.subtitle",
    href: "/observe-volleyball",
    image: "/images/hub-card-observe.jpg",
    accent: "#fb923c",
    features: ["Dois coletores", "Mapeamento", "Histórico"],
  },
  {
    key: "scout-action",
    title: "Scout Action",
    tag: "Coleta rápida",
    description: "Coleta simplificada com 3 botões (Ação, Ponto, Erro), rodízio 5x1 e levantamento automáticos.",
    subtitleKey: "module.scout-action.subtitle",
    href: "/scout-action",
    image: "/images/hub-card-scout.jpg",
    accent: "#fb923c",
    features: ["3 botões", "Rodízio 5x1", "Gera índice"],
  },
  {
    key: "summary-game",
    title: "Summary Game",
    tag: "Súmula digital",
    description: "Resumo e estatísticas consolidadas de cada jogo em uma súmula profissional.",
    href: "/summary-game",
    image: "/images/hub-card-summary.jpg",
    accent: "#34d399",
    features: ["Súmula digital", "Estatísticas", "Relatório"],
  },
  {
    key: "attack-position",
    title: "Attack Position",
    tag: "Inteligência tática",
    description: "Mapeamento de posições e zonas de ataque na quadra com coletor por fases.",
    href: "/attack-position",
    image: "/images/hub-card-attack.jpg",
    accent: "#f97316",
    features: ["Quadra interativa", "Coletor por fases", "Exportar PDF"],
  },
  {
    key: "gestao",
    title: "Gestão de Clube",
    tag: "Gestão e organização",
    description: "Gerencie atletas, turmas, presenças, financeiro e documentos do seu clube.",
    href: "/gestao",
    image: "/images/hub-card-gestao.jpg",
    accent: "#fbbf24",
    features: ["Atletas", "Turmas", "Financeiro"],
  },
]
