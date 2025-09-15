'use client';

import { useState, useEffect } from 'react';

export function useAlgoliaJobs() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [hasSearchQuery, setHasSearchQuery] = useState(false);

  // ALWAYS load from DATABASE API (primary data source)
  useEffect(() => {
    const loadAllJobs = async () => {
      setIsLoading(true);
      setError(null);

      try {
        console.log('🔄 Loading jobs from DATABASE API...');
        const apiResponse = await fetch('/api/jobs', {
          headers: {
            'Content-Type': 'application/json',
          }
        });

        if (apiResponse.ok) {
          const apiData = await apiResponse.json();
          if (apiData.success || apiData.jobs) {
            const jobsData = apiData.jobs || apiData.data || [];
            console.log('✅ Loaded jobs from DATABASE:', jobsData.length);
            setJobs(jobsData);
          } else {
            setError(apiData.error || 'Failed to load jobs');
          }
        } else {
          setError('Failed to load jobs from database');
        }
      } catch (err) {
        console.error('Error loading jobs:', err);
        setError(err instanceof Error ? err.message : 'Failed to load jobs');
      } finally {
        setIsLoading(false);
      }
    };

    loadAllJobs();
  }, []); // Load once on mount from DATABASE

  // Handle search results (Algolia ONLY for search)
  const handleSearch = (results: any[], hasQuery: boolean) => {
    setSearchResults(results);
    setHasSearchQuery(hasQuery);
  };

  // Return appropriate jobs based on search state
  const displayJobs = hasSearchQuery ? searchResults : jobs;

  return {
    jobs: displayJobs,
    isLoading,
    error,
    handleSearch,
    hasSearchQuery,
    totalJobs: jobs.length,
    searchResultsCount: searchResults.length,
  };
}
