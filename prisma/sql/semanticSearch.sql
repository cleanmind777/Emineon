-- name: semanticSearch
-- params: embedding float8[], sourceTypes text[] | null, limit int
SELECT id,
       "sourceType",
       "sourceId",
       title,
       text,
       1 - ("embedding_vec" <=> $1::vector) AS vec_score
FROM   "search_documents"
WHERE  ($2::text[] IS NULL OR "sourceType" = ANY($2))
ORDER  BY "embedding_vec" <=> $1::vector
LIMIT  $3;


