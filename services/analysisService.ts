import { AnalysisResult, ReviewAnalysis } from "../types";

// --- 1. CONFIGURATION & DICTIONARIES ---

const SUSPICIOUS_KEYWORDS = [
  "buy now", "click here", "free", "guarantee", "marketing", "discount", "offer", "prize", 
  "won", "giveaway", "opt-in", "subscribe", "urgent", "credit card", "investment",
  "refund", "cash", "money back", "gift", "voucher", "coupon", "promo", "deal",
  "100%", "best ever", "miracle", "scam", "fraud", "fake", "steal", "ripoff", "kindly",
  "whatsapp", "telegram", "dm me"
];

const TECH_FEATURES = ["battery life", "screen quality", "wifi connection", "bluetooth pairing", "charging port", "buttons", "sound quality", "build quality", "customer support", "pixels", "resolution"];
const FASHION_FEATURES = ["fabric", "stitching", "sizing", "color", "zipper", "material", "fit", "comfort", "packaging", "hem", "pattern"];
const GENERIC_FEATURES = ["product", "item", "quality", "shipping", "seller", "box", "experience", "value", "service", "delivery"];

const ADJECTIVES_GOOD = ["amazing", "superb", "excellent", "fantastic", "great", "solid", "impressive", "top-notch", "mind-blowing", "life-changing"];
const ADJECTIVES_BAD = ["terrible", "awful", "horrible", "flimsy", "cheap", "broken", "useless", "disappointing", "dead", "trash"];
const ADJECTIVES_OK = ["okay", "decent", "average", "acceptable", "fine", "passable", "meh", "alright"];

const BOT_PHRASES = [
  "DO NOT BUY", "CLICK LINK IN BIO", "BEST ITEM EVER", "TOTAL SCAM", "100% FREE", 
  "KINDLY MESSAGE US", "WHATSAPP ME", "INVESTMENT OPPORTUNITY", "WIN IPHONE"
];

const OPENERS = [
  "I don't usually write reviews, but",
  "Just got this yesterday and",
  "After using this for a week,",
  "My honest opinion:",
  "Bought this on a whim.",
  "Package arrived late, but"
];

const CLOSERS = [
  "Highly recommend!",
  "Will not buy again.",
  "Save your money.",
  "Game changer.",
  "Just go for it.",
  "Disappointed."
];

// --- 2. DETERMINISTIC RANDOM GENERATOR (PRNG) ---

// Linear Congruential Generator for consistent results based on URL seed
let currentSeed = 12345;

function setSeed(str: string) {
  let hash = 0;
  if (str.length === 0) {
     currentSeed = 0;
     return;
  }
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  currentSeed = Math.abs(hash);
}

// Returns pseudo-random float between 0 and 1
function seededRandom(): number {
  currentSeed = (currentSeed * 16807) % 2147483647;
  return (currentSeed - 1) / 2147483646;
}

function getRandomElement<T>(arr: T[]): T {
  return arr[Math.floor(seededRandom() * arr.length)];
}

function generateDate(daysBack: number): string {
  const date = new Date();
  // Use seeded random for date offset
  const offset = Math.floor(seededRandom() * daysBack);
  date.setDate(date.getDate() - offset);
  return date.toISOString().split('T')[0];
}

function generateReviewText(category: 'tech' | 'fashion' | 'generic', rating: number, isFake: boolean): string {
  // 1. If it's a "Bot" fake, return spammy templates (high probability)
  if (isFake && seededRandom() > 0.4) {
    const spamBase = getRandomElement(BOT_PHRASES);
    const connector = ["!!!", "...", " click here "][Math.floor(seededRandom() * 3)];
    // Sometimes repeat the phrase for bot-like effect
    return seededRandom() > 0.5 
      ? `${spamBase} ${connector} ${spamBase}` 
      : `${spamBase} ${connector}`;
  }

  // 2. Construct organic-looking text with grammar variety
  let features = GENERIC_FEATURES;
  if (category === 'tech') features = TECH_FEATURES;
  if (category === 'fashion') features = FASHION_FEATURES;

  const feature = getRandomElement(features);
  
  let adjective = getRandomElement(ADJECTIVES_OK);
  if (rating >= 4) adjective = getRandomElement(ADJECTIVES_GOOD);
  if (rating <= 2) adjective = getRandomElement(ADJECTIVES_BAD);

  // Advanced Templates
  const templates = [
    `The ${feature} is ${adjective}.`,
    `Honestly, the ${feature} was ${adjective}, but I expected more.`,
    `I bought this for the ${feature} and it is ${adjective}.`,
    `Shipping was fast but the ${feature} is ${adjective}.`,
    `Surprisingly ${adjective} considering the price.`,
    `Just received it. The ${feature} looks ${adjective}.`,
    `${getRandomElement(OPENERS)} the ${feature} is simply ${adjective}.`,
    `If you care about ${feature}, this is ${adjective}. ${getRandomElement(CLOSERS)}`
  ];

  // If fake but not obvious spam, use generic short text or mismatched sentiment
  if (isFake) {
     const fakeType = seededRandom();
     if (fakeType > 0.7) return getRandomElement(["Good.", "Nice.", "Ok product.", "Bad.", "Waste.", "Perfect."]);
     if (fakeType > 0.4) return `${feature} is ${adjective} but I ${rating > 3 ? 'hate' : 'love'} it.`; // Logic error
  }

  return getRandomElement(templates);
}

