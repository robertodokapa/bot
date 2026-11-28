import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { InvalidParameterError } from "../errors/index.js";
import { validateYtDlpUrl } from "../services/yt-dlp.js";

describe("yt-dlp URL validation", () => {
  it("accepts HTTP and HTTPS URLs for their matching platform", () => {
    const urls = [
      ["https://www.youtube.com/watch?v=example", "youtube"],
      ["http://www.tiktok.com/video/123", "tiktok"],
      ["https://www.instagram.com/reel/example", "instagram"],
      ["https://fb.watch/example", "facebook"],
      ["https://pin.it/example", "pinterest"],
      ["https://x.com/user/status/123", "twitter"],
    ] as const;

    for (const [url, site] of urls) {
      assert.equal(validateYtDlpUrl(url, site), url);
    }
  });

  it("rejects unsupported domains, non-web protocols, and local hosts", () => {
    for (const url of [
      "file:///etc/passwd",
      "ftp://videos.example/file",
      "http://localhost/video",
      "http://server.local/video",
      "http://127.0.0.1/video",
      "http://[::1]/video",
      "https://youtube.com.evil.example/video",
      "https://tiktok.com/video/123",
    ]) {
      assert.throws(
        () => validateYtDlpUrl(url, "youtube"),
        InvalidParameterError,
      );
    }
  });

  it("rejects URLs containing embedded credentials", () => {
    assert.throws(
      () =>
        validateYtDlpUrl(
          "https://user:password@youtube.com/video",
          "youtube",
        ),
      InvalidParameterError,
    );
  });
});
