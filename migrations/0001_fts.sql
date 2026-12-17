-- Full-text search over shows and episodes (title + description), ranked with bm25.
CREATE VIRTUAL TABLE search_fts USING fts5(
  entity_type UNINDEXED,
  entity_id UNINDEXED,
  slug UNINDEXED,
  title,
  description,
  tokenize = 'porter unicode61'
);

CREATE TRIGGER shows_fts_ai AFTER INSERT ON shows BEGIN
  INSERT INTO search_fts (entity_type, entity_id, slug, title, description)
  VALUES ('show', CAST(new.id AS TEXT), new.slug, new.title, coalesce(new.description, ''));
END;

CREATE TRIGGER shows_fts_au AFTER UPDATE OF title, description, slug ON shows BEGIN
  DELETE FROM search_fts WHERE entity_type = 'show' AND entity_id = CAST(old.id AS TEXT);
  INSERT INTO search_fts (entity_type, entity_id, slug, title, description)
  VALUES ('show', CAST(new.id AS TEXT), new.slug, new.title, coalesce(new.description, ''));
END;

CREATE TRIGGER shows_fts_ad AFTER DELETE ON shows BEGIN
  DELETE FROM search_fts WHERE entity_type = 'show' AND entity_id = CAST(old.id AS TEXT);
END;

CREATE TRIGGER episodes_fts_ai AFTER INSERT ON episodes BEGIN
  INSERT INTO search_fts (entity_type, entity_id, slug, title, description)
  VALUES ('episode', CAST(new.id AS TEXT), new.slug, new.title, coalesce(new.description, ''));
END;

CREATE TRIGGER episodes_fts_au AFTER UPDATE OF title, description, slug ON episodes BEGIN
  DELETE FROM search_fts WHERE entity_type = 'episode' AND entity_id = CAST(old.id AS TEXT);
  INSERT INTO search_fts (entity_type, entity_id, slug, title, description)
  VALUES ('episode', CAST(new.id AS TEXT), new.slug, new.title, coalesce(new.description, ''));
END;

CREATE TRIGGER episodes_fts_ad AFTER DELETE ON episodes BEGIN
  DELETE FROM search_fts WHERE entity_type = 'episode' AND entity_id = CAST(old.id AS TEXT);
END;
