'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@clerk/nextjs';

// Helper function to convert rating to score
function getScoreFromRating(rating: number): string {
  if (rating >= 4.5) return 'Exceptional';
  if (rating >= 4.0) return 'Very Strong';
  if (rating >= 3.5) return 'Strong';
  if (rating >= 3.0) return 'Good';
  if (rating >= 2.5) return 'Moderate';
  if (rating >= 2.0) return 'Fair';
  return 'Developing';
}

export function useAlgoliaCandidates() {
  // Skip auth for development
  // const { getToken } = useAuth();
  const [candidates, setCandidates] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [hasSearchQuery, setHasSearchQuery] = useState(false);

  // Load all candidates from Algolia on mount
  useEffect(() => {
    const loadAllCandidates = async () => {
      setIsLoading(true);
      setError(null);

      try {
        // LOAD FROM DATABASE API ONLY (primary data source with correct ratings)
        console.log('🔄 Loading candidates from DATABASE API...');
        const apiResponse = await fetch('/api/candidates', {
          headers: {
            'Content-Type': 'application/json',
          }
        });

        if (apiResponse.ok) {
          const apiData = await apiResponse.json();
          if (apiData.success) {
            console.log('✅ Loaded candidates from DATABASE:', apiData.data.length);
            setCandidates(apiData.data);
          } else {
            setError(apiData.error || 'Failed to load candidates');
          }
        } else {
          setError('Failed to load candidates from database');
        }
      } catch (err) {
        console.error('Error loading candidates:', err);
        setError(err instanceof Error ? err.message : 'Failed to load candidates');
      } finally {
        setIsLoading(false);
      }
    };

    loadAllCandidates();
  }, []); // Load once on mount from DATABASE

  // Handle search results (Algolia ONLY for search)
  const handleSearch = (results: any[], hasQuery: boolean) => {
    setSearchResults(results);
    setHasSearchQuery(hasQuery);
  };

  // Return appropriate candidates based on search state
  const displayCandidates = hasSearchQuery ? searchResults : candidates;

  return {
    candidates: displayCandidates,
    isLoading,
    error,
    handleSearch,
    hasSearchQuery,
    totalCandidates: candidates.length,
    searchResultsCount: searchResults.length,
  };
}
