import { useCallback, useEffect, useRef, useState } from 'react';
import { parseError } from '../services/api';

/**
 * Loads data and tracks loading / error state.
 * const { data, meta, loading, error, reload } = useFetch(() => doseApi.today(), []);
 */
export default function useFetch(fetcher, deps = [], { enabled = true } = {}) {
  const [state, setState] = useState({ data: null, meta: null, loading: enabled, error: null });
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await fetcherRef.current();
      setState({ data: res.data, meta: res.meta || null, loading: false, error: null });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: parseError(err).message }));
    }
  }, []);

  useEffect(() => {
    if (enabled) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  return { ...state, reload: load };
}
