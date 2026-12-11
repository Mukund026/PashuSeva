import React, { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

export default function QRScanner({ onResult, onError }) {
  const regionId = useId().replace(/:/g, '_');
  const scannerRef = useRef(null);
  const [cameraError, setCameraError] = useState('');

  useEffect(() => {
    let active = true;
    const html5Qr = new Html5Qrcode(regionId);
    scannerRef.current = html5Qr;

    html5Qr
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          if (!active || !decodedText) return;
          onResult?.(decodedText);
        },
        () => {
          // Per-frame scan misses are normal; ignore noisy callbacks
        }
      )
      .catch((err) => {
        if (!active) return;
        const msg = err?.message || 'Camera unavailable or permission denied';
        setCameraError(msg);
        onError?.(err);
      });

    return () => {
      active = false;
      if (html5Qr.isScanning) {
        html5Qr.stop().catch(() => {});
      }
    };
  }, [regionId, onResult, onError]);

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file || !scannerRef.current) return;
    try {
      const decoded = await scannerRef.current.scanFile(file, true);
      if (decoded) onResult?.(decoded);
    } catch (err) {
      setCameraError('Could not read QR code from the selected image');
      onError?.(err);
    }
  }

  return (
    <div className="w-full space-y-3">
      <div className="text-sm text-gray-600">Point the camera at the animal QR code or upload a QR image.</div>
      <div id={regionId} className="w-full min-h-[240px] bg-gray-900 rounded-xl overflow-hidden border" />
      {cameraError && (
        <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2">
          {cameraError}
        </div>
      )}
      <div>
        <label className="inline-flex items-center gap-2 text-sm font-medium text-emerald-700 cursor-pointer hover:underline">
          <span>Scan from image file</span>
          <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
        </label>
      </div>
    </div>
  );
}
