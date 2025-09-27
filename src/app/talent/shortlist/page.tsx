'use client';

import { useEffect, useState } from 'react';
import { Layout } from '@/components/layout/Layout';

export default function ShortlistPage() {
  const [items, setItems] = useState<string[]>([]);
  useEffect(()=>{
    try { setItems(JSON.parse(localStorage.getItem('talent:shortlist')||'[]')); } catch {}
  },[]);
  return (
    <Layout fullWidth>
      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-4">
        <h1 className="text-3xl font-normal text-neutral-700">Shortlist</h1>
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          {items.length===0 ? (
            <div className="text-sm text-gray-600">Your shortlist is empty.</div>
          ) : (
            <ul className="list-disc list-inside text-sm text-gray-800">
              {items.map((s, i)=> (<li key={i}>{s}</li>))}
            </ul>
          )}
        </div>
      </div>
    </Layout>
  );
}


