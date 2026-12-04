export const DEFAULT_CATEGORIES = [
  // Income
  { name: "Salary", type: "income" },
  { name: "Freelance", type: "income" },
  { name: "Investments", type: "income" },
  
  // Expenses - Deductible (Potential)
  { name: "Internet & Utilities", type: "expense", is_deductible: true },
  { name: "Software & Subscriptions", type: "expense", is_deductible: true },
  { name: "Office Supplies", type: "expense", is_deductible: true },
  { name: "Rent (Office)", type: "expense", is_deductible: true },
  { name: "Professional Fees", type: "expense", is_deductible: true },
  { name: "Transport (Business)", type: "expense", is_deductible: true },
  { name: "Education & Training", type: "expense", is_deductible: true },
  
  // Expenses - Personal (Non-Deductible)
  { name: "Groceries", type: "expense", is_deductible: false },
  { name: "Entertainment", type: "expense", is_deductible: false },
  { name: "Dining Out", type: "expense", is_deductible: false },
  { name: "Rent (Home)", type: "expense", is_deductible: false },
  { name: "Personal Care", type: "expense", is_deductible: false },
  { name: "Charity", type: "expense", is_deductible: false }, // Specific rules apply
];

export const KEYWORD_RULES = [
  // --- Income ---
  { keywords: ["salary", "payroll", "wages", "stipend"], category: "Salary", is_deductible: false },
  { keywords: ["upwork", "fiverr", "freelance", "consulting", "contract", "invoice", "project fee", "retainer", "gig"], category: "Freelance", is_deductible: false },
  { keywords: ["dividend", "interest", "coupon", "treasury", "bond", "etf", "stock", "capital gain", "rent received"], category: "Investments", is_deductible: false },

  // --- Connectivity & utilities (deductible) ---
  { keywords: ["mtn", "airtel", "glo", "9mobile", "smile", "spectranet", "starlink", "mainone", "ipnx", "tizeti", "electricity", "ekedc", "ikedc", "ibedc", "aedc", "bedc", "phcn", "water", "waste"], category: "Internet & Utilities", is_deductible: true },

  // --- Software & subscriptions (deductible) ---
  { keywords: ["zoom", "google", "aws", "amazon web", "digitalocean", "vercel", "heroku", "netlify", "adobe", "jetbrains", "github", "gitlab", "linkedin", "slack", "notion", "figma", "canva", "openai", "anthropic", "chatgpt", "microsoft 365", "office 365", "dropbox", "icloud", "adobe cc", "spotify business", "quickbooks", "xero", "freshbooks", "wave", "sage", "paystack", "flutterwave", "stripe"], category: "Software & Subscriptions", is_deductible: true },

  // --- Office & equipment (deductible) ---
  { keywords: ["office", "stationery", "staples", "paper", "printer ink", "toner", "laptop", "monitor", "keyboard", "mouse", "desk", "chair", "furniture", "ikea", "slot", "server", "router", "modem", "mic", "headset", "webcam"], category: "Office Supplies", is_deductible: true },

  // --- Rent & workspace (deductible) ---
  { keywords: ["coworking", "regus", "workspace", "virtual office", "serviced office", "business park"], category: "Rent (Office)", is_deductible: true },

  // --- Professional services (deductible) ---
  { keywords: ["ican", "nba", "icai", "cpa", "chartered", "legal", "lawyer", "attorney", "audit", "accounting", "consultant", "consultancy", "notary", "trademark", "cac", "fiduciary", "tax advisor", "patent", "insurance broker"], category: "Professional Fees", is_deductible: true },

  // --- Transport (business) (deductible) — flag for user review ---
  { keywords: ["uber", "bolt", "indriver", "taxify", "yango", "fuel", "petrol", "diesel", "total", "oando", "mobil", "nnpc", "flight", "air peace", "ibom air", "arokair", "valuejet", "train", "danfo", "keke", "parkway", "haulage", "toll", "park ticket", "event transport"], category: "Transport (Business)", is_deductible: true },

  // --- Education & training (deductible) ---
  { keywords: ["udemy", "coursera", "pluralsight", "linkedin learning", "course", "training", "workshop", "seminar", "conference", "certification", "exam fee", "school fees", "tuition"], category: "Education & Training", is_deductible: true },

  // --- Personal spending (non-deductible) ---
  { keywords: ["shoprite", "spar", "market", "food", "kitchen", "supermarket", "groceries", "chop"], category: "Groceries", is_deductible: false },
  { keywords: ["netflix", "dstv", "gotv", "showmax", "cinema", "spotify", "apple music", "prime video", "disney", "hbo", "youtube premium", "music"], category: "Entertainment", is_deductible: false },
  { keywords: ["pizza", "chicken", "burger", "restaurant", "buka", "kitchen", "lounge", "cafe", "coffee", "starbucks", "kfc", "mcdonald", "juice", "shawarma", "suya"], category: "Dining Out", is_deductible: false },
  { keywords: ["rent", "mortgage", "service charge", "agency fee"], category: "Rent (Home)", is_deductible: false },
  { keywords: ["salon", "barber", "spa", "gym", "fitness", "pharmacy", "chemist", "hospital", "clinic", "doctor", "dental", "cosmetic"], category: "Personal Care", is_deductible: false },
  { keywords: ["charity", "donation", "tithe", "church", "mosque", "temple", "orphanage", "ngO", "foundation"], category: "Charity", is_deductible: false },
  { keywords: ["airtime", "data", "bet9ja", "betking", "sportybet", "1xbet", "betway", "lottery", "baba ijebu"], category: "Personal Care", is_deductible: false },
];
