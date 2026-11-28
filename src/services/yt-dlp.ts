import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import { isIP } from "node:net";
import path from "node:path";
import { promisify } from "node:util";
import { InvalidParameterError } from "../errors/index.js";

const execFileAsync = promisify(execFile);
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MAX_FILE_SIZE_ARGUMENT = "50M";

export type YtDlpFormat = "audio" | "video";
export type YtDlpSite =
  | "youtube"
  | "tiktok"
  | "instagram"
  | "facebook"
  | "pinterest"
  | "twitter";

const SITE_HOSTS: Record<YtDlpSite, string[]> = {
  youtube: ["youtube.com", "youtube-nocookie.com", "youtu.be"],
  tiktok: ["tiktok.com"],
  instagram: ["instagram.com", "instagr.am"],
  facebook: ["facebook.com", "fb.com", "fb.watch"],
  pinterest: ["pinterest.com", "pin.it"],
  twitter: ["x.com", "twitter.com", "t.co"],
};

export function validateYtDlpUrl(value: string, site: YtDlpSite) {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new InvalidParameterError("Informe uma URL válida.");
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, "");

  if (
    !["http:", "https:"].includes(url.protocol) ||
    !hostname ||
    isIP(hostname) !== 0 ||
    url.username ||
    url.password ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local")
  ) {
    throw new InvalidParameterError(
      "Informe uma URL pública válida (http ou https).",
    );
  }

  if (
    !SITE_HOSTS[site].some(
      (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
    )
  ) {
    throw new InvalidParameterError(
      `Esta URL não pertence à plataforma ${site}.`,
    );
  }

  return url.toString();
}

export async function downloadWithYtDlp(
  inputUrl: string,
  site: YtDlpSite,
  format: YtDlpFormat,
  outputDirectory: string,
) {
  const url = validateYtDlpUrl(inputUrl, site);
  const outputTemplate = path.join(outputDirectory, "%(id)s.%(ext)s");
  const formatArguments =
    format === "audio"
      ? ["--extract-audio", "--audio-format", "mp3", "--audio-quality", "5"]
      : [
          "--format",
          "best[ext=mp4]/best",
          "--remux-video",
          "mp4",
        ];

  let result: Awaited<ReturnType<typeof execFileAsync>>;

  try {
    result = await execFileAsync(
      "yt-dlp",
      [
        "--no-playlist",
        "--no-warnings",
        "--no-progress",
        "--socket-timeout",
        "30",
        "--max-filesize",
        MAX_FILE_SIZE_ARGUMENT,
        "--output",
        outputTemplate,
        "--print",
        "after_move:filepath",
        ...formatArguments,
        url,
      ],
      {
        timeout: 5 * 60 * 1000,
        maxBuffer: 1024 * 1024,
        windowsHide: true,
      },
    );
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error(
        "yt-dlp não está instalado ou não está disponível no PATH do bot.",
      );
    }

    const details = error.stderr?.toString().trim() || error.message;
    throw new Error(`Não foi possível baixar a mídia: ${details}`);
  }

  const filePath = result.stdout
    .toString()
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .at(-1);

  if (!filePath) {
    throw new Error("yt-dlp terminou sem informar o arquivo baixado.");
  }

  const resolvedOutputDirectory = path.resolve(outputDirectory);
  const resolvedFilePath = path.resolve(filePath);

  if (path.dirname(resolvedFilePath) !== resolvedOutputDirectory) {
    throw new Error("yt-dlp retornou um caminho de arquivo inesperado.");
  }

  const file = await fs.stat(resolvedFilePath);

  if (!file.isFile()) {
    throw new Error("O arquivo baixado não é válido.");
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error("O arquivo excede o limite de 50 MB para envio.");
  }

  return resolvedFilePath;
}
