export type ChapterId =
  | 'story'
  | 'memories'
  | 'album'
  | 'reasons'
  | 'letter'
  | 'forever';

export interface ChapterMeta {
  id: ChapterId;
  sectionId: string;
  pathSuffix: string;
  label: string;
  badge: string;
  popupTitle: string;
  popupMessage: string;
  emoji: string;
}

export const CHAPTERS: ChapterMeta[] = [
  {
    id: 'story',
    sectionId: 'story',
    pathSuffix: '',
    label: 'Story',
    badge: 'Chapter 01',
    popupTitle: 'Namma Kutti Ulagam',
    popupMessage: 'Unakkaga mattum ready panna chinna love universe ithu...',
    emoji: '✨',
  },
  {
    id: 'memories',
    sectionId: 'memories',
    pathSuffix: 'memories',
    label: 'Memories',
    badge: 'Chapter 02',
    popupTitle: 'Namma Azhagaana Memories',
    popupMessage: 'Ovvoru date-um, ovvoru sirippum innum en nenjula irukku!',
    emoji: '🕰️',
  },
  {
    id: 'album',
    sectionId: 'photo-album',
    pathSuffix: 'album',
    label: 'Album',
    badge: 'Chapter 03',
    popupTitle: 'En Heart-oda Photo Book',
    popupMessage: 'Namma favorite frames ellam rendu azhagaana pages-la irukku!',
    emoji: '📸',
  },
  {
    id: 'reasons',
    sectionId: 'reasons',
    pathSuffix: 'reasons',
    label: 'Reasons',
    badge: 'Chapter 04',
    popupTitle: 'Unnai Enakku Yen Pidikkum?',
    popupMessage: 'Enna ketta 1000 reasons irukku... inga konjam mattum!',
    emoji: '💗',
  },
  {
    id: 'letter',
    sectionId: 'love-letter',
    pathSuffix: 'letter',
    label: 'Letter',
    badge: 'Chapter 05',
    popupTitle: '6-Page Love Letter',
    popupMessage: 'Konjam silent-ah, full-ah manasula vachu padichu paaru chellam...',
    emoji: '💌',
  },
  {
    id: 'forever',
    sectionId: 'forever',
    pathSuffix: 'forever',
    label: 'Forever',
    badge: 'Finale',
    popupTitle: 'Oru Mukkiyamaana Kelvi...',
    popupMessage: 'Ready-aa irukkiya? Ithu thaan en heart-oda real question!',
    emoji: '💍',
  },
];

export const CHAPTER_MAP: Record<ChapterId, ChapterMeta> = CHAPTERS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ChapterId, ChapterMeta>
);

export const ALBUM_PAGE_POPUPS: Record<
  1 | 2,
  { badge: string; title: string; message: string; emoji: string }
> = {
  1: {
    badge: 'Album • Page 1 / 2',
    title: 'Mudhal Frames',
    message: 'Un sirippu irukkura indha photos en favorite treasure!',
    emoji: '📷',
  },
  2: {
    badge: 'Album • Page 2 / 2',
    title: 'Forever Us Frames',
    message: 'Innum neraiya photos serndhu edukkanum chellam!',
    emoji: '🌸',
  },
};

export const LETTER_PAGE_POPUPS: Array<{
  badge: string;
  title: string;
  message: string;
  emoji: string;
}> = [
  {
    badge: 'Letter • Page 1 / 6',
    title: 'Mudhal Paarvai',
    message: 'Namma kadhai start aana azhagaana moment...',
    emoji: '🌹',
  },
  {
    badge: 'Letter • Page 2 / 6',
    title: 'Namma Sirippu',
    message: 'Un sirippu kettu thaan en naal azhagagudhu!',
    emoji: '🥰',
  },
  {
    badge: 'Letter • Page 3 / 6',
    title: 'En Strength',
    message: 'Nee pakkathula irundha edhuvum perusa theriyadhu.',
    emoji: '🫶',
  },
  {
    badge: 'Letter • Page 4 / 6',
    title: 'Romba Pidikkum',
    message: 'Un anbu, un care — idhu podhum en life full-aa!',
    emoji: '💖',
  },
  {
    badge: 'Letter • Page 5 / 6',
    title: 'Namma Kanavugal',
    message: 'Trips, rain walks, coffee dates — ellam un kooda!',
    emoji: '☁️',
  },
  {
    badge: 'Letter • Page 6 / 6',
    title: 'En Vaakkurudhi',
    message: 'Innaikkum, eppovume — un kaiya vida maatten!',
    emoji: '💍',
  },
];

function getBasePrefix(): string {
  const raw = import.meta.env.BASE_URL || '/';
  return raw === '/' ? '' : raw.replace(/\/+$/, '');
}

export function stripBasePath(pathname: string): string {
  const prefix = getBasePrefix();
  if (!prefix) return pathname || '/';
  if (pathname === prefix) return '/';
  if (pathname.startsWith(`${prefix}/`)) {
    return pathname.slice(prefix.length) || '/';
  }
  return pathname || '/';
}

export function buildChapterPath(slug: string, chapterId: ChapterId): string {
  const prefix = getBasePrefix();
  const safeSlug = slug.trim() || 'for-my-chellam';
  const meta = CHAPTER_MAP[chapterId];
  const rel = meta.pathSuffix ? `/for/${safeSlug}/${meta.pathSuffix}` : `/for/${safeSlug}`;
  return `${prefix}${rel}`;
}

export function parseChapterFromPathname(pathname: string): ChapterId | null {
  const parts = stripBasePath(pathname).toLowerCase().split('/').filter(Boolean);
  if (parts.length < 3) return null;
  if (parts[0] !== 'for' && parts[0] !== 'love') return null;
  const suffix = parts[2];
  const matched = CHAPTERS.find((c) => c.pathSuffix === suffix);
  return matched ? matched.id : null;
}

export function parseSlugFromPathname(pathname: string): string | null {
  const parts = stripBasePath(pathname).split('/').filter(Boolean);
  if (parts.length >= 2 && (parts[0] === 'for' || parts[0] === 'love')) {
    return parts[1];
  }
  return null;
}
