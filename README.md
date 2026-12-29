# Gongo

Timer de corda, HIIT, Tabata e circuitos para Android, instalável pelo navegador (PWA). Funciona sem internet e guarda tudo no próprio telefone.

## Testar no computador

    npm run servir     abre em http://localhost:8321
    npm test           testes de tempo, calorias e progresso

## Publicar no GitHub Pages

1. Crie um repositório público chamado `gongo` e envie esta pasta para a branch `main`.
2. No repositório: Settings > Pages > Deploy from a branch > `main` / `(root)` > Save.
3. O endereço será `https://SEU-USUARIO.github.io/gongo/`.

Não renomeie o repositório depois: com outro endereço o app perde o acesso ao histórico, e só o backup recupera.

## Instalar no Android

Abra o endereço no Chrome e toque em "Instalar o Gongo" (ou menu ⋮ > Adicionar à tela inicial).

## Atualizar

Aumente `VERSAO` em `sw.js` a cada publicação. O telefone baixa a versão nova ao abrir o app e passa a usá-la na abertura seguinte. O histórico é mantido.

## Arquivos

- `js/nucleo.js`: tempo, calorias, sequência e recordes (sem tela, com testes)
- `js/rodar.js`: treino em andamento, anéis, cadeado e tela acesa
- `js/som.js`: gongo, bipes e voz
- `js/imagem.js`: imagem 9:16 para compartilhar
- `js/mola.js` e `js/folha.js`: movimento por molas e folha inferior arrastável
- `js/dados.js`: treinos prontos, armazenamento e backup
- `js/app.js`: demais telas
- `sons/sino.mp3` (o gongo): confirme a licença do arquivo antes de publicar
