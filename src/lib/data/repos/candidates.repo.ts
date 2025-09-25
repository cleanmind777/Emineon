import { query } from '@/lib/db/neon-client';
import { CandidateDTO, ListCandidatesInput } from '@/lib/data/dto/candidate.dto';

function toSafeLimit(limit?: number): number {
  if (!limit || !Number.isFinite(limit) || limit <= 0) return 50;
  return Math.min(limit, 500);
}

function toSafeOffset(offset?: number): number {
  if (!offset || !Number.isFinite(offset) || offset < 0) return 0;
  return offset;
}

export const CandidatesRepo = {
  async list(input: ListCandidatesInput = {}): Promise<CandidateDTO[]> {
    const limit = toSafeLimit(input.limit);
    const offset = toSafeOffset(input.offset);
    const orderBy = (input.sort === 'lastUpdated' ? 'updated_at' : 'created_at');
    const orderDir = (input.order === 'asc' ? 'ASC' : 'DESC');

    if (input.ids && input.ids.length > 0) {
      const rows = await query<any>(
        `SELECT
           id,
           first_name AS "firstName",
           last_name AS "lastName",
           email,
           phone,
           current_title AS "currentTitle",
           current_location AS "currentLocation",
           summary,
           experience_years AS "experienceYears",
           technical_skills AS "technicalSkills",
           soft_skills AS "softSkills",
           programming_languages AS "programmingLanguages",
           frameworks,
           tools_and_platforms AS "toolsAndPlatforms",
           methodologies,
           original_cv_url AS "originalCvUrl",
           original_cv_file_name AS "originalCvFileName",
           original_cv_uploaded_at AS "originalCvUploadedAt",
           education_level AS "educationLevel",
           universities,
           degrees,
           graduation_year AS "graduationYear",
           certifications,
           expected_salary AS "expectedSalary",
           preferred_contract_type AS "preferredContractType",
           freelancer,
           remote_preference AS "remotePreference",
           relocation_willingness AS "relocationWillingness",
           available_from AS "availableFrom",
           seniority_level AS "seniorityLevel",
           professional_headline AS "professionalHeadline",
           spoken_languages AS "spokenLanguages",
           primary_industry AS "primaryIndustry",
           functional_domain AS "functionalDomain",
           tags,
           source,
           matching_score AS "matchingScore",
           status,
           created_at AS "createdAt",
           updated_at AS "lastUpdated"
         FROM candidates
         WHERE (archived = false OR archived IS NULL) AND id = ANY($1)
         ORDER BY ${orderBy} ${orderDir}
         LIMIT $2 OFFSET $3`,
        [input.ids, limit, offset]
      );
      return rows as CandidateDTO[];
    }

    if (input.search && input.search.trim()) {
      const like = `%${input.search.trim()}%`;
      const rows = await query<any>(
        `SELECT
           id,
           first_name AS "firstName",
           last_name AS "lastName",
           email,
           phone,
           current_title AS "currentTitle",
           current_location AS "currentLocation",
           summary,
           experience_years AS "experienceYears",
           technical_skills AS "technicalSkills",
           soft_skills AS "softSkills",
           programming_languages AS "programmingLanguages",
           frameworks,
           tools_and_platforms AS "toolsAndPlatforms",
           methodologies,
           original_cv_url AS "originalCvUrl",
           original_cv_file_name AS "originalCvFileName",
           original_cv_uploaded_at AS "originalCvUploadedAt",
           education_level AS "educationLevel",
           universities,
           degrees,
           graduation_year AS "graduationYear",
           certifications,
           expected_salary AS "expectedSalary",
           preferred_contract_type AS "preferredContractType",
           freelancer,
           remote_preference AS "remotePreference",
           relocation_willingness AS "relocationWillingness",
           available_from AS "availableFrom",
           seniority_level AS "seniorityLevel",
           professional_headline AS "professionalHeadline",
           spoken_languages AS "spokenLanguages",
           primary_industry AS "primaryIndustry",
           functional_domain AS "functionalDomain",
           tags,
           source,
           matching_score AS "matchingScore",
           status,
           created_at AS "createdAt",
           updated_at AS "lastUpdated"
         FROM candidates
         WHERE (archived = false OR archived IS NULL) AND (
           first_name ILIKE $1 OR last_name ILIKE $1 OR email ILIKE $1 OR current_title ILIKE $1 OR current_location ILIKE $1
         )
         ORDER BY ${orderBy} ${orderDir}
         LIMIT $2 OFFSET $3`,
        [like, limit, offset]
      );
      return rows as CandidateDTO[];
    }

    const rows = await query<any>(
      `SELECT
         id,
         first_name AS "firstName",
         last_name AS "lastName",
         email,
         phone,
         current_title AS "currentTitle",
         current_location AS "currentLocation",
         summary,
         experience_years AS "experienceYears",
         technical_skills AS "technicalSkills",
         soft_skills AS "softSkills",
         programming_languages AS "programmingLanguages",
         frameworks,
         tools_and_platforms AS "toolsAndPlatforms",
         methodologies,
         original_cv_url AS "originalCvUrl",
         original_cv_file_name AS "originalCvFileName",
         original_cv_uploaded_at AS "originalCvUploadedAt",
         education_level AS "educationLevel",
         universities,
         degrees,
         graduation_year AS "graduationYear",
         certifications,
         expected_salary AS "expectedSalary",
         preferred_contract_type AS "preferredContractType",
         freelancer,
         remote_preference AS "remotePreference",
         relocation_willingness AS "relocationWillingness",
         available_from AS "availableFrom",
         seniority_level AS "seniorityLevel",
         professional_headline AS "professionalHeadline",
         spoken_languages AS "spokenLanguages",
         primary_industry AS "primaryIndustry",
         functional_domain AS "functionalDomain",
         tags,
         source,
         matching_score AS "matchingScore",
         status,
         created_at AS "createdAt",
         updated_at AS "lastUpdated"
       FROM candidates
       WHERE (archived = false OR archived IS NULL)
       ORDER BY ${orderBy} ${orderDir}
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    return rows as CandidateDTO[];
  },
};