// --- 3. ANALYSIS LOGIC ---

function analyzeSentiment(text: string): 'Positive' | 'Negative' | 'Neutral' {
  const lower = text.toLowerCase();
  let score = 0;
  ADJECTIVES_GOOD.forEach(w => { if (lower.includes(w)) score++; });
  ADJECTIVES_BAD.forEach(w => { if (lower.includes(w)) score--; });
  if (score > 0) return 'Positive';
  if (score < 0) return 'Negative';
  return 'Neutral';
}

function detectFlags(review: { text: string, rating: number, date: string }, allReviews: any[]): { flags: string[], score: number } {
  const flags: string[] = [];
  let score = 0;
  const text = review.text;
  const lowerText = text.toLowerCase();

  // 1. Length & Generic Check
  if (text.length < 15) {
    flags.push("Low Information Content");
    score += 15;
  }

  // 2. Bot/Spam Keywords
  let keywordCount = 0;
  SUSPICIOUS_KEYWORDS.forEach(kw => {
    if (lowerText.includes(kw)) keywordCount++;
  });
  if (keywordCount > 0) {
    flags.push("Spam Keywords");
    score += Math.min(keywordCount * 25, 75);
  }

  // 3. Caps Lock
  const upperCaseCount = text.replace(/[^A-Z]/g, "").length;
  if (text.length > 8 && (upperCaseCount / text.length) > 0.5) {
    flags.push("Excessive Capitalization");
    score += 25;
  }

  // 4. Sentiment Mismatch
  const sentiment = analyzeSentiment(text);
  if ((review.rating >= 4 && sentiment === 'Negative') || (review.rating <= 2 && sentiment === 'Positive')) {
    flags.push("Rating/Sentiment Mismatch");
    score += 40;
  }

  // --- NEW: CONTEXTUAL CHECKS ---

  // 5. Duplicate Content Check
  const duplicates = allReviews.filter(r => r.text === text).length;
  if (duplicates > 1) {
    flags.push("Duplicate Review Text");
    score += 30; 
  }

  // 6. Velocity Check (Same Date Clustering)
  const sameDayCount = allReviews.filter(r => r.date === review.date).length;
  if (sameDayCount > 5) {
    flags.push("High Velocity Cluster");
    score += 20;
  }

  // 7. Repeated Characters (e.g., "gooood")
  if (/([a-z])\1{3,}/.test(lowerText)) {
      flags.push("Unnatural Character Repetition");
      score += 15;
  }

  return { flags, score: Math.min(score, 100) };
}

// --- 4. MAIN FUNCTION ---

