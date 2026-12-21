/**
 * Shared demo media: the cast from docs/demo-world.md and flat placeholder pictures. Avatars have
 * no image, so components show initials; every photo is the same neutral placeholder, described by
 * its alt text.
 */

export interface MediaPerson {
  id: string
  name: string
  role?: string
  src: string
}

export interface MediaPhoto {
  id: string
  alt: string
  src: string
  width: number
  height: number
}

const PLACEHOLDER =
  "data:image/svg+xml,%3Csvg class='iris-placeholder' xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1600 1000'%3E%3Crect width='1600' height='1000' fill='%23e3e7ee'/%3E%3Crect x='0' y='640' width='1600' height='360' fill='%23d3d9e3'/%3E%3Ccircle cx='1180' cy='330' r='150' fill='%23c4ccd9'/%3E%3Crect x='220' y='420' width='420' height='320' rx='14' fill='%23cbd2de'/%3E%3C/svg%3E"

export const people = [
  { id: 'katerina-vlachou', name: 'Katerina Vlachou', role: 'Product lead', src: '' },
  { id: 'stelios-antoniou', name: 'Stelios Antoniou', role: 'Backend engineer', src: '' },
  { id: 'nefeli-kontou', name: 'Nefeli Kontou', role: 'Product designer', src: '' },
  { id: 'myrto-lekka', name: 'Myrto Lekka', role: 'Desk editor', src: '' },
  { id: 'thanos-galanis', name: 'Thanos Galanis', role: 'Property manager', src: '' },
  { id: 'ioanna-sarri', name: 'Ioanna Sarri', role: 'Compliance reviewer', src: '' },
  { id: 'dafni-rokka', name: 'Dafni Rokka', role: 'Student', src: '' },
  { id: 'pavlos-kyriazis', name: 'Pavlos Kyriazis', role: 'Founder', src: '' },
  { id: 'ana-ferreira', name: 'Ana Ferreira', role: 'Relocating engineer', src: '' },
  { id: 'clara-weiss', name: 'Clara Weiss', role: 'Data analyst', src: '' },
  { id: 'giulia-ferri', name: 'Giulia Ferri', role: 'Marketing manager', src: '' },
  { id: 'tomasz-wrona', name: 'Tomasz Wrona', role: 'Frontend engineer', src: '' },
  { id: 'henrik-aas', name: 'Henrik Aas', role: 'Operations lead', src: '' },
  { id: 'noor-haddad', name: 'Noor Haddad', role: 'Growth lead', src: '' },
  { id: 'liam-doyle', name: 'Liam Doyle', role: 'Investor relations', src: '' },
] as const satisfies readonly MediaPerson[]

export const photos = [
  {
    id: 'pangrati-room',
    alt: 'A furnished private room in a shared flat in Pangrati',
    src: PLACEHOLDER,
    width: 1600,
    height: 1000,
  },
  {
    id: 'kypseli-floor-plan',
    alt: 'Floor plan of a two-bedroom flat in Kypseli',
    src: PLACEHOLDER,
    width: 1600,
    height: 1000,
  },
  {
    id: 'anasa-note',
    alt: 'A note page open in an Anasa vault',
    src: PLACEHOLDER,
    width: 1600,
    height: 1000,
  },
  {
    id: 'capydb-overview',
    alt: 'The CapyDB project overview with storage and connection meters',
    src: PLACEHOLDER,
    width: 1600,
    height: 1000,
  },
  {
    id: 'notdocs-spec',
    alt: 'A notdocs spec page with tasks and decisions',
    src: PLACEHOLDER,
    width: 1600,
    height: 1000,
  },
  {
    id: 'ermisai-desk',
    alt: 'The ErmisAI review queue on the evening desk',
    src: PLACEHOLDER,
    width: 1600,
    height: 1000,
  },
  {
    id: 'entrolytics-board',
    alt: 'An Entrolytics board comparing two websites',
    src: PLACEHOLDER,
    width: 1600,
    height: 1000,
  },
  {
    id: 'mpath-board',
    alt: 'The mpath expedition board for the public launch',
    src: PLACEHOLDER,
    width: 1600,
    height: 1000,
  },
  {
    id: 'meltemi-inbox',
    alt: 'A Meltemi inbox sorted into Now, Later and Outbox',
    src: PLACEHOLDER,
    width: 1600,
    height: 1000,
  },
  {
    id: 'kumbatio-levels',
    alt: "Kumbatio's five levels from Peak to Rest",
    src: PLACEHOLDER,
    width: 1600,
    height: 1000,
  },
  {
    id: 'polaris-draft',
    alt: 'A Polaris draft with its voice score',
    src: PLACEHOLDER,
    width: 1600,
    height: 1000,
  },
  {
    id: 'opsisid-review',
    alt: 'An OpsisID session waiting for review',
    src: PLACEHOLDER,
    width: 1600,
    height: 1000,
  },
] as const satisfies readonly MediaPhoto[]

export type PersonId = (typeof people)[number]['id']
export type PhotoId = (typeof photos)[number]['id']

/** Looks up a person by id. */
export function person(id: PersonId): MediaPerson {
  return people.find((entry) => entry.id === id)!
}

/** Looks up a photo by id. */
export function photo(id: PhotoId): MediaPhoto {
  return photos.find((entry) => entry.id === id)!
}

/** Avatar source for a person id, for `src` props (empty, so initials show). */
export const avatar = (id: PersonId) => person(id).src

/** The first `count` people, for avatar stacks and lists. */
export const peopleSample = (count: number) => people.slice(0, count)
