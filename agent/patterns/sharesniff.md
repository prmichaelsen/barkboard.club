# ShareSniff — canonical share-a-dog widget

## Location

`web/src/components/bark/ShareSniff.tsx`

## What it is

The single canonical component for sharing a dog profile via invite link + QR code.
Promotes itself: renders the dog's avatar, a copyable invite URL, and a downloadable QR PNG.
Fetches the invite token from `/api/dogs/:id/invite` on mount.

## Props

```ts
interface ShareSniffProps {
  dog: ShareSniffDog   // { id, name, breed?, photo_url? }
  onClose?: () => void // show X close button (inline/overlay usage)
  showDogHeader?: boolean  // default true; false when parent shows dog identity
}
```

## When to use

- Any "share this dog" surface — Sniffs page, My Dogs page, dog profile page
- Standalone card: omit `onClose`, keep `showDogHeader={true}`
- Inline panel over content: pass `onClose`, optionally `showDogHeader={false}`

## When NOT to roll a new one

Never build a second ShareSniff variant. Extend this component's props if a new surface
needs different behavior. A new variant fragments the share UX and duplicates invite-token
fetching logic.

## Decision record

`state/decisions.yaml` slug: `sharesniff-consolidation` (2026-05-14)  
Prior art: `DogInviteCard` (me/sniffs.tsx) and `SharePanel` (me/dogs.tsx) — both replaced.
