# Audi R26

Uma landing page em 3D do primeiro carro da Audi na Fórmula 1. Em construção.

Projeto de portfólio, sem fins comerciais e sem vínculo com a Audi.

## O modelo 3D

O arquivo do carro não vai neste repositório: aqui fica só o código. Para rodar na sua máquina:

1. Baixe o [2026 Audi R26](https://sketchfab.com/3d-models/2026-audi-r26-32bf228264b047669b100b0f1b8769ac) em GLB.
2. Salve como `modelo-original/r26-original.glb`.
3. Rode `npm install` e depois `npm run preparar`.

| Comando | Para que serve |
| --- | --- |
| `npm run preparar` | Separa asas, rodas e volante, tira os patrocinadores e comprime o carro. |
| `npm run dev` | Abre a página em `http://localhost:4326` e o carro sozinho em `/bancada.html`. |
| `npm run inspecionar -- arquivo.glb` | Lista peças, materiais e texturas de um modelo. |

## Créditos

Modelo 3D: [2026 Audi R26](https://sketchfab.com/3d-models/2026-audi-r26-32bf228264b047669b100b0f1b8769ac), de [Dave Love SketchFab](https://sketchfab.com/Tyler_Dave), via Sketchfab, licença [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/), adaptado para esta página. Projeto de portfólio, sem fins comerciais. As marcas pertencem aos seus donos.

Feito por [Enzo Xavier](https://github.com/Enzoxavierrr).
