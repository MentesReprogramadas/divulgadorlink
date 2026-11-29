# Execução SEO — 29/11/2026

Plano: auditoria de 29/11/2026 em `C:/VSCODE/divulgadorlinks/docs/relatorios/seo-2026-11-29/05-plano-execucao.md`. Pedido autoriza implementação, subagentes, validação, commit/push necessários e produção. Este registro será atualizado com resultados observados.

## Base e isolamento

- Clone de release isolado: `C:/VSCODE/temlink-seo-release-20261129`; alterações anteriores da raiz antiga preservadas.
- Base remota `0373d042bf71a7c2926f83a5c9b574b8b102c866` coincide com último deploy concluído da web e API em 07/11/2026 UTC, confirmado no Coolify.
- Nenhum novo deploy aparece entre 07/11 e a auditoria de 29/11 no topo do histórico dessas aplicações; isso não exclui mudanças de dados ou incidentes.
- Produção seguirá CI/CD existente, sem retirar gates de testes.

## Escopo e interfaces

| Lote | Responsabilidade | Dependência/conflito e decisão |
|---|---|---|
| Prévia pública | Fingerprint de conteúdo/mídia/moderação, compatibilidade legada conservadora e diagnóstico ADMIN | Moderação, idade e tenant continuam obrigatórios; não aprovar prévias obsoletas em massa |
| Perfis | Indexação de publicados com opt-in de descoberta, sitemap, canonical e hosts pessoais | Única canonical central; privados/rascunhos/restritos continuam excluídos; sitemap backend pertence a esse lote |
| Catálogo | Marca compacta, navegação SSR, redes/nichos/coleções/detalhes | Metadados continuam gerados pelo backend; não duplicar políticas no cliente |
| Integração | Gate de rede mista, dados editoriais, coleção WhatsApp/ofertas, validação e publicação | Root possui rotas @Catalog; aprovação e coleções passam pelo ADMIN, sem contornar autorização |

Ruling: manter filtros noindex e publicar somente coleções úteis com inventário real. Cobrir todas as redes e nichos significa aplicar infraestrutura consistente, não inventar conteúdo nem forçar páginas vazias ao índice.

Ruling: gate obrigatório corresponde à superfície realmente restrita. Catálogo genérico pode mostrar apenas conteúdo público sem diálogo bloqueante; selecionar nicho/rede restritos continua exigindo confirmação.

## Andamento

- Base de produção identificada; dependências instaladas via lockfiles sem atualização de versões.
- Três agentes implementadores com arquivos delimitados; revisão final independente será realizada.
- Sessão ADMIN solicitada para reparar dados editoriais pela ferramenta existente; código e testes continuam em paralelo.

## Verificações e publicação

Implementado: fingerprint v2 conservador; diagnóstico ADMIN localizado; perfis opt-in com projeção anônima/canonical central/sitemap; navegação HTML de redes e nichos; contexto de anúncios e coleções; guia WhatsApp; home compacta com marca e skeleton compartilhado; rede mista sem confirmação bloqueante para catálogo público.

Dados editoriais já publicados pelo ADMIN autorizado: descrição WhatsApp atualizada, coleção `/descobrir/ofertas-whatsapp` com quatro anúncios existentes e prévia pública do anúncio adulto selecionado restaurada. Sem idade, coleção/detalhe adulto permitem indexação mas não expõem convite ou conteúdo restrito. Após o deploy, regravar a aprovação no formato v2.

Verificações locais: lint e tipos nos dois pacotes; builds backend/frontend; testes focados dos três lotes; integrações PostgreSQL de perfis; 11 testes de proteções de deploy/lease; revisão independente de código e revisão real desktop/mobile em sessão isolada. Audit no limiar high/critical aprovado, com alertas moderados existentes.

A rodada completa frontend passou 1.100 testes e apresentou um timeout sob carga no financeiro; os três arquivos reexecutados passaram 12/12. Backend passou 1.110 testes na rodada ampla, com falhas de ambiente nas provas Pix (banco esperado em outra porta), teste estatístico lento e alterações concorrentes no arquivo sitemap; os casos foram isolados. A fixture estatística foi reduzida proporcionalmente, preservando os 200 resultados e todos os asserts, sem mudar analytics de produto; nove testes passaram. Provas Pix e sitemap/perfis passaram em nova execução com banco descartável correto. Não declarar uma rodada única integral verde a partir dessas execuções combinadas.

A primeira rodada E2E não iniciou os testes por navegador ausente; Chromium oficial instalado. Na segunda, navegador e fluxos funcionam, mas requisições Node para subdomínios `.localhost` falham no DNS do Windows. Regressão em andamento com resolução local restrita ao processo de teste; sem alterar DNS do sistema. O teste antigo que exigia gate na rede genérica foi reconciliado com o novo contrato.

Pendente: E2E final, CI do commit publicado, deploy, regravação v2 das prévias prioritárias e inspeção pública final. Produção só seguirá pelo pipeline existente quando todos os seus gates passarem.
