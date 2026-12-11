<!--
SYNC IMPACT REPORT
==================
Version change: (template sem versão) → 1.0.0
Bump rationale: ratificação inicial — primeira versão normativa do projeto.

Princípios definidos (placeholders do template → título):
  [PRINCIPLE_1_NAME] → I. Simplicidade e Arquitetura Progressiva (NÃO NEGOCIÁVEL)
  [PRINCIPLE_2_NAME] → II. Domínio Independente e Fonte Única de Verdade
  [PRINCIPLE_3_NAME] → III. Precisão Geométrica e Cálculos Determinísticos
  [PRINCIPLE_4_NAME] → IV. Inteligência Artificial como Intérprete Não Confiável
  [PRINCIPLE_5_NAME] → V. Security by Design (NÃO NEGOCIÁVEL)
  (adicionados)      → VI. Privacy by Design e LGPD
                       VII. Experiência do Usuário, Acessibilidade e Estética
                       VIII. Qualidade de Código e Contratos Tipados
                       IX. Testabilidade e Evidência
                       X. Desenvolvimento Orientado a Especificações (NÃO NEGOCIÁVEL)

Seções adicionadas:
  [SECTION_2_NAME] → Restrições Tecnológicas e Operacionais
  [SECTION_3_NAME] → Fluxo de Desenvolvimento e Quality Gates
  Governance       → preenchida (supremacia, emendas, versionamento, revisão de conformidade)

Seções removidas: nenhuma.

Templates dependentes (verificados, NÃO modificados — o escopo deste comando é só a constitution):
  ✅ .specify/templates/plan-template.md — "Constitution Check" deriva gates deste arquivo
     em tempo de execução; tabela "Complexity Tracking" é compatível com o Princípio I.
  ⚠ .specify/templates/spec-template.md — não possui seção dedicada a segurança/privacidade;
     o Princípio V exige que cada spec identifique os controles aplicáveis. Até um preset/override
     ser criado, os controles DEVEM ser registrados em "Requirements" e "Edge Cases".
  ⚠ .specify/templates/tasks-template.md — declara testes como "OPTIONAL"; conflita com o
     Princípio IX (regras de domínio críticas exigem testes automatizados). Ao gerar tasks,
     prevalece esta constitution.
  ✅ .specify/templates/checklist-template.md — sem conflitos.

TODOs / itens que exigem aprovação humana:
  - Unidade canônica interna (Princípio III) — DEVE ser decidida por ADR no primeiro plano técnico.
  - Representação monetária (centavos inteiros vs. biblioteca decimal) — ADR no plano de orçamento.
  - Ferramenta de design (§35 original cita Figma; o ambiente também possui Stitch) — confirmar.
  - Etapa "Validate" do fluxo Spec Kit não possui comando nativo — mapeada para Quality Gates
    + /speckit-converge; confirmar.
  - "Revisão de código" e "PRs" (controle de versão) — definir como aplicar com time de uma
    pessoa (ex.: auto-revisão assistida + checagens automatizadas).
  - Estado atual do repositório diverge da estrutura conceitual (apps/docs, packages/eslint-config
    e packages/typescript-config do template create-turbo) — tratar no plano da Fundação.
-->

# Reforma3D Constitution

**Organização**: NativCode · **Produto**: Reforma3D · **Status**: Fundação inicial

O Reforma3D é uma aplicação web de planejamento residencial que permite a pessoas sem
conhecimento técnico visualizar, personalizar, mobiliar e planejar financeiramente modificações
em suas residências: transformar plantas em representações 3D interativas, experimentar cores,
revestimentos, móveis e eletrodomésticos, verificar dimensões e estimar custos de materiais.
O produto NÃO se posiciona como substituto de profissionais de arquitetura ou engenharia.

Pilares: **Visualização · Precisão · Simplicidade · Economia.**

**Convenção normativa.** Nesta constitution:

- **DEVE / NÃO DEVE / É PROIBIDO** — requisito obrigatório; violação bloqueia a entrega.
- **DEVERIA** — recomendação forte; desvio exige justificativa registrada no plano.
- **PODE / quando necessário** — capacidade condicional; só é introduzida mediante necessidade
  concreta e demonstrada (ver Princípio I). Nenhuma tecnologia ou módulo condicional é
  dependência obrigatória do protótipo.

## Core Principles

### I. Simplicidade e Arquitetura Progressiva (NÃO NEGOCIÁVEL)

A simplicidade orienta todas as decisões de produto, arquitetura, desenvolvimento e UX.

