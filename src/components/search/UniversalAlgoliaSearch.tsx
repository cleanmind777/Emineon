'use client';

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@clerk/nextjs';
import { Search, X, Loader2 } from 'lucide-react';

interface UniversalAlgoliaSearchProps {
  onResults: (results: any[]) => void;
  onLoading: (loading: boolean) => void;
  placeholder?: string;
  filters?: Record<string, any>;
  className?: string;
  searchType: 'candidates' | 'jobs' | 'projects' | 'competence-files';
  showStats?: boolean;
}

export function UniversalAlgoliaSearch({ 
  onResults, 
  onLoading, 
  placeholder = "Search...", 
  filters = {},
  className = "",
  searchType,
  showStats = true
}: UniversalAlgoliaSearchProps) {
  // Skip auth for development
  // const { getToken } = useAuth();
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchStats, setSearchStats] = useState<any>(null);
  
  // Use refs to prevent infinite loops
  const onResultsRef = useRef(onResults);
  const onLoadingRef = useRef(onLoading);
  const abortControllerRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Update refs when props change
  useEffect(() => {
    onResultsRef.current = onResults;
    onLoadingRef.current = onLoading;
  }, [onResults, onLoading]);

  // Get the correct API endpoint based on search type
  const getSearchEndpoint = (type: string) => {
    switch (type) {
      case 'candidates':
        return '/api/search/candidates';
      case 'jobs':
        return '/api/search/jobs';
      case 'projects':
        return '/api/search/projects';
      case 'competence-files':
        return '/api/search/competence-files';
      default:
        return '/api/search/candidates';
    }
  };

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
    debounceTimerRef.current = setTimeout(async () => {
      // Handle empty query
      if (!query.trim()) {
        setError(null);
        setSearchStats(null);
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
        const params = new URLSearchParams({
          q: query.trim(),
          limit: '50',
          ...Object.fromEntries(
            Object.entries(filters).map(([key, value]) => [key, String(value)])
          )
        });

        const endpoint = getSearchEndpoint(searchType);
        // Skip auth for development since API endpoints bypass auth
        const response = await fetch(`${endpoint}?${params}`, { 
          signal,
          headers: {
            'Content-Type': 'application/json',
          }
        });
        
        if (signal.aborted) return;
        
        const data = await response.json();

        if (data.success) {
          onResultsRef.current(data.data || []);
          setSearchStats(data.meta);
        } else {
          setError(data.error || 'Search failed');
          onResultsRef.current([]);
        }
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
    }, 300);

    // Cleanup function
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [query, filters, searchType]);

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
  };

  return (
    <div className={`relative ${className}`}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input
          type="text"
          placeholder={placeholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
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
      {showStats && searchStats && query && (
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