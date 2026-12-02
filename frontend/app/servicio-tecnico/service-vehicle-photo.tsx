'use client';

import { useState } from 'react';

export default function VehiclePhoto() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  return <>
    <label className="block">Foto del cuentakilómetros
      <input type="file" required name="photo" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" capture="environment" className="block"
        onChange={async event => {
          const input = event.currentTarget;
          const original = input.files?.[0];
          if (!original) { setStatus('idle'); return; }
          setStatus('loading');
          try {
            const image = await createImageBitmap(original);
            const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(image.width * scale));
            canvas.height = Math.max(1, Math.round(image.height * scale));
            canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
            image.close();
            const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.8));
            if (!jpeg || jpeg.size > 500000) throw new Error('Foto demasiado grande');
            const transfer = new DataTransfer();
            transfer.items.add(new File([jpeg], 'cuentakilometros.jpg', { type: 'image/jpeg' }));
            input.files = transfer.files;
            setStatus('ready');
          } catch {
            input.value = '';
            setStatus('error');
          }
        }} />
    </label>
    {status === 'error' && <p role="alert">No se pudo preparar la foto. Prueba con una imagen JPEG.</p>}
    <button disabled={status !== 'ready'} className="rounded-lg bg-blue-950 px-3 py-2 text-white disabled:opacity-50">Guardar lectura</button>
  </>;
}
