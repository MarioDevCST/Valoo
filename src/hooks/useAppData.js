import { useCallback, useEffect, useState } from "react";
import { fetchAppData } from "../services/appDataService.js";

const initialState = {
  dashboardAnalytics: {
    annualDeductions: 0,
    annualGross: 0,
    annualNet: 0,
    averageNet: 0,
    averageRetentionRate: 0,
    dominantCompany: "",
    hasData: false,
    highestNetPayroll: null,
    monthlySeries: [],
    payrollCount: 0,
    year: new Date().getFullYear(),
  },
  dashboardMetrics: [],
  upcomingTasks: [],
  aiHighlights: [],
  monthlyPayrolls: [],
  payrollBreakdown: [],
  profileDetails: {
    employee: "",
    role: "",
    contract: "",
    company: "",
    salaryBand: "",
    location: "",
    goals: [],
  },
};

export function useAppData(userId) {
  const [appData, setAppData] = useState(initialState);
  const [isLoading, setIsLoading] = useState(true);
  const [source, setSource] = useState("demo");
  const [error, setError] = useState(null);
  const [lastSync, setLastSync] = useState(null);

  const applyResult = useCallback((result) => {
    setAppData(result.data);
    setSource(result.source);
    setError(result.error);
    setLastSync(result.syncedAt);
    setIsLoading(false);
  }, []);

  const refreshData = useCallback(async () => {
    setIsLoading(true);
    const result = await fetchAppData(userId);
    applyResult(result);
  }, [applyResult, userId]);

  useEffect(() => {
    let isMounted = true;

    async function loadInitialData() {
      const result = await fetchAppData(userId);

      if (isMounted) {
        applyResult(result);
      }
    }

    loadInitialData();

    return () => {
      isMounted = false;
    };
  }, [applyResult, userId]);

  return {
    appData,
    error,
    isLoading,
    lastSync,
    refreshData,
    source,
  };
}
