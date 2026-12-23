# Audi R26

Uma landing page em 3D do primeiro carro da Audi na Fórmula 1. Uma linha vermelha corta a tela ao meio, e a cada capítulo ela muda de lugar e de função.

**[Ver no ar](https://audi-page.vercel.app/)**

[![Audi R26 de frente, metade em titânio e metade em carbono, com a frase Meio a meio atrás](docs/abertura.webp)](https://audi-page.vercel.app/)

Projeto de portfólio, sem fins comerciais e sem vínculo com a Audi.

## A ideia

Em 2026, quase metade da força de um carro de Fórmula 1 vem da bateria. A página inteira parte daí:

| Capítulo | O que acontece |
| --- | --- |
| **Meio a meio** | Arraste a linha: de um lado o carro pintado, do outro o carbono. |
| **Meio combustão, meio elétrico** | A linha vira um scanner e mostra o V6 e a bateria. Segure o botão para soltar os 350 kW. |
| **Meio reta, meio curva** | A linha deita e vira o asfalto. O reflexo é outro carro, e o volante só vira esse. |
| **Meio piloto, meio máquina** | Dentro do cockpit, a linha é o pilar do halo. O pedal acelera o carro e o coração. |
| **Meio Brasil, meio Alemanha** | Bortoleto de um lado, Hülkenberg do outro. Escolha um e o carro inteiro é dele. |
| **Meio seu** | Seis tintas. A linha vira o pincel, e dá para girar o carro. |
| **A outra metade é você** | Só metade do carro aparece. A outra é o convite para falar comigo. |

O rodapé é uma bateria: gasta nas passagens, recarrega nas paradas e termina pela metade.

<p align="center">
  <img src="docs/forca.webp" width="49%" alt="Carro em raio X, com 400 kW do motor a combustão de um lado e 350 kW do elétrico do outro">
  <img src="docs/asas.webp" width="49%" alt="Carro na reta com as asas abertas e, embaixo, o reflexo na curva com as asas fechadas">
  <img src="docs/cabine.webp" width="49%" alt="Vista de dentro do cockpit, com o pilar do halo vermelho dividindo o dia e a noite">
  <img src="docs/pilotos.webp" width="49%" alt="Carro visto de cima na diagonal, entre os números 5 e 27">
  <img src="docs/meu.webp" width="49%" alt="Carro na plataforma, metade em carbono e metade azul">
  <img src="docs/voce.webp" width="49%" alt="Metade do carro à esquerda e a frase A outra metade é você à direita">
</p>

## Como rodar

O arquivo do carro não vai neste repositório: aqui fica só o código. Sem ele, a página abre com fotos no lugar do 3D.

```bash
npm install
npm run dev
```

Para ter o carro em 3D, baixe o [2026 Audi R26](https://sketchfab.com/3d-models/2026-audi-r26-32bf228264b047669b100b0f1b8769ac) em GLB, salve como `modelo-original/r26-original.glb` e rode `npm run preparar`.

| Comando | Para que serve |
| --- | --- |
| `npm run dev` | Abre a página em `http://localhost:4326` e o carro sozinho em `/bancada.html`. |
| `npm run preparar` | Separa asas, rodas e volante, tira os patrocinadores e comprime o carro. |
| `npm run inspecionar -- arquivo.glb` | Lista peças, materiais e texturas de um modelo. |
| `npm run montar` | Gera a pasta `site/`, pronta para publicar. |

Como o carro fica fora do Git, a publicação sai da máquina, não do GitHub: `npm run montar` e depois `vercel deploy --prod`.

## Tecnologias

- **three.js** para o 3D, com luzes de estúdio, raio X e carbono em shaders próprios.
- **Lenis** para a rolagem suave no computador. No celular vale a rolagem do aparelho.
- **Web Audio** para o som, sintetizado na hora: o V6 num ouvido, o motor elétrico no outro.
- **esbuild** para gerar o pacote.
- HTML e CSS puros, sem framework.

A página respeita a opção de reduzir movimento do sistema. Sem WebGL, os textos continuam lá e as fotos entram no lugar do 3D.

## Créditos

Modelo 3D: [2026 Audi R26](https://sketchfab.com/3d-models/2026-audi-r26-32bf228264b047669b100b0f1b8769ac), de [Dave Love SketchFab](https://sketchfab.com/Tyler_Dave), via Sketchfab, licença [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/), adaptado para esta página. Projeto de portfólio, sem fins comerciais. As marcas pertencem aos seus donos.

Feito por [Enzo Xavier](https://github.com/Enzoxavierrr).
