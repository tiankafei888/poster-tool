/**
 * pptx-builder.js
 * HTML 海报 → 可编辑 PPTX 转换引擎 v5 (混合策略)
 *
 * 核心策略：截图底层 + 可编辑元素上层
 *   - 整个海报先用 modern-screenshot 截图作为底层背景（保留所有视觉效果）
 *   - 文本段落 → 独立可编辑文本框（覆盖在截图上层）
 *   - 幻灯片宽高完全适配海报实际 px 尺寸（px → inch 精确映射）
 *
 * 优势：
 *   - 渐变、阴影、圆角等复杂 CSS 效果通过截图完美保留
 *   - 文本保持可编辑，用户可在 PowerPoint 中直接修改
 *   - 不再依赖 PptxGenJS 不支持的渐变 fill
 */

(function () {
    'use strict';

    // ===== 常量 =====
    const PX_PER_INCH = 96;
    const PT_PER_PX = 72 / 96; // CSS px → PowerPoint pt

    // ===== 工具函数 =====

    function pxToInch(px) { return px / PX_PER_INCH; }
    function round4(n) { return Math.round(n * 10000) / 10000; }

    /**
     * 解析 CSS 颜色值为 6 位十六进制（不含 #）
     * 返回 { hex, alpha }，若不可解析返回 null
     */
    function parseCssColor(cssColor) {
        if (!cssColor || cssColor === 'transparent' || cssColor === 'rgba(0, 0, 0, 0)') {
            return null;
        }
        // rgba
        const rgbaMatch = cssColor.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\)/);
        if (rgbaMatch) {
            const r = parseInt(rgbaMatch[1]).toString(16).padStart(2, '0');
            const g = parseInt(rgbaMatch[2]).toString(16).padStart(2, '0');
            const b = parseInt(rgbaMatch[3]).toString(16).padStart(2, '0');
            const a = rgbaMatch[4] !== undefined ? parseFloat(rgbaMatch[4]) : 1;
            return { hex: (r + g + b).toUpperCase(), alpha: a };
        }
        // hex
        if (/^#?[0-9a-fA-F]{3,8}$/.test(cssColor.trim())) {
            let hex = cssColor.trim().replace('#', '');
            if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
            let alpha = 1;
            if (hex.length === 8) {
                alpha = parseInt(hex.substring(6, 8), 16) / 255;
                hex = hex.substring(0, 6);
            }
            return { hex: hex.toUpperCase(), alpha };
        }
        // 使用浏览器计算
        try {
            const tmp = document.createElement('div');
            tmp.style.color = cssColor;
            document.body.appendChild(tmp);
            const computed = getComputedStyle(tmp).color;
            document.body.removeChild(tmp);
            return parseCssColor(computed);
        } catch {
            return null;
        }
    }

    function cssColorToHex(cssColor) {
        const parsed = parseCssColor(cssColor);
        return parsed ? parsed.hex : null;
    }

    function isBoldWeight(fontWeight) {
        if (!fontWeight) return false;
        const w = parseInt(fontWeight);
        if (!isNaN(w)) return w >= 600;
        return fontWeight === 'bold' || fontWeight === 'bolder';
    }

    function getFirstFont(fontFamily) {
        if (!fontFamily) return 'Microsoft YaHei';
        const fonts = fontFamily.split(',').map(f => f.trim().replace(/['"]/g, ''));
        const preferred = ['PingFang SC', 'Microsoft YaHei', '微软雅黑', 'SimHei', 'SimSun', 'KaiTi', 'STSong', 'STXihei'];
        for (const f of fonts) {
            if (preferred.includes(f)) return f;
        }
        const generic = ['sans-serif', 'serif', 'monospace', 'cursive', 'fantasy', 'system-ui'];
        const first = fonts.find(f => !generic.includes(f.toLowerCase()));
        return first || 'Microsoft YaHei';
    }

    function mapAlign(textAlign) {
        if (textAlign === 'center') return 'center';
        if (textAlign === 'right') return 'right';
        if (textAlign === 'justify') return 'justify';
        return 'left';
    }

    function mapVAlign(alignItems, justifyContent, display) {
        if (display === 'flex' || display === 'inline-flex') {
            if (alignItems === 'center' || justifyContent === 'center') return 'middle';
            if (alignItems === 'flex-end' || justifyContent === 'flex-end') return 'bottom';
        }
        return 'top';
    }

    /**
     * 判断元素是否为 Font Awesome 图标
     */
    function isFAIcon(el) {
        if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
        const tag = el.tagName.toLowerCase();
        if (tag !== 'i' && tag !== 'span') return false;
        const cls = el.className || '';
        return /\bfa[srlbdk]?\b/.test(cls) || /\bfa-/.test(cls);
    }

    /**
     * 判断是否可见
     */
    function isVisible(el, style) {
        if (style.display === 'none') return false;
        if (style.visibility === 'hidden') return false;
        if (parseFloat(style.opacity) === 0) return false;
        return true;
    }

    // ===== CSS 补丁（与 app.js 导出一致） =====

    const EXPORT_PATCH_CSS = `
<style id="__pptxExportPatch__">
    html {
        margin: 0 !important; padding: 0 !important;
        min-height: 0 !important; height: auto !important;
        background: #fff !important;
    }
    body {
        margin: 0 !important; padding: 0 !important;
        display: block !important; justify-content: initial !important;
        align-items: initial !important; overflow: visible !important;
        min-height: 0 !important; height: auto !important;
        background: #fff !important;
    }
    .poster {
        margin: 0 !important; box-shadow: none !important;
        border-radius: 0 !important;
    }
    .fas, .far, .fab, .fa-solid, .fa-regular, .fa-brands, i[class*="fa-"] {
        display: inline-flex !important; align-items: center !important;
        justify-content: center !important; vertical-align: middle !important;
        line-height: 1 !important;
    }
    .bubble-icon { display: flex !important; align-items: center !important; justify-content: center !important; }
    .bubble-icon i { line-height: 1 !important; display: inline-flex !important; align-items: center !important; }
    .info-item { line-height: 1.4 !important; }
    .info-item i { line-height: 1 !important; display: inline-flex !important; align-items: center !important; }
    .badge-header { line-height: 1.2 !important; }
    .badge-header i { line-height: 1 !important; vertical-align: middle !important; }
</style>`;

    const RENDER_PATCH_CSS = `
<style id="__renderPatch__">
    html, body { margin: 0 !important; padding: 0 !important; }
    body { display: flex; justify-content: center; min-height: 100vh; }
    .poster { margin: 0 auto !important; max-width: 100%; }
</style>`;

    // ===== 等待字体/图片加载 =====

    function waitForFonts(doc) {
        return new Promise(resolve => {
            const checkFA = () => {
                if (doc.fonts && doc.fonts.check) {
                    try {
                        return doc.fonts.check('900 16px "Font Awesome 6 Free"') ||
                               doc.fonts.check('900 16px "Font Awesome 5 Free"');
                    } catch { return false; }
                }
                return false;
            };
            const start = Date.now();
            const poll = () => {
                if (checkFA() || Date.now() - start > 5000) { resolve(); return; }
                requestAnimationFrame(poll);
            };
            if (doc.fonts && doc.fonts.ready) {
                doc.fonts.ready.then(() => { checkFA() ? resolve() : poll(); }).catch(resolve);
            } else { resolve(); }
        });
    }

    function waitForImages(rootEl) {
        const imgs = rootEl.querySelectorAll('img');
        return Promise.all(Array.from(imgs).map(img => {
            if (img.complete) return Promise.resolve();
            return new Promise(r => { img.onload = r; img.onerror = r; });
        }));
    }

    // ===== Font Awesome 图标物化 =====

    function materializeFontAwesome(frameDoc, posterEl) {
        const frameWin = frameDoc.defaultView;
        if (!frameWin) return;

        const faIcons = posterEl.querySelectorAll(
            'i.fas, i.far, i.fab, i.fa-solid, i.fa-regular, i.fa-brands, i[class*="fa-"]'
        );

        let count = 0;
        faIcons.forEach(icon => {
            try {
                const iconRect = icon.getBoundingClientRect();
                const iconW = iconRect.width;
                const iconH = iconRect.height;

                const beforeStyle = frameWin.getComputedStyle(icon, '::before');
                const content = beforeStyle.getPropertyValue('content');
                if (!content || content === 'none' || content === 'normal' || content === '""') return;

                const char = content.replace(/['"]/g, '');
                if (!char) return;

                const fontFamily = beforeStyle.getPropertyValue('font-family');
                const fontWeight = beforeStyle.getPropertyValue('font-weight');
                const iconStyle = frameWin.getComputedStyle(icon);
                const fontSize = iconStyle.getPropertyValue('font-size');
                const color = iconStyle.getPropertyValue('color');

                if (icon.querySelector('.__fa_materialized__')) return;

                const span = frameDoc.createElement('span');
                span.className = '__fa_materialized__';
                span.textContent = char;
                span.setAttribute('aria-hidden', 'true');
                span.style.cssText = [
                    `font-family:${fontFamily}`,
                    `font-weight:${fontWeight}`,
                    `font-size:${fontSize}`,
                    `color:${color}`,
                    'line-height:1',
                    'display:block',
                    'text-align:center',
                    '-webkit-font-smoothing:antialiased',
                    'font-style:normal',
                ].join(';');

                icon.style.display = 'inline-flex';
                icon.style.alignItems = 'center';
                icon.style.justifyContent = 'center';
                icon.style.lineHeight = '1';
                icon.style.verticalAlign = 'middle';
                if (iconW > 0 && iconH > 0) {
                    icon.style.width = iconW + 'px';
                    icon.style.height = iconH + 'px';
                }
                icon.style.overflow = 'hidden';
                icon.classList.add('__fa_done__');
                icon.insertBefore(span, icon.firstChild);
                count++;
            } catch (e) { /* skip */ }
        });

        if (count > 0) {
            const killStyle = frameDoc.createElement('style');
            killStyle.textContent = `
                .__fa_done__::before, .__fa_done__::after {
                    content: none !important; display: none !important;
                }
                .__fa_materialized__ {
                    line-height: 1 !important; display: block !important; text-align: center !important;
                }
            `;
            (frameDoc.head || frameDoc.documentElement).appendChild(killStyle);
            void posterEl.offsetHeight;
        }
    }

    // ===== 用 modern-screenshot 或 html2canvas 截取整个海报为 base64 PNG =====

    /**
     * 向 iframe 中注入 modern-screenshot 脚本
     * 返回 Promise，resolve 时 iframe 内的 domToPng 可用
     */
    function injectModernScreenshotIntoFrame(frameDoc) {
        return new Promise((resolve) => {
            const frameWin = frameDoc.defaultView;
            if (frameWin && typeof frameWin.domToPng === 'function') {
                resolve(true);
                return;
            }
            try {
                const script = frameDoc.createElement('script');
                script.src = 'modern-screenshot.js';
                script.onload = () => {
                    resolve(frameWin && typeof frameWin.domToPng === 'function');
                };
                script.onerror = () => {
                    console.warn('[pptx-builder v5] Failed to inject modern-screenshot into iframe');
                    resolve(false);
                };
                (frameDoc.head || frameDoc.documentElement).appendChild(script);
            } catch (e) {
                console.warn('[pptx-builder v5] Cannot inject script into iframe:', e);
                resolve(false);
            }
        });
    }

    async function capturePosterScreenshot(frameDoc, posterEl, scale) {
        const frameWin = frameDoc.defaultView;

        // 方案1：使用 iframe 内的 modern-screenshot
        if (frameWin && typeof frameWin.domToPng === 'function') {
            try {
                console.log('[pptx-builder v5] Using modern-screenshot (iframe) for poster capture');
                const dataUrl = await frameWin.domToPng(posterEl, {
                    scale: scale || 2,
                    backgroundColor: null,
                    style: {
                        margin: '0',
                        boxShadow: 'none',
                    },
                });
                if (dataUrl) return dataUrl;
            } catch (e) {
                console.warn('[pptx-builder v5] modern-screenshot (iframe) failed:', e);
            }
        }

        // 方案2：使用父页面的 modern-screenshot
        const parentDomToPng = (typeof domToPng === 'function') ? domToPng
            : (typeof modernScreenshot !== 'undefined' && modernScreenshot.domToPng)
                ? modernScreenshot.domToPng : null;

        if (parentDomToPng) {
            try {
                console.log('[pptx-builder v5] Using modern-screenshot (parent) for poster capture');
                const dataUrl = await parentDomToPng(posterEl, {
                    scale: scale || 2,
                    backgroundColor: null,
                    style: {
                        margin: '0',
                        boxShadow: 'none',
                    },
                });
                if (dataUrl) return dataUrl;
            } catch (e) {
                console.warn('[pptx-builder v5] modern-screenshot (parent) failed:', e);
            }
        }

        // 方案3：回退到 html2canvas
        if (typeof html2canvas !== 'undefined') {
            try {
                console.log('[pptx-builder v5] Using html2canvas for poster capture (fallback)');
                const rect = posterEl.getBoundingClientRect();
                const canvas = await html2canvas(posterEl, {
                    scale: scale || 2,
                    useCORS: true,
                    allowTaint: true,
                    backgroundColor: null,
                    logging: false,
                    width: Math.ceil(rect.width),
                    height: Math.ceil(rect.height),
                });
                return canvas.toDataURL('image/png');
            } catch (e) {
                console.warn('[pptx-builder v5] html2canvas also failed:', e);
            }
        }

        return null;
    }

    // ===== DOM 遍历核心：仅收集可编辑文本元素 =====

    /**
     * 在混合策略中，我们只需要收集文本元素作为可编辑层
     * 截图已经保留了所有视觉效果（渐变、阴影、圆角、图片等）
     */
    function collectEditableTexts(frameDoc, posterEl, posterRect, slideW, slideH, posterWidthPx, posterHeightPx) {
        const texts = [];
        const processedForText = new Set();

        const scaleX = slideW / posterWidthPx;
        const scaleY = slideH / posterHeightPx;

        function toSlidePos(rect) {
            const x = (rect.left - posterRect.left) * scaleX;
            const y = (rect.top - posterRect.top) * scaleY;
            const w = rect.width * scaleX;
            const h = rect.height * scaleY;
            return {
                x: round4(pxToInch(x)),
                y: round4(pxToInch(y)),
                w: round4(pxToInch(w)),
                h: round4(pxToInch(h)),
            };
        }

        function markTextProcessed(el) {
            processedForText.add(el);
            if (el.children) {
                for (const child of el.children) {
                    processedForText.add(child);
                    markTextProcessed(child);
                }
            }
        }

        /**
         * 递归收集内联文本 runs
         * v5 改进：更精确的 fontSize 转换（不再四舍五入，保留小数）
         */
        function buildTextRuns(el) {
            const runs = [];
            const defaultStyle = frameDoc.defaultView.getComputedStyle(el);

            function walkInline(node, parentStyle) {
                if (node.nodeType === Node.TEXT_NODE) {
                    const text = node.textContent;
                    if (text.trim()) {
                        const pxSize = parseFloat(parentStyle.fontSize);
                        // v5: 更精确的 px→pt 转换，保留1位小数
                        const ptSize = Math.round(pxSize * PT_PER_PX * 10) / 10;
                        runs.push({
                            text: text,
                            fontFace: getFirstFont(parentStyle.fontFamily),
                            fontSize: ptSize,
                            color: cssColorToHex(parentStyle.color) || '000000',
                            bold: isBoldWeight(parentStyle.fontWeight),
                            italic: parentStyle.fontStyle === 'italic',
                            underline: (parentStyle.textDecoration || parentStyle.textDecorationLine || '').includes('underline'),
                        });
                    }
                    return;
                }
                if (node.nodeType === Node.ELEMENT_NODE) {
                    const ntag = node.tagName.toLowerCase();
                    if (ntag === 'br') {
                        if (runs.length > 0) runs[runs.length - 1].breakLine = true;
                        return;
                    }
                    if (ntag === 'img') return;
                    // 跳过 Font Awesome 图标 — 这些已经在截图中
                    if (isFAIcon(node)) return;

                    const nodeStyle = frameDoc.defaultView.getComputedStyle(node);
                    if (nodeStyle.display === 'none' || nodeStyle.visibility === 'hidden') return;

                    for (const child of node.childNodes) {
                        walkInline(child, nodeStyle);
                    }
                }
            }

            for (const child of el.childNodes) {
                walkInline(child, defaultStyle);
            }

            // 清理首尾空白
            while (runs.length > 0 && !(runs[0].text || '').trim()) runs.shift();
            while (runs.length > 0 && !(runs[runs.length - 1].text || '').trim()) runs.pop();

            return runs;
        }

        /**
         * 判断叶子文本元素（不含块级子元素）
         */
        function isLeafText(el) {
            if (!(el.textContent || '').trim()) return false;
            for (const child of el.children) {
                const d = frameDoc.defaultView.getComputedStyle(child).display;
                if (d === 'block' || d === 'flex' || d === 'grid' || d === 'list-item' || d === 'table') {
                    return false;
                }
            }
            return true;
        }

        /**
         * 检查文本颜色是否与其所在区域的背景形成足够对比
         * 用于决定文本框是否需要设置填充背景
         */
        function getTextBgColor(el, style) {
            // 如果元素本身有背景色（非透明），返回该颜色
            const bg = style.backgroundColor;
            if (bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)') {
                const parsed = parseCssColor(bg);
                if (parsed && parsed.alpha > 0.5) {
                    return null; // 已有足够不透明的背景，不需要额外背景
                }
            }
            return null;
        }

        /**
         * 主遍历函数 — 只关注文本节点
         */
        function walk(el) {
            if (!el || el.nodeType !== Node.ELEMENT_NODE) return;
            const tag = el.tagName.toLowerCase();
            if (['script', 'style', 'link', 'meta', 'head', 'title'].includes(tag)) return;

            const style = frameDoc.defaultView.getComputedStyle(el);
            if (!isVisible(el, style)) return;

            const rect = el.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return;

            const pos = toSlidePos(rect);
            // 跳过完全超出海报范围的元素
            if (pos.x + pos.w < -0.05 || pos.y + pos.h < -0.05) return;

            // 跳过图片元素（已在截图中）
            if (tag === 'img') return;

            // 跳过 FA 图标（已在截图中）
            if (isFAIcon(el)) return;

            // ===== 叶子文本节点 → 可编辑文本框 =====
            if (!processedForText.has(el) && isLeafText(el)) {
                const textRuns = buildTextRuns(el);
                if (textRuns.length > 0) {
                    const lineHeight = parseFloat(style.lineHeight);
                    const fontSize = parseFloat(style.fontSize);
                    let lineSpacingPt = undefined;
                    if (!isNaN(lineHeight) && !isNaN(fontSize) && fontSize > 0) {
                        // v5: lineSpacingPt 使用更精确的计算
                        lineSpacingPt = round4(lineHeight * PT_PER_PX);
                    }

                    // 检查 padding 用于文本框内边距
                    const paddingLeft = parseFloat(style.paddingLeft) || 0;
                    const paddingRight = parseFloat(style.paddingRight) || 0;
                    const paddingTop = parseFloat(style.paddingTop) || 0;
                    const paddingBottom = parseFloat(style.paddingBottom) || 0;

                    // v5: margin 使用 inch 单位，精确映射 CSS padding
                    const marginLeft = round4(pxToInch(paddingLeft * scaleX));
                    const marginRight = round4(pxToInch(paddingRight * scaleX));
                    const marginTop = round4(pxToInch(paddingTop * scaleY));
                    const marginBottom = round4(pxToInch(paddingBottom * scaleY));

                    texts.push({
                        pos,
                        textRuns,
                        align: mapAlign(style.textAlign),
                        valign: mapVAlign(style.alignItems, style.justifyContent, style.display),
                        lineSpacingPt,
                        margin: [marginTop, marginRight, marginBottom, marginLeft],
                    });
                    markTextProcessed(el);
                    return; // 叶子文本已处理，不再遍历子节点
                }
            }

            // ===== 递归子元素 =====
            for (const child of el.children) {
                walk(child);
            }

            // ===== 没有子元素但有直接文本内容 =====
            if (el.children.length === 0 && !processedForText.has(el)) {
                const text = (el.textContent || '').trim();
                if (text && !isFAIcon(el)) {
                    const pxSize = parseFloat(style.fontSize);
                    const ptSize = Math.round(pxSize * PT_PER_PX * 10) / 10;

                    const paddingLeft = parseFloat(style.paddingLeft) || 0;
                    const paddingRight = parseFloat(style.paddingRight) || 0;
                    const paddingTop = parseFloat(style.paddingTop) || 0;
                    const paddingBottom = parseFloat(style.paddingBottom) || 0;

                    const marginLeft = round4(pxToInch(paddingLeft * scaleX));
                    const marginRight = round4(pxToInch(paddingRight * scaleX));
                    const marginTop = round4(pxToInch(paddingTop * scaleY));
                    const marginBottom = round4(pxToInch(paddingBottom * scaleY));

                    texts.push({
                        pos,
                        textRuns: [{
                            text: text,
                            fontFace: getFirstFont(style.fontFamily),
                            fontSize: ptSize,
                            color: cssColorToHex(style.color) || '000000',
                            bold: isBoldWeight(style.fontWeight),
                            italic: style.fontStyle === 'italic',
                            underline: (style.textDecoration || style.textDecorationLine || '').includes('underline'),
                        }],
                        align: mapAlign(style.textAlign),
                        valign: 'top',
                        margin: [marginTop, marginRight, marginBottom, marginLeft],
                    });
                    markTextProcessed(el);
                }
            }
        }

        // 执行遍历
        walk(posterEl);

        return texts;
    }

    // ===== 渲染文本到 PPTX =====

    function renderTexts(slide, texts) {
        for (const t of texts) {
            if (!t.textRuns || t.textRuns.length === 0) continue;

            const parts = [];
            for (const run of t.textRuns) {
                if (!run.text) continue;
                const opts = {
                    fontSize: run.fontSize || 11,
                    fontFace: run.fontFace || 'Microsoft YaHei',
                    color: run.color || '000000',
                    bold: run.bold || false,
                    italic: run.italic || false,
                };
                if (run.underline) opts.underline = { style: 'sng' };
                if (run.breakLine) opts.breakLine = true;

                parts.push({ text: run.text, options: opts });
            }

            if (parts.length === 0) continue;

            try {
                const textOpts = {
                    x: t.pos.x,
                    y: t.pos.y,
                    w: t.pos.w,
                    h: t.pos.h,
                    align: t.align || 'left',
                    valign: t.valign || 'top',
                    // v5: 精确的 margin 映射，从 CSS padding 计算而来
                    margin: t.margin || [0, 0, 0, 0],
                    wrap: true,
                    shrinkText: true,
                    // 文本框本身透明，这样底层截图可以透过来
                    fill: { type: 'none' },
                    line: { type: 'none' },
                };

                if (t.lineSpacingPt) {
                    textOpts.lineSpacingPt = t.lineSpacingPt;
                }

                slide.addText(parts, textOpts);
            } catch (e) {
                console.warn('[pptx-builder v5] Text render failed:', e);
            }
        }
    }

    // ===== 主入口 =====

    async function exportEditablePptx(htmlCode, replaceImagePlaceholders, showToast) {
        if (typeof PptxGenJS === 'undefined') {
            showToast('PptxGenJS 库未加载，请刷新页面重试', 'error');
            return;
        }

        // 检查截图工具是否可用
        const hasModernScreenshot = (typeof domToPng === 'function') ||
            (typeof modernScreenshot !== 'undefined' && modernScreenshot.domToPng);
        const hasHtml2canvas = typeof html2canvas !== 'undefined';
        if (!hasModernScreenshot && !hasHtml2canvas) {
            showToast('截图工具未加载（modern-screenshot 或 html2canvas），请刷新页面重试', 'error');
            return;
        }

        showToast('正在生成可编辑 PPTX（混合模式）...', 'info');

        const iframeWidth = 1200;
        const tempFrame = document.createElement('iframe');
        tempFrame.style.cssText = `position:fixed;left:-9999px;top:0;width:${iframeWidth}px;height:20000px;opacity:0;pointer-events:none;z-index:-9999;border:none;`;
        document.body.appendChild(tempFrame);

        try {
            const finalHtml = replaceImagePlaceholders(htmlCode);

            // 注入补丁 CSS
            let patchedHtml = finalHtml;
            const allPatch = RENDER_PATCH_CSS + EXPORT_PATCH_CSS;
            if (patchedHtml.includes('</head>')) {
                patchedHtml = patchedHtml.replace('</head>', allPatch + '\n</head>');
            } else if (patchedHtml.includes('<body')) {
                patchedHtml = patchedHtml.replace('<body', allPatch + '\n<body');
            } else {
                patchedHtml = allPatch + patchedHtml;
            }

            const frameDoc = tempFrame.contentDocument || tempFrame.contentWindow.document;
            frameDoc.open();
            frameDoc.write(patchedHtml);
            frameDoc.close();

            // ===== 等待资源 =====
            await waitForFonts(frameDoc);
            const posterEl = frameDoc.querySelector('.poster') || frameDoc.body.firstElementChild || frameDoc.body;
            await waitForImages(posterEl);

            void posterEl.offsetHeight;
            await new Promise(r => setTimeout(r, 600));

            // ===== 物化 Font Awesome 图标 =====
            materializeFontAwesome(frameDoc, posterEl);
            await new Promise(r => setTimeout(r, 300));

            // ===== 注入 modern-screenshot 到 iframe =====
            showToast('正在加载截图引擎...', 'info');
            const msInjected = await injectModernScreenshotIntoFrame(frameDoc);
            console.log(`[pptx-builder v5] modern-screenshot injected into iframe: ${msInjected}`);
            await new Promise(r => setTimeout(r, 200));

            // ===== 精确测量海报尺寸 =====
            let posterRect = posterEl.getBoundingClientRect();
            let posterWidth = Math.ceil(posterRect.width);
            let posterHeight = Math.ceil(posterRect.height);

            if (posterWidth <= 0 || posterHeight <= 0) {
                throw new Error('海报元素尺寸为 0，请检查 HTML 代码');
            }

            // 收缩 iframe
            tempFrame.style.width = posterWidth + 'px';
            tempFrame.style.height = posterHeight + 'px';
            await new Promise(r => setTimeout(r, 300));

            // 重新测量
            posterRect = posterEl.getBoundingClientRect();
            posterWidth = Math.ceil(posterRect.width);
            posterHeight = Math.ceil(posterRect.height);

            tempFrame.style.width = posterWidth + 'px';
            tempFrame.style.height = posterHeight + 'px';
            await new Promise(r => setTimeout(r, 200));

            // 最终 rect
            posterRect = posterEl.getBoundingClientRect();
            posterWidth = Math.ceil(posterRect.width);
            posterHeight = Math.ceil(posterRect.height);

            // ===== 计算幻灯片尺寸 =====
            // 以 10 英寸宽为基准，高度按比例
            const slideW = 10;
            const slideH = round4(slideW * (posterHeight / posterWidth));

            // ===== STEP 1: 截图整个海报作为底层背景 =====
            showToast('正在截取海报图像...', 'info');

            const screenshotDataUrl = await capturePosterScreenshot(frameDoc, posterEl, 2);
            if (!screenshotDataUrl) {
                throw new Error('截取海报图像失败，请检查浏览器是否支持');
            }

            console.log('[pptx-builder v5] Screenshot captured successfully');

            // ===== STEP 2: 收集可编辑文本元素 =====
            showToast('正在分析文本元素...', 'info');

            const texts = collectEditableTexts(
                frameDoc, posterEl, posterRect,
                slideW, slideH, posterWidth, posterHeight
            );

            console.log(`[pptx-builder v5] Collected ${texts.length} editable text elements`);

            // ===== STEP 3: 生成 PPTX =====
            showToast('正在合成 PPTX 文件...', 'info');

            const pptx = new PptxGenJS();
            pptx.defineLayout({ name: 'POSTER', width: slideW, height: slideH });
            pptx.layout = 'POSTER';

            const slide = pptx.addSlide();

            // Layer 1: 截图作为全幅背景图（保留所有视觉效果）
            slide.addImage({
                data: screenshotDataUrl,
                x: 0,
                y: 0,
                w: slideW,
                h: slideH,
            });

            // Layer 2: 可编辑文本层叠加在背景之上
            renderTexts(slide, texts);

            // ===== 下载 =====
            const fileName = `海报_可编辑_${Date.now()}.pptx`;
            await pptx.writeFile({ fileName });
            showToast('可编辑 PPTX 导出成功！背景保持完整视觉效果，文字可在 PowerPoint 中直接编辑', 'success');

        } catch (err) {
            console.error('[pptx-builder v5] Export error:', err);
            showToast('导出失败：' + err.message, 'error');
        } finally {
            tempFrame.remove();
        }
    }

    // 暴露到全局
    window.PptxBuilder = {
        exportEditablePptx,
        cssColorToHex,
        pxToInch,
    };

})();
