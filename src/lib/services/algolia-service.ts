import { 
  searchClient,
  writeClient,
  CANDIDATES_INDEX,
  JOBS_INDEX,
  transformCandidateForAlgolia,
  transformJobForAlgolia,
  candidateSearchConfig,
  jobSearchConfig
} from '@/lib/algolia';

// Lazy-load Prisma only in methods that need it to avoid import-time failures
async function getPrisma() {
  const mod = await import('@/lib/prisma');
  return mod.prisma as any;
}

// Deprecated: legacy direct Algolia helpers. Kept temporarily for backward compatibility.
export class AlgoliaService {
  // Initialize indices with proper settings
  static async initializeIndices() {
    try {
      console.log('🔧 Setting up Algolia indices...');

      // Configure candidates index
      const candIndex = writeClient.initIndex(CANDIDATES_INDEX);
      await candIndex.setSettings(candidateSearchConfig as any);
      console.log('✅ Candidates index configured');

      // Configure jobs index  
      const jobIndex = writeClient.initIndex(JOBS_INDEX);
      await jobIndex.setSettings(jobSearchConfig as any);
      console.log('✅ Jobs index configured');

      return { success: true };
    } catch (error) {
      console.error('❌ Error initializing Algolia indices:', error);
      throw error;
    }
  }

  // Index all candidates
  static async indexAllCandidates() {
    try {
      console.log('📊 Fetching all non-archived candidates...');

      const prisma = await getPrisma();
      const candidates = await prisma.candidate.findMany({
        where: { archived: false },
        orderBy: { createdAt: 'desc' }
      });

      console.log(`📝 Transforming ${candidates.length} candidates for Algolia...`);
      
      const algoliaObjects = candidates.map(transformCandidateForAlgolia);

      if (algoliaObjects.length > 0) {
        console.log('🚀 Uploading candidates to Algolia...');
        const index = writeClient.initIndex(CANDIDATES_INDEX);
        const result = await index.saveObjects(algoliaObjects);
        console.log(`✅ Successfully indexed ${algoliaObjects.length} candidates`);
        return result;
      } else {
        console.log('ℹ️ No candidates to index');
        return { objectIDs: [] };
      }
    } catch (error) {
      console.error('❌ Error indexing candidates:', error);
      throw error;
    }
  }

  // Index all jobs
  static async indexAllJobs() {
    try {
      console.log('📊 Fetching all active jobs...');

      const prisma = await getPrisma();
      const jobs = await prisma.job.findMany({
        where: { 
          status: { not: 'ARCHIVED' } // Assuming jobs have similar archiving
        },
        orderBy: { createdAt: 'desc' }
      });

      console.log(`📝 Transforming ${jobs.length} jobs for Algolia...`);
      
      const algoliaObjects = jobs.map(transformJobForAlgolia);

      if (algoliaObjects.length > 0) {
        console.log('🚀 Uploading jobs to Algolia...');
        const index = writeClient.initIndex(JOBS_INDEX);
        const result = await index.saveObjects(algoliaObjects);
        console.log(`✅ Successfully indexed ${algoliaObjects.length} jobs`);
        return result;
      } else {
        console.log('ℹ️ No jobs to index');
        return { objectIDs: [] };
      }
    } catch (error) {
      console.error('❌ Error indexing jobs:', error);
      throw error;
    }
  }

  // Index a single candidate
  static async indexCandidate(candidateId: string) {
    try {
      const prisma = await getPrisma();
      const candidate = await prisma.candidate.findUnique({
        where: { id: candidateId }
      });

      if (!candidate) {
        throw new Error('Candidate not found');
      }

      if (candidate.archived) {
        // Remove from index if archived
        const index = writeClient.initIndex(CANDIDATES_INDEX);
        await index.deleteObject(candidateId);
        console.log(`🗑️ Removed archived candidate ${candidateId} from Algolia`);
        return { deleted: true };
      } else {
        // Add/update in index
        const algoliaObject = transformCandidateForAlgolia(candidate);
        const index = writeClient.initIndex(CANDIDATES_INDEX);
        const result = await index.saveObject(algoliaObject);
        console.log(`✅ Indexed candidate ${candidateId} in Algolia`);
        return result;
      }
    } catch (error) {
      console.error(`❌ Error indexing candidate ${candidateId}:`, error);
      throw error;
    }
  }

