# Historia — Explore the past

Atlas histórico interactivo da colecção Exploratorium. O catálogo reúne seis narrativas bilingues sobre a expansão marítima portuguesa, a História da Madeira, a Revolução Industrial, a Segunda Guerra Mundial, a Guerra Fria e a corrida espacial.

- [Historia no GitHub Pages](https://proftug4.github.io/Historia/)
- [Portal Exploratorium](https://proftug4.github.io/exploratorium/)
- [Arquitectura](ARCHITECTURE.md) · [Manual de autoria](AUTHORING.md) · [Formato v1](docs/FORMAT.md) · [Fontes e licenças](docs/SOURCES.md)

## Utilizar e editar

Pesquise o catálogo ou filtre por período, região e tema. Cada narrativa oferece uma visita guiada e secções de exploração. Cada acontecimento tem uma ligação permanente para partilha ou código QR. Use EN/PT para alterar a língua.

«Guardar para offline» descarrega a narrativa e os seus recursos locais. Documentos externos continuam a exigir ligação. Os rascunhos do editor são guardados neste navegador. Exporte um pacote para transportar o trabalho ou entregá-lo a um mantenedor.

O catálogo inicial pode actualizar-se automaticamente quando está aberto num único separador sem interacção. Se aparecer o aviso de nova versão, guarde o rascunho, feche todos os separadores do Historia e volte a abrir. A versão anterior à introdução do aviso pode precisar deste passo sem o indicar. Evite limpar os dados do sítio, pois incluem os rascunhos e as narrativas guardadas.

## Verificar localmente

É necessário Node.js 22 ou posterior. Playwright e Chromium são necessários para os testes de navegador.

```sh
npm ci
npm run validate
npm test
npx playwright install chromium
npm run test:browser
npm run build
npm run preview
```

Abra `http://localhost:3000/Historia/`. Pode indicar um Chromium existente com `HISTORIA_CHROMIUM`. O gerador produz o esquema formal em `dist/schema/package-v1.json`.

## Publicar

Configure **Settings → Pages → Source → GitHub Actions** uma vez. O fluxo de `main` valida os pacotes, verifica a estabilidade dos IDs, executa os testes Node e Chromium e publica `dist/` se todos os passos passarem. Compare o SHA do trabalho com [version.json](https://proftug4.github.io/Historia/version.json).

O sítio funciona sem dependências JavaScript de produção, contas de utilizador, publicidade, rastreadores, IA em execução ou servidor aplicacional. O custo recorrente previsto é zero dentro dos limites gratuitos de GitHub Pages e Actions para este repositório público.
