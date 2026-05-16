CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE products (
    id UUID PRIMARY KEY,
    title TEXT,
    description TEXT,
    tags TEXT[],
    price NUMERIC,
    embedding VECTOR(384) -- adjust based on your model
);

CREATE OR REPLACE FUNCTION match_products(
    query_embedding VECTOR,
    match_count INT
)
RETURNS TABLE (
    id UUID,
    title TEXT,
    description TEXT,
    tags TEXT[],
    price NUMERIC,
    similarity FLOAT
)
LANGUAGE SQL
AS $$
    SELECT
        id,
        title,
        description,
        tags,
        price,
        1 - (embedding <=> query_embedding) AS similarity
    FROM products
    ORDER BY embedding <=> query_embedding
    LIMIT match_count;
$$;

CREATE INDEX ON products
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);