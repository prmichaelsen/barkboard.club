// Component barrel — re-exports UI primitives and custom icons.
// Feature components (DogCard, BarkCard, etc.) are not exported here;
// they live in their route files and import domain types.

// UI primitives — domain-agnostic, pure presentation
export * from './ui'

// Custom dog-specific icons (Bone, Stick, DogSilhouette)
export * from './icons'
