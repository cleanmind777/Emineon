'use client';

import { useState } from 'react';
import { Layout } from '@/components/layout/Layout';
import { AlgoliaInitializer } from '@/components/admin/AlgoliaInitializer';
import { UniversalAlgoliaSearch } from '@/components/search/UniversalAlgoliaSearch';
import { Search, TestTube, Users, Briefcase } from 'lucide-react';

// This page has been removed as the application now uses a unified search setup
// with a transactional outbox and background worker. Use /api/algolia/initialize
// to (re)configure indices and run scripts/outbox-worker.ts for syncing.
export default function Removed() { return null; }
