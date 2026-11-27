'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { request } from '@/lib/api';
import { utcNow } from '@/lib/dates';
import type { Category, Product, SubCategory } from '@/lib/types';
import ErrorBox from './ErrorBox';

const emptyCodeOption = '__EMPTY_CODE__';

type ProductPayload = Omit<Product, 'id'>;

type ProductFormProps = {
  token: string;
  username: string;
  products: Product[];
  initialProduct?: Product;
  pending: boolean;
  error: unknown;
  onSubmit: (payload: ProductPayload) => Promise<void>;
  onCancel: () => void;
};

function categoryValue(code: string): string {
  return code === '' ? emptyCodeOption : code;
}

function actualCode(value: string): string {
  return value === emptyCodeOption ? '' : value;
}

function displayCode(code: string): string {
  return code === '' ? '(sin código)' : code;
}

export default function ProductForm({
  token,
  username,
  products,
  initialProduct,
  pending,
  error,
  onSubmit,
  onCancel,
}: ProductFormProps) {
  const [description, setDescription] = useState(initialProduct?.upcDescription ?? '');
  const [upcCode, setUpcCode] = useState(initialProduct?.upcCode ?? '');
  const [categories, setCategories] = useState<Category[]>([]);
  const [subCategories, setSubCategories] = useState<SubCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState(
    initialProduct ? categoryValue(initialProduct.categoryCode) : '',
  );
  const [selectedSubCategory, setSelectedSubCategory] = useState(
    initialProduct ? categoryValue(initialProduct.subCategoryCode) : '',
  );
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadedSubCategoryCode, setLoadedSubCategoryCode] = useState<string | null>(null);
  const [formError, setFormError] = useState<unknown>(null);
  const [duplicateWarning, setDuplicateWarning] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    request<Category[]>('/categories', { token, signal: controller.signal })
      .then(setCategories)
      .catch((nextError: unknown) => {
        if (!controller.signal.aborted) setFormError(nextError);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingCategories(false);
      });
    return () => controller.abort();
  }, [token]);

  const categoryCode = selectedCategory === '' ? null : actualCode(selectedCategory);
  const loadingSubCategories = categoryCode !== null && loadedSubCategoryCode !== categoryCode;

  useEffect(() => {
    if (categoryCode === null) return;
    const controller = new AbortController();
    const path = `/categories/subcategories?categoryCode=${encodeURIComponent(categoryCode)}`;
    request<SubCategory[]>(path, { token, signal: controller.signal })
      .then((items) => {
        setSubCategories(items);
      })
      .catch((nextError: unknown) => {
        if (!controller.signal.aborted) setFormError(nextError);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedSubCategoryCode(categoryCode);
      });
    return () => controller.abort();
  }, [categoryCode, token]);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !pending) onCancel();
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onCancel, pending]);

  function handleCategoryChange(value: string) {
    setSelectedCategory(value);
    setSelectedSubCategory('');
    setSubCategories([]);
    setLoadedSubCategoryCode(null);
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setDuplicateWarning('');

    if (!/^\d{12}$/.test(upcCode)) {
      setFormError(new Error('El UPC debe contener exactamente 12 dígitos numéricos.'));
      return;
    }
    if (!selectedCategory) {
      setFormError(new Error('El campo categoryCode es obligatorio.'));
      return;
    }
    if (!selectedSubCategory) {
      setFormError(new Error('El campo subCategoryCode es obligatorio.'));
      return;
    }

    const duplicate = products.find((product) => product.upcCode === upcCode && product.id !== initialProduct?.id);
    if (duplicate) {
      setDuplicateWarning(`El UPC ${upcCode} ya está en el catálogo. No se envió la petición.`);
      return;
    }

    const now = utcNow();
    await onSubmit({
      upcDescription: description,
      upcCode,
      categoryCode: actualCode(selectedCategory),
      subCategoryCode: actualCode(selectedSubCategory),
      dateAdded: initialProduct?.dateAdded ?? now,
      updatedDate: now,
      addedBy: initialProduct?.addedBy ?? username,
      modifiedBy: username,
    });
  }

  const inputClass =
    'w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500';
  const selectClass = `${inputClass} disabled:cursor-not-allowed disabled:bg-slate-100`;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !pending) onCancel();
      }}
    >
      <section
        aria-labelledby="product-form-title"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-md border border-slate-200 bg-white p-5"
        role="dialog"
      >
        <h2 className="text-lg font-semibold text-slate-900" id="product-form-title">
          {initialProduct ? 'Editar producto' : 'Nuevo producto'}
        </h2>
        <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="upcDescription">
              Descripción
            </label>
            <input
              className={inputClass}
              id="upcDescription"
              onChange={(event) => setDescription(event.target.value)}
              value={description}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="upcCode">
              Código UPC
            </label>
            <input
              autoComplete="off"
              className={`${inputClass} font-mono`}
              id="upcCode"
              inputMode="numeric"
              maxLength={12}
              onChange={(event) => setUpcCode(event.target.value)}
              pattern="[0-9]{12}"
              required
              value={upcCode}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="categoryCode">
              Categoría
            </label>
            <select
              className={selectClass}
              id="categoryCode"
              onChange={(event) => handleCategoryChange(event.target.value)}
              required
              value={selectedCategory}
            >
              <option value="">{loadingCategories ? 'Cargando...' : 'Selecciona una categoría'}</option>
              {categories.map((category, index) => (
                <option key={`${category.categoryCode}-${index}`} value={categoryValue(category.categoryCode)}>
                  {displayCode(category.categoryCode)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="subCategoryCode">
              Subcategoría
            </label>
            <select
              className={selectClass}
              disabled={!selectedCategory || loadingSubCategories}
              id="subCategoryCode"
              onChange={(event) => setSelectedSubCategory(event.target.value)}
              required
              value={selectedSubCategory}
            >
              <option value="">
                {loadingSubCategories
                  ? 'Cargando...'
                  : selectedCategory
                    ? 'Selecciona una subcategoría'
                    : 'Selecciona primero una categoría'}
              </option>
              {subCategories.map((subCategory, index) => (
                <option
                  key={`${subCategory.categoryCode}-${subCategory.subCategoryCode}-${index}`}
                  value={categoryValue(subCategory.subCategoryCode)}
                >
                  {displayCode(subCategory.subCategoryCode)}
                </option>
              ))}
            </select>
          </div>

          {duplicateWarning && (
            <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700" role="alert">
              {duplicateWarning}
            </p>
          )}
          <ErrorBox error={formError ?? error} />

          <div className="flex justify-end gap-3 pt-2">
            <button
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:opacity-50"
              disabled={pending}
              onClick={onCancel}
              type="button"
            >
              Cancelar
            </button>
            <button
              className="rounded-md bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:opacity-50"
              disabled={pending || loadingCategories || loadingSubCategories}
              type="submit"
            >
              {pending ? 'Guardando...' : initialProduct ? 'Guardar cambios' : 'Crear producto'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