  // Index a single job
  static async indexJob(jobId: string) {
    try {
      const prisma = await getPrisma();
      const job = await prisma.job.findUnique({
        where: { id: jobId }
      });

      if (!job) {
        throw new Error('Job not found');
      }

      if (job.status === 'ARCHIVED') {
        // Remove from index if archived
        const index = writeClient.initIndex(JOBS_INDEX);
        await index.deleteObject(jobId);
        console.log(`🗑️ Removed archived job ${jobId} from Algolia`);
        return { deleted: true };
      } else {
        // Add/update in index
        const algoliaObject = transformJobForAlgolia(job);
        const index = writeClient.initIndex(JOBS_INDEX);
        const result = await index.saveObject(algoliaObject);
        console.log(`✅ Indexed job ${jobId} in Algolia`);
        return result;
      }
    } catch (error) {
      console.error(`❌ Error indexing job ${jobId}:`, error);
      throw error;
    }
  }

  // Remove candidate from index
  static async removeCandidate(candidateId: string) {
    try {
      const index = writeClient.initIndex(CANDIDATES_INDEX);
      await index.deleteObject(candidateId);
      console.log(`🗑️ Removed candidate ${candidateId} from Algolia index`);
      return { success: true };
    } catch (error) {
      console.error(`❌ Error removing candidate ${candidateId} from Algolia:`, error);
      throw error;
    }
  }

  // Remove job from index
  static async removeJob(jobId: string) {
    try {
      const index = writeClient.initIndex(JOBS_INDEX);
      await index.deleteObject(jobId);
      console.log(`🗑️ Removed job ${jobId} from Algolia index`);
      return { success: true };
    } catch (error) {
      console.error(`❌ Error removing job ${jobId} from Algolia:`, error);
      throw error;
    }
  }

  // Search candidates
  static async searchCandidates(query: string, filters?: any, options?: any) {
    try {
      // Extract limit and page from options, exclude them from spread
      const { limit, page: optionsPage, ...otherOptions } = options || {};
      
      const searchOptions = {
        hitsPerPage: limit || 20,
        page: optionsPage || 0,
        filters: filters ? Object.entries(filters)
          .filter(([_, value]) => value !== undefined && value !== '')
          .map(([key, value]) => `${key}:"${value}"`)
          .join(' AND ') : '',
        ...otherOptions
      };

      const index = searchClient.initIndex(CANDIDATES_INDEX);
      const result = await index.search(query, searchOptions as any);
      return result as any;
    } catch (error) {
      console.error('❌ Error searching candidates:', error);
      throw error;
    }
  }

  // Search jobs
  static async searchJobs(query: string, filters?: any, options?: any) {
    try {
      // Extract limit and page from options, exclude them from spread
      const { limit, page: optionsPage, ...otherOptions } = options || {};
      
      const searchOptions = {
        hitsPerPage: limit || 20,
        page: optionsPage || 0,
        filters: filters ? Object.entries(filters)
          .filter(([_, value]) => value !== undefined && value !== '')
          .map(([key, value]) => `${key}:"${value}"`)
          .join(' AND ') : '',
        ...otherOptions
      };

      const index = searchClient.initIndex(JOBS_INDEX);
      const result = await index.search(query, searchOptions as any);
      return result as any;
    } catch (error) {
      console.error('❌ Error searching jobs:', error);
      throw error;
    }
  }

