'use client';

import { useEffect, useState } from 'react';
import { request } from '@/lib/api';
import type { Product } from '@/lib/types';
import ErrorBox from './ErrorBox';

type ProductDetailProps = {
  productId: string | null;
  token: string;
  onClose: () => void;
};

function displayDate(value: string): string {
  return value;
}

export default function ProductDetail({ productId, token, onClose }: ProductDetailProps) {
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!productId) return;
    const controller = new AbortController();
    request<Product>(`/products/${encodeURIComponent(productId)}`, {
      token,
      signal: controller.signal,
    })
      .then(setProduct)
      .catch((nextError: unknown) => {
        if (!controller.signal.aborted) setError(nextError);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [productId, token]);

  useEffect(() => {
    if (!productId) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [productId, onClose]);

  if (!productId) return null;

  const fields: Array<[string, string | undefined]> = [
    ['UPC', product?.upcCode],
    ['Descripción', product?.upcDescription],
    ['Categoría', product?.categoryCode || '(sin código)'],
    ['Subcategoría', product?.subCategoryCode || '(sin código)'],
    ['Fecha de alta', product?.dateAdded ? displayDate(product.dateAdded) : undefined],
    ['Última actualización', product?.updatedDate ? displayDate(product.updatedDate) : undefined],
    ['Agregado por', product?.addedBy],
    ['Modificado por', product?.modifiedBy],
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
      <section
        aria-labelledby="detail-title"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-md overflow-auto rounded-md border border-slate-200 bg-white p-6"
        role="dialog"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold text-slate-900" id="detail-title">
            Detalle del producto
          </h2>
          <button
            aria-label="Cerrar detalle"
            className="rounded-md border border-slate-300 bg-white px-3 py-1 text-sm text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
            onClick={onClose}
            type="button"
          >
            Cerrar
          </button>
        </div>
        {loading && <p className="mt-5 text-sm text-slate-500">Cargando...</p>}
        <div className="mt-5">
          <ErrorBox error={error} />
        </div>
        {product && (
          <dl className="mt-5 divide-y divide-slate-200">
            {fields.map(([label, value]) => (
              <div className="grid grid-cols-[minmax(8rem,0.8fr)_1.2fr] gap-3 py-3" key={label}>
                <dt className="text-sm text-slate-500">{label}</dt>
                <dd className={`break-words text-sm text-slate-900 ${label === 'UPC' ? 'font-mono' : ''}`}>
                  {value ?? '—'}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </div>
  );
}