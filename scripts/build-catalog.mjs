import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const STYLES_DIR = path.join(ROOT, 'content', 'styles');
const VIDEOS_DIR = path.join(ROOT, 'public', 'assets', 'videos');
const POSTERS_DIR = path.join(ROOT, 'public', 'assets', 'posters');
const OUT_FILE = path.join(ROOT, 'public', 'data', 'catalog.json');

const CATEGORIES = [
  { id: 'all', label: '全部', en: 'All Works' },
  { id: 'midnight', label: '暗夜精密', en: 'Midnight & Void' },
  { id: 'paper', label: '温润纸本', en: 'Paper & Editorial' },
  { id: 'gallery', label: '画廊与人文', en: 'Gallery & Craft' },
  { id: 'darkroom', label: '暗房与先锋', en: 'Darkroom & Avant-Garde' },
];

const CURATED_META = {
  '01-Dala': {
    name: 'Dala',
    category: 'midnight',
    zhSubtitle: '黑丝绒粒子星群 · 分布式智能',
    zhSummary: '以纯黑虚空为舞台，搭配超大号轻量级几何无衬线排版与单一电光紫点缀；用流动的多彩粒子星群替代常规卡片，呈现雕塑般的科技美学。',
    preferredColors: ['#000000', '#8052ff', '#ffb829', '#15846e'],
  },
  '02-Mercury': {
    name: 'Mercury',
    category: 'midnight',
    zhSubtitle: '蓝调时刻高山金融 · 冷静克制',
    zhSummary: '以蓝调时刻的高山暮色与近黑曜石画布为基底，象牙白中间字重排版与唯一钴蓝主行动点形成静谧秩序，展现天文台般沉稳的数字金融质感。',
    preferredColors: ['#171721', '#1e1e2a', '#5266eb', '#ededf3'],
  },
  '03-ORYZO-AI': {
    name: 'ORYZO AI',
    category: 'darkroom',
    zhSubtitle: '暖暗房器物特写 · 博物馆静物',
    zhSummary: '把单件工业设计器物当作美术馆展品来呈现：暖胡桃暗房底色、奶油白全大写克制排版，仅在落款处点燃一抹赤橙，戏剧张力极强。',
    preferredColors: ['#100904', '#382416', '#ffedd7', '#dc5000'],
  },
  '04-Steep': {
    name: 'Steep',
    category: 'paper',
    zhSubtitle: '暖纸衬线分析画报 · 杂志美学',
    zhSummary: '将数据分析转化为社论画报体验：大号斜体衬线标题悬浮于纸白画布之上，仅以一抹蜜桃暖粉与深赭墨色作为点睛色板。',
    preferredColors: ['#ffffff', '#17191c', '#fbe1d1', '#5d2a1a'],
  },
  '05-monopo-saigon': {
    name: 'monopo saigon',
    category: 'darkroom',
    zhSubtitle: '液态虹彩与黑白沉默 · 先锋影展',
    zhSummary: '极端的黑白社论克制与首屏熔岩虹彩流光形成强烈反差，直角排版与超大胶囊按钮共存，配合舒缓缓动曲线，极具创意工作室气场。',
    preferredColors: ['#000000', '#ffffff', '#ffac2e', '#a52d25'],
  },
  '06-Auros': {
    name: 'Auros',
    category: 'midnight',
    zhSubtitle: '深海荧光数据终端 · 量化秩序',
    zhSummary: '深海暗调基底中浮现生物荧光般的数据光球与极细网格线，在冷峻精密的交易终端感中注入有机流动光影。',
  },
  '07-Monad': {
    name: 'Monad',
    category: 'paper',
    zhSubtitle: '羊皮纸科技社论期刊 · 温润叙事',
    zhSummary: '以温润羊皮纸质画布承托严谨的科技社论排版，在古典纸本阅读韵律与前沿技术表达之间取得克制平衡。',
  },
  '08-Ventriloc': {
    name: 'Ventriloc',
    category: 'paper',
    zhSubtitle: '暖纸观测台与余烬橙 · 数据社论',
    zhSummary: '温暖纸本色板搭配理性数据观测排版，以一抹高辨识度余烬橙精准点亮行动焦点，干净而有记忆点。',
  },
  '09-General-Intelligence-Company': {
    name: 'General Intelligence',
    category: 'paper',
    zhSubtitle: '篝火旁的文学日志 · 人文思辨',
    zhSummary: '宛如篝火旁翻开的精装文学季刊：温暖纸感、优雅衬线与充足留白，将前沿人工智能议题化作从容的人文对话。',
  },
  '10-Seline-Analytics': {
    name: 'Seline Analytics',
    category: 'paper',
    zhSubtitle: '暖纸上的静谧分析案头 · 轻盈洞察',
    zhSummary: '摒弃冰冷灰暗的仪表盘套路，用安静的暖纸底色与轻盈卡片层次打造宛如手边笔记般的数据分析体验。',
  },
  '11-Anthropic': {
    name: 'Anthropic',
    category: 'paper',
    zhSubtitle: '象牙羊皮纸科学田野笔记 · 学术美学',
    zhSummary: '经典科学田野手记风格：静谧象牙白纸面、克制社论衬线标题与陶土暖色点缀，传递深思熟虑的科研气质。',
  },
  '12-Hyer-Aviation': {
    name: 'Hyer Aviation',
    category: 'gallery',
    zhSubtitle: '拂晓航机与巨幅粗衬线 · 奢旅社论',
    zhSummary: '淡雅拂晓天色与羊皮纸面交织，巨幅粗衬线品牌字标建立建筑级视觉锚点，兼顾私密航空的克制与开阔感。',
  },
  '13-Air': {
    name: 'Air',
    category: 'midnight',
    zhSubtitle: '玻璃雕塑下的午夜穹顶 · 透明纵深',
    zhSummary: '在深邃午夜天幕中融入半透明玻璃雕塑折射质感，让创意资产协作界面呈现轻盈而立体的空间层次。',
  },
  '14-Gsap': {
    name: 'GSAP',
    category: 'darkroom',
    zhSubtitle: '工作室动态黑板与粉笔 · 动效玩味',
    zhSummary: '近黑哑光墙面搭配暖奶油粉笔字迹与鲜亮涂鸦强调色，把网页动效工具站做成充满灵感的创意黑板实验室。',
  },
  '15-Caldera': {
    name: 'Caldera',
    category: 'gallery',
    zhSubtitle: '暖灰岩上的锻炉炽焰 · 材质张力',
    zhSummary: '原始温润的石灰岩肌理底色衬托炽热锻炉橙高光，以建筑石材般的厚重质感打破千篇一律的科技蓝。',
  },
  '16-Structured': {
    name: 'Structured',
    category: 'gallery',
    zhSubtitle: '灰泥纸本上的文艺复兴画廊 · 策展风',
    zhSummary: '温润灰泥米色纸感结合文艺复兴画廊式的庄重比例与留白，让现代数字产品散发古典美术馆藏品气息。',
  },
  '17-dope-security': {
    name: 'dope.security',
    category: 'midnight',
    zhSubtitle: '紫罗兰信标暗夜终端 · 极客锋芒',
    zhSummary: '高对比午夜终端画布配锐利紫罗兰信标光效，紧凑信息层级与鲜明视觉符号相得益彰。',
  },
  '18-Superr': {
    name: 'Superr',
    category: 'gallery',
    zhSubtitle: '午后暖光校园手账 · 轻快明朗',
    zhSummary: '奶油色笔记本纸页配一抹亮橙马克笔高光，排版松弛自然，透出午后阳光般的亲和与创造力。',
  },
  '19-OFF-BRAND': {
    name: 'OFF+BRAND.',
    category: 'gallery',
    zhSubtitle: '暖羊皮纸上的虹彩球体 · 独立工作室',
    zhSummary: '温润羊皮纸画布与中央漂浮的虹彩球体形成微妙视觉焦点，克制排版中暗藏先锋实验锋芒。',
  },
  '20-Hungry-Tiger': {
    name: 'Hungry Tiger',
    category: 'darkroom',
    zhSubtitle: '泥炉墙上的姜黄涂鸦 · 浓郁风味',
    zhSummary: '浓郁的姜黄与铁锈红泥炉墙撞色体系，搭配强烈表现力字体与手绘笔触，情绪饱满、极具街头生命力。',
  },
  '21-Todoist': {
    name: 'Todoist', category: 'paper',
    zhSubtitle: '暖白计划手账 · 轻盈工作台',
    zhSummary: '暖白纸面与清晰的无衬线排版，点缀克制的红橙色，让任务管理呈现安静而明快的秩序。',
  },
  '22-Miranda': {
    name: 'Miranda', category: 'paper',
    zhSubtitle: '复古报刊排版 · 羊皮纸社论',
    zhSummary: '暖羊皮纸、浓黑巨幅衬线标题和报刊网格，营造富有印刷质感的个人作品集。',
  },
  '23-Tparkes': {
    name: 'Tparkes', category: 'gallery',
    zhSubtitle: '黑白巨型字排 · 设计师作品集',
    zhSummary: '以大字号、留白和细线组织页面，用近乎黑白的克制构图突出作品与文字。',
  },
  '24-Odins-Crow': {
    name: "Odin's Crow", category: 'gallery',
    zhSubtitle: '瑞士网格 · 骨白纸本',
    zhSummary: '温暖骨白与墨色文字构成瑞士式网格，巨幅标题、细线和编号建立鲜明的阅读秩序。',
  },
  '25-alet': {
    name: 'alet', category: 'gallery',
    zhSubtitle: '暖灰摄影印样 · 创意工作室',
    zhSummary: '暖灰纸面承托错落的摄影作品，小字号与稀疏标签让画面像一本独立杂志。',
  },
  '26-Incident': {
    name: 'Incident', category: 'paper',
    zhSubtitle: '技术报刊 · 混凝土灰与信号橙',
    zhSummary: '以衬线字体、灰色纸面和细线呈现技术内容，一抹信号橙为空间注入活力。',
  },
  '27-Switch-Lit': {
    name: 'Switch-Lit', category: 'darkroom',
    zhSubtitle: '墨线文学网格 · 荧光色点缀',
    zhSummary: '奶油纸面上的黑色细线网格结合粗细对比鲜明的字体，以少量荧光色点亮内容。',
  },
  '28-OpenWeb': {
    name: 'OpenWeb', category: 'paper',
    zhSubtitle: '玫瑰纸本社论 · 电光蓝',
    zhSummary: '浅玫瑰色纸面搭配大幅衬线标题和电光蓝链接，呈现从容的杂志式阅读体验。',
  },
};

