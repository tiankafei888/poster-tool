/**
 * 海报万花筒 - 核心应用逻辑 (v2 黑金版)
 */

(function () {
    'use strict';

    // ===== 状态管理 =====
    const state = {
        currentStep: 1,
        selectedTemplate: 'tech-blue',
        bgImage: null,
        logos: [],
        speakers: [],       // [{ name, desc, avatar: { dataUrl, name } | null }]
        qrcodeImage: null,
        giftImage: null,
        generatedPrompt: '',
    };

    // ===== 模板描述 =====
    const templateMeta = {
        'tech-blue': { name: '科技蓝', desc: '深蓝科技风，适合技术分享、产品发布。主色调 #1a237e/#3949ab，金色点缀 #ffcc00' },
        'warm-orange': { name: '活力橙', desc: '橙色活力风，适合活动宣传、课程推广。主色调 #e65100/#ff9800，白色搭配' },
        'elegant-purple': { name: '典雅紫', desc: '紫色高端风，适合高端论坛、峰会。主色调 #4a148c/#9c27b0，金色装饰' },
        'fresh-green': { name: '清新绿', desc: '绿色自然风，适合环保、健康、教育。主色调 #1b5e20/#4caf50，白色底' },
        'business-dark': { name: '商务黑', desc: '黑色商务风，适合商务会议、企业宣讲。主色调 #212121/#424242，白色+蓝色点缀' },
        'creative-gradient': { name: '创意渐变', desc: '多彩渐变风，适合创意活动、设计分享。主色调粉紫蓝渐变 #ec407a/#ab47bc/#42a5f5' },
    };

    // ===== 色彩风格描述 =====
    const colorMeta = {
        'auto': '跟随模板默认配色',
        'black-gold': '黑金尊贵 — 纯黑底+金色点缀，高端大气',
        'blue-gold': '蓝金经典 — 深蓝底色搭配金色点缀，沉稳专业',
        'red-white': '红白喜庆 — 中国红主色搭配白色，节日庆典',
        'gray-blue': '简约商务 — 灰蓝搭配白色，干净利落',
        'purple-pink': '紫粉浪漫 — 紫色和粉色渐变，优雅柔美',
        'blue-purple': '蓝紫星空 — 深蓝+紫色渐变，科幻宇宙',
        'sunset': '日落晚霞 — 橙红+紫色渐变，温暖浪漫',
        'ocean-green': '海洋深绿 — 深蓝+翠绿渐变，自然清新',
        'rose-gold': '玫瑰金 — 粉色+金色渐变，时尚轻奢',
        'dark-neon': '暗夜霓虹 — 深色底搭配霓虹色光效，赛博朋克',
        'orange-yellow': '暖阳活力 — 橙色搭配明黄，充满能量',
        'green-white': '清新自然 — 森林绿搭配白色，健康生态',
        'coral-teal': '珊瑚青 — 珊瑚粉+青色，活泼新潮',
        'mono-dark': '极简深色 — 深灰+白色，极致简约',
        'mono-light': '极简浅色 — 纯白+淡灰，清爽干净',
        'warm-beige': '暖米色 — 米白+深棕，温馨文艺',
        'ice-blue': '冰川蓝 — 浅蓝+白色，清凉透彻',
    };

    // ===== DOM =====
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    // ===== 工具函数 =====
    function showToast(msg, type = 'info') {
        const toast = $('#toast');
        toast.textContent = msg;
        toast.className = 'toast ' + type;
        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => toast.classList.remove('show'), 2500);
    }

    function readFileAsDataUrl(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    function formatDatetime(val) {
        if (!val) return '';
        const d = new Date(val);
        const y = d.getFullYear();
        const m = d.getMonth() + 1;
        const day = d.getDate();
        const h = String(d.getHours()).padStart(2, '0');
        const min = String(d.getMinutes()).padStart(2, '0');
        const weekDay = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
        return `${y}年${m}月${day}日 周${weekDay} ${h}:${min}`;
    }

    // ===== 步骤切换 =====
    function goToStep(step) {
        if (step < 1 || step > 3) return;
        state.currentStep = step;
        $$('.step-section').forEach(s => s.classList.remove('active'));
        $(`#step${step}`).classList.add('active');
        $$('.step-indicator').forEach(ind => {
            const s = parseInt(ind.dataset.step);
            ind.classList.remove('active', 'completed');
            if (s === step) ind.classList.add('active');
            else if (s < step) ind.classList.add('completed');
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ===== 模板选择 =====
    function initTemplateSelector() {
        $$('.template-item').forEach(item => {
            item.addEventListener('click', () => {
                $$('.template-item').forEach(i => i.classList.remove('active'));
                item.classList.add('active');
                state.selectedTemplate = item.dataset.template;
            });
        });
    }

    // ===== 图片上传通用 =====
    function setupSingleUpload(areaId, inputId, placeholderId, previewId, previewImgId, stateKey) {
        const area = $(`#${areaId}`);
        const input = $(`#${inputId}`);
        const placeholder = $(`#${placeholderId}`);
        const preview = $(`#${previewId}`);
        const previewImg = $(`#${previewImgId}`);

        area.addEventListener('click', () => input.click());
        area.addEventListener('dragover', (e) => { e.preventDefault(); area.classList.add('dragover'); });
        area.addEventListener('dragleave', () => area.classList.remove('dragover'));
        area.addEventListener('drop', (e) => {
            e.preventDefault();
            area.classList.remove('dragover');
            if (e.dataTransfer.files.length > 0) handleFile(e.dataTransfer.files[0]);
        });
        input.addEventListener('change', () => {
            if (input.files.length > 0) handleFile(input.files[0]);
        });

        async function handleFile(file) {
            if (!file.type.startsWith('image/')) { showToast('请上传图片文件', 'error'); return; }
            try {
                const dataUrl = await readFileAsDataUrl(file);
                state[stateKey] = { dataUrl, name: file.name };
                previewImg.src = dataUrl;
                placeholder.style.display = 'none';
                preview.style.display = 'flex';
                if (stateKey === 'bgImage') updateColorSchemeState();
            } catch { showToast('图片读取失败', 'error'); }
        }

        preview.querySelector('.remove-btn')?.addEventListener('click', (e) => {
            e.stopPropagation();
            state[stateKey] = null;
            previewImg.src = '';
            placeholder.style.display = '';
            preview.style.display = 'none';
            input.value = '';
            if (stateKey === 'bgImage') updateColorSchemeState();
        });
    }

    function updateColorSchemeState() {
        const select = $('#colorScheme');
        const tip = $('#colorDisabledTip');
        if (state.bgImage) {
            select.disabled = true;
            tip.style.display = 'flex';
        } else {
            select.disabled = false;
            tip.style.display = 'none';
        }
    }

    // ===== Logo多文件上传 =====
    function initLogoUpload() {
        const area = $('#logoUploadArea');
        const input = $('#logoUpload');
        const grid = $('#logoGrid');
        const count = $('#logoCount');

        area.addEventListener('click', () => {
            if (state.logos.length >= 6) { showToast('最多上传6个Logo', 'error'); return; }
            input.click();
        });
        area.addEventListener('dragover', (e) => { e.preventDefault(); area.classList.add('dragover'); });
        area.addEventListener('dragleave', () => area.classList.remove('dragover'));
        area.addEventListener('drop', async (e) => {
            e.preventDefault(); area.classList.remove('dragover');
            await handleFiles(e.dataTransfer.files);
        });
        input.addEventListener('change', async () => { await handleFiles(input.files); input.value = ''; });

        async function handleFiles(files) {
            for (const file of files) {
                if (state.logos.length >= 6) { showToast('最多上传6个Logo', 'error'); break; }
                if (!file.type.startsWith('image/')) continue;
                try {
                    const dataUrl = await readFileAsDataUrl(file);
                    state.logos.push({ dataUrl, name: file.name });
                } catch { }
            }
            renderLogos();
        }

        function renderLogos() {
            grid.innerHTML = '';
            state.logos.forEach((logo, idx) => {
                const div = document.createElement('div');
                div.className = 'logo-item';
                div.innerHTML = `<img src="${logo.dataUrl}" alt="${logo.name}" title="${logo.name}"><button class="remove-btn" title="移除"><i class="fas fa-times"></i></button>`;
                div.querySelector('.remove-btn').addEventListener('click', () => { state.logos.splice(idx, 1); renderLogos(); });
                grid.appendChild(div);
            });
            count.textContent = state.logos.length;
            area.style.display = state.logos.length >= 6 ? 'none' : '';
        }
    }

    // ===== 嘉宾管理 =====
    let speakerIdCounter = 0;

    function addSpeaker(nameVal = '', descVal = '') {
        const id = ++speakerIdCounter;
        state.speakers.push({ id, name: nameVal, desc: descVal, avatar: null });
        renderSpeakers();
    }

    function removeSpeaker(id) {
        state.speakers = state.speakers.filter(s => s.id !== id);
        renderSpeakers();
    }

    function renderSpeakers() {
        const list = $('#speakersList');
        list.innerHTML = '';
        state.speakers.forEach((sp) => {
            const card = document.createElement('div');
            card.className = 'speaker-card';
            card.dataset.id = sp.id;
            card.innerHTML = `
                <div class="speaker-avatar-upload" title="点击上传讲师头像">
                    ${sp.avatar ? `<img src="${sp.avatar.dataUrl}" alt="头像">` : '<i class="fas fa-camera"></i>'}
                    <input type="file" accept="image/jpeg,image/png,image/gif,image/webp,image/svg+xml" hidden>
                </div>
                <div class="speaker-info">
                    <input type="text" class="form-input speaker-name" placeholder="讲师姓名，如：张三(zhangsan)— XX部门" value="${escHtml(sp.name)}">
                    <input type="text" class="form-input speaker-desc" placeholder="讲师简介，如：负责XX项目研发" value="${escHtml(sp.desc)}">
                </div>
                ${state.speakers.length > 1 ? '<button class="speaker-remove" title="移除该嘉宾"><i class="fas fa-times"></i></button>' : ''}
            `;

            // 头像上传
            const avatarArea = card.querySelector('.speaker-avatar-upload');
            const avatarInput = card.querySelector('.speaker-avatar-upload input[type="file"]');
            avatarArea.addEventListener('click', () => avatarInput.click());
            avatarInput.addEventListener('change', async () => {
                const file = avatarInput.files[0];
                if (!file || !file.type.startsWith('image/')) return;
                try {
                    const dataUrl = await readFileAsDataUrl(file);
                    sp.avatar = { dataUrl, name: file.name };
                    renderSpeakers();
                } catch { showToast('头像读取失败', 'error'); }
            });

            // 姓名/简介变更
            card.querySelector('.speaker-name').addEventListener('input', (e) => { sp.name = e.target.value; });
            card.querySelector('.speaker-desc').addEventListener('input', (e) => { sp.desc = e.target.value; });

            // 移除
            const removeBtn = card.querySelector('.speaker-remove');
            if (removeBtn) removeBtn.addEventListener('click', () => removeSpeaker(sp.id));

            list.appendChild(card);
        });
    }

    function escHtml(str) {
        return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    // ===== 收集表单数据 =====
    function collectFormData() {
        return {
            template: state.selectedTemplate,
            templateName: templateMeta[state.selectedTemplate]?.name || '',
            templateDesc: templateMeta[state.selectedTemplate]?.desc || '',
            hasBgImage: !!state.bgImage,
            bgImageName: state.bgImage?.name || '',
            colorScheme: state.bgImage ? '以底图为准' : (colorMeta[$('#colorScheme').value] || '跟随模板默认'),
            logos: state.logos,
            logoHeight: parseInt($('#logoHeight').value) || 16,
            speakers: state.speakers,
            shareTitle: $('#shareTitle').value.trim(),
            contentIntro: $('#contentIntro').value.trim(),
            contentOutline: $('#contentOutline').value.trim(),
            courseBenefits: $('#courseBenefits').value.trim(),
            shareTime: formatDatetime($('#shareTime').value),
            shareTimeRaw: $('#shareTime').value,
            shareFormat: $('#shareFormat').value,
            qrcodeImage: state.qrcodeImage,
            giftImage: state.giftImage,
            signature: $('#signature').value.trim(),
        };
    }

    // ===== 生成Prompt =====
    function generatePrompt(data) {
        const hasTitle = !!data.shareTitle;
        const hasTime = !!data.shareTime;
        const hasIntro = !!data.contentIntro;
        const hasOutline = !!data.contentOutline;
        const hasBenefits = !!data.courseBenefits;
        const hasLogos = data.logos.length > 0;
        const validSpeakers = data.speakers.filter(s => s.name.trim());
        const hasSpeakers = validSpeakers.length > 0;
        const hasQrcode = !!data.qrcodeImage;
        const hasGift = !!data.giftImage;
        const hasSignature = !!data.signature;

        let prompt = `请帮我生成一个精美的HTML海报页面，要求如下：

## 一、整体风格
- 模板风格：${data.templateName}（${data.templateDesc}）
- 色彩方案：${data.colorScheme}
${data.hasBgImage ? `- 注意：用户已上传自定义底图（${data.bgImageName}），请在HTML中使用 CSS background-image 属性，图片路径用占位符 "BACKGROUND_IMAGE_URL"` : ''}
- 使用现代CSS（渐变、圆角、阴影、卡片式布局）
- 引入 Font Awesome 6 图标库用于装饰
- 字体使用 'PingFang SC', 'Microsoft YaHei', '微软雅黑', sans-serif

## 二、海报内容结构

### 头部区域`;

        if (hasTitle) {
            prompt += `\n- 大标题：${data.shareTitle}`;
        }
        if (hasTime) {
            prompt += `\n- 活动时间：${data.shareTime}`;
        }
        prompt += `\n- 活动形式：${data.shareFormat}`;

        // Logo
        if (hasLogos) {
            prompt += `\n- Logo区域放在海报左上角（左对齐），共${data.logos.length}个Logo横向排列。Logo高度设为 ${data.logoHeight}px，所有Logo高度统一，与第一个Logo保持一致大小。Logo与下方大标题之间需要保留一行空距（约margin-bottom: 24px）。【重要】深色背景下Logo请使用白色版本显示，浅色背景下使用黑色版本，不确定时默认用白色。不要使用CSS filter来改变Logo颜色（html2canvas不支持），请直接提示用户上传对应颜色版本的Logo。各Logo的img src如下：\n`;
            data.logos.forEach((logo, idx) => {
                prompt += `  - Logo${idx + 1}（${logo.name}）：src="LOGO_IMAGE_${idx + 1}"\n`;
            });
        }

        // 内容介绍（仅有内容时生成）
        if (hasIntro) {
            prompt += `\n### 内容介绍\n${data.contentIntro}\n`;
        }

        // 内容大纲（仅有内容时生成）
        if (hasOutline) {
            prompt += `\n### 内容大纲\n${data.contentOutline}\n`;
        }

        // 课程收益（仅有内容时生成）
        if (hasBenefits) {
            prompt += `\n### 课程收益\n${data.courseBenefits}\n`;
        }

        // 嘉宾（仅有有效嘉宾时生成）
        if (hasSpeakers) {
            prompt += `\n### 分享嘉宾（共${validSpeakers.length}位，请用卡片横向排列展示，使用CSS grid或flexbox确保所有嘉宾在同一行内）\n`;
            validSpeakers.forEach((sp, idx) => {
                prompt += `${idx + 1}. ${sp.name}`;
                if (sp.desc) prompt += ` — ${sp.desc}`;
                if (sp.avatar) {
                    prompt += `\n   头像：<img src="SPEAKER_AVATAR_${idx + 1}">`;
                }
                prompt += '\n';
            });
        }

        // 报名入口（始终生成）
        prompt += `\n### 报名入口
- 请添加一个醒目的"立即报名"按钮，放在头部区域的活动形式信息栏下方（在header内部、info-bar之后）
- 按钮样式要突出、吸引点击，在深色背景下使用白色底+主题色文字的配色方案
- 按钮链接用占位符 href="REGISTER_LINK_URL"
`;

        // 二维码 + 礼品图
        if (hasQrcode && hasGift) {
            prompt += `\n### 群二维码 + 礼品展示（必须同一行）
- 【重要】群二维码和礼品图必须放在同一行（使用 grid 两列或 flexbox 横向排列），绝对不能拆成两行纵向堆叠
- 左侧：群二维码图片 <img src="QRCODE_IMAGE_URL">，配文字"扫码入群，获取更多信息"
- 右侧：礼品图片 <img src="GIFT_IMAGE_URL">，配文字"互动赢好礼"
`;
        } else if (hasQrcode) {
            prompt += `\n### 群二维码
- 请展示群二维码图片：<img src="QRCODE_IMAGE_URL">
- 配文字"扫码入群，获取更多信息"
`;
        } else if (hasGift) {
            prompt += `\n### 礼品展示
- 请展示礼品图片：<img src="GIFT_IMAGE_URL">
- 配文字"互动赢好礼"
`;
        }

        // 底部落款（仅有内容时生成）
        if (hasSignature) {
            prompt += `\n### 底部落款\n${data.signature}\n`;
        }

        // ===== 技术要求（根据实际填写内容动态生成） =====
        let techRules = [];
        techRules.push('生成一个完整的、可直接在浏览器打开的HTML文件');
        techRules.push('所有CSS样式内联在<style>标签中，不依赖外部CSS文件（Font Awesome CDN除外）');
        techRules.push('HTML结构语义化，代码整洁');
        techRules.push('海报整体设计要精美、专业，排版要层次分明');

        if (hasOutline) {
            techRules.push('内容大纲部分用编号列表展示');
        }
        if (hasBenefits) {
            techRules.push('课程收益用图标+卡片形式展示，如果是3项则横向一行排列，不要留空白');
        }
        if (hasSpeakers) {
            techRules.push('嘉宾信息用卡片+头像形式横向一行排列展示，不要留空白');
        }

        techRules.push('所有并列展示的内容（如3个卡片、3个收益项），统一横向排列在一行内，不要纵向堆叠，不要留大面积空白');

        const hasAnyImage = hasLogos || hasSpeakers || hasQrcode || hasGift;
        if (hasAnyImage) {
            techRules.push('海报内所有图片（Logo、头像、二维码、礼品图）的src属性请使用上文中给出的占位符，我会在后续替换为真实图片');
        }

        techRules.push('【重要】大标题和所有文字不要使用 -webkit-background-clip: text 或 background-clip: text 等CSS属性来做渐变文字效果，因为导出图片时html2canvas不支持该特性会导致文字不可见。请改用纯色 color + text-shadow 来实现视觉效果');

        if (hasLogos) {
            techRules.push(`【重要】Logo必须放在海报左上角（左对齐），Logo高度设为 ${data.logoHeight}px，多个Logo之间保持一致的大小（以第一个Logo为基准）。Logo与大标题之间需保留一行空距（约24px）`);
            techRules.push('【重要】Logo图片的img标签不要使用CSS filter属性（如brightness、invert、grayscale等），因为html2canvas导出图片时不支持filter会导致Logo变黑。如需调节Logo亮度请直接用opacity属性。深色背景下Logo应使用白色版本，浅色背景下使用黑色版本，不确定时默认使用白色版本');
        }

        techRules.push('【重要】海报不能有大量留白，整体布局必须紧凑。各section之间margin-bottom不超过20px，卡片内padding适中（16px左右），内容信息充实饱满，避免出现空旷区域。文字段落之间行距和间距要紧凑');

        if (hasQrcode && hasGift) {
            techRules.push('【重要】如果同时存在群二维码和礼品图，必须将两者放在同一行横向排列（使用CSS grid的repeat(2,1fr)或flexbox横向布局），绝对不能拆成上下两行纵向堆叠');
        }
        if (hasSpeakers) {
            techRules.push(`【重要】嘉宾卡片必须横向排列在同一行内（使用CSS grid的repeat(${validSpeakers.length},1fr)，或flexbox横向布局），不要纵向堆叠`);
        }

        techRules.push('【重要】字体必须包含"微软雅黑"：font-family: \'PingFang SC\', \'Microsoft YaHei\', \'微软雅黑\', sans-serif');
        techRules.push('【重要】海报中所有板块标题、标签、装饰文字等不要添加英文翻译（如Introduction、Agenda、Benefits、Speakers、Registration Open、Powered by等），只使用中文即可。去掉所有英文副标题、英文装饰文字');

        if (hasTitle) {
            techRules.push('【重要】大标题必须居中显示（text-align: center）。大标题一般不换行，如果标题确实太长需要换行，只能在"："（全角冒号）、":"（半角冒号）、"---"、"-"等分隔符处换行，不要在其他位置随意断行。标题可以对关键部分使用不同颜色（如高亮色）来增加层次感，但绝对不能使用 background-clip: text，只用纯色 color + text-shadow 来实现');
        }

        // 如果有留空的模块，添加一条总体提醒
        const emptyModules = [];
        if (!hasTitle) emptyModules.push('大标题');
        if (!hasTime) emptyModules.push('活动时间');
        if (!hasIntro) emptyModules.push('内容介绍');
        if (!hasOutline) emptyModules.push('内容大纲');
        if (!hasBenefits) emptyModules.push('课程收益');
        if (!hasSpeakers) emptyModules.push('分享嘉宾');
        if (!hasQrcode) emptyModules.push('群二维码');
        if (!hasGift) emptyModules.push('礼品图');
        if (!hasSignature) emptyModules.push('底部落款');

        if (emptyModules.length > 0) {
            techRules.push(`【重要】以下模块用户未填写内容，请不要在海报中生成对应的HTML区域和CSS样式，海报布局中也不要为其预留空间：${emptyModules.join('、')}`);
        }

        prompt += `\n## 三、技术要求\n`;
        techRules.forEach((rule, idx) => {
            prompt += `${idx + 1}. ${rule}\n`;
        });

        prompt += `\n请直接输出完整的HTML代码，不要额外解释。`;

        return prompt;
    }

    // ===== 替换图片占位符为Base64 =====
    function replaceImagePlaceholders(html) {
        if (state.bgImage) {
            html = html.replace(/BACKGROUND_IMAGE_URL/g, state.bgImage.dataUrl);
        }
        state.logos.forEach((logo, idx) => {
            html = html.replace(new RegExp(`LOGO_IMAGE_${idx + 1}`, 'g'), logo.dataUrl);
        });
        state.speakers.forEach((sp, idx) => {
            if (sp.avatar) {
                html = html.replace(new RegExp(`SPEAKER_AVATAR_${idx + 1}`, 'g'), sp.avatar.dataUrl);
            }
        });
        if (state.qrcodeImage) {
            html = html.replace(/QRCODE_IMAGE_URL/g, state.qrcodeImage.dataUrl);
        }
        if (state.giftImage) {
            html = html.replace(/GIFT_IMAGE_URL/g, state.giftImage.dataUrl);
        }
        return html;
    }

    // ===== 预览HTML =====
    let previewDebounce = null;
    function updatePreview() {
        clearTimeout(previewDebounce);
        previewDebounce = setTimeout(() => {
            const html = $('#htmlEditor').value.trim();
            const frame = $('#previewFrame');
            const empty = $('#previewEmpty');
            if (!html) { empty.style.display = 'flex'; frame.srcdoc = ''; return; }
            empty.style.display = 'none';
            frame.srcdoc = replaceImagePlaceholders(html);
        }, 400);
    }

    // ===== 导出图片 =====
    async function exportImage() {
        const frame = $('#previewFrame');
        const frameDoc = frame.contentDocument || frame.contentWindow.document;
        const body = frameDoc.body;
        if (!body || !body.innerHTML.trim()) { showToast('预览内容为空，请先粘贴HTML代码', 'error'); return; }

        const format = document.querySelector('input[name="exportFormat"]:checked')?.value || 'png';
        const scale = parseInt($('#exportScale').value) || 2;
        showToast('正在生成图片，请稍候...', 'info');

        try {
            // 优先截取 .poster 容器，避免截取整个documentElement导致的宽度偏差
            const posterEl = frameDoc.querySelector('.poster') || frameDoc.documentElement;
            const canvas = await html2canvas(posterEl, {
                scale,
                useCORS: true,
                allowTaint: true,
                backgroundColor: '#ffffff',
                logging: false,
                // 明确指定截图宽高为目标元素的实际尺寸
                width: posterEl.scrollWidth,
                height: posterEl.scrollHeight,
                // 移除x/y偏移
                x: 0,
                y: 0,
                // onclone回调：在克隆DOM中确保背景图被正确处理
                onclone: function(clonedDoc) {
                    const clonedPoster = clonedDoc.querySelector('.poster');
                    if (clonedPoster) {
                        // 确保poster容器没有溢出
                        clonedPoster.style.overflow = 'hidden';
                        clonedPoster.style.borderRadius = '0';
                    }
                    // 确保header区域不溢出
                    const clonedHeader = clonedDoc.querySelector('.header');
                    if (clonedHeader) {
                        clonedHeader.style.overflow = 'hidden';
                    }
                }
            });
            const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
            const quality = format === 'jpg' ? 0.92 : undefined;
            const link = document.createElement('a');
            link.download = `海报_${Date.now()}.${format}`;
            link.href = canvas.toDataURL(mimeType, quality);
            link.click();
            showToast('图片导出成功！', 'success');
        } catch (err) {
            console.error('Export error:', err);
            showToast('导出失败：' + err.message, 'error');
        }
    }

    // ===== 重置表单 =====
    function resetForm() {
        if (!confirm('确定要清空所有已填写的内容吗？')) return;

        $('#shareTitle').value = '';
        $('#contentIntro').value = '';
        $('#contentOutline').value = '';
        $('#courseBenefits').value = '';
        $('#shareTime').value = '';
        $('#shareFormat').value = '线上直播';
        $('#signature').value = '关于本课程如有疑问，欢迎随时联系ericxyliu(刘晓轶)、v_yyunnchen(陈艺芸)，谢谢!';
        $('#colorScheme').value = 'auto';
        $('#logoHeight').value = '16';

        state.bgImage = null;
        state.qrcodeImage = null;
        state.giftImage = null;
        state.logos = [];
        state.speakers = [];
        speakerIdCounter = 0;

        $('#bgPreviewImg').src = ''; $('#bgPlaceholder').style.display = ''; $('#bgPreview').style.display = 'none'; $('#bgUpload').value = '';
        $('#qrcodePreviewImg').src = ''; $('#qrcodePlaceholder').style.display = ''; $('#qrcodePreview').style.display = 'none'; $('#qrcodeUpload').value = '';
        $('#giftPreviewImg').src = ''; $('#giftPlaceholder').style.display = ''; $('#giftPreview').style.display = 'none'; $('#giftUpload').value = '';
        $('#logoGrid').innerHTML = ''; $('#logoCount').textContent = '0'; $('#logoUploadArea').style.display = '';

        $$('.template-item').forEach(i => i.classList.remove('active'));
        $('.template-item[data-template="tech-blue"]').classList.add('active');
        state.selectedTemplate = 'tech-blue';

        addSpeaker(); addSpeaker();
        updateColorSchemeState();
        showToast('表单已重置', 'success');
    }

    // ===== 初始化 =====
    function init() {
        initTemplateSelector();

        setupSingleUpload('bgUploadArea', 'bgUpload', 'bgPlaceholder', 'bgPreview', 'bgPreviewImg', 'bgImage');
        setupSingleUpload('qrcodeUploadArea', 'qrcodeUpload', 'qrcodePlaceholder', 'qrcodePreview', 'qrcodePreviewImg', 'qrcodeImage');
        setupSingleUpload('giftUploadArea', 'giftUpload', 'giftPlaceholder', 'giftPreview', 'giftPreviewImg', 'giftImage');
        initLogoUpload();

        // 默认两位嘉宾
        addSpeaker(); addSpeaker();

        // 添加嘉宾按钮
        $('#btnAddSpeaker').addEventListener('click', () => addSpeaker());

        $('#btnReset').addEventListener('click', resetForm);

        // 生成Prompt
        $('#btnGenPrompt').addEventListener('click', () => {
            const data = collectFormData();
            const prompt = generatePrompt(data);
            state.generatedPrompt = prompt;
            $('#promptEditor').value = prompt;
            goToStep(2);
        });

        // 步骤二
        $('#btnCopyPrompt').addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText($('#promptEditor').value);
                showToast('Prompt已复制到剪贴板！', 'success');
            } catch {
                $('#promptEditor').select();
                document.execCommand('copy');
                showToast('Prompt已复制！', 'success');
            }
        });
        $('#btnResetPrompt').addEventListener('click', () => {
            if (state.generatedPrompt) { $('#promptEditor').value = state.generatedPrompt; showToast('已还原', 'success'); }
        });
        $('#btnBackToForm').addEventListener('click', () => goToStep(1));
        $('#btnGoToPreview').addEventListener('click', () => goToStep(3));

        // 步骤三
        $('#btnBackToPrompt').addEventListener('click', () => goToStep(2));
        $('#btnPasteHtml').addEventListener('click', async () => {
            try {
                const text = await navigator.clipboard.readText();
                if (text) { $('#htmlEditor').value = text; updatePreview(); showToast('已粘贴', 'success'); }
            } catch { showToast('无法读取剪贴板，请手动粘贴', 'error'); }
        });
        $('#btnClearHtml').addEventListener('click', () => {
            if ($('#htmlEditor').value && !confirm('确定要清空编辑器吗？')) return;
            $('#htmlEditor').value = ''; updatePreview();
        });
        $('#btnRefreshPreview').addEventListener('click', updatePreview);
        $('#htmlEditor').addEventListener('input', updatePreview);
        $('#htmlEditor').addEventListener('keydown', (e) => {
            if (e.key === 'Tab') {
                e.preventDefault();
                const ta = e.target, start = ta.selectionStart, end = ta.selectionEnd;
                ta.value = ta.value.substring(0, start) + '  ' + ta.value.substring(end);
                ta.selectionStart = ta.selectionEnd = start + 2;
            }
        });
        $('#btnExport').addEventListener('click', exportImage);

        // 步骤指示器
        $$('.step-indicator').forEach(ind => {
            ind.addEventListener('click', () => {
                const step = parseInt(ind.dataset.step);
                if (step <= state.currentStep) goToStep(step);
            });
        });

        // 默认时间
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(14, 30, 0, 0);
        const pad = (n) => String(n).padStart(2, '0');
        $('#shareTime').value = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}T${pad(tomorrow.getHours())}:${pad(tomorrow.getMinutes())}`;
    }

    document.addEventListener('DOMContentLoaded', init);
})();
