# Feature Specification: SPEC-001 — Project Foundation

**Feature Branch**: `001-project-foundation`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "SPEC-001 — Project Foundation: estabelecer uma fundação tecnológica funcional, segura, reproduzível, testável e extensível para o Reforma3D. Ao final, um desenvolvedor deve conseguir clonar o repositório, instalar as dependências, executar a aplicação web, rodar as verificações de qualidade e visualizar uma cena tridimensional básica no navegador, sem antecipar funcionalidades de especificações futuras." (descrição completa, seções 1–27, fornecida via `/speckit-specify`)

> **Natureza desta especificação.** Esta é a especificação da _fundação tecnológica_. Ao contrário das
> especificações de funcionalidade, aqui as tecnologias são **restrições impostas** pela Constitution
> (seção "Stack oficial") e pela solicitação — não escolhas de implementação. Elas estão isoladas na
> subseção "Restrições Tecnológicas Impostas". Versões, organização interna, configuração e ferramentas
> auxiliares são decisões do planejamento (ver "Decisões Delegadas ao Planejamento").
>
> **Atores.** _Desenvolvedor_ (quem clona, executa e evolui o projeto), _Usuário_ (quem acessa a
> aplicação no navegador) e _Responsável pelo produto_ (quem aprova riscos, exceções e decisões
> constitucionais).

## User Scenarios & Testing _(mandatory)_

Todas as histórias são P1, conforme solicitado: a fundação só é considerada estável quando todas forem
atendidas (Constitution, Princípio I — "é proibido avançar sobre uma fundação tecnicamente instável").
A ordem abaixo reflete a dependência natural de demonstração: US-001 habilita todas as demais. Cada
história, uma vez que US-001 esteja atendida, pode ser testada e demonstrada de forma independente.

### User Story 1 — Inicializar o ambiente de desenvolvimento (Priority: P1) · US-001

Como desenvolvedor, quero instalar e executar o projeto através de comandos documentados para iniciar o
desenvolvimento sem configurações manuais desnecessárias.

**Why this priority**: sem um ambiente reproduzível nenhuma outra história pode ser verificada; é a
porta de entrada de todo o trabalho futuro.

**Independent Test**: em uma máquina com apenas os pré-requisitos documentados, clonar o repositório,
seguir exclusivamente o README e confirmar que a aplicação abre no navegador.

**Acceptance Scenarios**:

1. **Given** uma máquina com as versões suportadas de runtime e gerenciador de pacotes, **When** o
   desenvolvedor executa o comando de instalação documentado, **Then** a instalação conclui sem erros e
   sem alterar o lockfile versionado.
2. **Given** a instalação concluída, **When** o desenvolvedor executa o comando de desenvolvimento
   documentado, **Then** a aplicação web fica acessível localmente no endereço documentado.
3. **Given** uma máquina sem banco de dados, contêineres, serviços externos ou credenciais reais,
   **When** o desenvolvedor segue o README, **Then** a aplicação executa normalmente.
4. **Given** uma máquina com versão de runtime ou de gerenciador de pacotes fora da faixa suportada,
   **When** o desenvolvedor tenta instalar, **Then** recebe uma indicação clara da incompatibilidade e
   da versão esperada, em vez de uma falha obscura posterior.
5. **Given** a ausência de qualquer arquivo de variáveis de ambiente local, **When** a aplicação é
   iniciada, **Then** ela funciona com valores padrão seguros ou informa claramente o que falta.

---

### User Story 2 — Validar a aplicação web (Priority: P1) · US-002

Como desenvolvedor, quero acessar uma aplicação web funcional para confirmar que a aplicação, a
tipagem, os estilos e os componentes de interface estão corretamente integrados.

**Why this priority**: a interface convencional é a superfície onde todas as funcionalidades futuras
serão apresentadas; precisa funcionar independentemente da cena 3D.

**Independent Test**: abrir a página inicial de diagnóstico, verificar estilos e componentes aplicados,
navegar até um endereço inexistente e provocar um erro controlado, confirmando que nenhuma das
situações quebra a aplicação.

**Acceptance Scenarios**:

1. **Given** a aplicação em execução, **When** o usuário abre a página inicial, **Then** a página de
   diagnóstico é exibida em português do Brasil, com título, identidade visual base e componentes de
   interface estilizados.
2. **Given** a página de diagnóstico aberta, **When** o usuário interage com os componentes
   convencionais (ex.: botão, seletor), **Then** eles respondem e exibem estados visuais de foco,
   hover, ativo e desabilitado consistentes.
3. **Given** a página carregada, **When** o console do navegador é inspecionado, **Then** não há erros
   de hidratação nem erros não tratados.
4. **Given** a aplicação em execução, **When** o usuário acessa um endereço inexistente, **Then** é
   exibida uma página "não encontrada" compreensível com caminho de volta à página inicial.
5. **Given** uma falha inesperada em uma seção da interface, **When** o erro ocorre, **Then** é exibida
   uma mensagem compreensível, sem detalhes internos (stack traces, caminhos, versões), com opção de
   tentar novamente.

---

### User Story 3 — Validar a renderização tridimensional (Priority: P1) · US-003

Como desenvolvedor, quero visualizar e interagir com uma cena tridimensional simples para confirmar a
compatibilidade da stack gráfica.

**Why this priority**: a visualização 3D é o pilar central do produto; a compatibilidade da stack
gráfica precisa ser comprovada antes de qualquer engine de plantas.

**Independent Test**: em um navegador compatível com aceleração gráfica, abrir a página de diagnóstico,
rotacionar e aproximar a câmera, alterar a cor do objeto e restaurar a configuração inicial,
registrando evidência visual (captura de tela ou gravação).

**Acceptance Scenarios**:

1. **Given** um navegador compatível, **When** a página de diagnóstico carrega, **Then** a cena exibe
   um plano de chão, ao menos um objeto geométrico simples em cor sólida, fundo neutro e iluminação
   que torna o volume do objeto perceptível.
