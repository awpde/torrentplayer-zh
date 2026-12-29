/*
 * TorrentPlayer 中文化运行时（DOM 翻译器）
 *
 * 设计目标：不修改上游源码，随上游每次更新自动生效。
 *  - 启动时扫描整个文档并翻译文本节点与可读属性（title / placeholder / aria-label / alt 等）
 *  - MutationObserver 持续监听后续变化（Svelte 的响应式更新、新弹出的面板/提示/对话框等）
 *  - 词典见 locale.zh.js：精确整句 + 正则规则；未收录的文案保持英文，不会报错
 *  - 用 " · " 拼起来的状态行（如下载状态）先拆段翻译再拼回
 */
(function () {
  'use strict';

  var locale = typeof globalThis !== 'undefined' ? globalThis.__ZH_LOCALE__ : null;
  if (!locale) {
    return;
  }

  var ATTRS = [
    'title',
    'placeholder',
    'aria-label',
    'aria-description',
    'aria-valuetext',
    'alt',
  ];
  var SKIP_TAGS = {
    SCRIPT: 1,
    STYLE: 1,
    NOSCRIPT: 1,
    TEXTAREA: 1,
    CODE: 1,
    PRE: 1,
  };

  var exact = locale.exact || {};
  var compiled = [];
  (locale.rules || []).forEach(function (rule) {
    if (!rule || rule.length < 2) {
      return;
    }
    try {
      compiled.push([new RegExp(rule[0]), rule[1]]);
    } catch (e) {
      /* 非法正则忽略 */
    }
  });

  var cache = new Map();
  var CACHE_LIMIT = 6000;

  /** 不含空白处理：对一段完整文本做精确/正则翻译。 */
  function translateSimple(core) {
    if (!core) {
      return core;
    }
    if (Object.prototype.hasOwnProperty.call(exact, core)) {
      return exact[core];
    }
    for (var i = 0; i < compiled.length; i += 1) {
      var re = compiled[i][0];
      var rep = compiled[i][1];
      re.lastIndex = 0;
      if (re.test(core)) {
        if (typeof rep === 'function') {
          return core.replace(re, rep);
        }
        re.lastIndex = 0;
        return core.replace(re, rep);
      }
    }
    return core;
  }

  /** 翻译一段文本（可含首尾空白）；" · " 连接的多段状态行逐段翻译。 */
  function translate(raw) {
    if (typeof raw !== 'string' || raw.length === 0 || raw.length > 4000) {
      return raw;
    }
    var cached = cache.get(raw);
    if (cached !== undefined) {
      return cached;
    }
    var result = compute(raw);
    if (cache.size >= CACHE_LIMIT) {
      cache.clear();
    }
    cache.set(raw, result);
    return result;
  }

  function compute(raw) {
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw);
    var lead = m[1];
    var core = m[2];
    var trail = m[3];
    if (!core) {
      return raw;
    }
    // 1) 整句精确匹配
    if (Object.prototype.hasOwnProperty.call(exact, core)) {
      return lead + exact[core] + trail;
    }
    // 2) 由 " · " 连接的状态行：逐段翻译（例如 "↓ 2.4 MB/s · 14 peers · 37% · 4 min left"）
    if (core.indexOf(' · ') >= 0) {
      var parts = core.split(' · ');
      var changed = false;
      var translated = parts.map(function (part) {
        var t = translateSimple(part);
        if (t !== part) {
          changed = true;
        }
        return t;
      });
      if (changed) {
        return lead + translated.join(' · ') + trail;
      }
    }
    // 3) 整句正则规则（如 "Protected · 10.64.0.1"、"Playing · 45% watched"）
    var out = translateSimple(core);
    if (out !== core) {
      return lead + out + trail;
    }
    return raw;
  }

  // 供本地自检/测试使用（Node 下无 document 时只导出纯翻译函数）
  if (typeof globalThis !== 'undefined') {
    globalThis.__ZH_TRANSLATE__ = translate;
  }
  if (typeof document === 'undefined') {
    return;
  }

  function skipped(el) {
    if (!el || el.nodeType !== 1) {
      return false;
    }
    if (SKIP_TAGS[el.tagName]) {
      return true;
    }
    if (el.getAttribute) {
      if (el.getAttribute('translate') === 'no' || el.hasAttribute('data-zh-ignore')) {
        return true;
      }
    }
    return false;
  }

  function nearestSkipped(node) {
    var el = node.parentNode;
    while (el && el.nodeType === 1) {
      if (skipped(el)) {
        return true;
      }
      el = el.parentNode;
    }
    return false;
  }

  function translateTextNode(node) {
    var value = node.nodeValue;
    if (!value || !/[A-Za-z]/.test(value) || nearestSkipped(node)) {
      return;
    }
    var next = translate(value);
    if (next !== value) {
      node.nodeValue = next;
    }
  }

  function translateAttr(el, name) {
    if (!el || el.nodeType !== 1 || skipped(el)) {
      return;
    }
    var value = el.getAttribute(name);
    if (!value || !/[A-Za-z]/.test(value)) {
      return;
    }
    var next = translate(value);
    if (next === value && value.indexOf('\n') >= 0) {
      var lines = value.split('\n');
      var out = lines.map(function (line) {
        return translate(line);
      });
      var joined = out.join('\n');
      if (joined !== value) {
        next = joined;
      }
    }
    if (next !== value) {
      el.setAttribute(name, next);
    }
  }

  function translateElementAttrs(el) {
    var i;
    for (i = 0; i < ATTRS.length; i += 1) {
      translateAttr(el, ATTRS[i]);
    }
    if (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit' || el.type === 'reset')) {
      var v = el.value;
      if (v) {
        var nv = translate(v);
        if (nv !== v) {
          el.value = nv;
        }
      }
    }
  }

  /** 遍历 root（含自身）下的所有元素与文本节点。 */
  function walk(root) {
    if (!root) {
      return;
    }
    if (root.nodeType === 3) {
      translateTextNode(root);
      return;
    }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) {
      return;
    }
    var stack = [root];
    while (stack.length > 0) {
      var node = stack.pop();
      var child;
      if (node.nodeType === 1) {
        if (skipped(node)) {
          continue;
        }
        translateElementAttrs(node);
      }
      child = node.lastChild;
      while (child) {
        if (child.nodeType === 3) {
          translateTextNode(child);
        } else if (child.nodeType === 1) {
          if (!skipped(child)) {
            translateElementAttrs(child);
            stack.push(child);
          }
        }
        child = child.previousSibling;
      }
    }
  }

  function handleMutations(records) {
    for (var i = 0; i < records.length; i += 1) {
      var r = records[i];
      if (r.type === 'childList') {
        for (var j = 0; j < r.addedNodes.length; j += 1) {
          var added = r.addedNodes[j];
          if (added.nodeType === 3) {
            translateTextNode(added);
          } else if (added.nodeType === 1) {
            walk(added);
          }
        }
      } else if (r.type === 'characterData') {
        translateTextNode(r.target);
      } else if (r.type === 'attributes') {
        translateAttr(r.target, r.attributeName);
      }
    }
  }

  function start() {
    if (document.documentElement && document.documentElement.lang !== 'zh-CN') {
      document.documentElement.lang = 'zh-CN';
    }
    var root = document.body || document.documentElement;
    if (root) {
      walk(root);
    }
    var observer = new MutationObserver(handleMutations);
    observer.observe(document.documentElement || document, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });
    // 以 SPA 方式第一次挂载可能稍晚：补充扫描一次
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        walk(document.body || document.documentElement);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
