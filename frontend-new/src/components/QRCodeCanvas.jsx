import React, { useEffect, useRef } from 'react';
import QRCode from 'qrcode';

export default function QRCodeCanvas({ value, size = 180 }) {
  const ref = useRef(null);

  useEffect(() => {
    let cancelled = false;
    async function draw() {
      if (!value) return;
      const canvas = ref.current;
      if (!canvas) return;

      canvas.width = size;
      canvas.height = size;

      await QRCode.toCanvas(canvas, value, {
        width: size,
        margin: 1,
        errorCorrectionLevel: 'M'
      });

      if (cancelled) return;
    }

    draw();
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  return <canvas ref={ref} className="bg-white rounded" />;
}


