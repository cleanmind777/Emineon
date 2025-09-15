'use client';

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@clerk/nextjs';
import { Search, X, Loader2 } from 'lucide-react';

interface AlgoliaSearchBoxProps {
  onResults: (results: any[]) => void;
  onLoading: (loading: boolean) => void;
  onQueryChange?: (query: string) => void; // New prop to track query changes
  placeholder?: string;
  filters?: Record<string, any>;
  className?: string;
  loadAllOnEmpty?: boolean; // New prop to control whether to load all results when empty
}

export function AlgoliaSearchBox({ 
  onResults, 
  onLoading, 
  onQueryChange,
  placeholder = "Search candidates...", 
  filters = {},
  className = "",
  loadAllOnEmpty = true
}: AlgoliaSearchBoxProps) {
  // Skip auth for development
  // const { getToken } = useAuth();
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchStats, setSearchStats] = useState<any>(null);
  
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

        // Skip auth for development since API endpoints bypass auth
        const response = await fetch(`/api/search/candidates?${params}`, { 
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
        console.error('Candidate search error:', err);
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
  }, [query, filters]);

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
            onQueryChange?.(e.target.value);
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

interface AlgoliaJobSearchBoxProps {
  onResults: (results: any[]) => void;
  onLoading: (loading: boolean) => void;
  onQueryChange?: (query: string) => void;
  placeholder?: string;
  filters?: Record<string, any>;
  className?: string;
}

export function AlgoliaJobSearchBox({ 
  onResults, 
  onLoading, 
  onQueryChange,
  placeholder = "Search jobs...", 
  filters = {},
  className = ""
}: AlgoliaJobSearchBoxProps) {
  // Skip auth for development
  // const { getToken } = useAuth();
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchStats, setSearchStats] = useState<any>(null);
  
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

        // Skip auth for development since API endpoints bypass auth
        const response = await fetch(`/api/search/jobs?${params}`, { 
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
        console.error('Job search error:', err);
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
  }, [query, filters]);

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
            onQueryChange?.(e.target.value);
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