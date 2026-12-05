import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import webp from "node-webpmux";

const run = promisify(execFile);

/** O WhatsApp só aceita figurinha WebP de 512×512. Animada tem limite de tamanho, então o vídeo é cortado. */
export const LADO = 512;
export const MAX_SEGUNDOS = 8;
const MAX_BYTES_ANIMADA = 1_000_000;

/** O binário do ffmpeg vem do pacote `ffmpeg-static`. Sem ele, só imagem vira figurinha. */
async function caminhoFfmpeg() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  try {
    const { default: binario } = await import("ffmpeg-static");
    return binario ?? null;
  } catch {
    return null;
  }
}

/** Foto em figurinha: cabe inteira no quadrado, com fundo transparente, sem esticar. */
export async function imagemParaFigurinha(entrada) {
  return sharp(entrada, { animated: false })
    .rotate() // respeita a orientação da câmera
    .resize(LADO, LADO, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 80 })
    .toBuffer();
}

/** Vídeo ou GIF em figurinha animada: até 8 s, 15 quadros por segundo, quadrado com transparência. */
export async function videoParaFigurinha(entrada) {
  const ffmpeg = await caminhoFfmpeg();
  if (!ffmpeg) throw new ErroFigurinha("Este servidor não tem ffmpeg, então só foto vira figurinha.");

  const pasta = await mkdtemp(join(tmpdir(), "fig-"));
  const origem = join(pasta, "entrada");
  const destino = join(pasta, "saida.webp");
  try {
    await writeFile(origem, entrada);
    // Tenta com qualidade boa e, se passar do limite do WhatsApp, refaz mais leve.
    for (const [qualidade, fps] of [[60, 15], [40, 12], [25, 10]]) {
      await run(ffmpeg, [
        "-y", "-i", origem, "-t", String(MAX_SEGUNDOS), "-an",
        "-vf",
        `fps=${fps},scale=${LADO}:${LADO}:force_original_aspect_ratio=decrease,` +
          `pad=${LADO}:${LADO}:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=yuva420p`,
        "-c:v", "libwebp", "-loop", "0", "-q:v", String(qualidade), "-compression_level", "6",
        destino,
      ], { timeout: 60_000 });
      const pronto = await readFile(destino);
      if (pronto.length <= MAX_BYTES_ANIMADA) return pronto;
    }
    throw new ErroFigurinha("O vídeo ficou pesado demais para figurinha. Tente um trecho mais curto.");
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
}

/** Nome do pacote e autor que aparecem quando alguém toca na figurinha (metadado EXIF do WebP). */
export async function comNomeDoPacote(figurinha, { pacote, autor }) {
  const img = new webp.Image();
  await img.load(figurinha);
  const dados = {
    "sticker-pack-id": "hyze-bot-figurinha",
    "sticker-pack-name": pacote,
    "sticker-pack-publisher": autor,
    emojis: [""],
  };
  const json = Buffer.from(JSON.stringify(dados), "utf8");
  const cabecalho = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
  ]);
  const exif = Buffer.concat([cabecalho, json]);
  exif.writeUIntLE(json.length, 14, 4);
  img.exif = exif;
  return img.save(null);
}

export class ErroFigurinha extends Error {}