function parseColors(md) {
  const colors = [];
  const seen = new Set();
  const lines = md.split('\n');
  let inColors = false;
  for (const line of lines) {
    if (/^##\s+(Tokens\s+[—-]\s+)?Colors/i.test(line.trim())) {
      inColors = true;
      continue;
    }
    if (inColors && /^##\s+/.test(line.trim())) break;
    if (!inColors) continue;
    const match = line.match(/^\|\s*([^|]+?)\s*\|\s*`?(#[0-9a-fA-F]{6})`?\s*\|/);
    if (match) {
      const name = match[1].trim();
      const hex = match[2].toLowerCase();
      if (!seen.has(hex)) {
        seen.add(hex);
        colors.push({ name, hex });
      }
    }
  }
  return colors;
}

function pickSwatches(parsedColors, preferredHexes) {
  if (!parsedColors.length) {
    return [
      { name: 'Ink', hex: '#181a18' },
      { name: 'Paper', hex: '#f6f4ef' },
      { name: 'Accent', hex: '#5266eb' },
    ];
  }
  if (preferredHexes && preferredHexes.length) {
    const byHex = new Map(parsedColors.map((c) => [c.hex.toLowerCase(), c]));
    const picked = preferredHexes.map((h) => byHex.get(h.toLowerCase()) || { name: h.toUpperCase(), hex: h.toLowerCase() });
    if (picked.length >= 3) return picked.slice(0, 4);
  }
  // Pick diverse 4 swatches (first two surfaces/inks + last two chromatic accents)
  if (parsedColors.length <= 4) return parsedColors;
  return [
    parsedColors[0],
    parsedColors[1],
    parsedColors[parsedColors.length - 2],
    parsedColors[parsedColors.length - 1],
  ];
}

function findVideo(slug) {
  const candidate = path.join(VIDEOS_DIR, `${slug}.mp4`);
  return fs.existsSync(candidate) ? `./assets/videos/${slug}.mp4` : null;
}

function findPoster(slug) {
  const p1 = path.join(POSTERS_DIR, `${slug}.jpg`);
  if (fs.existsSync(p1)) return `./assets/posters/${slug}.jpg`;
  return null;
}

const files = fs
  .readdirSync(STYLES_DIR)
  .filter((f) => f.endsWith('-DESIGN.md') || f.endsWith('.md'))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

const works = files.map((file, idx) => {
  const slug = file.replace(/-DESIGN\.md$/i, '').replace(/\.md$/i, '');
  const raw = fs.readFileSync(path.join(STYLES_DIR, file), 'utf8');

  const h1Match = raw.match(/^#\s+(.+)$/m);
  const rawTitle = h1Match ? h1Match[1].replace(/\s*[—-]\s*Style Reference\s*$/i, '').trim() : slug;

  const quoteMatch = raw.match(/^>\s+(.+)$/m);
  const tagline = quoteMatch ? quoteMatch[1].trim() : 'Curated web design system reference';

  const themeMatch = raw.match(/\*\*Theme:\*\*\s*(dark|light|mixed)/i);
  const rawTheme = themeMatch ? themeMatch[1].toLowerCase() : 'light';
  const theme = rawTheme === 'dark' ? 'dark' : 'light';

  const parsedColors = parseColors(raw);
  const curated = CURATED_META[slug] || {};
  const category = curated.category || (theme === 'dark' ? 'midnight' : 'paper');
  const categoryObj = CATEGORIES.find((c) => c.id === category) || CATEGORIES[1];

  const numMatch = slug.match(/^(\d+)/);
  const numStr = numMatch ? numMatch[1].padStart(2, '0') : String(idx + 1).padStart(2, '0');

  return {
    id: slug,
    number: `No.${numStr}`,
    order: Number(numStr),
    name: curated.name || rawTitle,
    tagline,
    theme,
    category,
    categoryLabel: categoryObj.label,
    zhSubtitle: curated.zhSubtitle || tagline,
    zhSummary: curated.zhSummary || tagline,
    colors: pickSwatches(parsedColors, curated.preferredColors),
    videoUrl: findVideo(slug),
    posterImage: findPoster(slug),
    mdFileName: file,
    lineCount: raw.split('\n').length,
    promptMarkdown: raw,
  };
});

const payload = {
  brand: 'UT ART',
  generatedAt: new Date().toISOString(),
  totalCount: works.length,
  categories: CATEGORIES,
  works,
};

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
fs.writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2), 'utf8');
console.log(`Built catalog with ${works.length} MP4 works -> ${OUT_FILE}`);
