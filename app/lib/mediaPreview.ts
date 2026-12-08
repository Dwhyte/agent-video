import { mediaKind } from "~/lib/folderMedia";
import type { VideoProbe } from "~/lib/pickReel";

export function formatTimestamp(seconds: number): string {
  const wholeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(wholeSeconds / 60);
  const remainingSeconds = wholeSeconds % 60;

  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
}

export function mediaBadgeLabel(
  filename: string,
  duration: number | null,
  fallback: string,
): string {
  if (duration != null) {
    return formatTimestamp(duration);
  }

  const extension = filename.split(".").pop()?.trim().toUpperCase() ?? "";

  if (
    extension.length > 0 &&
    extension.length <= 4 &&
    extension !== filename.toUpperCase()
  ) {
    return extension;
  }

  return fallback;
}

export async function decodeObjectUrl(url: string): Promise<boolean> {
  const image = new Image();

  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Image failed to load."));
      image.src = url;
    });
  } catch {
    return false;
  }

  try {
    if (typeof image.decode === "function") {
      await image.decode();
    }
  } catch {
    // The load event already confirmed the file can be shown.
  }

  return true;
}


/** Reads a local video's length and frame size from its metadata. Gives up after `timeoutMs`. */
export async function probeVideo(file: File, timeoutMs = 8000): Promise<VideoProbe> {
  const none: VideoProbe = { duration: null, width: null, height: null };

  if (mediaKind(file) !== "video") {
    return none;
  }

  return new Promise((resolve) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    video.preload = "metadata";
    video.muted = true;
    let done = false;

    const finish = (probe: VideoProbe): void => {
      if (done) {
        return;
      }

      done = true;
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      video.removeAttribute("src");
      video.load();
      resolve(probe);
    };

    const timer = setTimeout(() => finish(none), timeoutMs);

    video.onloadedmetadata = () => {
      finish({
        duration: Number.isFinite(video.duration) ? video.duration : null,
        width: video.videoWidth || null,
        height: video.videoHeight || null,
      });
    };
    video.onerror = () => finish(none);
    video.src = url;
  });
}

/**
 * A small JPEG of an image for upload-strip tiles, decoded off the main thread at tile size
 * (220px tall covers a 2x 56×100 tile). GIFs give their first frame. Null when the browser can't
 * decode the format (HEIC in Chrome, for one); callers fall back to the full file.
 */
export async function imageThumbnail(file: File, height = 220): Promise<string | null> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") {
    return null;
  }

  try {
    const bitmap = await createImageBitmap(file, { resizeHeight: height, resizeQuality: "medium" });
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    return blob ? URL.createObjectURL(blob) : null;
  } catch {
    return null;
  }
}

export async function captureVideoPoster(file: File): Promise<string | null> {
  if (mediaKind(file) !== "video" || typeof document === "undefined") {
    return null;
  }

  const video = document.createElement("video");
  const sourceUrl = URL.createObjectURL(file);

  try {
    const blob = await new Promise<Blob | null>((resolve) => {
      let settled = false;
      const finish = (value: Blob | null): void => {
        if (settled) {
          return;
        }

        settled = true;
        window.clearTimeout(timer);
        resolve(value);
      };
      const timer = window.setTimeout(() => finish(null), 8000);

      const paint = (): void => {
        if (video.videoWidth === 0 || video.videoHeight === 0) {
          finish(null);
          return;
        }

        const longest = Math.max(video.videoWidth, video.videoHeight);
        const scale = Math.min(1, 720 / longest);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        const context = canvas.getContext("2d");

        if (!context) {
          finish(null);
          return;
        }

        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((next) => finish(next), "image/jpeg", 0.82);
      };

      video.muted = true;
      video.playsInline = true;
      video.preload = "auto";
      video.onerror = () => finish(null);
      video.onloadeddata = () => {
        const duration = Number.isFinite(video.duration) ? video.duration : 0;
        const time = duration > 0.2 ? Math.min(1, duration * 0.1) : 0;

        if (Math.abs(video.currentTime - time) < 0.01) {
          paint();
          return;
        }

        video.addEventListener("seeked", paint, { once: true });

        try {
          video.currentTime = time;
        } catch {
          paint();
        }
      };
      video.src = sourceUrl;
    });

    if (!blob) {
      return null;
    }

    const posterUrl = URL.createObjectURL(blob);

    if (!(await decodeObjectUrl(posterUrl))) {
      URL.revokeObjectURL(posterUrl);
      return null;
    }

    return posterUrl;
  } finally {
    URL.revokeObjectURL(sourceUrl);
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
}
