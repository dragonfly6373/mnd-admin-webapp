import { useEffect, useRef, useState } from 'react';
import { Alert, Button } from '@common/components/ui';

const INTERVAL_MS = 300;

/**
 * Camera scan with the browser's native `BarcodeDetector` (qr_code). Rendered only when `canScanWithCamera()` is true.
 * The first code read is handed to `onScan` and the camera stops; nothing is logged or stored. The stream is stopped on
 * close and on unmount.
 */
export function TicketScanner({ onScan, onClose }) {
  const video = useRef(null);
  const [problem, setProblem] = useState(null);

  useEffect(() => {
    let stream = null;
    let timer = null;
    let stopped = false;
    const stop = () => {
      stopped = true;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
    (async () => {
      try {
        const detector = new globalThis.BarcodeDetector({ formats: ['qr_code'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        if (video.current) {
          video.current.srcObject = stream;
          await video.current.play?.();
        }
        timer = setInterval(async () => {
          try {
            const [hit] = await detector.detect(video.current);
            if (hit?.rawValue && !stopped) {
              stop();
              onScan(hit.rawValue);
            }
          } catch {
            // A frame that cannot be read is skipped; the next tick tries again.
          }
        }, INTERVAL_MS);
      } catch {
        setProblem('The camera could not be opened. Allow camera access for this site, or type the ticket code instead.');
      }
    })();
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one camera session per mount
  }, []);

  return (
    <div className="stack">
      {problem ? <Alert tone="warning" live="assertive">{problem}</Alert> : <video ref={video} className="scan-video" muted playsInline aria-label="Camera view" />}
      <Button onClick={onClose}>Stop camera</Button>
    </div>
  );
}
