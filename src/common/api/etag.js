// Weak entity tags of versioned reads (backend ADR-102 D7). Plain module.

/** The `If-Match` / `If-None-Match` value for a resource `version` (an opaque string): `W/"<version>"`. */
export const weakEtag = (version) => `W/"${version}"`;