- Soluções DEVEM ser as mais simples que atendam aos requisitos (KISS, YAGNI), sem abstrações
  prematuras, complexidade arquitetural desnecessária ou dependências sem justificativa concreta.
- Funcionalidades que não contribuam diretamente para os objetivos do produto NÃO DEVEM ser
  implementadas. Funcionalidades avançadas DEVERIAM usar divulgação progressiva.
- Nenhuma decisão técnica DEVE aumentar a complexidade sem benefício demonstrável. Simplicidade
  NÃO justifica abrir mão de segurança, precisão, qualidade ou manutenibilidade.
- O sistema evolui pelo ciclo **Construir → Validar → Estabilizar → Expandir**. Novas
  tecnologias, serviços, módulos e infraestrutura só DEVEM ser introduzidos com necessidade
  funcional ou técnica comprovada.
- É PROIBIDO: criar microserviços prematuramente; introduzir infraestrutura distribuída sem
  necessidade; implementar funcionalidades comerciais antes da validação do produto; criar
  módulos ou diretórios vazios para antecipar necessidades; ampliar escopo sem critérios de
  aceitação; avançar sobre uma fundação tecnicamente instável.
- Cada incremento DEVE produzir uma versão funcional e verificável do sistema.
- O produto DEVE possuir identidade visual, repositório, ciclo de desenvolvimento,
  versionamento, documentação e especificações próprios, e NÃO DEVE depender de outros produtos
  NativCode para funcionar. Compartilhamento futuro de componentes exige justificativa e não pode
  criar acoplamento desnecessário.

*Racional: o protótipo existe para validar viabilidade; cada camada extra antes da validação é
custo sem evidência de valor.*

### II. Domínio Independente e Fonte Única de Verdade

- As regras de negócio DEVEM ser independentes de frameworks de apresentação, persistência e
  renderização. O domínio NÃO DEVE depender diretamente de React, Next.js, Three.js, React Three
  Fiber, Zustand, NestJS, bancos de dados ou SDKs de provedores de IA. A integração ocorre por
  adaptadores, quando necessários.
- Os domínios com responsabilidades delimitadas são: gerenciamento de projetos, geometria
  residencial, plantas 2D, representação 3D, objetos paramétricos, materiais e revestimentos,
  validação dimensional, detecção de colisões, cálculo de materiais, orçamento, importação de
  plantas e integração com IA. A separação em packages DEVE ocorrer apenas conforme necessidade
  real de isolamento, reutilização ou testabilidade.
- O modelo de dados estruturado e versionado do projeto residencial DEVE ser a fonte única de
  verdade. Representação 2D, representação 3D, orçamento e validações DEVEM derivar dele.
- É PROIBIDO: manter geometrias independentes para 2D e 3D; usar a cena Three.js como fonte
  primária de persistência; armazenar objetos de renderização como entidades de domínio;
  duplicar regras de cálculo entre interfaces; usar resultados visuais como substitutos de
  cálculos geométricos.
- O projeto DEVE poder ser reconstruído integralmente a partir de sua representação estruturada,
  sem novas chamadas de IA.
- O estado da aplicação DEVE separar: estado persistente do projeto, estado temporário de UI,
  câmera, seleção, ferramentas e operações assíncronas. Atualizações de câmera NÃO DEVEM provocar
  re-renderização desnecessária da interface. Regras de negócio NÃO DEVEM viver exclusivamente
  em stores. O histórico de alterações DEVE ser projetado para suportar undo/redo.

*Racional: precisão e testabilidade dependem de um único modelo verificável, independente de
como ele é desenhado.*

### III. Precisão Geométrica e Cálculos Determinísticos

- O sistema DEVE usar o sistema métrico, com uma **unidade canônica interna documentada** (por
  ADR) e conversões explícitas; NÃO DEVE realizar arredondamentos intermediários desnecessários.
- Tolerâncias geométricas DEVEM ser definidas e documentadas. O sistema DEVE diferenciar a
  precisão matemática da precisão das medidas fornecidas.
- Valores `NaN`, `Infinity`, dimensões não positivas ou coordenadas fora dos limites
  estabelecidos DEVEM ser rejeitados. Geometrias inválidas DEVEM ser identificadas.
- Dimensões confirmadas pelo usuário DEVEM ser preservadas. A representação visual NÃO DEVE
  alterar silenciosamente as dimensões reais de nenhum elemento.