2. **Given** a cena exibida, **When** o usuário arrasta com o ponteiro, **Then** a câmera orbita em
   torno do objeto.
3. **Given** a cena exibida, **When** o usuário usa a roda do mouse ou gesto de pinça, **Then** a câmera
   se aproxima ou se afasta dentro de limites que mantêm o objeto enquadrável.
4. **Given** a cena exibida, **When** o usuário escolhe outra cor em um controle convencional (fora do
   canvas), **Then** a cor do objeto muda de forma perceptivelmente imediata.
5. **Given** câmera e cor alteradas, **When** o usuário aciona "Restaurar configuração inicial",
   **Then** a cor e o enquadramento da câmera retornam aos valores iniciais.
6. **Given** a cena exibida, **When** o usuário redimensiona a janela, **Then** a cena se ajusta sem
   distorção de proporção.

---

### User Story 4 — Validar estado e schemas (Priority: P1) · US-004

Como desenvolvedor, quero confirmar que o gerenciamento de estado e a validação de dados funcionam
corretamente para estabelecer uma base confiável para o futuro editor.

**Why this priority**: estado e validação são as bases sobre as quais o modelo de domínio e o editor
serão construídos; precisam de padrão estabelecido e testado.

**Independent Test**: executar a suíte de testes unitários e confirmar que os cenários abaixo são
cobertos e aprovados, sem navegador e sem GPU.

**Acceptance Scenarios**:

1. **Given** o estado de diagnóstico em seus valores iniciais, **When** uma ação de alteração de cor é
   executada com valor válido, **Then** o estado reflete o novo valor.
2. **Given** o estado de diagnóstico alterado, **When** a ação de restauração é executada, **Then**
   todas as propriedades voltam aos valores iniciais.
3. **Given** a configuração de diagnóstico, **When** dados válidos são validados, **Then** são aceitos e
   resultam em um valor tipado.
4. **Given** a configuração de diagnóstico, **When** dados inválidos são validados (tipo errado, cor
   malformada, campo ausente, número não finito como `NaN` ou `Infinity`), **Then** são rejeitados com
   mensagem de erro compreensível que identifica o campo inválido.
5. **Given** uma tentativa de aplicar valor inválido ao estado, **When** a ação é executada, **Then** o
   estado permanece válido (o valor inválido é rejeitado, não armazenado).

---

### User Story 5 — Tratar incompatibilidade gráfica (Priority: P1) · US-005

Como usuário, quero receber uma mensagem compreensível quando meu dispositivo não suportar a
visualização tridimensional, para entender a limitação sem enfrentar uma tela quebrada.

**Why this priority**: o produto não promete compatibilidade universal; usuários em dispositivos
incompatíveis precisam de uma experiência digna, e a falha 3D não pode derrubar a interface.

**Independent Test**: abrir a página de diagnóstico em um ambiente com suporte gráfico desabilitado ou
simulado como indisponível e verificar a alternativa visual e o funcionamento da interface convencional.

**Acceptance Scenarios**:

1. **Given** um navegador sem suporte gráfico 3D, **When** a página de diagnóstico carrega, **Then** no
   lugar da cena é exibida uma alternativa visual com mensagem compreensível em pt-BR, e o restante da
   página permanece utilizável.
2. **Given** falha na criação do contexto gráfico, **When** a cena tenta inicializar, **Then** a mesma
   alternativa visual é exibida, sem erro não tratado.
3. **Given** a cena em funcionamento, **When** o contexto gráfico é perdido, **Then** o usuário é
   informado e a cena é recuperada quando o contexto for restaurado, ou permanece a alternativa visual
   caso não seja.
4. **Given** qualquer uma das falhas acima, **When** a mensagem é exibida, **Then** ela não expõe
   detalhes internos (nomes de bibliotecas, stack traces, informações do driver gráfico).

---

### User Story 6 — Verificar qualidade automaticamente (Priority: P1) · US-006

Como desenvolvedor, quero executar verificações automatizadas de qualidade para identificar problemas
antes de integrar alterações ao projeto.

**Why this priority**: as Quality Gates da Constitution só são aplicáveis se as verificações existirem,
forem reproduzíveis e rodarem automaticamente a cada alteração.

**Independent Test**: executar localmente cada comando de verificação documentado; introduzir
propositalmente uma violação (formatação, lint, tipo, teste) e confirmar que o comando correspondente
falha; abrir uma alteração no repositório remoto e confirmar que a integração contínua executa as
mesmas verificações.

**Acceptance Scenarios**:

1. **Given** o repositório limpo, **When** o desenvolvedor executa formatação (verificação), lint,
   typecheck, testes unitários, build e testes end-to-end, **Then** todos concluem com sucesso e sem
   avisos.
2. **Given** uma violação introduzida, **When** a verificação correspondente é executada, **Then** ela
   falha com saída que indica o problema e o local.
3. **Given** um push ou pull request, **When** a integração contínua executa, **Then** todas as
   verificações definidas rodam e qualquer falha marca a verificação como reprovada.

---

### User Story 7 — Estabelecer uma fundação segura (Priority: P1) · US-007

Como responsável pelo produto, quero que a fundação possua controles de segurança proporcionais aos
riscos atuais, para reduzir vulnerabilidades durante a evolução do sistema.

**Why this priority**: Security by Design é princípio não negociável; controles ausentes na fundação
tendem a não ser adicionados depois.

**Independent Test**: inspecionar as respostas da aplicação em modo de produção (cabeçalhos), executar
as verificações de dependências e de exposição de segredos, e revisar a documentação de segurança.

**Acceptance Scenarios**:

1. **Given** a aplicação em modo de produção, **When** qualquer página é requisitada, **Then** a
   resposta contém os cabeçalhos de segurança definidos, e a cena 3D funciona sob essa política.
2. **Given** o repositório, **When** a verificação automatizada de segredos é executada, **Then** nenhuma
   credencial real é encontrada.
