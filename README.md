# Cadeia de Frio · apresentação interativa (PWA)

App de apresentação do pôster **"Telemetria IoT e monitoramento preditivo na cadeia de frio do Condor Super Center"** (Expo UniCuritiba 2026/2). Ele roda no navegador do celular, pode ser instalado como app no Android e no iPhone e funciona **sem internet** depois de aberto uma vez.

- **Link para os visitantes:** https://guilhermelramos.github.io/cadeia-frio-a3/
- **Só a demo (página própria, para visitantes):** https://guilhermelramos.github.io/cadeia-frio-a3/?demo
- Dentro da apresentação, `#demo` abre direto na tela 7 (ex.: `…/cadeia-frio-a3/#demo`).
- QR codes e cartaz para imprimir: pasta `qrcodes/`.

O arquivo original `monitor-cadeia-frio.html` continua aqui, sem alterações.

## Estrutura

```
www/                     ← é esta pasta que vai para a internet
  index.html             as 9 telas (textos editáveis aqui)
  css/app.css            visual, temas claro/escuro
  js/sim.js              motor da simulação (equipamentos, faixas, regra do alerta)
  js/chart.js            gráficos
  js/app.js              navegação, interações, demo guiada, modo vitrine, ajustes
  sw.js                  guarda os arquivos no celular (offline)
  manifest.webmanifest   nome, ícone e cores do app instalado
  assets/                fontes (Inter, Montserrat) e fotos recortadas do pôster
  icons/                 ícones do app
```

## Testar no computador

```sh
cd www
python3 -m http.server 8000
```

Abra http://localhost:8000 e use o modo de dispositivo do Chrome (F12 › ícone de celular). As setas do teclado também passam as telas. Um link como `http://localhost:8000/#demo` abre direto numa tela.

## Como está publicado (GitHub Pages)

O site é servido pela branch `gh-pages`, que contém só a pasta `www/`. O resto do repositório (este README, o HTML original) não aparece para os visitantes: o link `github.io` abre direto no app.

Para publicar uma mudança:

```sh
# 1. em www/sw.js, aumente a versão: 'frio-v1' → 'frio-v2'
git add -A && git commit -m "Atualiza a apresentação"
git push                                         # guarda o código (branch main)
git subtree push --prefix www origin gh-pages    # atualiza o site
```

O site novo entra no ar em 1 a 2 minutos (acompanhe em *Actions* no repositório).

## Instalar no celular

1. Abra o link publicado **com internet**.
2. **Android (Chrome):** menu ⋮ › *Instalar app*. O botão "Instalar app" também aparece em Ajustes, dentro do próprio app.
   **iPhone (Safari):** botão Compartilhar › *Adicionar à Tela de Início*.
3. Abra o app instalado uma vez. A partir daí ele funciona em modo avião.

## Atualizar depois de mudar algo

Em `www/sw.js`, troque `const VERSION = 'frio-v1'` para `'frio-v2'` (e assim por diante) e publique de novo. No celular, abra o app com internet, feche e abra de novo.

## Checklist do dia

- [ ] Testar em **modo avião** antes de sair de casa.
- [ ] Brilho no máximo; modo *Não perturbe* ligado.
- [ ] iPhone: tirar a chave de silencioso (senão o som dos alertas não toca) e aumentar o *Bloqueio automático*, caso a opção "Manter a tela ligada" não funcione no aparelho.
- [ ] Para entregar o celular a um visitante sem que ele saia do app: *Acesso Guiado* (iPhone) ou *Fixar app* (Android).
- [ ] Em Ajustes do app: **Mostrar notas de fala** ajuda no ensaio; **Modo vitrine** deixa o app passando sozinho.

## Onde mudar o conteúdo

- Textos das telas: `www/index.html`.
- Equipamentos, faixas de temperatura e parâmetros do alerta: `F.EQ` e `F.RULES` em `www/js/sim.js`. Todos os gráficos e números usam esse motor, então a história, a explicação e a demo continuam batendo entre si.
