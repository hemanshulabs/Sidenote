import { useEffect, useState } from 'react'

export type Contributor = {
  login: string
  avatar_url: string
  html_url: string
  contributions: number
}

// Verified public snapshot from https://api.github.com/repos/hemanshulabs/Sidenote/contributors
export const initialContributors: Contributor[] = [
  { login: 'hemanshulabs', avatar_url: 'https://avatars.githubusercontent.com/u/110720608?v=4', html_url: 'https://github.com/hemanshulabs', contributions: 104 },
  { login: 'SaltGardenia', avatar_url: 'https://avatars.githubusercontent.com/u/177207606?v=4', html_url: 'https://github.com/SaltGardenia', contributions: 23 },
  { login: 'chenxiaokeng666-prog', avatar_url: 'https://avatars.githubusercontent.com/u/285746894?v=4', html_url: 'https://github.com/chenxiaokeng666-prog', contributions: 4 },
  { login: 'vashisht-k', avatar_url: 'https://avatars.githubusercontent.com/u/92300431?v=4', html_url: 'https://github.com/vashisht-k', contributions: 4 },
  { login: 'AyushPaul26', avatar_url: 'https://avatars.githubusercontent.com/u/223253014?v=4', html_url: 'https://github.com/AyushPaul26', contributions: 2 },
  { login: 'senarais', avatar_url: 'https://avatars.githubusercontent.com/u/184482493?v=4', html_url: 'https://github.com/senarais', contributions: 1 },
  { login: 'Aarpit688', avatar_url: 'https://avatars.githubusercontent.com/u/79632012?v=4', html_url: 'https://github.com/Aarpit688', contributions: 1 },
  { login: 'ImagineNotChetng', avatar_url: 'https://avatars.githubusercontent.com/u/82060804?v=4', html_url: 'https://github.com/ImagineNotChetng', contributions: 1 },
  { login: 'GodBoii', avatar_url: 'https://avatars.githubusercontent.com/u/104522085?v=4', html_url: 'https://github.com/GodBoii', contributions: 1 },
  { login: 'amblessly', avatar_url: 'https://avatars.githubusercontent.com/u/251486973?v=4', html_url: 'https://github.com/amblessly', contributions: 1 },
  { login: 'rajvveer', avatar_url: 'https://avatars.githubusercontent.com/u/121601167?v=4', html_url: 'https://github.com/rajvveer', contributions: 1 },
  { login: 'techkayacodes', avatar_url: 'https://avatars.githubusercontent.com/u/74741855?v=4', html_url: 'https://github.com/techkayacodes', contributions: 1 },
]

export function useContributors() {
  const [contributors, setContributors] = useState<Contributor[]>(initialContributors)

  useEffect(() => {
    const controller = new AbortController()
    fetch('https://api.github.com/repos/hemanshulabs/Sidenote/contributors?per_page=50', {
      signal: controller.signal,
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then(async response => {
        if (!response.ok) return
        const data: unknown = await response.json()
        if (!Array.isArray(data)) return
        const valid = data.filter(
          (item): item is Contributor & { type?: string } =>
            typeof item === 'object' &&
            item !== null &&
            (item as { type?: unknown }).type === 'User' &&
            typeof (item as { login?: unknown }).login === 'string' &&
            typeof (item as { avatar_url?: unknown }).avatar_url === 'string' &&
            typeof (item as { html_url?: unknown }).html_url === 'string' &&
            typeof (item as { contributions?: unknown }).contributions === 'number' &&
            (item as { html_url: string }).html_url.startsWith('https://github.com/'),
        )
        if (valid.length > 0) setContributors(valid)
      })
      .catch(() => {
        // Keep the verified snapshot if GitHub API is offline or rate-limited.
      })
    return () => controller.abort()
  }, [])

  return contributors
}
