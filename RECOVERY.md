# Recuperação da edição 1.0

O executor original ficou indisponível antes do primeiro commit. Esta recuperação aproveitou o motor, o modelo, o HTML, os estilos, os conteúdos históricos, o desenho do editor, os testes e as referências conservados na sessão. Foram reconstituídos a partir desses elementos o catálogo, a cache, os formulários, a arquitectura do pipeline e o conjunto de testes. Os IDs das três histórias e dos seus acontecimentos foram preservados.

As reproduções fotográficas, a fonte, a cartografia e a imagem de partilha foram recuperadas dos mesmos repositórios públicos ou recriadas com a receita em `recovery/materialize.py`. Os binários originais do volume deixaram de estar acessíveis. Os derivados reconstruídos podem variar em compressão e enquadramento. Nenhuma quarta narrativa faz parte do catálogo; a extensão em teste usa uma pasta temporária.

Os ficheiros em `recovery/data/` documentam a reconstrução e não são lidos pelo motor nem pelo pipeline de publicação. A fonte canónica de publicação depois da recuperação é `content/`.
