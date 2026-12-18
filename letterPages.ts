export interface LetterPage {
  title: string;
  body: string;
}

export interface LetterProfileMeta {
  her_dob?: string;
  your_dob?: string;
  romantic_slug?: string;
}

export const LETTER_PAGE_COUNT = 6;

export function createEmptyLetterPages(): LetterPage[] {
  return Array.from({ length: LETTER_PAGE_COUNT }, (_, idx) => ({
    title: `Page ${idx + 1}`,
    body: '',
  }));
}

export function slugifyRomanticPath(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Parses `site_settings.letter` into 6 editable LetterPage items + optional profile metadata
 * (her_dob, your_dob, romantic_slug) without requiring extra DB columns.
 */
export function parseLetterPayload(raw: string | null | undefined): {
  pages: LetterPage[];
  profile: LetterProfileMeta;
} {
  const empty = createEmptyLetterPages();
  if (!raw || !raw.trim()) {
    return { pages: empty, profile: {} };
  }

  try {
    const parsed = JSON.parse(raw) as {
      __v?: number;
      pages?: Array<{ title?: string; body?: string }>;
      profile?: LetterProfileMeta;
    };
    if (parsed && parsed.__v === 2 && Array.isArray(parsed.pages)) {
      return {
        pages: Array.from({ length: LETTER_PAGE_COUNT }, (_, idx) => ({
          title: parsed.pages?.[idx]?.title ?? `Page ${idx + 1}`,
          body: parsed.pages?.[idx]?.body ?? '',
        })),
        profile: parsed.profile ?? {},
      };
    }
  } catch {
    // Legacy plain text -> put into Page 1
  }

  empty[0] = { title: 'Page 1', body: raw };
  return { pages: empty, profile: {} };
}

export function parseLetterPages(raw: string | null | undefined): LetterPage[] {
  return parseLetterPayload(raw).pages;
}

/**
 * Serializes 6 letter pages + profile metadata into `site_settings.letter`.
 */
export function serializeLetterPayload(
  pages: LetterPage[],
  profile: LetterProfileMeta = {}
): string {
  const normalized = Array.from({ length: LETTER_PAGE_COUNT }, (_, idx) => ({
    title: pages[idx]?.title?.trim() || `Page ${idx + 1}`,
    body: pages[idx]?.body ?? '',
  }));

  return JSON.stringify({
    __v: 2,
    pages: normalized,
    profile: {
      her_dob: profile.her_dob || '',
      your_dob: profile.your_dob || '',
      romantic_slug: profile.romantic_slug
        ? slugifyRomanticPath(profile.romantic_slug)
        : '',
    },
  });
}

export function serializeLetterPages(pages: LetterPage[]): string {
  return serializeLetterPayload(pages, {});
}
