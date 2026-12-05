import { rm } from "node:fs/promises";
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import pino from "pino";
import qrcode from "qrcode-terminal";
import { tratarMensagem } from "./mensagens.js";

// A sessão (o "login" do WhatsApp) fica nesta pasta, na raiz do app. É ela que evita
// pedir QR a cada deploy. Nunca coloque essa pasta no ZIP nem no Git.
const PASTA_SESSAO = "auth_info_baileys";

// Com o número do bot (DDI + DDD + número, só dígitos), aparece um código de 8 letras
// no log em vez do QR. Sem ele, o QR sai no terminal.
const numero = (process.env.WHATSAPP_NUMBER ?? "").replace(/\D/g, "");

// A biblioteca só escreve no log a partir de aviso: no padrão ela enche o log de JSON.
const logger = pino({ level: process.env.LOG_LEVEL ?? "warn" });

let sock;
let tentativas = 0;
let desligando = false;

async function conectar() {
  const { state, saveCreds } = await useMultiFileAuthState(PASTA_SESSAO);
  const { version } = await fetchLatestBaileysVersion();
  let codigoPedido = false;

  sock = makeWASocket({
    version,
    auth: state,
    logger,
    browser: Browsers.ubuntu("Chrome"),
    markOnlineOnConnect: false, // seu celular continua recebendo notificação
    syncFullHistory: false, // não baixa o histórico antigo inteiro: economiza memória
  });

  // Toda vez que a sessão muda, ela é gravada na pasta. Sem isso, o QR volta a cada reinício.
  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
    // `qr` só chega quando ainda não existe sessão salva.
    if (qr) {
      if (!numero) {
        console.log("Escaneie o QR em WhatsApp > Aparelhos conectados > Conectar um aparelho:");
        qrcode.generate(qr, { small: true });
      } else if (!codigoPedido) {
        codigoPedido = true;
        try {
          const codigo = await sock.requestPairingCode(numero);
          console.log(`Código de pareamento: ${codigo.slice(0, 4)}-${codigo.slice(4)}`);
          console.log("No celular: WhatsApp > Aparelhos conectados > Conectar um aparelho > Conectar com número de telefone.");
        } catch (error) {
          console.error(`Não consegui pedir o código de pareamento: ${error.message}`);
        }
      }
    }

    if (connection === "open") {
      tentativas = 0;
      console.log(`Conectado ao WhatsApp como ${sock.user?.id}`);
    }

    if (connection === "close" && !desligando) {
      const status = lastDisconnect?.error?.output?.statusCode;

      if (status === DisconnectReason.loggedOut) {
        // Desconectaram o aparelho no celular: a sessão salva não vale mais. Apaga e pede pareamento de novo.
        console.error("A sessão foi encerrada no celular. Apagando a sessão salva para parear de novo.");
        await rm(PASTA_SESSAO, { recursive: true, force: true });
        return setTimeout(conectar, 5_000);
      }

      if (status === DisconnectReason.restartRequired) {
        // Normal logo depois de parear: o WhatsApp pede uma conexão nova, já com a sessão salva.
        return conectar();
      }

      // Outra cópia do bot entrou com a mesma sessão (num deploy, a versão nova assume e a antiga
      // é desligada em segundos). Espera mais antes de tentar, para não ficarem derrubando uma à outra.
      const espera =
        status === DisconnectReason.connectionReplaced ? 30_000 : Math.min(60_000, 2_000 * 2 ** tentativas++);
      console.warn(`Conexão caiu (código ${status ?? "desconhecido"}). Tentando de novo em ${espera / 1000}s.`);
      setTimeout(conectar, espera);
    }
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return; // só mensagem nova, não histórico
    for (const msg of messages) {
      // Uma figurinha que falha não pode derrubar as outras nem o bot.
      await tratarMensagem(sock, msg).catch((error) => console.error(`Erro ao tratar mensagem: ${error.message}`));
    }
  });
}

// Um erro que escapou não derruba o bot: vai para o log e ele continua respondendo.
process.on("unhandledRejection", (error) => console.error("Erro não tratado:", error));

// Antes de parar o bot (deploy novo, reinício), a plataforma manda SIGTERM. Fecha a conexão
// sem `logout()`, que desconectaria o aparelho e pediria QR de novo.
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.once(signal, () => {
    desligando = true;
    sock?.end(undefined);
    setTimeout(() => process.exit(0), 1_000); // dá tempo de gravar a sessão
  });
}

conectar().catch((error) => {
  console.error(`Não consegui iniciar o bot: ${error.message}`);
  process.exit(1);
});
