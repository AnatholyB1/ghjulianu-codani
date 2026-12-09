// Auto-generated TypeScript types for the Supabase schema

export type PortfolioOrder = 'manual' | 'random';

export interface Category {
  id:              string;
  name:            string;
  slug:            string;
  created_at:      string;
  /** EVENTS: protected default category (phase 11). */
  is_default:      boolean;
  /** Display order of the categories (EVENTS first, then position ASC). */
  position:        number;
  /** How the portfolio page of this category orders its photos. */
  portfolio_order: PortfolioOrder;
}

/** Photo <-> category link; the manual order lives here (per category). */
export interface PortfolioPhotoCategory {
  photo_id:    string;
  category_id: string;
  sort_order:  number;
  created_at:  string;
}

export interface Album {
  id:             string;
  title:          string;
  slug:           string;
  year:           string | null;
  category_id:    string | null;
  description:    string | null;
  location:       string | null;
  cover_url:      string | null;
  background_url: string | null;
  is_day:         boolean | null;
  is_public:      boolean;
  access_key:     string | null;
  sort_order:     number;
  created_at:     string;
  updated_at:     string;
  // joined
  category?:      Category | null;
  photos?:        AlbumPhoto[];
}

export interface AlbumPhoto {
  id:         string;
  album_id:   string;
  src:        string;
  width:      number;
  height:     number;
  alt:        string | null;
  is_day:     boolean | null;
  sort_order: number;
  created_at: string;
}

export interface PortfolioPhoto {
  id:         string;
  src:        string;
  width:      number;
  height:     number;
  alt:        string | null;
  is_day:     boolean | null;
  sort_order: number;
  created_at: string;
}
