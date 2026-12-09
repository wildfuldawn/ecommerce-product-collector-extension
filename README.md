# 电商商品采集助手（浏览器插件）

轻量级独立浏览器侧边栏扩展，专注**京东 / 淘宝商品搜索列表采集**，支持 **Chrome / Edge（Chromium）** 与 **Firefox**。

## 核心功能
- **京东采集**：免登录直接搜索采集商品信息。
- **淘宝采集**：自动检测并复用当前浏览器淘宝登录态，支持多关键词逗号批量采集。
- **纯前端导出**：
  - **带图 Excel (`.xlsx`)**：浏览器本地下载商品首图并直接嵌入 Excel 单元格，无需安装 Python 或后端服务。
  - **CSV (UTF-8 BOM)**：一键导出表格，Excel 打开不乱码。

## 快速安装
可直接在 [`dist/`](./dist) 或 [Releases](../../releases) 下载打包好的 zip：

- **Chrome / Edge**：[`dist/电商商品采集助手-浏览器插件版.zip`](./dist/%E7%94%B5%E5%95%86%E5%95%86%E5%93%81%E9%87%87%E9%9B%86%E5%8A%A9%E6%89%8B-%E6%B5%8F%E8%A7%88%E5%99%A8%E6%8F%92%E4%BB%B6%E7%89%88.zip)
  1. 解压压缩包。
  2. 打开 `chrome://extensions/` 或 `edge://extensions/`，打开右上角 **开发者模式**。
  3. 点击 **加载已解压的扩展程序**，选择解压后的插件目录。
- **Firefox（113+）**：[`dist/电商商品采集助手-Firefox插件版.zip`](./dist/%E7%94%B5%E5%95%86%E5%95%86%E5%93%81%E9%87%87%E9%9B%86%E5%8A%A9%E6%89%8B-Firefox%E6%8F%92%E4%BB%B6%E7%89%88.zip)
  1. 解压压缩包。
  2. 打开 `about:debugging#/runtime/this-firefox`，点击 **临时载入附加组件**，选择 `manifest.json`。

## 目录结构
```text
├── extension/            # Chromium (Chrome / Edge) MV3 源码
├── extension-firefox/    # Firefox MV3 源码
└── dist/                 # 打包成品 zip
```