3. **Given** as dependências instaladas, **When** a verificação de vulnerabilidades é executada,
   **Then** não há vulnerabilidades críticas ou altas aplicáveis sem exceção documentada.
4. **Given** a documentação de segurança, **When** revisada, **Then** ela descreve superfície de
   ataque, fronteiras de confiança, controles implementados e não aplicáveis, riscos conhecidos e
   futuros, e o procedimento de reporte de vulnerabilidades.

---

### Edge Cases

| #     | Situação                                                                  | Comportamento esperado                                                                                                                                                                                                                 |
| ----- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EC-01 | Instalação com versão incompatível do runtime                             | Falha cedo com mensagem indicando a versão suportada.                                                                                                                                                                                  |
| EC-02 | Instalação com versão incompatível do gerenciador de pacotes              | Falha cedo ou orientação explícita para usar a versão fixada no projeto.                                                                                                                                                               |
| EC-03 | Dependências incompatíveis entre si (ex.: versões de React e da stack 3D) | Detectado no planejamento por matriz de compatibilidade; na instalação, conflitos de dependências pares não são silenciados.                                                                                                           |
| EC-04 | Ausência de suporte gráfico 3D                                            | Alternativa visual + mensagem; interface convencional funcional (US-005).                                                                                                                                                              |
| EC-05 | Falha na criação do contexto gráfico                                      | Idem EC-04, sem erro não tratado.                                                                                                                                                                                                      |
| EC-06 | Perda do contexto gráfico durante o uso                                   | Usuário informado; recuperação quando restaurado; caso contrário, alternativa visual.                                                                                                                                                  |
| EC-07 | Redimensionamento da janela                                               | Cena se ajusta sem distorção; controles continuam acessíveis.                                                                                                                                                                          |
| EC-08 | Navegação entre páginas (ida e volta à página da cena)                    | Cena desmonta liberando recursos gráficos e remonta corretamente; sem acúmulo de memória perceptível após navegações repetidas.                                                                                                        |
| EC-09 | Desmontagem do canvas                                                     | Geometrias, materiais e contexto liberados; nenhum listener ou loop residual.                                                                                                                                                          |
| EC-10 | Valor inválido aplicado ao estado de diagnóstico                          | Rejeitado pela validação; estado permanece válido (US-004).                                                                                                                                                                            |
| EC-11 | Configuração de ambiente ausente                                          | Aplicação executa com padrões seguros ou falha com mensagem clara indicando a variável; nunca expõe valores.                                                                                                                           |
| EC-12 | Falha de build                                                            | Comando retorna código de erro; CI reprova a verificação.                                                                                                                                                                              |
| EC-13 | Falha de testes                                                           | Comando retorna código de erro; CI reprova; testes não são desabilitados para aprovação.                                                                                                                                               |
| EC-14 | Vulnerabilidade identificada em dependência                               | Crítica/alta aplicável: bloqueia disponibilização pública até correção ou exceção documentada (justificativa, impacto, tratamento).                                                                                                    |
| EC-15 | Restrições gráficas em CI (sem GPU / headless)                            | Testes E2E que dependem de renderização real são separados ou adaptados; a validação gráfica real é comprovada por evidência complementar em navegador compatível; presença de canvas no DOM não é tratada como prova de renderização. |
| EC-16 | Usuário com preferência por movimento reduzido                            | Nenhuma animação automática não solicitada na cena ou na interface.                                                                                                                                                                    |
| EC-17 | Navegação somente por teclado                                             | Todos os controles convencionais (cor, restaurar, alternar visibilidade) são operáveis e têm foco visível.                                                                                                                             |

## Requirements _(mandatory)_

Convenção: **DEVE** = obrigatório nesta spec; **DEVERIA** = recomendação forte (desvio justificado no
plano). Identificadores: `FR` (funcional), `SEC` (segurança/privacidade), `NFR` (não funcional).

### Functional Requirements

**Ambiente e reprodutibilidade**

- **FR-001**: O projeto DEVE declarar as versões suportadas do runtime e do gerenciador de pacotes, e
  a instalação DEVE sinalizar incompatibilidade de versão de forma explícita (EC-01, EC-02).
- **FR-002**: O lockfile de dependências DEVE ser versionado, e a instalação em CI DEVE ser
  reproduzível, falhando se o lockfile estiver desatualizado em relação aos manifestos.
- **FR-003**: Executar a aplicação localmente NÃO DEVE exigir banco de dados, contêineres, serviços
  externos, credenciais reais ou instalações globais além dos pré-requisitos documentados.
- **FR-004**: Dependências duplicadas ou sem responsabilidade concreta nesta spec NÃO DEVEM ser
  adicionadas; cada dependência direta adicionada DEVE ter justificativa registrada no plano.

**Monorepo e tarefas padronizadas**

- **FR-010**: O repositório DEVE ser um monorepo com uma única aplicação web em `apps/web`.
- **FR-011**: Pacotes compartilhados SÓ PODEM existir quando tiverem responsabilidade concreta nesta
  spec (ex.: configurações compartilhadas de tipagem e lint). NÃO DEVEM ser criados pacotes ou
  diretórios vazios para funcionalidades futuras.
- **FR-012**: Artefatos do template inicial que não tenham responsabilidade concreta nesta spec DEVEM
  ser removidos ou justificados no plano (ver "Conformidade com a Constitution", item C-3).
- **FR-013**: O repositório DEVE disponibilizar, a partir da raiz, comandos padronizados para:
  desenvolvimento local, build, lint, typecheck, formatação, verificação de formatação, testes
  unitários e testes end-to-end.
- **FR-014**: As tarefas DEVEM ter dependências e cache coerentes: tarefas contínuas (desenvolvimento)
  NÃO DEVEM usar cache; variáveis de ambiente que influenciem o build DEVEM fazer parte da
  configuração das tarefas; nenhum segredo DEVE ser gravado em cache; cache remoto NÃO DEVE ser
  configurado nesta etapa.
