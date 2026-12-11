import React, { useRef } from 'react';
import { Download, Printer } from 'lucide-react';
import QRCodeCanvas from './QRCodeCanvas';

export default function QRCodeView({ value, label = '' }) {
  const containerRef = useRef(null);

  function handleDownload() {
    const canvas = containerRef.current?.querySelector('canvas');
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${label || 'animal'}-qr.png`;
    a.click();
  }

  function handlePrint() {
    const canvas = containerRef.current?.querySelector('canvas');
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const win = window.open('', '_blank', 'width=420,height=520');
    if (!win) return;
    win.document.write(`
      <html>
        <head><title>QR Tag ${label}</title></head>
        <body style="font-family:sans-serif;text-align:center;padding:24px;">
          <h2 style="margin-bottom:8px;">PashuMitra Ear Tag</h2>
          <img src="${dataUrl}" style="width:240px;height:240px;" />
          <p style="font-size:20px;font-weight:bold;margin-top:12px;">${label}</p>
          <script>window.onload = function() { window.print(); }</script>
        </body>
      </html>
    `);
    win.document.close();
  }

  return (
    <div ref={containerRef} className="flex flex-col items-center gap-2.5 p-3 bg-white border border-stone-200 rounded-2xl">
      <QRCodeCanvas value={value} />
      {label && <div className="font-mono font-bold text-sm text-slate-800">{label}</div>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-slate-800 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download</span>
        </button>
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print</span>
        </button>
      </div>
    </div>
  );
}
