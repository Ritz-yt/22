import { useEffect, useState } from 'react';
import { useEffect, useState } from 'react';
import { useDataCache } from '../context/DataCacheContext';
import { supabase } from '../lib/supabase';

export interface Tender {
  id: string;
  client_name: string;
  client_type: 'government' | 'ngo' | 'private';
  description: string;
  budget: number;
  currency: string;
  start_date: string;
  end_date: string;
  document_url: string;
  created_at: string;
}

export function useTendersWithCache() {
  const { getCachedData, cache, forceRefetch } = useDataCache();
  const cacheKey = 'tenders_all';
  const cachedEntry = cache[cacheKey];
  const [loading, setLoading] = useState(() => !cachedEntry);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchTenders = async () => {
      if (!cachedEntry) {
        setLoading(true);
      }

      try {
        await getCachedData(cacheKey, async () => {
          const { data, error: fetchError } = await supabase
            .from('tenders')
            .select('*')
            .order('created_at', { ascending: false });

          if (fetchError) throw fetchError;
          return data || [];
        });

        setError(null);
      } catch (err: any) {
        setError(err.message || 'Failed to load tenders');
      } finally {
        setLoading(false);
      }
    };

    fetchTenders();
  }, []);

  return {
    tenders: (cache[cacheKey]?.data || []) as Tender[],
    loading,
    error,
    refetch: async () => {
      forceRefetch(cacheKey);
      setLoading(true);
    },
  };
}