- **FR-015**: A estrutura DEVE permitir incorporar futuramente backend, domínio geométrico, engine de
  plantas, renderização, objetos paramétricos, materiais, orçamento, schemas compartilhados e IA sem
  reestruturação significativa — sem implementá-los nem criar placeholders para eles.

**Aplicação web**

- **FR-020**: A aplicação web DEVE possuir layout raiz, metadados (título e descrição), idioma do
  documento `pt-BR`, estilos globais, fontes configuradas e carregadas sem dependência de rede externa
  em tempo de execução.
- **FR-021**: A página inicial DEVE ser a página de diagnóstico da fundação, contendo a cena 3D e os
  controles convencionais de diagnóstico.
- **FR-022**: A aplicação DEVE possuir página "não encontrada" e tratamento de erros em nível de rota e
  global, exibindo mensagens compreensíveis em pt-BR sem detalhes internos.
- **FR-023**: Componentes DEVERIAM ser renderizados no servidor por padrão; somente partes que dependam
  de recursos exclusivos do navegador (gráficos 3D, eventos, estado interativo) DEVEM executar no
  cliente, isoladas em fronteiras explícitas.
- **FR-024**: A aplicação NÃO DEVE apresentar erros de hidratação, incluindo os causados por
  dependências exclusivas do navegador.
