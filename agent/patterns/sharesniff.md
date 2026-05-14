# ShareSniff — canonical share-a-dog component

**Location:** `web/src/components/bark/ShareSniff.tsx`

**Decision:** `state/decisions.yaml` → `sharesniff-consolidation` (2026-05-14)

## What it does

Renders a share panel for a single dog: generates an invite URL via
`/api/dogs/:id/invite`, displays it with a copy-to-clipboard button,
and shows a scannable QR code with PNG download.

## Props

```ts
interface ShareSniffProps {
  dog: ShareSniffDog       // { id, name, breed, photo_url }
  onClose?: () => void     // If provided, renders a close button (panel mode)
  showDogHeader?: boolean  // If true, renders dog avatar + name header (standalone card mode)
}
```

## When to use

- Any surface where the user can share a dog's invite link.
- Pass `showDogHeader={true}` for standalone card contexts (e.g., sniffs page).
- Pass `onClose` for inline panel contexts (e.g., my dogs page).

## When NOT to roll a new one

Never build a custom share-link widget for a dog — always import the canonical component.
If the canonical component lacks a feature you need, extend it there.

## Usage example

```tsx
import { ShareSniff } from '~/components/bark/ShareSniff'

// Inline panel (my dogs page pattern)
<ShareSniff dog={dog} onClose={() => setShareOpen(false)} />

// Standalone card (sniffs page pattern)
<ShareSniff dog={dog} showDogHeader />
```
