import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client';

// Loads JSON from the API whenever the URL changes, and again when reload() is called.
// Results are stored with the URL they belong to, so an old, slow response can
// never show up on a newer page. While reloading, the previous data stays on screen.
export function useFetch(url) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({ key: null, url: null, data: null, error: null });
  const key = `${url}#${version}`;

  useEffect(() => {
    if (!url) return undefined;
    let active = true;
    api.get(url)
      .then((res) => active && setResult({ key, url, data: res.data, error: null }))
      .catch((err) => active && setResult({ key, url, data: null, error: errorMessage(err) }));
    return () => {
      active = false;
    };
  }, [url, key]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const sameUrl = result.url === url;
  return {
    data: sameUrl ? result.data : null,
    error: sameUrl ? result.error : null,
    loading: Boolean(url) && result.key !== key,
    reload,
  };
}
