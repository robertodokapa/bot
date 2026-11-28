import fs from "node:fs/promises";
import path from "node:path";
import { PREFIX, TEMP_DIR } from "../config.js";
import { InvalidParameterError } from "../errors/index.js";
import {
  downloadWithYtDlp,
  type YtDlpFormat,
  type YtDlpSite,
} from "../services/yt-dlp.js";

interface YtDlpCommandOptions {
  command: string;
  format: YtDlpFormat;
  site: YtDlpSite;
  siteName: string;
}

export function createYtDlpCommand({
  command,
  format,
  site,
  siteName,
}: YtDlpCommandOptions) {
  const mediaType = format === "audio" ? "áudio MP3" : "vídeo MP4";

  return {
    name: command,
    description: `Baixa ${mediaType} do ${siteName} usando yt-dlp.`,
    commands: [command],
    usage: `${PREFIX}${command} <URL>`,
    handle: async ({ fullArgs, sendAudioFromFile, sendVideoFromFile, sendWaitReply }) => {
      if (!fullArgs.trim()) {
        throw new InvalidParameterError(
          `Informe a URL do ${siteName}. Exemplo: ${PREFIX}${command} <URL>`,
        );
      }

      await sendWaitReply(`Baixando ${mediaType} do ${siteName}, aguarde...`);
      const outputDirectory = await fs.mkdtemp(
        path.join(TEMP_DIR, "yt-dlp-"),
      );

      try {
        const filePath = await downloadWithYtDlp(
          fullArgs.trim(),
          site,
          format,
          outputDirectory,
        );

        if (format === "audio") {
          await sendAudioFromFile(filePath, false, true);
        } else {
          await sendVideoFromFile(filePath);
        }
      } finally {
        await fs.rm(outputDirectory, { recursive: true, force: true });
      }
    },
  };
}
