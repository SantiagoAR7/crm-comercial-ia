'use client';

import { useRef, useState, type PointerEvent } from 'react';

const maxPhotos = 2;
const maxPhotoLength = 175000;

async function compressPhoto(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error();
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.72, 0.55, 0.4, 0.25]) {
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.length <= maxPhotoLength) return data;
    }
    throw new Error();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function ReportEvidence() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<number | null>(null);
  const moved = useRef(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [signature, setSignature] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function addPhotos(files: File[]) {
    if (!files.length) return;
    setMessage('');
    if (photos.length + files.length > maxPhotos || files.some(file => file.size > 15_000_000)) {
      setMessage('Puedes adjuntar hasta dos fotos de 15 MB cada una.');
      return;
    }
    setBusy(true);
    try {
      setPhotos([...photos, ...await Promise.all(files.map(compressPhoto))]);
    } catch {
      setMessage('No se pudo preparar una foto. Prueba con una imagen JPEG o PNG.');
    } finally {
      setBusy(false);
    }
  }

  function draw(event: PointerEvent<HTMLCanvasElement>, start: boolean) {
    const target = event.currentTarget;
    const context = target.getContext('2d');
    if (!context) return;
    const bounds = target.getBoundingClientRect();
    const x = (event.clientX - bounds.left) * target.width / bounds.width;
    const y = (event.clientY - bounds.top) * target.height / bounds.height;
    if (start) {
      if (pointer.current !== null) return;
      target.setPointerCapture(event.pointerId);
      pointer.current = event.pointerId;
      moved.current = false;
      context.lineWidth = 3;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.strokeStyle = '#172554';
      context.beginPath();
      context.moveTo(x, y);
    } else if (pointer.current === event.pointerId) {
      moved.current = true;
      context.lineTo(x, y);
      context.stroke();
    }
  }

  function finish(event: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    if (moved.current) setSignature(event.currentTarget.toDataURL('image/png'));
  }

  function clear() {
    const target = canvas.current;
    target?.getContext('2d')?.clearRect(0, 0, target.width, target.height);
    setSignature('');
  }

  return <fieldset className="space-y-3 rounded-lg border border-slate-200 p-3">
    <legend className="px-1 text-sm font-semibold">Fotos y firma del cliente</legend>
    <label className="block text-sm font-semibold">Fotos del trabajo
      <input type="file" accept="image/*" multiple disabled={busy || photos.length >= maxPhotos}
        className="mt-1 block w-full text-sm"
        onChange={event => {
          const files = Array.from(event.currentTarget.files || []);
          event.currentTarget.value = '';
          void addPhotos(files);
        }} />
    </label>
    {busy && <p role="status" className="text-sm">Preparando fotos…</p>}
    {message && <p role="alert" className="text-sm text-amber-900">{message}</p>}
    <ul className="flex flex-wrap gap-3">
      {photos.map((photo, index) => <li key={index} className="space-y-1">
        <input type="hidden" name="reportPhoto" value={photo} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt={`Foto ${index + 1} del trabajo`} className="h-20 w-24 rounded object-cover" />
        <button type="button" className="text-sm font-semibold text-blue-900 underline"
          onClick={() => setPhotos(photos.filter((_, position) => position !== index))}>Quitar foto {index + 1}</button>
      </li>)}
    </ul>
    <label className="block text-sm font-semibold">Nombre de quien firma
      <input name="reportSigner" maxLength={120} required={Boolean(signature)}
        className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
    </label>
    <p id="signature-note" className="text-sm text-slate-600">Firma en el recuadro si el cliente está presente.</p>
    <canvas ref={canvas} width={480} height={150} aria-label="Firma manuscrita" aria-describedby="signature-note"
      className="block w-full max-w-md touch-none rounded-lg border border-slate-300 bg-white"
      onPointerDown={event => draw(event, true)} onPointerMove={event => draw(event, false)}
      onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} />
    <input type="hidden" name="reportSignature" value={signature} />
    <button type="button" className="text-sm font-semibold text-blue-900 underline" onClick={clear}>Borrar firma</button>
    <input type="hidden" name="reportEvidenceBusy" value={busy ? '1' : ''} />
  </fieldset>;
}
