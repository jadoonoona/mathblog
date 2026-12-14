export type Recommendation = 'revisit' | 'okay' | 'disappointing' | 'pending';
export interface Visit {
    date?: string; // YYYY-MM or YYYY-MM-DD; never invent the day
    menus?: string[];
    price?: { amount: number; currency: string };
    review?: string;
}
export interface RestaurantTranslation {
    name?: string; country?: string; city?: string; address?: string; summary?: string;
    visits?: Visit[]; photos?: { src: string; alt: string }[];
}
export interface Restaurant {
    id: string;
    name: string;
    countryCode: string;
    country: string;
    city: string;
    latitude?: number;
    longitude?: number;
    address?: string;
    visits: Visit[];
    recommendation: Recommendation;
    summary?: string;
    photos?: { src: string; alt: string }[];
    mapUrl?: string;
    postUrl?: string;
    translations?: { en?: RestaurantTranslation };
}
// Only actual visits belong here. Development fixtures are never imported by the site.
export const restaurants: Restaurant[] = [
    {
        id: 'unique-restaurant-id',
        name: 'Ga Jung Jib',
        countryCode: 'FR',
        country: 'France',
        city: 'Paris',
        latitude: 48.86247143536396,
        longitude: 2.342875177003919,
        // Add verified numeric latitude and longitude here.
        recommendation: 'revisit',
        visits: [
            {
                date: '2026-10', // YYYY-MM or YYYY-MM-DD
                menus: ['Gom Tang', 'Beef Bibimbap'],
                // Optional: Gom Tang, Bibimbap
                // price: { amount: 25, currency: 'EUR' },
                review: '재료들이 썰린 모양, 두께들을 보았을 때 파인다이닝에서 일하시던 셰프분이 아니실까 의심했다. 너무나 뛰어난 수준의 한식을 파리에서 맛보다니. 한국에서 맛본 곰탕, 비빔밥들보다 맛있었습니다. 여기는 무조건 방문하세요. 두 번 가세요.',
            },
        ],
        translations: {
            en: {
                summary: 'First time when I felt the food was underpriced.',
                visits: [
                    {
                        date: '2026-10',
                        menus: ['Gom Tang', 'Beef Bibimbap'],
                        review: "This restaurant is not the usual Korean restaurant you'd find outside of Korea. I would definitely say that it is the best Korean restaurant in Paris!",
                    },
                ],
            },
        },
        summary: '파리에서 맛본 한식 파인다이닝',
        photos: [
            {
                src: '/images/restaurants/Gajungjib_Gomtang.jpg',
                alt: 'Gom Tang',
            },
        ],
        // Optional:
        // mapUrl: 'https://...',
    },
 {
        id: 'approach-fr',
        name: 'Approach',
        countryCode: 'FR',
        country: 'France',
        city: 'Paris',
        latitude: 48.86946398677854,
        longitude: 2.3336214441768686,
        recommendation: 'revisit',
        visits: [
            {
                date: '2026-10', // YYYY-MM or YYYY-MM-DD
                menus: ['Kimchi Fried Rice'],
                // Optional: Gom Tang, Bibimbap
                // price: { amount: 25, currency: 'EUR' },
                review: '고슬고슬한 밥, 너무 짜지 않은 간, 계란후라이 반숙, 그리고 얹어진 치즈까지 완벽한 김치볶음밥이란 이런 것이다라는 걸 보여준 곳',
            },
        ],
        translations: {
            en: {
                summary: 'The Kimchi Fried Rice was delicious than the ones in Korea.',
                visits: [
                    {
                        date: '2026-10',
                        menus: ['Kimchi Fried Rice'],
                        review: 'The authentic Kimchi Fried Rice!',
                    },
                ],
            },
        },
        summary: '김치볶음밥이 맛있어봐야 얼마나 맛있겠어 라고 생각한다면 경기도오산',
        photos: [
            {
                src: '/images/restaurants/Approach.jpg',
                alt: '김치볶음밥',
            },
        ],
        // Optional:
        // mapUrl: 'https://...',
    },
{
        id: 'samsun-fr',
        name: 'Sam Sun',
        countryCode: 'FR',
        country: 'France',
        city: 'Paris',
        latitude: 48.86595853655047,
        longitude: 2.3367329678786324,
        recommendation: 'revisit',
        visits: [
            {
                date: '2026-10', // YYYY-MM or YYYY-MM-DD
                menus: ['Tofu Stew'],
                // Optional: Gom Tang, Bibimbap
                // price: { amount: 25, currency: 'EUR' },
                review: '얼큰한 찌개가 그립던 우리들에게 너무나 반가웠던 순두부찌개. 정갈한 밑반찬, 그리고 따뜻한 분위기까지. 한식을 궁굼해하는 외국인 친구들을 데려가기에도 딱 좋은 곳이다.',
            },
        ],
        translations: {
            en: {
                summary: 'They have a variety of dishes to choose from.',
                visits: [
                    {
                        date: '2026-10',
                        menus: ['Tofu Stew'],
                        review: 'Must try their Tofu Stew!!',
                    },
                ],
            },
        },
        summary: '다양한 한식 메뉴, 그리고 아늑한 분위기가 있는 한식당을 찾고 있다면 이 곳을 가보세요',
        photos: [
            {
                src: '/images/restaurants/samsun.jpeg',
                alt: ' tofu stew',
            },
        ],
        // Optional:
        // mapUrl: 'https://...',
    },
{
        id: 'kimso-nl',
        name: "Kim's so",
        countryCode: 'NL',
        country: 'Netherlands',
        city: 'Amsterdam',
        latitude: 52.36199950777336,
        longitude: 4.924415437348154,
        recommendation: 'revisit',
        visits: [
            {
                date: '2026-09', // YYYY-MM or YYYY-MM-DD
                menus: ['Kimchi Jjigae'],
                // Optional: Gom Tang, Bibimbap
                // price: { amount: 25, currency: 'EUR' },
                review: '김치와 두부가 푸짐하게 들어있는 김치찌개를 한국 밖에서 찾기 힘든데, 이곳의 김치찌개는 김치가 한가득 들어있었다. 현지인들에게도 인기가 정말 많은 곳이었고, 김밥도 정말 맛있게 먹었다.',
            },
        ],
        translations: {
            en: {
                visits: [
                    {
                        date: '2026-09',
                        menus: ['Kimchi Jjigae'],
                        review: 'Kimchi Jjigae, for people who miss Kimchi',
                    },
                ],
            },
        },
        summary: 'The hottest Korean restaurant in Amsterdam.',
        photos: [
            {
                src: '/images/restaurants/kimso.jpeg',
                alt: 'Kimchi Stew',
            },
        ],
        // Optional:
        // mapUrl: 'https://...',
    },
    {
        id: 'woojung-fr',
        name: "Woo Jung",
        countryCode: 'FR',
        country: 'France',
        city: 'Paris',
        latitude: 48.85899326795374,
        longitude: 2.2852886085960744,
        recommendation: 'revisit',
        visits: [
            {
                date: '2026-10', // YYYY-MM or YYYY-MM-DD
                menus: ['Bulgogi Jeongol'],
                // Optional: Gom Tang, Bibimbap
                // price: { amount: 25, currency: 'EUR' },
                review: '종로에서 먹는 불고기 전골처럼 맛있었다. 주방장님의 내공이 깊게 느껴졌고 찌개 역시 전라도에 계신 할머니가 해준 맛과 같았다. GD가 파리 올때마다 방문하는 이유가 있군.',
            },
        ],
        translations: {
            en: {
                visits: [
                    {
                        date: '2026-10',
                        menus: ['Bulgogi Jeongol'],
                        review: 'Bulgogi jeongol, for people who miss Bulgogi',
                    },
                ],
            },
        },
        summary: 'The authentic Korean food in Paris.',
        photos: [
            {
                src: '/images/restaurants/bulgogi.jpeg',
                alt: 'Bulgogi Jeongol',
            },
        ],
        // Optional:
        // mapUrl: 'https://...',
    },
 {
        id: 'gwangjang-fr',
        name: "Gwangjang GAON",
        countryCode: 'SG',
        country: 'Singapore',
        city: 'Changi',
        latitude: 1.3600438984849135,
        longitude: 103.98966633439701,
        recommendation: 'revisit',
        visits: [
            {
                date: '2026-09', // YYYY-MM or YYYY-MM-DD
                menus: ['Chogye Guksu'],
                // Optional: Gom Tang, Bibimbap
                // price: { amount: 25, currency: 'EUR' },
                review: '생각지도 못한 싱가폴 창이공항에서의 한식 맛집 발견. 땀나는 더위의 싱가폴 공항에서 먹기 딱 좋은 초계국수를 시켰다. 요리연구가가 운영하시는 곳이라고 소개되어있었는데 거짓말이 아니었다. 시원한 육수에서 깊게 우러나는 닭육수의 맛. 앞으로 싱가폴 경유할 때마다 방문할게요.',
            },
        ],
        translations: {
            en: {
                visits: [
                    {
                        date: '2026-09',
                        menus: ['Chogye Guksu'],
                        review: 'Chogye Guksu, for people who miss traditional Korean noodles',
                    },
                ],
            },
        },
        summary: 'The authentic Korean food in Singapore.',
        photos: [
            {
                src: '/images/restaurants/chogye.jpeg',
                alt: 'Chogye Guksu',
            },
        ],
        // Optional:
        // mapUrl: 'https://...',
    },
{
        id: 'sot-au',
        name: "SOT",
        countryCode: 'AU',
        country: 'Australia',
        city: 'Melbourne',
        latitude: 1.3600438984849135,
        longitude: 103.98966633439701,
        recommendation: 'revisit',
        visits: [
            {
                date: '2026-09', // YYYY-MM or YYYY-MM-DD
                menus: ['Seolongtang'],
                // Optional: Gom Tang, Bibimbap
                // price: { amount: 25, currency: 'EUR' },
                review: 'Seolongtang, for people who miss traditional Korean soup',
            },
        ],
        summary: 'The authentic Korean food in Australia.',
        photos: [
            {
                src: '/images/restaurants/seolongtang.jpeg',
                alt: 'Seolongtang, a traditional Korean soup made from ox bones, brisket and other cuts.',
            },
        ],
        // Optional:
        // mapUrl: 'https://...',
    },
{
        id: 'ondo-au',
        name: "Ondo",
        countryCode: 'AU',
        country: 'Australia',
        city: 'Melbourne',
        latitude: -37.80919621790794,
        longitude: 144.9685132134913,
        recommendation: 'revisit',
        visits: [
            {
                date: '2026-09', // YYYY-MM or YYYY-MM-DD
                menus: ['Tongdak'],
                // Optional: Gom Tang, Bibimbap
                // price: { amount: 25, currency: 'EUR' },
                review: 'Tongdak, for people who miss traditional Korean stew',
            },
        ],
        summary: 'The authentic Korean food in Australia.',
        photos: [
            {
                src: '/images/restaurants/tongdak.jpeg',
                alt: 'Tongdak, a traditional Korean stew made with beef and vegetables.',
            },
        ],
        // Optional:
        // mapUrl: 'https://...',
    },
];
export const recommendations = {
    revisit: { labelEn: 'Would go again', label: '다시 가고 싶은 곳', color: '#25834b', symbol: '★★★★★' },
    okay: { labelEn: 'It was okay', label: '무난했던 곳', color: '#b95b16', symbol: '●' },
    disappointing: { labelEn: 'Disappointing', label: '아쉬웠던 곳', color: '#8653b7', symbol: '◆' },
    pending: { labelEn: 'Review to come', label: '후기 작성 전', color: '#6b7280', symbol: '…' },
} satisfies Record<Recommendation, { label: string; labelEn: string; color: string; symbol: string }>;
export const tileProvider = {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
};
export function restaurantSymbol(r: Restaurant): string {
    return recommendations[r.recommendation].symbol;
}
export function hasCoordinates(r: Restaurant): boolean {
    return typeof r.latitude === 'number' && Number.isFinite(r.latitude) && Math.abs(r.latitude) <= 90
        && typeof r.longitude === 'number' && Number.isFinite(r.longitude) && Math.abs(r.longitude) <= 180;
}
export function uniqueRestaurants(rows: Restaurant[]): Restaurant[] {
    return [...new Map(rows.map(r => [r.id, r])).values()];
}
export function stats(rows: Restaurant[]) {
    const unique = uniqueRestaurants(rows);
    return { countries: new Set(unique.map(r => r.countryCode)).size,
        cities: new Set(unique.map(r => `${r.countryCode}:${r.city}`)).size, restaurants: unique.length };
}
export function filterRestaurants(rows: Restaurant[], query = '', country = '', status = '') {
    const q = query.normalize('NFKC').trim().toLocaleLowerCase();
    return rows.filter(r => (!country || r.countryCode === country) && (!status || r.recommendation === status)
        && [r.name, r.city, r.country, ...r.visits.flatMap(v => v.menus ?? [])].join(' ').normalize('NFKC').toLocaleLowerCase().includes(q));
}
export const assetUrl = (path: string) => path.startsWith('/') && !path.startsWith('//')
    ? `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}` : path;

export function localizedRestaurants(rows: Restaurant[], lang: 'en' | 'ko'): Restaurant[] {
    return rows.map(r => lang === 'en' ? { ...r, ...r.translations?.en } : r);
}
export function recommendationSettings(lang: 'en' | 'ko') {
    return Object.fromEntries(Object.entries(recommendations).map(([key, value]) => [key, { ...value, label: lang === 'en' ? value.labelEn : value.label }])) as typeof recommendations;
}
