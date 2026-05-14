-- 0010_prune_conditions: clear orphaned treats/shady_spot_open reports
-- treats-spotted and shady-spot conditions removed from the product.
-- Existing tagged reports are silently cleared (low signal, low volume).
UPDATE reports
SET cleared_at = CAST((unixepoch() * 1000) AS INTEGER)
WHERE kind IN ('treats', 'shady_spot_open')
  AND cleared_at IS NULL;
