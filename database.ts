export interface SiteSettings {
  id: number;
  her_name: string;
  your_name: string;
  start_date: string | null;
  hero_text: string | null;
  letter: string | null;
  proposal_question: string | null;
  proposal_subtext: string | null;
  yes_title: string | null;
  yes_message: string | null;
  music_path: string | null;
  passcode_hint: string | null;
  updated_at?: string;
}

export interface MemoryPhoto {
  id: string;
  memory_id: string;
  photo_path: string;
  caption: string | null;
  sort_order: number;
  created_at?: string;
}

export interface Memory {
  id: string;
  title: string;
  story: string | null;
  memory_date: string | null;
  place: string | null;
  sort_order: number;
  created_at?: string;
  memory_photos?: MemoryPhoto[];
}

export interface Reason {
  id: string;
  text: string;
  sort_order: number;
  created_at?: string;
}

export interface ProposalResponse {
  id: string;
  answer: 'yes';
  no_clicks: number;
  created_at: string;
}
