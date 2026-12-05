import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import ffmpeg from "ffmpeg-static";
import sharp from "sharp";
import webp from "node-webpmux";
import { comNomeDoPacote, imagemParaFigurinha, LADO, videoParaFigurinha } from "../src/figurinha.js";

const run = promisify(execFile);

test("foto retangular vira figurinha WebP 512x512 com fundo transparente", async () => {
  const foto = await sharp({ create: { width: 1280, height: 720, channels: 3, background: "#5b35ff" } }).jpeg().toBuffer();
  const fig = await imagemParaFigurinha(foto);
  const meta = await sharp(fig).metadata();
  assert.equal(meta.format, "webp");
  assert.equal(meta.width, LADO);
  assert.equal(meta.height, LADO);
  assert.equal(meta.hasAlpha, true);
});

test("vídeo de 12 s vira figurinha animada de 512x512, cortada e abaixo de 1 MB", async () => {
  const pasta = await mkdtemp(join(tmpdir(), "teste-fig-"));
  try {
    const mp4 = join(pasta, "video.mp4");
    await run(ffmpeg, ["-y", "-f", "lavfi", "-i", "testsrc=duration=12:size=640x360:rate=30", "-pix_fmt", "yuv420p", mp4]);
    const fig = await videoParaFigurinha(await readFile(mp4));
    assert.ok(fig.length <= 1_000_000, `figurinha com ${fig.length} bytes`);
    const img = new webp.Image();
    await img.load(fig);
    assert.equal(img.hasAnim, true);
    assert.equal(img.width, LADO);
    assert.equal(img.height, LADO);
    assert.ok(img.frames.length > 1);
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
});

test("a figurinha leva o nome do pacote e o autor", async () => {
  const foto = await sharp({ create: { width: 300, height: 300, channels: 4, background: "#ffffff" } }).png().toBuffer();
  const fig = await comNomeDoPacote(await imagemParaFigurinha(foto), { pacote: "Meu pacote", autor: "Eu" });
  const img = new webp.Image();
  await img.load(fig);
  const exif = img.exif.toString("utf8");
  assert.match(exif, /"sticker-pack-name":"Meu pacote"/);
  assert.match(exif, /"sticker-pack-publisher":"Eu"/);
});