- Validações espaciais DEVEM ser determinísticas e distinguir: encaixe dimensional, colisão com
  paredes, colisão com objetos, folgas de instalação, espaço de abertura, restrições de
  circulação e informação insuficiente. O sistema NÃO DEVE afirmar que uma instalação é segura
  apenas porque o objeto cabe geometricamente, e DEVE comunicar as limitações da validação.
  Exigências de fabricantes DEVEM ser consideradas quando informadas pelo usuário ou por fontes
  confiáveis.
- Todos os cálculos de áreas, dimensões, quantidades e custos DEVEM ser determinísticos e
  testáveis, considerando conforme aplicável: área bruta, área líquida, aberturas, rendimento,
  demãos, perdas, embalagens, preços unitários e arredondamentos.
- Valores monetários DEVEM usar representação livre de erros de ponto flutuante (unidades
  monetárias mínimas inteiras ou biblioteca decimal; escolha por ADR).
- Preços desconhecidos NÃO DEVEM ser tratados como zero. O orçamento DEVE distinguir valores
  conhecidos, estimados e incompletos, e NÃO DEVE incluir mão de obra.
- A precisão DEVE ser verificável por testes automatizados.

*Racional: precisão é um pilar do produto; um número errado apresentado com confiança destrói a
utilidade da ferramenta.*

### IV. Inteligência Artificial como Intérprete Não Confiável

**A IA interpreta. O sistema valida. A engine constrói. O usuário confirma.**

- IA só DEVE ser usada quando agregar valor não obtível adequadamente por processamento
  determinístico. Sua responsabilidade inicial é interpretar plantas residenciais e produzir
  dados estruturados.
- A IA NÃO DEVE: renderizar a residência; calcular áreas definitivas ou orçamentos; validar
  colisões; determinar compatibilidade dimensional definitiva; executar comandos ou código;
  alterar regras de segurança; controlar diretamente a engine 3D.
- Toda resposta de IA DEVE: seguir schema definido (versionado quando persistida); ser validada
  sintática, semântica e geometricamente; respeitar limites de tamanho e complexidade; ser
  tratada como entrada não confiável. JSON válido NÃO implica geometria válida. Resultados
  inválidos DEVEM ser rejeitados ou encaminhados para correção controlada. Nenhuma resposta
  generativa DEVE ser executada como código.
- O sistema DEVE diferenciar e preservar a origem de cada informação dimensional relevante:
  identificada na planta, inferida pela IA, fornecida pelo usuário, confirmada pelo usuário ou
  desconhecida. Medidas inferidas NÃO DEVEM ser apresentadas como confirmadas.
- Plantas sem escala DEVEM exigir referências dimensionais suficientes. O usuário DEVE poder
  revisar e corrigir os dados interpretados antes de usá-los em cálculos que dependam de
  precisão.
- A integração DEVE ocorrer por fronteira bem definida; o domínio NÃO DEVE depender do SDK de um
  provedor. Múltiplos provedores NÃO DEVEM ser implementados sem necessidade concreta.
  Credenciais DEVEM permanecer exclusivamente no servidor.
- Toda operação de IA DEVE ter limites explícitos: tamanho de entrada, resolução de imagem,
  tokens, timeouts, tentativas, concorrência, rate limiting, orçamento operacional, deduplicação
  de processamento e cancelamento quando suportado. Resultados válidos DEVERIAM ser reutilizados.
  Métricas de consumo DEVEM ser registradas sem dados privados desnecessários.
- Nenhuma interação convencional do editor DEVE exigir chamada de IA. Falhas de IA NÃO DEVEM
  impedir o funcionamento do editor.

*Racional: modelos generativos erram de forma plausível; o produto só é confiável se a IA for
uma fonte de sugestões validadas, nunca de verdade.*

### V. Security by Design (NÃO NEGOCIÁVEL)

Segurança é requisito desde a concepção, nunca uma etapa posterior. Referências obrigatórias,
nas versões vigentes no momento do planejamento: OWASP Top 10, OWASP API Security Top 10, OWASP
ASVS, OWASP Top 10 for LLM Applications, OWASP Cheat Sheet Series e OWASP Secure Coding
Practices. Cada especificação DEVE identificar e documentar os controles aplicáveis; os controles
DEVEM ser proporcionais aos riscos e às funcionalidades efetivamente disponibilizadas.

**Aplicação web** — conforme aplicável: validação de entradas; codificação segura de saídas;
prevenção de XSS e injeções; Content Security Policy compatível com renderização 3D; proteção
contra clickjacking; cabeçalhos de segurança; CORS restritivo; proteção CSRF; HTTPS em produção;
tratamento seguro de erros sem exposição de informações internas; cookies seguros; controle de
acesso; proteção contra consumo excessivo de recursos. Configurações inseguras NÃO DEVEM ser
usadas para contornar problemas de integração; exceções DEVEM ser documentadas, justificadas,
limitadas e revisadas.

