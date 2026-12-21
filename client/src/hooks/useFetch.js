import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client';

// Loads JSON from the API whenever the URL changes.
// Results are stored with the URL they belong to, so an old, slow
// response can never show up on a newer page.
export function useFetch(url) {
  const [result, setResult] = useState({ url: null, data: null, error: null });

  useEffect(() => {
    if (!url) return undefined;
    let active = true;
    api.get(url)
      .then((res) => active && setResult({ url, data: res.data, error: null }))
      .catch((err) => active && setResult({ url, data: null, error: errorMessage(err) }));
    return () => {
      active = false;
    };
  }, [url]);

  const current = result.url === url;
  return {
    data: current ? result.data : null,
    error: current ? result.error : null,
    loading: Boolean(url) && !current,
  };
}
