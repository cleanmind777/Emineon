'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Layout } from '@/components/layout/Layout';
import { Search as SearchIcon, MapPin, Briefcase, TrendingUp, Code, Plus, X } from 'lucide-react';

export default function TalentSearchPage() {
  const [query, setQuery] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [savedSearches, setSavedSearches] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('talent:saved-searches')||'[]'); } catch { return []; }
  });

  const addTag = (t: string) => {
    const v = t.trim(); if (!v) return; setTags(prev => Array.from(new Set([...prev, v])));
  };
  const removeTag = (t: string) => setTags(prev => prev.filter(x=>x!==t));
  const saveSearch = () => {
    const name = query || tags.join(' ');
    if (!name) return;
    const next = Array.from(new Set([name, ...savedSearches])).slice(0, 20);
    setSavedSearches(next);
    try { localStorage.setItem('talent:saved-searches', JSON.stringify(next)); } catch {}
  };

  return (
    <Layout fullWidth>
      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-normal text-neutral-700">Search</h1>
          <button onClick={saveSearch} className="inline-flex items-center gap-2 text-sm bg-primary-600 text-white px-3 py-2 rounded-lg hover:bg-primary-700"><Plus className="h-4 w-4"/>Save</button>
        </div>

        {/* AI Co-pilot style hero */}
        <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-2xl border border-gray-200 p-6">
          <div className="text-lg font-semibold text-gray-800 mb-2">Who are you looking for?</div>
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="e.g., Java Developer in Geneva with Spring experience" className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500"/>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {['Location','Job Title','Years of Experience','Industry','Skills'].map((t)=> (
              <button key={t} onClick={()=>addTag(t)} className="px-3 py-1.5 text-xs bg-white border border-gray-300 rounded-full text-gray-700 hover:bg-gray-50">{t}</button>
            ))}
          </div>
          {tags.length>0 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {tags.map(t=> (
                <span key={t} className="inline-flex items-center gap-1 px-2 py-1 bg-primary-50 text-primary-700 rounded-full text-xs border border-primary-200">{t}<button onClick={()=>removeTag(t)}><X className="h-3 w-3"/></button></span>
              ))}
            </div>
          )}
        </div>

        {/* Saved searches list in sidebar style */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-1">
            <div className="bg-white border border-gray-200 rounded-xl p-3">
              <div className="text-sm font-semibold text-gray-700 mb-2">Saved searches</div>
              <div className="space-y-1">
                {savedSearches.length===0 && <div className="text-xs text-gray-500">No searches yet</div>}
                {savedSearches.map((s)=> (
                  <button key={s} className="w-full text-left px-2 py-1.5 rounded hover:bg-gray-50 text-sm truncate" onClick={()=>setQuery(s)}>{s}</button>
                ))}
              </div>
            </div>
          </div>
          <div className="lg:col-span-3">
            <div className="bg-white border border-gray-200 rounded-xl p-4 text-sm text-gray-600">
              Enter a query above to start searching. Results will appear here integrated with Candidates.
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}