**APIs** — toda API DEVE considerar o OWASP API Security Top 10, incluindo conforme aplicável:
validação de DTOs; autenticação segura; autorização por recurso; isolamento entre usuários;
prevenção de BOLA/IDOR, BFLA e alteração indevida de propriedades; rate limiting; limites de
payload; timeouts; inventário de endpoints; proteção contra SSRF; validação de integrações
externas; auditoria de operações sensíveis. Nenhum endpoint DEVE confiar apenas em validações do
frontend; operações protegidas DEVEM ser autorizadas no backend.

**Upload de arquivos** — arquivos enviados são conteúdo não confiável. É obrigatório: validar
extensão, MIME type e assinatura real; limitar tamanho, resolução e quantidade; prevenir bombas
de descompressão; rejeitar arquivos incompatíveis; usar nomes internos seguros e não
previsíveis; remover metadados desnecessários; impedir exposição pública, path traversal e
execução de conteúdo; processar com privilégio mínimo e limites de tempo e memória; isolar o
armazenamento. PDF, SVG e outros formatos complexos só DEVEM ser aceitos após avaliação de
segurança específica; o protótipo DEVE priorizar formatos simples.

**IA (LLM)** — DEVEM existir controles contra: prompt injection direta e indireta; divulgação de
informações sensíveis; tratamento inseguro de respostas; consumo excessivo; manipulação de
instruções; execução não autorizada de ferramentas; dependência excessiva de resultados
generativos; vulnerabilidades da cadeia de suprimentos. O conteúdo de uma planta é dado, nunca
instrução privilegiada. O modelo NÃO DEVE ter acesso a ferramentas, credenciais, bancos ou
recursos internos além do mínimo necessário.

**Recursos 3D externos** — quando suportados, modelos externos são não confiáveis e DEVEM ter
limites de tamanho, vértices, polígonos, materiais, resolução de texturas, complexidade de cena,
memória e tempo de carregamento, além de validação de transformações e bloqueio de referências
externas. Carregamento arbitrário de modelos remotos sem validação é PROIBIDO.

**Segredos** — é PROIBIDO: credenciais no código-fonte; chaves de IA no navegador; versionar
arquivos com segredos; registrar tokens em logs; compartilhar credenciais entre ambientes sem
justificativa; usar credenciais de produção em desenvolvimento. DEVEM ser usados: variáveis de
ambiente, arquivos de exemplo sem segredos, privilégio mínimo, separação de ambientes, rotação de
credenciais e verificação automatizada de exposição de segredos. Secret managers PODEM ser usados
quando necessários.

**Cadeia de suprimentos** — dependências DEVEM ser avaliadas quanto a necessidade, licença,
manutenção, histórico de vulnerabilidades, compatibilidade, origem, desempenho e tamanho. É
obrigatório: versionar o lockfile; instalações reproduzíveis em CI; análise de vulnerabilidades;
revisão de atualizações relevantes; monitorar dependências abandonadas; avaliar pacotes
desconhecidos; verificar licenças de bibliotecas e recursos visuais. Dependabot, Secret Scanning
e CodeQL PODEM ser usados.

**Threat modeling** — toda funcionalidade que introduza nova fronteira de confiança (upload,
integração com IA, persistência remota, autenticação, compartilhamento, pagamentos, processamento
assíncrono, modelos externos) DEVE ter avaliação de ameaças proporcional ao risco, identificando
ativos, fronteiras de confiança, ameaças, impactos, controles e riscos residuais. STRIDE PODE ser
usado como metodologia.

Vulnerabilidades críticas ou altas aplicáveis DEVEM bloquear a publicação até tratamento adequado.

*Racional: plantas residenciais revelam a disposição física de uma casa; um vazamento tem
impacto de segurança física, não apenas digital.*

### VI. Privacy by Design e LGPD

- Plantas residenciais DEVEM ser tratadas como informação privada e potencialmente sensível.
- O sistema DEVE aplicar: minimização de dados, finalidade explícita, transparência, retenção
  limitada, controle de acesso, exclusão de dados, proteção contra exposição e segregação entre
  usuários. Dados pessoais não necessários ao funcionamento NÃO DEVEM ser coletados.
- O usuário DEVE ser informado, antes do envio, quando sua planta for enviada a um serviço externo
  de IA. As políticas de retenção e tratamento dos provedores DEVEM ser avaliadas.
