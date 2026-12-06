import fs from 'node:fs';

const FEED_URL = 'https://reviewclip.kr/feed.xml';

function decodeXml(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .trim();
}

function extractTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m ? decodeXml(m[1]) : '';
}

function escapeMd(text) {
  return text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

async function main() {
  const res = await fetch(FEED_URL, {
    headers: { 'User-Agent': 'ReviewClipArchiveBot/1.0 (+https://reviewclip.kr)' },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch ${FEED_URL}: HTTP ${res.status}`);
  }

  const xml = await res.text();
  if (!xml.includes('<rss')) {
    throw new Error('Unexpected response: missing <rss> root element');
  }

  const items = [];
  const regex = /<item\b[\s\S]*?<\/item>/gi;
  let match;
  while ((match = regex.exec(xml)) !== null) {
    const block = match[0];
    items.push({
      title: extractTag(block, 'title'),
      link: extractTag(block, 'link'),
      category: extractTag(block, 'category'),
      description: extractTag(block, 'description'),
      pubDate: extractTag(block, 'pubDate'),
    });
  }

  const productItems = items.filter((i) => i.link.includes('/product/'));
  const compareItems = items.filter((i) => i.link.includes('/compare/'));

  const nowKst = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());

  const lines = [
    '# 리뷰클립 (ReviewClip) — IT·가전 교차 검증 리포트 아카이브',
    '',
    '> **유튜브 리뷰 5개 보느라 1시간 쓰지 마세요.**',
    '> 뒷광고·협찬을 필터링하고 실구매자 댓글까지 대조한 30초 구매 판결문 아카이브입니다.',
    '',
    `- 공식 사이트: [https://reviewclip.kr](https://reviewclip.kr)`,
    `- 1:1 제품 맞대결 비교: [https://reviewclip.kr/compare](https://reviewclip.kr/compare)`,
    `- 카테고리별 모음전: [https://reviewclip.kr/collections](https://reviewclip.kr/collections)`,
    `- 공식 RSS 피드: [https://reviewclip.kr/feed.xml](https://reviewclip.kr/feed.xml)`,
    `- 최근 자동 동기화: **${nowKst} KST** (제품 ${productItems.length}건 · 1:1 비교 ${compareItems.length}건)`,
    '',
    '---',
    '',
    '## 최신 교차 검증 리포트',
    '',
    '| 카테고리 | 제품 · 리얼 스코어 | 요약 | 원문 |',
    '| :--- | :--- | :--- | :---: |',
    ...productItems.map(
      (item) =>
        `| ${escapeMd(item.category)} | **${escapeMd(item.title)}** | ${escapeMd(item.description)} | [리포트 보기](${item.link}) |`
    ),
    '',
    '---',
    '',
    '## 인기 1:1 맞대결 비교',
    '',
    '| 분야 | 맞대결 비교 | 바로가기 |',
    '| :--- | :--- | :---: |',
    ...compareItems.map(
      (item) =>
        `| ${escapeMd(item.category)} | **${escapeMd(item.title)}** | [1:1 비교](${item.link}) |`
    ),
    '',
    '---',
    '',
    '_이 문서는 [ReviewClip 공식 RSS 피드](https://reviewclip.kr/feed.xml)를 기반으로 GitHub Actions가 하루 2회 자동 업데이트합니다._',
    '',
  ];

  fs.writeFileSync('README.md', lines.join('\n'), 'utf8');
  console.log(
    JSON.stringify({
      ok: true,
      feedStatus: res.status,
      productCount: productItems.length,
      compareCount: compareItems.length,
    })
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
