import type { FeaturedProject, InterestArea } from './home';

export const INTEREST_AREAS_KO: InterestArea[] = [
    { number: '01', title: '응용수학과 통계 & 컴퓨터공학', description: '', topics: ['선형대수', '확률', '회귀분석'], link: 'ko/projects/mathematics/', projectCategory: 'mathematics', linkLabel: '프로젝트 보기' },
    { number: '02', title: '금융', description: '금융과 관련된 다양한 주제를 다룹니다.', topics: ['주식', '부동산', '거시경제'], link: 'ko/projects/finance/', projectCategory: 'finance', linkLabel: '프로젝트 보기' },
    { number: '03', title: '앱/웹 개발', description: '평소 필요로 하던 것들을 앱으로 만들고 있습니다.', topics: ['모바일 앱 개발', 'React Native', 'Supabase'], link: 'ko/projects/app-web/', projectCategory: 'app-web', linkLabel: '프로젝트 보기' },
];

export const FEATURED_PROJECTS_KO: FeaturedProject[] = [
    { number: '09', title: '상장 리츠 위험 수익 분석 대시보드', description: '종목을 선택하고 미리 계산한 분석 결과로 리츠 재무비율·FFO 근사·주가 위험과 수익을 살펴봅니다.', tags: ['금융', 'DART', '재무제표'], link: 'projects/dart-financials/', linkLabel: '재무자료 보기', category: 'finance', subcategory: 'research-and-analysis', status: '분석 결과 · 최근 2년' },
    { number: '08', title: '한국과 미국의 신용 금리 성장률로 읽는 한국 부동산 경기', description: 'BIS·FRED의 실제 비교 그래프와 강의 노트를 바탕으로 대출 부담, 소득 전망, 부동산 거래심리를 해설합니다.', tags: ['부동산', '거시경제', 'BIS', 'FRED'], link: 'projects/korea-us-macro-housing/', linkLabel: '과제 해설 읽기', category: 'finance', subcategory: 'research-and-analysis', status: '원자료와 그래프 · 2026년 12월 2일' },
    { number: '07', title: '채권금리로 주식시장을 읽을 수 있을까?', description: '2년·10년 수익률곡선의 네 국면과 성장·고용이 유지될 때 불 스티프너가 주식에 우호적일 수 있는 이유를 살펴봅니다.', tags: ['금융', '수익률곡선', '주식'], link: 'ko/projects/bond-yields-and-equities/', linkLabel: '프레임워크 읽기', category: 'finance', subcategory: 'research-and-analysis', status: '학습 프로젝트 · 시나리오 분석' },
    { number: '06', title: '시장 벤치마크를 이기는데 기여한 요소들은 무엇이었을까 - Brinson 모델을 통해 알아보자', description: '비중과 수익률을 조정하며 배분·선택·상호작용 효과를 분해하고, BHB·BF 비교와 Python 재현을 실험합니다.', tags: ['금융', '성과 요인 분석', 'Python'], link: 'ko/projects/brinson-attribution/', linkLabel: '글 읽기', category: 'finance', subcategory: 'research-and-analysis', status: '인터랙티브 · BHB / BF' },
    { number: '05', title: '신경망의 기본 구조와 작동 원리 - 순전파와 역전파', description: '간단한 로지스틱 회귀 예제로 순전파, 역전파를 간단히 설명하는 수학 노트입니다.', tags: ['머신러닝', '미분', '로지스틱 회귀'], link: 'projects/mathematics/forward-and-backpropagation/', linkLabel: '노트 읽기', category: 'mathematics', status: '학습 노트 · 2026년 11월 12일' },
    { number: '01', title: '호텔 자산 관리 및 자본적 지출 투자 분석', description: '객실 요금, 점유율, 매출과 EBITDA를 비교하는 호텔 운영 모델입니다.', tags: ['금융', '호텔', '모델링'], link: 'ko/projects/hotel-asset-management/', linkLabel: '글 읽기', category: 'finance', subcategory: 'financial-modelling-for-real-estate', status: '1–5단계 공개' },
    { number: '02', title: 'Our Trip Plan', description: '함께하는 여행 일정을 더 쉽게 계획하고 관리할 수 있도록 만든 협업 여행 계획 서비스입니다.', tags: ['모바일', 'React Native', 'Travel app'], link: 'https://ourtripplan.com', linkLabel: '프로젝트 보기', category: 'app-web', status: '운영 중' },
    { number: '03', title: '한국 금리 및 신용 스프레드 분석', description: '2024~2025년 조달 스프레드의 부트스트랩 분석과 부동산금융 스트레스 테스트입니다.', tags: ['금융', '부트스트랩', '신용 리스크'], link: 'projects/korean-interest-rate-credit-spread/', linkLabel: '연구 글 읽기', category: 'finance', subcategory: 'research-and-analysis', status: '2024~2025년 CSV 분석' },
    { number: '04', title: '미국 중간선거 다음 날, 나스닥은 평소보다 크게 움직일까?', description: 'FRED NASDAQCOM으로 중간선거 14회의 변동 폭을 분석하고, 수요일 무작위 비교를 10,000회 실행합니다.', tags: ['통계', '시뮬레이션', '금융 리스크'], link: 'ko/projects/nasdaq-after-us-midterm-elections/', linkLabel: '글 읽기', category: 'finance', subcategory: 'research-and-analysis', status: '1974~2026년 · 재현 가능한 분석' },
];
