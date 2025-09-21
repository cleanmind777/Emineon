'use client';

import { useState, useEffect } from 'react';

export function useJobsList() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [hasSearchQuery, setHasSearchQuery] = useState(false);

  useEffect(() => {
    const loadAllJobs = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const apiResponse = await fetch('/api/jobs', {
          headers: { 'Content-Type': 'application/json' }
        });
        if (apiResponse.ok) {
          const apiData = await apiResponse.json();
          const jobsData = apiData.jobs || apiData.data || [];
          setJobs(jobsData);
        } else {
          setError('Failed to load jobs from database');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load jobs');
      } finally {
        setIsLoading(false);
      }
    };
    loadAllJobs();
  }, []);

  const handleSearch = (results: any[], hasQuery: boolean) => {
    setSearchResults(results);
    setHasSearchQuery(hasQuery);
  };

  const displayJobs = hasSearchQuery ? searchResults : jobs;

  return {
    jobs: displayJobs,
    isLoading,
    error,
    handleSearch,
    hasSearchQuery,
    totalJobs: jobs.length,
    searchResultsCount: searchResults.length,
    reload: async () => {
      try {
        const apiResponse = await fetch('/api/jobs', {
          headers: { 'Content-Type': 'application/json' }, cache: 'no-store'
        });
        if (apiResponse.ok) {
          const apiData = await apiResponse.json();
          const jobsData = apiData.jobs || apiData.data || [];
          setJobs(jobsData);
        }
      } catch {}
    },
    removeFromList: (id: string) => {
      setJobs(prev => prev.filter(j => j.id !== id));
      setSearchResults(prev => prev.filter(j => j.id !== id));
    }
  };
}


