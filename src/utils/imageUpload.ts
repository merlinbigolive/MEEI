export function processUploadedImage(
  file: File,
  maxDimension: number,
  quality = 0.85
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read image file'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Empty image data'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        const { width, height } = img;
        const scale = Math.min(1, maxDimension / Math.max(width, height));
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function extractVideoThumbnailAndDuration(file: File): Promise<{
  durationLabel: string;
  posterDataUrl: string;
}> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let finished = false;
    const finish = (durationSec: number, posterDataUrl = '') => {
      if (finished) return;
      finished = true;
      URL.revokeObjectURL(objectUrl);
      const mins = Math.floor(Math.max(0, durationSec) / 60);
      const secs = Math.floor(Math.max(0, durationSec) % 60);
      const durationLabel =
        durationSec > 0
          ? `${mins}:${String(secs).padStart(2, '0')}`
          : '0:30';
      resolve({ durationLabel, posterDataUrl });
    };

    const timer = window.setTimeout(() => finish(0, ''), 4000);

    video.onerror = () => {
      window.clearTimeout(timer);
      finish(0, '');
    };

    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) ? video.duration : 0;
      const seekTime = dur > 0.6 ? Math.min(1, dur * 0.25) : 0;
      video.currentTime = seekTime;
    };

    video.onseeked = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(video.duration) ? video.duration : 0;
      try {
        const vw = video.videoWidth || 480;
        const vh = video.videoHeight || 270;
        const scale = Math.min(1, 480 / Math.max(vw, vh));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(vw * scale));
        canvas.height = Math.max(1, Math.round(vh * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          finish(dur, canvas.toDataURL('image/jpeg', 0.65));
          return;
        }
      } catch {
        // Ignore canvas errors
      }
      finish(dur, '');
    };

    video.src = objectUrl;
  });
}
