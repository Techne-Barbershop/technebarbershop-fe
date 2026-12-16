"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === "AbortError") ||
    (typeof err === "object" &&
      err !== null &&
      "name" in err &&
      (err as { name?: string }).name === "AbortError")
  );
}

export function useApi<T>(fetcher: (signal?: AbortSignal) => Promise<T>, key: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortControllerRef.current?.abort();
    };
  }, []);

  const execute = useCallback(() => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    fetcherRef.current(controller.signal)
      .then((result) => {
        if (!mountedRef.current || reqId !== requestIdRef.current) return;
        setData(result);
        setError(null);
      })
      .catch((err) => {
        if (isAbortError(err)) return;
        if (!mountedRef.current || reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : "Terjadi kesalahan");
      })
      .finally(() => {
        if (!mountedRef.current || reqId !== requestIdRef.current) return;
        setLoading(false);
      });

    return controller;
  }, []);

  useEffect(() => {
    const controller = execute();
    return () => {
      controller.abort();
    };
  }, [key, execute]);

  const refetch = useCallback(() => {
    execute();
  }, [execute]);

  return { data, loading, error, refetch };
}

export function useApiPath<T>(
  path: string,
  query?: Record<string, string | number | undefined>,
) {
  const key = path + JSON.stringify(query ?? {});
  return useApi<T>((signal) => api<T>(path, { query, signal }), key);
}
