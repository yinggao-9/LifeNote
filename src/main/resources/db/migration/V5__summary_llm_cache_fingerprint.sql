-- ============================================================
-- V5: make the cached monthly paragraph expire on data change.
-- The column stores a fingerprint of the numbers the paragraph
-- was written from (counts, completion rate, postponements).
-- A row whose fingerprint no longer matches is regenerated on
-- the next read; NULL means "written before this column
-- existed" and is treated as stale.
-- ============================================================

ALTER TABLE summary_llm_cache
    ADD COLUMN data_fingerprint VARCHAR(64);
