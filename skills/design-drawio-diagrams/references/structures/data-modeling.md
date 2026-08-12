# Data-modeling family

Use ERD for implementable data schemas and domain models for conceptual relationships and ownership.

- For ERD, distinguish primary keys, foreign keys, optionality, and cardinality.
- Keep attributes short; omit routine audit fields unless requested.
- For domain models, group concepts by bounded context or aggregate.
- Label associations that are not obvious from entity names.
- Arrange high-connectivity entities centrally and reduce crossing relationships.

Never invent data types, keys, or cardinalities. Ask when they materially affect the model.
