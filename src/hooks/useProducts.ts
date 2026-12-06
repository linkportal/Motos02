import { useState, useEffect, useCallback, useMemo } from 'react';
import { ProductRepository } from '@/lib/db/repository/ProductRepository';
import { FallbackTransport } from '@/lib/db/transport/FallbackTransport';
import { extractErrorMessage } from '@/lib/db/utils';
import { useBrand } from '@/hooks/useBrand';
import type { MotorcycleProduct, ProductCategory } from '@/types/product';

export function useProducts() {
  const [products, setProducts] = useState<MotorcycleProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { brand } = useBrand();

  // Memoiza repositório para evitar recriação a cada render
  const repo = useMemo(() => new ProductRepository(new FallbackTransport()), []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await repo.getAllActive(brand);
      setProducts(data);
    } catch (err) {
      console.error('[useProducts] catch:', err);
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [repo, brand]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  return { products, loading, error, refetch: fetchProducts };
}

export function useProduct(id: number | undefined) {
  const [product, setProduct] = useState<MotorcycleProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const repo = useMemo(() => new ProductRepository(new FallbackTransport()), []);

  const fetchProduct = useCallback(async () => {
    if (!id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await repo.getById(id);
      setProduct(data);
    } catch (err) {
      console.error('[useProduct] catch:', err);
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProduct();
  }, [fetchProduct]);

  return { product, loading, error, refetch: fetchProduct };
}

export function useCategories() {
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const { brand } = useBrand();

  const repo = useMemo(() => new ProductRepository(new FallbackTransport()), []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      setCategories([]); // limpa categorias antigas ao trocar de loja
      try {
        const data = await repo.getCategories(brand);
        setCategories(data);
      } catch {
        // falha silenciosa para categorias
      } finally {
        setLoading(false);
      }
    })();
  }, [repo, brand]);

  return { categories, loading };
}