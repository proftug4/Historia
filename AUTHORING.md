# Criar uma narrativa para o Historia

O Historia recebe um pacote de dados bilingue e autónomo. Consulte o [formato de dados](docs/FORMAT.md), o [esquema gerado](https://proftug4.github.io/Historia/schema/package-v1.json) e o [modelo sintético](docs/example-package.json). O modelo está fora de `content/` e não aparece no catálogo.

## Preparar fontes e recorte

1. Defina a pergunta histórica, os limites cronológicos e a razão do recorte. Identifique os lugares, perspectivas e processos que serão tratados.
2. Consulte instituições científicas, arquivos, museus, documentação primária e investigação publicada. Registe o título, a instituição e o endereço directo de cada fonte.
3. Escreva em português europeu pré-Acordo Ortográfico e em inglês. Associe as fontes a cada afirmação relevante, acontecimento, relação e recurso. Use `documented` para afirmações documentadas, `estimate` para estimativas, `interpretation` para interpretações atribuídas, `hypothesis` para hipóteses e `disputed` para matéria controversa. O campo `approximate` indica precisão de data. Explicite a evidência de relações causais e use associação ou comparação quando essa é a relação sustentada.
4. Identifique o autor, a instituição, a licença e a proveniência de cada imagem. Respeite as condições do titular e prefira domínio público ou licenças abertas. Assinale reconstruções como tal. Omita dados ou imagens cuja identificação essencial não consiga confirmar.

## Criar pelo editor

1. Abra **Editor → Novo**. Defina o ID, título, descrição, âmbito, regiões e temas nos dois idiomas. Use IDs estáveis como `inauguracao-da-linha`.
2. Crie pelo menos uma fonte, uma categoria e um período. Anos são inteiros, negativos antes da era comum, positivos na era comum. O ano zero não é usado. Reserve mês e dia para datas confirmadas. Use um fim para intervalos.
3. Acrescente uma capa em **Ficheiros do pacote**. Em **Recursos**, crie um registo de imagem com autoria, proveniência, licença e fonte. Associe o ficheiro, depois seleccione o recurso em **Metadados → Recurso de capa**. Para um documento alojado num arquivo, pode criar uma ficha sem ficheiro e associar a página da instituição.
4. Introduza acontecimentos com datas, categorias, corpo, referências e grau de certeza. Acrescente entidades, lugares e recursos antes de os associar por ID. Em localizações e polígonos introduza longitude antes de latitude. As listas podem ser ordenadas no editor. Na visita guiada, componha etapas que expliquem o fio da narrativa.
5. Nas comparações, defina unidades, limites das séries e critérios de selecção. Cada linha inclui as respectivas referências. Utilize um gráfico apenas quando todos os valores permitem comparação.
6. Use **Guardar rascunho** para persistir no navegador, **Validar** para detectar omissões e **Pré-visualizar** para rever o motor real. Verifique ambos os idiomas. Use **Exportar pacote** para criar uma cópia portátil. Uma exportação pode ser reaberta com **Importar pacote**. A publicação é feita pela pessoa com permissões no repositório.

## Criar directamente pelos ficheiros

O ficheiro exportado é o mesmo JSON usado no repositório. Um autor automatizado pode partir do modelo, substituir todos os metadados e acrescentar os dados necessários conforme o [formato](docs/FORMAT.md). Para criar a entrada de um ficheiro em `files`, execute `node scripts/asset-entry.mjs capa.webp`. O comando imprime JSON com o nome e Base64 simples. Cada nome precisa de corresponder a um recurso. Evite introduzir chaves fora do esquema. O validador rejeita extensões e referências incompatíveis.

## Publicar uma quarta narrativa

1. Guarde a exportação em `content/<id>/package.json`. Use exactamente o ID da narrativa no nome da pasta. Preserve todos os IDs de narrativas e acontecimentos anteriormente publicados.
2. Execute `npm run validate`, `npm test`, `npm run test:browser` e `npm run build`. Abra a pré-visualização local com `npm run preview`. Verifique o catálogo e abra pelo menos um URL directo de acontecimento. O motor, editor e descoberta funcionam pelo pacote, sem alterações ao código.
3. Integre a pasta em `main`. Depois de o fluxo de GitHub Pages passar, compare o SHA de `version.json` com o do fluxo e abra o endereço público da narrativa. A publicação exige as permissões normais do GitHub e não é iniciada pelo editor.

Para obter um código QR, copie a ligação **Endereço permanente** do acontecimento e use essa ligação no manual. A adição de pacotes não muda os endereços existentes.
