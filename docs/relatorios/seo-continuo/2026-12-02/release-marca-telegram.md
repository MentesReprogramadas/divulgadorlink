# Marca na home e descoberta do Telegram

Publicação autorizada pelo usuário em 02/12/2026, junto com o lote Telegram anteriormente mantido para revisão. Base: `0ab8e279a4b2d18bfa44cdb2baa82c9fad400b2f`. Checkout isolado existente; alterações da árvore original foram preservadas.

## Comportamento entregue

- Home canônica com título iniciado por Tem Link Aqui e `og:site_name` consistente.
- WebSite com variantes legítimas do nome, identificador estável e vínculo ao nó Organization. Organização com nome, URL, logo público e dois perfis oficiais confirmados.
- Seção Sobre o Tem Link Aqui ao final do catálogo, com links HTML acessíveis para Instagram e Facebook. Sem pixels, SDKs sociais ou embeds; o catálogo e o hero compacto permanecem.
- Instagram `https://www.instagram.com/temlinkaquii/` confirmado no navegador. A lista de links desse perfil aponta para o site e a página do Facebook. O Facebook redirecionou para `https://www.facebook.com/profile.php?id=61595382535740`, exibindo o nome da marca e link de volta ao site. Nenhum perfil, post ou conta externa foi editado.
- Identificação da organização e dos perfis restrita à origem canônica `https://temlinkaqui.com`; outros tenants e subdomínios não recebem essa associação. Canonical, robots, classificação adulta, paginação e filtros são preservados.
- Telegram com atalhos para coleções disponíveis antes dos anúncios, orientação para acesso a grupos/canais e guia público da coleção Telegram adulto +18 com caminhos para rede e nicho. Mantidas proteção de idade, aprovação editorial, convites, mídia e dados restritos.

## Verificação local

- Frontend: lint, tipos, build e 1.108 testes unitários aprovados. O lote inicial não alterou dependências; a correção de segurança necessária para publicar está descrita abaixo.
- Testes de navegador: suíte SEO desktop/mobile inclui caso HTTP real da home canônica com Host do domínio principal e contraprova de outro tenant. Conferência de título, `og:site_name`, JSON-LD, links oficiais e ausência de texto restrito; também navegação Telegram, teclado, head para robôs, sitemap, idade, paginação e autorização administrativa.
- Suíte SEO: 24/24 testes aprovados em desktop/mobile, sem falhas ou skips. Os detalhes de CI, implantação e inspeção visual em produção serão registrados na evidência local de publicação.
- Atualização incremental Graphify local: 17 arquivos reprocessados, 1.833 reutilizados, 9.268 nós/33.590 relações; sem LLM/API externa ou clustering. CSS e capturas não são comprovados pelo grafo.
- Build mantém avisos preexistentes de autoprefixer, workspace e configuração ESLint em áreas não alteradas. Eles não impediram a compilação.

## Publicação e reversão

Usar a pipeline existente da main. Os checks obrigatórios precedem o deploy, que fixa e verifica o SHA testado nas aplicações. Não usar webhook ou deploy manual para contornar o CI. Conferir HTTP, conteúdo, canonical, robots, JSON-LD e navegação em produção após a implantação.

Reversão do lote: reverter o commit desta publicação e executar novamente a pipeline. Não há migration ou mudança de dados editoriais neste lote; a política editorial v2 da base permanece. Preservar modificações posteriores e não reverter indiscriminadamente a árvore original.

Dados estruturados e publicação não garantem primeira posição ou reconhecimento imediato da marca. O Google precisa rastrear e processar os sinais; avaliar resultados com dados posteriores à publicação.

Fontes consultadas: [nomes de site](https://developers.google.com/search/docs/appearance/site-names), [Organization e sameAs](https://developers.google.com/search/docs/appearance/structured-data/organization).

## Correção do bloqueio de segurança da publicação

O CI bloqueou o lote nos audits obrigatórios: cross-spawn e ws receberam avisos críticos/altos. Atualizados somente os lockfiles, dentro das faixas já permitidas: cross-spawn 7.0.6 → 7.1.2 no backend/frontend e ws 8.22.0 → 8.23.1 no frontend. Sem alterações de manifestos, framework ou regras de produto. O audit de ambos passou no limiar high; permanecem avisos moderados preexistentes (incluindo Next e instrumentação), que não são considerados resolvidos por este lote.

Referências: [cross-spawn GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), [ws GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr). Não foi usado audit fix --force nem desativada a verificação.
## Ajuste do hero solicitado antes da implantação

O usuário apontou repetição da marca e desalinhamento entre título, descrição e busca. A chamada visível passa a ser “Encontre seu próximo link.”, com a descrição “Grupos, canais, perfis e ofertas. Busque por nome ou escolha um assunto.”. O título SEO, a organização e os perfis oficiais continuam descrevendo a marca.

A regra compartilhada do catálogo zerava as margens do parágrafo. O bloco de texto agora usa grid com alinhamento central e gap próprio, sem aumentar especificidade nem alterar a regra global. A largura máxima acompanha os 650 px da busca. Home e skeleton reutilizam o mesmo componente. Nenhum controle, rastreamento, filtro ou condição comercial foi alterado.

A regressão de navegador confere o título em uma linha e os centros de título, descrição e busca em 320, 390, 768 e 1440 px, o espaçamento vertical e ausência de overflow, incluindo captura a 320 px com texto a 200%. Capturas precisam de inspeção visual; não são tratadas como aprovação automática.