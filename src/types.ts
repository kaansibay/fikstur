export interface Match {
  id: string;
  home_team: string;
  away_team: string;
  week_number: number;
  date: string;
  time: string | null;
  stadium: string | null;
  score: string | null;
  status: 'scheduled' | 'finished' | 'unknown';
  last_seen_at: string;
  source_url: string;
}

export interface MetaData {
  key: string;
  value: string;
}

export interface ParsedMatch {
  home_team: string;
  away_team: string;
  week_number: number;
  date: string;
  time: string | null;
  stadium: string | null;
  score: string | null;
  status: 'scheduled' | 'finished' | 'unknown';
}
