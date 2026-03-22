import { useEffect, useState } from 'react';
import { useEffect, useState } from 'react';
import { useDataCache } from '../context/DataCacheContext';
import { supabase } from '../lib/supabase';

export interface CachedContractorProfile {
  id: string;
  user_id: string;
  company_name: string;
  registration_number: string;
  company_type: string;
  industry_category: string;
  contact_person: string;
  phone: string;
  email: string;
  company_description: string;
  years_in_business: number;
  market_code: string;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

export function useContractorProfileWithCache(userId: string | null) {
  const { getCachedData, cache, forceRefetch, updateCache } = useDataCache();
  const cacheKey = userId ? `contractor_profile_${userId}` : null;
  const cachedEntry = cacheKey ? cache[cacheKey] : undefined;
  const [loading, setLoading] = useState(() => Boolean(userId && !cachedEntry));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId || !cacheKey) {
      setLoading(false);
      return;
    }

    const fetchProfile = async () => {
      if (!cachedEntry) {
        setLoading(true);
      }

      try {
        await getCachedData(cacheKey, async () => {
          const { data, error: fetchError } = await supabase
            .from('contractor_profiles')
            .select('*')
            .eq('user_id', userId)
            .maybeSingle();

          if (fetchError) throw fetchError;
          return data || null;
        });

        setError(null);
      } catch (err: any) {
        setError(err.message || 'Failed to load contractor profile');
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [userId]);

  const profile = (cacheKey && cache[cacheKey]?.data) || null;

  return {
    profile: profile as CachedContractorProfile | null,
    contractorId: profile?.id || null,
    exists: Boolean(profile),
    loading,
    error,
    refetch: async () => {
      if (!cacheKey) return;
      forceRefetch(cacheKey);
      setLoading(true);
    },
    updateProfile: (nextProfile: CachedContractorProfile | null) => {
      if (!cacheKey) return;
      updateCache(cacheKey, nextProfile);
      setError(null);
      setLoading(false);
    },
  };
}
