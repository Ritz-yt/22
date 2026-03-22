import { useEffect, useState } from 'react';
import { useEffect, useState } from 'react';
import { useDataCache } from '../context/DataCacheContext';
import { supabase } from '../lib/supabase';

export interface ComplianceDocument {
  id: string;
  reminder_type: string;
  document_name: string;
  expiry_date: string;
  status: string;
  document_url: string;
  created_at: string;
  last_reminder_sent_at: string | null;
}

export function useComplianceDocumentsWithCache(userId: string | null) {
  const { getCachedData, cache, forceRefetch } = useDataCache();
  const cacheKey = userId ? `compliance_documents_${userId}` : null;
  const cachedEntry = cacheKey ? cache[cacheKey] : undefined;
  const [loading, setLoading] = useState(() => Boolean(cacheKey && !cachedEntry));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId || !cacheKey) {
      setLoading(false);
      return;
    }

    const fetchDocuments = async () => {
      if (!cachedEntry) {
        setLoading(true);
      }

      try {
        await getCachedData(cacheKey, async () => {
          const { data, error: fetchError } = await supabase
            .from('tax_reminders')
            .select('*')
            .eq('contractor_id', userId)
            .order('expiry_date', { ascending: true });

          if (fetchError) throw fetchError;
          return data || [];
        });

        setError(null);
      } catch (err: any) {
        setError(err.message || 'Failed to load documents');
      } finally {
        setLoading(false);
      }
    };

    fetchDocuments();
  }, [userId]);

  return {
    documents: ((cacheKey && cache[cacheKey]?.data) || []) as ComplianceDocument[],
    loading,
    error,
    refetch: async () => {
      if (!cacheKey) return;
      forceRefetch(cacheKey);
      setLoading(true);
    },
  };
}