- **FR-025**: A aplicação web NÃO DEVE implementar lógica de domínio ou backend de negócio em rotas de
  API, manipuladores de rota ou ações de servidor do framework web (Constitution, "Backend
  exclusivamente NestJS").

**Fundação do design system**

- **FR-030**: A aplicação DEVE definir tokens semânticos de cor para: background, foreground, primary,
  secondary, muted, accent, border, input, ring, destructive, success e warning — cada um com par de
  primeiro plano quando aplicável.
- **FR-031**: A aplicação DEVE estabelecer convenções documentadas para tipografia, espaçamento,
  bordas, raios, sombras, estados de interação (hover, ativo, desabilitado), foco e contraste.
- **FR-032**: A identidade visual inicial DEVE ser a do **design Reforma3D no Figma** (protótipo
  "Planejamento Residencial 3D"): paleta, fonte, raios e sombras, apenas em tema claro. O design entra
  **somente como tokens** (variáveis CSS do tema shadcn/ui), e os componentes vêm da CLI do shadcn/ui.
  Uma mudança futura de design DEVE ser feita substituindo tokens, sem reescrever componentes. As
  telas do protótipo (landing, wizard de importação, editor) estão fora do escopo desta spec.
- **FR-035**: Quando um valor do design reprovar no FR-034, DEVE ser aplicado o menor ajuste que
  atenda ao WCAG 2.2 AA, com o valor original e o ajustado registrados lado a lado na documentação do
  design system. A acessibilidade prevalece sobre a fidelidade ao design (Constitution, Princípio VII).
- **FR-036**: As referências do design ficam em `docs/design/`: capturas de tela do protótipo em
  `docs/design/references/` e os tokens extraídos do export do Figma (`docs/design/figma-tokens.css`). Tudo vem acompanhado
  de registro de procedência (arquivo de origem, data, o que foi extraído). As capturas são
  **referência de direção visual**, não especificação exata: as telas reais são definidas pelas specs
  de cada funcionalidade e PODEM divergir delas. Os tokens extraídos, sim, são normativos. Código de
  aplicação gerado pela ferramenta de design NÃO DEVE ser versionado nem executado.
- **FR-033**: Somente os componentes de interface necessários para a página de diagnóstico DEVEM ser
  adicionados.
- **FR-034**: Superfícies convencionais DEVEM buscar WCAG 2.2 AA: contraste mínimo de 4.5:1 para texto
  normal e 3:1 para texto grande e componentes de interface/indicadores de foco; foco visível; labels
  acessíveis; operação por teclado; nenhuma informação transmitida apenas por cor; respeito à
  preferência de movimento reduzido.

**Estado de diagnóstico**

- **FR-040**: A aplicação DEVE manter um estado de diagnóstico temporário com, no mínimo: cor do objeto,
  visibilidade do objeto e um indicador de estado de interação, com ações para alterar cada
  propriedade e para restaurar todas aos valores iniciais.
- **FR-041**: Alterações do estado de diagnóstico DEVEM ser validadas antes de aplicadas; valores
  inválidos DEVEM ser rejeitados sem corromper o estado (EC-10).
- **FR-042**: O estado de diagnóstico DEVE ser explicitamente identificado como temporário e de
  diagnóstico, NÃO DEVE ser persistido e NÃO DEVE ser usado como base ou contrato do futuro modelo de
  domínio.
- **FR-043**: A organização do estado DEVE permitir separar futuramente estado persistente do projeto,
  estado de interface e estado de renderização/câmera; movimentos de câmera NÃO DEVEM provocar
  re-renderização da interface convencional.
- **FR-044**: NÃO DEVEM ser implementados: store de projetos, store de geometria, histórico, undo/redo,
  persistência, estado de orçamento ou de autenticação.

**Validação de dados**

- **FR-050**: A aplicação DEVE possuir um schema de validação em tempo de execução para a configuração
  de diagnóstico, do qual o tipo estático correspondente é derivado (sem duplicação manual de tipos).
- **FR-051**: A validação DEVE aceitar dados válidos, rejeitar dados inválidos (incluindo números não
  finitos — `NaN`, `Infinity` — e cores malformadas) e produzir mensagens de erro compreensíveis que
  identifiquem o campo.
- **FR-052**: O schema de diagnóstico NÃO DEVE ser apresentado nem reutilizado como contrato de domínio
  (plantas, geometria residencial).

**Cena de diagnóstico 3D**

- **FR-060**: A cena DEVE conter: plano de chão, ao menos um objeto geométrico simples gerado
  proceduralmente, iluminação ambiente, iluminação direcional, câmera, controles orbitais, cores sólidas
  e fundo neutro.
- **FR-061**: O usuário DEVE poder orbitar a câmera ao redor do objeto e aproximar/afastar dentro de
  limites mínimo e máximo que impeçam perder o objeto de vista ou atravessá-lo.
- **FR-062**: O usuário DEVE poder alterar a cor do objeto por um controle convencional fora do canvas,
  operável por teclado e com label acessível.
- **FR-063**: O usuário DEVE poder restaurar a configuração inicial (cor, visibilidade e enquadramento
  da câmera) por um controle convencional.
- **FR-064**: A cena NÃO DEVE usar modelos 3D externos (GLTF/GLB), texturas externas, recursos gráficos
  remotos ou IA, e NÃO DEVE representar paredes, portas, janelas, móveis ou ambientes residenciais.
- **FR-065**: As informações e controles da cena (cor atual, visibilidade, restaurar) DEVEM existir
  também fora do canvas, em interface convencional acessível (Constitution, Princípio VII).

**Compatibilidade gráfica**

- **FR-070**: A aplicação DEVE detectar indisponibilidade de suporte gráfico 3D antes ou durante a
  inicialização da cena e exibir alternativa visual com mensagem compreensível em pt-BR (EC-04).
- **FR-071**: Falhas na inicialização da cena DEVEM ser contidas na área da cena, sem impedir o
  carregamento ou o uso da interface convencional (EC-05).
- **FR-072**: A perda de contexto gráfico DEVE ser tratada: informar o usuário e tentar recuperação
  quando o contexto for restaurado (EC-06).
- **FR-073**: Os navegadores e versões suportados DEVEM ser definidos no planejamento e documentados; a
  documentação NÃO DEVE prometer compatibilidade universal.

**Desempenho inicial**

- **FR-080**: A cena DEVERIA renderizar sob demanda, sem laço de renderização contínuo enquanto estática
  (Constitution, "Renderização e desempenho"); caso não seja viável, a justificativa DEVE ser
  registrada no plano.
- **FR-081**: Recursos gráficos (geometrias, materiais, contexto) DEVEM ser liberados na desmontagem da
  cena; navegações repetidas NÃO DEVEM acumular memória gráfica (EC-08, EC-09).
- **FR-082**: O código da cena 3D DEVERIA ser carregado apenas quando necessário, sem bloquear a
  exibição da interface convencional.
- **FR-083**: NÃO DEVEM ser implementados LOD, instancing, Web Workers ou otimizações avançadas.

**Qualidade de código**

- **FR-090**: A tipagem DEVE estar em modo estrito em todos os pacotes; `any` NÃO DEVE ser usado sem
  justificativa no código.
- **FR-091**: Lint e formatação DEVEM estar configurados sem conflito entre si, aplicados a todo o
  monorepo, com zero avisos tolerados; a verificação de formatação DEVE ser executável sem alterar
  arquivos.
- **FR-092**: DEVEM ser detectados automaticamente: imports não utilizados, código morto óbvio e
  supressões de regra sem justificativa. Dependências circulares DEVEM ser evitadas.
- **FR-093**: DEVEM ser documentadas convenções de: organização de arquivos, nomenclatura, imports,
  componentes, funções, tipos, tratamento de erros e responsabilidades de módulos.
- **FR-094**: Verificações de qualidade NÃO DEVEM ser desabilitadas ou enfraquecidas para obter
  aprovação.

**Testes**

- **FR-100**: DEVE existir suíte de testes unitários, executável sem navegador, sem GPU e sem serviços
  externos, cobrindo: funcionamento do ambiente de testes; aceitação e rejeição do schema de
  diagnóstico (incluindo números não finitos); alteração do estado de diagnóstico; restauração do
  estado inicial; ao menos uma lógica determinística mínima.
- **FR-101**: DEVE existir suíte de testes end-to-end cobrindo: carregamento da aplicação; exibição da
  página de diagnóstico; funcionamento dos controles convencionais; alteração da propriedade de
  diagnóstico; restauração do estado inicial; página "não encontrada"/tratamento de erro; e
  comportamento sem suporte gráfico, simulado.
- **FR-102**: Testes end-to-end NÃO DEVEM considerar a renderização 3D validada apenas pela presença de
  um canvas no DOM. A validação gráfica real DEVE ter evidência complementar (captura/gravação) em
  navegador compatível, anexada à validação da entrega.
- **FR-103**: Os testes DEVEM ser reproduzíveis (resultados iguais em execuções repetidas) e NÃO DEVEM
  testar detalhes internos de bibliotecas de terceiros.

**Integração contínua**

- **FR-110**: DEVE existir pipeline de integração contínua disparado em push para a branch principal e
  em pull requests, executando: instalação reproduzível, verificação de formatação, lint, typecheck,
  testes unitários, build, testes end-to-end aplicáveis e as verificações de segurança definidas em
  SEC-030 a SEC-033.
- **FR-111**: Qualquer falha DEVE reprovar a verificação correspondente.
- **FR-112**: A integração contínua NÃO DEVE realizar deploy, publicar imagens, provisionar
  infraestrutura ou configurar servidores externos.

**Documentação**

- **FR-120**: O README DEVE conter: visão geral do Reforma3D, objetivo da fundação, stack, requisitos de
  ambiente, instalação, execução local, comandos disponíveis, execução de testes, verificações de
  qualidade, estrutura do monorepo, convenções de contribuição (incluindo Conventional Commits e fluxo
  Spec Kit), limitações conhecidas e orientações básicas de segurança.
- **FR-121**: A documentação DEVE permitir que outro desenvolvedor execute o projeto sem informações
  externas não documentadas.
- **FR-122**: DEVE existir documentação arquitetural inicial descrevendo a organização do monorepo, as
  fronteiras cliente/servidor e o lugar da cena de diagnóstico.
- **FR-123**: ADRs DEVEM ser avaliados para: organização do monorepo, fronteiras de execução
  cliente/servidor, integração da stack 3D e estratégia inicial de segurança. Só DEVEM ser criados
  ADRs para decisões relevantes não estabelecidas pela Constitution.
- **FR-124**: Resultados das verificações (comandos executados e saídas) e a evidência da cena de
  diagnóstico DEVEM ser registrados como parte da validação da entrega.

### Security & Privacy Requirements

> A Constitution (Princípio V) exige que cada spec registre seus controles. Referências: OWASP Top 10,
> OWASP ASVS, OWASP API Security Top 10, OWASP Top 10 for LLM Applications e OWASP Cheat Sheet Series,
> nas versões vigentes identificadas no planejamento. Controles são proporcionais: hoje a superfície é
> uma aplicação web estática/interativa, sem entrada de dados externos persistidos, sem API, sem IA,
> sem autenticação e sem uploads.

**Cabeçalhos de segurança**

- **SEC-001**: As respostas da aplicação em produção DEVEM incluir: Content Security Policy restritiva,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy` restritiva, `Permissions-Policy` desabilitando
  recursos não usados (ex.: câmera, microfone, geolocalização) e proteção contra clickjacking via
  `frame-ancestors`.
- **SEC-002**: `Strict-Transport-Security` DEVE ser definido para ambientes HTTPS de produção e NÃO
  DEVE ser aplicado ao desenvolvimento local em HTTP.
- **SEC-003**: A CSP DEVE ser compatível com o framework web e com a renderização 3D, sem
  `unsafe-eval` em produção e sem origens curinga; qualquer relaxamento necessário (inclusive
  diferenças entre desenvolvimento e produção) DEVE ser registrado como exceção com justificativa,
  escopo e data de revisão.
- **SEC-004**: Os cabeçalhos DEVEM ser verificados por teste automatizado.

**Entradas e saídas**

- **SEC-010**: Toda entrada externa à aplicação (parâmetros de URL, valores de controles, variáveis de
  ambiente) DEVE ser validada antes do uso.
- **SEC-011**: A aplicação NÃO DEVE renderizar HTML arbitrário, NÃO DEVE usar `eval` ou execução
  dinâmica de código, e NÃO DEVE usar injeção direta de HTML sem necessidade comprovada, avaliação de
  segurança e justificativa documentada.
- **SEC-012**: Mensagens de erro exibidas ao usuário NÃO DEVEM expor stack traces, caminhos, versões ou
  configuração interna.

**Segredos e variáveis de ambiente**

- **SEC-020**: DEVE existir arquivo de exemplo de variáveis de ambiente sem valores sensíveis, e o
  controle de versão DEVE ignorar arquivos de ambiente locais.
- **SEC-021**: A documentação DEVE diferenciar variáveis públicas e privadas e alertar que variáveis
  com prefixo público (`NEXT_PUBLIC_`) são embutidas no código enviado ao navegador.
- **SEC-022**: NÃO DEVEM existir credenciais no código-fonte, em testes, em logs ou em caches de build.
  Nenhuma chave de provedor de IA DEVE ser criada nesta etapa.
- **SEC-023**: DEVE existir verificação automatizada de exposição de segredos no repositório
  (Constitution, Princípio V — "Segredos"), executada na CI.

**Cadeia de suprimentos**

- **SEC-030**: A CI DEVE executar análise de vulnerabilidades de dependências diretas e transitivas;
  vulnerabilidades críticas ou altas aplicáveis DEVEM reprovar a verificação, salvo exceção documentada
  com justificativa, avaliação de impacto e estratégia de tratamento.
- **SEC-031**: A compatibilidade de licenças das dependências DEVE ser avaliada e registrada; licenças
  incompatíveis com o uso comercial do produto DEVEM ser sinalizadas.
- **SEC-032**: A integridade do lockfile DEVE ser verificada na CI (FR-002).
- **SEC-033**: Dependências diretas DEVEM ser avaliadas quanto a manutenção ativa; dependências
  abandonadas NÃO DEVEM ser adotadas sem justificativa.

**Integração contínua**

- **SEC-040**: Workflows DEVEM declarar permissões explícitas e mínimas (somente leitura por padrão).
- **SEC-041**: Código de pull requests de origem não confiável NÃO DEVE ser executado com acesso a
  segredos ou permissões privilegiadas.
- **SEC-042**: Ações externas DEVEM ser de origem confiável; a fixação por referência imutável DEVE ser
  avaliada e a decisão registrada.
- **SEC-043**: Validação e deploy DEVEM ser separados; deploy automático NÃO DEVE existir nesta etapa.

**Privacidade**

- **SEC-050**: A aplicação NÃO DEVE coletar dados pessoais, usar analytics, cookies de rastreamento ou
  transmitir dados a serviços externos nesta etapa; em tempo de execução, o navegador NÃO DEVE fazer
  requisições a origens de terceiros.

**Documentação de segurança**

- **SEC-060**: DEVE existir documentação de segurança contendo: superfície de ataque atual, fronteiras
  de confiança, controles implementados, controles não aplicáveis (com motivo), riscos conhecidos,
  estratégia de gestão de dependências, estratégia de gestão de segredos, exceções registradas e
  procedimento para reportar vulnerabilidades por canal privado.
- **SEC-061**: A documentação DEVE registrar como riscos futuros (sem implementar controles): upload de
  plantas, processamento de imagens, IA, persistência remota, autenticação, autorização e pagamentos,
  indicando que cada um exigirá threat modeling próprio.
- **SEC-062**: A documentação NÃO DEVE declarar conformidade integral com OWASP ou LGPD.

### Non-Functional Requirements

- **NFR-001 (Manutenibilidade)**: Estrutura compreensível e extensível, sem abstrações sem uso
  concreto; cada pacote e diretório criado tem responsabilidade descrita.
- **NFR-002 (Reprodutibilidade)**: Instalação e verificações produzem os mesmos resultados em ambientes
  suportados (local e CI).
- **NFR-003 (Compatibilidade)**: Funciona nas versões de navegadores definidas no plano, desde que com
  suporte gráfico adequado; demais ambientes recebem a alternativa visual.
- **NFR-004 (Acessibilidade)**: Conforme FR-034 nas superfícies convencionais; limitações de
  acessibilidade da cena 3D identificadas e documentadas.
- **NFR-005 (Desempenho)**: A cena não consome recursos gráficos desproporcionais à sua complexidade
  e a interface convencional permanece responsiva durante a interação com a cena.
- **NFR-006 (Privacidade)**: Conforme SEC-050.
- **NFR-007 (Desktop-first)**: Prioriza desktop/notebook; em telas pequenas, a página de diagnóstico
  permanece legível e utilizável, sem exigência de otimização móvel.

### Restrições Tecnológicas Impostas

Impostas pela Constitution ("Stack oficial") e pela solicitação; não são decisões desta spec. Versões
exatas, configuração e organização interna são definidas no plano, priorizando versões estáveis,
compatíveis, mantidas e oficialmente suportadas. Versões experimentais exigem justificativa e
aprovação explícita.

| Área          | Tecnologias                                                                         |
| ------------- | ----------------------------------------------------------------------------------- |
| Monorepo      | Turborepo, pnpm workspaces, TypeScript (modo estrito), Git, GitHub, GitHub Spec Kit |
| Aplicação web | Next.js (App Router), React, Tailwind CSS, shadcn/ui, Lucide Icons, Zustand, Zod    |
| 3D            | Three.js, React Three Fiber, Drei (geometria procedural)                            |
| Qualidade     | ESLint, Prettier                                                                    |
| Testes        | Vitest (unitários), Playwright (end-to-end)                                         |
| CI            | GitHub Actions                                                                      |

### Decisões Delegadas ao Planejamento

Obrigatórias de decidir em `/speckit-plan` (não são escolhas desta spec):

- **D-01**: Versões exatas e matriz de compatibilidade entre framework web, React e stack 3D; versões
  suportadas de runtime e gerenciador de pacotes (incluindo reavaliar as versões já presentes no
  template — ver C-4).
- **D-02**: Mecanismo de bloqueio de versões incompatíveis de runtime/gerenciador (FR-001).
- **D-03**: Organização interna de `apps/web` e dos pacotes de configuração; destino de `packages/ui`
  e `apps/docs` do template (C-3).
- **D-04**: Estratégia de CSP (nonce, hash ou estática) e diferenças desenvolvimento/produção (SEC-003).
- **D-05**: Ferramentas de varredura de vulnerabilidades, licenças e segredos (SEC-023, SEC-030,
  SEC-031); política de fixação de ações da CI (SEC-042).
- **D-06**: Lista de navegadores/versões suportados e estratégia de testes gráficos em CI headless
  (FR-073, FR-102, EC-15).
- **D-07**: Mapeamento dos valores do design exportado do Figma para os tokens do shadcn/ui, ajustes de
  contraste (FR-035), fonte, escalas e paleta da cena de diagnóstico (FR-030 a FR-036).
- **D-08**: Estratégia de renderização sob demanda e de carregamento sob demanda da cena (FR-080,
  FR-082).
- **D-09**: Quais ADRs efetivamente criar (FR-123).

### Conformidade com a Constitution e Inconsistências Identificadas

- **C-1 — Unidade canônica interna.** A Constitution 1.0.0 previa, num TODO da ratificação, decidir a
  unidade canônica por ADR "no primeiro plano técnico". Esta spec é o primeiro plano técnico, mas
  exclui domínio geométrico e medidas.
  **Decisão (2026-12-11, responsável pelo produto):** a ADR é adiada para a primeira spec que
  introduza medidas (geometria ou plantas), em respeito ao Princípio I (YAGNI).
  **Resolvida** pela emenda **Constitution 1.0.1** (Princípio III): a ADR é exigida na primeira
  especificação que introduza medidas de domínio. Não há mais divergência. Nenhum código desta spec
  DEVE assumir uma unidade de medida de domínio.
- **C-2 — Template de spec sem seção de segurança.** Tratado conforme a Constitution: controles
  registrados em "Security & Privacy Requirements" e "Edge Cases".
- **C-3 — Estrutura herdada do template.** A Constitution manda tratar `apps/docs`,
  `packages/eslint-config` e `packages/typescript-config` "no plano da Fundação". A solicitação exige
  uma única aplicação (`apps/web`) e proíbe pacotes sem responsabilidade. Entendimento adotado:
  `apps/docs` não tem responsabilidade e deve ser removida; os pacotes de configuração podem permanecer
  se justificados; `packages/ui` (não citado na Constitution) deve ser avaliado no plano (FR-012, D-03).
- **C-4 — Versões já fixadas no template.** O repositório já fixa versões de runtime, gerenciador de
  pacotes, TypeScript e framework web. A solicitação proíbe versões experimentais sem aprovação; o
  plano DEVE confirmar a estabilidade e o suporte oficial de cada uma ou propor alteração (D-01).
- **C-5 — Ferramenta de design.** A Constitution 1.0.0 deixava em aberto, num TODO, a escolha entre
  Figma e Stitch.
  **Decisão (2026-12-11, responsável pelo produto):** a ferramenta é o **Figma**. O design Reforma3D
  (protótipo no Figma Make) é a identidade visual inicial, aplicada só como tokens (FR-032, FR-036).
  **Resolvida** pela emenda **Constitution 1.0.1** (Princípio VII), que adota o Figma como
  ferramenta de design.
- **C-6 — Prioridades.** O template pede histórias priorizadas e independentes; a solicitação define
  todas como P1. Mantido P1 em todas, pois a fundação só é estável com todas atendidas (Princípio I);
  a independência é preservada no teste de cada história.

### Fora do Escopo

Engine geométrica residencial; modelo definitivo de plantas; editor 2D; construção de residências;
paredes, portas, janelas, pisos residenciais; mobília paramétrica; cortinas; detecção de colisões;
validação dimensional residencial; cálculo de áreas e materiais; orçamento; importação de plantas;
upload de arquivos; IA; OpenCV; NestJS; PostgreSQL; Redis; BullMQ; S3; MinIO; IndexedDB; autenticação;
autorização; pagamentos; assinaturas; marketplace; catálogo comercial; GLTF/GLB; landing page
comercial; dashboard definitivo; layout definitivo do editor; tema escuro; Docker; deploy;
infraestrutura de produção; cache remoto de build.

### Key Entities

- **Estado de Diagnóstico da Cena**: estado temporário, não persistido, usado apenas para provar a
  integração. Atributos: cor do objeto (cor válida), visibilidade do objeto (sim/não), estado de
  interação (ex.: ocioso/interagindo). Possui valores iniciais conhecidos e ações de alteração e
  restauração. Não é entidade de domínio.
- **Configuração de Diagnóstico**: estrutura validada em tempo de execução que define os valores
  iniciais e aceitáveis do estado de diagnóstico (ex.: cor inicial, limites de aproximação da câmera,
  números finitos). Fonte do tipo estático correspondente.
- **Variável de Ambiente**: configuração externa classificada como pública (exposta ao navegador) ou
  privada (somente servidor/build), documentada no arquivo de exemplo, nunca com valores reais.
- **Exceção de Segurança**: registro de um relaxamento de controle ou vulnerabilidade aceita
  temporariamente, com justificativa, impacto, escopo, estratégia de tratamento e data de revisão.
- **Registro de Decisão Arquitetural (ADR)**: documento em `docs/adr/` com identificador, título,
  status, contexto, problema, alternativas, decisão, justificativa, consequências e riscos.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Um desenvolvedor que nunca viu o projeto, com apenas os pré-requisitos documentados, vai do
  clone à aplicação aberta no navegador seguindo somente o README, em até 15 minutos (excluído o tempo
  de download), sem pedir ajuda.
- **SC-002**: Duas instalações limpas consecutivas (local e CI) produzem a mesma resolução de
  dependências, com zero alterações no lockfile.
- **SC-003**: 100% das verificações (formatação, lint, typecheck, testes unitários, build, testes
  end-to-end aplicáveis, segurança) passam localmente e na CI, com zero avisos tolerados, e cada uma
  possui registro real de execução.
- **SC-004**: Para cada verificação, uma violação introduzida propositalmente faz a verificação falhar
  (6 de 6 categorias comprovadas: formatação, lint, tipo, teste unitário, build, teste end-to-end).
- **SC-005**: Em navegador compatível, o usuário consegue orbitar, aproximar/afastar, alterar a cor e
  restaurar a configuração inicial na primeira tentativa, com a mudança de cor percebida como
  imediata (sem atraso perceptível), comprovado por evidência visual.
- **SC-006**: Após "Restaurar configuração inicial", 100% das propriedades de diagnóstico e o
  enquadramento da câmera voltam aos valores iniciais.
- **SC-007**: Em ambiente sem suporte gráfico 3D, 100% dos controles convencionais permanecem
  utilizáveis, a mensagem alternativa é exibida e não ocorre nenhum erro não tratado.
- **SC-008**: Zero erros de hidratação e zero erros não tratados no console durante os cenários
  end-to-end.
- **SC-009**: Zero violações automáticas de acessibilidade WCAG 2.2 AA nas superfícies convencionais da
  página de diagnóstico, e 100% dos controles convencionais operáveis apenas por teclado com foco
  visível.
- **SC-010**: Com a cena estática por 5 segundos, nenhum novo quadro é renderizado (ou a exceção está
  justificada no plano, conforme FR-080).
- **SC-011**: Após 10 navegações de ida e volta à página da cena, o uso de memória gráfica não cresce de
  forma contínua (recursos liberados a cada desmontagem).
- **SC-012**: Zero requisições de rede a origens de terceiros durante o uso da aplicação.
- **SC-013**: 100% das respostas de página em modo de produção contêm os cabeçalhos de segurança
  definidos, e a cena funciona sob essa política.
- **SC-014**: Zero segredos detectados pela varredura automatizada e zero vulnerabilidades críticas ou
  altas aplicáveis sem exceção documentada.
- **SC-015**: Nenhum item da lista "Fora do Escopo" está presente na entrega.

## Assumptions

- A página inicial (`/`) é a página de diagnóstico durante a fundação; será substituída por
  especificações futuras.
- A interface é somente em português do Brasil; internacionalização está fora do escopo.
- "Restaurar configuração inicial" restaura cor, visibilidade e enquadramento da câmera.
- O objeto geométrico de diagnóstico é uma forma primitiva (ex.: cubo de cantos suavizados), coerente
  com a estética Minimalist 3D.
- O desenvolvimento local ocorre em macOS, Linux ou Windows com as versões de runtime documentadas; o
  suporte específico a cada sistema é confirmado no plano.
- O repositório remoto é GitHub; a validação da CI só é considerada concluída após execução real no
  GitHub (Success Criteria, SC-003).
- O canal privado de reporte de vulnerabilidades usa o mecanismo de reporte privado do repositório,
  sem expor contatos pessoais na documentação.
- O time atual é de uma pessoa; a "revisão de código" exigida pela Constitution é atendida por
  auto-revisão assistida mais verificações automatizadas, até definição em contrário.
- A evidência da validação gráfica real (FR-102) pode ser manual (captura ou gravação em navegador
  compatível), dado que runners de CI geralmente não possuem GPU.
- `apps/docs` do template será removida (C-3), salvo decisão contrária no plano.
- O código do Figma Make foi exportado em 2026-12-11. Dele foram extraídos só os tokens, a fonte e o
  logo (recriado em SVG) para `docs/design/`. O app gerado fica fora do repositório.
- A fonte da interface é a Inter (pesos 400, 500, 600, 650 e 700), confirmada pelo export.
