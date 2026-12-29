# Arquitectura do Historia

| Componente | Responsabilidade |
|---|---|
| `web/app.js` | Catálogo, pesquisa e filtros, idiomas, URLs permanentes e carregamento a pedido |
| `web/engine.js` | Motor comum de apresentação e exploração |
| `web/editor.js` | Formulários, IndexedDB, ficheiros, importação, exportação e pré-visualização |
| `web/model.js` | Formato v1, validação semântica e integridade dos recursos |
| `content/<id>/package.json` | Pacote portátil com o manifesto bilingue e os ficheiros |
| `scripts/build.mjs` | Descoberta, validação, catálogo, esquema e preparação do artefacto |
| `web/sw.js` | Cache da aplicação, descarregamento de narrativas e consulta offline |
| `.github/workflows/pages.yml` | Testes, verificação e publicação condicionada |

O catálogo disponibiliza os metadados de todas as narrativas. O manifesto e os recursos de exploração carregam quando se abre uma narrativa ou a secção que os utiliza. O editor passa o mesmo manifesto ao motor e fornece endereços locais a partir de objectos Blob. A interface pública resolve ficheiros publicados.

Os endereços `?n=<id>` e `?n=<id>&e=<id>` mantêm-se quando a revisão dos ficheiros muda. O pipeline verifica a manutenção dos IDs históricos. Um sítio estático serve ambos a partir do documento inicial, sem regra de servidor.

A base cartográfica é da Natural Earth, em projecção equirectangular. Os pontos são coordenadas WGS84 e as linhas ligam passagens de forma esquemática. Os limites territoriais são opcionais e cada geometria indica se o limite é documentado, aproximado ou contemporâneo.

A importação aceita dados JSON com forma, limites, referências e assinaturas de ficheiro verificadas. O texto entra no DOM como texto. Imagens externas e código importado não fazem parte do formato. Os PDF são descarregáveis. Ligações a fontes externas só são activadas pelo utilizador e exigem HTTPS.

## Actualizações e acesso offline

O gerador calcula a geração a partir dos ficheiros web, catálogo (incluindo a revisão de cada pacote) e commit. O HTML aponta para `releases/<geração>/`. Os módulos resolvem o catálogo e a base cartográfica relativamente ao próprio módulo. O catálogo de raiz continua a servir a verificação pública. Ao acrescentar um módulo ou recurso essencial, inclua-o também na lista do gerador e teste-o sem rede.

O script `sw.js` mantém um URL fixo e incorpora a geração e os valores de integridade SHA-256. A instalação usa uma única operação `addAll` com verificação de integridade, incluindo o HTML. Se um pedido falhar ou devolver bytes de outra geração, o candidato não assume o controlo. A activação remove apenas os núcleos antigos. Os URLs dos pacotes incluem a revisão do pacote completo. A cópia explicitamente guardada fica numa cache independente até que outra revisão tenha sido guardada com êxito. Offline, a aplicação dá prioridade a essa cópia completa mesmo que tenha consultado online um manifesto mais recente. O editor usa IndexedDB em separado.

O navegador verifica o script no registo. A aplicação também verifica no regresso à rede, ao voltar ao separador e a cada 15 minutos em primeiro plano com rede. Um catálogo inicial visível sem interacção pode pedir a activação. O candidato confirma que só existe esse cliente na aplicação antes de chamar `skipWaiting`. Apenas a troca para o controlador solicitado permite recarregar e há uma guarda de um minuto por sessão. Nas outras situações, o aviso orienta o utilizador a guardar e fechar os separadores. O worker anterior a esta alteração depende da activação normal do navegador durante a primeira transição.

## Diagnóstico e manutenção

Na [execução 52472809504](https://github.com/proftug4/Historia/actions/runs/52472809504), o teste chegou ao limite de 30 s à espera dos cartões. A [execução 52473245752](https://github.com/proftug4/Historia/actions/runs/52473245752) passou no mesmo commit. A versão original também falhou localmente nessa linha. Uma reprodução com duas abas mostrou três cartões e dois núcleos, com o candidato de seis histórias em estado `installed`. Não há telemetria que permita atribuir retrospectivamente o episódio da quarta história a esta causa ou excluir atrasos de distribuição.

`waiting` indica instalação concluída. Reabrir o sítio antes da activação pode prolongar a vida do controlador anterior. Por isso o teste acompanha o mesmo candidato até `activated` numa página da mesma origem fora de `/Historia/`, fecha o observador e só então valida a navegação, a geração e o catálogo. Preserve também a prova de reconexão automática sem intervenção no worker após o corte.

Execute `HISTORIA_UPDATE_ROUNDS=20 npm run test:browser` para repetir a transição. A primeira ronda usa o perfil da prova do editor. As restantes usam contextos novos com uma cópia do armazenamento do rascunho. O teste termina à primeira falha. Em Chromium Playwright 1.58.2, os 20 ciclos locais após a correcção passaram nos tempos seguintes, em ms, por ordem.

```
3797 5163 4349 6070 4973 4321 4699 5233 5392 4876
5016 4681 5026 5773 4966 4038 4760 4592 5365 4958
```

A amostra cobre este ambiente e não garante ausência de intermitência. A propagação no Pages, a suspensão de abas e as políticas de quota e remoção do navegador continuam a condicionar a disponibilidade.

## Reversão

Crie um ramo a partir da main actual e reverta o merge da correcção com `git revert -m 1 <SHA-do-merge>`. Preserve alterações posteriores de conteúdos. Execute validação contra a main, testes Node, Chromium e build. Integre a reversão na main para publicar pelo fluxo Pages com novo SHA. Confirme version.json, as seis ligações directas, a transição a partir da versão afectada e uma narrativa offline. Evite apagar caches ou IndexedDB. Se voltar ao teste antigo, preserve a sincronização do observador do commit ca825d7 para não reintroduzir a corrida.
