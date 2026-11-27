'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ConfirmDialog from '@/components/ConfirmDialog';
import ErrorBox from '@/components/ErrorBox';
import ProductDetail from '@/components/ProductDetail';
import ProductForm from '@/components/ProductForm';
import { request } from '@/lib/api';
import { clearAccessToken, decodeToken, useAccessToken } from '@/lib/auth';
import type { JwtPayload, Product } from '@/lib/types';

type ProductPayload = Omit<Product, 'id'>;

function displayCode(code: string): string {
  return code || '(sin código)';
}

function sessionFromToken(token: string): JwtPayload | null {
  try {
    return decodeToken(token);
  } catch {
    return null;
  }
}

export default function ProductsPage() {
  const router = useRouter();
  const token = useAccessToken() ?? '';
  const user = token ? sessionFromToken(token) : null;
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [success, setSuccess] = useState('');
  const [formProduct, setFormProduct] = useState<Product | null | undefined>(undefined);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [deleteProduct, setDeleteProduct] = useState<Product | null>(null);

  async function refreshProducts(accessToken: string) {
    try {
      setProducts(await request<Product[]>('/products', { token: accessToken }));
    } catch (loadError: unknown) {
      setError(loadError);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!token) {
      router.replace('/login');
      return;
    }
    if (!sessionFromToken(token)) {
      clearAccessToken();
      router.replace('/login');
      return;
    }
    const controller = new AbortController();
    request<Product[]>('/products', { token, signal: controller.signal })
      .then(setProducts)
      .catch((loadError: unknown) => {
        if (!controller.signal.aborted) setError(loadError);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [router, token]);

  function logout() {
    clearAccessToken();
    router.replace('/login');
  }

  async function saveProduct(payload: ProductPayload) {
    if (!token || !user) return;
    setPending(true);
    setError(null);
    setSuccess('');
    try {
      if (formProduct) {
        await request<Product>(`/products/${encodeURIComponent(formProduct.id)}`, {
          method: 'PATCH',
          token,
          body: payload,
        });
        setSuccess('Producto actualizado.');
      } else {
        await request<Product>('/products', { method: 'POST', token, body: payload });
        setSuccess('Producto creado.');
      }
      setFormProduct(undefined);
      await refreshProducts(token);
    } catch (saveError: unknown) {
      setError(saveError);
    } finally {
      setPending(false);
    }
  }

  async function confirmDelete() {
    if (!deleteProduct || !token) return;
    setPending(true);
    setError(null);
    setSuccess('');
    try {
      await request(`/products/${encodeURIComponent(deleteProduct.id)}`, {
        method: 'DELETE',
        token,
      });
      setDeleteProduct(null);
      setSuccess('Producto eliminado.');
      await refreshProducts(token);
    } catch (deleteError: unknown) {
      setError(deleteError);
    } finally {
      setPending(false);
    }
  }

  const isAdmin = user?.role === 'admin';

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <h1 className="text-lg font-semibold">Catálogo UPC</h1>
          <div className="flex items-center gap-3 text-sm">
            {user && (
              <span className="text-slate-600">
                <span className="font-medium text-slate-900">{user.username}</span>
                <span className="ml-2">{user.role}</span>
              </span>
            )}
            <button
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
              onClick={logout}
              type="button"
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6">
        {success && (
          <p className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-600" role="status">
            {success}
          </p>
        )}
        <ErrorBox error={error} />

        {formProduct !== undefined && isAdmin && user && token && (
          <ProductForm
            error={error}
            initialProduct={formProduct ?? undefined}
            key={formProduct?.id ?? 'new-product'}
            onCancel={() => {
              setFormProduct(undefined);
              setError(null);
            }}
            onSubmit={saveProduct}
            pending={pending}
            products={products}
            token={token}
            username={user.username}
          />
        )}

        <section className="rounded-md border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-4">
            <div>
              <h2 className="text-base font-semibold">Productos</h2>
              <p className="mt-1 text-sm text-slate-500">
                {loading ? 'Cargando...' : `${products.length} productos`}
              </p>
            </div>
            {isAdmin && (
              <button
                className="rounded-md bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:opacity-50"
                disabled={pending || loading || formProduct !== undefined}
                onClick={() => {
                  setError(null);
                  setFormProduct(null);
                }}
                type="button"
              >
                Crear producto
              </button>
            )}
          </div>

          {loading ? (
            <p className="px-4 py-8 text-sm text-slate-500">Cargando...</p>
          ) : products.length === 0 ? (
            <p className="px-4 py-8 text-sm text-slate-500">No hay productos</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left">
                <thead className="bg-slate-100 text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-medium">Descripción</th>
                    <th className="px-4 py-3 font-medium">UPC</th>
                    <th className="px-4 py-3 font-medium">Categoría</th>
                    <th className="px-4 py-3 font-medium">Subcategoría</th>
                    <th className="px-4 py-3 font-medium">Fecha de alta</th>
                    <th className="px-4 py-3 font-medium">Actualizado</th>
                    <th className="px-4 py-3 font-medium">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr className="border-t border-slate-200" key={product.id}>
                      <td className="max-w-xs px-4 py-3 text-sm text-slate-900">
                        {product.upcDescription || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-sm">
                        {product.upcCode}
                      </td>
                      <td className="px-4 py-3 text-sm">{displayCode(product.categoryCode)}</td>
                      <td className="px-4 py-3 text-sm">{displayCode(product.subCategoryCode)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600">
                        {product.dateAdded}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600">
                        {product.updatedDate}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
                            onClick={() => setDetailId(product.id)}
                            type="button"
                          >
                            Detalle
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
                                disabled={pending}
                                onClick={() => {
                                  setError(null);
                                  setFormProduct(product);
                                }}
                                type="button"
                              >
                                Editar
                              </button>
                              <button
                                className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                                disabled={pending}
                                onClick={() => setDeleteProduct(product)}
                                type="button"
                              >
                                Eliminar
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {token && (
        <ProductDetail
          key={detailId ?? 'no-detail'}
          onClose={() => setDetailId(null)}
          productId={detailId}
          token={token}
        />
      )}
      <ConfirmDialog
        message={
          deleteProduct
            ? `¿Eliminar “${deleteProduct.upcDescription || deleteProduct.upcCode}”? Esta acción no se puede deshacer.`
            : ''
        }
        onCancel={() => setDeleteProduct(null)}
        onConfirm={() => void confirmDelete()}
        open={deleteProduct !== null}
        pending={pending}
        title="Confirmar eliminación"
      />
    </div>
  );
}