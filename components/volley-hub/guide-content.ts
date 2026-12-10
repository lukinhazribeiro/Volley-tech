export type GuideStep = {
  title: string
  text: string
  tip?: string
  image?: { src: string; alt: string; path: string }
}

export const MODULE_STEPS: Record<string, GuideStep[]> = {
  "observe-volleyball": [
    {
      title: "Cadastre as equipes",
      text: "Na Central de Coleta, configure a Equipe A (mandante) e a Equipe B (visitante): elenco de até 14 atletas e formação com 6 em quadra. Use Configurar equipe para editar o elenco.",
      tip: "Use Salvar na biblioteca para carregar a mesma equipe nas próximas partidas, sem digitar tudo de novo.",
      image: {
        src: "/images/guide/observe-equipes.webp",
        alt: "Tela do Observe Volleyball com as equipes A e B e os botões Configurar equipe e Salvar na biblioteca",
        path: "/observe-volleyball",
      },
    },
    {
      title: "Defina o formato e inicie a partida",
      text: "Escolha entre 2 sets, melhor de 3, 4 sets ou melhor de 5 e ajuste os pontos de cada set. O padrão é 25 pontos, com set decisivo de 15 e diferença mínima de 2. Depois toque em Criar partida.",
      tip: "Experimentar painéis abre um modo de teste: os registros são temporários e não vão para o histórico.",
      image: {
        src: "/images/guide/observe-formato.webp",
        alt: "Tela do Observe Volleyball com a escolha de sets, pontos por set e o botão Criar partida",
        path: "/observe-volleyball",
      },
    },
    {
      title: "Conecte até 4 aparelhos em tempo real",
      text: "Entre com a mesma conta em até 4 aparelhos ao mesmo tempo. No painel Aparelhos conectados, cada um escolhe sua função: Coletor 1 (Ações), Coletor 2 (Trajetórias), Técnico ou Auxiliar. Cada função só pode ser usada por um aparelho por vez, e tudo aparece nos outros aparelhos em tempo real.",
      tip: "Com um aparelho só, deixe em Aparelho único (todas as telas) e alterne entre as abas.",
      image: {
        src: "/images/guide/observe-aparelhos.webp",
        alt: "Painel Aparelhos conectados do Observe com 4 de 4 aparelhos online: Coletor 1, Coletor 2, Técnico e Auxiliar",
        path: "/observe-volleyball",
      },
    },
    {
      title: "Coletor 1: registre as ações",
      text: "O Coletor 1 registra o que acontece em quadra: passe, saque, ataque, bloqueio, defesa e levantamento, sempre com o resultado (certo, ponto, erro ou nota A, B, C). Selecione a atleta e toque na ação. O rodízio gira sozinho quando o saque muda de equipe.",
      tip: "Errou o toque? Use Desfazer última ação, no topo da partida.",
      image: {
        src: "/images/guide/observe-coletor1.webp",
        alt: "Coletor 1 do Observe com a quadra dos dois lados, atletas em posição e os botões de ação Passe e Saque com resultados",
        path: "/observe-volleyball",
      },
    },
    {
      title: "Modo simples: só a equipe observada",
      text: "Quando não dá para acompanhar atleta por atleta, toque em Ativar modo simples. Você escolhe a equipe observada e registra só o fundamento e o resultado, sem selecionar atletas. A quadra mostra o rodízio apenas como referência.",
      tip: "O modo normal registra atleta, posição e rodízio. Use o simples para ganhar velocidade e o normal quando quiser estatística por atleta.",
      image: {
        src: "/images/guide/observe-simples.webp",
        alt: "Coletor 1 em modo simples, com a equipe observada selecionada e os botões Saque, Certo, Ponto e Erro",
        path: "/observe-volleyball",
      },
    },
    {
      title: "Coletor 2: origem e destino na quadra",
      text: "O Coletor 2 mapeia as trajetórias. Escolha Saque ou Ataque, o tipo da jogada, toque na ORIGEM e depois no DESTINO (zonas de 4 a 1) e use Registrar. Registre na mesma ordem do Coletor 1: a equipe da trajetória é definida automaticamente pela ação correspondente.",
      tip: "Usou o botão errado? Desfazer remove o último registro.",
      image: {
        src: "/images/guide/observe-coletor2.webp",
        alt: "Coletor 2 do Observe com escolha de Saque ou Ataque, mapa de origem, nove zonas de destino e distribuição por tipo",
        path: "/observe-volleyball",
      },
    },
    {
      title: "Acompanhamento: o painel de análise",
      text: "A aba Acompanhamento monta o Painel de Análise com o placar e as abas Resumo, Saque, Ataque, Defesa, Bloqueio, Levantamento, Transição / Rally, Atletas, Relatório e Associações. Filtre por equipe e por set. No Resumo você vê a evolução do placar ponto a ponto.",
      image: {
        src: "/images/guide/observe-acompanhamento.webp",
        alt: "Painel de Análise do Observe com a evolução do placar por set e as abas de dados",
        path: "/observe-volleyball",
      },
    },
    {
      title: "Abas de dados: saque e ataque",
      text: "Cada aba cruza os dois coletores. Em Saque você vê tipos, origem, as 9 zonas de destino e o resultado. Em Ataque, as direções e os padrões, com as trajetórias desenhadas na quadra e filtros por origem.",
      tip: "As abas só mostram dados depois que os coletores registraram jogadas na partida.",
      image: {
        src: "/images/guide/observe-ataque.webp",
        alt: "Aba Ataque do Painel de Análise com tipos de ataque, origem da trajetória e trajetórias desenhadas na quadra",
        path: "/observe-volleyball",
      },
    },
    {
      title: "Finalize e leve para o Hub",
      text: "Ao terminar, exporte o relatório em PDF. Para entrar nos índices e na Linha do Tempo, abra Históricos no Hub e use Importar Observe Volleyball.",
    },
  ],
  "summary-game": [
    {
      title: "Escolha o que fazer",
      text: "O menu do módulo reúne tudo: Nova Súmula, Ver Súmula (visualizar ou exportar a partida atual), Histórico de Jogos, Equipes (cadastre seus elencos) e Competições (organize as partidas).",
      image: {
        src: "/images/guide/summary-menu.webp",
        alt: "Menu inicial do Summary Game com Nova Súmula, Ver Súmula, Histórico de Jogos, Equipes e Competições",
        path: "/summary-game",
      },
    },
    {
      title: "Configure a súmula",
      text: "Informe o nome do campeonato e preencha as duas equipes com número e nome de cada jogador. O mínimo é de 6 jogadores por equipe e o elenco vai até 14.",
      tip: "Marque L para o líbero e C para o capitão ao lado de cada jogador.",
      image: {
        src: "/images/guide/summary-nova.webp",
        alt: "Tela Súmula de Jogo com o nome do campeonato e o elenco das equipes A e B",
        path: "/summary-game",
      },
    },
    {
      title: "Registre o jogo e consulte o resultado",
      text: "Com a partida em andamento, registre sets e placar. Depois, em Ver Súmula você visualiza e exporta o documento, e em Histórico de Jogos ficam os jogos encerrados.",
    },
  ],
  "attack-position": [
    {
      title: "Escolha uma das três áreas",
      text: "Registrar Jogadas abre o coletor em tempo real. Ver Estatísticas mostra a incidência por posição e tipo de ataque. Análise de Performance traz o histórico de jogos e o desempenho das atletas.",
      tip: "Você pode rastrear posições de levantamento (ponta, meio, oposto, fundo) e tipos de ataque (diagonal, paralela, paragonal, bloqueado).",
      image: {
        src: "/images/guide/attack-menu.webp",
        alt: "Menu inicial do Attack Position com Registrar Jogadas, Ver Estatísticas e Análise de Performance",
        path: "/attack-position",
      },
    },
    {
      title: "Colete as jogadas por fase",
      text: "No Coletor, selecione a equipe (A ou B) e registre cada jogada. O gráfico Momentum das Jogadas mostra a evolução do jogo em tempo real. Use Equipes e Levantadores para ajustar o elenco.",
      tip: "Finalizar Leitura encerra a coleta; o Histórico guarda as leituras já feitas.",
      image: {
        src: "/images/guide/attack-coletor.webp",
        alt: "Coletor do Attack Position com a escolha entre Equipe A e Equipe B e o gráfico Momentum das Jogadas",
        path: "/attack-position",
      },
    },
    {
      title: "Revise e exporte",
      text: "Abra as abas Equipe A e Equipe B para revisar o mapa de ataques por fase e exporte o PDF para compartilhar com a comissão técnica.",
    },
  ],
  gestao: [
    {
      title: "Veja o painel do clube",
      text: "O Dashboard reúne atletas ativos, presença, ausência, mensalidades e pendências em um só lugar, com gráficos da semana e do mês. O menu lateral leva a cada área do módulo.",
      image: {
        src: "/images/guide/gestao-dashboard.webp",
        alt: "Dashboard da Gestão de Clube com indicadores de atletas, presença, mensalidades e resumo financeiro",
        path: "/gestao",
      },
    },
    {
      title: "Cadastre as atletas",
      text: "Em Atletas, toque em Novo Atleta e preencha a ficha. A ficha financeira e o histórico são criados automaticamente. Busque por nome, CPF ou telefone.",
      tip: "Organize as atletas em Turmas e Categorias antes de começar as chamadas.",
      image: {
        src: "/images/guide/gestao-atletas.webp",
        alt: "Tela de Atletas da Gestão com a busca e o botão Novo Atleta",
        path: "/gestao/atletas",
      },
    },
    {
      title: "Faça a chamada dos treinos",
      text: "Cadastre uma turma, vincule as atletas e use o Check-in para a lista de chamada. Em Frequência você acompanha o percentual de presença por turma, categoria e atleta, mês a mês.",
      image: {
        src: "/images/guide/gestao-checkin.webp",
        alt: "Tela de Check-in da Gestão com a lista de chamada por turma",
        path: "/gestao/check-in",
      },
    },
    {
      title: "Controle o financeiro",
      text: "As mensalidades são geradas ao cadastrar as atletas. Acompanhe o total recebido e o pendente e filtre por Todas, Pendentes, Em atraso e Pagas. Pagamentos registra cada baixa.",
      image: {
        src: "/images/guide/gestao-financeiro.webp",
        alt: "Tela Financeiro da Gestão com valores recebidos, pendentes e filtros de mensalidades",
        path: "/gestao/financeiro",
      },
    },
    {
      title: "Gere relatórios em PDF",
      text: "Escolha entre Lista de Atletas, Frequência por Turma, Balanço Anual (IR) e Mensalidades em Atraso, confira a prévia ao lado e toque em Exportar em PDF.",
      image: {
        src: "/images/guide/gestao-relatorios.webp",
        alt: "Tela de Relatórios da Gestão com os modelos de relatório e o botão Exportar em PDF",
        path: "/gestao/relatorios",
      },
    },
  ],
}

export const HUB_SHOTS: Record<string, { src: string; alt: string }> = {
  "/volley-hub/historico": {
    src: "/images/guide/hub-historico.webp",
    alt: "Tela de Histórico com os quatro assistentes de importação: Scout Volleyball, Scout Action, Observe Volleyball e arquivo .vha",
  },
  "/volley-hub/relatorios": {
    src: "/images/guide/hub-relatorios.webp",
    alt: "Central de Relatórios com a busca de atletas e a exportação em PDF ou .vha",
  },
}