- Dados residenciais NÃO DEVEM ser usados para treinamento de modelos sem base legal e
  autorização apropriadas.
- Antes de qualquer disponibilização pública, DEVEM estar definidos: política de privacidade,
  finalidades, bases legais, política de retenção, procedimentos de exclusão, direitos dos
  titulares, tratamento por terceiros e resposta a incidentes. A conformidade com a LGPD DEVE
  ser avaliada conforme o escopo real da operação.

*Racional: a confiança do usuário é pré-requisito para que ele envie a planta da própria casa.*

### VII. Experiência do Usuário, Acessibilidade e Estética

- A aplicação DEVE ser compreensível sem treinamento especializado: linguagem clara, sem
  terminologia técnica desnecessária, feedback imediato, erros compreensíveis, ações corrigíveis
  (undo), prevenção de perda acidental de dados, mínimo de etapas, controles intuitivos e
  consistência entre interfaces.
- A interface DEVE ter identidade visual própria e consistente, usando shadcn/ui, Tailwind CSS,
  design tokens, componentes reutilizáveis, estados visuais consistentes e Lucide Icons.
  modern-web-guidance PODE ser usado como referência complementar. Artefatos de design (ex.:
  Figma) orientam a implementação, mas NÃO substituem requisitos de acessibilidade, segurança ou
  viabilidade técnica.
- Interfaces convencionais DEVEM buscar conformidade com **WCAG 2.2 nível AA**: contraste
  adequado, navegação por teclado quando aplicável, foco visível, labels acessíveis, mensagens de
  erro compreensíveis, nenhuma informação comunicada apenas por cor, respeito a
  `prefers-reduced-motion` e alternativas textuais.
- Informações essenciais de medidas, orçamento e validação NÃO DEVEM existir exclusivamente
  dentro do canvas 3D. Limitações de acessibilidade da experiência 3D DEVEM ser identificadas e
  mitigadas.
- **Desktop-first**: o editor DEVE priorizar desktop e notebook, com arquitetura que permita
  evolução responsiva. Em dispositivos móveis, a prioridade por fase é visualização, consulta de
  medidas, personalização simplificada, orçamento e lista de compras; a edição móvel completa NÃO
  DEVE comprometer a experiência principal.
- **Estética Minimalist 3D**: geometria simplificada, cores sólidas, materiais foscos, bordas
  suavizadas, iluminação ambiente suave, sombras discretas, objetos reconhecíveis, proporções
  consistentes e baixa complexidade visual. A qualidade visual vem de composição, iluminação e
  consistência, não de excesso de detalhe. NÃO DEVEM ser implementados inicialmente:
  fotorrealismo, ray tracing como requisito, renderização cinematográfica, simulação física
  avançada, simulação de tecidos, geração de modelos 3D por IA. Mudar essa direção exige
  justificativa formal (ADR).

*Racional: o público-alvo não tem formação técnica; se a ferramenta exigir aprendizado, ela não
cumpre seu propósito.*

### VIII. Qualidade de Código e Contratos Tipados

- Todo código DEVE seguir Clean Code, SOLID quando aplicável, KISS, YAGNI, DRY sem abstrações
  prematuras, separação de responsabilidades, composição em vez de herança quando apropriado,
  alta coesão, baixo acoplamento, responsabilidade única e programação defensiva. Legibilidade
  prevalece sobre sofisticação. Padrões de projeto só DEVEM resolver problemas concretos.
- TypeScript DEVE ser a linguagem da aplicação web, do backend e dos módulos compartilhados, em
  modo `strict`. `any` NÃO DEVE ser usado (exceções exigem justificativa no código).
- Dados externos (entradas do usuário, arquivos, armazenamento local, respostas de IA, APIs)
  DEVEM ser validados em tempo de execução; tipagem estática não substitui essa validação. Zod
  DEVE ser usado para schemas compartilhados quando apropriado.
- Contratos entre módulos DEVEM ser explícitos e tipados nas fronteiras; contratos NÃO DEVEM ser
  duplicados entre frontend e backend; schemas persistidos DEVEM ser versionados. Tipos de
  domínio DEVEM ter nomes semanticamente compreensíveis.

*Racional: um protótipo que evolui para produto precisa de código que outra pessoa (ou agente)
consiga ler e alterar com segurança.*

### IX. Testabilidade e Evidência

