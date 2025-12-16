export interface ReviewAnalysis {
  id: string;
  reviewerName: string;
  rating: number;
  text: string;
  date: string; // ISO Date string
  fakeScore: number; // 0-100
  flags: string[]; // e.g., "Repetitive Phrasing", "Bot-like Syntax"
  sentiment: 'Positive' | 'Negative' | 'Neutral';
}

export interface AnalysisResult {
  productName: string;
  overallScore: number; // 0 (Legit) - 100 (Fake)
  verdict: string; // e.g., "Highly Suspicious", "Likely Legitimate"
  summary: string;
  keyInsights: string[];
  reviews: ReviewAnalysis[];
  ratingDistribution: { star: number; count: number }[]; // For the new chart
}

export enum AnalysisState {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  COMPLETE = 'COMPLETE',
  ERROR = 'ERROR'
}