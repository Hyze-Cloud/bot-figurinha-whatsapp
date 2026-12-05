import { downloadMediaMessage } from "@whiskeysockets/baileys";
import { comNomeDoPacote, ErroFigurinha, imagemParaFigurinha, MAX_SEGUNDOS, videoParaFigurinha } from "./figurinha.js";

const PACOTE = process.env.STICKER_PACK || "Feito com Hyze Cloud";
const AUTOR = process.env.STICKER_AUTHOR || "hyzecloud.com";
const PREFIXO = process.env.COMMAND_PREFIX || "!";
const ESPERA_MS = 4_000; // uma figurinha a cada 4 s por pessoa: evita spam e risco de banimento

const AJUDA = [
  "*Bot de figurinha*",
  "",
  "No privado: mande uma foto, um GIF ou um vídeo de até " + MAX_SEGUNDOS + " s e eu devolvo a figurinha.",
  `Em grupo: mande a mídia com a legenda *${PREFIXO}s*, ou responda uma foto ou vídeo com *${PREFIXO}s*.`,
  "",
  `${PREFIXO}ajuda mostra esta mensagem.`,
].join("\n");

const ultimoPedido = new Map();

/** O texto da mensagem, venha ele como texto puro, resposta ou legenda de mídia. */
function textoDe(m) {
  return (
    m?.conversation ??
    m?.extendedTextMessage?.text ??
    m?.imageMessage?.caption ??
    m?.videoMessage?.caption ??
    ""
  ).trim();
}

/** A mídia que vira figurinha: a da própria mensagem ou a da mensagem respondida. */
function midiaDe(msg) {
  const m = msg.message;
  if (m?.imageMessage || m?.videoMessage) return { message: m, key: msg.key };
  const citada = m?.extendedTextMessage?.contextInfo?.quotedMessage;
  if (citada?.imageMessage || citada?.videoMessage) return { message: citada, key: msg.key };
  return null;
}

export async function tratarMensagem(sock, msg) {
  const chat = msg.key.remoteJid;
  if (!chat || msg.key.fromMe || chat === "status@broadcast" || !msg.message) return;

  const emGrupo = chat.endsWith("@g.us");
  const texto = textoDe(msg.message).toLowerCase();
  const comando = texto.split(/\s+/)[0];

  if (comando === `${PREFIXO}ajuda` || comando === `${PREFIXO}menu`) {
    return sock.sendMessage(chat, { text: AJUDA }, { quoted: msg });
  }

  const pediu = comando === `${PREFIXO}s` || comando === `${PREFIXO}fig` || comando === `${PREFIXO}figurinha`;
  // No privado, toda mídia vira figurinha. No grupo, só com o comando: o bot não responde a tudo.
  if (emGrupo && !pediu) return;
  const midia = midiaDe(msg);
  if (!midia) {
    if (pediu) await sock.sendMessage(chat, { text: `Mande uma foto ou vídeo com a legenda ${PREFIXO}s.` }, { quoted: msg });
    return;
  }

  const pessoa = msg.key.participant ?? chat;
  const agora = Date.now();
  if (agora - (ultimoPedido.get(pessoa) ?? 0) < ESPERA_MS) return;
  ultimoPedido.set(pessoa, agora);

  const video = midia.message.videoMessage;
  if (video?.seconds && video.seconds > 30) {
    return sock.sendMessage(chat, { text: `Vídeo longo demais. Mande um de até 30 s: a figurinha usa os primeiros ${MAX_SEGUNDOS} s.` }, { quoted: msg });
  }

  try {
    const bruto = await downloadMediaMessage(midia, "buffer", {}, { reuploadRequest: sock.updateMediaMessage });
    const figurinha = video ? await videoParaFigurinha(bruto) : await imagemParaFigurinha(bruto);
    const final = await comNomeDoPacote(figurinha, { pacote: PACOTE, autor: AUTOR });
    await sock.sendMessage(chat, { sticker: final }, { quoted: msg });
  } catch (error) {
    const aviso = error instanceof ErroFigurinha ? error.message : "Não consegui fazer essa figurinha. Tente outra imagem.";
    console.error(`Falha na figurinha: ${error.message}`);
    await sock.sendMessage(chat, { text: aviso }, { quoted: msg }).catch(() => {});
  }
}
