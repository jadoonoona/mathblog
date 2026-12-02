import { websiteText, type CatalogLanguage } from './websites-i18n.ts';

export interface Website {
    id: string;
    title: string;
    url: string;
    description: string;
    category: string;
    tags: string[];
    /** Path under public/, without a leading slash; empty string uses the text fallback. */
    thumbnail: string;
    addedAt: string;
}

// Starter entries, not personal recommendations. Add entries here without changing the UI.
export const websites: Website[] = [
    { id: 'molit-reits', title: '국토교통부 리츠정보시스템', url: 'https://reits.molit.go.kr/pub/main/mainPage', description: '국토교통부가 주관하고 한국부동산원이 운영하는 리츠정보시스템. 리츠 조회, 공시·투자보고서, 상장리츠 현황, 공모일정과 리츠 통계를 확인할 수 있습니다.', category: '부동산', tags: ['부동산', '데이터', '통계', '리서치'], thumbnail: '', addedAt: '2026-12-02' },
    { id: 'khi-housing-outlook-2026', title: '주택산업연구원 2026년 주택시장 전망', url: 'https://www.khi.re.kr/info/info3.php?boardid=board4&mode=view&idx=44&sk=&sw=&offset=', description: '주택산업연구원이 2025년 12월 발표한 2026년 주택시장 전망. 주택시장 전망과 정책방향 보고서 및 보도자료 PDF를 확인할 수 있습니다.', category: '부동산', tags: ['부동산', '리서치'], thumbnail: '', addedAt: '2026-12-02' },
    { id: 'lhri-real-estate-market-trends', title: 'LH토지주택연구원 부동산시장 동향', url: 'https://lhri.lh.or.kr/web/pblictn/PblictnList.do?menuIdx=347&pblictnCode=ESTATE_MRKT', description: 'LH토지주택연구원의 부동산시장 동향 보고서 모음. 부동산경제, 주택 매매·전월세, 주택 공급과 토지시장 동향 및 통계표를 살펴볼 수 있습니다.', category: '부동산', tags: ['부동산', '리서치', '통계'], thumbnail: '', addedAt: '2026-12-02' },
    { id: 'hana-real-estate-outlook-2025', title: '하나금융연구소 2025년 부동산시장 전망', url: 'https://www.hanaif.re.kr/boardDetail.do?hmpeSeqNo=36300', description: '하나금융연구소가 2024년 10월 발표한 2025년 부동산시장 전망 보고서. 부동산시장 전망과 공급·수요·정책 관련 분석 및 PDF를 확인할 수 있습니다.', category: '부동산', tags: ['부동산', '리서치'], thumbnail: '', addedAt: '2026-12-02' },
    { id: 'kb-real-estate-report-2026', title: '2026 KB 부동산 보고서', url: 'https://www.kbfg.com/kbresearch/report/reportView.do?reportId=2000492', description: 'KB경영연구소의 2026년 부동산 보고서. 주택시장 진단과 전망, 매매·전세시장 설문조사, 수도권 및 상업용 부동산시장 분석과 PDF를 확인할 수 있습니다.', category: '부동산', tags: ['부동산', '리서치'], thumbnail: '', addedAt: '2026-12-02' },
    { id: 'bis-credit-gaps', title: 'BIS 신용갭 (Credit-to-GDP gaps)', url: 'https://data.bis.org/topics/CREDIT_GAPS', description: '국제결제은행(BIS)의 국가별 GDP 대비 신용갭 데이터. GDP 대비 신용 비율과 장기 추세의 차이를 통해 과도한 신용 축적을 살펴볼 수 있습니다.', category: '금융·경제', tags: ['데이터', '통계', '리서치'], thumbnail: '', addedAt: '2026-12-01' },
    { id: 'seoul-open-api', title: '서울 열린데이터광장 Open API 이용안내', url: 'https://data.seoul.go.kr/together/guide/useGuide.do', description: '서울 열린데이터광장의 공공데이터 Open API 이용안내. 인증키 신청 방법, 언어별 샘플 코드와 활용 동영상 가이드를 제공합니다.', category: '데이터·시각화', tags: ['데이터', '공공데이터', 'API', '문서'], thumbnail: '', addedAt: '2026-12-01' },
    { id: 'reb-open-api', title: '한국부동산원 부동산통계 Open API', url: 'https://www.reb.or.kr/r-one/portal/openapi/openApiIntroPage.do', description: '한국부동산원의 부동산통계 Open API 안내. 제공 API 목록, 인증키 발급과 개발가이드를 확인할 수 있습니다.', category: '부동산', tags: ['부동산', '통계', '공공데이터', 'API'], thumbnail: '', addedAt: '2026-12-01' },
    { id: 'kosis', title: 'KOSIS 국가통계포털', url: 'https://kosis.kr/index/index.do', description: '인구, 고용, 물가 등 다양한 분야의 국가통계를 검색하는 포털. 국내·국제 통계와 지역별 지표를 통계표와 시각화로 살펴볼 수 있습니다.', category: '데이터·시각화', tags: ['데이터', '통계', '공공데이터', '시각화'], thumbnail: '', addedAt: '2026-11-27' },
    { id: 'ecos', title: '한국은행 경제통계시스템 (ECOS)', url: 'https://ecos.bok.or.kr/#/', description: '한국은행이 제공하는 경제통계 포털. 금리, 환율, 통화, 국민계정 등 주요 경제지표와 시계열 통계를 검색하고 조회할 수 있습니다.', category: '금융·경제', tags: ['데이터', '통계', '리서치'], thumbnail: '', addedAt: '2026-11-27' },
    { id: 'seereal', title: '씨:리얼 (SEE:REAL)', url: 'https://seereal.lh.or.kr/main.do', description: '한국토지주택공사(LH)가 제공하는 부동산 정보 포털. 지도에서 토지·주택 정보를 살펴보고 실거래가, 공시가격과 부동산 통계를 조회할 수 있습니다.', category: '부동산', tags: ['부동산', '통계', '공공데이터'], thumbnail: '', addedAt: '2026-11-27' },
    { id: 'data-go-kr', title: '공공데이터포털', url: 'https://www.data.go.kr/index.do', description: '대한민국 공공기관의 파일 데이터와 오픈 API를 검색하고 활용할 수 있는 공공데이터 포털.', category: '데이터·시각화', tags: ['데이터', '공공데이터', 'API', '리서치'], thumbnail: 'images/websites/data-go-kr.jpg', addedAt: '2026-11-22' },
    { id: 'our-trip-plan', title: 'Our Trip Plan', url: 'https://ourtripplan.com', description: '함께 여행 일정을 만들고 공유하는 여행 계획 서비스.', category: '여행', tags: ['여행 계획', '협업'], thumbnail: 'images/websites/our-trip-plan.jpg', addedAt: '2026-11-22' },
    { id: 'desmos', title: 'Desmos', url: 'https://www.desmos.com/calculator', description: '수식을 그래프로 그려 함수와 수학 개념을 직접 탐색하는 계산기.', category: '수학·통계', tags: ['그래프', '시각화', '학습'], thumbnail: 'images/websites/desmos.jpg', addedAt: '2026-11-21' },
    { id: 'geogebra', title: 'GeoGebra', url: 'https://www.geogebra.org/calculator', description: '기하, 대수와 그래프를 연결해 실험하는 인터랙티브 수학 도구.', category: '수학·통계', tags: ['그래프', '시각화', '학습'], thumbnail: 'images/websites/geogebra.jpg', addedAt: '2026-11-20' },
    { id: 'fred', title: 'FRED', url: 'https://fred.stlouisfed.org', description: '세인트루이스 연방준비은행이 제공하는 경제 시계열 데이터와 차트.', category: '금융·경제', tags: ['데이터', '리서치', '시각화'], thumbnail: 'images/websites/fred.jpg', addedAt: '2026-11-19' },
    { id: 'mdn', title: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/', description: 'HTML, CSS, JavaScript와 웹 API를 찾아보는 개발 문서.', category: '개발', tags: ['문서', '웹 개발', '학습'], thumbnail: 'images/websites/mdn.jpg', addedAt: '2026-11-18' },
    { id: 'astro', title: 'Astro', url: 'https://astro.build', description: '콘텐츠 중심 웹사이트를 만드는 웹 프레임워크. 이 블로그에도 사용합니다.', category: '개발', tags: ['웹 개발', '오픈소스'], thumbnail: 'images/websites/astro.jpg', addedAt: '2026-11-17' },
    { id: 'github', title: 'GitHub', url: 'https://github.com', description: '코드를 관리하고 오픈소스 프로젝트를 탐색하며 협업하는 플랫폼.', category: '개발', tags: ['오픈소스', '협업'], thumbnail: 'images/websites/github.jpg', addedAt: '2026-11-16' },
    { id: 'observable', title: 'Observable', url: 'https://observablehq.com', description: '데이터를 탐색하고 인터랙티브 시각화를 만들고 공유하는 플랫폼.', category: '데이터·시각화', tags: ['데이터', '시각화', '협업'], thumbnail: 'images/websites/observable.jpg', addedAt: '2026-11-15' },
    {
    id: 'reb',
    title: '한국부동산통계정보',
    url: 'https://www.reb.or.kr',
    description: '부동산 통계정보를 한 곳에 모아 제공하는 한국부동산원 공식 통계 포털.',
    category: '부동산',
    tags: ['부동산', '통계'],
    thumbnail: 'images/websites/reb.png',
    addedAt: '2026-11-22',
},
];

// Keep stable IDs so favorites are shared between the two language versions.
const englishEntries: Record<string, { title?: string; description: string }> = {
    'molit-reits': { title: 'MOLIT REITs Information System', description: 'A REITs information portal overseen by Korea’s Ministry of Land, Infrastructure and Transport and operated by the Korea Real Estate Board. Search REITs, disclosures and investment reports, listed REITs, public offering schedules and statistics.' },
    'khi-housing-outlook-2026': { title: 'Korea Housing Institute 2026 Housing Market Outlook', description: 'The Korea Housing Institute’s 2026 housing market outlook, published in December 2025, with downloadable PDFs of the market outlook and policy directions report and its press release.' },
    'lhri-real-estate-market-trends': { title: 'LH Land & Housing Research Institute Real Estate Market Trends', description: 'A collection of real estate market reports from the LH Land & Housing Research Institute, covering economic conditions, housing sales and rentals, housing supply, land markets and statistical tables.' },
    'hana-real-estate-outlook-2025': { title: 'Hana Institute of Finance 2025 Real Estate Market Outlook', description: 'A 2025 real estate market outlook published by Hana Institute of Finance in October 2024, covering market prospects, supply, demand and policy, with a downloadable PDF.' },
    'kb-real-estate-report-2026': { title: '2026 KB Real Estate Report', description: 'KB Financial Group Research Institute’s 2026 real estate report, covering housing market conditions and outlooks, sales and rental market surveys, the Seoul metropolitan area and commercial property, with a downloadable PDF.' },
    'bis-credit-gaps': { title: 'BIS Credit-to-GDP Gaps', description: 'Credit-to-GDP gap data by economy from the Bank for International Settlements (BIS). Explore the difference between credit-to-GDP ratios and their long-run trends to assess excessive credit build-up.' },
    'seoul-open-api': { title: 'Seoul Open Data Plaza Open API Guide', description: 'A guide to using Seoul Open Data Plaza’s public data APIs, including authentication key applications, code samples in several languages and video tutorials.' },
    'reb-open-api': { title: 'Korea Real Estate Board Statistics Open API', description: 'An introduction to the Korea Real Estate Board’s real estate statistics Open API, with links to available APIs, authentication keys and developer guides.' },
    kosis: { title: 'Korean Statistical Information Service (KOSIS)', description: 'Search national statistics on population, employment, prices and other topics. Explore domestic and international statistics and regional indicators through tables and visualizations.' },
    ecos: { title: 'Bank of Korea Economic Statistics System (ECOS)', description: 'The Bank of Korea’s economic statistics portal. Search and explore key economic indicators and time series, including interest rates, exchange rates, money and national accounts.' },
    seereal: { title: 'SEE:REAL', description: 'A real estate information portal from Korea Land and Housing Corporation (LH). Explore land and housing on maps and look up transaction prices, assessed values and real estate statistics.' },
    'data-go-kr': { title: 'Korea Public Data Portal', description: 'Find and use datasets and open APIs published by Korean public institutions.' },
    'our-trip-plan': { description: 'Plan and share travel itineraries together.' },
    desmos: { description: 'Plot equations and explore functions and mathematical concepts with an interactive calculator.' },
    geogebra: { description: 'Explore geometry, algebra and graphs with interactive mathematics tools.' },
    fred: { description: 'Economic time series and charts from the Federal Reserve Bank of St. Louis.' },
    mdn: { description: 'Reference documentation for HTML, CSS, JavaScript and web APIs.' },
    astro: { description: 'A web framework for content-driven websites, including this blog.' },
    github: { description: 'Manage code, discover open-source projects and collaborate with others.' },
    observable: { description: 'Explore data and create and share interactive visualizations.' },
    reb: { title: 'Korea Real Estate Board', description: 'The Korea Real Estate Board’s official portal for real estate statistics and information.' },
};

export function localizedWebsites(lang: CatalogLanguage): Website[] {
    if (lang === 'ko') return websites;
    return websites.map(site => ({
        ...site,
        ...englishEntries[site.id],
        category: websiteText(lang, site.category),
        tags: site.tags.map(tag => websiteText(lang, tag)),
    }));
}
