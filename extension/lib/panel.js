import { searchJD, searchTaobao, getTaobaoCookies } from './products.js';
import { exportCsv, exportProductsXlsx } from './export.js';

const $ = (id) => document.getElementById(id);

function tsName() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function appendLog(boxId, text, cls = '') {
  const box = $(boxId);
  if (!box) return;
  const div = document.createElement('div');
  if (cls) div.className = cls;
  const t = new Date().toTimeString().slice(0, 8);
  div.textContent = `[${t}] ${text}`;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

$('btnOpenTab').addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('panel.html') });
});

let collectedProducts = [];

async function refreshTaobaoState() {
  try {
    const info = await getTaobaoCookies();
    const el = $('tbCookieState');
    if (info.hasLogin) {
      el.textContent = `已登录（${info.count} 字段）`;
      el.style.color = '#1f9d55';
    } else if (info.count > 0) {
      el.textContent = '未登录（需登录淘宝）';
      el.style.color = '#e05500';
    } else {
      el.textContent = '未检测到淘宝 Cookie';
      el.style.color = '#d93025';
    }
  } catch {
    $('tbCookieState').textContent = '检测失败';
  }
}

$('btnTbRefresh').addEventListener('click', refreshTaobaoState);
$('btnTbLogin').addEventListener('click', () => {
  chrome.tabs.create({ url: 'https://uland.taobao.com/sem/tbsearch?keyword=%E7%BA%B8%E5%B7%BE' });
});

$('btnProdStart').addEventListener('click', async () => {
  const rawKw = $('prodKw').value.trim();
  const kws = rawKw.split(',').map((s) => s.trim()).filter(Boolean);
  const useJd = $('chkJd').checked;
  const useTb = $('chkTb').checked;
  if (!kws.length) { appendLog('prodLog', '请先输入搜索关键词', 'log-err'); return; }
  if (!useJd && !useTb) { appendLog('prodLog', '请至少选择一个平台', 'log-err'); return; }

  $('btnProdStart').disabled = true;
  $('btnProdXlsx').disabled = true;
  $('btnProdCsv').disabled = true;
  $('prodLog').innerHTML = '';
  collectedProducts = [];

  try {
    for (const kw of kws) {
      if (useJd) {
        appendLog('prodLog', `[京东] 正在采集「${kw}」…`);
        try {
          const items = await searchJD(kw);
          collectedProducts.push(...items);
          appendLog('prodLog', `[京东] 采到 ${items.length} 条`, 'log-ok');
        } catch (e) {
          appendLog('prodLog', `[京东] 失败：${e.message}`, 'log-err');
        }
      }
      if (useTb) {
        appendLog('prodLog', `[淘宝] 正在采集「${kw}」…`);
        try {
          const items = await searchTaobao(kw);
          collectedProducts.push(...items);
          appendLog('prodLog', `[淘宝] 采到 ${items.length} 条`, 'log-ok');
        } catch (e) {
          appendLog('prodLog', `[淘宝] 失败：${e.message}`, 'log-err');
        }
      }
    }
    $('prodCount').textContent = `${collectedProducts.length} 条`;
    $('prodCount').className = collectedProducts.length ? 'badge ok' : 'badge err';
    if (collectedProducts.length) {
      $('btnProdXlsx').disabled = false;
      $('btnProdCsv').disabled = false;
      appendLog('prodLog', `采集完成，共 ${collectedProducts.length} 条，可点击导出 Excel 或 CSV`, 'log-ok');
    }
  } finally {
    $('btnProdStart').disabled = false;
  }
});

$('btnProdXlsx').addEventListener('click', async () => {
  if (!collectedProducts.length) return;
  const embed = $('prodImgMode').value === 'embed';
  $('btnProdXlsx').disabled = true;
  try {
    appendLog('prodLog', embed ? '正在下载商品首图并生成带图 Excel…' : '正在生成 Excel…');
    const safeKw = ($('prodKw').value.trim().split(',')[0] || '商品').replace(/[\\/:*?"<>|]/g, '').slice(0, 16);
    const res = await exportProductsXlsx(collectedProducts, `商品采集_${safeKw}_${tsName()}.xlsx`, {
      embedImages: embed,
      onProgress: (done, total) => {
        if (done === total || done % 10 === 0) appendLog('prodLog', `图片打包进度 ${done}/${total}`);
      },
    });
    appendLog('prodLog', `已导出 Excel（${res.count} 条，嵌入图片 ${res.images} 张）`, 'log-ok');
  } catch (e) {
    appendLog('prodLog', `导出失败：${e.message}`, 'log-err');
  } finally {
    $('btnProdXlsx').disabled = false;
  }
});

$('btnProdCsv').addEventListener('click', async () => {
  if (!collectedProducts.length) return;
  const headers = ['平台', '标题', '价格', '原价', '店铺', '销量', '地区', '图片链接', '商品链接'];
  const rows = collectedProducts.map((p) => ({
    平台: p.platform, 标题: p.title, 价格: p.price, 原价: p.orig_price,
    店铺: p.shop, 销量: p.sales, 地区: p.region, 图片链接: p.image_url, 商品链接: p.url,
  }));
  const safeKw = ($('prodKw').value.trim().split(',')[0] || '商品').replace(/[\\/:*?"<>|]/g, '').slice(0, 16);
  await exportCsv(headers, rows, `商品采集_${safeKw}_${tsName()}.csv`);
  appendLog('prodLog', `已导出 CSV（${rows.length} 条）`, 'log-ok');
});

refreshTaobaoState();
