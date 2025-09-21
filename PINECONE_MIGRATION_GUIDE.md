# Pinecone Migration Guide for Emineon ATS

## Why Pinecone is Easy

1. **Fully Managed** - No infrastructure to maintain
2. **Instant Setup** - Create an index in minutes
3. **Simple API** - Clean, straightforward interface
4. **Free Tier** - 1M vectors free (enough for ~50k candidates)
5. **Auto-scaling** - Handles growth automatically

## Setup Time: ~2 Hours

### Step 1: Create Pinecone Account (5 min)
```bash
# Sign up at https://www.pinecone.io
# Get your API key and environment
```

### Step 2: Install SDK (2 min)
```bash
npm install @pinecone-database/pinecone
```

### Step 3: Create Index (5 min)
```typescript
// scripts/setup-pinecone.ts
import { Pinecone } from '@pinecone-database/pinecone';

const pc = new Pinecone({
  apiKey: process.env.PINECONE_API_KEY
});

async function setupPinecone() {
  // Create index if it doesn't exist
  await pc.createIndex({
    name: 'emineon-candidates',
    dimension: 1536, // OpenAI embedding size
    metric: 'cosine',
    spec: {
      serverless: {
        cloud: 'aws',
        region: 'us-west-2'
      }
    }
  });
  
  console.log('✅ Pinecone index created!');
}

setupPinecone();
```

### Step 4: Simple Integration (30 min)
```typescript
// src/lib/vector-db/pinecone-service.ts
import { Pinecone } from '@pinecone-database/pinecone';

export class PineconeService {
  private pc: Pinecone;
  private index: any;
  
  constructor() {
    this.pc = new Pinecone({
      apiKey: process.env.PINECONE_API_KEY!
    });
    this.index = this.pc.index('emineon-candidates');
  }
  
  // Store candidate embedding
  async upsertCandidate(candidateId: string, embedding: number[], metadata: any) {
    await this.index.upsert([{
      id: candidateId,
      values: embedding,
      metadata: {
        firstName: metadata.firstName,
        lastName: metadata.lastName,
        currentTitle: metadata.currentTitle,
        skills: metadata.technicalSkills?.join(', '),
        location: metadata.currentLocation,
        // Add any searchable metadata
      }
    }]);
  }
  
  // Search candidates
  async searchCandidates(queryEmbedding: number[], topK: number = 50) {
    const results = await this.index.query({
      vector: queryEmbedding,
      topK,
      includeMetadata: true,
      includeValues: false
    });
    
    return results.matches;
  }
  
  // Delete candidate
  async deleteCandidate(candidateId: string) {
    await this.index.deleteOne(candidateId);
  }
  
  // Batch operations
  async batchUpsert(candidates: Array<{id: string, embedding: number[], metadata: any}>) {
    // Pinecone handles up to 100 vectors per request
    const batches = [];
    for (let i = 0; i < candidates.length; i += 100) {
      batches.push(candidates.slice(i, i + 100));
    }
    
    for (const batch of batches) {
      await this.index.upsert(
        batch.map(c => ({
          id: c.id,
          values: c.embedding,
          metadata: c.metadata
        }))
      );
    }
  }
}

export const pinecone = new PineconeService();
```

### Step 5: Update Your Existing Code (20 min)
```typescript
// src/lib/embeddings/openai-embeddings.ts
import { pinecone } from '@/lib/vector-db/pinecone-service';

export async function updateCandidateEmbedding(candidateId: string) {
  // ... existing code to generate embedding ...
  
  // Store in PostgreSQL (keep as backup)
  await prisma.searchDocument.upsert({
    where: { sourceType_sourceId: { sourceType: 'CANDIDATE', sourceId: candidateId } },
    update: { embedding: embedding as any },
    create: { /* ... */ }
  });
  
  // Also store in Pinecone
  await pinecone.upsertCandidate(candidateId, embedding, {
    firstName: candidate.firstName,
    lastName: candidate.lastName,
    currentTitle: candidate.currentTitle,
    technicalSkills: candidate.technicalSkills,
    currentLocation: candidate.currentLocation,
    experienceYears: candidate.experienceYears,
    expectedSalary: candidate.expectedSalary,
  });
  
  return embedding;
}
```