  // Clear all indices (for development/testing)
  static async clearAllIndices() {
    try {
      const candIndex = writeClient.initIndex(CANDIDATES_INDEX);
      const jobIndex = writeClient.initIndex(JOBS_INDEX);
      await candIndex.clearObjects();
      await jobIndex.clearObjects();
      console.log('🧹 Cleared all Algolia indices');
      return { success: true };
    } catch (error) {
      console.error('❌ Error clearing indices:', error);
      throw error;
    }
  }

  // Get index statistics
  static async getIndexStats() {
    try {
      const candIndex = writeClient.initIndex(CANDIDATES_INDEX);
      const jobIndex = writeClient.initIndex(JOBS_INDEX);
      const candidatesStats = await candIndex.getSettings();
      const jobsStats = await jobIndex.getSettings();
      
      return {
        candidates: candidatesStats,
        jobs: jobsStats
      };
    } catch (error) {
      console.error('❌ Error getting index stats:', error);
      throw error;
    }
  }

  // Apply Copilot-focused settings: synonyms, minor tweaks
  static async applyCopilotSettings() {
    try {
      const candidateSynonyms = [
        {
          objectID: 'syn-data-engineer',
          type: 'synonym',
          synonyms: ['data engineer','big data engineer','etl engineer','spark engineer','kafka engineer','data platform engineer'],
        },
        {
          objectID: 'syn-software-engineer',
          type: 'synonym',
          synonyms: ['software engineer','developer','dev'],
        },
        {
          objectID: 'syn-react',
          type: 'synonym',
          synonyms: ['react','react.js','reactjs'],
        },
        {
          objectID: 'syn-postgres',
          type: 'synonym',
          synonyms: ['postgres','postgresql','pg'],
        },
      ];

      const jobSynonyms = [
        {
          objectID: 'syn-data-engineer-job',
          type: 'synonym',
          synonyms: ['data engineer','big data engineer','etl','spark','kafka','airflow'],
        },
        {
          objectID: 'syn-frontend',
          type: 'synonym',
          synonyms: ['frontend','front-end','front end'],
        },
      ];

      const candIndex = writeClient.initIndex(CANDIDATES_INDEX);
      const jobIndex = writeClient.initIndex(JOBS_INDEX);

      await candIndex.saveSynonyms(candidateSynonyms, { replaceExistingSynonyms: true });
      await jobIndex.saveSynonyms(jobSynonyms, { replaceExistingSynonyms: true });

      // Light settings adjustments beneficial for Copilot free text
      await candIndex.setSettings({ removeStopWords: true, queryLanguages: ['en','fr','de','es','it'] });
      await jobIndex.setSettings({ removeStopWords: true, queryLanguages: ['en','fr','de','es','it'] });

      return { success: true };
    } catch (error) {
      console.error('❌ Error applying Copilot settings:', error);
      throw error;
    }
  }

  // Basic health check to validate env and connectivity
  static async healthCheck() {
    const appIdOk = !!process.env.ALGOLIA_APP_ID;
    const searchKeyOk = !!process.env.ALGOLIA_SEARCH_API_KEY;
    const writeKeyOk = !!process.env.ALGOLIA_WRITE_API_KEY;
    let canWrite = false;
    let candidatesReachable = false;
    let jobsReachable = false;
    try {
      // Fetch settings as a lightweight write auth test
      const idx = writeClient.initIndex(CANDIDATES_INDEX);
      await idx.getSettings();
      canWrite = true;
    } catch {}
    try {
      await searchClient.initIndex(CANDIDATES_INDEX).search('test', { hitsPerPage: 1 });
      candidatesReachable = true;
    } catch {}
    try {
      await searchClient.initIndex(JOBS_INDEX).search('test', { hitsPerPage: 1 });
      jobsReachable = true;
    } catch {}
    return {
      appIdOk,
      searchKeyOk,
      writeKeyOk,
      canWrite,
      candidatesReachable,
      jobsReachable,
      indices: { candidates: CANDIDATES_INDEX, jobs: JOBS_INDEX },
    };
  }
}