- A arquitetura DEVE permitir testar o domínio independentemente de interface, renderização,
  persistência e provedores externos. Testes DEVEM ser proporcionais ao risco (unitários,
  integração, contrato, end-to-end, segurança, regressão, desempenho, acessibilidade).
- Regras de domínio críticas (geometria, validação dimensional, colisões, cálculo de materiais,
  orçamento, validação de schemas e migrações) DEVEM ter testes automatizados antes de serem
  consideradas concluídas. Esta exigência prevalece sobre qualquer template que trate testes
  como opcionais.
- O domínio geométrico DEVE ter fixtures conhecidas e casos reproduzíveis cobrindo, conforme
  aplicável: comprimento e espessura de paredes, áreas, interseções, portas, janelas e aberturas,
  coordenadas, rotação, colisões, folgas, conversão de unidades, tolerâncias, geometrias inválidas
  e valores extremos. Testes visuais NÃO substituem testes matemáticos.
- A integração com IA DEVE ser testável sem chamadas reais ao provedor (mocks, fixtures,
  respostas de referência, respostas inválidas, medidas ausentes, geometrias inconsistentes,
  prompt injection, falhas de comunicação, timeouts, limites). A qualidade da interpretação DEVE
  ser medida com plantas representativas e resultados esperados conhecidos (medidas corretas,
  paredes, portas e janelas detectadas, erros geométricos, informações desconhecidas, correções
  humanas necessárias, custo por processamento). Nenhuma afirmação de precisão DEVE ser feita
  sem evidência.
- Cobertura de testes NÃO DEVE ser usada como substituta da qualidade efetiva dos testes.
  Testes NÃO DEVEM ser desabilitados para obter aprovação.

*Racional: "funciona na minha tela" não prova precisão dimensional; só testes reproduzíveis
provam.*

### X. Desenvolvimento Orientado a Especificações (NÃO NEGOCIÁVEL)

- O desenvolvimento DEVE seguir Specification-Driven Development com GitHub Spec Kit, no fluxo:
  **Constitution → Specify → Clarify (quando necessário) → Plan → Tasks → Analyze → Implement →
  Validate**.
- Nenhuma funcionalidade relevante DEVE ser implementada sem especificação correspondente. A spec
  define problema, requisitos e critérios de sucesso; o plano define o como; as tarefas DEVEM
  representar incrementos verificáveis; a implementação DEVE respeitar constitution, spec e plano
  aprovados. Mudanças relevantes de escopo DEVEM atualizar a documentação correspondente.
- Decisões arquiteturais relevantes DEVEM ser registradas em ADRs (`docs/adr/`), contendo:
  identificador, título, status, contexto, problema, alternativas consideradas, decisão,
  justificativa, consequências e riscos. Exigem ADR, entre outras: introdução de banco de dados
  ou backend, escolha do provedor de IA, modelo geométrico, unidade canônica, estratégia de
  persistência, filas, autenticação, pagamentos e mudanças significativas de arquitetura.
  Decisões triviais NÃO DEVEM gerar ADR.
- Assistentes de programação PODEM apoiar planejamento, implementação, revisão, testes,
  documentação e análise de segurança, e o código gerado DEVE seguir os mesmos padrões. Eles NÃO
  DEVEM: introduzir dependências sem justificativa; alterar requisitos silenciosamente; ignorar
  esta constitution; desabilitar testes; contornar controles de segurança; implementar fora do
  escopo; declarar testes aprovados sem executá-los; ocultar falhas conhecidas; expor segredos ou
  informações privadas.

*Racional: especificar antes de construir mantém o escopo honesto e torna cada incremento
verificável.*

## Restrições Tecnológicas e Operacionais

### Stack oficial

Versões DEVEM ser compatíveis entre si, estáveis e oficialmente suportadas; a seleção de versões
ocorre no planejamento técnico. **Nenhuma tecnologia DEVE ser introduzida apenas por estar
listada aqui.**

| Camada | Desde a fundação (obrigatório quando a camada existir) | Condicional (somente com necessidade comprovada + ADR quando aplicável) |
|---|---|---|
| Fundação | Turborepo, pnpm workspaces, TypeScript, Git, GitHub, GitHub Spec Kit, ESLint, Prettier, Zod | — |
| Frontend | Next.js, React, Tailwind CSS, shadcn/ui, Zustand, Lucide Icons | — |
| 3D | Three.js, React Three Fiber, Drei; geometria procedural prioritária | GLTF/GLB (benefício visual/funcional comprovado, recursos aprovados e licenciados) |
| Backend | NestJS (quando houver necessidade de servidor) | PostgreSQL, Redis, BullMQ |
| IA | — | LLM multimodal com Structured Outputs (ou equivalente) + validação determinística; OpenCV |
| Armazenamento | IndexedDB (persistência local) | PostgreSQL (remota), S3/MinIO (objetos) |
| Testes | Vitest, Playwright | Ferramentas complementares mediante justificativa |