export const analyzeUrl = async (url: string): Promise<AnalysisResult> => {
  // Initialize Seed from URL for Consistency
  setSeed(url + "salt_v2"); // salt allows versioning of logic if needed

  await new Promise(resolve => setTimeout(resolve, 1500)); // Simulate processing

  // 1. Determine Product Context
  const lowerUrl = url.toLowerCase();
  let category: 'tech' | 'fashion' | 'generic' = 'generic';
  if (lowerUrl.match(/phone|laptop|tech|electronic|audio|screen|mouse|keyboard/)) category = 'tech';
  if (lowerUrl.match(/dress|shirt|cloth|shoe|wear|fashion|pant|jacket/)) category = 'fashion';

  // 2. Determine "Risk Profile" deterministically
  // Use seededRandom() to decide if this specific URL is "scammy" or "legit"
  const riskSeed = seededRandom();
  const isScamSimulation = riskSeed > 0.5; // 50% chance of being high risk based on URL
  
  const reviewsToGenerate = 15;
  const rawReviews = [];
  
  // 3. Generate Data
  for (let i = 0; i < reviewsToGenerate; i++) {
    let rating = 5;
    let isFake = false;
    let date = generateDate(60); 

    if (isScamSimulation) {
      // Scam Profile: Bimodal (1s and 5s), clusters, fake text
      // 40% chance 5 stars, 40% chance 1 star, 20% mid
      const r = seededRandom();
      if (r < 0.4) rating = 5;
      else if (r < 0.8) rating = 1;
      else rating = 2 + Math.floor(seededRandom() * 3);

      isFake = seededRandom() > 0.3; // 70% chance of being fake content
      
      // Velocity Burst: Force date to be "today" for many reviews
      if (seededRandom() > 0.4) date = generateDate(1); 
    } else {
      // Legit Profile: Skewed towards 4-5, mostly organic
      const r = seededRandom();
      if (r > 0.85) rating = 2; // Occasional bad review
      else if (r > 0.65) rating = 3;
      else if (r > 0.3) rating = 4;
      else rating = 5;
      
      isFake = seededRandom() > 0.85; // 15% noise/spam even on legitimate products
    }

    rawReviews.push({
      id: `rev-${i}`,
      reviewerName: `User ${i + 1}`, // Sequential naming
      rating,
      text: generateReviewText(category, rating, isFake),
      date
    });
  }

  // 4. Analyze Data (Contextually)
  const analyzedReviews: ReviewAnalysis[] = rawReviews.map(review => {
    const { flags, score } = detectFlags(review, rawReviews);
    return {
      ...review,
      fakeScore: score,
      flags,
      sentiment: analyzeSentiment(review.text)
    };
  });

  // 5. Calculate Aggregates
  const totalScore = analyzedReviews.reduce((acc, curr) => acc + curr.fakeScore, 0);
  const avgScore = Math.round(totalScore / analyzedReviews.length);
  
  // Sort by Suspicion
  analyzedReviews.sort((a, b) => b.fakeScore - a.fakeScore);

  // Verdict Logic
  let verdict = "LEGITIMATE";
  let summary = "";
  if (avgScore > 65) {
    verdict = "HIGHLY SUSPICIOUS";
    summary = "We detected coordinated activity. Multiple reviews share identical phrasing or timestamps, indicating a likely bot attack or paid review campaign.";
  } else if (avgScore > 35) {
    verdict = "SUSPICIOUS";
    summary = "Caution advised. While some reviews appear organic, there is a statistically unlikely cluster of high ratings with low-information text.";
  } else {
    verdict = "LEGITIMATE";
    summary = "This product's review profile appears natural. The distribution of sentiment and dates follows expected organic patterns.";
  }

  const keyInsights = [
    `Velocity Check: ${analyzedReviews.filter(r => r.flags.includes("High Velocity Cluster")).length > 0 ? "FAILED (Abnormal spike detected)" : "PASSED (Consistent flow)"}`,
    `Duplicate Content: ${analyzedReviews.filter(r => r.flags.includes("Duplicate Review Text")).length} instances found.`,
    `Bot Probability: ${Math.round((analyzedReviews.filter(r => r.fakeScore > 70).length / analyzedReviews.length) * 100)}% of reviews flagged as non-human.`
  ];

  // Calculate Distribution for Chart
  const distributionMap = [0,0,0,0,0,0]; // index 1-5
  analyzedReviews.forEach(r => distributionMap[r.rating]++);
  const ratingDistribution = [
    { star: 1, count: distributionMap[1] },
    { star: 2, count: distributionMap[2] },
    { star: 3, count: distributionMap[3] },
    { star: 4, count: distributionMap[4] },
    { star: 5, count: distributionMap[5] },
  ];

  // Extract name for display
  let name = "Unknown Product";
  try {
    const urlObj = new URL(url);
    const path = urlObj.pathname.split('/').filter(Boolean).pop();
    if (path) name = path.replace(/[-_]/g, ' ').replace(/\.html?$/, '');
    else name = urlObj.hostname;
  } catch (e) {}

  return {
    productName: name.charAt(0).toUpperCase() + name.slice(1),
    overallScore: avgScore,
    verdict,
    summary,
    keyInsights,
    reviews: analyzedReviews,
    ratingDistribution
  };
};