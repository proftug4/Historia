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

No Playwright 1.58.2, `waitForFunction(async()=>false)` terminou devolvendo false. A implementação avalia a promessa como verdadeira antes de resolver o valor. Na prova pública, o observador encontrou o candidato ainda em instalação apesar da suposta espera. Obtenha primeiro o registo com `evaluateHandle` e use predicados síncronos sobre esse objecto. Não substitua a espera por pausas fixas.

`waiting` indica instalação concluída. Reabrir o sítio antes da activação pode prolongar a vida do controlador anterior. Por isso o teste acompanha o mesmo candidato até `activated` numa página da mesma origem fora de `/Historia/`, fecha o observador e só então valida a navegação, a geração e o catálogo. Preserve também a prova de reconexão automática sem intervenção no worker após o corte.

Na primeira série local, 20 transições passaram. Depois de corrigir também o predicado assíncrono, a série seguinte parou na ronda 14 com ERR_FAILED em 0123456789ac/assets/aldrin.webp. A verificação online introduzida no teste desligava a rede assim que aparecia o título, antes de terminar o carregamento diferido. A prova final descodifica as imagens e verifica a revisão nos três estados consecutivos (offline, online, offline). O corte deliberado durante a instalação é independente e continua em tests/automatic.mjs.

Execute `HISTORIA_UPDATE_ROUNDS=20 npm run test:browser` para repetir a transição. A primeira ronda usa o perfil da prova do editor. As restantes usam contextos novos com uma cópia do armazenamento do rascunho. O teste termina à primeira falha. Em Chromium Playwright 1.58.2, os 20 ciclos locais após a correcção passaram nos tempos seguintes, em ms, por ordem.

```
3797 5163 4349 6070 4973 4321 4699 5233 5392 4876
5016 4681 5026 5773 4966 4038 4760 4592 5365 4958
```

Na série final com as duas verificações adicionais, os 20 ciclos consecutivos passaram com os seguintes tempos em ms.

```
4041 4420 4359 4223 4899 4506 4370 4665 4875 4812
4421 4683 4158 4599 4318 5149 4801 4864 5256 4397
```

A amostra cobre este ambiente e não garante ausência de intermitência. A propagação no Pages, a suspensão de abas e as políticas de quota e remoção do navegador continuam a condicionar a disponibilidade.

## Reversão

Para reverter esta intervenção imediatamente após a publicação, crie um ramo a partir da main. O commit ca825d7 contém o código da aplicação de 9544857 e a prova de activação. Reaplique também a espera síncrona. Se existirem alterações posteriores nos mesmos ficheiros, reconcilie-as antes de integrar.

```sh
git switch -c reversao-cache
git restore --source=ca825d7 -- scripts/build.mjs web/app.js web/engine.js web/index.html web/sw.js package.json tests/browser.mjs
git show --format= --unified=0 1cc1e80 | git apply --unidiff-zero
HISTORIA_BASELINE=origin/main npm run validate
npm test && npm run test:browser && npm run build
```

Reveja o diff, ajuste a documentação e faça commit. A prova de reconexão em tests/automatic.mjs requer o mecanismo novo e volta a ser aplicável quando se repuser a funcionalidade. Integre a reversão na main para publicar pelo fluxo Pages com novo SHA. Confirme version.json, as seis ligações directas, a transição a partir da versão afectada e uma narrativa offline. Evite apagar caches ou IndexedDB.