### Monorepo

- Turborepo com pnpm workspaces. A organização inicial DEVE ser mínima e evoluir conforme as
  responsabilidades se tornarem concretas. Estrutura conceitual (direção, não obrigação de criar
  diretórios): `apps/web`, `apps/api`, `packages/{domain,geometry,renderer,schemas,ui,config}`,
  `docs/adr`, `specs`, `.specify`.
- `apps/api` só DEVE ser criada quando houver necessidade de processamento no servidor.

### Backend exclusivamente NestJS

- Toda API de negócio DEVE usar NestJS, como monólito modular. Microserviços exigem necessidade
  comprovada e ADR aprovado.
- API Routes, Route Handlers e Server Actions do Next.js NÃO DEVEM substituir um backend de
  domínio. O Next.js é responsável pela aplicação web e suas necessidades legítimas de
  apresentação.
- Quando necessárias, são responsabilidades do NestJS: processamento protegido de IA,
  autenticação, autorização, projetos remotos, processamento de arquivos, filas, catálogos,
  pagamentos, créditos e auditoria.
- Serviços de processamento de IA NÃO DEVEM ser expostos sem controles adequados contra abuso,
  mesmo antes de existir autenticação completa.

### Renderização e desempenho

- A renderização DEVE ocorrer no dispositivo do usuário, priorizando geometria de baixa
  complexidade, evitando render loops contínuos desnecessários, reutilizando geometrias e
  materiais, liberando recursos gráficos não usados, controlando memória, carregando recursos sob
  demanda, impondo limites de complexidade de projeto, tratando perda de contexto WebGL,
  identificando dispositivos incompatíveis e permitindo reduzir a qualidade gráfica.
- Objetos DEVEM ser definidos por parâmetros dimensionais e semânticos (ex.: tipo, largura,
  altura, profundidade, cor), com a geometria 3D derivada deles. O produto NÃO DEVE depender de
  uma biblioteca extensa de modelos comerciais.
- Instancing, frustum culling, LOD e Web Workers PODEM ser introduzidos mediante necessidade
  medida. Otimizações DEVEM ser baseadas em medições; nenhuma promessa de capacidade ou
  desempenho DEVE ser feita sem benchmarks representativos.

### Persistência local-first e integridade

- O protótipo DEVE priorizar persistência local no navegador (IndexedDB). Dados persistidos DEVEM
  ser versionados e validados na leitura; incompatibilidades DEVEM ser tratadas sem corromper
  projetos; exclusão, exportação e importação DEVEM ser possíveis.
- O usuário DEVE ser informado de que dados locais podem ser perdidos se o armazenamento do
  navegador for limpo.
- O sistema DEVE garantir identificadores únicos, consistência referencial, validação de schemas,
  migrações controladas, preservação de dados existentes e operações atômicas quando necessárias.
  Importações inválidas NÃO DEVEM sobrescrever projetos existentes sem confirmação.
- Persistência remota só DEVE ser introduzida com necessidade funcional (sincronização,
  autenticação ou funcionalidades comerciais).

### Observabilidade e resiliência

- Inicialmente: tratamento de erros, logs estruturados (quando houver backend), identificadores
  de correlação, métricas essenciais e registro de falhas de processamento. Métricas de
  infraestrutura, tracing distribuído, monitoramento de filas e disponibilidade e alertas PODEM
  ser incorporados quando necessários.
- Quando aplicável, DEVEM ser monitorados: tempo de processamento de plantas, taxa de falhas de
  IA, consumo de tokens, custo por importação, falhas de validação, memória, desempenho gráfico,
  tempo de carregamento e falhas de persistência.
- Logs NÃO DEVEM conter plantas residenciais, segredos ou dados pessoais desnecessários.
- Integrações externas DEVEM ter timeouts, tratamento de indisponibilidade, limite de tentativas,
  retry com backoff quando apropriado, idempotência quando necessária, cancelamento quando
  suportado e tratamento de falhas parciais. Circuit breakers PODEM ser introduzidos mediante
  necessidade.

### Estratégia comercial

