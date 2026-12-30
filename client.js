/**
 * 幕间 MUJIAN · 客户端面板（Client half）
 * 左侧固定导航「幕间」+ 主区放映厅：首页 / 片库 / 详情 / 内嵌播放器 / 网络源 / 设置 / 分类与元数据编辑。
 */
window.__ModuleLoader__.load({
  id: 'dsh-mujian-video',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback, useMemo } = React

    const PLUGIN_ID = 'mujian-video'
    const API = '/api/mujian'

    const CSS = `
.mj-root{--mj-bg:var(--dsw-alias-bg-base,#0c0c10);--mj-card:var(--dsw-alias-bg-layer-1,#17171f);--mj-card2:color-mix(in srgb,var(--mj-card) 84%,var(--mj-bg));--mj-text:var(--dsw-alias-label-primary,#f2f2f7);--mj-muted:var(--dsw-alias-label-secondary,#a3a9bd);--mj-dim:color-mix(in srgb,var(--mj-muted) 78%,var(--mj-bg));--mj-line:color-mix(in srgb,var(--mj-text) 11%,transparent);--mj-line2:color-mix(in srgb,var(--mj-text) 18%,transparent);--mj-fill:color-mix(in srgb,var(--mj-text) 4%,transparent);--mj-fill2:color-mix(in srgb,var(--mj-text) 8%,transparent);--mj-fill3:color-mix(in srgb,var(--mj-text) 14%,transparent);--mj-input:color-mix(in srgb,var(--mj-text) 4%,var(--mj-card));--mj-pink:color-mix(in srgb,#ff3d7f 70%,var(--mj-text));--mj-pink2:#ff3d7f;--mj-pink-soft:color-mix(in srgb,#ff3d7f 13%,transparent);--mj-gold:color-mix(in srgb,#e08a00 55%,var(--mj-text));--mj-blue:color-mix(in srgb,#2f7cf0 58%,var(--mj-text));--mj-green:color-mix(in srgb,#12a05a 58%,var(--mj-text));--mj-red:color-mix(in srgb,#e5484d 62%,var(--mj-text));--mj-mono:ui-monospace,"Cascadia Mono",Consolas,monospace;position:relative;display:flex;flex-direction:column;height:100%;min-height:0;background:radial-gradient(900px 420px at 82% -12%,color-mix(in srgb,#ff3d7f 7%,transparent),transparent 60%),var(--mj-bg);color:var(--mj-text);font-family:"Segoe UI Variable Text","Segoe UI","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif;font-size:13.5px;line-height:1.5;overflow:hidden;-webkit-font-smoothing:antialiased;border-radius:0}
.mj-root *,.mj-root *::before,.mj-root *::after{box-sizing:border-box}
.mj-root button,.mj-root input,.mj-root select,.mj-root textarea{font-family:inherit}
.mj-root button{cursor:pointer}
.mj-root input:focus-visible,.mj-root select:focus-visible,.mj-root textarea:focus-visible,.mj-root button:focus-visible{outline:2px solid var(--mj-pink);outline-offset:1px}
.mj-root ::-webkit-scrollbar{width:9px;height:9px}
.mj-root ::-webkit-scrollbar-thumb{background:var(--mj-fill3);border-radius:9px;border:2px solid transparent;background-clip:content-box}
.mj-root ::-webkit-scrollbar-track{background:transparent}
.mj-ic{display:inline-block;flex:none;vertical-align:-.18em}
.mj-top{display:flex;align-items:center;gap:22px;padding:15px 26px 13px;border-bottom:1px solid var(--mj-line);flex:none;min-width:0}
.mj-brand{display:flex;align-items:center;gap:10px;flex:none}
.mj-brand-mark{width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,#ff6b98,#ff3d7f);display:grid;place-items:center;font-weight:800;color:#fff;font-size:16px;box-shadow:0 6px 18px -6px rgba(255,61,127,.65)}
.mj-brand-name{font-size:19px;font-weight:700;letter-spacing:.5px;line-height:1.1}
.mj-brand-sub{font-size:11px;color:var(--mj-muted);letter-spacing:1.6px;margin-top:2px;white-space:nowrap}
.mj-tabs{display:flex;gap:2px;min-width:0}
.mj-tab{appearance:none;border:0;background:transparent;color:var(--mj-muted);font-size:13.5px;padding:7px 11px;border-radius:9px;display:inline-flex;align-items:center;gap:6px;position:relative;white-space:nowrap;font-weight:500;transition:color .15s}
.mj-tab:hover{color:var(--mj-text)}
.mj-tab.on{color:var(--mj-text)}
.mj-tab.on::after{content:'';position:absolute;left:50%;bottom:-2px;width:18px;height:2px;border-radius:2px;background:var(--mj-pink);transform:translateX(-50%)}
.mj-topright{margin-left:auto;display:flex;align-items:center;gap:10px;min-width:0}
.mj-search{display:flex;align-items:center;gap:7px;background:var(--mj-input);border:1px solid var(--mj-line);border-radius:10px;padding:0 11px;height:36px;width:180px;color:var(--mj-dim)}
.mj-search input{background:transparent;border:0;outline:none;color:var(--mj-text);font-size:13px;width:100%;min-width:0}
.mj-search input::placeholder{color:var(--mj-dim)}
.mj-btn{appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:34px;padding:0 14px;border-radius:10px;border:1px solid var(--mj-line2);background:var(--mj-fill);color:var(--mj-text);font-size:13px;font-weight:600;white-space:nowrap;transition:background .15s,border-color .15s,opacity .15s}
.mj-btn:hover{background:var(--mj-fill2)}
.mj-btn:disabled{opacity:.45;cursor:not-allowed}
.mj-btn.sm{height:28px;padding:0 10px;font-size:12.5px;border-radius:8px}
.mj-btn.ghost{border-color:transparent;background:transparent;color:var(--mj-muted);font-weight:500}
.mj-btn.ghost:hover{background:var(--mj-fill2);color:var(--mj-text)}
.mj-btn.danger{color:var(--mj-red);border-color:rgba(255,122,122,.3);background:rgba(255,122,122,.06)}
.mj-btn-pink{border:0;background:linear-gradient(135deg,#ff6b98,#ff3d7f);color:#fff;box-shadow:0 8px 22px -8px rgba(255,61,127,.7)}
.mj-btn-pink:hover{filter:brightness(1.07);background:linear-gradient(135deg,#ff6b98,#ff3d7f)}
.mj-scroll{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden}
.mj-page{padding:22px 26px 40px;max-width:1400px;margin:0 auto;width:100%}
.mj-pagehead{display:flex;align-items:flex-end;justify-content:space-between;gap:14px;margin-bottom:16px;flex-wrap:wrap}
.mj-pagehead h1{margin:0;font-size:21px;font-weight:700;letter-spacing:.3px;line-height:1.2}
.mj-pagehead p{margin:5px 0 0;color:var(--mj-muted);font-size:12.5px}
.mj-pink{color:var(--mj-pink)}
.mj-gold{color:var(--mj-gold)}
.mj-dim{color:var(--mj-dim)}
.mj-muted{color:var(--mj-muted)}
.mj-mono{font-family:var(--mj-mono)}
.mj-row{display:flex;align-items:center;gap:8px;min-width:0}
.mj-wrap{flex-wrap:wrap}
.mj-grow{flex:1;min-width:0}
.mj-trunc{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* 首页 */
.mj-hero{position:relative;border-radius:18px;min-height:248px;overflow:hidden;background:linear-gradient(120deg,#1b2440,#2b1b3e 60%,#3a1d33);border:1px solid var(--mj-line);display:flex;align-items:stretch;isolation:isolate}
.mj-hero-bg{position:absolute;inset:0;background-size:cover;background-position:center 35%;opacity:.9;transform:scale(1.01)}
.mj-hero::before{content:'';position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(8,8,12,.94) 0%,rgba(8,8,12,.72) 34%,rgba(8,8,12,.18) 66%,rgba(8,8,12,.35) 100%)}
.mj-hero::after{content:'';position:absolute;left:0;right:0;bottom:0;height:80px;z-index:1;background:linear-gradient(0deg,rgba(8,8,12,.78),transparent)}
.mj-hero-in{position:relative;z-index:2;padding:26px 28px 24px;max-width:620px;display:flex;flex-direction:column;justify-content:center}
.mj-hero-tag{align-self:flex-start;display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;font-size:12px;font-weight:600;color:#ffb3cc;background:rgba(255,61,127,.16);border:1px solid rgba(255,107,152,.35);margin-bottom:10px}
.mj-hero-title{margin:0;font-size:34px;line-height:1.15;font-weight:800;letter-spacing:.5px;text-shadow:0 4px 20px rgba(0,0,0,.5)}
.mj-hero-meta{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:9px 0 0;font-size:12.5px;color:#d6d9e4}
.mj-hero-meta b{color:var(--mj-gold)}
.mj-hero-desc{margin:9px 0 0;font-size:13px;color:#d0d4e0;line-height:1.65;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:480px}
.mj-hero-actions{display:flex;align-items:center;gap:8px;margin-top:16px;flex-wrap:wrap}
.mj-block{margin-top:24px}
.mj-sec-h{display:flex;align-items:center;gap:9px;margin-bottom:12px}
.mj-sec-h::before{content:'';width:3px;height:15px;border-radius:2px;background:linear-gradient(180deg,#ff6b98,#ff3d7f)}
.mj-sec-h b{font-size:15px;font-weight:700;letter-spacing:.3px}
.mj-sec-h small{font-size:12.5px;color:var(--mj-dim);font-weight:400}
.mj-sec-h .mj-more{margin-left:auto;font-size:12.5px;color:var(--mj-blue);background:transparent;border:0;padding:2px 4px}
.mj-sec-h .mj-more:hover{text-decoration:underline}
.mj-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(172px,1fr));gap:18px 16px}
.mj-card{min-width:0;cursor:pointer;outline:none}
.mj-cover{position:relative;aspect-ratio:16/10;border-radius:12px;overflow:hidden;background:linear-gradient(135deg,#232838,#2c1f38);border:1px solid rgba(255,255,255,.06);transition:transform .18s,box-shadow .18s,border-color .18s}
.mj-card:hover .mj-cover,.mj-card:focus-visible .mj-cover{transform:translateY(-2px);border-color:rgba(255,107,152,.4);box-shadow:0 14px 30px -16px rgba(0,0,0,.8)}
.mj-cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.mj-cover .mj-cover-fallback{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:42px;font-weight:800;color:rgba(255,255,255,.16);letter-spacing:2px;background:radial-gradient(circle at 30% 20%,rgba(255,107,152,.25),transparent 60%),linear-gradient(135deg,#1d2336,#2b1b3a)}
.mj-cover::after{content:'';position:absolute;left:0;right:0;bottom:0;height:46%;background:linear-gradient(0deg,rgba(8,8,12,.72),transparent);pointer-events:none}
.mj-chip{position:absolute;z-index:2;left:8px;top:8px;padding:2px 8px;border-radius:6px;font-size:12px;font-weight:600;line-height:1.5;color:#fff;background:rgba(12,12,18,.72);backdrop-filter:blur(4px)}
.mj-chip.pink{background:rgba(255,61,127,.86)}
.mj-chip.blue{background:rgba(64,120,255,.78)}
.mj-chip.green{background:rgba(35,150,100,.8)}
.mj-chip.gold{background:rgba(190,135,30,.85);color:#1b1300}
.mj-cov-dur{position:absolute;z-index:2;right:8px;bottom:7px;padding:1px 7px;border-radius:6px;background:rgba(8,8,12,.72);font-size:12px;font-weight:600;color:#eef0f6;line-height:1.5}
.mj-cov-play{position:absolute;z-index:3;inset:0;margin:auto;width:46px;height:46px;border-radius:50%;border:0;background:rgba(10,10,16,.62);color:#fff;display:grid;place-items:center;opacity:0;transform:scale(.86);transition:opacity .16s,transform .16s;backdrop-filter:blur(3px)}
.mj-card:hover .mj-cov-play,.mj-card:focus-visible .mj-cov-play{opacity:1;transform:scale(1)}
.mj-cov-play:hover{background:var(--mj-pink2)}
.mj-progress{position:absolute;z-index:2;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,.12)}
.mj-progress i{display:block;height:100%;background:linear-gradient(90deg,#ff6b98,#ff3d7f)}
.mj-tit{margin:9px 0 0;font-size:13.5px;font-weight:600;color:var(--mj-text);line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mj-sub{margin:2px 0 0;font-size:12.5px;color:var(--mj-muted);display:flex;align-items:center;gap:6px;min-width:0;white-space:nowrap;overflow:hidden}
.mj-sub .r{margin-left:auto;color:var(--mj-dim)}
.mj-sub b{color:var(--mj-gold);font-weight:600}
.mj-catrow{display:flex;flex-wrap:wrap;gap:8px}
.mj-catpill{display:inline-flex;align-items:center;gap:7px;padding:7px 13px;border-radius:10px;border:1px solid var(--mj-line);background:var(--mj-fill);color:var(--mj-text);font-size:13px;font-weight:500}
.mj-catpill:hover{border-color:rgba(255,107,152,.4);background:rgba(255,107,152,.07)}
.mj-catpill .n{color:var(--mj-dim);font-size:12px;font-variant-numeric:tabular-nums}
.mj-catpill.add{color:var(--mj-muted);border-style:dashed;background:transparent}
.mj-netrow{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
.mj-netcard{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;border:1px solid var(--mj-line);background:var(--mj-card2);cursor:pointer;min-width:0}
.mj-netcard:hover{border-color:rgba(255,107,152,.35)}
.mj-netcard .mj-nc-ico{width:38px;height:38px;border-radius:10px;background:rgba(138,180,255,.12);color:var(--mj-blue);display:grid;place-items:center;flex:none}
.mj-netcard .tx{min-width:0}
.mj-netcard .tx b{display:block;font-size:13.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mj-netcard .tx small{display:block;font-size:12px;color:var(--mj-dim);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mj-netcard .go{margin-left:auto;color:var(--mj-dim)}

/* 片库 */
.mj-lib{display:flex;gap:22px;align-items:flex-start}
.mj-catlist{width:172px;flex:none;display:flex;flex-direction:column;gap:2px;padding-top:2px}
.mj-cat-item{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:9px;border:0;background:transparent;color:var(--mj-muted);font-size:13px;font-weight:500;text-align:left;min-width:0;position:relative}
.mj-cat-item:hover{background:var(--mj-fill2);color:var(--mj-text)}
.mj-cat-item.on{background:var(--mj-pink-soft);color:var(--mj-text)}
.mj-cat-item .cn{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mj-cat-item .cc{font-size:12px;color:var(--mj-dim);font-variant-numeric:tabular-nums}
.mj-cat-item .mj-cat-tools{display:none;align-items:center;gap:2px;margin-left:2px}
.mj-cat-item:hover .mj-cat-tools,.mj-cat-item:focus-within .mj-cat-tools{display:inline-flex}
.mj-cat-item:hover .cc{display:none}
.mj-icobtn{appearance:none;border:0;background:transparent;color:var(--mj-dim);width:26px;height:26px;border-radius:7px;display:inline-grid;place-items:center;padding:0}
.mj-icobtn:hover{background:var(--mj-fill2);color:var(--mj-text)}
.mj-icobtn.danger:hover{color:var(--mj-red);background:rgba(255,122,122,.1)}
.mj-lib-main{flex:1;min-width:0}
.mj-toolbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:14px}
.mj-select,.mj-input,.mj-textarea{width:100%;background:var(--mj-input);border:1px solid var(--mj-line);border-radius:10px;color:var(--mj-text);font-size:13.5px;padding:0 11px;height:36px;outline:none;transition:border-color .15s}
.mj-textarea{height:auto;padding:8px 11px;min-height:76px;resize:vertical;line-height:1.55}
.mj-select{width:auto;padding-right:26px;appearance:none;background-image:linear-gradient(45deg,transparent 50%,var(--mj-dim) 50%),linear-gradient(135deg,var(--mj-dim) 50%,transparent 50%);background-position:calc(100% - 15px) 15px,calc(100% - 10px) 15px;background-size:5px 5px,5px 5px;background-repeat:no-repeat}
.mj-input:focus,.mj-select:focus,.mj-textarea:focus{border-color:rgba(255,107,152,.6)}
.mj-input::placeholder,.mj-textarea::placeholder{color:var(--mj-dim)}
.mj-count{margin-left:auto;font-size:12.5px;color:var(--mj-dim)}
.mj-empty{padding:48px 24px;text-align:center;border-radius:16px;border:1px dashed var(--mj-line2);background:var(--mj-fill)}
.mj-empty .big{font-size:16px;font-weight:700;margin-bottom:6px}
.mj-empty .sm{color:var(--mj-muted);font-size:13px;max-width:520px;margin:0 auto 16px;line-height:1.7}
.mj-welcome{border-radius:18px;border:1px solid var(--mj-line);background:linear-gradient(160deg,var(--mj-card),var(--mj-card2) 55%);padding:34px 32px;max-width:760px;margin:24px auto}
.mj-welcome h2{margin:0 0 6px;font-size:24px;letter-spacing:.4px}
.mj-welcome p{margin:0 0 18px;color:var(--mj-muted);font-size:13.5px;line-height:1.7}
.mj-welcome .steps{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:0 0 20px}
.mj-welcome .step{padding:12px 13px;border-radius:12px;background:var(--mj-fill);border:1px solid var(--mj-line)}
.mj-welcome .step b{display:block;font-size:13px;margin-bottom:3px}
.mj-welcome .step span{font-size:12.5px;color:var(--mj-muted);line-height:1.6}
.mj-inline-form{display:flex;gap:8px;align-items:center}
.mj-inline-form .mj-input{height:40px}

/* 详情 */
.mj-detail{display:flex;gap:24px;align-items:flex-start}
.mj-poster{width:216px;flex:none;aspect-ratio:2/3;border-radius:14px;overflow:hidden;position:relative;background:linear-gradient(135deg,#1d2336,#2b1b3a);border:1px solid var(--mj-line);box-shadow:0 24px 44px -26px rgba(0,0,0,.9)}
.mj-poster img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.mj-poster .mj-cover-fallback{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:54px;font-weight:800;color:rgba(255,255,255,.15)}
.mj-dinfo{flex:1;min-width:0}
.mj-dtitle{margin:0;font-size:27px;line-height:1.2;font-weight:800;letter-spacing:.4px}
.mj-dchips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.mj-tag{display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:7px;font-size:12px;font-weight:600;background:var(--mj-fill);color:var(--mj-text);border:1px solid var(--mj-line)}
.mj-tag.pink{background:var(--mj-pink-soft);color:var(--mj-pink);border-color:color-mix(in srgb,var(--mj-pink) 30%,transparent)}
.mj-tag.blue{background:color-mix(in srgb,var(--mj-blue) 13%,transparent);color:var(--mj-blue);border-color:color-mix(in srgb,var(--mj-blue) 26%,transparent)}
.mj-tag.gold{background:color-mix(in srgb,var(--mj-gold) 14%,transparent);color:var(--mj-gold);border-color:color-mix(in srgb,var(--mj-gold) 28%,transparent)}
.mj-tag.bad{background:color-mix(in srgb,var(--mj-red) 12%,transparent);color:var(--mj-red);border-color:color-mix(in srgb,var(--mj-red) 30%,transparent)}
.mj-meta{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-top:10px;font-size:12.5px;color:var(--mj-muted)}
.mj-meta b{color:var(--mj-gold);font-size:14px}
.mj-dact{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:14px}
.mj-dpath{display:flex;align-items:center;gap:6px;margin-top:12px;font-size:12.5px;color:var(--mj-dim);word-break:break-all}
.mj-desc{margin:12px 0 0;font-size:13.5px;line-height:1.75;color:color-mix(in srgb,var(--mj-text) 86%,var(--mj-bg));white-space:pre-wrap}
.mj-progbox{margin-top:14px;padding:10px 13px;border-radius:11px;border:1px solid var(--mj-line);background:var(--mj-fill);max-width:560px}
.mj-progbox .l{display:flex;justify-content:space-between;font-size:12px;color:var(--mj-muted);margin-bottom:6px;gap:10px}
.mj-progbox .l b{color:var(--mj-text);font-weight:600}
.mj-pbar{height:4px;border-radius:4px;background:var(--mj-fill3);overflow:hidden}
.mj-pbar i{display:block;height:100%;border-radius:4px;background:linear-gradient(90deg,#ff6b98,#ff3d7f)}
.mj-eps{margin-top:26px}
.mj-ep{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:12px;border:1px solid transparent;cursor:pointer;min-width:0}
.mj-ep:hover{background:var(--mj-fill)}
.mj-ep.on{background:rgba(255,61,127,.09);border-color:rgba(255,107,152,.3)}
.mj-ep-n{width:24px;flex:none;text-align:center;font-family:var(--mj-mono);font-size:12.5px;color:var(--mj-dim)}
.mj-ep.on .mj-ep-n{color:var(--mj-pink)}
.mj-ep-thumb{width:104px;flex:none;aspect-ratio:16/10;border-radius:8px;overflow:hidden;position:relative;background:linear-gradient(135deg,#232838,#2c1f38)}
.mj-ep-thumb img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.mj-ep-thumb .mj-cover-fallback{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,.25);font-size:18px;font-weight:700}
.mj-ep-main{flex:1;min-width:0}
.mj-ep-t{display:flex;align-items:center;gap:7px;font-size:13.5px;font-weight:600;color:var(--mj-text);min-width:0}
.mj-ep-t .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mj-ep-s{margin-top:3px;font-size:12px;color:var(--mj-dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mj-ep-prog{flex:none;text-align:right;font-size:12px;color:var(--mj-pink);font-variant-numeric:tabular-nums;white-space:nowrap}
.mj-ep-act{flex:none;display:flex;align-items:center;gap:2px}
.mj-mini-tag{font-size:11px;padding:1px 6px;border-radius:5px;background:rgba(255,194,102,.14);color:var(--mj-gold);font-weight:600;flex:none}
.mj-eps-h{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px}
.mj-eps-h .mj-auto{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;color:var(--mj-muted);margin-left:auto}

/* 开关 / 控件 */
.mj-tg{position:relative;width:36px;height:20px;border-radius:999px;border:0;background:var(--mj-fill3);padding:0;transition:background .18s;flex:none}
.mj-tg::after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .18s;box-shadow:0 1px 3px rgba(0,0,0,.4)}
.mj-tg.on{background:linear-gradient(135deg,#ff6b98,#ff3d7f)}
.mj-tg.on::after{transform:translateX(16px)}
.mj-tg.sm{width:32px;height:19px}
.mj-tg.sm::after{width:15px;height:15px}
.mj-tg.sm.on::after{transform:translateX(13px)}
.mj-tg:disabled{opacity:.5}

/* 弹层 */
.mj-ov{position:absolute;inset:0;z-index:60;background:rgba(4,4,8,.62);backdrop-filter:blur(3px);display:flex;align-items:flex-start;justify-content:center;padding:40px 20px;overflow-y:auto}
.mj-modal{width:100%;max-width:560px;border-radius:18px;border:1px solid var(--mj-line2);background:linear-gradient(180deg,var(--mj-card),var(--mj-card2));box-shadow:0 40px 80px -30px rgba(0,0,0,.55);padding:22px 24px;color:var(--mj-text)}
.mj-modal.narrow{max-width:460px}
.mj-modal.wide{max-width:660px}
.mj-m-head{display:flex;align-items:flex-start;gap:12px}
.mj-m-ico{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;background:var(--mj-pink-soft);color:var(--mj-pink);flex:none}
.mj-m-ico.blue{background:color-mix(in srgb,var(--mj-blue) 13%,transparent);color:var(--mj-blue)}
.mj-m-title{margin:0;font-size:17px;font-weight:700;line-height:1.3}
.mj-m-sub{margin:3px 0 0;font-size:12.5px;color:var(--mj-muted);line-height:1.55}
.mj-m-close{margin-left:auto;background:transparent;border:0;color:var(--mj-muted);width:30px;height:30px;border-radius:8px;display:grid;place-items:center;flex:none}
.mj-m-close:hover{background:var(--mj-fill2);color:var(--mj-text)}
.mj-m-body{margin-top:16px;display:flex;flex-direction:column;gap:13px}
.mj-field{display:flex;flex-direction:column;gap:5px;min-width:0}
.mj-label{font-size:12px;color:var(--mj-muted);font-weight:600;letter-spacing:.3px}
.mj-label .opt{font-weight:400;color:var(--mj-dim);margin-left:4px}
.mj-hint{font-size:12px;color:var(--mj-dim);line-height:1.6}
.mj-note{display:flex;gap:9px;padding:10px 12px;border-radius:11px;font-size:12.5px;line-height:1.6;color:color-mix(in srgb,var(--mj-blue) 70%,var(--mj-text));background:color-mix(in srgb,var(--mj-blue) 9%,transparent);border:1px solid color-mix(in srgb,var(--mj-blue) 24%,transparent)}
.mj-note.warn{color:color-mix(in srgb,var(--mj-gold) 78%,var(--mj-text));background:color-mix(in srgb,var(--mj-gold) 10%,transparent);border-color:color-mix(in srgb,var(--mj-gold) 26%,transparent)}
.mj-note.ok{color:color-mix(in srgb,var(--mj-green) 78%,var(--mj-text));background:color-mix(in srgb,var(--mj-green) 10%,transparent);border-color:color-mix(in srgb,var(--mj-green) 26%,transparent)}
.mj-note.err{color:color-mix(in srgb,var(--mj-red) 82%,var(--mj-text));background:color-mix(in srgb,var(--mj-red) 9%,transparent);border-color:color-mix(in srgb,var(--mj-red) 26%,transparent)}
.mj-note .mj-ic{margin-top:2px}
.mj-m-foot{display:flex;justify-content:flex-end;align-items:center;gap:8px;margin-top:18px;flex-wrap:wrap}
.mj-seg{display:flex;gap:4px;background:var(--mj-fill);border:1px solid var(--mj-line);border-radius:11px;padding:3px}
.mj-seg button{flex:1;appearance:none;border:0;background:transparent;color:var(--mj-muted);font-size:13px;font-weight:600;padding:7px 10px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap}
.mj-seg button.on{background:var(--mj-fill3);color:var(--mj-text);box-shadow:0 1px 3px rgba(0,0,0,.3)}
.mj-radio{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:11px;border:1px solid var(--mj-line);background:var(--mj-fill);cursor:pointer}
.mj-radio.on{border-color:rgba(255,107,152,.55);background:rgba(255,61,127,.07)}
.mj-radio input{margin:3px 0 0;accent-color:#ff3d7f}
.mj-radio .mj-radio-main{font-size:13px;font-weight:600;color:var(--mj-text)}
.mj-radio .mj-radio-sub{font-size:12px;color:var(--mj-dim);margin-top:2px;line-height:1.5}
.mj-grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.mj-drawer-ov{position:absolute;inset:0;z-index:70;background:rgba(4,4,8,.55);backdrop-filter:blur(2px);display:flex;justify-content:flex-end}
.mj-drawer{width:min(440px,100%);height:100%;background:linear-gradient(180deg,var(--mj-card),var(--mj-card2));border-left:1px solid var(--mj-line2);display:flex;flex-direction:column;box-shadow:-30px 0 70px -30px rgba(0,0,0,.55);animation:mj-slide .2s ease}
@keyframes mj-slide{from{transform:translateX(24px);opacity:.4}to{transform:none;opacity:1}}
.mj-drawer-h{padding:18px 22px 14px;border-bottom:1px solid var(--mj-line);flex:none}
.mj-drawer-b{flex:1;min-height:0;overflow-y:auto;padding:16px 22px 20px;display:flex;flex-direction:column;gap:13px}
.mj-drawer-f{padding:12px 22px 16px;border-top:1px solid var(--mj-line);display:flex;align-items:center;gap:8px;flex:none;flex-wrap:wrap}
.mj-cover-edit{display:flex;gap:12px;align-items:center}
.mj-cover-edit .pv{width:132px;aspect-ratio:16/10;border-radius:10px;overflow:hidden;position:relative;background:var(--mj-fill);border:1px solid var(--mj-line);flex:none}
.mj-cover-edit .pv img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.mj-cover-edit .pv .mj-cover-fallback{position:absolute;inset:0;display:grid;place-items:center;color:var(--mj-dim);font-size:12px;text-align:center;padding:6px}
.mj-cover-edit .acts{display:flex;flex-direction:column;gap:6px;align-items:flex-start;min-width:0}

/* 网络源 */
.mj-src{display:flex;align-items:center;gap:12px;padding:13px 16px;border-radius:14px;border:1px solid var(--mj-line);background:var(--mj-card2);margin-bottom:10px;min-width:0;cursor:pointer}
.mj-src:hover{border-color:color-mix(in srgb,var(--mj-blue) 45%,transparent)}
.mj-src.off{opacity:.62;cursor:default}
.mj-src .ico{width:40px;height:40px;border-radius:11px;display:grid;place-items:center;flex:none;background:color-mix(in srgb,var(--mj-blue) 13%,transparent);color:var(--mj-blue)}
.mj-src.webdav .ico{background:color-mix(in srgb,var(--mj-blue) 13%,transparent);color:var(--mj-blue)}
.mj-src .tx{flex:1;min-width:0}
.mj-src .nm{display:flex;align-items:center;gap:7px;font-size:13.5px;font-weight:600;min-width:0}
.mj-src .nm .mj-tag{font-weight:500;flex:none}
.mj-src .url{font-size:12px;color:var(--mj-dim);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--mj-mono)}
.mj-src .side{display:flex;align-items:center;gap:6px;flex:none;flex-wrap:wrap;justify-content:flex-end}
.mj-status{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--mj-muted);max-width:280px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mj-status .dot{width:6px;height:6px;border-radius:50%;background:var(--mj-dim);flex:none}
.mj-status.ok .dot{background:var(--mj-green);box-shadow:0 0 0 3px rgba(95,211,154,.15)}
.mj-status.ok{color:var(--mj-green)}
.mj-status.fail .dot{background:var(--mj-gold)}
.mj-status.fail{color:color-mix(in srgb,var(--mj-gold) 85%,var(--mj-text))}
.mj-linkbtn{appearance:none;border:0;background:transparent;padding:2px 4px;color:var(--mj-pink);font-size:12.5px}
.mj-linkbtn:hover{text-decoration:underline}
.mj-linkbtn.dim{color:var(--mj-muted)}
.mj-linkbtn.danger{color:var(--mj-red)}

/* 设置 */
.mj-set{display:flex;flex-direction:column;gap:14px;max-width:820px}
.mj-setcard{border-radius:16px;border:1px solid var(--mj-line);background:var(--mj-card2);padding:18px 20px}
.mj-setcard h3{display:flex;align-items:center;gap:10px;margin:0;font-size:14.5px;font-weight:700}
.mj-setcard h3 .mj-ic{color:var(--mj-muted)}
.mj-setcard h3 small{font-weight:400;font-size:12px;color:var(--mj-dim);margin-left:2px}
.mj-setcard .body{margin-top:12px;display:flex;flex-direction:column;gap:12px}
.mj-srow{display:flex;align-items:center;gap:12px}
.mj-srow .tx{flex:1;min-width:0}
.mj-srow .tx b{display:block;font-size:13px;font-weight:600}
.mj-srow .tx span{display:block;font-size:12px;color:var(--mj-dim);margin-top:2px;line-height:1.55;word-break:break-all}
.mj-srow .side{display:flex;align-items:center;gap:8px;flex:none;flex-wrap:wrap;justify-content:flex-end}
.mj-divider{height:1px;background:var(--mj-line);margin:2px 0}
.mj-progline{height:5px;border-radius:5px;background:var(--mj-fill3);overflow:hidden}
.mj-progline i{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,#ff6b98,#ff3d7f);transition:width .3s}

/* 播放器 */
.mj-player{flex:1;min-height:0;display:flex;background:#000;position:relative;overflow:hidden}
.mj-stage{flex:1;min-width:0;position:relative;background:#000;display:flex;align-items:center;justify-content:center}
.mj-video{position:absolute;inset:0;width:100%;height:100%;background:#000;object-fit:contain;outline:none}
video.mj-video::-webkit-media-text-track-container{bottom:84px}
.mj-p-top{position:absolute;z-index:5;left:0;right:0;top:0;display:flex;align-items:center;gap:12px;padding:14px 18px 34px;background:linear-gradient(180deg,rgba(0,0,0,.72),transparent);pointer-events:none}
.mj-p-top > *{pointer-events:auto}
.mj-p-back{width:34px;height:34px;border-radius:50%;border:0;background:rgba(16,16,22,.62);color:#fff;display:grid;place-items:center;backdrop-filter:blur(4px);flex:none}
.mj-p-back:hover{background:rgba(255,61,127,.85)}
.mj-p-title{font-size:14px;font-weight:700;color:#fff;text-shadow:0 1px 6px rgba(0,0,0,.8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mj-p-sub{font-size:12.5px;color:#cfd3df;text-shadow:0 1px 6px rgba(0,0,0,.8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mj-p-badge{margin-left:auto;flex:none;padding:2px 9px;border-radius:999px;font-size:11.5px;font-weight:600;color:#d6e2ff;background:rgba(20,30,60,.65);border:1px solid rgba(138,180,255,.35);backdrop-filter:blur(4px);white-space:nowrap}
.mj-p-badge.warn{color:#ffd9a6;border-color:rgba(255,170,60,.4);background:rgba(60,36,10,.65)}
.mj-p-bottom{position:absolute;z-index:5;left:0;right:0;bottom:0;padding:44px 18px 12px;background:linear-gradient(0deg,rgba(0,0,0,.86) 10%,rgba(0,0,0,.5) 55%,transparent);display:flex;flex-direction:column;gap:8px}
.mj-p-bar{position:relative;height:16px;display:flex;align-items:center;cursor:pointer}
.mj-p-bar .track{position:absolute;left:0;right:0;height:4px;border-radius:4px;background:rgba(255,255,255,.24);overflow:hidden}
.mj-p-bar .fill{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#ff6b98,#ff3d7f);border-radius:4px}
.mj-p-bar .knob{position:absolute;top:50%;width:12px;height:12px;border-radius:50%;background:#fff;transform:translate(-50%,-50%);box-shadow:0 0 0 4px rgba(255,61,127,.35)}
.mj-p-ctl{display:flex;align-items:center;gap:6px;min-width:0}
.mj-p-btn{width:34px;height:34px;border-radius:9px;border:0;background:transparent;color:#fff;display:grid;place-items:center;flex:none}
.mj-p-btn:hover{background:rgba(255,255,255,.14)}
.mj-p-btn.main{width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,#ff6b98,#ff3d7f)}
.mj-p-btn:disabled{opacity:.35;cursor:not-allowed}
.mj-p-time{font-size:12.5px;color:#e3e6ee;font-variant-numeric:tabular-nums;white-space:nowrap;padding:0 4px;font-family:var(--mj-mono)}
.mj-p-spacer{flex:1}
.mj-p-mini{appearance:none;border:0;background:rgba(255,255,255,.1);color:#fff;font-size:12px;font-weight:600;padding:4px 8px;border-radius:7px;white-space:nowrap}
.mj-p-mini:hover{background:rgba(255,255,255,.18)}
.mj-p-mini.on{background:rgba(255,61,127,.34);color:#fff}
.mj-submenu{position:absolute;right:16px;bottom:112px;z-index:9;min-width:200px;max-width:280px;max-height:280px;overflow-y:auto;padding:6px;border-radius:12px;background:var(--mj-card);border:1px solid var(--mj-line2);box-shadow:0 18px 40px -12px rgba(0,0,0,.45);display:flex;flex-direction:column;gap:2px}
.mj-submenu-h{padding:6px 8px 4px;font-size:12px;color:var(--mj-dim);letter-spacing:.04em}
.mj-submenu button{display:flex;align-items:center;gap:8px;width:100%;padding:7px 9px;border:0;border-radius:8px;background:transparent;color:var(--mj-text);font-size:12.5px;text-align:left}
.mj-submenu button:hover{background:var(--mj-fill2)}
.mj-submenu button.on{background:var(--mj-pink-soft);color:var(--mj-text);font-weight:600}
.mj-submenu button small{color:var(--mj-dim);font-size:12px;margin-left:auto}
.mj-submenu button .chk{color:var(--mj-pink);font-size:12px;margin-left:6px;flex:none}
.mj-submenu .empty{padding:8px 9px;font-size:12px;color:var(--mj-dim);line-height:1.5}
.mj-vol{width:72px;accent-color:#ff6b98;height:4px}
.mj-p-side{width:304px;flex:none;background:var(--mj-card);border-left:1px solid var(--mj-line);display:flex;flex-direction:column;min-height:0}
.mj-p-side-h{padding:14px 16px 10px;display:flex;align-items:center;gap:8px;border-bottom:1px solid var(--mj-line);flex:none;flex-wrap:wrap}
.mj-p-side-h b{font-size:14px}
.mj-p-side-h small{color:var(--mj-dim);font-size:12px}
.mj-p-side-h .mj-auto{margin-left:auto;display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--mj-muted)}
.mj-p-list{flex:1;min-height:0;overflow-y:auto;padding:8px 8px 14px}
.mj-p-ep{display:flex;align-items:center;gap:10px;padding:8px 9px;border-radius:10px;cursor:pointer;min-width:0}
.mj-p-ep:hover{background:var(--mj-fill2)}
.mj-p-ep.on{background:rgba(255,61,127,.14)}
.mj-p-ep .n{width:22px;flex:none;text-align:center;font-family:var(--mj-mono);font-size:12px;color:var(--mj-dim)}
.mj-p-ep.on .n{color:var(--mj-pink)}
.mj-p-ep .t{flex:1;min-width:0;font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mj-p-ep .d{font-size:11.5px;color:var(--mj-dim);font-family:var(--mj-mono);flex:none}
.mj-p-info{padding:12px 16px;border-top:1px solid var(--mj-line);font-size:12px;color:var(--mj-dim);line-height:1.65;flex:none;max-height:150px;overflow-y:auto}
.mj-p-overlay{position:absolute;inset:0;z-index:4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:30px;background:rgba(4,4,8,.6);color:#fff}
.mj-p-overlay .t{font-size:17px;font-weight:700}
.mj-p-overlay .s{font-size:13px;color:#cfd3df;max-width:480px;line-height:1.7}
.mj-spin{width:26px;height:26px;border-radius:50%;border:3px solid rgba(255,255,255,.2);border-top-color:#ff6b98;animation:mj-rot .8s linear infinite}
@keyframes mj-rot{to{transform:rotate(360deg)}}

/* 浏览文件夹 */
.mj-crumbs{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--mj-muted);word-break:break-all;font-family:var(--mj-mono)}
.mj-blist{border:1px solid var(--mj-line);border-radius:12px;max-height:320px;overflow-y:auto;background:var(--mj-card)}
.mj-brow{display:flex;align-items:center;gap:9px;width:100%;text-align:left;padding:8px 12px;border:0;background:transparent;color:var(--mj-text);font-size:13px;min-width:0}
.mj-brow:hover{background:var(--mj-fill2)}
.mj-brow.sel{background:rgba(255,61,127,.16)}
.mj-brow .nm{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mj-brow .sz{color:var(--mj-dim);font-size:12px;flex:none}
.mj-brow .mj-ic{color:var(--mj-dim)}
.mj-brow.dir .mj-ic{color:var(--mj-gold)}
.mj-toast{position:absolute;z-index:90;left:50%;bottom:26px;transform:translateX(-50%);padding:9px 18px;border-radius:999px;background:var(--mj-card);border:1px solid var(--mj-line2);color:var(--mj-text);font-size:13px;box-shadow:0 14px 34px -12px rgba(0,0,0,.45);max-width:80%;text-align:center}
.mj-toast.err{border-color:color-mix(in srgb,var(--mj-red) 50%,transparent);color:var(--mj-red)}
.mj-toast.ok{border-color:color-mix(in srgb,var(--mj-green) 45%,transparent);color:var(--mj-green)}
.mj-boot{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:var(--mj-muted)}
.mj-boot .mark{width:46px;height:46px;border-radius:13px;background:linear-gradient(135deg,#ff6b98,#ff3d7f);display:grid;place-items:center;font-weight:800;color:#fff;font-size:21px;box-shadow:0 10px 26px -8px rgba(255,61,127,.7)}
.mj-spacer{height:6px}

/* 影视配置（TVBox 风格）：资源站 → 片单 → 详情选集 */
.mj-tv-chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}
.mj-tv-chip{padding:6px 12px;border-radius:999px;border:1px solid var(--mj-line);background:var(--mj-fill);color:var(--mj-text);font-size:13px;line-height:1.4;white-space:nowrap}
.mj-tv-chip:hover{border-color:rgba(255,107,152,.4)}
.mj-tv-chip.on{background:var(--mj-pink-soft);border-color:color-mix(in srgb,var(--mj-pink) 55%,transparent);color:var(--mj-text);font-weight:600}
.mj-tv-search{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:14px}
.mj-tv-search .mj-input{width:260px;max-width:100%}
.mj-tv-pager{display:flex;align-items:center;justify-content:center;gap:12px;margin-top:20px;color:var(--mj-muted);font-size:13px}
.mj-tv-detail{display:flex;gap:22px;align-items:flex-start;flex-wrap:wrap}
.mj-tv-poster{width:180px;flex:none;aspect-ratio:2/3;border-radius:12px;overflow:hidden;background:var(--mj-fill);border:1px solid var(--mj-line);display:grid;place-items:center;color:var(--mj-muted);font-size:34px;font-weight:800}
.mj-tv-poster img{width:100%;height:100%;object-fit:cover;display:block}
.mj-tv-info{flex:1;min-width:260px;display:flex;flex-direction:column;gap:10px}
.mj-tv-info h2{font-size:24px;font-weight:800;margin:0;line-height:1.3}
.mj-tv-meta{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.mj-tv-overview{font-size:13.5px;line-height:1.8;color:var(--mj-muted);white-space:pre-line;margin:0;max-height:180px;overflow-y:auto}
.mj-tv-eps{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px;margin-top:10px}
.mj-tv-ep{padding:8px 10px;border-radius:9px;border:1px solid var(--mj-line);background:var(--mj-fill);color:var(--mj-text);font-size:13px;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.mj-tv-ep:hover{border-color:rgba(255,107,152,.5);background:rgba(255,61,127,.1)}
.mj-tv-ep.on{border-color:rgba(255,107,152,.6);background:rgba(255,61,127,.16);font-weight:600}
.mj-tv-site .reason{font-size:12px;color:var(--mj-dim);margin-top:3px;line-height:1.55}
.mj-tv-site .reason.fail{color:var(--mj-red)}
.mj-tv-site .nm{flex-wrap:wrap}
@media (max-width:1080px){.mj-catlist{width:148px}.mj-p-side{width:260px}.mj-detail{flex-wrap:wrap}.mj-poster{width:170px}}
@media (max-width:860px){.mj-brand-sub{display:none}.mj-search{width:130px}.mj-lib{flex-direction:column}.mj-catlist{width:100%;flex-direction:row;flex-wrap:wrap}.mj-cat-item{flex:none}.mj-player{flex-direction:column}.mj-p-side{width:100%;height:38%;border-left:0;border-top:1px solid var(--mj-line)}.mj-welcome .steps{grid-template-columns:1fr}}
`

    // ---------------- 小工具 ----------------
    const ICONS = {
      home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
      film: 'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4',
      globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18',
      gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
      search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.5 16.5 21 21',
      upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
      play: 'M7 4.5v15l13-7.5z',
      pause: 'M7 4h3.5v16H7zM13.5 4H17v16h-3.5z',
      next: 'M5 4.5v15l10-7.5zM17.5 4.5h2.5v15h-2.5z',
      back: 'M15 5l-7 7 7 7',
      close: 'M6 6l12 12M18 6L6 18',
      plus: 'M12 5v14M5 12h14',
      pencil: 'M4 20h4L20 8l-4-4L4 16z',
      trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
      folder: 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
      refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
      link: 'M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1',
      cloud: 'M7 18h10a4 4 0 0 0 .8-7.9A6 6 0 0 0 6.2 9.5 4.5 4.5 0 0 0 7 18z',
      volume: 'M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
      mute: 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6',
      full: 'M8 3H4a1 1 0 0 0-1 1v4M16 3h4a1 1 0 0 1 1 1v4M16 21h4a1 1 0 0 0 1-1v-4M8 21H4a1 1 0 0 1-1-1v-4',
      check: 'M4 12l5 5L20 6',
      info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5h.01',
      warn: 'M12 3 2.5 20h19zM12 10v4M12 17h.01',
      clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
      star: 'M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z',
      tv: 'M4 5h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 21h8M12 18v3',
      edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z',
      download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
      more: 'M5 12h.01M12 12h.01M19 12h.01',
      move: 'M5 12h14M13 6l6 6-6 6',
    }
    function Ic({ name, size = 16, fill = false, style }) {
      const d = ICONS[name] || ICONS.info
      return h('svg', {
        className: 'mj-ic', width: size, height: size, viewBox: '0 0 24 24', style,
        fill: fill ? 'currentColor' : 'none', stroke: fill ? 'none' : 'currentColor',
        strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
      }, h('path', { d }))
    }

    const VIDEO_EXT_RE = /\.(mp4|m4v|mkv|webm|mov|avi|flv|wmv|ts|m2ts|mts|mpg|mpeg|ogv|3gp|rm|rmvb|asf|vob)$/i

    function fmtSize(n) {
      if (!n && n !== 0) return ''
      if (n >= 1073741824) return (n / 1073741824).toFixed(n >= 10737418240 ? 1 : 2) + ' GB'
      if (n >= 1048576) return Math.round(n / 1048576) + ' MB'
      if (n >= 1024) return Math.round(n / 1024) + ' KB'
      return n + ' B'
    }
    function fmtClock(sec) {
      sec = Math.max(0, Math.floor(Number(sec) || 0))
      const hh = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60), ss = sec % 60
      const p = (x) => String(x).padStart(2, '0')
      return hh > 0 ? hh + ':' + p(mm) + ':' + p(ss) : p(mm) + ':' + p(ss)
    }
    function fmtTotalMin(sec) {
      const m = Math.round((Number(sec) || 0) / 60)
      if (m >= 60) { const hh = Math.floor(m / 60), r = m % 60; return r ? hh + ' 小时 ' + r + ' 分钟' : hh + ' 小时' }
      return m + ' 分钟'
    }
    function epLabel(ep, idx) {
      if (ep.season && ep.episode) return '第 ' + ep.episode + ' 集'
      if (ep.episode) return '第 ' + ep.episode + ' 集'
      return '第 ' + (idx + 1) + ' 集'
    }
    function epCodecLine(ep) {
      const bits = [ep.ext ? ep.ext.replace('.', '').toUpperCase() : '', ep.size ? fmtSize(ep.size) : '', ep.vcodec || '', ep.acodec || ''].filter(Boolean)
      if (ep.width && ep.height) bits.push(ep.width + '×' + ep.height)
      return bits.join(' · ')
    }
    function workGenres(w) {
      const g = Array.isArray(w.genres) ? w.genres : (typeof w.genres === 'string' ? w.genres.split(/[\/、,，]/).map((s) => s.trim()).filter(Boolean) : [])
      return g
    }
    function pg(progress, key) {
      const r = progress && progress[key]
      if (!r || !r.duration) return null
      const p = Math.max(0, Math.min(1, (r.position || 0) / r.duration))
      return Object.assign({}, r, { pct: p, remaining: Math.max(0, r.duration - (r.position || 0)) })
    }
    function workProgress(progress, work) {
      let best = null
      for (let i = 0; i < work.episodes.length; i++) {
        const ep = work.episodes[i]
        const r = pg(progress, ep.relPath)
        if (r && (!best || (r.updatedAt || 0) > (best.r.updatedAt || 0))) best = { r, ep, i }
      }
      return best
    }
    function artStyle(url) {
      return url ? { backgroundImage: 'url("' + String(url).replace(/"/g, '%22') + '")' } : null
    }
    function Cover({ src, title, chip, chipCls, dur, showPlay, onPlay }) {
      return h('div', { className: 'mj-cover' },
        src ? h('img', { src, alt: '', loading: 'lazy', draggable: false }) : h('div', { className: 'mj-cover-fallback', 'aria-hidden': 'true' }, String(title || '幕').slice(0, 1)),
        chip ? h('span', { className: 'mj-chip ' + (chipCls || '') }, chip) : null,
        dur ? h('span', { className: 'mj-cov-dur' }, dur) : null,
        showPlay ? h('button', { type: 'button', className: 'mj-cov-play', title: '播放', onClick: (e) => { e.stopPropagation(); onPlay && onPlay() } }, h(Ic, { name: 'play', size: 19, fill: true })) : null
      )
    }
    function Toggle({ on, onChange, disabled, sm, title }) {
      return h('button', { type: 'button', className: 'mj-tg' + (on ? ' on' : '') + (sm ? ' sm' : ''), role: 'switch', 'aria-checked': Boolean(on), 'aria-label': title || '开关', disabled: Boolean(disabled), onClick: (e) => { if (onChange) onChange(!on, e) } })
    }
    function Modal({ title, sub, icon, iconCls, onClose, children, foot, size }) {
      return h('div', { className: 'mj-ov', onMouseDown: (e) => { if (e.target === e.currentTarget && onClose) onClose() } },
        h('div', { className: 'mj-modal ' + (size || ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
          h('div', { className: 'mj-m-head' },
            icon ? h('div', { className: 'mj-m-ico ' + (iconCls || '') }, h(Ic, { name: icon, size: 19 })) : null,
            h('div', { className: 'mj-grow' }, h('h3', { className: 'mj-m-title' }, title), sub ? h('p', { className: 'mj-m-sub' }, sub) : null),
            onClose ? h('button', { type: 'button', className: 'mj-m-close', 'aria-label': '关闭', onClick: onClose }, h(Ic, { name: 'close', size: 16 })) : null
          ),
          h('div', { className: 'mj-m-body' }, children),
          foot ? h('div', { className: 'mj-m-foot' }, foot) : null
        )
      )
    }
    function Toast({ toast }) {
      if (!toast) return null
      return h('div', { className: 'mj-toast ' + (toast.kind || ''), role: 'status' }, toast.msg)
    }
    // HLS 播放库（hls.js）按需从宿主同源路由加载，不依赖外网 CDN
    let hlsLoader = null
    function loadHlsLib() {
      if (typeof window !== 'undefined' && window.Hls) return Promise.resolve(window.Hls)
      if (hlsLoader) return hlsLoader
      hlsLoader = new Promise((resolve, reject) => {
        const s = document.createElement('script')
        s.src = API + '/tvbox/hls.min.js'
        s.async = true
        const timer = setTimeout(() => { reject(new Error('hls.js 加载超时')) }, 12000)
        s.onload = () => { clearTimeout(timer); if (window.Hls) resolve(window.Hls); else reject(new Error('hls.js 没有就绪')) }
        s.onerror = () => { clearTimeout(timer); reject(new Error('hls.js 加载失败')) }
        document.head.appendChild(s)
      }).catch((e) => { hlsLoader = null; throw e })
      return hlsLoader
    }
    function makeStreamUrl(ep, mode, startSec) {
      if (!ep) return ''
      if (ep.stream) {
        if (ep.stream.kind === 'dav') return API + '/dav/stream?source=' + encodeURIComponent(ep.stream.sourceId) + '&path=' + encodeURIComponent(ep.stream.path) + '&mode=' + mode + (startSec > 0 ? '&start=' + Math.floor(startSec) : '')
        if (ep.stream.kind === 'hls' || ep.stream.kind === 'http') {
          const base = API + '/tvbox/' + (ep.stream.kind === 'hls' ? 'hls' : 'stream') + '?source=' + encodeURIComponent(ep.stream.sourceId) + '&url=' + encodeURIComponent(ep.stream.url)
          if (mode === 'remux' || mode === 'transcode') return base + '&mode=' + mode + (startSec > 0 ? '&start=' + Math.floor(startSec) : '')
          return base
        }
        return ep.stream.url
      }
      return API + '/stream?path=' + encodeURIComponent(ep.relPath) + '&mode=' + mode + (startSec > 0 ? '&start=' + Math.floor(startSec) : '')
    }
    function makeSubtitleUrl(ep, track) {
      if (!ep || !ep.relPath || !track || ep.stream) return ''
      const base = API + '/subtitle?rel=' + encodeURIComponent(ep.relPath)
      if (track.kind === 'external') return base + '&ext=' + encodeURIComponent(track.name)
      if (track.kind === 'embedded') return base + '&index=' + encodeURIComponent(track.index)
      return ''
    }
    function pickDefaultSubtitle(tracks, auto) {
      const list = Array.isArray(tracks) ? tracks : []
      if (!auto || list.length === 0) return 'off'
      const zh = list.find((t) => t.language === 'zh') || list.find((t) => /中文|简体|繁体|中字|双语|中英|Chinese/i.test(String(t.label || '')))
      if (zh) return zh.id
      const first = list.find((t) => t.kind === 'external') || list.find((t) => t.kind === 'embedded') || list[0]
      return first ? first.id : 'off'
    }

    // ---------------- 首页 ----------------
    function WorkCard({ work, snap, onOpen, onPlay, showProgress }) {
      const progress = snap.records.progress
      const wp = showProgress ? workProgress(progress, work) : null
      const dur = work.series ? work.episodes.length + ' 集' : (work.episodes[0] && work.episodes[0].duration ? fmtTotalMin(work.episodes[0].duration) : '')
      const sub = []
      if (work.year) sub.push(String(work.year))
      const gs = workGenres(work)
      if (gs.length) sub.push(gs.slice(0, 2).join(' / '))
      return h('div', { className: 'mj-card', role: 'button', tabIndex: 0, onClick: () => onOpen(work), onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(work) } } },
        h('div', { style: { position: 'relative' } },
          h(Cover, {
            src: work.cover, title: work.title, chip: work.category, chipCls: '', dur, showPlay: true,
            onPlay: () => onPlay(work, wp ? wp.ep.relPath : (work.episodes[0] && work.episodes[0].relPath)),
          }),
          wp ? h('div', { className: 'mj-progress', style: { position: 'absolute' } }, h('i', { style: { width: Math.round(wp.r.pct * 100) + '%' } })) : null
        ),
        h('p', { className: 'mj-tit', title: work.title }, work.title),
        showProgress && wp
          ? h('p', { className: 'mj-sub' }, h('span', { className: 'mj-trunc' }, epLabel(wp.ep, wp.i) + (wp.ep.title ? ' · ' + wp.ep.title : '') + ' · 已看 ' + Math.round(wp.r.pct * 100) + '%'))
          : h('p', { className: 'mj-sub' }, h('span', { className: 'mj-trunc' }, sub.join(' · ') || work.category), work.rating ? h('b', { className: 'r' }, String(work.rating)) : null)
      )
    }

    function HomeView({ snap, onOpenWork, onOpenLibrary, onPlayWork, playRemote, onResumeRemote, openImport, openAddCat, openWelcome, goNetwork, openSource }) {
      const lib = snap.library
      const works = lib.works
      const progress = snap.records.progress
      if (!snap.config.libraryPath) {
        return h('div', { className: 'mj-page' }, h(WelcomeView, { snap, onDone: () => { }, onOpenSettings: openWelcome }))
      }
      // 精选：评分最高且有封面的，其次第一部多集作品
      const featured = [...works].filter((w) => w.cover).sort((a, b) => (b.rating || 0) - (a.rating || 0))[0] || works[0] || null
      const resume = []
      for (const w of works) {
        const wp = workProgress(progress, w)
        if (wp) resume.push({ kind: 'work', w, wp, at: wp.r.updatedAt || 0 })
      }
      for (const [key, r] of Object.entries(progress)) {
        if (!(key.startsWith('dav:') || key.startsWith('http:') || key.startsWith('tvbox:')) || !r.stream || !r.duration) continue
        resume.push({ kind: 'remote', key, r, at: r.updatedAt || 0 })
      }
      resume.sort((a, b) => b.at - a.at)
      const recent = [...works].sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0))
      const sources = (snap.config.sources || []).filter((s) => s.enabled)

      const resumeCard = (it) => {
        if (it.kind === 'work') {
          const w = it.w, wp = it.wp
          const dur = wp.r.duration ? fmtClock(wp.r.duration) : ''
          return h('div', { key: 'w:' + w.id, className: 'mj-card', role: 'button', tabIndex: 0, onClick: () => onPlayWork(w, wp.ep.relPath, wp.r.position) },
            h('div', { style: { position: 'relative' } },
              h(Cover, { src: w.cover, title: w.title, chip: w.category, dur }),
              h('div', { style: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '3px', background: 'rgba(255,255,255,.12)' } }, h('i', { style: { display: 'block', height: '100%', width: Math.round(wp.r.pct * 100) + '%', background: 'linear-gradient(90deg,#ff6b98,#ff3d7f)' } }))
            ),
            h('p', { className: 'mj-tit' }, w.title),
            h('p', { className: 'mj-sub' }, h('span', { className: 'mj-trunc' }, epLabel(wp.ep, wp.i) + (wp.ep.title ? ' · ' + wp.ep.title : '') + ' · 已看 ' + Math.round(wp.r.pct * 100) + '%'))
          )
        }
        const r = it.r
        const pct = Math.round(Math.min(1, r.position / r.duration) * 100)
        return h('div', { key: 'r:' + it.key, className: 'mj-card', role: 'button', tabIndex: 0, onClick: () => onResumeRemote(it.key, r) },
          h('div', { style: { position: 'relative' } },
            h(Cover, { src: '', title: r.title || '网络源', chip: '网络源', chipCls: 'blue', dur: fmtClock(r.duration) }),
            h('div', { style: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '3px', background: 'rgba(255,255,255,.12)' } }, h('i', { style: { display: 'block', height: '100%', width: pct + '%', background: 'linear-gradient(90deg,#ff6b98,#ff3d7f)' } }))
          ),
          h('p', { className: 'mj-tit' }, r.title || '网络源'),
          h('p', { className: 'mj-sub' }, h('span', { className: 'mj-trunc' }, '已看 ' + pct + '% · 剩 ' + fmtTotalMin(r.duration - r.position)))
        )
      }

      return h('div', { className: 'mj-page mj-home' },
        featured ? h('section', { className: 'mj-hero' },
          featured.cover ? h('div', { className: 'mj-hero-bg', style: artStyle(featured.cover) }) : null,
          h('div', { className: 'mj-hero-in' },
            h('span', { className: 'mj-hero-tag' }, h(Ic, { name: 'star', size: 12, fill: true }), featured.rating ? '本周精选 · ' + featured.category : '片库精选 · ' + featured.category),
            h('h2', { className: 'mj-hero-title' }, featured.title),
            h('div', { className: 'mj-hero-meta' },
              featured.rating ? h('b', null, featured.rating + ' 分') : null,
              featured.year ? h('span', null, String(featured.year)) : null,
              featured.region ? h('span', null, featured.region) : null,
              workGenres(featured).length ? h('span', null, workGenres(featured).join(' / ')) : null,
              h('span', null, featured.series ? '全 ' + featured.episodes.length + ' 集' : (featured.episodes[0] && featured.episodes[0].duration ? fmtTotalMin(featured.episodes[0].duration) : '单部'))
            ),
            featured.overview ? h('p', { className: 'mj-hero-desc' }, featured.overview) : null,
            h('div', { className: 'mj-hero-actions' },
              h('button', { type: 'button', className: 'mj-btn mj-btn-pink', onClick: () => onPlayWork(featured) }, h(Ic, { name: 'play', size: 14, fill: true }), '立即播放'),
              h('button', { type: 'button', className: 'mj-btn', onClick: () => onOpenWork(featured) }, h(Ic, { name: 'info', size: 14 }), '查看详情')
            )
          )
        ) : h('div', { className: 'mj-empty' },
          h('div', { className: 'big' }, '视频库还是空的'),
          h('div', { className: 'sm' }, '五个内置分类已经建好了，就等第一部片子入场。可以导入电脑里的视频/文件夹，或者去「网络源」填一个视频地址。'),
          h('div', { className: 'mj-row', style: { justifyContent: 'center' } },
            h('button', { type: 'button', className: 'mj-btn mj-btn-pink', onClick: openImport }, h(Ic, { name: 'upload', size: 14 }), '导入 / 移动视频'),
            h('button', { type: 'button', className: 'mj-btn', onClick: goNetwork }, h(Ic, { name: 'globe', size: 14 }), '配置网络源'),
            h('button', { type: 'button', className: 'mj-btn', onClick: openAddCat }, h(Ic, { name: 'plus', size: 14 }), '添加分类')
          )
        ),

        resume.length ? h('section', { className: 'mj-block' },
          h('div', { className: 'mj-sec-h' }, h('b', null, '继续观看'), h('small', null, '接着上次停下的地方')),
          h('div', { className: 'mj-grid' }, resume.slice(0, 8).map(resumeCard))
        ) : null,

        works.length ? h('section', { className: 'mj-block' },
          h('div', { className: 'mj-sec-h' }, h('b', null, '按分类逛'), h('small', null, '每个分类都是视频库下的一个文件夹'),
            h('button', { type: 'button', className: 'mj-more', onClick: onOpenLibrary }, '管理片库 ›')),
          h('div', { className: 'mj-catrow' },
            (lib.categories || []).map((c) => h('button', { key: c.name, type: 'button', className: 'mj-catpill', onClick: () => onOpenLibrary(c.name) },
              h(Ic, { name: 'folder', size: 15 }), h('span', null, c.name), h('span', { className: 'n' }, String(c.works)))),
            h('button', { type: 'button', className: 'mj-catpill add', onClick: openAddCat }, h(Ic, { name: 'plus', size: 14 }), '添加分类')
          )
        ) : null,

        works.length ? h('section', { className: 'mj-block' },
          h('div', { className: 'mj-sec-h' }, h('b', null, '最近入库'), h('small', null, '共 ' + works.length + ' 部作品 · ' + lib.stats.videos + ' 个视频文件'),
            h('button', { type: 'button', className: 'mj-more', onClick: () => onOpenLibrary('') }, '全部 ›')),
          h('div', { className: 'mj-grid' }, recent.slice(0, 12).map((w) => h(WorkCard, { key: w.id, work: w, snap, onOpen: onOpenWork, onPlay: onPlayWork })))
        ) : null,

        sources.length ? h('section', { className: 'mj-block' },
          h('div', { className: 'mj-sec-h' }, h('b', null, '网络源'), h('small', null, '不占本地空间，按你填的地址在线播放'),
            h('button', { type: 'button', className: 'mj-more', onClick: goNetwork }, '管理 ›')),
          h('div', { className: 'mj-netrow' }, sources.slice(0, 4).map((s) => h('div', { key: s.id, className: 'mj-netcard', role: 'button', tabIndex: 0, onClick: () => openSource(s), onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSource(s) } } },
            h('div', { className: 'mj-nc-ico' }, h(Ic, { name: s.kind === 'webdav' ? 'cloud' : s.kind === 'tvbox' ? 'globe' : 'link', size: 18 })),
            h('div', { className: 'tx' }, h('b', null, s.name), h('small', null, (s.kind === 'tvbox' ? '影视配置 · 进入资源站' : s.kind === 'webdav' ? 'WebDAV 目录 · 进入浏览' : s.kind === 'hls' ? 'HLS 流 · 点击播放' : '直链视频 · 点击播放'))),
            h('span', { className: 'go' }, h(Ic, { name: 'move', size: 16 }))
          )))
        ) : null
      )
    }

    function WelcomeView({ snap, saving, error, onChoose }) {
      const [path, setPath] = useState(snap.config.libraryPath || snap.defaultLibraryPath || '')
      return h('div', { className: 'mj-welcome' },
        h('h2', null, '先把视频库安顿下来'),
        h('p', null, '选一个文件夹当视频库。首次设置后会在这里创建 5 个内置分类的空文件夹（电视剧、动漫、电影、纪录片、综艺），之后可改名、可删除；文件夹里原有的其他内容不会被自动收录或改动。'),
        h('div', { className: 'steps' },
          h('div', { className: 'step' }, h('b', null, '① 定个位置'), h('span', null, '本地磁盘任意文件夹，建议单独建一个')),
          h('div', { className: 'step' }, h('b', null, '② 添加分类'), h('span', null, '每个分类就是视频库下的一个文件夹')),
          h('div', { className: 'step' }, h('b', null, '③ 收片入库'), h('span', null, '电影单放一个文件夹，系列放同一文件夹顺序播放'))
        ),
        h('div', { className: 'mj-field' },
          h('label', { className: 'mj-label' }, '视频库路径'),
          h('div', { className: 'mj-inline-form' },
            h('input', { className: 'mj-input', value: path, onChange: (e) => setPath(e.target.value), placeholder: '例如 D:\\Media\\幕间\\视频库', 'aria-label': '视频库路径', onKeyDown: (e) => { if (e.key === 'Enter' && path.trim()) onChoose(path.trim()) } }),
            h('button', { type: 'button', className: 'mj-btn mj-btn-pink', disabled: Boolean(saving), onClick: () => { if (path.trim()) onChoose(path.trim()) } }, saving ? '正在创建…' : '创建并开始')
          )
        ),
        error ? h('div', { className: 'mj-note err', style: { marginTop: 12 } }, h(Ic, { name: 'warn', size: 15 }), h('span', null, error)) : null,
        h('p', { className: 'mj-hint', style: { marginTop: 12 } }, '提示：填写的文件夹不存在时会自动创建。设置后也可以随时在「设置」里更改。')
      )
    }

    // ---------------- 片库 ----------------
    function LibraryView({ snap, filter, setFilter, search, sort, setSort, onOpenWork, onPlayWork, openImport, openAddCat, openRename, confirmDeleteCat, openCatMenu }) {
      const lib = snap.library
      const counts = {}
      for (const c of lib.categories || []) counts[c.name] = c.works
      let list = lib.works
      if (filter) list = list.filter((w) => w.category === filter)
      const q = (search || '').trim().toLowerCase()
      if (q) {
        list = list.filter((w) => (w.title || '').toLowerCase().includes(q) || w.episodes.some((e) => (e.title || '').toLowerCase().includes(q) || e.name.toLowerCase().includes(q)) || workGenres(w).join(' ').toLowerCase().includes(q))
      }
      const sorted = [...list]
      if (sort === 'name') sorted.sort((a, b) => String(a.title).localeCompare(String(b.title), 'zh-Hans-CN', { numeric: true }))
      else if (sort === 'rating') sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0))
      else if (sort === 'year') sorted.sort((a, b) => (b.year || 0) - (a.year || 0))
      else sorted.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0))

      return h('div', { className: 'mj-page' },
        h('div', { className: 'mj-pagehead' },
          h('div', null,
            h('h1', null, '片库'),
            h('p', null, '视频库 · ' + (lib.libraryPath || '未设置') + ' · ' + lib.stats.categories + ' 个分类 / ' + lib.stats.works + ' 部作品 / ' + lib.stats.videos + ' 个视频文件')
          ),
          h('div', { className: 'mj-row' },
            h('button', { type: 'button', className: 'mj-btn', onClick: openAddCat }, h(Ic, { name: 'plus', size: 14 }), '添加分类'),
            h('button', { type: 'button', className: 'mj-btn mj-btn-pink', onClick: () => openImport() }, h(Ic, { name: 'upload', size: 14 }), '导入 / 移动视频')
          )
        ),
        h('div', { className: 'mj-lib' },
          h('nav', { className: 'mj-catlist', 'aria-label': '分类' },
            h('button', { type: 'button', className: 'mj-cat-item' + (!filter ? ' on' : ''), onClick: () => setFilter('') },
              h(Ic, { name: 'home', size: 14 }), h('span', { className: 'cn' }, '全部'), h('span', { className: 'cc' }, String(lib.works.length))),
            (lib.categories || []).map((c) => h('button', { key: c.name, type: 'button', className: 'mj-cat-item' + (filter === c.name ? ' on' : ''), onClick: (e) => { if (e.target.closest && e.target.closest('.mj-cat-tools')) return; setFilter(c.name) } },
              h(Ic, { name: 'folder', size: 14 }),
              h('span', { className: 'cn', title: c.name }, c.name),
              h('span', { className: 'cc' }, String(counts[c.name] || 0)),
              h('span', { className: 'mj-cat-tools' },
                h('span', { role: 'button', tabIndex: 0, className: 'mj-icobtn', title: '重命名分类', 'aria-label': '重命名分类 ' + c.name, onClick: (e) => { e.stopPropagation(); openRename(c.name) } }, h(Ic, { name: 'pencil', size: 13 })),
                h('span', { role: 'button', tabIndex: 0, className: 'mj-icobtn danger', title: '删除分类', 'aria-label': '删除分类 ' + c.name, onClick: (e) => { e.stopPropagation(); confirmDeleteCat(c.name) } }, h(Ic, { name: 'trash', size: 13 }))
              )
            )),
            h('button', { type: 'button', className: 'mj-cat-item', onClick: openAddCat, style: { color: 'var(--mj-muted)' } },
              h(Ic, { name: 'plus', size: 14 }), h('span', { className: 'cn' }, '添加分类'))
          ),
          h('div', { className: 'mj-lib-main' },
            h('div', { className: 'mj-toolbar' },
              h('select', { className: 'mj-select', value: sort, onChange: (e) => setSort(e.target.value), 'aria-label': '排序方式' },
                h('option', { value: 'recent' }, '最近添加'),
                h('option', { value: 'name' }, '按名称'),
                h('option', { value: 'rating' }, '按评分'),
                h('option', { value: 'year' }, '按年份')
              ),
              filter ? h('button', { type: 'button', className: 'mj-btn sm ghost', onClick: () => openCatMenu(filter) }, h(Ic, { name: 'pencil', size: 13 }), '重命名「' + filter + '」') : null,
              filter ? h('button', { type: 'button', className: 'mj-btn sm ghost', onClick: () => { if (counts[filter] > 0) confirmDeleteCat(filter) } }, h(Ic, { name: 'trash', size: 13 }), '删除「' + filter + '」') : null,
              h('span', { className: 'mj-count' }, q ? '找到 ' + sorted.length + ' 部' : '共 ' + sorted.length + ' 部作品')
            ),
            sorted.length
              ? h('div', { className: 'mj-grid' }, sorted.map((w) => h(WorkCard, { key: w.id, work: w, snap, onOpen: onOpenWork, onPlay: onPlayWork })))
              : h('div', { className: 'mj-empty' },
                  h('div', { className: 'big' }, q ? '没有找到匹配的作品' : (filter ? '「' + filter + '」分类里还没有作品' : '视频库还是空的')),
                  h('div', { className: 'sm' }, q ? '换个关键词试试。' : '把电脑里的视频或装着视频的文件夹移进来；填好来源路径和分类就能入库。'),
                  h('div', { className: 'mj-row', style: { justifyContent: 'center' } },
                    h('button', { type: 'button', className: 'mj-btn mj-btn-pink', onClick: () => openImport(filter) }, h(Ic, { name: 'upload', size: 14 }), '导入 / 移动视频')
                  )
                )
          )
        )
      )
    }

    // ---------------- 详情 ----------------
    function DetailView({ snap, work, onBack, onPlay, goEditWork, goEditEp, doMoveWork, openImport, rescan, toggleAutoNext }) {
      const progress = snap.records.progress
      const latest = workProgress(progress, work)
      const firstEp = work.episodes[0]
      const resumeEp = latest ? latest.ep : firstEp
      const resumePos = latest ? latest.r.position : 0
      const gs = workGenres(work)
      const folderAbs = snap.config.libraryPath ? (snap.config.libraryPath.replace(/[\\/]+$/, '') + '\\' + work.id.split('/').join('\\')) : work.id
      return h('div', { className: 'mj-page' },
        h('button', { type: 'button', className: 'mj-btn ghost sm', onClick: onBack, style: { marginBottom: 12, paddingLeft: 2 } }, h(Ic, { name: 'back', size: 15 }), '返回片库'),
        h('div', { className: 'mj-detail' },
          h('div', { className: 'mj-poster' },
            work.cover ? h('img', { src: work.cover, alt: '', draggable: false }) : h('div', { className: 'mj-cover-fallback' }, String(work.title || '幕').slice(0, 1))
          ),
          h('div', { className: 'mj-dinfo' },
            h('h1', { className: 'mj-dtitle' }, work.title),
            h('div', { className: 'mj-dchips' },
              h('span', { className: 'mj-tag' }, work.category),
              work.kind === 'folder' ? h('span', { className: 'mj-tag blue' }, work.series ? '系列 · 全 ' + work.episodes.length + ' 集' : '单片 · 1 个视频') : h('span', { className: 'mj-tag blue' }, '单文件'),
              work.hasManual ? h('span', { className: 'mj-tag gold' }, '已手动编辑') : null,
              work.nfoFile ? h('span', { className: 'mj-tag' }, 'NFO') : null
            ),
            h('div', { className: 'mj-meta' },
              work.rating ? h('b', null, work.rating + ' 分') : null,
              work.year ? h('span', null, String(work.year)) : null,
              work.region ? h('span', null, work.region) : null,
              gs.length ? h('span', null, gs.join(' / ')) : null,
              work.series ? h('span', null, '共 ' + work.episodes.length + ' 集') : null
            ),
            h('div', { className: 'mj-dact' },
              h('button', { type: 'button', className: 'mj-btn mj-btn-pink', onClick: () => onPlay(work, resumeEp.relPath, resumePos) }, h(Ic, { name: 'play', size: 14, fill: true }), latest ? '继续播放 · ' + epLabel(resumeEp, latest.i) : (work.series ? '开始播放 · 第 1 集' : '开始播放')),
              latest ? h('button', { type: 'button', className: 'mj-btn', onClick: () => onPlay(work, firstEp.relPath, 0) }, h(Ic, { name: 'refresh', size: 14 }), '从头播放') : null,
              h('button', { type: 'button', className: 'mj-btn', onClick: () => goEditWork(work) }, h(Ic, { name: 'pencil', size: 14 }), '编辑信息'),
              h('button', { type: 'button', className: 'mj-btn', onClick: () => doMoveWork(work) }, h(Ic, { name: 'folder', size: 14 }), '移动到分类…')
            ),
            h('div', { className: 'mj-dpath' }, h(Ic, { name: 'folder', size: 14 }), h('span', null, folderAbs), h('span', { className: 'mj-dim' }, '（不会改动文件夹里的任何文件）')),
            work.overview ? h('p', { className: 'mj-desc' }, work.overview) : null,
            latest ? h('div', { className: 'mj-progbox' },
              h('div', { className: 'l' }, h('span', null, '上次看到 ', h('b', null, epLabel(latest.ep, latest.i) + (latest.ep.title ? ' · ' + latest.ep.title : ''))), h('span', { style: { textAlign: 'right' } }, fmtClock(latest.r.position) + ' / ' + fmtClock(latest.r.duration) + ' · 已看 ' + Math.round(latest.r.pct * 100) + '%')),
              h('div', { className: 'mj-pbar' }, h('i', { style: { width: Math.round(latest.r.pct * 100) + '%' } }))
            ) : null
          )
        ),
        h('section', { className: 'mj-eps' },
          h('div', { className: 'mj-sec-h' },
            h('b', null, work.series ? '剧集列表' : '视频文件'),
            h('small', null, work.series ? '同文件夹 ' + work.episodes.length + ' 个视频 · 按文件名自然排序顺序播放' : epCodecLine(firstEp)),
            h('span', { className: 'mj-auto' }, '自动连播下一集', h(Toggle, { on: Boolean(snap.config.settings.autoNext), onChange: toggleAutoNext, sm: true, title: '自动连播下一集' }))
          ),
          work.episodes.map((ep, i) => {
            const r = pg(progress, ep.relPath)
            return h('div', { key: ep.relPath, className: 'mj-ep' + (latest && latest.ep.relPath === ep.relPath ? ' on' : ''), role: 'button', tabIndex: 0, onClick: () => onPlay(work, ep.relPath, r ? r.position : 0), onKeyDown: (e) => { if (e.key === 'Enter') onPlay(work, ep.relPath, r ? r.position : 0) } },
              h('span', { className: 'mj-ep-n' }, String(i + 1).padStart(2, '0')),
              h('div', { className: 'mj-ep-thumb' }, ep.cover ? h('img', { src: ep.cover, alt: '', loading: 'lazy' }) : h('div', { className: 'mj-cover-fallback' }, String(i + 1).padStart(2, '0'))),
              h('div', { className: 'mj-ep-main' },
                h('div', { className: 'mj-ep-t' },
                  h('span', { className: 't' }, work.series ? epLabel(ep, i) + ' · ' + ep.title : ep.title),
                  ep.hasManual ? h('span', { className: 'mj-mini-tag' }, '已编辑') : null
                ),
                h('div', { className: 'mj-ep-s' }, ep.name + (ep.duration ? ' · ' + fmtClock(ep.duration) + ' · ' + epCodecLine(ep) : (ep.width ? ' · ' + epCodecLine(ep) : '')))
              ),
              r ? h('span', { className: 'mj-ep-prog' }, '已看 ' + Math.round(r.pct * 100) + '%') : null,
              ep.duration ? h('span', { className: 'mj-ep-prog', style: { color: 'var(--mj-muted)' } }, fmtClock(ep.duration)) : null,
              h('span', { className: 'mj-ep-act' },
                h('button', { type: 'button', className: 'mj-icobtn', title: '编辑这一集的信息', 'aria-label': '编辑 ' + ep.name, onClick: (e) => { e.stopPropagation(); goEditEp(work, ep) } }, h(Ic, { name: 'pencil', size: 15 })),
                h('button', { type: 'button', className: 'mj-icobtn', title: '播放', 'aria-label': '播放 ' + ep.name, onClick: (e) => { e.stopPropagation(); onPlay(work, ep.relPath, r ? r.position : 0) } }, h(Ic, { name: 'play', size: 15, fill: true }))
              )
            )
          })
        )
      )
    }

    // ---------------- 播放器 ----------------
    function PlayerView({ snap, session, onExit, playEp, saveProgress, clearProgress, toggleAutoNext, postAction }) {
      const videoRef = useRef(null)
      const stageRef = useRef(null)
      const [mode, setMode] = useState('auto')
      const [modeBeforeFault, setModeBeforeFault] = useState('auto')
      const [playing, setPlaying] = useState(false)
      const [waiting, setWaiting] = useState(true)
      const [time, setTime] = useState(0)
      const [dur, setDur] = useState(0)
      const [err, setErr] = useState('')
      const [muted, setMuted] = useState(false)
      const [volume, setVolume] = useState(typeof snap.config.settings.defaultVolume === 'number' ? snap.config.settings.defaultVolume : 1)
      const [rate, setRate] = useState(1)
      const [offset, setOffset] = useState(0)
      const [ended, setEnded] = useState(false)
      const [fallbackTried, setFallbackTried] = useState(false)
      const [subId, setSubId] = useState('off')
      const [subOpen, setSubOpen] = useState(false)
      const [hlsSubs, setHlsSubs] = useState([])
      const [subMsg, setSubMsg] = useState('')
      const saveRef = useRef({ last: 0, key: '', pos: 0, dur: 0 })
      const hlsStartRef = useRef(null)
      const hlsRef = useRef(null)
      const subIdRef = useRef('off')
      const subUserPickedRef = useRef(false)
      const subSettings = snap.config.settings || {}
      const work = session.work
      const ep = session.ep
      const idx = session.idx
      const ffmpegOk = snap.ffmpeg.installed
      const isRemote = Boolean(ep.stream)
      const streamInfo = ep.stream ? ep.stream : null

      // 当前实际播放模式
      const effectiveMode = (() => {
        if (isRemote) return mode === 'remux' || mode === 'transcode' ? mode : 'raw'
        if (mode !== 'auto') return mode
        const ext = (ep.ext || '').replace('.', '').toLowerCase()
        const v = (ep.vcodec || '').toLowerCase()
        const a = (ep.acodec || '').toLowerCase()
        const safeV = !v || /^(h264|hevc|vp8|vp9|av1)$/.test(v)
        const safeA = !a || /^(aac|mp3|opus|vorbis)$/.test(a)
        const containerOk = ['mp4', 'm4v', 'webm', 'mov', 'ogv', 'ogg'].includes(ext)
        if (containerOk && safeV && safeA && v !== 'hevc') return 'raw'
        if (ext === 'webm' && /^(vp8|vp9|av1)$/.test(v)) return 'raw'
        if (!ffmpegOk) return 'raw' // 没 ffmpeg 只能先试原始
        return /^(h264|hevc)$/.test(v) && /^(aac|mp3)$/.test(a) ? 'remux' : 'transcode'
      })()
      const usesOffset = effectiveMode !== 'raw'
      const src = makeStreamUrl(ep, effectiveMode, session.startAt || 0)
      // HLS（.m3u8）：auto/raw 走 hls.js 自适应；手动切到 remux/transcode 走 ffmpeg
      const isHlsStream = Boolean(isRemote && streamInfo && streamInfo.kind === 'hls')
      const useHlsJs = isHlsStream && effectiveMode === 'raw'
      const nextEp = work.episodes && idx + 1 < work.episodes.length ? work.episodes[idx + 1] : null
      const epSubs = (ep && Array.isArray(ep.subtitles)) ? ep.subtitles : []
      const subTracks = epSubs.concat(useHlsJs ? hlsSubs : [])
      const totalTime = usesOffset ? offset + time : time
      const totalDur = usesOffset ? (dur ? offset + dur : (ep.duration || 0)) : (dur || ep.duration || 0)

      // 保存进度
      const persist = useCallback((force, posVal, durVal, endedFlag) => {
        if (isRemote && !streamInfo) { /* 直链也可保存 */ }
        const key = session.key
        const pos = posVal != null ? posVal : saveRef.current.pos
        const d = durVal != null ? durVal : saveRef.current.dur
        if (!d || !isFinite(d)) return
        const now = Date.now()
        if (!force && now - saveRef.current.last < 5000) return
        saveRef.current.last = now
        const extra = isRemote ? { title: session.title, stream: streamInfo } : null
        saveProgress(key, pos, d, extra, endedFlag)
      }, [session.key, session.title, isRemote, streamInfo, saveProgress])

      // 换集 / 换来源：重置状态
      useEffect(() => {
        setErr(''); setEnded(false); setFallbackTried(false); setWaiting(true)
        hlsStartRef.current = null
        setSubOpen(false); setSubMsg(''); setHlsSubs([])
        subUserPickedRef.current = false
        const def = pickDefaultSubtitle(Array.isArray(ep.subtitles) ? ep.subtitles : [], snap.config.settings.subtitleAuto !== false)
        subIdRef.current = def
        setSubId(def)
        setTime(0); setDur(ep.duration || 0)
        setOffset(usesOffset ? (session.startAt || 0) : 0)
        saveRef.current.last = 0
        setModeBeforeFault('auto')
        // 初始模式：auto（若 localStorage 记住了强制模式可用）
        try {
          const saved = window.localStorage.getItem('mujian.player.mode')
          if (saved && (saved === 'auto' || (ffmpegOk && (saved === 'remux' || saved === 'transcode')))) setMode(saved)
          else setMode('auto')
        } catch { setMode('auto') }
      }, [session.key])

      useEffect(() => { subIdRef.current = subId }, [subId])

      // 视频事件绑定
      useEffect(() => {
        const v = videoRef.current
        if (!v) return
        const onMeta = () => {
          const d = v.duration
          setDur(isFinite(d) ? d : (ep.duration || 0))
          if (usesOffset) {
            // 分片流从 offset 开始，播放器内 currentTime 是相对值
            const start = session.startAt || 0
            if (start > 0 && v.currentTime < 0.5) { /* 已由 &start 偏移 */ }
          } else if (session.startAt > 1 && Math.abs(v.currentTime - session.startAt) > 2) {
            try { v.currentTime = session.startAt } catch { /* ignore */ }
          }
          setWaiting(false)
        }
        const onTime = () => {
          setTime(v.currentTime)
          setWaiting(false)
          const abs = usesOffset ? offset + v.currentTime : v.currentTime
          const d = usesOffset ? offset + (isFinite(v.duration) ? v.duration : 0) : v.duration
          saveRef.current.pos = abs
          saveRef.current.dur = d
          persist(false, abs, d)
        }
        const onPlayEv = () => setPlaying(true)
        const onPauseEv = () => {
          setPlaying(false)
          const abs = usesOffset ? offset + v.currentTime : v.currentTime
          const d = usesOffset ? offset + (isFinite(v.duration) ? v.duration : 0) : v.duration
          persist(true, abs, d)
        }
        const onEnded = () => {
          setPlaying(false); setEnded(true)
          clearProgress(session.key)
          if (nextEp && snap.config.settings.autoNext) {
            playEp(work, idx + 1, 0)
          }
        }
        const onErr = () => {
          if (useHlsJs) return // HLS 的错误交给 hls.js 处理（会转 ffmpeg 重封装）
          setWaiting(false)
          // 自动降级：raw → remux → transcode
          const chain = isRemote ? (ffmpegOk ? ['raw', 'remux', 'transcode'] : ['raw']) : ['auto', 'remux', 'transcode']
          const cur = mode
          const i = chain.indexOf(cur)
          if (i >= 0 && i < chain.length - 1) {
            const next = chain[i + 1]
            // 跳过没装 ffmpeg 的转码
            if (!ffmpegOk && next !== 'raw') { setErr('这个格式浏览器直接播不了，需要 ffmpeg 重封装/转码。请稍候 ffmpeg 安装完成，或到设置页手动安装。'); return }
            setModeBeforeFault(next === 'auto' ? 'auto' : next)
            setMode(next)
            setWaiting(true); setFallbackTried(true)
            return
          }
          setErr('播放失败：这个源或格式暂时播不了。' + (!ffmpegOk ? '（ffmpeg 尚未安装）' : '（已尝试直出、重封装、转码）'))
          setFallbackTried(true)
        }
        v.addEventListener('loadedmetadata', onMeta)
        v.addEventListener('durationchange', onMeta)
        v.addEventListener('timeupdate', onTime)
        v.addEventListener('play', onPlayEv)
        v.addEventListener('pause', onPauseEv)
        v.addEventListener('ended', onEnded)
        v.addEventListener('error', onErr)
        return () => {
          v.removeEventListener('loadedmetadata', onMeta)
          v.removeEventListener('durationchange', onMeta)
          v.removeEventListener('timeupdate', onTime)
          v.removeEventListener('play', onPlayEv)
          v.removeEventListener('pause', onPauseEv)
          v.removeEventListener('ended', onEnded)
          v.removeEventListener('error', onErr)
        }
      }, [session.key, mode, effectiveMode, usesOffset, offset, ffmpegOk, nextEp, idx, useHlsJs])

      // HLS 流：用 hls.js 播放；失败时若有 ffmpeg 就无缝降级到重封装
      useEffect(() => {
        if (!useHlsJs) return undefined
        const v = videoRef.current
        if (!v) return undefined
        let cancelled = false
        let hls = null
        let timer = 0
        const fallback = (why) => {
          if (cancelled) return
          if (!ffmpegOk) {
            setErr('HLS 播放失败：' + why + '。到设置页安装 ffmpeg 后可以改用重封装播放。')
            setWaiting(false)
            return
          }
          const curAbs = Math.floor(saveRef.current.pos || session.startAt || 0)
          try { window.localStorage.setItem('mujian.player.mode', 'auto') } catch { /* ignore */ }
          setMode('remux'); setModeBeforeFault('remux'); setErr(''); setEnded(false); setWaiting(true); setOffset(curAbs)
          timer = window.setTimeout(() => {
            const vv = videoRef.current
            if (!vv) return
            vv.src = makeStreamUrl(ep, 'remux', curAbs)
            try { vv.load() } catch { /* ignore */ }
            const p = vv.play()
            if (p && p.catch) p.catch(() => {})
          }, 40)
        }
        setWaiting(true)
        setHlsSubs([])
        loadHlsLib().then((Hls) => {
          if (cancelled) return
          if (Hls && Hls.isSupported && Hls.isSupported()) {
            hls = new Hls({ enableWorker: true, lowLatencyMode: false })
            hlsRef.current = hls
            const syncSubs = () => {
              if (cancelled || !hls) return
              const list = ((hls.subtitleTracks || [])).map((t, i) => ({
                id: 'hls:' + i, kind: 'hls', index: i,
                label: (t && (t.name || t.lang)) || ('HLS 字幕 ' + (i + 1)),
                language: String((t && t.lang) || '').toLowerCase().slice(0, 2),
              }))
              setHlsSubs(list)
              if (!subUserPickedRef.current && subIdRef.current === 'off' && !cancelled && (ep.subtitles || []).length === 0 && snap.config.settings.subtitleAuto !== false && list.length) {
                const pick = pickDefaultSubtitle(list, true)
                if (pick !== 'off') { subIdRef.current = pick; setSubId(pick) }
              }
            }
            hls.on(Hls.Events.ERROR, (ev, data) => {
              if (cancelled || !data || !data.fatal) return
              const detail = String(data.details || data.type || '未知错误')
              if (hlsRef.current === hls) hlsRef.current = null
              try { hls.destroy() } catch { /* ignore */ }
              hls = null
              fallback(detail)
            })
            hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, syncSubs)
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
              if (cancelled) return
              const want = hlsStartRef.current != null ? hlsStartRef.current : (session.startAt || 0)
              hlsStartRef.current = null
              try { if (want > 1 && Math.abs(v.currentTime - want) > 2) v.currentTime = want } catch { /* ignore */ }
              const p = v.play()
              if (p && p.catch) p.catch(() => {})
              syncSubs()
            })
            hls.loadSource(src)
            hls.attachMedia(v)
          } else {
            fallback('当前环境不支持 HLS')
          }
        }).catch((e) => { fallback(String((e && e.message) || e)) })
        return () => {
          cancelled = true
          if (hlsRef.current === hls) hlsRef.current = null
          if (hls) { try { hls.destroy() } catch { /* ignore */ } }
        }
      }, [session.key, useHlsJs, src, ffmpegOk])

      // 外挂 / 内嵌字幕：统一转成 <track> 交给浏览器，与 HLS 自带字幕分开管理
      useEffect(() => {
        const v = videoRef.current
        if (!v) return undefined
        if (subId && subId.startsWith('hls:')) return undefined
        try { Array.from(v.textTracks || []).forEach((tt) => { if (tt.kind === 'subtitles' || tt.kind === 'captions') tt.mode = 'disabled' }) } catch { /* ignore */ }
        if (!subId || subId === 'off') return undefined
        const t = epSubs.find((x) => x.id === subId)
        const url = t ? makeSubtitleUrl(ep, t) : ''
        if (!url) return undefined
        const el = document.createElement('track')
        el.kind = 'subtitles'; el.label = t.label || '字幕'; el.srclang = t.language || 'zh'; el.default = true
        el.className = 'mj-sub-track'
        el.src = url
        const onLoad = () => { try { el.track.mode = 'showing' } catch { /* ignore */ } }
        const onError = () => { setSubMsg('字幕加载失败：格式不受支持或需要 ffmpeg'); setSubOpen(true) }
        el.addEventListener('load', onLoad)
        el.addEventListener('error', onError)
        v.appendChild(el)
        try { if (el.track) el.track.mode = 'showing' } catch { /* ignore */ }
        return () => {
          el.removeEventListener('load', onLoad)
          el.removeEventListener('error', onError)
          try { el.remove() } catch { /* ignore */ }
        }
      }, [session.key, effectiveMode, subId, useHlsJs, epSubs.length])

      // HLS 自带字幕轨切换
      useEffect(() => {
        const hls = hlsRef.current
        if (!hls || !useHlsJs) return
        try {
          if (subId && subId.startsWith('hls:')) {
            const i = Number(subId.slice(4))
            const tracks = hls.subtitleTracks || []
            if (Number.isInteger(i) && i >= 0 && i < tracks.length) { hls.subtitleDisplay = true; hls.subtitleTrack = i }
            else hls.subtitleTrack = -1
          } else hls.subtitleTrack = -1
        } catch { /* ignore */ }
      }, [subId, useHlsJs, hlsSubs.length])

      // 字幕样式（::cue）：只影响幕间里的显示，不改字幕文件
      useEffect(() => {
        const sizeMap = { s: '18px', m: '22px', l: '28px', xl: '34px' }
        const colorMap = { white: '#ffffff', yellow: '#ffe066', cyan: '#86e7ff', green: '#a8f08a' }
        const bgMap = { dark: 'rgba(0,0,0,0.62)', black: '#000000', none: 'transparent' }
        const css = 'video.mj-video::cue{font-size:' + (sizeMap[subSettings.subtitleSize] || sizeMap.m) + ';color:' + (colorMap[subSettings.subtitleColor] || colorMap.white) + ';background-color:' + (bgMap[subSettings.subtitleBg] || bgMap.dark) + ';text-shadow:0 1px 2px rgba(0,0,0,.9);}'
        let el = document.getElementById('mj-cue-style')
        if (!el) { el = document.createElement('style'); el.id = 'mj-cue-style'; document.head.appendChild(el) }
        el.textContent = css
      }, [snap.config.settings.subtitleSize, snap.config.settings.subtitleColor, snap.config.settings.subtitleBg])

      // 切集后重新设置起始时间（raw 模式）
      useEffect(() => {
        const v = videoRef.current
        if (!v) return
        if (!usesOffset && session.startAt > 1) {
          const t = () => { try { if (Math.abs(v.currentTime - session.startAt) > 3) v.currentTime = session.startAt } catch { /* ignore */ } }
          if (v.readyState >= 1) t(); else v.addEventListener('loadedmetadata', t, { once: true })
        }
      }, [session.key])

      useEffect(() => { if (videoRef.current) { videoRef.current.volume = volume; videoRef.current.muted = muted } }, [volume, muted, session.key])
      useEffect(() => { if (videoRef.current) videoRef.current.playbackRate = rate }, [rate, session.key])

      // 退出时保存
      useEffect(() => () => {
        const v = videoRef.current
        if (v && saveRef.current.dur) persist(true)
      }, [session.key])

      const doPlayPause = () => {
        const v = videoRef.current
        if (!v) return
        if (v.paused) { v.play().catch(() => { setErr('浏览器拦截了自动播放，请再点一次播放按钮'); setPlaying(false) }) } else v.pause()
      }
      const seekTo = (target) => {
        const v = videoRef.current
        if (!v) return
        const abs = Math.max(0, Math.min(totalDur || target, target))
        if (usesOffset) {
          if (abs < offset || abs > offset + (dur || 0) + 0.5) {
            // 目标在分片区间外：带 start 重新加载
            const m = mode === 'auto' ? 'auto' : mode
            const url = makeStreamUrl(ep, m, abs)
            setOffset(abs)
            v.src = url
            v.load()
            const p = v.play()
            if (p && p.catch) p.catch(() => {})
          } else {
            try { v.currentTime = abs - offset; setTime(abs - offset) } catch { /* ignore */ }
          }
        } else {
          try { v.currentTime = abs; setTime(abs) } catch { /* ignore */ }
        }
      }
      const onBarDown = (e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
        seekTo(ratio * (totalDur || 0))
      }
      const toggleFull = () => {
        const el = stageRef.current
        if (!el) return
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
        else if (el.requestFullscreen) el.requestFullscreen().catch(() => {})
      }
      const changeMode = (m) => {
        if (m !== 'auto' && !ffmpegOk) return
        const v = videoRef.current
        const curAbs = totalTime
        if (isHlsStream && (m === 'auto' || m === 'raw')) hlsStartRef.current = curAbs
        setMode(m); setModeBeforeFault(m); setErr(''); setEnded(false); setWaiting(true)
        try { window.localStorage.setItem('mujian.player.mode', m) } catch { /* ignore */ }
        // 相对行：通过 offset 在重新挂载时用当前时间；这里用 setTimeout 等 src 更新后 seek
        setTimeout(() => {
          const vv = videoRef.current
          if (!vv) return
          const newUsesOffset = !isRemote && m !== 'auto' && m !== 'raw'
          if (newUsesOffset) { setOffset(Math.floor(curAbs)); vv.src = makeStreamUrl(ep, m, Math.floor(curAbs)); vv.play().catch(() => {}) }
          else if (isRemote && m !== 'raw') { setOffset(Math.floor(curAbs)); vv.src = makeStreamUrl(ep, m, Math.floor(curAbs)); vv.play().catch(() => {}) }
          else { try { vv.currentTime = curAbs } catch { /* ignore */ } }
        }, 30)
      }

      // 键盘快捷键
      useEffect(() => {
        const onKey = (e) => {
          const tag = (e.target && e.target.tagName) || ''
          if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
          if (e.key === ' ' || e.code === 'Space') { e.preventDefault(); doPlayPause() }
          else if (e.key === 'ArrowRight') { e.preventDefault(); seekTo(totalTime + 5) }
          else if (e.key === 'ArrowLeft') { e.preventDefault(); seekTo(totalTime - 5) }
          else if (e.key === 'f' || e.key === 'F') toggleFull()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [totalTime, totalDur, usesOffset, offset, mode])

      const badge = err ? '需要处理' : (waiting && !ended ? '正在加载…' : (effectiveMode === 'raw' ? (isRemote ? (useHlsJs ? '网络流 · HLS 自适应' : '网络流 · 直出') : '原始文件 · 直接播放') : (effectiveMode === 'remux' ? '兼容播放 · 重封装（不转码）' : '兼容播放 · 实时转码')))
      const badgeCls = 'mj-p-badge' + (err || (effectiveMode === 'transcode') ? ' warn' : '')

      return h('div', { className: 'mj-player' },
        h('div', { className: 'mj-stage', ref: stageRef },
          h('video', {
            key: session.key + '|' + effectiveMode + '|' + (usesOffset ? (session.startAt || 0) : 'x'),
            ref: videoRef, className: 'mj-video', src: useHlsJs ? undefined : src, playsInline: true, preload: 'auto',
            onLoadedMetadata: () => { const v = videoRef.current; if (v) { v.volume = volume; v.muted = muted; v.playbackRate = rate } },
            autoPlay: true,
          }),
          h('div', { className: 'mj-p-top' },
            h('button', { type: 'button', className: 'mj-p-back', title: '返回', 'aria-label': '返回', onClick: () => { const v = videoRef.current; if (v) persist(true, usesOffset ? offset + v.currentTime : v.currentTime, usesOffset ? offset + v.duration : v.duration); onExit() } }, h(Ic, { name: 'back', size: 18 })),
            h('div', { style: { minWidth: 0 } },
              h('div', { className: 'mj-p-title' }, work.title),
              h('div', { className: 'mj-p-sub' }, (work.series ? epLabel(ep, idx) + ' · ' : '') + (ep.title || ep.name) + (isRemote ? ' · 网络源' : ''))
            ),
            h('span', { className: badgeCls }, badge)
          ),
          waiting && !err && !ended ? h('div', { className: 'mj-p-overlay', style: { background: 'transparent', pointerEvents: 'none' } }, h('div', { className: 'mj-spin' })) : null,
          err ? h('div', { className: 'mj-p-overlay' },
            h('div', { className: 't' }, '这个视频暂时播不了'),
            h('div', { className: 's' }, err),
            h('div', { className: 'mj-row' },
              h('button', { type: 'button', className: 'mj-btn mj-btn-pink', onClick: () => { setErr(''); setMode('auto'); setFallbackTried(false); const v = videoRef.current; if (v) { v.load(); v.play().catch(() => {}) } } }, '重试'),
              !ffmpegOk ? h('button', { type: 'button', className: 'mj-btn', onClick: () => { postAction('ffmpegInstall', {}).catch(() => {}) } }, '开始安装 ffmpeg') : null
            )
          ) : null,
          ended ? h('div', { className: 'mj-p-overlay', style: { background: 'rgba(4,4,8,.72)' } },
            h('div', { className: 't' }, nextEp && snap.config.settings.autoNext ? '正在进入下一集…' : '播放结束'),
            h('div', { className: 'mj-row' },
              h('button', { type: 'button', className: 'mj-btn mj-btn-pink', onClick: () => { setEnded(false); const v = videoRef.current; if (v) { try { if (usesOffset) { setOffset(0); } v.currentTime = 0 } catch { /* ignore */ } v.play().catch(() => {}) } } }, '重播'),
              nextEp ? h('button', { type: 'button', className: 'mj-btn', onClick: () => playEp(work, idx + 1, 0) }, '播放下一集') : null
            )
          ) : null,
          h('div', { className: 'mj-p-bottom' },
            h('div', { className: 'mj-p-bar', onClick: onBarDown, role: 'slider', 'aria-label': '播放进度', 'aria-valuemin': 0, 'aria-valuemax': Math.round(totalDur || 0), 'aria-valuenow': Math.round(totalTime || 0) },
              h('div', { className: 'track' }, h('div', { className: 'fill', style: { width: (totalDur ? Math.min(100, (totalTime / totalDur) * 100) : 0) + '%' } })),
              h('div', { className: 'knob', style: { left: (totalDur ? Math.min(100, (totalTime / totalDur) * 100) : 0) + '%' } })
            ),
            h('div', { className: 'mj-p-ctl' },
              h('button', { type: 'button', className: 'mj-p-btn main', title: playing ? '暂停（空格）' : '播放（空格）', 'aria-label': playing ? '暂停' : '播放', onClick: doPlayPause }, h(Ic, { name: playing ? 'pause' : 'play', size: 17, fill: true })),
              h('button', { type: 'button', className: 'mj-p-btn', title: '下一集', 'aria-label': '下一集', disabled: !nextEp, onClick: () => nextEp && playEp(work, idx + 1, 0) }, h(Ic, { name: 'next', size: 17, fill: true })),
              h('span', { className: 'mj-p-time' }, fmtClock(totalTime) + ' / ' + fmtClock(totalDur || 0)),
              h('span', { className: 'mj-p-spacer' }),
              h('button', { type: 'button', className: 'mj-p-mini', title: '播放模式：自动会按格式选最省资源的播法', onClick: () => { const order = ['auto', 'raw', 'remux', 'transcode']; const i = order.indexOf(mode); for (let k = 1; k <= 4; k++) { const m = order[(i + k) % 4]; if (m !== 'auto' && !ffmpegOk) continue; changeMode(m); break } } }, mode === 'auto' ? '自动' : mode === 'raw' ? '原始' : mode === 'remux' ? '兼容 · 不转码' : '兼容 · 转码'),
              h('button', { type: 'button', className: 'mj-p-mini', title: '播放速度', onClick: () => { const speeds = [1, 1.25, 1.5, 2, 0.75]; const i = speeds.indexOf(rate); setRate(speeds[(i + 1) % speeds.length]) } }, (rate === 1 ? '1.0' : (rate === 0.75 ? '0.75' : rate.toFixed(2).replace(/0$/, ''))) + 'x'),
              h('button', { type: 'button', className: 'mj-p-mini' + (subId !== 'off' ? ' on' : ''), title: '字幕', 'aria-label': '字幕', 'aria-pressed': subOpen ? 'true' : 'false', onClick: () => { setSubOpen(!subOpen); setSubMsg('') } }, '字幕'),
              h('button', { type: 'button', className: 'mj-p-btn', title: muted ? '取消静音' : '静音', 'aria-label': '静音', onClick: () => setMuted(!muted) }, h(Ic, { name: muted || volume === 0 ? 'mute' : 'volume', size: 18 })),
              h('input', { type: 'range', className: 'mj-vol', min: 0, max: 1, step: 0.05, value: muted ? 0 : volume, 'aria-label': '音量', onChange: (e) => { const v = Number(e.target.value); setVolume(v); setMuted(v === 0); if (videoRef.current) { videoRef.current.volume = v; videoRef.current.muted = v === 0 } } }),
              h('button', { type: 'button', className: 'mj-p-btn', title: '全屏（F）', 'aria-label': '全屏', onClick: toggleFull }, h(Ic, { name: 'full', size: 17 }))
            )
          ),
          subOpen ? h('div', { className: 'mj-submenu', role: 'menu', 'aria-label': '字幕菜单', onClick: (e) => e.stopPropagation() },
            h('div', { className: 'mj-submenu-h' }, '字幕'),
            h('button', { type: 'button', className: subId === 'off' ? 'on' : '', onClick: () => { subUserPickedRef.current = true; setSubId('off'); setSubOpen(false); setSubMsg('') } }, h('span', null, '关闭字幕'), subId === 'off' ? h('span', { className: 'chk' }, '✓') : null),
            subTracks.map((t) => h('button', { key: t.id, type: 'button', className: subId === t.id ? 'on' : '', onClick: () => { subUserPickedRef.current = true; setSubId(t.id); setSubOpen(false); setSubMsg('') } },
              h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, t.label || '字幕'),
              t.language ? h('small', null, t.language) : null,
              subId === t.id ? h('span', { className: 'chk' }, '✓') : null
            )),
            subTracks.length === 0 ? h('div', { className: 'empty' }, '没有检测到可用字幕（外挂字幕需与视频同目录同名，内嵌字幕需要 ffmpeg 读取）') : null,
          subMsg ? h('div', { className: 'empty', style: { color: 'var(--mj-red)' } }, subMsg) : null
          ) : null
        ),
        h('aside', { className: 'mj-p-side' },
          h('div', { className: 'mj-p-side-h' },
            h('b', null, work.series ? '选集' : '播放信息'),
            work.series ? h('small', null, '共 ' + work.episodes.length + ' 集') : null,
            h('span', { className: 'mj-auto' }, '连播', h(Toggle, { on: Boolean(snap.config.settings.autoNext), onChange: toggleAutoNext, sm: true, title: '自动连播下一集' }))
          ),
          h('div', { className: 'mj-p-list' },
            work.episodes.map((e, i) => h('div', { key: e.relPath + ':' + i, className: 'mj-p-ep' + (i === idx ? ' on' : ''), role: 'button', tabIndex: 0, onClick: () => { if (i !== idx) playEp(work, i, 0) }, onKeyDown: (ev) => { if (ev.key === 'Enter' && i !== idx) playEp(work, i, 0) } },
              h('span', { className: 'n' }, String(i + 1).padStart(2, '0')),
              h('span', { className: 't' }, work.series ? (e.title || epLabel(e, i)) : (e.title || e.name)),
              h('span', { className: 'd' }, e.duration ? fmtClock(e.duration) : '')
            ))
          ),
          h('div', { className: 'mj-p-info' },
            work.overview ? h('div', { style: { marginBottom: 6, color: 'var(--mj-muted)' } }, work.overview) : null,
            isRemote ? ('网络源播放：进度按源与地址记录，不缓存到本地。') : ('文件：' + String(ep.name || '') + ' · ' + epCodecLine(ep)),
            !isRemote && ep.vcodec ? h('div', null, '编码：' + ep.vcodec + (ep.acodec ? ' / ' + ep.acodec : '') + (ep.container ? ' · 容器 ' + ep.container : '')) : null
          )
        )
      )
    }

    // ---------------- 网络源 ----------------
    function NetworkView({ snap, post, refresh, toast, playRemote, onBrowseDav, onBrowseTvbox, openSource, buildDraft }) {
      const sources = snap.config.sources || []
      const [modal, setModal] = useState(null) // {mode:'new'|'edit', source, testing, testMsg, saving}
      const [busy, setBusy] = useState('')
      const openNew = () => { setModal({ mode: 'new', source: { name: '', kind: 'direct', url: '', username: '', password: '', enabled: true }, testing: false, testMsg: null, saving: false, error: '' }) }
      const openEdit = (s) => setModal({ mode: 'edit', source: Object.assign({}, s), testing: false, testMsg: null, saving: false, error: '' })
      const close = () => setModal(null)
      const save = async () => {
        const m = modal
        if (m.saving) return
        setModal(Object.assign({}, m, { saving: true, error: '' }))
        try {
          const data = await post('saveSource', { source: m.source })
          toast('ok', '网络源已保存')
          setModal(null)
        } catch (e) { setModal(Object.assign({}, m, { saving: false, error: String(e.message || e) })) }
      }
      const testDraft = async () => {
        const m = modal
        setModal(Object.assign({}, m, { testing: true, testMsg: null }))
        try {
          const data = await post('testSource', { source: m.source })
          setModal(Object.assign({}, m, { testing: false, testMsg: data.result || { ok: false, message: '未知结果' } }))
        } catch (e) { setModal(Object.assign({}, m, { testing: false, testMsg: { ok: false, message: String(e.message || e) } })) }
      }
      const testSaved = async (id) => {
        setBusy('test:' + id)
        try {
          const data = await post('testSource', { id })
          const r = data.result || {}
          toast(r.ok ? 'ok' : 'err', r.message || (r.ok ? '连接正常' : '连接失败'))
        } catch (e) { toast('err', String(e.message || e)) }
        setBusy('')
        refresh()
      }
      const kindLabel = (k) => k === 'webdav' ? 'WebDAV 目录' : k === 'hls' ? 'HLS 流' : k === 'tvbox' ? '影视配置' : '直链视频'
      return h('div', { className: 'mj-page' },
        h('div', { className: 'mj-pagehead' },
          h('div', null,
            h('h1', null, '网络源'),
            h('p', null, '填视频直链、HLS（m3u8）流地址、带账号的 WebDAV 目录，或 TVBox 风格的影视配置地址。地址留空也没关系，本地视频库照常工作。')
          ),
          h('div', { className: 'mj-row' }, h('button', { type: 'button', className: 'mj-btn mj-btn-pink', onClick: openNew }, h(Ic, { name: 'plus', size: 14 }), '添加网络源'))
        ),
        h('div', { className: 'mj-note' }, h(Ic, { name: 'info', size: 15 }), h('span', null, '网络源只按你填的地址在线播放，不上传、不缓存到本地；WebDAV 的账号密码按你的要求明文保存在本机配置里（' + snap.dataDir + '\\config.json），只用于向该地址发请求。')),
        h('div', { style: { height: 14 } }),
        sources.length === 0
          ? h('div', { className: 'mj-empty' },
              h('div', { className: 'big' }, '还没有网络源'),
              h('div', { className: 'sm' }, '可以添加一个视频直链、一个 HLS（.m3u8）流，或者一个 WebDAV 目录。WebDAV 添加后可以在「浏览」里按文件夹找视频直接播。'),
              h('button', { type: 'button', className: 'mj-btn mj-btn-pink', onClick: openNew }, h(Ic, { name: 'plus', size: 14 }), '添加第一个网络源')
            )
          : sources.map((s) => h('div', { key: s.id, className: 'mj-src ' + s.kind + (s.enabled ? '' : ' off'), role: 'button', tabIndex: 0, title: s.enabled ? '点击进入' : '已停用', onClick: () => { if (s.enabled) openSource(s); else toast('err', '「' + s.name + '」已停用，先启用再进入') }, onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (s.enabled) openSource(s); else toast('err', '「' + s.name + '」已停用，先启用再进入') } } },
              h('div', { className: 'ico' }, h(Ic, { name: s.kind === 'webdav' ? 'cloud' : s.kind === 'tvbox' ? 'globe' : 'link', size: 19 })),
              h('div', { className: 'tx' },
                h('div', { className: 'nm' }, h('span', { className: 'mj-trunc' }, s.name), h('span', { className: 'mj-tag blue' }, kindLabel(s.kind)), s.enabled ? null : h('span', { className: 'mj-tag' }, '已停用')),
                h('div', { className: 'url', title: s.url }, s.url + (s.kind === 'webdav' && s.username ? '  ·  账号 ' + s.username : ''))
              ),
              h('div', { className: 'side', onClick: (e) => e.stopPropagation(), onKeyDown: (e) => e.stopPropagation() },
                h('span', { className: 'mj-status ' + (s.lastStatus || '') }, h('span', { className: 'dot' }), s.lastMessage || (s.lastStatus === 'ok' ? '上次检测可用' : s.lastStatus === 'fail' ? '上次检测失败' : '尚未检测')),
                s.kind === 'webdav' ? h('button', { type: 'button', className: 'mj-linkbtn', disabled: !s.enabled, onClick: () => onBrowseDav(s) }, '浏览') : null,
                s.kind === 'tvbox' ? h('button', { type: 'button', className: 'mj-linkbtn', disabled: !s.enabled, onClick: () => onBrowseTvbox(s) }, '浏览资源站') : null,
                s.kind !== 'tvbox' ? h('button', { type: 'button', className: 'mj-linkbtn', onClick: (e) => playRemote(s, e) }, '试播') : null,
                h('button', { type: 'button', className: 'mj-linkbtn dim', disabled: busy === 'test:' + s.id, onClick: () => testSaved(s.id) }, busy === 'test:' + s.id ? '检测中…' : '检测'),
                h('button', { type: 'button', className: 'mj-linkbtn dim', onClick: () => openEdit(s) }, '编辑'),
                h('button', { type: 'button', className: 'mj-linkbtn danger', onClick: async () => { try { await post('deleteSource', { id: s.id }); toast('ok', '已删除网络源「' + s.name + '」') } catch (e) { toast('err', String(e.message || e)) } } }, '删除'),
                h(Toggle, { on: s.enabled, title: s.enabled ? '停用网络源' : '启用网络源', onChange: async (v) => { try { await post('toggleSource', { id: s.id, enabled: v }) } catch (e) { toast('err', String(e.message || e)) } } })
              )
            )),
        modal ? h('div', { className: 'mj-ov', onMouseDown: (e) => { if (e.target === e.currentTarget) close() } },
          h('div', { className: 'mj-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': modal.mode === 'new' ? '添加网络源' : '编辑网络源' },
            h('div', { className: 'mj-m-head' },
              h('div', { className: 'mj-m-ico blue' }, h(Ic, { name: 'globe', size: 19 })),
              h('div', { className: 'mj-grow' }, h('h3', { className: 'mj-m-title' }, modal.mode === 'new' ? '添加网络源' : '编辑网络源'), h('p', { className: 'mj-m-sub' }, '流地址、HLS 播放列表、WebDAV 目录，或 TVBox 影视配置。')),
              h('button', { type: 'button', className: 'mj-m-close', 'aria-label': '关闭', onClick: close }, h(Ic, { name: 'close', size: 16 }))
            ),
            h('div', { className: 'mj-m-body' },
              h('div', { className: 'mj-field' }, h('label', { className: 'mj-label' }, '名称'), h('input', { className: 'mj-input', value: modal.source.name, placeholder: '例如：测试视频 / 家庭影音库', onChange: (e) => setModal(Object.assign({}, modal, { source: Object.assign({}, modal.source, { name: e.target.value }) })) })),
              h('div', { className: 'mj-field' }, h('label', { className: 'mj-label' }, '类型'),
                h('select', { className: 'mj-select', style: { width: '100%' }, value: modal.source.kind, onChange: (e) => setModal(Object.assign({}, modal, { source: Object.assign({}, modal.source, { kind: e.target.value }), testMsg: null })) },
                  h('option', { value: 'direct' }, '直链视频（.mp4 / .webm 等可直接播放的地址）'),
                  h('option', { value: 'hls' }, 'HLS 流（.m3u8 播放列表）'),
                  h('option', { value: 'webdav' }, 'WebDAV 目录（带账号时填账号密码）'),
                  h('option', { value: 'tvbox' }, '影视配置 · TVBox 风格 JSON（多资源站合集）')
                )
              ),
              h('div', { className: 'mj-field' }, h('label', { className: 'mj-label' }, '地址'),
                h('input', { className: 'mj-input', value: modal.source.url, placeholder: modal.source.kind === 'webdav' ? '例如 http://192.168.1.20:5005/video' : modal.source.kind === 'tvbox' ? '例如 https://…/box/m.json（影视配置）' : 'https://…/example.mp4 或 https://…/index.m3u8', onChange: (e) => setModal(Object.assign({}, modal, { source: Object.assign({}, modal.source, { url: e.target.value }) })) })
              ),
              modal.source.kind === 'tvbox' ? h('div', { className: 'mj-note' }, h(Ic, { name: 'info', size: 15 }), h('span', null, '保存后点「浏览资源站」：里面能直接播的 CMS 采集站会列出片单、搜索、分集播放；需要 TVBox 爬虫内核（Java / JS 爬虫）的资源站会标明暂不支持。')) : null,
              modal.source.kind === 'webdav' ? h('div', { className: 'mj-grid2' },
                h('div', { className: 'mj-field' }, h('label', { className: 'mj-label' }, '账号'), h('input', { className: 'mj-input', value: modal.source.username, autoComplete: 'off', onChange: (e) => setModal(Object.assign({}, modal, { source: Object.assign({}, modal.source, { username: e.target.value }) })) })),
                h('div', { className: 'mj-field' }, h('label', { className: 'mj-label' }, '密码'), h('input', { className: 'mj-input', type: 'password', value: modal.source.password, autoComplete: 'off', onChange: (e) => setModal(Object.assign({}, modal, { source: Object.assign({}, modal.source, { password: e.target.value }) })) }))
              ) : null,
              modal.source.kind === 'webdav' ? h('div', { className: 'mj-note warn' }, h(Ic, { name: 'warn', size: 15 }), h('span', null, '账号密码按你的要求明文保存在本机 ' + snap.dataDir + '\\config.json（只在本机、只用于向该 WebDAV 地址发请求）。')) : null,
              modal.testMsg ? h('div', { className: 'mj-note ' + (modal.testMsg.ok ? 'ok' : 'err') }, h(Ic, { name: modal.testMsg.ok ? 'check' : 'warn', size: 15 }), h('span', null, modal.testMsg.message || (modal.testMsg.ok ? '连接正常' : '连接失败'))) : null,
              modal.error ? h('div', { className: 'mj-note err' }, h(Ic, { name: 'warn', size: 15 }), h('span', null, modal.error)) : null
            ),
            h('div', { className: 'mj-m-foot' },
              h('button', { type: 'button', className: 'mj-btn', disabled: modal.testing, onClick: testDraft }, h(Ic, { name: 'check', size: 14 }), modal.testing ? '检测中…' : '测试连接'),
              h('span', { style: { flex: 1 } }),
              h('button', { type: 'button', className: 'mj-btn ghost', onClick: close }, '取消'),
              h('button', { type: 'button', className: 'mj-btn mj-btn-pink', disabled: modal.saving, onClick: save }, modal.saving ? '保存中…' : '保存网络源')
            )
          )
        ) : null
      )
    }

    function DavBrowseView({ snap, source, path, items, loading, error, onUp, onEnter, onPlay, onRefresh, onBack }) {
      const parts = (path || '/').split('/').filter(Boolean)
      const videos = items.filter((i) => !i.isDir && i.kind === 'video')
      const others = items.filter((i) => !i.isDir && i.kind !== 'video')
      return h('div', { className: 'mj-page' },
        h('div', { className: 'mj-pagehead' },
          h('div', null,
            h('h1', null, 'WebDAV · ' + (source ? source.name : '')),
            h('p', null, '只读浏览与在线播放，不下载到本地。路径：' + (path || '/'))
          ),
          h('div', { className: 'mj-row' },
            h('button', { type: 'button', className: 'mj-btn sm', onClick: onRefresh }, h(Ic, { name: 'refresh', size: 14 }), '刷新'),
            h('button', { type: 'button', className: 'mj-btn sm', onClick: onBack }, h(Ic, { name: 'back', size: 14 }), '返回网络源')
          )
        ),
        h('div', { className: 'mj-toolbar' },
          h('button', { type: 'button', className: 'mj-btn sm', disabled: !parts.length, onClick: onUp }, h(Ic, { name: 'back', size: 14 }), '上一级'),
          h('span', { className: 'mj-crumbs' }, '/' + parts.join(' / ')),
          h('span', { className: 'mj-count' }, videos.length + ' 个视频')
        ),
        error ? h('div', { className: 'mj-note err' }, h(Ic, { name: 'warn', size: 15 }), h('span', null, error)) : null,
        loading ? h('div', { className: 'mj-empty' }, h('div', { className: 'sm' }, '正在读取目录…')) : null,
        !loading && !error ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
          items.length === 0 ? h('div', { className: 'mj-empty' }, h('div', { className: 'sm' }, '这个目录是空的')) : null,
          items.map((it) => it.isDir
            ? h('div', { key: 'd:' + it.path, className: 'mj-ep', role: 'button', tabIndex: 0, onClick: () => onEnter(it), onKeyDown: (e) => { if (e.key === 'Enter') onEnter(it) } },
                h('span', { className: 'mj-ep-n', style: { color: 'var(--mj-gold)' } }, h(Ic, { name: 'folder', size: 17 })),
                h('div', { className: 'mj-ep-main' }, h('div', { className: 'mj-ep-t' }, h('span', { className: 't' }, it.name))),
                h('span', { className: 'mj-ep-act' }, h(Ic, { name: 'move', size: 16 }))
              )
            : it.kind === 'video'
              ? h('div', { key: 'f:' + it.path, className: 'mj-ep', role: 'button', tabIndex: 0, onClick: () => onPlay(it), onKeyDown: (e) => { if (e.key === 'Enter') onPlay(it) } },
                  h('span', { className: 'mj-ep-n', style: { color: 'var(--mj-blue)' } }, h(Ic, { name: 'film', size: 16 })),
                  h('div', { className: 'mj-ep-main' },
                    h('div', { className: 'mj-ep-t' }, h('span', { className: 't' }, it.name)),
                    h('div', { className: 'mj-ep-s' }, fmtSize(it.size) + (it.mtime ? ' · ' + it.mtime : ''))
                  ),
                  h('span', { className: 'mj-ep-act' }, h('button', { type: 'button', className: 'mj-icobtn', title: '播放', 'aria-label': '播放 ' + it.name, onClick: (e) => { e.stopPropagation(); onPlay(it) } }, h(Ic, { name: 'play', size: 15, fill: true })))
                )
              : null
          )
        ) : null
      )
    }

    // ---------------- 影视配置（TVBox 风格多资源站） ----------------
    function TvboxView({ snap, source, post, onBack, onPlay }) {
      const sourceId = source ? source.id : ''
      const [stage, setStage] = useState('sites')
      const [cfg, setCfg] = useState(null)
      const [cfgLoading, setCfgLoading] = useState(true)
      const [cfgErr, setCfgErr] = useState('')
      const [probing, setProbing] = useState(false)
      const [probeErr, setProbeErr] = useState('')
      const [siteFilter, setSiteFilter] = useState('cms')
      const [siteSearch, setSiteSearch] = useState('')
      const [site, setSite] = useState(null)
      const [classes, setClasses] = useState([])
      const [typeId, setTypeId] = useState('')
      const [wd, setWd] = useState('')
      const [wdDraft, setWdDraft] = useState('')
      const [items, setItems] = useState([])
      const [page, setPage] = useState(1)
      const [pageCount, setPageCount] = useState(1)
      const [total, setTotal] = useState(0)
      const [listLoading, setListLoading] = useState(false)
      const [listErr, setListErr] = useState('')
      const [detail, setDetail] = useState(null)
      const [detailLoading, setDetailLoading] = useState(false)
      const [detailErr, setDetailErr] = useState('')
      const listSeq = useRef(0)

      const loadConfig = useCallback(async (force) => {
        setCfgLoading(true); setCfgErr(''); setProbeErr('')
        try {
          const data = await post('tvboxConfig', { sourceId, force: Boolean(force) })
          const next = data.config || null
          setCfg(next)
          if (next) {
            setProbing(true)
            try {
              const pr = await post('tvboxProbe', { sourceId, force: Boolean(force) })
              const statuses = (pr && pr.statuses) || {}
              setCfg((cur) => cur ? { ...cur, sites: (cur.sites || []).map((s) => s.kind === 'cms' && s.playable ? { ...s, probe: statuses[s.key] || s.probe || null } : s) } : cur)
            } catch (e) { setProbeErr(String((e && e.message) || e)) }
            setProbing(false)
          }
        } catch (e) { setCfgErr(String((e && e.message) || e)); setProbing(false) }
        setCfgLoading(false)
      }, [post, sourceId])
      useEffect(() => { loadConfig(false) }, [loadConfig])

      const markSiteProbe = useCallback((siteKey, probe) => {
        setCfg((cur) => cur ? { ...cur, sites: (cur.sites || []).map((s) => s.key === siteKey ? { ...s, probe } : s) } : cur)
      }, [])

      const loadList = useCallback(async (siteKey, opts) => {
        const o = opts || {}
        const seq = ++listSeq.current
        setListLoading(true); setListErr('')
        try {
          const data = await post('tvboxList', { sourceId, siteKey, typeId: o.typeId || undefined, wd: o.wd || undefined, page: o.page || 1 })
          if (seq !== listSeq.current) return
          setItems(Array.isArray(data.items) ? data.items : [])
          setPage(data.page || 1); setPageCount(data.pageCount || 1); setTotal(data.total || 0)
        } catch (e) {
          const msg = String((e && e.message) || e)
          if (seq === listSeq.current) { setItems([]); setListErr(msg); markSiteProbe(siteKey, { ok: false, error: msg, ms: 0, checkedAt: Date.now() }) }
        }
        if (seq === listSeq.current) setListLoading(false)
      }, [post, sourceId, markSiteProbe])

      const openCms = async (s) => {
        setSite({ key: s.key, name: s.name }); setStage('cms')
        setClasses([]); setItems([]); setTypeId(''); setWd(''); setWdDraft('')
        setPage(1); setPageCount(1); setTotal(0); setDetail(null); setDetailErr(''); setListErr('')
        try {
          const data = await post('tvboxCatalog', { sourceId, siteKey: s.key })
          setClasses(Array.isArray(data.classes) ? data.classes : [])
        } catch (e) {
          const msg = String((e && e.message) || e)
          setClasses([]); setListErr(msg); markSiteProbe(s.key, { ok: false, error: msg, ms: 0, checkedAt: Date.now() })
        }
        await loadList(s.key, { typeId: '', wd: '', page: 1 })
        scrollTop()
      }

      const pickClass = (id) => {
        if (!site) return
        setTypeId(id); setWd(''); setWdDraft('')
        loadList(site.key, { typeId: id, wd: '', page: 1 })
      }
      const doSearch = () => {
        if (!site) return
        const k = wdDraft.trim()
        setWd(k); setTypeId('')
        loadList(site.key, { typeId: '', wd: k, page: 1 })
      }
      const clearSearch = () => {
        if (!site) return
        setWd(''); setWdDraft('')
        loadList(site.key, { typeId: '', wd: '', page: 1 })
      }
      const goPage = (delta) => {
        if (!site) return
        const next = page + delta
        if (next < 1 || next > pageCount) return
        loadList(site.key, { typeId: wd ? '' : typeId, wd, page: next })
        scrollTop()
      }
      const openDetail = async (it) => {
        if (!site) return
        setStage('detail'); setDetail(null); setDetailErr(''); setDetailLoading(true)
        try {
          const data = await post('tvboxDetail', { sourceId, siteKey: site.key, vodId: it.vodId })
          setDetail(data.detail || null)
        } catch (e) { setDetailErr(String((e && e.message) || e)) }
        setDetailLoading(false)
        scrollTop()
      }
      const playEpisode = (d, idx0) => {
        if (!d || !d.episodes || !d.episodes[idx0] || !site) return
        const prefix = 'tvbox:' + sourceId + ':' + site.key + ':' + d.vodId + ':'
        const episodes = d.episodes.map((e, i) => ({
          relPath: prefix + i, name: e.name, title: e.name,
          ext: e.kind === 'hls' ? '.m3u8' : '', duration: 0, width: 0, height: 0, vcodec: '', acodec: '', container: '', size: 0,
          stream: { kind: e.kind, sourceId, url: e.url, siteKey: site.key, vodId: d.vodId },
        }))
        const w = {
          id: 'tvbox:' + sourceId + ':' + site.key + ':' + d.vodId, kind: 'remote', category: d.siteName || '网络源', title: d.title,
          series: episodes.length > 1, episodes, overview: d.overview || '', cover: d.pic || '', year: d.year, rating: d.score,
        }
        onPlay(w, episodes[idx0].relPath, 0)
      }

      const counts = (cfg && cfg.counts) || { sites: 0, cms: 0, spider: 0 }
      const allSites = (cfg && cfg.sites) || []
      const cmsSites = allSites.filter((s) => s.kind === 'cms' && s.playable)
      const onlineCount = cmsSites.filter((s) => s.probe && s.probe.ok).length
      const failCount = cmsSites.filter((s) => s.probe && s.probe.ok === false).length
      const pendingCount = cmsSites.length - onlineCount - failCount
      const head = (title, sub, extra) => h('div', { className: 'mj-pagehead' },
        h('div', null, h('h1', null, title), h('p', null, sub)),
        h('div', { className: 'mj-row' }, extra || null,
          h('button', { type: 'button', className: 'mj-btn sm', disabled: cfgLoading, onClick: () => loadConfig(true) }, h(Ic, { name: 'refresh', size: 14 }), '刷新配置'),
          h('button', { type: 'button', className: 'mj-btn sm', onClick: onBack }, h(Ic, { name: 'back', size: 14 }), '返回网络源')
        )
      )
      const errNote = (msg) => msg ? h('div', { className: 'mj-note err' }, h(Ic, { name: 'warn', size: 15 }), h('span', null, msg)) : null

      const renderSites = () => {
        if (cfgLoading && !cfg) return h('div', { className: 'mj-empty' }, h('div', { className: 'sm' }, '正在读取影视配置…'))
        if (cfgErr && !cfg) return h('div', null, errNote('读取配置失败：' + cfgErr), h('div', { style: { height: 12 } }), h('button', { type: 'button', className: 'mj-btn mj-btn-pink', onClick: () => loadConfig(true) }, '重试'))
        if (!cfg) return null
        const kw = siteSearch.trim().toLowerCase()
        const list = allSites
          .filter((s) => siteFilter === 'all' ? true : siteFilter === 'fail' ? (s.kind === 'cms' && s.playable && s.probe && s.probe.ok === false) : (s.kind === 'cms' && s.playable && s.probe && s.probe.ok))
          .filter((s) => !kw || ((s.name || '') + ' ' + (s.key || '') + ' ' + (s.api || '')).toLowerCase().includes(kw))
        const detecting = Boolean(probing) && pendingCount > 0
        const when = cfg.fetchedAt ? new Date(cfg.fetchedAt).toLocaleString('zh-CN', { hour12: false }) : ''
        return h('div', null,
          cfgErr ? errNote('刷新失败，显示的是上次读取的配置：' + cfgErr) : null,
          cfg.stale && cfg.warning ? h('div', { className: 'mj-note warn' }, h(Ic, { name: 'warn', size: 15 }), h('span', null, cfg.warning)) : null,
          h('div', { className: 'mj-note' }, h(Ic, { name: 'info', size: 15 }), h('span', null, '这份配置共 ' + counts.sites + ' 个资源站：' + cmsSites.length + ' 个 CMS 采集站，已检测到 ' + onlineCount + ' 个可连接' + (failCount ? '、' + failCount + ' 个连接失败' : '') + (pendingCount ? '、' + pendingCount + ' 个正在检测' : '') + '；' + counts.spider + ' 个需要 TVBox 爬虫内核（Java / JS 爬虫），当前版本不能直接运行。' + (when ? '配置读取于 ' + when + '，本地缓存 6 小时。' : ''))),
          probeErr ? errNote('资源站连通性检测出错：' + probeErr) : null,
          h('div', { style: { height: 12 } }),
          h('div', { className: 'mj-toolbar' },
            h('button', { type: 'button', className: 'mj-tv-chip' + (siteFilter === 'cms' ? ' on' : ''), onClick: () => setSiteFilter('cms') }, '可播放 · ' + onlineCount),
            h('button', { type: 'button', className: 'mj-tv-chip' + (siteFilter === 'fail' ? ' on' : ''), onClick: () => setSiteFilter('fail') }, '连接失败 · ' + failCount),
            h('button', { type: 'button', className: 'mj-tv-chip' + (siteFilter === 'all' ? ' on' : ''), onClick: () => setSiteFilter('all') }, '全部 · ' + counts.sites),
            h('span', { style: { flex: 1 } }),
            h('input', { className: 'mj-input', style: { width: 250 }, placeholder: '搜索资源站名称或地址…', value: siteSearch, onChange: (e) => setSiteSearch(e.target.value) }),
            h('span', { className: 'mj-count' }, detecting && siteFilter === 'cms' ? '检测中…' : '显示 ' + list.length + ' 个')
          ),
          list.length === 0
            ? (detecting && siteFilter === 'cms'
                ? h('div', { className: 'mj-empty' }, h('div', { className: 'big' }, '正在检测资源站连通性…'), h('div', { className: 'sm' }, '会逐个测试配置里的 CMS 采集站，连不上的不会算进「可播放」。'))
                : h('div', { className: 'mj-empty' }, h('div', { className: 'big' }, siteFilter === 'fail' ? '没有连接失败的资源站' : '没有符合条件的资源站'), h('div', { className: 'sm' }, siteFilter === 'fail' ? '当前检测到的 CMS 资源站都能连接。' : siteFilter === 'all' ? '换个关键词试试。' : '暂时没有检测到可连接的 CMS 资源站，可以点「刷新配置」重新检测，或切到「全部」查看每个站的失败原因。')))
            : h('div', null, list.map((s) => {
                const st = s.probe || null
                const online = s.kind === 'cms' && s.playable && Boolean(st && st.ok)
                const failed = s.kind === 'cms' && s.playable && Boolean(st && st.ok === false)
                const pending = s.kind === 'cms' && s.playable && !st
                return h('div', { key: 'site:' + s.index + ':' + s.key, className: 'mj-src mj-tv-site' + (s.playable ? '' : ' off') },
                h('div', { className: 'ico' }, h(Ic, { name: s.playable ? 'globe' : 'cloud', size: 19 })),
                h('div', { className: 'tx' },
                  h('div', { className: 'nm' },
                    h('span', { className: 'mj-trunc' }, s.name || s.key),
                    s.playable
                      ? h('span', { className: 'mj-tag ' + (online ? 'pink' : failed ? 'bad' : '') }, online ? 'CMS · 可播放' : failed ? '连接失败' : '检测中…')
                      : h('span', { className: 'mj-tag' }, '需爬虫内核'),
                    h('span', { className: 'mj-tag' }, 'type ' + s.type)
                  ),
                  s.playable
                    ? (failed ? h('div', { className: 'reason fail' }, st.error || '资源站连接失败') : h('div', { className: 'url', title: s.api }, s.key + ' · ' + s.api))
                    : h('div', { className: 'reason' }, s.reason || '需要 TVBox 爬虫内核，当前版本暂不支持')
                ),
                h('div', { className: 'side' },
                  online
                    ? h('button', { type: 'button', className: 'mj-btn sm mj-btn-pink', onClick: () => openCms(s) }, '进入片单', h(Ic, { name: 'move', size: 13 }))
                    : pending
                      ? h('span', { className: 'mj-status' }, h('span', { className: 'dot' }), '检测中…')
                      : failed
                        ? h('span', { className: 'mj-status fail', title: st.error || '' }, h('span', { className: 'dot' }), '无法连接')
                        : h('span', { className: 'mj-status' }, h('span', { className: 'dot' }), '暂不支持')
                )
              )
              }))
        )
      }

      const renderCms = () => {
        const chip = (id, label) => h('button', { key: 'cls:' + (id || 'all'), type: 'button', className: 'mj-tv-chip' + (typeId === id ? ' on' : ''), onClick: () => pickClass(id) }, label)
        return h('div', null,
          h('div', { className: 'mj-note' }, h(Ic, { name: 'info', size: 15 }), h('span', null, '正在浏览资源站「' + (site ? site.name : '') + '」：分类与片单实时从该站读取，不保存到本地；播放走幕间的同源代理与 HLS 播放组件。')),
          h('div', { style: { height: 12 } }),
          classes.length ? h('div', { className: 'mj-tv-chips' }, [chip('', '全部（最新）')].concat(classes.map((c) => chip(c.id, c.name)))) : null,
          h('div', { className: 'mj-tv-search' },
            h('input', { className: 'mj-input', placeholder: '在该资源站搜索片名…', value: wdDraft, onChange: (e) => setWdDraft(e.target.value), onKeyDown: (e) => { if (e.key === 'Enter') doSearch() } }),
            h('button', { type: 'button', className: 'mj-btn mj-btn-pink sm', onClick: doSearch }, h(Ic, { name: 'search', size: 14 }), '搜索'),
            wd ? h('button', { type: 'button', className: 'mj-btn sm', onClick: clearSearch }, '清除搜索') : null,
            h('span', { className: 'mj-count' }, (wd ? '搜索「' + wd + '」' : (typeId ? '分类' : '最新')) + (total ? ' · 共 ' + total + ' 条' : '') + ' · 第 ' + page + ' / ' + pageCount + ' 页')
          ),
          listErr ? errNote(listErr) : null,
          listLoading
            ? h('div', { className: 'mj-empty' }, h('div', { className: 'sm' }, '正在读取片单…'))
            : items.length === 0
              ? h('div', { className: 'mj-empty' }, h('div', { className: 'big' }, listErr ? '没有读到片单' : '这里没有片'), h('div', { className: 'sm' }, listErr ? '可以刷新重试，或返回资源站列表换一个站。' : '换个分类、关键词，或换一个资源站试试。'))
              : h('div', { className: 'mj-grid' }, items.map((it) => h('div', { key: 'vod:' + it.vodId, className: 'mj-card', role: 'button', tabIndex: 0, onClick: () => openDetail(it), onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(it) } } },
                  h(Cover, { src: it.pic, title: it.name, chip: it.remarks || '', dur: '' }),
                  h('p', { className: 'mj-tit', title: it.name }, it.name),
                  h('p', { className: 'mj-sub' },
                    h('span', { className: 'mj-trunc' }, [it.year ? String(it.year) : '', it.typeName || ''].filter(Boolean).join(' · ') || '在线资源'),
                    it.score ? h('b', { className: 'r' }, String(it.score)) : null
                  )
                ))),
          pageCount > 1 ? h('div', { className: 'mj-tv-pager' },
            h('button', { type: 'button', className: 'mj-btn sm', disabled: listLoading || page <= 1, onClick: () => goPage(-1) }, '上一页'),
            h('span', null, '第 ' + page + ' / ' + pageCount + ' 页'),
            h('button', { type: 'button', className: 'mj-btn sm', disabled: listLoading || page >= pageCount, onClick: () => goPage(1) }, '下一页')
          ) : null
        )
      }

      const renderDetail = () => {
        if (detailLoading) return h('div', { className: 'mj-empty' }, h('div', { className: 'sm' }, '正在读取详情…'))
        if (detailErr) return h('div', null, errNote('读取详情失败：' + detailErr), h('div', { style: { height: 12 } }), h('button', { type: 'button', className: 'mj-btn', onClick: () => { setStage('cms'); setDetailErr('') } }, h(Ic, { name: 'back', size: 14 }), '返回片单'))
        if (!detail) return null
        const meta = [detail.year ? String(detail.year) : '', detail.area || '', detail.typeName || '', detail.score ? '评分 ' + detail.score : '', detail.remarks || ''].filter(Boolean)
        return h('div', null,
          h('div', { className: 'mj-toolbar' },
            h('button', { type: 'button', className: 'mj-btn sm', onClick: () => { setStage('cms'); setDetail(null); setDetailErr('') } }, h(Ic, { name: 'back', size: 14 }), '返回片单'),
            h('button', { type: 'button', className: 'mj-btn sm', onClick: () => { setStage('sites'); setDetail(null); setDetailErr('') } }, '换个资源站'),
            h('span', { style: { flex: 1 } }),
            h('span', { className: 'mj-count' }, detail.siteName || (site ? site.name : ''))
          ),
          h('div', { className: 'mj-tv-detail' },
            h('div', { className: 'mj-tv-poster' }, detail.pic ? h('img', { src: detail.pic, alt: '', referrerPolicy: 'no-referrer', onError: (e) => { e.currentTarget.style.display = 'none' } }) : String(detail.title || '幕').slice(0, 1)),
            h('div', { className: 'mj-tv-info' },
              h('h2', null, detail.title),
              h('div', { className: 'mj-tv-meta' }, meta.map((m, i) => h('span', { key: 'm:' + i, className: 'mj-tag' }, m))),
              detail.director ? h('div', { className: 'mj-hint' }, '导演：' + detail.director) : null,
              detail.actors ? h('div', { className: 'mj-hint' }, '主演：' + detail.actors) : null,
              detail.overview ? h('p', { className: 'mj-tv-overview' }, detail.overview) : null,
              detail.ok
                ? h('div', null,
                    h('div', { className: 'mj-hint' }, '播放线路「' + detail.playFrom + '」 · 共 ' + detail.episodes.length + ' 集' + ((detail.lineSummary || []).length > 1 ? '（该站共 ' + detail.lineSummary.length + ' 条线路，已自动选可直连的这条）' : '') + ' · 点一集直接在线播放'),
                    h('div', { className: 'mj-tv-eps' }, detail.episodes.map((e, i) => h('button', { key: 'ep:' + i, type: 'button', className: 'mj-tv-ep', title: e.name, onClick: () => playEpisode(detail, i) }, h(Ic, { name: 'play', size: 12, fill: true }), ' ' + (e.name || ('第 ' + (i + 1) + ' 集')))))
                  )
                : h('div', { className: 'mj-note warn' }, h(Ic, { name: 'warn', size: 15 }), h('span', null, detail.reason || '这个资源站只提供了播放页或爬虫线路，当前版本还不能直接播放。'))
            )
          )
        )
      }

      const titleMain = stage === 'sites' ? '影视配置 · ' + (source ? source.name : '') : stage === 'cms' ? (site ? site.name : '资源站') : (detail ? detail.title : '影片详情')
      const titleSub = stage === 'sites'
        ? '按 TVBox 风格配置读取资源站。能直接播的 CMS 采集站可以在线搜索、选片、分集播放；需要爬虫内核的会标明暂不支持。'
        : stage === 'cms'
          ? '选择分类或搜索片名，点海报查看详情与选集。'
          : '简介来自该资源站，播放地址有时效性；播不了的线路会在播放器里给出说明。'
      const extra = stage === 'cms'
        ? h('button', { type: 'button', className: 'mj-btn sm', onClick: () => { setStage('sites'); setDetail(null) } }, h(Ic, { name: 'back', size: 14 }), '换资源站')
        : null

      return h('div', { className: 'mj-page' },
        head(titleMain, titleSub, extra),
        stage === 'sites' ? renderSites() : stage === 'cms' ? renderCms() : renderDetail()
      )
    }

    // ---------------- 设置 ----------------
    function SettingsView({ snap, post, toast, openBrowse, openWelcome, setSnap, refresh }) {
      const cfg = snap.config
      const ff = snap.ffmpeg
      const dl = ff.download || {}
      const [pathDraft, setPathDraft] = useState(cfg.libraryPath || '')
      useEffect(() => { setPathDraft(cfg.libraryPath || '') }, [cfg.libraryPath])
      const saveSettings = async (patch) => { try { await post('saveSettings', { patch }) } catch (e) { toast('err', String(e.message || e)) } }
      const applyPath = async (p) => {
        try {
          const data = await post('setLibraryPath', { path: p })
          toast('ok', '视频库已设置：' + p)
          setSnap(data.snapshot)
        } catch (e) { toast('err', String(e.message || e)) }
      }
      const installing = Boolean(dl.active)
      return h('div', { className: 'mj-page' },
        h('div', { className: 'mj-pagehead' }, h('div', null, h('h1', null, '设置'), h('p', null, '视频库、元数据、播放与记录的偏好，都保存在本机。'))),
        h('div', { className: 'mj-set' },
          h('section', { className: 'mj-setcard' },
            h('h3', null, h(Ic, { name: 'folder', size: 17 }), '视频库', h('small', null, '全部设置存在 ' + snap.dataDir)),
            h('div', { className: 'body' },
              h('div', { className: 'mj-field' },
                h('label', { className: 'mj-label' }, '视频库路径'),
                h('div', { className: 'mj-inline-form' },
                  h('input', { className: 'mj-input', value: pathDraft, placeholder: '选择一个文件夹作为视频库', onChange: (e) => setPathDraft(e.target.value) }),
                  h('button', { type: 'button', className: 'mj-btn', onClick: () => openBrowse({ mode: 'dir', title: '选择视频库文件夹', start: pathDraft || snap.defaultLibraryPath || '', onPick: (p) => setPathDraft(p) }) }, '浏览…'),
                  h('button', { type: 'button', className: 'mj-btn mj-btn-pink', disabled: !pathDraft.trim() || pathDraft.trim() === (cfg.libraryPath || ''), onClick: () => applyPath(pathDraft.trim()) }, pathDraft.trim() === (cfg.libraryPath || '') ? '已生效' : '更改视频库')
                ),
                h('div', { className: 'mj-hint' }, '首次设置后会在视频库里创建 5 个内置分类空文件夹（电视剧、动漫、电影、纪录片、综艺）；库里原有的其他内容不会被自动收录或改动。')
              ),
              h('div', { className: 'mj-divider' }),
              h('div', { className: 'mj-srow' },
                h('div', { className: 'tx' }, h('b', null, '片库统计'), h('span', null, snap.library.stats.categories + ' 个分类 · ' + snap.library.stats.works + ' 部作品 · ' + snap.library.stats.videos + ' 个视频文件')),
                h('div', { className: 'side' }, h('button', { type: 'button', className: 'mj-btn sm', onClick: async () => { try { await post('scan', {}); toast('ok', '已重新扫描视频库') } catch (e) { toast('err', String(e.message || e)) } } }, h(Ic, { name: 'refresh', size: 14 }), '重新扫描'))
              ),
              h('div', { className: 'mj-srow' },
                h('div', { className: 'tx' }, h('b', null, '扫描方式'), h('span', null, '分类文件夹 → 每个作品一个子文件夹（系列可放多集）→ 视频文件；只读取扩展名并交给解析器识别，不改动任何文件。分类根目录里直接放的单片视频也认。'))
              )
            )
          ),
          h('section', { className: 'mj-setcard' },
            h('h3', null, h(Ic, { name: 'pencil', size: 17 }), '视频信息与元数据', h('small', null, '读取优先，修改只写进幕间自己的记录库')),
            h('div', { className: 'body' },
              h('div', { className: 'mj-srow' },
                h('div', { className: 'tx' }, h('b', null, '优先读取文件自带的元数据'), h('span', null, '同目录的 .nfo / poster.jpg / fanart.jpg，其次内嵌的标题、简介、年份等信息；都没有时按文件名推断。')),
                h('div', { className: 'side' }, h(Toggle, { on: Boolean(cfg.settings.useNfo), title: '读取 nfo', onChange: (v) => saveSettings({ useNfo: v }) }))
              ),
              h('div', { className: 'mj-srow' },
                h('div', { className: 'tx' }, h('b', null, '从文件名识别标题与季集'), h('span', null, '如 S01E02、第 2 集、01.mp4 → 自动识别标题与顺序；识别不准随时可以手动改。')),
                h('div', { className: 'side' }, h(Toggle, { on: Boolean(cfg.settings.parseFilename), title: '识别文件名', onChange: (v) => saveSettings({ parseFilename: v }) }))
              ),
              h('div', { className: 'mj-srow' },
                h('div', { className: 'tx' }, h('b', null, '你手动改的信息永远优先'), h('span', null, '保存在记录库（' + snap.dataDir + '\\records.json，不改视频、不写 .nfo、不改图片、不覆盖内嵌元数据）；可在「编辑信息」里一键恢复为自动识别结果。作品和系列里的每个子视频都可以单独编辑。'))
              )
            )
          ),
          h('section', { className: 'mj-setcard' },
            h('h3', null, h(Ic, { name: 'play', size: 17 }), '播放'),
            h('div', { className: 'body' },
              h('div', { className: 'mj-srow' },
                h('div', { className: 'tx' }, h('b', null, '自动连播下一集'), h('span', null, '系列作品在详情页和播放器右侧都能单独打开或关闭。')),
                h('div', { className: 'side' }, h(Toggle, { on: Boolean(cfg.settings.autoNext), title: '自动连播', onChange: (v) => saveSettings({ autoNext: v }) }))
              ),
              h('div', { className: 'mj-srow' },
                h('div', { className: 'tx' }, h('b', null, '默认音量'), h('span', null, '进入播放器时的初始音量。')),
                h('div', { className: 'side' }, h('select', { className: 'mj-select', value: String(typeof cfg.settings.defaultVolume === 'number' ? cfg.settings.defaultVolume : 1), onChange: (e) => saveSettings({ defaultVolume: Number(e.target.value) }), 'aria-label': '默认音量' },
                  h('option', { value: '1' }, '100%'), h('option', { value: '0.75' }, '75%'), h('option', { value: '0.5' }, '50%'), h('option', { value: '0.25' }, '25%'), h('option', { value: '0' }, '静音')
                ))
              ),
              h('div', { className: 'mj-srow' },
                h('div', { className: 'tx' }, h('b', null, '自动加载字幕'), h('span', null, '播放时优先选择中文字幕：同目录同名的外挂字幕（.srt / .vtt / .ass / .ssa 等）、视频内嵌的文字字幕，以及 HLS 流自带字幕；也可以在播放器底部「字幕」菜单里随时切换或关闭。没有字幕的片源不受影响。')),
                h('div', { className: 'side' }, h(Toggle, { on: cfg.settings.subtitleAuto !== false, title: '自动加载字幕', onChange: (v) => saveSettings({ subtitleAuto: v }) }))
              ),
              h('div', { className: 'mj-srow' },
                h('div', { className: 'tx' }, h('b', null, '字幕样式'), h('span', null, '字号、文字颜色与背景只影响幕间里的显示，不改字幕文件；下次打开播放器继续生效。')),
                h('div', { className: 'side' },
                  h('select', { className: 'mj-select', value: cfg.settings.subtitleSize || 'm', 'aria-label': '字幕字号', onChange: (e) => saveSettings({ subtitleSize: e.target.value }) }, h('option', { value: 's' }, '字号：小'), h('option', { value: 'm' }, '字号：中'), h('option', { value: 'l' }, '字号：大'), h('option', { value: 'xl' }, '字号：特大')),
                  h('select', { className: 'mj-select', value: cfg.settings.subtitleColor || 'white', 'aria-label': '字幕颜色', onChange: (e) => saveSettings({ subtitleColor: e.target.value }) }, h('option', { value: 'white' }, '白色'), h('option', { value: 'yellow' }, '黄色'), h('option', { value: 'cyan' }, '青色'), h('option', { value: 'green' }, '绿色')),
                  h('select', { className: 'mj-select', value: cfg.settings.subtitleBg || 'dark', 'aria-label': '字幕背景', onChange: (e) => saveSettings({ subtitleBg: e.target.value }) }, h('option', { value: 'dark' }, '半透明黑底'), h('option', { value: 'black' }, '纯黑底'), h('option', { value: 'none' }, '无背景'))
                )
              ),
              h('div', { className: 'mj-srow' },
                h('div', { className: 'tx' }, h('b', null, '支持的视频格式'), h('span', null, 'MP4 / M4V / WebM / MOV / MKV / AVI / FLV / WMV / TS / M2TS / MTS / MPG / MPEG / OGV / 3GP / RM / RMVB / ASF / VOB 等 22 种扩展名；MP4 与 WebM 通常直接播放，其余格式由插件本地的 ffmpeg 重封装或实时转码后播放，播不了时会自动降级重试。'))
              )
            )
          ),
          h('section', { className: 'mj-setcard' },
            h('h3', null, h(Ic, { name: 'download', size: 17 }), 'ffmpeg 本地运行时', h('small', null, '不写入系统环境变量，不改 PATH')),
            h('div', { className: 'body' },
              h('div', { className: 'mj-srow' },
                h('div', { className: 'tx' },
                  h('b', null, ff.installed ? '已安装 · ' + (ff.version && ff.version.asset ? ff.version.asset.replace('ffmpeg-master-latest-', '').replace(/\.(zip|tar\.xz)$/, '') : 'ffmpeg') : (installing ? '未安装 · 正在下载' : '尚未安装')),
                  h('span', null, ff.installed ? (ff.ffmpegPath + (ff.hasProbe ? '  ·  ffprobe 就绪' : '  ·  缺少 ffprobe')) : (ff.supported ? '首次启用会自动下载到插件数据目录；也可以现在手动下载。' : '当前平台没有可自动下载的静态包，请手动放置：' + snap.dataDir + '\\ffmpeg\\bin\\ffmpeg' + (snap.platform.platform === 'win32' ? '.exe' : '')))
                ),
                h('div', { className: 'side' },
                  h('button', { type: 'button', className: 'mj-btn sm mj-btn-pink', disabled: installing || !ff.supported, onClick: async () => { try { await post('ffmpegInstall', {}); toast('ok', '开始' + (ff.installed ? '更新' : '下载') + ' ffmpeg…') } catch (e) { toast('err', String(e.message || e)) } } }, h(Ic, { name: 'download', size: 14 }), installing ? '处理中…' : (ff.installed ? '检查并更新' : '立即下载安装'))
                )
              ),
              installing ? h('div', null,
                h('div', { className: 'mj-hint', style: { marginBottom: 6 } }, dl.phase === 'extract' ? '下载完成，正在解压…' : ('正在下载 ' + fmtSize(dl.received || 0) + (dl.total ? ' / ' + fmtSize(dl.total) + '（' + (dl.percent || 0) + '%）' : '')))
              ) : null,
              h('div', { className: 'mj-srow' },
                h('div', { className: 'tx' }, h('b', null, '自动检查更新'), h('span', null, '开启后，缺少 ffmpeg 时会在插件启用后自动下载最新版；已安装时不会自动覆盖，点「检查并更新」才会换成最新版。')),
                h('div', { className: 'side' }, h(Toggle, { on: cfg.settings.autoDownloadFfmpeg !== false, title: '自动下载 ffmpeg', onChange: (v) => saveSettings({ autoDownloadFfmpeg: v }) }))
              ),
              dl.error ? h('div', { className: 'mj-note err' }, h(Ic, { name: 'warn', size: 15 }), h('span', null, '上次下载失败：' + dl.error)) : null,
              h('div', { className: 'mj-hint' }, '来源：BtbN/FFmpeg-Builds（GitHub Releases，最新 GPL 静态包）；放在 ' + snap.dataDir + '\\ffmpeg\\bin，只给幕间自己使用。')
            )
          ),
          h('div', { className: 'mj-row', style: { justifyContent: 'space-between', padding: '2px 2px 8px', color: 'var(--mj-dim)', fontSize: 12 } },
            h('span', null, '数据目录：' + snap.dataDir),
            h('button', { type: 'button', className: 'mj-linkbtn dim', onClick: refresh }, '刷新状态')
          )
        )
      )
    }

    // ---------------- 编辑抽屉 / 分类弹窗 / 导入弹窗 / 浏览弹窗 ----------------
    function EditDrawer({ snap, target, onClose, post, toast, refresh }) {
      const isEp = target.type === 'ep'
      const work = target.work
      const ep = target.ep || null
      const cur = isEp ? ep.manual || {} : work.manual || {}
      const auto = isEp ? ep.auto || {} : work.auto || {}
      const curTitle = isEp ? ep.title : work.title
      const curYear = isEp ? ep.year : work.year
      const curRating = isEp ? ep.rating : work.rating
      const curRegion = isEp ? ep.region : work.region
      const curGenres = isEp ? ep.genres : work.genres
      const curOverview = isEp ? ep.overview : work.overview
      const curCover = isEp ? ep.cover : work.cover
      const [f, setF] = useState({
        title: cur.title || '', year: cur.year != null ? String(cur.year) : '', rating: cur.rating != null ? String(cur.rating) : '',
        region: cur.region || '', genres: Array.isArray(curGenres) ? curGenres.join(' / ') : (cur.genres || ''), overview: cur.overview || '',
        cover: cur.cover || '', coverDirty: false,
      })
      const [saving, setSaving] = useState(false)
      const [capturing, setCapturing] = useState(false)
      const [err, setErr] = useState('')
      const fileRef = useRef(null)
      const fetchTime = useRef(0)
      const set = (k, v) => setF((prev) => Object.assign({}, prev, { [k]: v }))
      const save = async () => {
        setSaving(true); setErr('')
        // 只提交用户实际填写/改动的字段；与自动值相同且原来没手动值 → 不提交（避免把自动值固化成手动值）
        const patch = {}
        const put = (k, val, autoVal, curVal) => {
          const wasManual = cur[k] !== undefined
          if (val === '' || val == null) { if (wasManual) patch[k] = ''; return }
          if (!wasManual && String(val) === String(autoVal == null ? '' : autoVal)) return
          if (wasManual && String(val) === String(curVal == null ? '' : curVal)) return
          patch[k] = val
        }
        put('title', f.title.trim(), auto.title != null ? auto.title : (isEp ? ep.auto.title : work.title), curTitle)
        put('year', f.year.trim(), auto.year != null ? auto.year : '', curYear)
        put('rating', f.rating.trim(), auto.rating != null ? auto.rating : '', curRating)
        put('region', f.region.trim(), auto.region || '', curRegion)
        put('genres', f.genres.trim(), Array.isArray(auto.genres) ? auto.genres.join(' / ') : '', Array.isArray(curGenres) ? curGenres.join(' / ') : '')
        put('overview', f.overview.trim(), auto.overview || '', curOverview)
        if (f.coverDirty) {
          if (f.cover === '') patch.cover = ''
          else if (f.cover !== (cur.cover || '')) patch.cover = f.cover
        }
        try {
          if (isEp) await post('saveEpisode', { relPath: ep.relPath, patch })
          else await post('saveWork', { workId: work.id, patch })
          toast('ok', '已保存到幕间的记录库（未改动视频文件与原始元数据）')
          onClose()
        } catch (e) { setErr(String(e.message || e)); setSaving(false) }
      }
      const reset = async () => {
        setSaving(true); setErr('')
        try {
          if (isEp) await post('resetEpisode', { relPath: ep.relPath })
          else await post('resetWork', { workId: work.id })
          toast('ok', '已恢复为自动识别结果')
          onClose()
        } catch (e) { setErr(String(e.message || e)); setSaving(false) }
      }
      const capture = async () => {
        if (capturing) return
        setCapturing(true); setErr('')
        try {
          const t = isEp ? Math.min(10, Math.max(0, (ep.duration || 60) * 0.2)) : (fetchTime.current || 0)
          const data = await post('captureCover', { relPath: isEp ? ep.relPath : work.episodes[0].relPath, time: t })
          if (data.cover) { setF((prev) => Object.assign({}, prev, { cover: data.cover, coverDirty: true })); toast('ok', '已截取一帧作为封面（保存后生效）') }
        } catch (e) { setErr(String(e.message || e)) }
        setCapturing(false)
      }
      const onFile = (e) => {
        const file = e.target.files && e.target.files[0]
        if (!file) return
        if (file.size > 8 * 1024 * 1024) { setErr('图片太大了（超过 8MB），请换一张小一点的'); return }
        const reader = new FileReader()
        reader.onload = () => {
          const img = new Image()
          img.onload = () => {
            // 压到 max 720 宽，jpeg 0.82，避免把大图塞进记录库
            const maxW = 720
            const scale = Math.min(1, maxW / img.width)
            const cv = document.createElement('canvas')
            cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale)
            const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0, cv.width, cv.height)
            try { const url = cv.toDataURL('image/jpeg', 0.82); setF((prev) => Object.assign({}, prev, { cover: url, coverDirty: true })) } catch (err) { setErr('读取图片失败') }
          }
          img.onerror = () => setErr('这不是一张能识别的图片')
          img.src = reader.result
        }
        reader.readAsDataURL(file)
      }
      const placeholderFor = (v, fallback) => (v ? '' : ('自动：' + (fallback == null || fallback === '' ? '无' : String(fallback))))
      return h('div', { className: 'mj-drawer-ov', onMouseDown: (e) => { if (e.target === e.currentTarget) onClose() } },
        h('aside', { className: 'mj-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': '编辑视频信息' },
          h('div', { className: 'mj-drawer-h' },
            h('div', { className: 'mj-row', style: { alignItems: 'flex-start' } },
              h('div', { className: 'mj-grow' },
                h('h3', { className: 'mj-m-title' }, isEp ? '编辑这一集的信息' : '编辑视频信息'),
                h('p', { className: 'mj-m-sub' }, isEp ? ('《' + (work.title || '') + '》· ' + epLabel(ep, target.idx == null ? 0 : target.idx) + ' · 修改只在幕间里生效') : ('《' + (work.title || '') + '》· 修改只在幕间里生效'))
              ),
              h('button', { type: 'button', className: 'mj-m-close', 'aria-label': '关闭', onClick: onClose }, h(Ic, { name: 'close', size: 16 }))
            )
          ),
          h('div', { className: 'mj-drawer-b' },
            h('div', { className: 'mj-note' }, h(Ic, { name: 'info', size: 15 }), h('span', null, '这里的修改只写入插件记录库（records.json），不会覆盖视频内嵌的元数据，也不会改动同目录的 .nfo 或图片。原始值一直保留，可以随时恢复。')),
            h('div', { className: 'mj-field' }, h('label', { className: 'mj-label' }, '标题'), h('input', { className: 'mj-input', value: f.title, placeholder: placeholderFor(f.title, auto.title || curTitle), onChange: (e) => set('title', e.target.value) })),
            h('div', { className: 'mj-grid2' },
              h('div', { className: 'mj-field' }, h('label', { className: 'mj-label' }, '年份'), h('input', { className: 'mj-input', value: f.year, placeholder: placeholderFor(f.year, auto.year), inputMode: 'numeric', onChange: (e) => set('year', e.target.value) })),
              h('div', { className: 'mj-field' }, h('label', { className: 'mj-label' }, '评分（0–10）'), h('input', { className: 'mj-input', value: f.rating, placeholder: placeholderFor(f.rating, auto.rating), inputMode: 'decimal', onChange: (e) => set('rating', e.target.value) }))
            ),
            h('div', { className: 'mj-grid2' },
              h('div', { className: 'mj-field' }, h('label', { className: 'mj-label' }, '地区'), h('input', { className: 'mj-input', value: f.region, placeholder: placeholderFor(f.region, auto.region), onChange: (e) => set('region', e.target.value) })),
              h('div', { className: 'mj-field' }, h('label', { className: 'mj-label' }, '类型', h('span', { className: 'opt' }, '用 / 分隔')), h('input', { className: 'mj-input', value: f.genres, placeholder: placeholderFor(f.genres, Array.isArray(auto.genres) ? auto.genres.join(' / ') : ''), onChange: (e) => set('genres', e.target.value) }))
            ),
            h('div', { className: 'mj-field' }, h('label', { className: 'mj-label' }, '简介'), h('textarea', { className: 'mj-textarea', value: f.overview, placeholder: placeholderFor(f.overview, auto.overview), onChange: (e) => set('overview', e.target.value) })),
            h('div', { className: 'mj-field' },
              h('label', { className: 'mj-label' }, isEp ? '这一集的封面/缩略图' : '封面'),
              h('div', { className: 'mj-cover-edit' },
                h('div', { className: 'pv' }, f.cover ? h('img', { src: f.cover, alt: '封面预览' }) : h('div', { className: 'mj-cover-fallback' }, '未设置封面')),
                h('div', { className: 'acts' },
                  h('button', { type: 'button', className: 'mj-btn sm ghost', disabled: capturing, onClick: capture }, h(Ic, { name: 'film', size: 14 }), capturing ? '截取中…' : '从视频截取一帧'),
                  h('button', { type: 'button', className: 'mj-btn sm ghost', onClick: () => fileRef.current && fileRef.current.click() }, h(Ic, { name: 'upload', size: 14 }), '选择本地图片…'),
                  f.cover ? h('button', { type: 'button', className: 'mj-btn sm ghost', onClick: () => setF((prev) => Object.assign({}, prev, { cover: '', coverDirty: true })) }, '恢复自动封面') : null,
                  h('input', { ref: fileRef, type: 'file', accept: 'image/*', style: { display: 'none' }, onChange: onFile })
                )
              ),
              h('div', { className: 'mj-hint' }, isEp ? '不设置时，这一集沿用作品封面；也可以单独给它截一帧或选一张图。' : '不设置时自动识别：作品文件夹里的 poster.jpg / cover.jpg / <作品名>.jpg 等，其次视频同名的图片。')
            ),
            isEp ? h('div', { className: 'mj-hint' }, '当前文件：' + ep.name + '  ·  ' + epCodecLine(ep)) : h('div', { className: 'mj-hint' }, '当前文件夹：' + (snap.config.libraryPath || '') + '\\' + work.id.split('/').join('\\') + '（改标题不会重命名文件或文件夹）'),
            err ? h('div', { className: 'mj-note err' }, h(Ic, { name: 'warn', size: 15 }), h('span', null, err)) : null
          ),
          h('div', { className: 'mj-drawer-f' },
            h('button', { type: 'button', className: 'mj-btn sm ghost', disabled: saving || !(isEp ? ep.hasManual : work.hasManual), title: '清空手动修改，恢复自动识别', onClick: reset }, h(Ic, { name: 'refresh', size: 14 }), '恢复自动识别'),
            h('span', { style: { flex: 1 } }),
            h('button', { type: 'button', className: 'mj-btn', onClick: onClose }, '取消'),
            h('button', { type: 'button', className: 'mj-btn mj-btn-pink', disabled: saving, onClick: save }, h(Ic, { name: 'check', size: 14 }), saving ? '保存中…' : '保存到记录库')
          )
        )
      )
    }

    function NameModal({ title, sub, icon, label, placeholder, initial, confirmText, onClose, onConfirm, hint }) {
      const [name, setName] = useState(initial || '')
      const [err, setErr] = useState('')
      const [busy, setBusy] = useState(false)
      const submit = async () => {
        const v = name.trim()
        if (!v) { setErr('名称不能为空'); return }
        if (/[\\/:*?"<>|]/.test(v)) { setErr('名称里不能包含 \\ / : * ? " < > | 这些字符'); return }
        setBusy(true); setErr('')
        try { await onConfirm(v) } catch (e) { setErr(String(e.message || e)); setBusy(false) }
      }
      return h(Modal, {
        title, sub, icon: icon || 'folder', onClose, size: 'narrow',
        foot: [
          h('button', { key: 'c', type: 'button', className: 'mj-btn ghost', onClick: onClose }, '取消'),
          h('button', { key: 'o', type: 'button', className: 'mj-btn mj-btn-pink', disabled: busy, onClick: submit }, busy ? '处理中…' : (confirmText || '确定')),
        ],
      },
        h('div', { className: 'mj-field' }, h('label', { className: 'mj-label' }, label || '名称'), h('input', { className: 'mj-input', value: name, autoFocus: true, placeholder, onChange: (e) => { setName(e.target.value); setErr('') }, onKeyDown: (e) => { if (e.key === 'Enter') submit() } })),
        hint ? h('div', { className: 'mj-hint' }, hint) : null,
        err ? h('div', { className: 'mj-note err' }, h(Ic, { name: 'warn', size: 15 }), h('span', null, err)) : null
      )
    }

    function ConfirmModal({ title, sub, message, confirmText, danger, onClose, onConfirm, note }) {
      const [busy, setBusy] = useState(false)
      const [err, setErr] = useState('')
      return h(Modal, {
        title, sub, icon: danger ? 'warn' : 'info', iconCls: danger ? '' : 'blue', onClose, size: 'narrow',
        foot: [
          h('button', { key: 'c', type: 'button', className: 'mj-btn ghost', onClick: onClose }, '取消'),
          h('button', { key: 'o', type: 'button', className: 'mj-btn ' + (danger ? 'danger' : 'mj-btn-pink'), disabled: busy, onClick: async () => { setBusy(true); setErr(''); try { await onConfirm() } catch (e) { setErr(String(e.message || e)); setBusy(false) } } }, busy ? '处理中…' : (confirmText || '确定')),
        ],
      },
        h('div', { className: 'mj-hint', style: { fontSize: 13, color: 'var(--mj-text)' } }, message),
        note ? h('div', { className: 'mj-note' }, h(Ic, { name: 'info', size: 15 }), h('span', null, note)) : null,
        err ? h('div', { className: 'mj-note err' }, h(Ic, { name: 'warn', size: 15 }), h('span', null, err)) : null
      )
    }

    function ImportModal({ snap, initCategory, onClose, post, toast, browse, refresh }) {
      const works = snap.library.works
      const cats = snap.config.categories || []
      const [tab, setTab] = useState('import') // import | move
      const [src, setSrc] = useState('')
      const [cat, setCat] = useState(initCategory || (cats[0] && cats[0].name) || '')
      const [mode, setMode] = useState('single')
      const [target, setTarget] = useState('')
      const [folderName, setFolderName] = useState('')
      const [moveWorkId, setMoveWorkId] = useState(works[0] ? works[0].id : '')
      const [moveCat, setMoveCat] = useState(cats[0] ? cats[0].name : '')
      const [busy, setBusy] = useState(false)
      const [err, setErr] = useState('')
      const [undo, setUndo] = useState(null)
      const seriesCandidates = works.filter((w) => w.kind === 'folder' && w.category === cat)
      const srcBase = src.trim() ? src.trim().replace(/[\\/]+$/, '').split(/[\\/]/).pop() : '作品名'
      const safeName = (s) => s.replace(/[\\/:*?"<>|]/g, '_').trim() || '未命名'
      const previewTail = mode === 'series' ? (target ? target.split('/').slice(1).join('/') : safeName(folderName || srcBase)) : safeName(folderName || srcBase.replace(/\.[^.]+$/, ''))
      const libRoot = (snap.config.libraryPath || '').replace(/[\\/]+$/, '')
      const preview = libRoot ? (libRoot + '\\' + cat + '\\' + previewTail + '\\') : '—'
      const doImport = async () => {
        setErr(''); setBusy(true)
        try {
          const data = await post('import', { sourcePath: src.trim(), category: cat, mode, targetWorkId: mode === 'series' ? target : '', newFolderName: mode === 'series' ? folderName : '' })
          setUndo({ token: data.undoToken, workId: data.workId, moves: data.moves ? data.moves.length : 0 })
          toast('ok', '已移入视频库 · 5 分钟内可撤销')
          setBusy(false)
          if (refresh) refresh()
        } catch (e) { setErr(String(e.message || e)); setBusy(false) }
      }
      const doUndo = async () => {
        if (!undo) return
        setBusy(true); setErr('')
        try { await post('undoImport', { token: undo.token }); toast('ok', '已撤销，文件已搬回原位置'); onClose() } catch (e) { setErr(String(e.message || e)); setBusy(false) }
      }
      const doMove = async () => {
        setErr(''); setBusy(true)
        try { await post('moveWork', { workId: moveWorkId, category: moveCat }); toast('ok', '已移动到「' + moveCat + '」'); onClose() } catch (e) { setErr(String(e.message || e)); setBusy(false) }
      }
      return h(Modal, {
        title: undo ? '导入完成' : '导入 / 移动视频', sub: undo ? '把它收进视频库，按分类和系列整理好。' : '把别处的视频收进视频库，按分类和系列整理好。', icon: 'upload', onClose, size: 'wide',
        foot: undo
          ? [h('button', { key: 'u', type: 'button', className: 'mj-btn', disabled: busy, onClick: doUndo }, h(Ic, { name: 'refresh', size: 14 }), '撤销这次导入'), h('button', { key: 'd', type: 'button', className: 'mj-btn mj-btn-pink', onClick: onClose }, '完成')]
          : tab === 'import'
            ? [h('button', { key: 'c', type: 'button', className: 'mj-btn ghost', onClick: onClose }, '取消'), h('button', { key: 'o', type: 'button', className: 'mj-btn mj-btn-pink', disabled: busy || !src.trim() || !cat, onClick: doImport }, h(Ic, { name: 'check', size: 14 }), busy ? '正在移动…' : '确认导入')]
            : [h('button', { key: 'c', type: 'button', className: 'mj-btn ghost', onClick: onClose }, '取消'), h('button', { key: 'o', type: 'button', className: 'mj-btn mj-btn-pink', disabled: busy || !moveWorkId || !moveCat, onClick: doMove }, busy ? '正在移动…' : '确认移动')]
      },
        undo
          ? h('div', null,
              h('div', { className: 'mj-note ok' }, h(Ic, { name: 'check', size: 15 }), h('span', null, '已移动 ' + undo.moves + ' 项，作品 ' + undo.workId + ' 已入库。')),
              h('div', { className: 'mj-hint' }, '5 分钟内可点「撤销这次导入」把文件搬回原位置；超时后如需还原请在文件管理器里手动移回。')
            )
          : [
              h('div', { key: 'seg', className: 'mj-seg' },
                h('button', { type: 'button', className: tab === 'import' ? 'on' : '', onClick: () => { setTab('import'); setErr('') } }, h(Ic, { name: 'upload', size: 14 }), '从电脑导入'),
                h('button', { type: 'button', className: tab === 'move' ? 'on' : '', onClick: () => { setTab('move'); setErr('') } }, h(Ic, { name: 'folder', size: 14 }), '移动片库内视频')
              ),
              tab === 'import' ? h('div', { key: 'imp', style: { display: 'flex', flexDirection: 'column', gap: 13 } },
                h('div', { className: 'mj-field' },
                  h('label', { className: 'mj-label' }, '来源路径'),
                  h('div', { className: 'mj-inline-form' },
                    h('input', { className: 'mj-input', value: src, placeholder: 'D:\\Downloads\\某部电影.mkv 或文件夹路径', onChange: (e) => { setSrc(e.target.value); setErr('') } }),
                    h('button', { type: 'button', className: 'mj-btn', onClick: () => browse({ mode: 'any', title: '选择要导入的视频或文件夹', start: '', onPick: (p) => setSrc(p) }) }, '浏览…')
                  ),
                  h('div', { className: 'mj-hint' }, '单个视频文件，或者装着一部作品的文件夹都可以填。文件夹里的所有视频会归入同一部作品。')
                ),
                h('div', { className: 'mj-field' },
                  h('label', { className: 'mj-label' }, '目标分类'),
                  h('select', { className: 'mj-select', style: { width: '100%' }, value: cat, onChange: (e) => { setCat(e.target.value); setTarget(''); setErr('') } }, cats.map((c) => h('option', { key: c.name, value: c.name }, c.name))),
                  cats.length === 0 ? h('div', { className: 'mj-hint' }, '还没有分类？先取消，去片库点「添加分类」。') : null
                ),
                h('div', { className: 'mj-field' },
                  h('label', { className: 'mj-label' }, '整理方式'),
                  h('label', { className: 'mj-radio' + (mode === 'single' ? ' on' : '') },
                    h('input', { type: 'radio', name: 'mj-mode', checked: mode === 'single', onChange: () => { setMode('single'); setErr('') } }),
                    h('div', null, h('div', { className: 'mj-radio-main' }, '单独成片 · 一个文件夹放一个视频'), h('div', { className: 'mj-radio-sub' }, '在所选分类下新建「作品名」文件夹，把视频（或整个视频文件夹）移进去。适合电影、纪录片、单集。'))
                  ),
                  h('label', { className: 'mj-radio' + (mode === 'series' ? ' on' : '') },
                    h('input', { type: 'radio', name: 'mj-mode', checked: mode === 'series', onChange: () => { setMode('series'); setErr('') } }),
                    h('div', null, h('div', { className: 'mj-radio-main' }, '加入系列 · 多集放同一个文件夹'), h('div', { className: 'mj-radio-sub' }, '同一系列的剧集放在一起，按文件名自然排序后顺序播放。可并入已有系列，或新建系列文件夹。'))
                  )
                ),
                mode === 'series' ? h('div', { key: 'ser', className: 'mj-grid2' },
                  h('div', { className: 'mj-field' },
                    h('label', { className: 'mj-label' }, '并入已有系列', h('span', { className: 'opt' }, '可选')),
                    h('select', { className: 'mj-select', style: { width: '100%' }, value: target, onChange: (e) => { setTarget(e.target.value); setErr('') } },
                      h('option', { value: '' }, seriesCandidates.length ? '— 新建一个系列文件夹 —' : '— 新建系列文件夹（该分类暂无作品）—'),
                      seriesCandidates.map((w) => h('option', { key: w.id, value: w.id }, w.title + '（' + w.episodes.length + ' 集）'))
                    )
                  ),
                  h('div', { className: 'mj-field' },
                    h('label', { className: 'mj-label' }, '新系列文件夹名', h('span', { className: 'opt' }, target ? '已并入，忽略此项' : '留空则用来源名')),
                    h('input', { className: 'mj-input', value: folderName, disabled: Boolean(target), placeholder: '例如：雾起长街', onChange: (e) => setFolderName(e.target.value) })
                  )
                ) : h('div', { key: 'fld', className: 'mj-field' },
                  h('label', { className: 'mj-label' }, '作品文件夹名', h('span', { className: 'opt' }, '留空则用来源名')),
                  h('input', { className: 'mj-input', value: folderName, placeholder: '例如：雾起长街', onChange: (e) => setFolderName(e.target.value) })
                ),
                h('div', { className: 'mj-field' }, h('label', { className: 'mj-label' }, '移动后位置'), h('input', { className: 'mj-input mj-mono', value: preview, readOnly: true, style: { color: 'var(--mj-muted)' } })),
                h('div', { className: 'mj-note warn' }, h(Ic, { name: 'upload', size: 15 }), h('span', null, '文件会被「移动」进视频库（不是复制）。同盘是原子改名，跨盘先复制、校验大小再删除原文件；完成后的 5 秒内可点「撤销这次导入」。'))
              ) : h('div', { key: 'mv', style: { display: 'flex', flexDirection: 'column', gap: 13 } },
                works.length === 0 ? h('div', { className: 'mj-empty' }, h('div', { className: 'sm' }, '视频库里还没有作品可以移动。')) : [
                  h('div', { key: 'f1', className: 'mj-field' }, h('label', { className: 'mj-label' }, '要移动的作品'),
                    h('select', { className: 'mj-select', style: { width: '100%' }, value: moveWorkId, onChange: (e) => { const w = works.find((x) => x.id === e.target.value); setMoveWorkId(e.target.value); if (w) setMoveCat(w.category) } },
                      works.map((w) => h('option', { key: w.id, value: w.id }, '[' + w.category + '] ' + w.title + (w.series ? '（' + w.episodes.length + ' 集）' : '')))
                    )
                  ),
                  h('div', { key: 'f2', className: 'mj-field' }, h('label', { className: 'mj-label' }, '移动到分类'),
                    h('select', { className: 'mj-select', style: { width: '100%' }, value: moveCat, onChange: (e) => setMoveCat(e.target.value) }, cats.map((c) => h('option', { key: c.name, value: c.name }, c.name)))
                  ),
                  h('div', { key: 'note', className: 'mj-note' }, h(Ic, { name: 'move', size: 15 }), h('span', null, '会把整个作品文件夹（含里面的视频、NFO、海报）移到目标分类下，播放进度与编辑信息随之迁移。'))
                ]
              ),
              err ? h('div', { key: 'err', className: 'mj-note err' }, h(Ic, { name: 'warn', size: 15 }), h('span', null, err)) : null
            ]
      )
    }

    // 通用的浏览选择器：mode='dir' | 'video' | 'any'
    function BrowseModal({ mode, title, start, onPick, onClose, post, toast }) {
      const [cur, setCur] = useState(null)
      const [path, setPath] = useState(start || '')
      const [sel, setSel] = useState('')
      const [err, setErr] = useState('')
      const [loading, setLoading] = useState(false)
      const load = useCallback(async (p) => {
        setLoading(true); setErr('')
        try {
          const data = await post('browse', { path: p || '' })
          setCur(data)
        } catch (e) { setErr(String(e.message || e)); setCur(null) }
        setLoading(false)
      }, [post])
      useEffect(() => { load(start || '') }, [])
      const nav = (p) => { setPath(p); setSel(''); load(p) }
      const pickDir = () => { if (cur) onPick(cur.path) }
      const pickFile = (f) => {
        setSel(f.path)
        if (mode === 'video') { onPick(f.path) }
      }
      const ok = () => {
        if (sel) { onPick(sel); return }
        if (cur) {
          if (mode === 'dir') { onPick(cur.path); return }
          if (mode === 'any') { onPick(cur.path); return }
        }
      }
      const canOk = Boolean(sel || (cur && (mode === 'dir' || mode === 'any')))
      return h(Modal, {
        title: title || '选择文件夹', sub: mode === 'dir' ? '进入目标文件夹后点「选择此文件夹」。' : '点文件夹进入；点视频文件选中，或直接选择当前文件夹。', icon: 'folder', onClose, size: 'wide',
        foot: [
          h('button', { key: 'c', type: 'button', className: 'mj-btn ghost', onClick: onClose }, '取消'),
          h('button', { key: 'o', type: 'button', className: 'mj-btn mj-btn-pink', disabled: !canOk, onClick: ok }, sel ? '选择这个视频' : (mode === 'video' ? '选择这个视频' : '选择此文件夹')),
        ],
      },
        h('div', { className: 'mj-row', style: { flexWrap: 'wrap' } },
          h('button', { type: 'button', className: 'mj-btn sm', disabled: !cur || !cur.parent, onClick: () => nav(cur.parent) }, h(Ic, { name: 'back', size: 14 }), '上一级'),
          (cur ? cur.roots || [] : []).map((r) => h('button', { key: r, type: 'button', className: 'mj-btn sm ghost', onClick: () => nav(r) }, r)),
          h('button', { type: 'button', className: 'mj-btn sm ghost', onClick: () => load(path) }, h(Ic, { name: 'refresh', size: 14 }), '刷新')
        ),
        h('div', { className: 'mj-crumbs' }, cur ? cur.path : (loading ? '读取中…' : '')),
        cur ? h('div', { className: 'mj-blist' },
          (cur.dirs || []).length === 0 && (cur.files || []).length === 0 ? h('div', { className: 'mj-hint', style: { padding: 14 } }, '这个文件夹是空的') : null,
          (cur.dirs || []).map((d) => h('button', { key: d.path, type: 'button', className: 'mj-brow dir', onClick: () => nav(d.path) }, h(Ic, { name: 'folder', size: 16 }), h('span', { className: 'nm' }, d.name), h(Ic, { name: 'move', size: 14 }))),
          (cur.files || []).map((f) => h('button', { key: f.path, type: 'button', className: 'mj-brow' + (sel === f.path ? ' sel' : ''), onClick: () => pickFile(f) }, h(Ic, { name: 'film', size: 16 }), h('span', { className: 'nm' }, f.name), h('span', { className: 'sz' }, fmtSize(f.size))))
        ) : null,
        err ? h('div', { className: 'mj-note err' }, h(Ic, { name: 'warn', size: 15 }), h('span', null, err)) : null,
        sel ? h('div', { className: 'mj-hint' }, '已选：' + sel) : (mode === 'any' ? h('div', { className: 'mj-hint' }, '提示：直接点「选择此文件夹」会把当前文件夹整体作为一个作品移入；也可以点开文件夹后点某个视频文件。') : null)
      )
    }

    // ---------------- 主组件 ----------------
    function App() {
      const [snap, setSnap] = useState(null)
      const [bootErr, setBootErr] = useState('')
      const [view, setView] = useState('home')
      const [workId, setWorkId] = useState('')
      const [epRel, setEpRel] = useState('')
      const [filter, setFilter] = useState('')
      const [search, setSearch] = useState('')
      const [sort, setSort] = useState('recent')
      const [toast, setToast] = useState(null)
      const toastTimer = useRef(0)
      const [modal, setModal] = useState(null) // {type, ...}
      const [drawer, setDrawer] = useState(null)
      const [player, setPlayer] = useState(null) // {work, idx, ep, startAt, key, mode}
      const [returnTo, setReturnTo] = useState('home')
      const [welcomeBusy, setWelcomeBusy] = useState(false)
      const [welcomeErr, setWelcomeErr] = useState('')
      const [dav, setDav] = useState(null) // {sourceId, path, items, loading, error}
      const [tvboxState, setTvboxState] = useState(null) // {sourceId}

      const showToast = useCallback((kind, msg) => {
        setToast({ kind, msg })
        if (toastTimer.current) clearTimeout(toastTimer.current)
        toastTimer.current = setTimeout(() => setToast(null), 3600)
      }, [])

      const applySnapshot = useCallback((s) => { if (s) setSnap(s) }, [])
      const getState = useCallback(async () => {
        try {
          const res = await fetch(API + '/state', { credentials: 'same-origin' })
          const data = await res.json()
          if (!data.ok) throw new Error(data.error || '读取失败')
          setSnap(data.snapshot); setBootErr('')
          return data.snapshot
        } catch (e) { setBootErr(String((e && e.message) || e)); return null }
      }, [])
      const post = useCallback(async (action, payload) => {
        let res
        try {
          res = await fetch(API + '/action', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ action }, payload || {})) })
        } catch (e) { throw new Error('连接不到幕间宿主：' + String((e && e.message) || e)) }
        let data = null
        try { data = await res.json() } catch (e) { data = null }
        if (!data) throw new Error('宿主返回异常（HTTP ' + res.status + '）')
        if (data.snapshot) setSnap(data.snapshot)
        if (!res.ok || data.ok === false) throw new Error(data.error || ('操作失败（HTTP ' + res.status + '）'))
        return data
      }, [])

      useEffect(() => {
        getState()
        const t = setInterval(() => { getState() }, 5000)
        return () => { clearInterval(t); if (toastTimer.current) clearTimeout(toastTimer.current) }
      }, [getState])

      // ffmpeg 下载中：加快轮询
      const dlActive = Boolean(snap && snap.ffmpeg && snap.ffmpeg.download && snap.ffmpeg.download.active)
      useEffect(() => {
        if (!dlActive) return undefined
        const t = setInterval(() => { getState() }, 1500)
        return () => clearInterval(t)
      }, [dlActive, getState])
      // 下载刚完成时提示一下
      const wasDl = useRef(false)
      useEffect(() => {
        if (dlActive) { wasDl.current = true }
        else if (wasDl.current) {
          wasDl.current = false
          if (snap && snap.ffmpeg && snap.ffmpeg.installed) showToast('ok', 'ffmpeg 已就绪，现在可以播放各种格式了')
          else if (snap && snap.ffmpeg && snap.ffmpeg.download && snap.ffmpeg.download.error) showToast('err', 'ffmpeg 下载失败：' + snap.ffmpeg.download.error)
        }
      }, [dlActive, snap, showToast])

      const saveProgress = useCallback(async (key, position, duration, extra, endedFlag) => {
        try {
          await post('saveProgress', { key, position: endedFlag ? 0 : position, duration, extra: extra || undefined })
        } catch { /* 静默：进度保存失败不打断播放 */ }
      }, [post])
      const clearProgress = useCallback(async (key) => { try { await post('clearProgress', { key }) } catch { /* ignore */ } }, [post])
      const toggleAutoNext = useCallback(async (v) => { try { await post('saveSettings', { patch: { autoNext: v } }) } catch (e) { showToast('err', String(e.message || e)) } }, [post, showToast])

      const work = useMemo(() => (snap ? snap.library.works.find((w) => w.id === workId) || null : null), [snap, workId])

      const openWork = (w) => { setWorkId(w.id); setReturnTo('home'); setView('detail'); scrollTop() }
      const scrollTop = () => { const el = document.getElementById('mjScroll'); if (el) el.scrollTop = 0 }

      const playWork = useCallback((w, rel, startAt) => {
        if (!w || !w.episodes || !w.episodes.length) return
        let idx = 0
        if (rel) { const i = w.episodes.findIndex((e) => e.relPath === rel); if (i >= 0) idx = i }
        const ep = w.episodes[idx]
        setPlayer({ work: w, idx, ep, startAt: Number(startAt) || 0, key: ep.relPath, title: w.title + (w.series ? ' · ' + epLabel(ep, idx) : ''), series: w.series })
        setView('player')
      }, [])
      const playEp = useCallback((w, idx, startAt) => {
        const ep = w.episodes[idx]
        if (!ep) return
        setPlayer({ work: w, idx, ep, startAt: Number(startAt) || 0, key: ep.relPath, title: w.title + (w.series ? ' · ' + epLabel(ep, idx) : ''), series: w.series })
      }, [])
      const playRemote = useCallback((source, item) => {
        // item 可能是事件对象（列表卡片试播）
        const isEvent = item && (item.nativeEvent || item.target || item.preventDefault)
        let path = '/'
        let name = source.name
        if (!isEvent && item) { path = item.path; name = item.name }
        const ext = (name.match(/\.[^.]+$/) || [''])[0].toLowerCase()
        const ep = {
          relPath: source.id + ':' + path, name, ext, title: name.replace(/\.[^.]+$/, ''), duration: 0, width: 0, height: 0, vcodec: '', acodec: '', container: '', size: 0,
          stream: { kind: source.kind === 'webdav' ? 'dav' : 'direct', sourceId: source.id, path, url: source.url },
        }
        const key = source.kind === 'webdav' ? ('dav:' + source.id + ':' + path) : ('http:' + source.url)
        const prev = snap.records.progress[key]
        const w = { id: 'remote:' + source.id, kind: 'remote', category: source.name, title: name.replace(/\.[^.]+$/, ''), series: false, episodes: [ep], overview: '网络源：' + source.name + (source.kind === 'webdav' ? ' · ' + path : ''), cover: '' }
        setPlayer({ work: w, idx: 0, ep, startAt: prev && prev.position > 3 ? prev.position : 0, key, title: name, series: false })
        setReturnTo(source.kind === 'webdav' ? 'dav' : 'network')
        setView('player')
      }, [snap])
      const resumeRemote = useCallback((key, r) => {
        const st = r.stream || {}
        const source = (snap.config.sources || []).find((s) => s.id === st.sourceId) || { id: st.sourceId, name: '网络源', kind: st.kind === 'dav' ? 'webdav' : 'direct', url: st.url || '' }
        const name = st.path ? (st.path.split('/').pop() || r.title || '网络源') : (r.title || '网络源')
        const ext = (name.match(/\.[^.]+$/) || [''])[0].toLowerCase()
        let stream
        if (st.kind === 'dav') stream = { kind: 'dav', sourceId: st.sourceId, path: st.path }
        else if (st.kind === 'hls' || st.kind === 'http') stream = { kind: st.kind, sourceId: st.sourceId, url: st.url, siteKey: st.siteKey, vodId: st.vodId }
        else stream = { kind: 'direct', sourceId: st.sourceId, url: st.url }
        const ep = { relPath: key, name, ext, title: name.replace(/\.[^.]+$/, ''), duration: r.duration || 0, stream }
        const w = { id: 'remote:' + key, kind: 'remote', category: '网络源', title: r.title || name.replace(/\.[^.]+$/, ''), series: false, episodes: [ep], overview: '网络源 · 继续观看', cover: '' }
        setPlayer({ work: w, idx: 0, ep, startAt: r.position || 0, key, title: r.title || name, series: false })
        setReturnTo('home')
        setView('player')
      }, [snap])

      const openTvbox = useCallback((source) => {
        setTvboxState({ sourceId: source.id })
        setReturnTo('network')
        setView('tvbox')
        scrollTop()
      }, [])
      const playTvbox = useCallback((w, rel, startAt) => {
        if (!w || !w.episodes || !w.episodes.length) return
        let i = 0
        if (rel) { const k = w.episodes.findIndex((e) => e.relPath === rel); if (k >= 0) i = k }
        const ep = w.episodes[i]
        setPlayer({ work: w, idx: i, ep, startAt: Number(startAt) || 0, key: ep.relPath, title: w.title + (w.series ? ' · ' + epLabel(ep, i) : ''), series: w.series })
        setReturnTo('tvbox')
        setView('player')
      }, [])
      const exitPlayer = useCallback(() => {
        const to = returnTo
        setPlayer(null)
        if (to === 'detail' && workId) setView('detail')
        else if (to === 'dav') setView('dav')
        else if (to === 'tvbox' && tvboxState) setView('tvbox')
        else if (to === 'network') setView('network')
        else setView('home')
      }, [returnTo, workId, tvboxState])

      const openDav = useCallback(async (source, p) => {
        setView('dav')
        setDav({ sourceId: source.id, path: p || '/', items: [], loading: true, error: '' })
        try {
          const data = await post('davList', { sourceId: source.id, path: p || '/' })
          setDav({ sourceId: source.id, path: data.path || p || '/', items: data.items || [], loading: false, error: '' })
        } catch (e) { setDav({ sourceId: source.id, path: p || '/', items: [], loading: false, error: String(e.message || e) }) }
      }, [post])

      // 点网络源卡片 = 直接进入：TVBox 进资源站、WebDAV 进目录浏览、直链/HLS 直接播放
      const openSource = useCallback((source) => {
        if (!source) return
        if (!source.enabled) { showToast('err', '「' + source.name + '」已停用，先启用再进入'); return }
        if (source.kind === 'tvbox') { openTvbox(source); return }
        if (source.kind === 'webdav') { openDav(source, '/'); return }
        playRemote(source)
      }, [openTvbox, openDav, playRemote, showToast])

      const confirmDeleteCat = (name) => setModal({ type: 'confirm', title: '删除分类「' + name + '」', message: '会删除视频库里的分类文件夹「' + name + '」。只有空分类才能删除；里面还有作品时会被拒绝，请先把作品移到其他分类。', confirmText: '删除这个分类', danger: true, onConfirm: async () => { await post('deleteCategory', { name }); showToast('ok', '已删除分类「' + name + '」'); if (filter === name) setFilter(''); setModal(null) } })

      if (!snap) {
        return h('div', { className: 'mj-root' }, h('style', null, CSS),
          h('div', { className: 'mj-boot' }, h('div', { className: 'mark' }, '幕'), h('div', null, bootErr ? '幕间暂时连不上宿主：' + bootErr : '正在布置放映厅…'), bootErr ? h('button', { type: 'button', className: 'mj-btn', onClick: getState }, '重试') : null)
        )
      }

      const cfg = snap.config
      const tabs = [
        { key: 'home', label: '首页', icon: 'home' },
        { key: 'library', label: '片库', icon: 'film' },
        { key: 'network', label: '网络源', icon: 'globe' },
        { key: 'settings', label: '设置', icon: 'gear' },
      ]
      const activeTab = view === 'detail' ? (returnTo === 'home' && false ? 'library' : 'library') : (view === 'dav' || view === 'tvbox') ? 'network' : view
      const goTab = (k) => { setView(k); if (k === 'home') setReturnTo('home'); scrollTop() }
      const openBrowse = (opts) => setModal(Object.assign({ type: 'browse' }, opts))
      const onSearch = (e) => { setSearch(e.target.value); if (view !== 'library' && view !== 'player' && view !== 'dav') setView('library') }

      const renderBody = () => {
        if (view === 'player' && player) {
          return h(PlayerView, { snap, session: player, onExit: exitPlayer, playEp, saveProgress, clearProgress, toggleAutoNext, postAction: post })
        }
        if (view === 'detail') {
          if (!work) return h('div', { className: 'mj-scroll', id: 'mjScroll' }, h('div', { className: 'mj-page' }, h('div', { className: 'mj-empty' }, h('div', { className: 'big' }, '找不到这部作品'), h('div', { className: 'sm' }, '它可能被移走或删除了。'), h('button', { type: 'button', className: 'mj-btn', onClick: () => setView('library') }, '回到片库'))))
          return h('div', { className: 'mj-scroll', id: 'mjScroll' },
            h(DetailView, {
              snap, work, onBack: () => setView('library'), onPlay: playWork,
              goEditWork: (w) => setDrawer({ type: 'work', work: w }),
              goEditEp: (w, ep) => setDrawer({ type: 'ep', work: w, ep, idx: w.episodes.indexOf(ep) }),
              doMoveWork: (w) => setModal({ type: 'movework', workId: w.id }),
              openImport: () => setModal({ type: 'import', initCategory: w.category }), rescan: () => post('scan', {}), toggleAutoNext,
            })
          )
        }
        if (view === 'dav' && dav) {
          const src = (cfg.sources || []).find((s) => s.id === dav.sourceId)
          return h('div', { className: 'mj-scroll', id: 'mjScroll' },
            h(DavBrowseView, {
              snap, source: src, path: dav.path, items: dav.items, loading: dav.loading, error: dav.error,
              onUp: () => { const p = dav.path.replace(/\/+$/, ''); const i = p.lastIndexOf('/'); openDav(src, i <= 0 ? '/' : p.slice(0, i)) },
              onEnter: (it) => openDav(src, it.path),
              onPlay: (it) => playRemote(src, it),
              onRefresh: () => openDav(src, dav.path),
              onBack: () => setView('network'),
            })
          )
        }
        if (view === 'tvbox' && tvboxState) {
          const src = (cfg.sources || []).find((s) => s.id === tvboxState.sourceId)
          if (!src) return h('div', { className: 'mj-scroll', id: 'mjScroll' }, h('div', { className: 'mj-page' }, h('div', { className: 'mj-empty' }, h('div', { className: 'big' }, '找不到这个网络源'), h('button', { type: 'button', className: 'mj-btn', onClick: () => setView('network') }, '回到网络源'))))
          return h('div', { className: 'mj-scroll', id: 'mjScroll' }, h(TvboxView, { snap, source: src, post, onBack: () => { setView('network'); scrollTop() }, onPlay: playTvbox }))
        }
        if (view === 'network') return h('div', { className: 'mj-scroll', id: 'mjScroll' }, h(NetworkView, { snap, post, refresh: getState, toast: showToast, playRemote, onBrowseDav: (s) => openDav(s, '/'), onBrowseTvbox: openTvbox, openSource, buildDraft: null }))
        if (view === 'settings') return h('div', { className: 'mj-scroll', id: 'mjScroll' }, h(SettingsView, { snap, post, toast: showToast, openBrowse, openWelcome: () => { /* noop */ }, setSnap, refresh: getState }))
        if (view === 'library' || view === 'home') {
          if (view === 'library' && !cfg.libraryPath) {
            return h('div', { className: 'mj-scroll', id: 'mjScroll' }, h(WelcomeView, { snap, saving: welcomeBusy, error: welcomeErr, onChoose: async (p) => { setWelcomeBusy(true); setWelcomeErr(''); try { await post('setLibraryPath', { path: p }); showToast('ok', '视频库已创建，内置 5 个分类空文件夹已就绪'); setView('library') } catch (e) { setWelcomeErr(String(e.message || e)) } setWelcomeBusy(false) } }))
          }
          if (view === 'library') {
            return h('div', { className: 'mj-scroll', id: 'mjScroll' },
              h(LibraryView, {
                snap, filter, setFilter, search, sort, setSort, onOpenWork: openWork, onPlayWork: (w, rel) => playWork(w, rel, 0),
                openImport: (c) => setModal({ type: 'import', initCategory: c || '' }),
                openAddCat: () => setModal({ type: 'addcat' }),
                openRename: (name) => setModal({ type: 'renamecat', name }),
                confirmDeleteCat,
                openCatMenu: (name) => setModal({ type: 'renamecat', name }),
              })
            )
          }
          return h('div', { className: 'mj-scroll', id: 'mjScroll' },
            h(HomeView, {
              snap, openImport: () => setModal({ type: 'import', initCategory: '' }), openWelcome: () => { }, goNetwork: () => setView('network'), openSource,
              onOpenWork: openWork, onOpenLibrary: (c) => { setFilter(c || ''); setView('library'); scrollTop() },
              onPlayWork: (w, rel, pos) => playWork(w, rel, pos || 0),
              playRemote, onResumeRemote: resumeRemote,
              openAddCat: () => setModal({ type: 'addcat' }),
            })
          )
        }
        return null
      }

      return h('div', { className: 'mj-root' },
        h('style', null, CSS),
        view !== 'player' ? h('header', { className: 'mj-top' },
          h('div', { className: 'mj-brand' },
            h('div', { className: 'mj-brand-mark', 'aria-hidden': 'true' }, '幕'),
            h('div', null, h('div', { className: 'mj-brand-name' }, '幕间'), h('div', { className: 'mj-brand-sub' }, 'MUJIAN · 私人放映厅'))
          ),
          h('nav', { className: 'mj-tabs', 'aria-label': '幕间导航' },
            tabs.map((t) => h('button', { key: t.key, type: 'button', className: 'mj-tab' + (activeTab === t.key ? ' on' : ''), 'aria-current': activeTab === t.key ? 'page' : undefined, onClick: () => goTab(t.key) }, h(Ic, { name: t.icon, size: 15 }), t.label))
          ),
          h('div', { className: 'mj-topright' },
            h('label', { className: 'mj-search' }, h(Ic, { name: 'search', size: 15 }), h('input', { value: search, placeholder: '搜索片名、类型…', 'aria-label': '搜索片库', onChange: onSearch })),
            h('button', { type: 'button', className: 'mj-btn mj-btn-pink', onClick: () => setModal({ type: 'import', initCategory: filter || '' }) }, h(Ic, { name: 'upload', size: 15 }), '导入视频')
          )
        ) : null,
        renderBody(),

        modal && modal.type === 'import' ? h(ImportModal, { snap, initCategory: modal.initCategory, onClose: () => setModal(null), post, toast: showToast, browse: openBrowse, refresh: getState }) : null,
        modal && modal.type === 'addcat' ? h(NameModal, {
          title: '新建分类', sub: '分类就是视频库下的一个文件夹，新建后是空的。', icon: 'folder', label: '分类名称', placeholder: '例如：科幻、公开课、演唱会', confirmText: '创建分类',
          hint: '将创建文件夹：' + ((cfg.libraryPath || '视频库').replace(/[\\/]+$/, '')) + '\\新分类\\  ·  内置分类（电视剧、动漫、电影、纪录片、综艺）可以改名、可以删除，之后也可以把片库里的视频移动到这个分类。',
          onClose: () => setModal(null),
          onConfirm: async (name) => { await post('addCategory', { name }); showToast('ok', '已新建分类「' + name + '」'); setModal(null) },
        }) : null,
        modal && modal.type === 'renamecat' ? h(NameModal, {
          title: '重命名分类', sub: '分类文件夹会跟着改名；内置分类也可以改名。', icon: 'pencil', label: '新的分类名称', initial: modal.name, confirmText: '保存改名',
          hint: '将把文件夹「' + modal.name + '」重命名为新名称，里面的作品、播放进度和编辑信息随之保留。',
          onClose: () => setModal(null),
          onConfirm: async (name) => {
            if (name !== modal.name) { await post('renameCategory', { oldName: modal.name, newName: name }); showToast('ok', '分类已改名为「' + name + '」'); if (filter === modal.name) setFilter(name) }
            setModal(null)
          },
        }) : null,
        modal && modal.type === 'confirm' ? h(ConfirmModal, { title: modal.title, message: modal.message, confirmText: modal.confirmText, danger: modal.danger, note: modal.note, onClose: () => setModal(null), onConfirm: modal.onConfirm }) : null,
        modal && modal.type === 'browse' ? h(BrowseModal, { mode: modal.mode, title: modal.title, start: modal.start, onPick: (p) => { const cb = modal.onPick; setModal(null); if (cb) cb(p) }, onClose: () => setModal(null), post, toast: showToast }) : null,
        modal && modal.type === 'movework' ? h(MoveWorkModal, {
          snap, workId: modal.workId, post, toast: showToast,
          onClose: () => setModal(null),
          onMoved: (newId) => { setWorkId(newId); setModal(null) },
        }) : null,
        drawer ? h(EditDrawer, { snap, target: drawer, onClose: () => setDrawer(null), post, toast: showToast, refresh: getState }) : null,
        toast ? h(Toast, { toast }) : null
      )
    }

    // 详情页的「移动到分类…」：选目标分类，把整个作品文件夹搬过去
    function MoveWorkModal({ snap, workId, onClose, onMoved, post, toast }) {
      const work = snap.library.works.find((w) => w.id === workId)
      const cats = snap.config.categories || []
      const other = cats.find((c) => work && c.name !== work.category)
      const [cat, setCat] = useState(other ? other.name : (work ? work.category : ''))
      const [busy, setBusy] = useState(false)
      const [err, setErr] = useState('')
      if (!work) return null
      const same = cat === work.category
      const libRoot = (snap.config.libraryPath || '').replace(/[\\/]+$/, '')
      const confirmMove = async () => {
        if (same || busy) return
        setBusy(true); setErr('')
        try {
          const data = await post('moveWork', { workId, category: cat })
          toast('ok', '《' + work.title + '》已移动到「' + cat + '」')
          onMoved(data.workId || (cat + '/' + (work.kind === 'file' ? work.episodes[0].name : work.folder)))
        } catch (e) { setErr(String(e.message || e)); setBusy(false) }
      }
      return h(Modal, {
        title: '移动到分类', sub: '把整部作品（整个文件夹，连同视频、NFO、海报）移到另一个分类。', icon: 'folder', onClose, size: 'narrow',
        foot: [
          h('button', { key: 'c', type: 'button', className: 'mj-btn ghost', onClick: onClose }, '取消'),
          h('button', { key: 'o', type: 'button', className: 'mj-btn mj-btn-pink', disabled: busy || same || !other, onClick: confirmMove }, busy ? '正在移动…' : (same ? '已在当前分类' : '确认移动')),
        ],
      },
        h('div', { className: 'mj-field' }, h('label', { className: 'mj-label' }, '作品'), h('input', { className: 'mj-input', value: work.title + '（' + work.category + '）', readOnly: true, style: { color: 'var(--mj-muted)' } })),
        cats.length <= 1
          ? h('div', { className: 'mj-note warn' }, h(Ic, { name: 'warn', size: 15 }), h('span', null, '只有当前这一个分类，先去片库「添加分类」再回来移动。'))
          : h('div', { className: 'mj-field' },
              h('label', { className: 'mj-label' }, '移动到分类'),
              h('select', { className: 'mj-select', style: { width: '100%' }, value: cat, onChange: (e) => { setCat(e.target.value); setErr('') } },
                cats.map((c) => h('option', { key: c.name, value: c.name }, c.name + (c.name === work.category ? '（当前）' : '')))
              )
            ),
        !same && cat ? h('div', { className: 'mj-field' }, h('label', { className: 'mj-label' }, '移动后位置'), h('input', { className: 'mj-input mj-mono', value: (libRoot ? libRoot + '\\' : '') + cat + '\\' + (work.kind === 'file' ? work.episodes[0].name : work.folder), readOnly: true, style: { color: 'var(--mj-muted)' } })) : null,
        h('div', { className: 'mj-hint' }, '播放进度、编辑信息（记录库里的手动修改）会跟着作品一起迁移；不会改动视频文件和原始元数据。'),
        err ? h('div', { className: 'mj-note err' }, h(Ic, { name: 'warn', size: 15 }), h('span', null, err)) : null
      )
    }

    function Panel() {
      return h(App, null)
    }

    function SidebarIcon() {
      return h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('rect', { x: 3, y: 5, width: 18, height: 14, rx: 2 }),
        h('path', { d: 'M10 9.2l5 2.8-5 2.8z', fill: 'currentColor', stroke: 'none' })
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PLUGIN_ID }, Panel))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PLUGIN_ID, order: 16, label: '幕间',
        }, SidebarIcon))
      },
    }
  },
})
