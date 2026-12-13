export interface InterestArea {
    number: string;
    title: string;
    description: string;
    introduction?: string;
    topics: string[];
    link: string;
    projectCategory: string;
    linkLabel: string;
}

export interface FeaturedProject {
    number: string;
    title: string;
    description: string;
    tags: string[];
    link: string;
    linkLabel: string;
    category: string;
    subcategory?: string;
    featured?: boolean;
    status?: string;
}

export const INTEREST_AREAS: InterestArea[] = [
    { number: '01', title: 'Mathematics & Statistics and Computer Science', description: 'Building the quantitative foundation for better questions and clearer decisions.', introduction: 'A space to organise the knowledge and concepts I am currently studying, and to record insights gained along the way.', topics: ['Linear algebra', 'Probability', 'Regression', 'Quantitative methods'], link: 'projects/mathematics/', projectCategory: 'mathematics', linkLabel: 'Explore area' },
    { number: '02', title: 'Finance', description: 'Studying how capital, markets, and real-world constraints shape value.', introduction: 'A space to share data-driven analysis and financial modelling projects, drawing on my interests in financial markets, investing, risk management and real estate finance. I explore insights by applying theory to real-world financial markets.', topics: ['Equity', 'Property', 'Macro', 'Valuation'], link: 'projects/finance/', projectCategory: 'finance', linkLabel: 'View projects' },
    { number: '03', title: 'App/Web development', description: 'Making useful tools where analysis meets thoughtful product design.', introduction: 'I enjoy turning everyday ideas into working services and develop apps and websites as a hobby. Here I share my projects and the process behind them, including Our Trip Plan, a travel planner app I built.', topics: ['Mobile development', 'React Native', 'Supabase', 'Product design'], link: 'projects/app-web/', projectCategory: 'app-web', linkLabel: 'View projects' },
];

export const FEATURED_PROJECTS: FeaturedProject[] = [
    { number: '11', title: 'Korea Real Estate Finance & Risk Analytics', description: 'Underwrite a Seoul office development with FRED Korean market rates, property valuation, debt and equity cash flows, Monte Carlo risk, financing optimisation and residual land valuation.', tags: ['Real Estate Finance', 'Python', 'FRED', 'Risk Analytics'], link: 'projects/real-estate-finance/', linkLabel: 'Open finance & risk lab', category: 'finance', subcategory: 'financial-modelling-for-real-estate', status: 'Interactive · FRED observations / explicit demo' },
    { number: '10', title: 'Two REITs, One Allocation: A Property Portfolio Lab', description: 'Adjust office and logistics REIT weights, compare maximum Sharpe and minimum risk allocations, and test rate shocks under a volatility budget. Article in Korean.', tags: ['Real Estate', 'Portfolio Optimisation', 'Interactive'], link: 'projects/property-portfolio/', linkLabel: 'Open portfolio lab (Korean)', category: 'finance', subcategory: 'financial-modelling-for-real-estate', status: 'Browser simulation · Illustrative assumptions' },
    { number: '09', title: 'Listed REIT Risk and Return Dashboard', description: 'Explore precomputed, periodically updated REIT financial ratios, approximate FFO, price returns, drawdowns and volatility.', tags: ['Finance', 'DART', 'Financial Statements'], link: 'projects/dart-financials/', linkLabel: 'Explore financials (Korean)', category: 'finance', subcategory: 'financial-modelling-for-real-estate', status: 'Saved analysis · Latest 2 years' },
    { number: '08', title: 'Korea and US Macro Indicators and Korean Housing', description: 'BIS credit-to-GDP, FRED interest rates and real GDP growth, with Korean explanations of housing cycles and transaction sentiment.', tags: ['Finance', 'Housing', 'BIS', 'FRED'], link: 'projects/korea-us-macro-housing/', linkLabel: 'Read analysis (Korean)', category: 'finance', subcategory: 'research-and-analysis', status: 'FRED indicators · Interactive charts' },
    { number: '07', title: 'Can Bond Yields Help Read the Equity Market?', description: 'Understand 2s10s curve regimes and why a bull steepener supports equities only when growth and employment hold up.', tags: ['Finance', 'Yield Curve', 'Equities'], link: 'projects/bond-yields-and-equities/', linkLabel: 'Read framework', category: 'finance', subcategory: 'research-and-analysis', status: 'Learning project · Scenario framework' },
    { number: '06', title: 'Brinson Attribution: An Interactive Performance Lab', description: 'Decompose active return into allocation, selection and interaction. Compare BHB and BF, experiment with sector weights, and reproduce the results in Python.', tags: ['Finance', 'Performance Attribution', 'Python'], link: 'projects/brinson-attribution/', linkLabel: 'Open attribution lab', category: 'finance', subcategory: 'research-and-analysis', status: 'Interactive · BHB / BF' },
    { number: '05', title: '신경망의 기본 구조와 작동 원리 - 순전파와 역전파', description: 'A step-by-step Korean note on forward propagation, backpropagation and gradient descent, using a simple logistic regression example.', tags: ['Machine Learning', 'Calculus', 'Logistic Regression'], link: 'projects/mathematics/forward-and-backpropagation/', linkLabel: 'Read note (Korean)', category: 'mathematics', status: 'Learning note · 12 Nov 2026' },
    { number: '01', title: 'Hotel Asset Management & Capex Investment Analysis', description: 'An interactive hotel operating model comparing room rates, occupancy, revenue and EBITDA.', tags: ['Finance', 'Hotel', 'Modelling'], link: 'projects/hotel-asset-management/', linkLabel: 'Open operating model', category: 'finance', subcategory: 'research-and-analysis', status: 'Phases 1–5 available' },
    { number: '', title: 'Our Trip Plan', description: 'A collaborative travel planning product built to make shared itineraries easier to manage.', tags: ['Mobile', 'React Native', 'Travel app'], link: 'https://ourtripplan.com', linkLabel: 'View the project', category: 'app-web', status: 'Live' },
    { number: '03', title: 'Korean Rates and Real Estate Financing with FRED', description: 'Korean market rates, Korea and US macro indicators, and illustrative financing stress tests. Article in Korean.', tags: ['Finance', 'FRED', 'Interest Rates'], link: 'projects/korean-interest-rate-credit-spread/', linkLabel: 'Read research', category: 'finance', subcategory: 'research-and-analysis', status: 'FRED data · 2010 onwards' },
    { number: '04', title: 'How Unusual Is the Nasdaq’s Move After a U.S. Midterm Election?', description: 'Fourteen midterms, recent-market percentiles and 10,000 matched-Wednesday simulations using FRED NASDAQCOM.', tags: ['Statistics', 'Simulation', 'Financial Risk'], link: 'projects/nasdaq-after-us-midterm-elections/', linkLabel: 'Read research', category: 'finance', subcategory: 'research-and-analysis', status: '1974–2026 · Reproducible analysis' },
];
