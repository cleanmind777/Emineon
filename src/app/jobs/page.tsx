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
import { useAlgoliaJobs } from '@/hooks/useAlgoliaJobs';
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
  Activity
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
    searchResultsCount 
  } = useAlgoliaJobs();
  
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
    // Loading state is handled by the hook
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



  // Jobs are now loaded by the useAlgoliaJobs hook

  // Transform API data to match UI expectations
  const transformJob = (job: any) => ({
    id: job.id,
    title: job.title,
    company: job.client?.name || 'Emineon ATS',
    location: job.location,
    contractType: job.employmentType?.[0] || 'Permanent',
    workMode: job.isRemote ? 'Remote' : 'Hybrid',
    status: job.status === 'ACTIVE' ? 'Active' : job.status === 'DRAFT' ? 'Draft' : job.status,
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
    client: job.client ? { id: job.client.id, name: job.client.name, logoUrl: job.client.logoUrl } : null,
    pipeline: {
      applied: job._count?.applications || 0,
      screening: job._count?.applications ? Math.round((job._count.applications * 0.3)) : 0,
      interview: job._count?.applications ? Math.round((job._count.applications * 0.15)) : 0,
      offer: job._count?.applications ? Math.round((job._count.applications * 0.05)) : 0
    }
  });

  // Transform jobs from the hook (same pattern as candidates)
  const transformedJobs = useMemo(() => allJobs.map(transformJob), [allJobs]);

  // Live KPI stats derived from current jobs data
  const stats = useMemo(() => {
    const totalJobs = transformedJobs.length;
    const activeJobs = transformedJobs.filter(j => j.status.toLowerCase() === 'active');

    // Active count
    const activeCount = activeJobs.length;

    // SLA Risk: active jobs with SLA progress < 70%
    const slaRiskCount = activeJobs.filter(j => (j.slaProgress ?? 0) < 70).length;

    // Candidates: sum of applications across all jobs
    const totalCandidates = transformedJobs.reduce((sum, j) => sum + (j.applications || 0), 0);

    // Avg. Days to Fill: average of daysActive across all jobs
    const avgDays = transformedJobs.length
      ? Math.round(transformedJobs.reduce((sum, j) => sum + (j.daysToFill || 0), 0) / transformedJobs.length)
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
        // Refresh data from server after deletion
        router.refresh();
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
      case 'active': return 'bg-green-100 text-green-800';
      case 'draft': return 'bg-yellow-100 text-yellow-800';
      case 'paused': return 'bg-gray-100 text-gray-800';
      case 'closed': return 'bg-red-100 text-red-800';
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
    <Layout>
      {/* Header Section */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Jobs</h1>
            <p className="mt-1 text-sm text-gray-500">
              Manage your job postings and track hiring progress
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <Button variant="outline" size="sm">
              <Upload className="h-4 w-4 mr-2" />
              Import
            </Button>
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
            <button 
              onClick={() => setShowCreateModal(true)}
              className="btn-primary flex items-center space-x-2"
            >
              <Plus className="h-4 w-4" />
              <span>New Job</span>
            </button>
          </div>
        </div>
      </div>

      {/* Stats Dashboard */}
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

      {/* Search and Filters */}
      <Card className="bg-white shadow-sm mb-6">
        <CardContent className="p-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
            <div className="flex-1 max-w-lg relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search jobs, companies, locations, or any other criteria..."
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            
            <div className="flex items-center space-x-4">
              <select
                value={selectedFilter}
                onChange={(e) => setSelectedFilter(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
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
                  className="text-xs"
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
              </div>

              <div className="flex items-center border border-gray-300 rounded-md">
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 ${viewMode === 'list' ? 'bg-primary-50 text-primary-600' : 'text-gray-400'}`}
                >
                  <List className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 ${viewMode === 'grid' ? 'bg-primary-50 text-primary-600' : 'text-gray-400'}`}
                >
                  <Grid3X3 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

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
          <Card key={job.id} className={`bg-white shadow-sm hover:shadow-md transition-shadow ${viewMode === 'grid' ? 'h-fit' : ''}`}>
            <CardContent className={viewMode === 'grid' ? 'p-5' : 'p-6'}>
              {/* Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2 mb-2">
                    <h3 className={`font-semibold text-gray-900 truncate ${viewMode === 'grid' ? 'text-base' : 'text-lg'}`}>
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
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(job.status)}`}>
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
                  // Compact view - Simple pipeline bar
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs text-gray-600">
                      <span>Applied: {job.pipeline.applied}</span>
                      <span>Offers: {job.pipeline.offer}</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="h-2 bg-gradient-to-r from-blue-500 via-yellow-500 via-orange-500 to-green-500 rounded-full"
                        style={{ width: `${job.pipeline.applied > 0 ? (job.pipeline.offer / job.pipeline.applied) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  // Detailed view - Enhanced pipeline with metrics
                  <div className="space-y-4">
                    {/* Pipeline Stages */}
                    <div className="grid grid-cols-4 gap-2">
                      <div className="bg-blue-50 rounded-lg p-3 text-center">
                        <div className="text-lg font-bold text-blue-600">{job.pipeline.applied}</div>
                        <div className="text-xs text-blue-600 font-medium">Applied</div>
                        <div className="text-xs text-gray-500 mt-1">100%</div>
                      </div>
                      <div className="bg-yellow-50 rounded-lg p-3 text-center">
                        <div className="text-lg font-bold text-yellow-600">{job.pipeline.screening}</div>
                        <div className="text-xs text-yellow-600 font-medium">Screening</div>
                        <div className="text-xs text-gray-500 mt-1">
                          {job.pipeline.applied > 0 ? Math.round((job.pipeline.screening / job.pipeline.applied) * 100) : 0}%
                        </div>
                      </div>
                      <div className="bg-orange-50 rounded-lg p-3 text-center">
                        <div className="text-lg font-bold text-orange-600">{job.pipeline.interview}</div>
                        <div className="text-xs text-orange-600 font-medium">Interview</div>
                        <div className="text-xs text-gray-500 mt-1">
                          {job.pipeline.applied > 0 ? Math.round((job.pipeline.interview / job.pipeline.applied) * 100) : 0}%
                        </div>
                      </div>
                      <div className="bg-green-50 rounded-lg p-3 text-center">
                        <div className="text-lg font-bold text-green-600">{job.pipeline.offer}</div>
                        <div className="text-xs text-green-600 font-medium">Offers</div>
                        <div className="text-xs text-gray-500 mt-1">
                          {job.pipeline.applied > 0 ? Math.round((job.pipeline.offer / job.pipeline.applied) * 100) : 0}%
                        </div>
                      </div>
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
                    {job.description && (
                      <div className="pt-2 border-t border-gray-100">
                        <div className="flex items-center space-x-2 mb-2">
                          <FileText className="h-4 w-4 text-gray-400" />
                          <span className="text-sm font-medium text-gray-900">Description</span>
                        </div>
                        <p className="text-sm text-gray-600 line-clamp-3">
                          {job.description}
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


    </Layout>
  );
}
