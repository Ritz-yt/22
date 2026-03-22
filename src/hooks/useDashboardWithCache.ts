import { useEffect, useState } from 'react';
import { useEffect, useState } from 'react';
import { useDataCache } from '../context/DataCacheContext';
import { supabase } from '../lib/supabase';
import type { ComplianceStatus, ContractStatus, FinancialSummary } from '../types/empowise';

interface DashboardData {
  complianceAlerts: ComplianceStatus[];
  activeContracts: ContractStatus[];
  financialData: FinancialSummary | null;
  subscriptionTier: string;
}

const DEFAULT_DASHBOARD_DATA: DashboardData = {
  complianceAlerts: [],
  activeContracts: [],
  financialData: null,
  subscriptionTier: 'pro',
};

export function useDashboardWithCache(userId: string | null, contractorId: string | null) {
  const { getCachedData, cache, forceRefetch } = useDataCache();
  const cacheKey = userId && contractorId ? `dashboard_${contractorId}` : null;
  const cachedEntry = cacheKey ? cache[cacheKey] : undefined;
  const [loading, setLoading] = useState(() => Boolean(cacheKey && !cachedEntry));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId || !contractorId || !cacheKey) {
      setLoading(false);
      return;
    }

    const loadDashboardData = async () => {
      if (!cachedEntry) {
        setLoading(true);
      }

      try {
        await getCachedData(cacheKey, async () => {
          const [remindersResult, contractsResult, subscriptionResult] = await Promise.all([
            supabase
              .from('tax_reminders')
              .select('*')
              .eq('contractor_id', contractorId)
              .order('expiry_date', { ascending: true })
              .limit(5),
            supabase
              .from('contracts')
              .select(`
                id,
                contract_number,
                client_name,
                contract_amount,
                status,
                contract_milestones (
                  id,
                  status
                )
              `)
              .eq('contractor_id', contractorId)
              .eq('status', 'active')
              .limit(5),
            supabase
              .from('contractor_subscriptions')
              .select('tier')
              .eq('contractor_id', userId)
              .maybeSingle(),
          ]);

          if (remindersResult.error) throw remindersResult.error;
          if (contractsResult.error) throw contractsResult.error;

          const complianceAlerts = (remindersResult.data || []).map((reminder) => {
            const expiryDate = new Date(reminder.expiry_date);
            const today = new Date();
            const daysLeft = Math.ceil((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

            return {
              reminder_type: reminder.reminder_type,
              document_name: reminder.document_name,
              expiry_date: reminder.expiry_date,
              status: daysLeft <= 7 ? 'critical' : daysLeft <= 30 ? 'warning' : 'ok',
              days_until_expiry: daysLeft,
            } as ComplianceStatus;
          });

          const activeContracts = (contractsResult.data || []).map((contract) => {
            const milestones = (contract.contract_milestones || []) as any[];
            const totalMilestones = milestones.length;
            const completedMilestones = milestones.filter((milestone) => milestone.status === 'paid').length;
            const progress = totalMilestones > 0 ? Math.round((completedMilestones / totalMilestones) * 100) : 0;

            return {
              contract_id: contract.id,
              contract_number: contract.contract_number,
              client_name: contract.client_name,
              total_amount: contract.contract_amount,
              progress_percentage: progress,
              active_milestones_count: totalMilestones - completedMilestones,
            } as ContractStatus;
          });

          const financialData: FinancialSummary = {
            current_month_income: 45000000,
            current_month_expenses: 28000000,
            net_profit: 17000000,
            tax_owed: 2700000,
            net_payable: 14300000,
            tax_filing_ready: true,
          };

          return {
            complianceAlerts,
            activeContracts,
            financialData,
            subscriptionTier: subscriptionResult.data?.tier || 'pro',
          };
        });

        setError(null);
      } catch (err: any) {
        setError(err.message || 'Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, [userId, contractorId]);

  const dashboardData = (cacheKey && cache[cacheKey]?.data) || DEFAULT_DASHBOARD_DATA;

  return {
    ...dashboardData,
    loading,
    error,
    refetch: async () => {
      if (!cacheKey) return;
      forceRefetch(cacheKey);
      setLoading(true);
    },
  };
}
