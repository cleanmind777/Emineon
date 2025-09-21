'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Layout } from '@/components/layout/Layout';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardContent } from '@/components/ui/Card';
import { CreateJobModal } from '@/components/jobs/CreateJobModal';
import { CreateCandidateModal } from '@/components/candidates/CreateCandidateModal';
import { AddCandidateDropdown } from '@/components/jobs/AddCandidateDropdown';
import { AddExistingCandidateModal } from '@/components/jobs/AddExistingCandidateModal';
import { useJobsList } from '../../hooks/useJobsList';
import { AnimatedPageTitle } from '@/components/ui/AnimatedPageTitle';
import {
  Plus,
  Search,
  Filter,
  Grid3X3,
  List,
  Download,
  Upload,
  MoreHorizontal,
  MapPin,
  Calendar,
  Users,
  Clock,
  TrendingUp,
  Building2,
  Briefcase,
  Target,
  Eye,
  UserPlus,
  Share2,
  ChevronDown,
  Star,
  AlertCircle,
  CheckCircle2,
  Edit,
  Trash2,
  Copy,
  Maximize2,
  Minimize2,
  DollarSign,
  UserCheck,
  MessageSquare,
  FileText,
  Award,
  Activity,
  X
} from 'lucide-react';

export default function JobsPage() {
  const router = useRouter();
  
  // Use the same pattern as candidates page
  const { 
    jobs: allJobs, 
    isLoading, 
    error, 
    handleSearch,
    hasSearchQuery,
    totalJobs,
    searchResultsCount,
    reload,
    removeFromList,
  } = useJobsList();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [showCreateCandidateModal, setShowCreateCandidateModal] = useState(false);
  const [showAddExistingModal, setShowAddExistingModal] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [editingJob, setEditingJob] = useState<any>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);
  const [showHeaderMetrics, setShowHeaderMetrics] = useState(false);
  
  // Job card expansion state - default to compact view
  const [detailedJobs, setDetailedJobs] = useState<Set<string>>(new Set());

  // Handle search with the same pattern as candidates page
  const handleSearchResults = useCallback((results: any[]) => {
    // Track the search query to determine if this is a search or browse
    const hasQuery = searchTerm.trim().length > 0;
    
    // Search component returns DATABASE data, no transformation needed
    handleSearch(results, hasQuery);
  }, [handleSearch, searchTerm]);

  const handleSearchLoading = useCallback((loading: boolean) => {
    // no-op
  }, []);

  // Toggle individual job card view
  const toggleJobView = useCallback((jobId: string) => {
    setDetailedJobs(prev => {
      const newSet = new Set(prev);
      if (newSet.has(jobId)) {
        newSet.delete(jobId);
      } else {
        newSet.add(jobId);
      }
      return newSet;
    });
  }, []);



  // Jobs are loaded by the hook; implement DB FTS client search

  // Transform API data to match UI expectations
  const transformJob = (job: any) => ({
    id: job.id,
    title: job.title,
    company: job.client?.name || 'Emineon',
    location: job.location,
    contractType: job.employmentType?.[0] || 'Permanent',
    workMode: job.isRemote ? 'Remote' : 'Hybrid',
    status: (() => {
      if (job.status === 'CLOSED') {
        if ((job as any).closeOutcome === 'WON') return 'Won';
        if ((job as any).closeOutcome === 'LOST') return 'Lost';
        return 'Closed';
      }
      return job.status === 'ACTIVE' ? 'Active' : job.status === 'DRAFT' ? 'Draft' : job.status;
    })(),
    priority: 'Medium', // Default priority
    candidates: job._count?.applications || 0,
    applications: job._count?.applications || 0,
    daysToFill: Math.floor((new Date().getTime() - new Date(job.createdAt).getTime()) / (1000 * 60 * 60 * 24)),
    // SLA progress based on real SLA deadline and current date
    slaProgress: (() => {
      const now = Date.now();
      const slaDays: number = typeof job.slaDays === 'number' ? job.slaDays : 10;
      const dayMs = 24 * 60 * 60 * 1000;
      const totalMs = Math.max(1, slaDays * dayMs);
      if (job.slaDeadline) {
        const deadline = new Date(job.slaDeadline).getTime();
        const start = deadline - totalMs;
        const elapsed = now - start;
        const pct = Math.round(Math.min(100, Math.max(0, (elapsed / totalMs) * 100)));
        return pct;
      }
      // Fallback: use createdAt as start
      const createdAt = job.createdAt ? new Date(job.createdAt).getTime() : now;
      const elapsed = now - createdAt;
      const pct = Math.round(Math.min(100, Math.max(0, (elapsed / totalMs) * 100)));
      return pct;
    })(),
    skills: job.requirements?.filter((req: string) => req.startsWith('Skill:')).map((req: string) => req.replace('Skill: ', '')) || [],
    salary: job.salaryMin && job.salaryMax 
      ? `${job.salaryCurrency} ${(job.salaryMin / 1000).toFixed(0)}k - ${(job.salaryMax / 1000).toFixed(0)}k`
      : job.salaryMin 
        ? `${job.salaryCurrency} ${(job.salaryMin / 1000).toFixed(0)}k+`
        : 'Salary not specified',
    posted: new Date(job.createdAt).toLocaleDateString(),
    owner: 'David V', // Default owner
    description: job.description,
    shortDescription: (() => {
      try {
        const title = job.title || '';
        const company = job.client?.name || 'Company';
        const loc = job.location || 'Location';
        const contract = (job.employmentType?.[0]) || 'Permanent';
        const mode = job.isRemote ? 'Remote' : 'Hybrid';
        const skills = (job.requirements?.filter((req: string) => req.startsWith('Skill:')).map((req: string) => req.replace('Skill: ', '')) || []).slice(0,3);
        const salary = (job.salaryMin && job.salaryMax)
          ? `${job.salaryCurrency} ${(job.salaryMin / 1000).toFixed(0)}k - ${(job.salaryMax / 1000).toFixed(0)}k`
          : (job.salaryMin ? `${job.salaryCurrency} ${(job.salaryMin / 1000).toFixed(0)}k+` : 'Salary not specified');
        const parts = [
          `${title} at ${company}`,
          `${loc} • ${contract}, ${mode}`,
          skills.length ? `Key: ${skills.join(', ')}` : undefined,
          salary
        ].filter(Boolean);
        return parts.join(' • ');
      } catch {
        return job.description || '';
      }
    })(),
    client: job.client ? { id: job.client.id, name: job.client.name, logoUrl: job.client.logoUrl } : null,
    pipelineStages: Array.isArray(job.pipelineStages) && job.pipelineStages.length > 0
      ? job.pipelineStages
      : ['Sourced', 'Screened', 'Interviewed', 'Offer', 'Hired'],
    // Pipeline: compute from applications using same mapping as job detail kanban
    pipeline: (() => {
      const mapStatusToStageId = (status: string | null | undefined): 'sourced'|'screened'|'interview'|'offer'|'hired' => {
        const key = (status || '').toUpperCase();
        switch (key) {
          case 'PENDING': return 'sourced';
          case 'REVIEWING': return 'screened';
          case 'INTERVIEW_SCHEDULED': return 'interview';
          case 'INTERVIEWED': return 'interview';
          case 'OFFER_EXTENDED': return 'offer';
          case 'HIRED': return 'hired';
          case 'REJECTED':
          case 'WITHDRAWN':
          default: return 'sourced';
        }
      };
      const counts: Record<'sourced'|'screened'|'interview'|'offer'|'hired', number> = {
        sourced: 0, screened: 0, interview: 0, offer: 0, hired: 0
      };
      const apps = Array.isArray(job.applications) ? job.applications : [];
      apps.forEach((a: any) => { counts[mapStatusToStageId(a?.status)]++; });
      return { ...counts, total: (job._count?.applications || 0) };
    })()
  });

  // Transform jobs from the hook (same pattern as candidates)
  const transformedJobs = useMemo(() => (allJobs as any[]).map((job: any) => transformJob(job)), [allJobs]);

  // Full-text search via server endpoint
  useEffect(() => {
    let ignore = false;
    const run = async () => {
      if (!searchTerm.trim()) {
        handleSearch([], false);
        return;
      }
      try {
        const params = new URLSearchParams();
        params.set('q', searchTerm.trim());
        params.set('limit', '50');
        const res = await fetch(`/api/search/jobs-fts?${params.toString()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        const ids: string[] = (data.items || []).map((x: any) => x.objectID);
        const results = transformedJobs.filter(j => ids.includes(j.id));
        if (!ignore) handleSearch(results, true);
      } catch (e) {
        if (!ignore) handleSearch([], true);
      }
    };
    const t = setTimeout(run, 250);
    return () => { ignore = true; clearTimeout(t); };
  }, [searchTerm, transformedJobs, handleSearch]);

  // Live KPI stats derived from current jobs data
  const stats = useMemo(() => {
    const totalJobs = transformedJobs.length;
    const activeJobs = transformedJobs.filter((j: any) => j.status.toLowerCase() === 'active');

    // Active count
    const activeCount = activeJobs.length;

    // SLA Risk: active jobs with SLA progress < 70%
    const slaRiskCount = activeJobs.filter((j: any) => (j.slaProgress ?? 0) < 70).length;

    // Candidates: sum of applications across all jobs
    const totalCandidates = transformedJobs.reduce((sum: number, j: any) => sum + (j.applications || 0), 0);

    // Avg. Days to Fill: average of daysActive across all jobs
    const avgDays = transformedJobs.length
      ? Math.round(transformedJobs.reduce((sum: number, j: any) => sum + (j.daysToFill || 0), 0) / transformedJobs.length)
      : 0;

    // Simple trend placeholders until we have historical data
    const activeChange = '+8%';
    const slaChange = '+2 this week';
    const candidatesChange = '+23%';
    const daysChange = '-2 days';

    return [
      { label: 'Active', value: String(activeCount), change: activeChange, icon: CheckCircle2, filter: 'active', action: 'filter' },
      { label: 'SLA Risk', value: String(slaRiskCount), change: slaChange, icon: AlertCircle, filter: 'sla-risk', action: 'filter' },
      { label: 'Candidates', value: totalCandidates.toLocaleString(), change: candidatesChange, icon: Users, filter: null, action: 'navigate', path: '/candidates' },
      { label: 'Avg. Days to Fill', value: String(avgDays), change: daysChange, icon: Clock, filter: null, action: 'navigate', path: '/analytics' }
    ];
  }, [transformedJobs]);

  const handleStatClick = (stat: any) => {
    if (stat.action === 'filter' && stat.filter) {
      setSelectedFilter(stat.filter);
    } else if (stat.action === 'navigate' && stat.path) {
      router.push(stat.path);
    }
  };

  const handleViewJob = (jobId: string) => {
    router.push(`/jobs/${jobId}`);
  };

  const handleFindBestMatchesFromCard = (jobId: string) => {
    // Navigate to job detail with preselected matching tab and trigger flag
    router.push(`/jobs/${jobId}?tab=matching&ai=1`);
  };

  const handleAddExistingCandidate = (jobId: string) => {
    setSelectedJobId(jobId);
    setShowAddExistingModal(true);
  };

  const handleCreateNewCandidate = (jobId: string) => {
    setSelectedJobId(jobId);
    setShowCreateCandidateModal(true);
  };

  const handleEditJob = (job: any) => {
    setEditingJob(job);
    setShowEditModal(true);
    setOpenDropdown(null);
  };

  const handleDeleteJob = async (jobId: string) => {
    if (!confirm('Are you sure you want to delete this job? This action cannot be undone.')) {
      return;
    }

    try {
      setDeletingJobId(jobId);
      const response = await fetch(`/api/jobs/${jobId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        // Optimistically remove from list, then reload in background
        removeFromList(jobId);
        reload();
        alert('Job deleted successfully');
      } else {
        const errorData = await response.json();
        alert(`Error deleting job: ${errorData.error}`);
      }
    } catch (error) {
      console.error('Error deleting job:', error);
      alert('Error deleting job. Please try again.');
    } finally {
      setDeletingJobId(null);
      setOpenDropdown(null);
    }
  };

  const handleDuplicateJob = (job: any) => {
    // Create a copy of the job data for the create modal
    const duplicateData = {
      title: `${job.title} (Copy)`,
      company: job.company,
      location: job.location,
      contractType: job.contractType,
      workMode: job.workMode,
      description: job.description,
      skills: job.skills,
      salary: job.salary,
      department: job.department,
      status: 'draft', // Always start as draft
    };
    
    // You could set this data in the create modal if it supports pre-filling
    setShowCreateModal(true);
    setOpenDropdown(null);
  };

  const toggleDropdown = (jobId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    setOpenDropdown(openDropdown === jobId ? null : jobId);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = () => {
      setOpenDropdown(null);
    };

    if (openDropdown) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [openDropdown]);

  // Persist UI state in sessionStorage: viewMode, selectedFilter, searchTerm, expanded cards
  useEffect(() => {
    try {
      const savedView = sessionStorage.getItem('jobs:viewMode');
      const savedFilter = sessionStorage.getItem('jobs:selectedFilter');
      const savedSearch = sessionStorage.getItem('jobs:searchTerm');
      const savedExpanded = sessionStorage.getItem('jobs:detailedJobs');
      if (savedView === 'list' || savedView === 'grid') setViewMode(savedView as 'list' | 'grid');
      if (savedFilter) setSelectedFilter(savedFilter);
      if (typeof savedSearch === 'string') setSearchTerm(savedSearch);
      if (savedExpanded) {
        const ids: string[] = JSON.parse(savedExpanded);
        if (Array.isArray(ids)) setDetailedJobs(new Set(ids));
      }
    } catch {}
  }, []);

  useEffect(() => {
    try { sessionStorage.setItem('jobs:viewMode', viewMode); } catch {}
  }, [viewMode]);

  useEffect(() => {
    try { sessionStorage.setItem('jobs:selectedFilter', selectedFilter); } catch {}
  }, [selectedFilter]);

  useEffect(() => {
    try { sessionStorage.setItem('jobs:searchTerm', searchTerm); } catch {}
  }, [searchTerm]);

  useEffect(() => {
    try { sessionStorage.setItem('jobs:detailedJobs', JSON.stringify(Array.from(detailedJobs))); } catch {}
  }, [detailedJobs]);

  const filteredJobs = useMemo(() => transformedJobs.filter((job: any) => {
    let matchesFilter = true;
    
    switch (selectedFilter) {
      case 'all':
        matchesFilter = true;
        break;
      case 'active':
        matchesFilter = job.status.toLowerCase() === 'active';
        break;
      case 'sla-risk':
        // Jobs that are at risk of missing SLA (active jobs with low progress)
        matchesFilter = job.status === 'Active' && job.slaProgress < 70;
        break;
      case 'draft':
        matchesFilter = job.status.toLowerCase() === 'draft';
        break;
      default:
        matchesFilter = job.status.toLowerCase() === selectedFilter.toLowerCase();
    }
    
    return matchesFilter;
  }), [transformedJobs, selectedFilter]);

  // Helpers to render stage chips consistent with pipeline kanban
  const canonicalizeStage = (s: string) => {
    const m: Record<string,string> = { applied: 'sourced', screening: 'screened', interviewing: 'interview', submitted: 'interview' };
    const key = (s || '').toLowerCase();
    return m[key] || key;
  };
  const stageColor = (stageId: string) => {
    switch (stageId) {
      case 'sourced': return 'bg-gray-100 text-gray-800';
      case 'screened': return 'bg-blue-100 text-blue-800';
      case 'interview': return 'bg-yellow-100 text-yellow-800';
      case 'offer': return 'bg-orange-100 text-orange-800';
      case 'hired': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  // For compact pipeline bar scaling: use the max total candidates across the current list
  const maxPipelineTotal = useMemo(() => {
    const list = filteredJobs.length > 0 ? filteredJobs : transformedJobs;
    const totals = list.map((j: any) => {
      const p = j.pipeline || { applied: 0, screening: 0, interview: 0, offer: 0 };
      return (p.applied || 0) + (p.screening || 0) + (p.interview || 0) + (p.offer || 0);
    });
    const max = Math.max(0, ...totals);
    return Math.max(1, max);
  }, [filteredJobs, transformedJobs]);

  const allExpanded = useMemo(() => (
    filteredJobs.length > 0 && detailedJobs.size === filteredJobs.length
  ), [filteredJobs, detailedJobs]);

  // Toggle all job cards view
  const toggleAllJobsView = useCallback((expand: boolean) => {
    if (expand) {
      setDetailedJobs(new Set(filteredJobs.map(job => job.id)));
    } else {
      setDetailedJobs(new Set());
    }
  }, [filteredJobs]);

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'won': return 'bg-green-100 text-green-800';
      case 'lost': return 'bg-red-100 text-red-800';
      case 'closed': return 'bg-gray-100 text-gray-800';
      case 'active': return 'bg-green-100 text-green-800';
      case 'draft': return 'bg-yellow-100 text-yellow-800';
      case 'paused': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority.toLowerCase()) {
      case 'high': return 'text-red-600';
      case 'medium': return 'text-yellow-600';
      case 'low': return 'text-green-600';
      default: return 'text-gray-600';
    }
  };

  return (
    <Layout fullWidth>
      <div className="min-h-[100vh] px-4 sm:px-6 lg:px-8">
        {/* Header Section */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <AnimatedPageTitle title="Jobs" Icon={Briefcase} />
              <p className="mt-1 text-sm text-gray-500">Manage your job postings and track hiring progress</p>
            </div>
            <button
              type="button"
              onClick={() => setShowHeaderMetrics(v => !v)}
              className="inline-flex items-center gap-2 text-neutral-600 hover:text-neutral-800"
              aria-expanded={showHeaderMetrics}
            >
              {showHeaderMetrics ? (
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4"><path fillRule="evenodd" d="M11.47 8.47a.75.75 0 011.06 0l7 7a.75.75 0 11-1.06 1.06L12 9.56l-6.47 6.97a.75.75 0 11-1.06-1.06l7-7z" clipRule="evenodd" /></svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4"><path fillRule="evenodd" d="M12.53 15.53a.75.75 0 01-1.06 0l-7-7a.75.75 0 111.06-1.06L12 13.44l6.47-6.97a.75.75 0 111.06 1.06l-7 7z" clipRule="evenodd" /></svg>
              )}
              <span>{showHeaderMetrics ? 'Hide header overview' : 'Show header overview'}</span>
            </button>
          </div>
        </div>

        {/* Header Overview (collapsed by default) */}
        {showHeaderMetrics && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {stats.map((stat, index) => (
              <Card 
                key={index} 
                className={`bg-white border border-gray-200 shadow-sm hover:shadow-md transition-all duration-200 rounded-lg cursor-pointer hover:scale-105 ${
                  stat.filter && selectedFilter === stat.filter ? 'ring-2 ring-primary-500 bg-primary-50 border-primary-200' : 'border-gray-200'
                }`}
                onClick={() => handleStatClick(stat)}
              >
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">{stat.label}</p>
                      <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                      <p className={`text-xs mt-1 ${
                        stat.label === 'SLA Risk' ? 'text-orange-600' : 'text-green-600'
                      }`}>{stat.change}</p>
                    </div>
                    <div className={`h-12 w-12 rounded-lg flex items-center justify-center ${
                      stat.label === 'SLA Risk' ? 'bg-orange-50' : 'bg-primary-50'
                    }`}>
                      <stat.icon className={`h-6 w-6 ${
                        stat.label === 'SLA Risk' ? 'text-orange-600' : 'text-primary-600'
                      }`} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Search and Filters */}
        <div className="flex flex-col md:flex-row gap-3 items-center mb-4">
          <div className="flex-1 relative w-full min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              data-test="search-jobs"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search jobs, companies, locations, or any other criteria..."
              className="w-full pl-10 pr-8 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2 top-1/2 transform -translate-y-1/2"
                type="button"
              >
                <X className="h-4 w-4 text-gray-400 hover:text-gray-600" />
              </button>
            )}
          </div>
            
              <div className="flex items-center space-x-2 shrink-0 text-sm">
              <select
                value={selectedFilter}
                onChange={(e) => setSelectedFilter(e.target.value)}
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white min-w-[120px]"
              >
                <option value="all">All Jobs</option>
                <option value="active">Active</option>
                <option value="sla-risk">SLA Risk</option>
                <option value="draft">Draft</option>
                <option value="paused">Paused</option>
                <option value="closed">Closed</option>
              </select>

                {/* Expand/Collapse All Controls */}
                <div className="flex items-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toggleAllJobsView(!allExpanded ? true : false)}
                    className="text-xs py-2 px-3"
                  >
                    {allExpanded ? (
                      <>
                        <Minimize2 className="h-3 w-3 mr-1" />
                        Collapse All
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3 w-3 mr-1" />
                        Expand All
                      </>
                    )}
                  </Button>
                {/* Emineon-styled Close Outcome Button */}
                <button
                  onClick={async () => {
                    try {
                      const outcomeRaw = window.prompt('Close job as WON or LOST?');
                      if (!outcomeRaw) return;
                      const outcome = outcomeRaw.trim().toUpperCase();
                      if (outcome !== 'WON' && outcome !== 'LOST') { alert('Please type WON or LOST'); return; }
                      const reason = window.prompt('Reason for closing?');
                      if (!reason) { alert('Reason is required'); return; }
                      const job = filteredJobs[0] || transformedJobs[0];
                      if (!job) { alert('No job available'); return; }
                      const res = await fetch(`/api/jobs/${job.id}/close`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ outcome, reason }) });
                      if (res.ok) { alert('Job closed'); reload(); }
                      else { const e = await res.json().catch(()=>({})); alert(e.error || 'Failed to close job'); }
                    } catch {
                      alert('Failed to close job');
                    }
                  }}
                  className="ml-2 px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white hover:bg-gray-50 text-gray-800"
                  title="Set job outcome (Won/Lost)"
                >
                  Set Outcome
                </button>
                </div>

                <div className="flex items-center border border-gray-200 rounded-md">
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 ${viewMode === 'list' ? 'bg-primary-50 text-primary-600' : 'text-gray-400'}`}
                >
                  <List className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 ${viewMode === 'grid' ? 'bg-primary-50 text-primary-600' : 'text-gray-400'}`}
                >
                  <Grid3X3 className="h-4 w-4" />
                </button>
              </div>

                {/* Advanced Filters */}
                <button
                  data-test="filter-button"
                  className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 rounded-lg transition-colors flex items-center space-x-2 text-sm font-medium"
                  onClick={() => alert('Advanced filters coming soon')}
                >
                  <Filter className="h-4 w-4" />
                  <span>Advanced Filters</span>
                </button>
                <button 
                  data-test="create-job-btn"
                  onClick={() => setShowCreateModal(true)}
                  className="btn-primary flex items-center space-x-2"
                >
                  <Plus className="h-4 w-4" />
                  <span>New Job</span>
                </button>
          </div>
        </div>

              {/* Loading State */}
        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading jobs...</p>
            </div>
          </div>
        )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <div className="flex items-center space-x-2">
            <AlertCircle className="h-5 w-5 text-red-600" />
            <span className="text-red-800 font-medium">{error}</span>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !error && filteredJobs.length === 0 && (
        <div className="text-center py-12">
          <Briefcase className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No jobs found</h3>
          <p className="text-gray-600 mb-6">
            {hasSearchQuery 
              ? "No jobs match your search criteria. Try adjusting your search terms." 
              : allJobs.length === 0 
                ? "Get started by creating your first job posting." 
                : "Try adjusting your filters."}
          </p>
          {allJobs.length === 0 && (
            <Button
              onClick={() => setShowCreateModal(true)}
              className="btn-primary"
            >
              <Plus className="h-4 w-4 mr-2" />
              Create First Job
            </Button>
          )}
        </div>
      )}

      {/* Jobs List */}
      {!isLoading && !error && filteredJobs.length > 0 && (
        <div className="space-y-8">
          {Object.entries(
            filteredJobs.reduce((acc: Record<string, any[]>, job: any) => {
              const key = job.client?.name || 'Unassigned Client';
              acc[key] = acc[key] || [];
              acc[key].push(job);
              return acc;
            }, {})
          ).map(([clientName, jobs]) => (
            <div key={clientName}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-gray-500">Jobs</span>
                  <span className="text-gray-400">/</span>
                  <span className="text-sm font-medium text-gray-900">{clientName}</span>
                </div>
              </div>
              <div className={viewMode === 'grid' ? 'grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6' : 'space-y-4'}>
                {jobs.map((job: any) => {
                  const isDetailed = detailedJobs.has(job.id);
                  return (
          <Card data-test="job-card" key={job.id} className={`bg-white shadow-sm hover:shadow-md transition-shadow ${viewMode === 'grid' ? 'h-fit' : ''}`}>
            <CardContent className={viewMode === 'grid' ? 'p-5' : 'p-6'}>
              {/* Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2 mb-2">
                    <h3 data-test="job-title" className={`font-semibold text-gray-900 truncate ${viewMode === 'grid' ? 'text-base' : 'text-lg'}`}>
                      {job.title}
                    </h3>
                    <Star className={`h-4 w-4 flex-shrink-0 ${getPriorityColor(job.priority)}`} />
                  </div>
                  <div className={`${viewMode === 'grid' ? 'space-y-1' : 'flex items-center space-x-4'} text-sm text-gray-600 mb-3`}>
                    <div className="flex items-center">
                      <Building2 className="h-4 w-4 mr-1 flex-shrink-0" />
                      <span className="truncate">{job.company}</span>
                    </div>
                    <div className="flex items-center">
                      <MapPin className="h-4 w-4 mr-1 flex-shrink-0" />
                      <span className="truncate">{job.location}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2 flex-shrink-0">
                  <span data-test="job-status" className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(job.status)}`}>
                    {job.status}
                  </span>
                  {/* Individual Expand/Minimize Button */}
                  <button
                    onClick={() => toggleJobView(job.id)}
                    className="p-1 hover:bg-gray-100 rounded transition-colors"
                    title={isDetailed ? "Show less" : "Show more"}
                  >
                    {isDetailed ? (
                      <Minimize2 className="h-4 w-4 text-gray-500" />
                    ) : (
                      <Maximize2 className="h-4 w-4 text-gray-500" />
                    )}
                  </button>
                  <div className="relative">
                    <button 
                      className="p-1 hover:bg-gray-100 rounded"
                      onClick={(e) => toggleDropdown(job.id, e)}
                    >
                      <MoreHorizontal className="h-4 w-4 text-gray-400" />
                    </button>
                    
                    {/* Dropdown Menu */}
                    {openDropdown === job.id && (
                      <div className="absolute right-0 top-8 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-10">
                        <button
                          data-test="edit-job"
                          onClick={() => handleEditJob(job)}
                          className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 flex items-center"
                        >
                          <Edit className="h-4 w-4 mr-2" />
                          Edit Job
                        </button>
                        <button
                          onClick={() => handleDuplicateJob(job)}
                          className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 flex items-center"
                        >
                          <Copy className="h-4 w-4 mr-2" />
                          Duplicate Job
                        </button>
                        <hr className="my-1" />
                        <button
                          onClick={() => handleDeleteJob(job.id)}
                          disabled={deletingJobId === job.id}
                          className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          {deletingJobId === job.id ? 'Deleting...' : 'Delete Job'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* SLA Progress */}
              {job.status === 'Active' && (
                <div className="mb-4">
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-gray-600">SLA Progress</span>
                    <span className="font-medium">{job.slaProgress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full ${
                        job.slaProgress >= 80 ? 'bg-green-500' : 
                        job.slaProgress >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                      }`}
                      style={{ width: `${job.slaProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Pipeline Progress */}
              <div className="mb-4">
                <div className="flex items-center justify-between text-sm mb-2">
                  <span className="text-gray-600">Pipeline</span>
                  <span className="text-gray-500">{job.applications} applications</span>
                </div>
                
                {!isDetailed ? (
                  // Compact view - Segmented bar scaled across jobs and always starting from left
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs text-gray-600">
                      <span>Sourced: {job.pipeline.sourced}</span>
                      <span>Offers: {job.pipeline.offer}</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                      {(() => {
                        const totals = {
                          sourced: job.pipeline.sourced || 0,
                          screened: job.pipeline.screened || 0,
                          interview: job.pipeline.interview || 0,
                          offer: job.pipeline.offer || 0,
                          hired: job.pipeline.hired || 0,
                        } as const;
                        const jobTotal = totals.sourced + totals.screened + totals.interview + totals.offer + totals.hired;
                        if (jobTotal === 0) return <div className="h-2" />;

                        // Width relative to max across jobs so bars are comparable
                        const barPct = Math.max(8, Math.round((jobTotal / maxPipelineTotal) * 100));
                        const stages = [
                          { key: 'sourced', label: 'Sourced', count: totals.sourced, color: 'bg-gray-500' },
                          { key: 'screened', label: 'Screened', count: totals.screened, color: 'bg-blue-500' },
                          { key: 'interview', label: 'Interview', count: totals.interview, color: 'bg-yellow-500' },
                          { key: 'offer', label: 'Offer', count: totals.offer, color: 'bg-orange-500' },
                          { key: 'hired', label: 'Hired', count: totals.hired, color: 'bg-green-500' },
                        ].filter(s => s.count > 0);

                        return (
                          <div className="h-2 w-full flex items-center">
                            <div className="h-2 rounded-full overflow-hidden" style={{ width: `${barPct}%` }}>
                              <div className="flex h-full w-full">
                                {stages.map((s, idx) => {
                                  const segPct = Math.round((s.count / jobTotal) * 100);
                                  const isFirst = idx === 0;
                                  const isLast = idx === stages.length - 1;
                                  return (
                                    <div
                                      key={s.key}
                                      className={`${s.color} ${isFirst ? 'rounded-l-full' : ''} ${isLast ? 'rounded-r-full' : ''}`}
                                      style={{ width: `${Math.max(8, segPct)}%` }}
                                      title={`${s.label}: ${s.count}`}
                                    />
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                ) : (
                  // Detailed view - Enhanced pipeline with metrics + stage chips
                  <div className="space-y-4">
                    {/* Dynamic stage chips from job.pipelineStages */}
                    <div className="flex flex-wrap gap-2">
                      {job.pipelineStages.map((name: string, idx: number) => {
                        const id = canonicalizeStage(name);
                        const count = job.pipeline[id as keyof typeof job.pipeline] || 0;
                        return (
                          <span key={`${id}-${idx}`} className={`px-2.5 py-1 rounded-full text-xs font-medium ${stageColor(id)}`}>
                            {name}: {count}
                          </span>
                        );
                      })}
                    </div>
                    {/* Pipeline Stages */}
                    <div className="grid grid-cols-5 gap-2">
                      {['sourced','screened','interview','offer','hired'].map((id) => {
                        const colorCls = id==='sourced' ? 'text-gray-600' : id==='screened' ? 'text-blue-600' : id==='interview' ? 'text-yellow-600' : id==='offer' ? 'text-orange-600' : 'text-green-600';
                        const bgCls = id==='sourced' ? 'bg-gray-50' : id==='screened' ? 'bg-blue-50' : id==='interview' ? 'bg-yellow-50' : id==='offer' ? 'bg-orange-50' : 'bg-green-50';
                        const count = job.pipeline[id as keyof typeof job.pipeline] || 0;
                        const base = job.pipeline.total || 0;
                        const pct = base > 0 ? Math.round((count / base) * 100) : 0;
                        const label = id[0].toUpperCase() + id.slice(1);
                        return (
                          <div key={id} className={`${bgCls} rounded-lg p-3 text-center`}>
                            <div className={`text-lg font-bold ${colorCls}`}>{count}</div>
                            <div className={`text-xs font-medium ${colorCls}`}>{label}</div>
                            <div className="text-xs text-gray-500 mt-1">{pct}%</div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Additional Metrics */}
                    <div className="grid grid-cols-2 gap-4 pt-2 border-t border-gray-100">
                      <div className="flex items-center space-x-2">
                        <Activity className="h-4 w-4 text-gray-400" />
                        <div>
                          <div className="text-sm font-medium text-gray-900">Conversion Rate</div>
                          <div className="text-xs text-gray-500">
                            {job.pipeline.applied > 0 ? Math.round((job.pipeline.offer / job.pipeline.applied) * 100) : 0}% to offer
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Clock className="h-4 w-4 text-gray-400" />
                        <div>
                          <div className="text-sm font-medium text-gray-900">Time to Fill</div>
                          <div className="text-xs text-gray-500">{job.daysToFill} days active</div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <DollarSign className="h-4 w-4 text-gray-400" />
                        <div>
                          <div className="text-sm font-medium text-gray-900">Salary Range</div>
                          <div className="text-xs text-gray-500">{job.salary}</div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Award className="h-4 w-4 text-gray-400" />
                        <div>
                          <div className="text-sm font-medium text-gray-900">Priority</div>
                          <div className={`text-xs font-medium ${getPriorityColor(job.priority)}`}>
                            {job.priority}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Job Description Preview */}
                    {(job.description || job.shortDescription) && (
                      <div className="pt-2 border-t border-gray-100">
                        <div className="flex items-center space-x-2 mb-2">
                          <FileText className="h-4 w-4 text-gray-400" />
                          <span className="text-sm font-medium text-gray-900">Description</span>
                        </div>
                        <p className="text-sm text-gray-600 line-clamp-3">
                          {job.shortDescription || job.description}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Skills */}
              <div className="mb-4">
                <div className="flex flex-wrap gap-1">
                  {job.skills.slice(0, isDetailed ? job.skills.length : (viewMode === 'grid' ? 2 : 3)).map((skill: string, index: number) => (
                    <span key={index} className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded">
                      {skill}
                    </span>
                  ))}
                  {!isDetailed && job.skills.length > (viewMode === 'grid' ? 2 : 3) && (
                    <span className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded">
                      +{job.skills.length - (viewMode === 'grid' ? 2 : 3)} more
                    </span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className={`pt-4 border-t border-gray-100 ${viewMode === 'grid' ? 'space-y-2' : 'flex items-center justify-between'}`}>
                {viewMode === 'grid' ? (
                  // Simplified actions for grid view
                  <div className="flex items-center justify-between">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="flex-1 mr-2"
                      onClick={() => handleViewJob(job.id)}
                    >
                      <Eye className="h-4 w-4 mr-1" />
                      View
                    </Button>
                    <AddCandidateDropdown
                      onAddExisting={() => handleAddExistingCandidate(job.id)}
                      onCreateNew={() => handleCreateNewCandidate(job.id)}
                      onFindBestMatches={() => handleFindBestMatchesFromCard(job.id)}
                      className="flex-1"
                    />
                  </div>
                ) : (
                  // Full actions for list view
                  <>
                    <div className="flex items-center space-x-4">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleViewJob(job.id)}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View
                      </Button>
                      <AddCandidateDropdown
                        onAddExisting={() => handleAddExistingCandidate(job.id)}
                        onCreateNew={() => handleCreateNewCandidate(job.id)}
                        onFindBestMatches={() => handleFindBestMatchesFromCard(job.id)}
                      />
                    </div>
                    <Button variant="outline" size="sm">
                      <Share2 className="h-4 w-4 mr-1" />
                      Share
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Job Modal */}
      <CreateJobModal 
        open={showCreateModal} 
        onClose={() => setShowCreateModal(false)} 
      />

      {/* Edit Job Modal */}
      <CreateJobModal 
        open={showEditModal} 
        onClose={() => {
          setShowEditModal(false);
          setEditingJob(null);
        }}
        editingJob={editingJob}
      />

      {/* Create New Candidate Modal */}
      <CreateCandidateModal 
        open={showCreateCandidateModal} 
        onClose={() => setShowCreateCandidateModal(false)}
        jobId={selectedJobId || undefined}
      />

      {/* Add Existing Candidate Modal */}
      <AddExistingCandidateModal 
        open={showAddExistingModal} 
        onClose={() => setShowAddExistingModal(false)}
        jobId={selectedJobId || ''}
        onCandidateAdded={() => {
          setShowAddExistingModal(false);
          // Optionally refresh jobs or show success message
        }}
      />
      </div>
    </Layout>
  );
}
