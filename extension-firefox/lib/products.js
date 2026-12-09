/**
 * 商品采集：京东（re.jd.com，免登录）+ 淘宝（h5api.m.taobao.com，直接复用当前浏览器登录态）。
 */
import { md5 } from './md5.js';

const IMG_HOST = 'https://img14.360buyimg.com';

function jdPicUrl(u) {
  if (!u) return '';
  if (u.startsWith('//')) return 'https:' + u;
  if (u.startsWith('http')) return u;
  return `${IMG_HOST}/n0/jfs/${u.replace(/^\/+/, '').replace(/^jfs\//, '')}`;
}

function extractBalancedJson(text, startIdx) {
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = startIdx; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
    } else {
      if (ch === '"') inStr = true;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) return text.slice(startIdx, i + 1);
      }
    }
  }
  return '';
}

export async function searchJD(keyword) {
  const url = `https://re.jd.com/search?keyword=${encodeURIComponent(keyword)}`;
  const r = await fetch(url, { credentials: 'omit' });
  if (r.url && r.url.includes('risk_handler')) {
    throw new Error('被京东风控拦截，请稍后重试');
  }
  const html = await r.text();
  let cfg = null;
  const re = /var\s+configs\s*=\s*\{/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const chunk = extractBalancedJson(html, m.index + m[0].length - 1);
    if (!chunk) continue;
    try {
      cfg = JSON.parse(chunk);
      break;
    } catch {}
  }
  if (!cfg) throw new Error('京东页面结构变化：未找到商品数据');

  const out = [];
  const seen = new Set();
  for (const mod of cfg.moduleInfo || []) {
    if (!Array.isArray(mod.data)) continue;
    for (const n of mod.data) {
      if (!n || typeof n !== 'object' || !n.id || !n.title || !n.price) continue;
      const iid = String(n.id);
      if (seen.has(iid)) continue;
      seen.add(iid);
      out.push({
        platform: '京东',
        item_id: iid,
        title: String(n.title).replace(/\s+/g, ' ').trim(),
        price: String(n.price ?? ''),
        orig_price: String(n.lowestPrice ?? ''),
        shop: String(n.shopName ?? ''),
        sales: String(n.cc ?? ''),
        region: '',
        url: n.landUrl ? (n.landUrl.startsWith('//') ? 'https:' + n.landUrl : n.landUrl) : `https://item.jd.com/${iid}.html`,
        image_url: jdPicUrl(n.imageUrl || ''),
      });
    }
  }
  return out;
}

export async function getTaobaoCookies() {
  const list = await chrome.cookies.getAll({ domain: 'taobao.com' });
  const map = {};
  for (const c of list) {
    if (c.name && c.value) map[c.name] = c.value;
  }
  const hasLogin = Boolean(map.wk_unb || map.aui || map.cookie2);
  return { cookies: map, count: Object.keys(map).length, hasLogin };
}

export async function searchTaobao(keyword) {
  const API = 'mtop.relationrecommend.wirelessrecommend.recommend';
  const MT_URL = `https://h5api.m.taobao.com/h5/${API}/2.0/`;

  let lastErr = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const { cookies } = await getTaobaoCookies();
    const cna = cookies.cna || '';
    const rawTok = String(cookies._m_h5_tk || '');
    const tok = rawTok.includes('_') ? rawTok.slice(0, rawTok.lastIndexOf('_')) : rawTok;

    const inner = {
      device: 'HMA-AL00', isBeta: 'false', grayHair: 'false',
      from: 'nt_history', brand: 'HUAWEI', info: 'wifi',
      index: '4', rainbow: '', schemaType: 'auction',
      elderHome: 'false', isEnterSrpSearch: 'true',
      newSearch: 'false', network: 'wifi', subtype: '',
      hasPreposeFilter: 'false', prepositionVersion: 'v2',
      client_os: 'Android', gpsEnabled: 'false',
      searchDoorFrom: 'srp', debug_rerankNewOpenCard: 'false',
      homePageVersion: 'v7', searchElderHomeOpen: 'false',
      search_action: 'initiative', sugg: '_4_1',
      sversion: '13.6', style: 'list',
      ttid: '600000@taobao_pc_10.7.0', needTabs: 'true',
      areaCode: 'CN', vm: 'nw', countryNum: '156',
      m: 'pc_sem', page: 1, n: '48', pageSize: '48',
      totalPage: '100', totalResults: '800000', sourceS: '0',
      tab: 'all', sort: '_coefp', q: keyword, qSource: 'url',
      pageSource: 'tbpc.pc_sem_alimama/a.search_manual.0',
      myCNA: cna, p4pIds: '', itemIds: null,
      clk1: '604b809e178e6468258040d5b816b7ab',
      refpid: 'mm_26632360_8858797_29866178',
    };
    const data = JSON.stringify({ appId: '43356', params: JSON.stringify(inner) });
    const t = String(Date.now());
    const sign = md5(`${tok}&${t}&12574478&${data}`);

    const qs = new URLSearchParams({
      jsv: '2.7.2', appKey: '12574478', t, sign,
      api: API, v: '2.0', type: 'originaljson',
      dataType: 'json', data,
    });
    const r = await fetch(`${MT_URL}?${qs.toString()}`, { credentials: 'include' });
    const text = await r.text();
    const m = text.match(/^\s*\w+\((.*)\)\s*$/s);
    let obj;
    try {
      obj = JSON.parse(m ? m[1] : text);
    } catch {
      throw new Error('淘宝返回非 JSON，请确认已在当前浏览器登录淘宝');
    }

    const ret = (obj.ret || []).join(' ');
    if (ret.includes('SUCCESS')) {
      const prods = [];
      const seen = new Set();
      const walk = (v) => {
        if (Array.isArray(v)) {
          for (const x of v) walk(x);
        } else if (v && typeof v === 'object') {
          const iid = v.item_id || v.nid;
          if (iid && (v.title || v.priceShow) && !seen.has(String(iid))) {
            seen.add(String(iid));
            const ps = (v.priceShow && typeof v.priceShow === 'object') ? v.priceShow : {};
            const si = (v.shopInfo && typeof v.shopInfo === 'object') ? v.shopInfo : {};
            let pic = String(v.pic_path || '');
            if (pic.startsWith('//')) pic = 'https:' + pic;
            let itemUrl = String(v.auctionURL || `https://item.taobao.com/item.htm?id=${iid}`);
            if (itemUrl.startsWith('//')) itemUrl = 'https:' + itemUrl;
            prods.push({
              platform: '淘宝',
              item_id: String(iid),
              title: String(v.title || '').replace(/<[^>]+>/g, '').trim(),
              price: String(ps.price || v.price || ''),
              orig_price: String(ps.originalPrice || ''),
              shop: String(si.title || ''),
              sales: String(v.realSales || ''),
              region: String(v.procity || ''),
              url: itemUrl,
              image_url: pic,
            });
          }
          for (const x of Object.values(v)) walk(x);
        }
      };
      walk(obj.data || {});
      return prods;
    }

    lastErr = ret;
    if (ret.includes('RGV587')) {
      throw new Error('淘宝风控 RGV587：请先在浏览器中登录淘宝（点击上方「打开淘宝登录」）后再试');
    }
    if (!ret.includes('TOKEN_EXOIRED') && !ret.includes('TOKEN_EMPTY') && !ret.includes('ILLEGAL_ACCESS')) {
      throw new Error(`淘宝接口返回：${ret}`);
    }
  }
  throw new Error(`淘宝 token 续期失败：${lastErr}`);
}
