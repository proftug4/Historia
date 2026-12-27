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

O service worker instala o núcleo e o catálogo com a mesma revisão. Fechar todos os separadores da versão anterior permite a activação de uma actualização. A consulta recupera uma narrativa anteriormente descarregada quando a revisão actual não está disponível offline. O rascunho fica em IndexedDB, fora da gestão da cache. Limites de armazenamento, modo privado e políticas de limpeza dependem do navegador.

A importação aceita dados JSON com forma, limites, referências e assinaturas de ficheiro verificadas. O texto entra no DOM como texto. Imagens externas e código importado não fazem parte do formato. Os PDF são descarregáveis. Ligações a fontes externas só são activadas pelo utilizador e exigem HTTPS.