### Step 6: Update Search Function (15 min)
```typescript
// src/lib/embeddings/openai-embeddings.ts
export async function searchCandidatesByVector(query: string, limit: number = 50): Promise<any[]> {
  const queryEmbedding = await generateEmbedding(query);
  
  // Search in Pinecone
  const pineconeResults = await pinecone.searchCandidates(queryEmbedding, limit);
  
  // Get full candidate data from PostgreSQL
  const candidateIds = pineconeResults.map(match => match.id);
  const candidates = await prisma.candidate.findMany({
    where: { id: { in: candidateIds } },
    select: { /* ... your fields ... */ }
  });
  
  // Preserve Pinecone's relevance order
  const candidateMap = new Map(candidates.map(c => [c.id, c]));
  return pineconeResults
    .map(match => ({
      ...candidateMap.get(match.id),
      score: match.score
    }))
    .filter(Boolean);
}
```

### Step 7: Migrate Existing Data (45 min for 10k candidates)
```typescript
// scripts/migrate-to-pinecone.ts
import { PrismaClient } from '@prisma/client';
import { pinecone } from '../src/lib/vector-db/pinecone-service';

const prisma = new PrismaClient();

async function migrateEmbeddings() {
  console.log('🚀 Starting Pinecone migration...');
  
  // Get all candidates with embeddings
  const searchDocs = await prisma.searchDocument.findMany({
    where: {
      sourceType: 'CANDIDATE',
      embedding: { not: null }
    }
  });
  
  console.log(`📊 Found ${searchDocs.length} candidates to migrate`);
  
  // Get candidate metadata
  const candidateIds = searchDocs.map(doc => doc.sourceId);
  const candidates = await prisma.candidate.findMany({
    where: { id: { in: candidateIds } }
  });
  
  const candidateMap = new Map(candidates.map(c => [c.id, c]));
  
  // Prepare batch
  const batch = searchDocs.map(doc => {
    const candidate = candidateMap.get(doc.sourceId);
    if (!candidate) return null;
    
    return {
      id: doc.sourceId,
      embedding: doc.embedding as number[],
      metadata: {
        firstName: candidate.firstName,
        lastName: candidate.lastName,
        currentTitle: candidate.currentTitle,
        technicalSkills: candidate.technicalSkills,
        currentLocation: candidate.currentLocation,
        experienceYears: candidate.experienceYears,
      }
    };
  }).filter(Boolean);
  
  // Upload in batches
  await pinecone.batchUpsert(batch);
  
  console.log('✅ Migration complete!');
}

migrateEmbeddings();
```

## Environment Variables
```bash
# .env.local
PINECONE_API_KEY="pc-xxxxx"  # Your Pinecone API key
```

## Testing the Migration
```typescript
// test-pinecone-search.js
async function testPineconeSearch() {
  // Test semantic search
  const results = await fetch('/api/candidates/vector-search?q=senior react developer');
  console.log('Search results:', await results.json());
  
  // Test performance
  console.time('Vector search');
  await fetch('/api/candidates/vector-search?q=python data engineer');
  console.timeEnd('Vector search'); // Should be < 100ms
}
```

## Rollback Plan
Since we're keeping PostgreSQL as backup:
1. Just switch back to PostgreSQL search
2. No data loss
3. Can run both in parallel during testing

## Cost Comparison

### Current PostgreSQL Approach
- Performance degrades with scale
- Complex similarity calculations in JS
- Limited to 1000 candidates per search

### Pinecone
- **Free**: Up to 1M vectors (~50k candidates)
- **Starter**: $70/month for 5M vectors
- **Standard**: $227/month for 25M vectors
- Sub-100ms search latency at any scale

## Timeline
- **Day 1**: Setup Pinecone, integrate, test
- **Day 2**: Migrate existing embeddings
- **Day 3**: Monitor and optimize
- **Total**: 3 days max, can be done in 1 day

## Common Issues & Solutions

### Issue 1: Rate Limits
```typescript
// Add retry logic
async function upsertWithRetry(data: any, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      return await pinecone.upsert(data);
    } catch (error) {
      if (i === retries - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, i)));
    }
  }
}
```

### Issue 2: Metadata Size Limits
```typescript
// Pinecone limits metadata to 40KB per vector
// Store only searchable fields in metadata
const metadata = {
  firstName: candidate.firstName.slice(0, 100),
  lastName: candidate.lastName.slice(0, 100),
  skills: candidate.technicalSkills.slice(0, 10).join(','),
  // Don't store large text fields
};
```

## Why This is Worth It

1. **Instant Performance**: 50-100ms searches vs current 500ms+
2. **Scale Without Worry**: Handles millions of vectors
3. **Better Relevance**: Purpose-built for vector search
4. **Zero Maintenance**: Fully managed service
5. **Easy Integration**: Drop-in replacement for current code

## Next Steps After Pinecone

Once Pinecone is working, you can:
1. Add filtering by metadata
2. Implement hybrid search
3. Use namespaces for multi-tenancy
4. Add real-time indexing
5. Implement feedback loops
