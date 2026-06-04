CREATE TABLE IF NOT EXISTS ai_usage (
  client_key TEXT NOT NULL,
  window_start TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (client_key, window_start)
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_updated_at ON ai_usage(updated_at);
