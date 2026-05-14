// Shared dog-profile types — imported by components/dogs/* and routes/dogs/$dogId.tsx

export interface PublicDog {
  id: string
  name: string
  breed: string | null
  age_years: number | null
  bio: string | null
  favorite_toy: string | null
  favorite_activity: string | null
  photo_url: string | null
  created_at: number
}
