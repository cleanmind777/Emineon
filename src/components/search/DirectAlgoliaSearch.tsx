'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import { searchClient, CANDIDATES_INDEX, JOBS_INDEX } from '@/lib/algolia';

interface DirectAlgoliaSearchProps {
  onResults: (results: any[]) => void;
  onLoading: (loading: boolean) => void;
  onQueryChange?: (query: string) => void;
  placeholder?: string;
  searchType: 'candidates' | 'jobs';
  filters?: Record<string, any>;
  className?: string;
}

export function DirectAlgoliaSearch({ 
  onResults, 
  onLoading, 
  onQueryChange,
  placeholder = "Search...", 
  searchType,
  filters = {},
  className = ""
}: DirectAlgoliaSearchProps) {
  
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchStats, setSearchStats] = useState<any>(null);

  // Ensure loading state is properly initialized
  useEffect(() => {
    onLoadingRef.current(false);
  }, []);
  
  // Use refs to prevent infinite loops
  const onResultsRef = useRef(onResults);
  const onLoadingRef = useRef(onLoading);
  const onQueryChangeRef = useRef(onQueryChange);
  const abortControllerRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Update refs when props change
  useEffect(() => {
    onResultsRef.current = onResults;
    onLoadingRef.current = onLoading;
    onQueryChangeRef.current = onQueryChange;
  }, [onResults, onLoading, onQueryChange]);

  // Direct Algolia search with database enrichment
  const performSearch = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setError(null);
      setSearchStats(null);
      setIsLoading(false);
      onResultsRef.current([]);
      onLoadingRef.current(false);
      return;
    }

    // Create new abort controller
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    setIsLoading(true);
    setError(null);
    onLoadingRef.current(true);

    try {
      // Step 1: Search Algolia directly for IDs
      const indexName = searchType === 'candidates' ? CANDIDATES_INDEX : JOBS_INDEX;
      
      const algoliaResult = await searchClient.search({
        requests: [{
          indexName,
          query: searchQuery.trim(),
          hitsPerPage: 50,
          attributesToHighlight: searchType === 'candidates' 
            ? ['fullName', 'currentTitle', 'currentLocation', 'technicalSkills']
            : ['title', 'company', 'location', 'description'],
          highlightPreTag: '<mark>',
          highlightPostTag: '</mark>',
        }]
      });

      if (signal.aborted) return;

      const hits = algoliaResult.results[0].hits;
      const algoliaIds = hits.map((hit: any) => hit.objectID);

      if (algoliaIds.length === 0) {
        onResultsRef.current([]);
        setSearchStats({
          total: 0,
          processingTime: algoliaResult.results[0].processingTimeMS
        });
        return;
      }

      // Step 2: Fetch full data from regular API using the IDs
      const apiEndpoint = searchType === 'candidates' ? '/api/candidates' : '/api/jobs';
      const apiResponse = await fetch(apiEndpoint, {
        signal,
        headers: {
          'Content-Type': 'application/json',
        }
      });

      if (signal.aborted) return;

      if (!apiResponse.ok) {
        throw new Error(`API request failed: ${apiResponse.status}`);
      }

      const apiData = await apiResponse.json();
      
      // Handle different API response formats
      if (!apiData.success && !apiData.jobs && !apiData.data) {
        throw new Error(apiData.error || 'API request failed');
      }

      // Step 3: Filter API data to only include search results, in Algolia order
      const allRecords = searchType === 'candidates' ? apiData.data : apiData.jobs || apiData.data;
      const searchResults = algoliaIds.map(id => {
        const record = allRecords.find((item: any) => 
          item.databaseId === id || item.id === id
        );
        if (record) {
          // Add highlighting from Algolia
          const algoliaHit = hits.find((hit: any) => hit.objectID === id);
          return {
            ...record,
            _highlightResult: algoliaHit?._highlightResult
          };
        }
        return null;
      }).filter(Boolean);

      onResultsRef.current(searchResults);
      setSearchStats({
        total: algoliaResult.results[0].nbHits,
        processingTime: algoliaResult.results[0].processingTimeMS
      });

    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return; // Request was aborted, don't update state
      }
      console.error('Search error:', err);
      setError(err instanceof Error ? err.message : 'Search failed');
      onResultsRef.current([]);
    } finally {
      if (!signal.aborted) {
        setIsLoading(false);
        onLoadingRef.current(false);
      }
    }
  }, [searchType]);

  // Debounced search function
  useEffect(() => {
    // Clear previous timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    // Abort previous search
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Set new timer
    debounceTimerRef.current = setTimeout(() => {
      performSearch(query);
    }, 300);

    // Cleanup function
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [query, filters, performSearch]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const handleClear = () => {
    setQuery('');
    setError(null);
    setSearchStats(null);
    onQueryChangeRef.current?.('');
  };

  return (
    <div className={`relative ${className}`}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input
          type="text"
          placeholder={placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            onQueryChangeRef.current?.(e.target.value);
          }}
          className="w-full pl-10 pr-10 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors text-sm"
        />
        
        {/* Loading indicator */}
        {isLoading && (
          <div className="absolute right-8 top-1/2 transform -translate-y-1/2">
            <Loader2 className="h-4 w-4 text-gray-400 animate-spin" />
          </div>
        )}
        
        {/* Clear button */}
        {query && !isLoading && (
          <button
            onClick={handleClear}
            className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="h-3 w-3 text-gray-400" />
          </button>
        )}
      </div>

      {/* Search stats */}
      {searchStats && query && (
        <div className="mt-2 text-xs text-gray-500 flex items-center justify-between">
          <span>
            {searchStats.total || 0} result{(searchStats.total || 0) !== 1 ? 's' : ''} found 
            {searchStats.processingTime && ` in ${searchStats.processingTime}ms`}
          </span>
          <span>for "{query}"</span>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="mt-2 text-xs text-red-600 bg-red-50 p-2 rounded">
          Search error: {error}
        </div>
      )}
    </div>
  );
}