- Até a validação do protótipo, NÃO DEVEM ser implementados: pagamentos, assinaturas, planos
  comerciais, marketplace, cobranças recorrentes, créditos comerciais ou integrações financeiras.
  A monetização exige especificação independente, fundamentada em custo operacional real, custo
  por importação de IA, comportamento de uso, valor percebido, frequência de uso e
  sustentabilidade.
- A futura versão gratuita DEVE oferecer valor real. A monetização NÃO DEVE comprometer precisão,
  segurança, privacidade, integridade dos dados, clareza das informações ou acessibilidade
  essencial. Planos e preços não pertencem a esta constitution.
- Quando introduzido, o controle de funcionalidades DEVE usar entitlements explícitos (não regras
  acopladas a nomes de planos), autorizados no backend; o frontend NÃO é fronteira de segurança
  comercial.
- Quando houver pagamentos, DEVEM ser considerados: provedor confiável, validação e verificação
  de assinatura de webhooks, idempotência, prevenção de replay, auditoria e reconciliação
  financeira, reembolsos, concorrência e consumo duplicado de créditos. Dados completos de cartão
  NÃO DEVEM ser armazenados; o escopo PCI DSS DEVE ser avaliado conforme a integração.

## Fluxo de Desenvolvimento e Quality Gates

### Controle de versão

- Git e GitHub, com Conventional Commits, commits compreensíveis, alterações pequenas e
  revisáveis, branches associadas às especificações, pull requests para mudanças relevantes,
  revisão de código, verificações automatizadas e proteção da branch principal quando disponível.
- Segredos, arquivos temporários e dados privados NÃO DEVEM ser commitados.

### Controle de evolução

Todo incremento DEVE responder, na spec ou no plano: qual problema resolve; qual valor entrega;
qual complexidade e quais riscos introduz; como será testado; como o sucesso será medido; se
existe solução mais simples. A complexidade introduzida DEVE ser proporcional ao benefício
(registrar desvios na tabela "Complexity Tracking" do plano).

### Quality Gates

Uma funcionalidade só está concluída quando: critérios de aceitação atendidos; testes aplicáveis
aprovados; lint, typecheck e build aprovados; controles de segurança aplicáveis implementados;
nenhuma regressão impeditiva conhecida; documentação relevante atualizada; limitações conhecidas
e riscos residuais registrados. Vulnerabilidades críticas ou altas aplicáveis bloqueiam a
publicação.

### Definition of Done

Uma entrega está concluída somente quando: atende aos requisitos aprovados; respeita esta
constitution; possui testes proporcionais ao risco; tem critérios de aceitação validados; não
introduz vulnerabilidades impeditivas; preserva a integridade dos dados; trata erros; possui
documentação relevante e limitações registradas; está integrada ao fluxo principal do produto; e
possui evidências de funcionamento. **Implementado mas não validado não é concluído.**

## Governance

- **Supremacia.** Esta constitution tem precedência sobre decisões locais de implementação,
  especificações, planos, tarefas e templates. Nenhuma especificação DEVE violá-la
  silenciosamente.
- **Conflitos.** Em caso de conflito: identificar a inconsistência; registrá-la (no plano ou em
  ADR); avaliar alternativas; solicitar aprovação do responsável pelo produto quando houver
  mudança de princípio; atualizar os documentos afetados.
- **Emendas.** Alterações DEVEM: ter justificativa; identificar os princípios afetados; avaliar
  impactos e consequências; atualizar documentos dependentes; receber aprovação explícita do
  responsável pelo produto; ser feitas via `/speckit-constitution` com Sync Impact Report.
- **Versionamento semântico.** MAJOR: remoção ou redefinição incompatível de princípios
  fundamentais. MINOR: inclusão ou ampliação material de princípios ou seções. PATCH:
  correções e esclarecimentos sem alteração material.
- **Revisão de conformidade.** O "Constitution Check" de cada plano DEVE verificar os Princípios
  I–X antes da pesquisa (Phase 0) e após o design (Phase 1). `/speckit-analyze` DEVE ser
  executado antes de `/speckit-implement`. Revisões de PR DEVEM verificar conformidade com esta
  constitution, e toda complexidade adicional DEVE estar justificada.
- **Declaração.** O Reforma3D evolui como um produto simples, elegante, seguro, preciso e
  sustentável: a IA reduz o esforço do usuário sem substituir a validação determinística; o 3D
  privilegia clareza e precisão dimensional; a arquitetura evolui somente com necessidade
  comprovada; a segurança está presente em todas as fases. **Construir. Validar. Estabilizar.
  Expandir.**

**Version**: 1.0.0 | **Ratified**: 2026-12-11 | **Last Amended**: 2026-12-11
