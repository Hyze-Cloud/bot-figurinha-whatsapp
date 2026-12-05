# Bot de figurinha para WhatsApp

Mande uma foto, um GIF ou um vídeo e o bot devolve a figurinha. Código aberto, em português, pronto para ficar online 24 horas.

[![Deploy na Hyze](.github/deploy-na-hyze.svg)](https://hyzecloud.com/pt-br/signup?utm_source=github&utm_medium=readme&utm_campaign=bot-figurinha-whatsapp)

- **Foto vira figurinha:** a imagem cabe inteira no quadrado de 512×512, com fundo transparente e sem esticar.
- **Vídeo e GIF viram figurinha animada:** usa os primeiros 8 segundos e ajusta a qualidade para caber no limite do WhatsApp.
- **Nome do pacote e autor** que você escolhe, aparecendo quando alguém toca na figurinha.
- **No privado responde a toda mídia. Em grupo, só com `!s`**, para o bot não sair respondendo tudo.
- **Pareamento por código**, sem escanear QR no servidor, e a sessão fica salva entre reinícios.
- **Volta sozinho** quando a conexão cai e espera um pouco entre figurinhas da mesma pessoa.

## Como usar

| Onde | O que fazer |
|---|---|
| Conversa privada com o bot | Mande a foto, o GIF ou o vídeo |
| Grupo | Mande a mídia com a legenda `!s`, ou responda uma foto ou vídeo com `!s` |
| Qualquer lugar | `!ajuda` mostra os comandos |

## Rodar no seu PC

Precisa do Node.js 22 ou mais novo.

```bash
git clone https://github.com/Hyze-Cloud/bot-figurinha-whatsapp.git
cd bot-figurinha-whatsapp
npm install
WHATSAPP_NUMBER=5511999999999 npm start
```

O log mostra um código de 8 letras. No celular do número do bot, abra **WhatsApp → Aparelhos conectados → Conectar um aparelho → Conectar com número de telefone** e digite o código. Sem `WHATSAPP_NUMBER`, aparece um QR no terminal.

Para testar a conversão sem conectar ao WhatsApp: `npm test`.

## Deixar online 24 horas

No seu PC, o bot para quando o computador dorme, a internet cai ou o Windows reinicia. Para ficar no ar o dia todo, ele precisa rodar num servidor que não desliga.

Na [Hyze Cloud](https://hyzecloud.com/pt-br?utm_source=github&utm_medium=readme&utm_campaign=bot-figurinha-whatsapp):

1. Faça um fork deste repositório, ou baixe o ZIP (sem a pasta `node_modules`).
2. Crie a conta e um app novo, conectando o seu fork do GitHub ou enviando o ZIP. A Hyze reconhece o projeto Node.js sozinha.
3. Em variáveis, cadastre `WHATSAPP_NUMBER` com o número do bot.
4. Faça o deploy e digite no celular o código de pareamento que aparece no log.

O plano Starter custa R$ 5,99 por mês, com 1 GB de memória, servidores em São Paulo e pagamento por Pix ou cartão. Dá para testar 7 dias grátis, sem cartão. O passo a passo completo, com os erros mais comuns, está no guia [Bot de figurinha do WhatsApp 24 horas](https://hyzecloud.com/pt-br/guias/bot-figurinha-whatsapp-24-horas?utm_source=github&utm_medium=readme&utm_campaign=bot-figurinha-whatsapp).

Funciona em qualquer servidor com Node.js 22: o código não depende da Hyze.

## Variáveis

| Variável | Para quê | Padrão |
|---|---|---|
| `WHATSAPP_NUMBER` | Número do bot com DDI e DDD, só dígitos. Mostra o código de pareamento no log | sem número: QR no terminal |
| `STICKER_PACK` | Nome do pacote da figurinha | `Feito com Hyze Cloud` |
| `STICKER_AUTHOR` | Autor da figurinha | `hyzecloud.com` |
| `COMMAND_PREFIX` | Prefixo dos comandos | `!` |
| `FFMPEG_PATH` | Caminho de um ffmpeg próprio, se não quiser o do pacote `ffmpeg-static` | o do pacote |

Veja o `.env.example`.

## Antes de usar, leia

- **O bot usa a [Baileys](https://github.com/WhiskeySockets/Baileys), uma biblioteca não oficial do WhatsApp.** Ela conecta como se fosse um aparelho comum, o que vai contra os termos do WhatsApp, e o número pode ser banido.
- **Use um número só para o bot**, nunca o seu pessoal.
- Não use para envio em massa nem em grupos que não pediram o bot.
- Para atendimento de empresa, prefira a API oficial do WhatsApp. O guia [API oficial ou Baileys](https://hyzecloud.com/pt-br/guias/whatsapp-api-oficial-ou-baileys?utm_source=github&utm_medium=readme&utm_campaign=bot-figurinha-whatsapp) compara as duas.
- A pasta `auth_info_baileys/` é o login do WhatsApp. Ela já está no `.gitignore`: nunca suba essa pasta para o GitHub.

## Estrutura

```
src/
  index.js      conexão com o WhatsApp, pareamento, reconexão
  mensagens.js  quando responder e o que responder
  figurinha.js  foto e vídeo em figurinha (sharp e ffmpeg)
test/
  figurinha.test.js
```

## Licença

MIT. Use, mude e hospede onde quiser.

---

Feito pela [Hyze Cloud](https://hyzecloud.com/pt-br?utm_source=github&utm_medium=readme&utm_campaign=bot-figurinha-whatsapp), hospedagem brasileira de sites, APIs e bots.
