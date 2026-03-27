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
        logos: [],           // [{ dataUrl, name, height: 16 }]
        speakers: [],       // [{ name, desc, avatar: { dataUrl, name } | null }]
        qrcodeImage: null,
        giftImage: null,
        generatedPrompt: '',
        // Logo全局设置
        logoGap: 16,
        logoDivider: true,  // Logo间渐变竖线
        // 展示风格选择
        outlineStyle: 'accordion',  // timeline | card | list | accordion
        benefitStyle: 'bubble',    // bubble | card | list | icon-grid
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
        // 记录用户曾到达的最高步骤，用于指示器样式
        if (!state.maxStep || step > state.maxStep) state.maxStep = step;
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
                    state.logos.push({ dataUrl, name: file.name, height: 20 });
                } catch { }
            }
            renderLogos();
        }
    }

    function renderLogos() {
        const grid = $('#logoGrid');
        const count = $('#logoCount');
        const area = $('#logoUploadArea');
        grid.innerHTML = '';
        state.logos.forEach((logo, idx) => {
            const div = document.createElement('div');
            div.className = 'logo-item-card';
            div.innerHTML = `
                <div class="logo-item-preview">
                    <img src="${logo.dataUrl}" alt="${logo.name}" title="${logo.name}">
                    <button class="remove-btn" title="移除"><i class="fas fa-times"></i></button>
                </div>
                <div class="logo-item-height">
                    <label>高度</label>
                    <input type="number" class="form-input logo-height-input" value="${logo.height}" min="8" max="120" step="1">
                    <span class="setting-unit">px</span>
                </div>
            `;
            div.querySelector('.remove-btn').addEventListener('click', () => { state.logos.splice(idx, 1); renderLogos(); });
            div.querySelector('.logo-height-input').addEventListener('input', (e) => {
                logo.height = parseInt(e.target.value) || 20;
            });
            grid.appendChild(div);
        });
        count.textContent = state.logos.length;
        area.style.display = state.logos.length >= 6 ? 'none' : '';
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
            logoGap: parseInt($('#logoGap').value) || 16,
            logoDivider: $('#logoDivider').checked,
            speakers: state.speakers,
            shareTitle: $('#shareTitle').value.trim(),
            contentIntro: $('#contentIntro').value.trim(),
            contentOutline: $('#contentOutline').value.trim(),
            outlineStyle: state.outlineStyle,
            courseBenefits: $('#courseBenefits').value.trim(),
            benefitStyle: state.benefitStyle,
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
${data.hasBgImage ? `- 注意：用户已上传自定义底图（${data.bgImageName}），底图必须作为整个 .poster 容器的最底层背景（不是只放在 header 区域）。具体实现方式：在 .poster 容器上设置 background-image: url('BACKGROUND_IMAGE_URL')（background-size: cover; background-position: center; background-repeat: no-repeat），底图铺满整个海报作为最底层。header 区域使用半透明渐变遮罩覆盖在底图上方即可，header 自身不要再单独设置 background-image。其他内容区域（content-body、footer等）也通过半透明或纯色背景覆盖在底图上方。这样可以确保底图始终在最底层，不会出现黑边` : ''}
- 使用现代CSS（渐变、圆角、阴影、卡片式布局）
- 海报最顶部和最底部各添加一条与海报整体色彩风格统一的渐变装饰线（高度4~6px，使用主色调线性渐变从左到右，不要圆角）。顶部装饰线距离海报顶部22px、距离左右各18px；底部装饰线距离海报底部22px、距离左右各18px
- 引入 Font Awesome 6 图标库用于装饰
- 字体使用 'PingFang SC', 'Microsoft YaHei', '微软雅黑', sans-serif

## 二、海报内容结构

### 头部区域`;

        if (hasTitle) {
            prompt += `\n- 大标题：${data.shareTitle}`;
        }
        if (hasTime) {
            prompt += `\n- 【必须紧跟在大标题正下方显示】活动时间：${data.shareTime}`;
        }
        prompt += `\n- 【必须紧跟在大标题正下方显示】活动形式：${data.shareFormat}`;
        if (hasTime) {
            prompt += `\n- 【重要布局要求】活动时间和活动形式必须显示在大标题的正下方（header区域内），不能放在其他位置。建议使用info-bar样式横向排列展示时间和形式信息`;
        }

        // Logo
        if (hasLogos) {
            const logoDividerDesc = data.logoDivider ? `。每两个Logo中间添加一条渐变小竖线作为分隔（竖线高度与最高Logo一致，宽度1.5px，使用主题色渐变，透明度0.4左右，上下为透明、中间为主色调的渐变效果），竖线与Logo之间的间距为Logo间距的一半` : '';
            prompt += `\n- Logo区域放在海报左上角（左对齐），共${data.logos.length}个Logo横向排列，Logo之间间距为 ${data.logoGap}px，每个Logo宽度自适应（auto）${logoDividerDesc}。Logo与下方大标题之间需要保留一行空距（约margin-bottom: 24px）。【重要】深色背景下Logo请使用白色版本显示，浅色背景下使用黑色版本，不确定时默认用白色。不要使用CSS filter来改变Logo颜色（html2canvas不支持），请直接提示用户上传对应颜色版本的Logo。各Logo的img src和高度设置如下：\n`;
            data.logos.forEach((logo, idx) => {
                prompt += `  - Logo${idx + 1}（${logo.name}）：src="LOGO_IMAGE_${idx + 1}"，高度设为 ${logo.height}px，宽度自适应\n`;
            });
        }

        // 内容介绍（仅有内容时生成）
        if (hasIntro) {
            prompt += `\n### 内容介绍\n${data.contentIntro}\n`;
        }

        // 内容大纲（仅有内容时生成）
        if (hasOutline) {
            const outlineStyleMap = {
                'timeline': '时间线连接线风格：左侧编号方块 + 连接线，右侧内容卡片。编号方块30×30px，圆角8px，主色渐变背景，间距紧凑（gap:6px），卡片padding:10px 14px',
                'card': '卡片网格风格：使用CSS grid横向排列的卡片（如3项则repeat(3,1fr)），每张卡片有渐变边框和阴影，包含编号+标题+描述，卡片圆角12px',
                'list': '简洁列表风格：带左侧渐变竖条（3px宽）的列表项，每项包含编号圆点+标题+描述，项之间用细线分隔，整体紧凑',
                'accordion': '折叠面板风格（视觉效果，非交互）：类似手风琴组件外观，每项有深色标题栏+浅色展开内容区域，标题栏带箭头图标装饰，层次感强',
            };
            const styleDesc = outlineStyleMap[data.outlineStyle] || outlineStyleMap['timeline'];
            prompt += `\n### 内容大纲（展示风格：${styleDesc}）\n${data.contentOutline}\n`;
        }

        // 课程收益（仅有内容时生成）
        if (hasBenefits) {
            const benefitStyleMap = {
                'bubble': '气泡风格：横向排列的气泡卡片（grid），每个气泡包含图标+短标题（2行以内），不要描述小字，气泡圆角14px，边框2px，渐变背景',
                'card': '卡片风格：横向排列的卡片（如3项则repeat(3,1fr)），每张卡片包含图标+标题+简短描述，卡片有渐变背景和阴影，圆角12px',
                'list': '列表风格：纵向排列的列表项，每项左侧有渐变图标圆圈+右侧标题和描述，项之间用细线分隔，图标和文字水平对齐',
                'icon-grid': '图标网格风格：2×2或N列网格布局，每个格子中央是大图标（40px），下方是标题，整体居中对齐，格子有轻微背景色和边框',
            };
            const styleDesc = benefitStyleMap[data.benefitStyle] || benefitStyleMap['bubble'];
            prompt += `\n### 课程收益（展示风格：${styleDesc}）\n${data.courseBenefits}\n`;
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
            techRules.push(`内容大纲部分请严格按照上文指定的"${data.outlineStyle === 'timeline' ? '时间线' : data.outlineStyle === 'card' ? '卡片式' : data.outlineStyle === 'list' ? '列表式' : '折叠面板'}"展示风格来实现`);
        }
        if (hasBenefits) {
            techRules.push(`课程收益部分请严格按照上文指定的"${data.benefitStyle === 'bubble' ? '气泡式' : data.benefitStyle === 'card' ? '卡片式' : data.benefitStyle === 'list' ? '列表式' : '图标网格'}"展示风格来实现，如果是3项则横向一行排列，不要留空白`);
        }
        if (hasSpeakers) {
            techRules.push('嘉宾信息用卡片+头像形式横向一行排列展示，不要留空白');
        }

        techRules.push('所有并列展示的内容（如3个卡片、3个收益项），统一横向排列在一行内，不要纵向堆叠，不要留大面积空白');

        const hasAnyImage = hasLogos || hasSpeakers || hasQrcode || hasGift;
        if (hasAnyImage) {
            techRules.push('海报内所有图片（Logo、头像、二维码、礼品图）的src属性请使用上文中给出的占位符，我会在后续替换为真实图片');
        }

        if (data.hasBgImage) {
            techRules.push('【重要-底图层级】底图必须设置在 .poster 容器上（background-image），作为整个海报的最底层背景。header区域不要再单独设置 background-image，而是通过一个 position:absolute 的半透明渐变遮罩层覆盖在底图上方（header 自身设置 background: transparent 或 background-color: transparent）。内容区域（content-body）和底部（footer）使用不透明或半透明的纯色背景覆盖在底图上方。这样底图铺满整个海报，不会在任何区域出现黑边或背景色断层。严禁在 .header 上使用深色 background-color（如 #1a0a00 等黑色）作为底图的兜底色，因为这会导致导出图片时出现黑边');
        }

        techRules.push('【重要】大标题和所有文字不要使用 -webkit-background-clip: text 或 background-clip: text 等CSS属性来做渐变文字效果，因为导出图片时html2canvas不支持该特性会导致文字不可见。请改用纯色 color + text-shadow 来实现视觉效果');

        techRules.push('【重要-导出兼容】不要使用 backdrop-filter 或 -webkit-backdrop-filter 属性（html2canvas不支持，导出时毛玻璃效果会消失导致文字不可读）。如需半透明背景效果，请直接使用 rgba() 背景色或半透明渐变。info-bar（活动时间、活动形式区域）的文字颜色必须使用明确的纯色值（如 color: #1b5e20 或 color: #ffffff），不要依赖 backdrop-filter 的视觉效果来保证可读性');

        techRules.push('【重要-导出兼容】活动时间和活动形式前面的小图标请使用 Font Awesome 图标（如 <i class="fas fa-calendar-alt"></i>、<i class="fas fa-video"></i>），并引入 Font Awesome 6 CDN：<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">。不要使用 SVG 内联图标或 CSS 伪元素 content 来显示图标，因为html2canvas对这些的支持不稳定');

        techRules.push('【重要-图标对齐】所有 Font Awesome 图标（<i> 标签）在 CSS 中必须严格设置以下属性以确保导出图片时不发生偏移：(1) 包含图标的容器使用 display:flex + align-items:center 来做垂直居中；(2) 图标 <i> 标签本身设置 display:inline-flex; align-items:center; justify-content:center; line-height:1; vertical-align:middle; (3) 不要依赖 line-height:inherit 或默认值来对齐图标，必须显式设置 line-height:1; (4) 在 flex 容器中，图标元素加上 flex-shrink:0 防止被挤压变形; (5) 气泡图标容器 .bubble-icon 内的 <i> 标签设置 display:block; line-height:1; 确保精确居中');

        if (hasLogos) {
            const dividerRule = data.logoDivider ? '。每两个Logo中间需要有一条渐变小竖线分隔' : '';
            const heightsDesc = data.logos.map((l, i) => `Logo${i+1}=${l.height}px`).join('、');
            techRules.push(`【重要】Logo必须放在海报左上角（左对齐），各Logo高度分别为：${heightsDesc}，宽度均为自适应，Logo之间间距为 ${data.logoGap}px${dividerRule}。Logo与大标题之间需保留一行空距（约24px）`);
            techRules.push('【重要】Logo图片的img标签不要使用CSS filter属性（如brightness、invert、grayscale等），因为html2canvas导出图片时不支持filter会导致Logo变黑。如需调节Logo亮度请直接用opacity属性。深色背景下Logo应使用白色版本，浅色背景下使用黑色版本，不确定时默认使用白色版本');
        }

        techRules.push('【重要】海报不能有大量留白，整体布局必须紧凑。各section之间margin-bottom不超过20px，卡片内padding适中（16px左右），内容信息充实饱满，避免出现空旷区域。文字段落之间行距和间距要紧凑');

        techRules.push('【重要】海报最顶部和最底部各需要添加一条与海报整体色彩风格统一的渐变装饰线。装饰线高度约4~6px，使用海报主色调的线性渐变（从左到右），起到视觉收束和点缀作用。顶部装饰线距离海报顶部22px、距离左右各18px；底部装饰线距离海报底部22px、距离左右各18px。装饰线不要有圆角');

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
            techRules.push('【重要】分享时间和活动形式必须放在大标题的正下方（在header区域内、大标题之后），不能放到海报的其他区域。推荐使用一个info-bar将时间和形式横向排列展示在大标题下方');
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

    /**
     * 基础渲染补丁 CSS —— 预览和导出共用
     * 仅做 margin/padding 清零、居中、grid 不折行等基础处理
     * 不锁定宽度，让海报按自身定义的宽度自然渲染
     */
    const RENDER_PATCH_CSS = `
<style id="__renderPatch__">
    html, body {
        margin: 0 !important;
        padding: 0 !important;
    }
    body {
        display: flex;
        justify-content: center;
        min-height: 100vh;
    }
    .poster {
        margin: 0 auto !important;
        max-width: 100%;
    }
    /* 确保所有常见的 grid 两列/三列布局不折行 */
    .qr-gift-row, [class*="qr-gift"],
    .speaker-grid, .benefit-grid, .intro-grid {
        min-width: 0 !important;
    }
</style>`;

    /**
     * 导出专用额外补丁 CSS —— 仅在导出时注入
     * 彻底消除 body 对 poster 的布局影响，让 poster 紧贴左上角
     */
    const EXPORT_EXTRA_CSS = `
<style id="__exportPatch__">
    * {
        /* 覆盖海报HTML中可能存在的全局 min-height:100vh */
    }
    html {
        margin: 0 !important;
        padding: 0 !important;
        min-height: 0 !important;
        height: auto !important;
        background: #fff !important;
    }
    body {
        margin: 0 !important;
        padding: 0 !important;
        display: block !important;
        justify-content: initial !important;
        align-items: initial !important;
        overflow: visible !important;
        min-height: 0 !important;
        height: auto !important;
        background: #fff !important;
    }
    .poster {
        margin: 0 !important;
        box-shadow: none !important;
        border-radius: 0 !important;
    }

    /* === Font Awesome 图标导出对齐修复 === */
    /* 物化脚本会在 iframe DOM 上将 ::before 替换为真实 span，
       以下 CSS 是兜底保障，确保未被物化的图标也不会偏移。 */

    /* 通用 FA 图标基线修复 */
    .fas, .far, .fab, .fa-solid, .fa-regular, .fa-brands,
    i[class*="fa-"] {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        vertical-align: middle !important;
        line-height: 1 !important;
    }

    /* 已物化的图标：彻底杀死伪元素 */
    .__fa_done__::before,
    .__fa_done__::after {
        content: none !important;
        display: none !important;
    }

    /* 物化出来的 span 精确居中 */
    .__fa_materialized__ {
        line-height: 1 !important;
        display: block !important;
        text-align: center !important;
    }

    /* 在 flex 容器中的图标 */
    [style*="display: flex"] > i[class*="fa-"],
    [style*="display:flex"] > i[class*="fa-"],
    .info-item > i, .badge-header > i, .register-btn > i,
    .bubble-icon > i, .card-label > i {
        flex-shrink: 0 !important;
        align-self: center !important;
        line-height: 1 !important;
    }

    /* 徽章标题中的图标对齐 */
    .badge-header {
        line-height: 1.2 !important;
    }
    .badge-header i {
        line-height: 1 !important;
        vertical-align: middle !important;
    }

    /* 气泡图标容器修复 */
    .bubble-icon {
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        line-height: 1 !important;
    }
    .bubble-icon i {
        line-height: 1 !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
    }

    /* 信息栏图标对齐 */
    .info-item {
        line-height: 1.4 !important;
    }
    .info-item i {
        line-height: 1 !important;
        display: inline-flex !important;
        align-items: center !important;
    }
</style>`;

    function injectPatchCSS(html, extraCSS) {
        let patched = html;
        const css = RENDER_PATCH_CSS + (extraCSS || '');
        if (patched.includes('</head>')) {
            patched = patched.replace('</head>', css + '\n</head>');
        } else if (patched.includes('<body')) {
            patched = patched.replace('<body', css + '\n<body');
        } else {
            patched = css + patched;
        }
        return patched;
    }

    // ===== 行号管理 =====

    let _lastLineCount = 0;

    /**
     * 根据 textarea 内容更新行号
     */
    function updateLineNumbers() {
        const textarea = $('#htmlEditor');
        const lineNumbersEl = $('#lineNumbers');
        if (!textarea || !lineNumbersEl) return;

        const text = textarea.value;
        const lineCount = text ? text.split('\n').length : 1;

        // 只在行数变化时重建 DOM
        if (lineCount !== _lastLineCount) {
            _lastLineCount = lineCount;
            let html = '';
            for (let i = 1; i <= lineCount; i++) {
                html += `<span class="line-num" data-line="${i}">${i}</span>`;
            }
            lineNumbersEl.innerHTML = html;
        }

        // 更新当前行高亮
        updateActiveLineNumber();
        // 同步滚动
        syncLineNumbersScroll();
    }

    /**
     * 高亮当前光标所在行号
     */
    function updateActiveLineNumber() {
        const textarea = $('#htmlEditor');
        const lineNumbersEl = $('#lineNumbers');
        if (!textarea || !lineNumbersEl) return;

        const cursorPos = textarea.selectionStart;
        const textBeforeCursor = textarea.value.substring(0, cursorPos);
        const currentLine = textBeforeCursor.split('\n').length;

        // 移除之前的高亮
        const prev = lineNumbersEl.querySelector('.line-num.active');
        if (prev) prev.classList.remove('active');

        // 添加新高亮
        const target = lineNumbersEl.querySelector(`.line-num[data-line="${currentLine}"]`);
        if (target) target.classList.add('active');
    }

    /**
     * 同步行号容器与 textarea 的滚动位置
     */
    function syncLineNumbersScroll() {
        const textarea = $('#htmlEditor');
        const lineNumbersEl = $('#lineNumbers');
        if (!textarea || !lineNumbersEl) return;
        lineNumbersEl.scrollTop = textarea.scrollTop;
    }

    let previewDebounce = null;
    function updatePreview() {
        clearTimeout(previewDebounce);
        previewDebounce = setTimeout(() => {
            const html = $('#htmlEditor').value.trim();
            const frame = $('#previewFrame');
            const empty = $('#previewEmpty');
            if (!html) { empty.style.display = 'flex'; frame.srcdoc = ''; return; }
            empty.style.display = 'none';
            // 预览仅注入基础补丁CSS（不锁定宽度），海报自适应iframe宽度
            const finalHtml = replaceImagePlaceholders(html);
            frame.srcdoc = injectPatchCSS(finalHtml);
        }, 400);
    }

    // ===== 导出图片 =====

    /**
     * 等待 Font Awesome 等 web 字体在指定文档中加载完成
     * 增强版：不仅等 fonts.ready，还主动检测 Font Awesome 字体是否真正可用
     */
    function waitForFonts(doc) {
        return new Promise(resolve => {
            const checkFontAwesome = () => {
                // 主动检测 Font Awesome 字体是否已加载
                // 通过 document.fonts.check 方法检测
                if (doc.fonts && doc.fonts.check) {
                    try {
                        // Font Awesome 6 使用 "Font Awesome 6 Free" 字体族
                        const fa6Loaded = doc.fonts.check('900 16px "Font Awesome 6 Free"');
                        const fa5Loaded = doc.fonts.check('900 16px "Font Awesome 5 Free"');
                        return fa6Loaded || fa5Loaded;
                    } catch (e) {
                        return false;
                    }
                }
                return false;
            };

            const startTime = Date.now();
            const maxWait = 5000; // 最多等 5 秒

            const poll = () => {
                if (checkFontAwesome() || Date.now() - startTime > maxWait) {
                    resolve();
                    return;
                }
                requestAnimationFrame(poll);
            };

            if (doc.fonts && doc.fonts.ready) {
                doc.fonts.ready.then(() => {
                    // fonts.ready 触发后，再额外检测 Font Awesome 是否真正可用
                    if (checkFontAwesome()) {
                        resolve();
                    } else {
                        // Font Awesome 可能还在加载中，轮询检测
                        poll();
                    }
                }).catch(resolve);
            } else {
                // 不支持 fonts API 时直接 resolve
                resolve();
            }
        });
    }

    /**
     * 等待指定文档中所有 <img> 加载完成
     */
    function waitForImages(rootEl) {
        const imgs = rootEl.querySelectorAll('img');
        const promises = Array.from(imgs).map(img => {
            if (img.complete) return Promise.resolve();
            return new Promise(resolve => {
                img.onload = resolve;
                img.onerror = resolve;
            });
        });
        return Promise.all(promises);
    }

    async function exportImage() {
        const htmlCode = $('#htmlEditor').value.trim();
        if (!htmlCode) { showToast('预览内容为空，请先粘贴HTML代码', 'error'); return; }

        const format = document.querySelector('input[name="exportFormat"]:checked')?.value || 'editable-pptx';

        // ===== 可编辑 PPTX 走独立引擎 =====
        if (format === 'editable-pptx') {
            if (typeof PptxBuilder === 'undefined' || !PptxBuilder.exportEditablePptx) {
                showToast('可编辑 PPTX 引擎未加载，请刷新页面重试', 'error');
                return;
            }
            await PptxBuilder.exportEditablePptx(htmlCode, replaceImagePlaceholders, showToast);
            return;
        }

        // ===== PNG / JPG 走图片渲染引擎 =====
        const scale = parseInt($('#exportScale').value) || 2;
        showToast('正在生成文件，请稍候...', 'info');

        // 创建专用导出 iframe
        // 给足够宽的空间让海报按自身定义的宽度自然渲染
        const iframeWidth = 1200;
        const tempFrame = document.createElement('iframe');
        tempFrame.style.cssText = `position:fixed;left:-9999px;top:0;width:${iframeWidth}px;height:20000px;opacity:0;pointer-events:none;z-index:-9999;border:none;`;
        document.body.appendChild(tempFrame);

        try {
            const finalHtml = replaceImagePlaceholders(htmlCode);

            // 注入基础渲染补丁 + 导出专用补丁（去阴影、圆角等）
            const patchedHtml = injectPatchCSS(finalHtml, EXPORT_EXTRA_CSS);

            // 写入临时 iframe
            const frameDoc = tempFrame.contentDocument || tempFrame.contentWindow.document;
            frameDoc.open();
            frameDoc.write(patchedHtml);
            frameDoc.close();

            // ===== 等待资源：字体 + 图片 + 渲染稳定 =====
            await waitForFonts(frameDoc);
            const posterEl = frameDoc.querySelector('.poster') || frameDoc.body.firstElementChild || frameDoc.body;
            await waitForImages(posterEl);

            // 强制触发一次 reflow，确保所有 Font Awesome 图标完成布局计算
            // 这对于 ::before 伪元素特别重要，因为字体加载后图标的宽高会变化
            void posterEl.offsetHeight;

            // 给浏览器额外的重排时间，确保所有 CSS 计算完成（特别是图标字体）
            await new Promise(r => setTimeout(r, 600));

            // ===== Font Awesome 图标物化（在真实 iframe DOM 上预处理） =====
            // 核心原理：html2canvas 处理 ::before 伪元素时 line-height / baseline
            // 计算不准确导致图标下移。解决方案：
            //   1. 在字体已加载的 iframe 真实 DOM 上读取 ::before 的 content
            //   2. 创建真实 <span> 替代伪元素渲染
            //   3. 注入 CSS 彻底隐藏原始 ::before 伪元素
            //   4. 精确复制原始 <i> 的尺寸（宽高）到物化后的元素
            (function materializeFontAwesome() {
                const frameWin = frameDoc.defaultView;
                if (!frameWin) return;

                const faIcons = posterEl.querySelectorAll(
                    'i.fas, i.far, i.fab, i.fa-solid, i.fa-regular, i.fa-brands, i[class*="fa-"]'
                );

                let materialized = 0;
                faIcons.forEach(icon => {
                    try {
                        // 获取图标元素当前的精确渲染尺寸（包含 ::before 伪元素）
                        const iconRect = icon.getBoundingClientRect();
                        const iconW = iconRect.width;
                        const iconH = iconRect.height;

                        // 读取 ::before 伪元素的 content
                        const beforeStyle = frameWin.getComputedStyle(icon, '::before');
                        const content = beforeStyle.getPropertyValue('content');
                        if (!content || content === 'none' || content === 'normal' || content === '""') return;

                        // 提取实际字符（去除引号）
                        const char = content.replace(/['"]/g, '');
                        if (!char) return;

                        // 读取伪元素的字体信息
                        const fontFamily = beforeStyle.getPropertyValue('font-family');
                        const fontWeight = beforeStyle.getPropertyValue('font-weight');

                        // 读取图标自身的样式
                        const iconStyle = frameWin.getComputedStyle(icon);
                        const fontSize = iconStyle.getPropertyValue('font-size');
                        const color = iconStyle.getPropertyValue('color');

                        // 避免重复处理
                        if (icon.querySelector('.__fa_materialized__')) return;

                        // 创建承载图标字符的 span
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
                            '-moz-osx-font-smoothing:grayscale',
                            'font-style:normal',
                            'font-variant:normal',
                            'speak:never',
                        ].join(';');

                        // 将 <i> 改为 flex 容器居中，并锁定原始宽高
                        icon.style.display = 'inline-flex';
                        icon.style.alignItems = 'center';
                        icon.style.justifyContent = 'center';
                        icon.style.lineHeight = '1';
                        icon.style.verticalAlign = 'middle';
                        // 锁定原始宽高，防止物化后尺寸变化
                        if (iconW > 0 && iconH > 0) {
                            icon.style.width = iconW + 'px';
                            icon.style.height = iconH + 'px';
                        }
                        icon.style.overflow = 'hidden';

                        // 标记为已物化（用于 CSS 选择器隐藏 ::before）
                        icon.classList.add('__fa_done__');

                        // 插入真实 span
                        icon.insertBefore(span, icon.firstChild);
                        materialized++;
                    } catch (e) {
                        // 单个图标处理失败不影响整体
                    }
                });

                // 注入 CSS 强制隐藏已物化图标的 ::before 伪元素
                if (materialized > 0) {
                    const killPseudoStyle = frameDoc.createElement('style');
                    killPseudoStyle.id = '__fa_kill_pseudo__';
                    killPseudoStyle.textContent = `
                        .__fa_done__::before {
                            content: none !important;
                            display: none !important;
                        }
                        .__fa_done__::after {
                            content: none !important;
                            display: none !important;
                        }
                        .__fa_materialized__ {
                            line-height: 1 !important;
                            display: block !important;
                            text-align: center !important;
                        }
                    `;
                    (frameDoc.head || frameDoc.documentElement).appendChild(killPseudoStyle);

                    // 物化后再次触发 reflow 并短暂等待，确保新布局稳定
                    void posterEl.offsetHeight;
                }
            })();

            // 物化完成后短暂等待，确保新布局完全稳定
            await new Promise(r => setTimeout(r, 300));

            // 获取 poster 精确渲染尺寸
            const posterRect = posterEl.getBoundingClientRect();
            const posterWidth = Math.ceil(posterRect.width);
            const posterHeight = Math.ceil(posterRect.height);

            if (posterWidth <= 0 || posterHeight <= 0) {
                throw new Error('海报元素尺寸为 0，请检查 HTML 代码');
            }

            // 将 iframe 尺寸精确收缩到 poster 大小，彻底消除多余空间
            tempFrame.style.width = posterWidth + 'px';
            tempFrame.style.height = posterHeight + 'px';
            await new Promise(r => setTimeout(r, 300));

            // 重新测量最终尺寸（iframe收缩后poster可能微调）
            const finalRect = posterEl.getBoundingClientRect();
            const finalWidth = Math.ceil(finalRect.width);
            const finalHeight = Math.ceil(finalRect.height);

            // 再次精确匹配
            tempFrame.style.width = finalWidth + 'px';
            tempFrame.style.height = finalHeight + 'px';
            await new Promise(r => setTimeout(r, 200));

            // ===== html2canvas 截图 =====
            const canvas = await html2canvas(posterEl, {
                scale,
                useCORS: true,
                allowTaint: true,
                backgroundColor: '#ffffff',
                logging: false,
                width: finalWidth,
                height: finalHeight,
                windowWidth: finalWidth,
                windowHeight: finalHeight,
                x: 0,
                y: 0,
                onclone: function(clonedDoc, clonedEl) {
                    // 彻底重置 html 和 body，让 poster 紧贴左上角，无任何多余空间
                    clonedDoc.documentElement.style.cssText =
                        'margin:0!important;padding:0!important;min-height:0!important;height:auto!important;background:#fff!important;';
                    clonedDoc.body.style.cssText =
                        'margin:0!important;padding:0!important;min-height:0!important;height:auto!important;' +
                        'display:block!important;overflow:hidden!important;background:#fff!important;';
                    // poster 精确尺寸，紧贴左上角
                    clonedEl.style.width = finalWidth + 'px';
                    clonedEl.style.maxWidth = finalWidth + 'px';
                    clonedEl.style.minWidth = finalWidth + 'px';
                    clonedEl.style.height = 'auto';
                    clonedEl.style.margin = '0';
                    clonedEl.style.padding = '0';
                    clonedEl.style.boxShadow = 'none';
                    clonedEl.style.borderRadius = '0';
                    clonedEl.style.overflow = 'hidden';

                    // === 底图层级修复 ===
                    // 如果底图在 .header 而不是 .poster 上，将其提升到 .poster 最底层
                    // 防止 header 的深色 background-color 在底图未覆盖区域产生黑边
                    const posterStyle = clonedDoc.defaultView.getComputedStyle(clonedEl);
                    const posterBgImg = posterStyle.backgroundImage;
                    const hasPosterBgImg = posterBgImg && posterBgImg !== 'none';

                    if (!hasPosterBgImg) {
                        // .poster 没有底图，检查 .header 是否有底图
                        const headerEl = clonedEl.querySelector('.header');
                        if (headerEl) {
                            const headerStyle = clonedDoc.defaultView.getComputedStyle(headerEl);
                            const headerBgImg = headerStyle.backgroundImage;
                            if (headerBgImg && headerBgImg !== 'none' && headerBgImg.indexOf('url(') !== -1) {
                                // 将底图从 header 提升到 poster
                                clonedEl.style.backgroundImage = headerBgImg;
                                clonedEl.style.backgroundSize = 'cover';
                                clonedEl.style.backgroundPosition = 'center top';
                                clonedEl.style.backgroundRepeat = 'no-repeat';
                                // header 移除底图，改为透明背景
                                headerEl.style.backgroundImage = 'none';
                                headerEl.style.backgroundColor = 'transparent';
                            }
                        }
                    }

                    // Font Awesome 图标物化已在 onclone 之前的 iframe DOM 上预处理完成。
                    // 以下是双重保障：确保克隆 DOM 中已物化图标的伪元素被彻底隐藏。
                    if (!clonedDoc.getElementById('__fa_clone_kill__')) {
                        const killStyle = clonedDoc.createElement('style');
                        killStyle.id = '__fa_clone_kill__';
                        killStyle.textContent = `
                            .__fa_done__::before,
                            .__fa_done__::after {
                                content: none !important;
                                display: none !important;
                                width: 0 !important;
                                height: 0 !important;
                                font-size: 0 !important;
                            }
                            .__fa_materialized__ {
                                line-height: 1 !important;
                                display: block !important;
                            }
                        `;
                        (clonedDoc.head || clonedDoc.documentElement).appendChild(killStyle);
                    }
                }
            });

            // ===== 根据格式导出图片 =====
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
        } finally {
            tempFrame.remove();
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
        $('#shareFormat').value = 'Q-learning线上直播';
        $('#signature').value = '关于本课程如有疑问，欢迎随时联系ericxyliu(刘晓轶)、v_yyunnchen(陈艺芸)，谢谢!';
        $('#colorScheme').value = 'auto';
        $('#logoGap').value = '16';
        $('#logoDivider').checked = true;

        // 重置展示风格选择器
        state.outlineStyle = 'accordion';
        state.benefitStyle = 'bubble';
        setStylePicker('outlineStylePicker', 'accordion');
        setStylePicker('benefitStylePicker', 'bubble');
        renderOutlinePreview('accordion');
        renderBenefitPreview('bubble');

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

    // ===== 风格选择器 + 预览 =====
    function initStylePickers() {
        // 内容大纲风格
        $$('#outlineStylePicker .style-option').forEach(opt => {
            opt.addEventListener('click', () => {
                $$('#outlineStylePicker .style-option').forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                state.outlineStyle = opt.dataset.value;
                renderOutlinePreview(state.outlineStyle);
            });
        });
        // 课程收益风格
        $$('#benefitStylePicker .style-option').forEach(opt => {
            opt.addEventListener('click', () => {
                $$('#benefitStylePicker .style-option').forEach(o => o.classList.remove('active'));
                opt.classList.add('active');
                state.benefitStyle = opt.dataset.value;
                renderBenefitPreview(state.benefitStyle);
            });
        });
        // 初始渲染
        renderOutlinePreview(state.outlineStyle);
        renderBenefitPreview(state.benefitStyle);
    }

    // ===== 内容大纲风格预览 =====
    function renderOutlinePreview(style) {
        const box = $('#outlineStylePreview');
        if (!box) return;
        const items = ['技术架构解析', '核心算法讲解', '实战案例分享'];
        let html = '';
        if (style === 'timeline') {
            html = `<div class="sp-timeline">`;
            items.forEach((item, i) => {
                html += `<div class="sp-tl-item">
                    <div class="sp-tl-num">${i + 1}</div>
                    <div class="sp-tl-line"></div>
                    <div class="sp-tl-content">${item}</div>
                </div>`;
            });
            html += `</div>`;
        } else if (style === 'card') {
            html = `<div class="sp-card-grid">`;
            items.forEach((item, i) => {
                html += `<div class="sp-card"><span class="sp-card-num">${i + 1}</span>${item}</div>`;
            });
            html += `</div>`;
        } else if (style === 'list') {
            html = `<div class="sp-list">`;
            items.forEach((item, i) => {
                html += `<div class="sp-list-item"><div class="sp-list-bar"></div><span class="sp-list-dot">${i + 1}</span><span>${item}</span></div>`;
            });
            html += `</div>`;
        } else if (style === 'accordion') {
            html = `<div class="sp-accordion">`;
            items.forEach((item, i) => {
                html += `<div class="sp-acc-item">
                    <div class="sp-acc-header"><i class="fas fa-chevron-right"></i> 第${i + 1}章 ${item}</div>
                    <div class="sp-acc-body">此处展开显示详细内容...</div>
                </div>`;
            });
            html += `</div>`;
        }
        box.innerHTML = `<div class="sp-label"><i class="fas fa-eye"></i> 布局预览</div>${html}`;
    }

    // ===== 课程收益风格预览 =====
    function renderBenefitPreview(style) {
        const box = $('#benefitStylePreview');
        if (!box) return;
        const items = [
            { icon: 'fa-lightbulb', text: '掌握核心原理' },
            { icon: 'fa-rocket', text: '了解应用场景' },
            { icon: 'fa-trophy', text: '获取实战经验' },
        ];
        let html = '';
        if (style === 'bubble') {
            html = `<div class="sp-bubble-grid">`;
            items.forEach(item => {
                html += `<div class="sp-bubble"><div class="sp-bubble-icon"><i class="fas ${item.icon}"></i></div><span>${item.text}</span></div>`;
            });
            html += `</div>`;
        } else if (style === 'card') {
            html = `<div class="sp-bcard-grid">`;
            items.forEach(item => {
                html += `<div class="sp-bcard"><div class="sp-bcard-icon"><i class="fas ${item.icon}"></i></div><div class="sp-bcard-text">${item.text}</div><div class="sp-bcard-desc">简短描述内容</div></div>`;
            });
            html += `</div>`;
        } else if (style === 'list') {
            html = `<div class="sp-blist">`;
            items.forEach(item => {
                html += `<div class="sp-blist-item"><div class="sp-blist-icon"><i class="fas ${item.icon}"></i></div><div><div class="sp-blist-title">${item.text}</div><div class="sp-blist-desc">详细描述内容</div></div></div>`;
            });
            html += `</div>`;
        } else if (style === 'icon-grid') {
            html = `<div class="sp-igrid">`;
            items.forEach(item => {
                html += `<div class="sp-igrid-item"><i class="fas ${item.icon}"></i><span>${item.text}</span></div>`;
            });
            html += `</div>`;
        }
        box.innerHTML = `<div class="sp-label"><i class="fas fa-eye"></i> 布局预览</div>${html}`;
    }

    function setStylePicker(pickerId, value) {
        $$(`#${pickerId} .style-option`).forEach(opt => {
            opt.classList.remove('active');
            if (opt.dataset.value === value) opt.classList.add('active');
        });
    }

    // ===== 草稿管理（localStorage） =====
    const DRAFT_KEY = 'poster_tool_draft';

    function collectDraftData() {
        return {
            version: 2,
            timestamp: Date.now(),
            selectedTemplate: state.selectedTemplate,
            bgImage: state.bgImage,
            logos: state.logos,
            speakers: state.speakers.map(sp => ({
                name: sp.name,
                desc: sp.desc,
                avatar: sp.avatar,
            })),
            qrcodeImage: state.qrcodeImage,
            giftImage: state.giftImage,
            // 表单文本值
            shareTitle: $('#shareTitle').value,
            contentIntro: $('#contentIntro').value,
            contentOutline: $('#contentOutline').value,
            courseBenefits: $('#courseBenefits').value,
            shareTime: $('#shareTime').value,
            shareFormat: $('#shareFormat').value,
            signature: $('#signature').value,
            colorScheme: $('#colorScheme').value,
            logoGap: $('#logoGap').value,
            logoDivider: $('#logoDivider').checked,
            // 风格选择
            outlineStyle: state.outlineStyle,
            benefitStyle: state.benefitStyle,
            // 步骤二的prompt
            generatedPrompt: state.generatedPrompt,
            promptEditor: $('#promptEditor').value,
            // 步骤三的HTML
            htmlEditor: $('#htmlEditor').value,
        };
    }

    function saveDraft() {
        try {
            const data = collectDraftData();
            const json = JSON.stringify(data);
            localStorage.setItem(DRAFT_KEY, json);
            updateDraftUI();
            showToast(`草稿已保存（${formatDraftTime(data.timestamp)}）`, 'success');
        } catch (e) {
            if (e.name === 'QuotaExceededError') {
                showToast('存储空间不足，请清理浏览器缓存后重试', 'error');
            } else {
                showToast('草稿保存失败：' + e.message, 'error');
            }
        }
    }

    function loadDraft() {
        try {
            const json = localStorage.getItem(DRAFT_KEY);
            if (!json) { showToast('没有找到已保存的草稿', 'error'); return; }
            const data = JSON.parse(json);
            applyDraft(data);
            showToast('草稿已恢复', 'success');
        } catch (e) {
            showToast('草稿恢复失败：' + e.message, 'error');
        }
    }

    function applyDraft(data) {
        // 模板选择
        $$('.template-item').forEach(i => i.classList.remove('active'));
        const tplEl = $(`.template-item[data-template="${data.selectedTemplate}"]`);
        if (tplEl) tplEl.classList.add('active');
        state.selectedTemplate = data.selectedTemplate || 'tech-blue';

        // 表单文本值
        $('#shareTitle').value = data.shareTitle || '';
        $('#contentIntro').value = data.contentIntro || '';
        $('#contentOutline').value = data.contentOutline || '';
        $('#courseBenefits').value = data.courseBenefits || '';
        $('#shareTime').value = data.shareTime || '';
        $('#shareFormat').value = data.shareFormat || 'Q-learning线上直播';
        $('#signature').value = data.signature || '';
        $('#colorScheme').value = data.colorScheme || 'auto';
        $('#logoGap').value = data.logoGap || '16';
        $('#logoDivider').checked = data.logoDivider !== false;

        // 风格选择
        state.outlineStyle = data.outlineStyle || 'accordion';
        state.benefitStyle = data.benefitStyle || 'bubble';
        setStylePicker('outlineStylePicker', state.outlineStyle);
        setStylePicker('benefitStylePicker', state.benefitStyle);
        renderOutlinePreview(state.outlineStyle);
        renderBenefitPreview(state.benefitStyle);

        // 图片状态
        state.bgImage = data.bgImage || null;
        state.qrcodeImage = data.qrcodeImage || null;
        state.giftImage = data.giftImage || null;

        // 恢复底图预览
        restoreImagePreview(state.bgImage, 'bgPreviewImg', 'bgPlaceholder', 'bgPreview');
        restoreImagePreview(state.qrcodeImage, 'qrcodePreviewImg', 'qrcodePlaceholder', 'qrcodePreview');
        restoreImagePreview(state.giftImage, 'giftPreviewImg', 'giftPlaceholder', 'giftPreview');

        // 恢复Logo
        state.logos = data.logos || [];
        renderLogosFromState();

        // 恢复嘉宾
        state.speakers = [];
        speakerIdCounter = 0;
        const savedSpeakers = data.speakers || [];
        if (savedSpeakers.length > 0) {
            savedSpeakers.forEach(sp => {
                const id = ++speakerIdCounter;
                state.speakers.push({ id, name: sp.name || '', desc: sp.desc || '', avatar: sp.avatar || null });
            });
        } else {
            addSpeaker(); addSpeaker();
        }
        renderSpeakers();

        // 恢复prompt
        state.generatedPrompt = data.generatedPrompt || '';
        $('#promptEditor').value = data.promptEditor || '';

        // 恢复HTML编辑器
        $('#htmlEditor').value = data.htmlEditor || '';
        updateLineNumbers();

        updateColorSchemeState();
    }

    function restoreImagePreview(imgData, previewImgId, placeholderId, previewId) {
        const previewImg = $(`#${previewImgId}`);
        const placeholder = $(`#${placeholderId}`);
        const preview = $(`#${previewId}`);
        if (imgData && imgData.dataUrl) {
            previewImg.src = imgData.dataUrl;
            placeholder.style.display = 'none';
            preview.style.display = 'flex';
        } else {
            previewImg.src = '';
            placeholder.style.display = '';
            preview.style.display = 'none';
        }
    }

    function renderLogosFromState() {
        const grid = $('#logoGrid');
        const count = $('#logoCount');
        const area = $('#logoUploadArea');
        grid.innerHTML = '';
        state.logos.forEach((logo, idx) => {
            // 兼容旧版草稿：没有height字段则默认20
            if (!logo.height) logo.height = 20;
            const div = document.createElement('div');
            div.className = 'logo-item-card';
            div.innerHTML = `
                <div class="logo-item-preview">
                    <img src="${logo.dataUrl}" alt="${logo.name}" title="${logo.name}">
                    <button class="remove-btn" title="移除"><i class="fas fa-times"></i></button>
                </div>
                <div class="logo-item-height">
                    <label>高度</label>
                    <input type="number" class="form-input logo-height-input" value="${logo.height}" min="8" max="120" step="1">
                    <span class="setting-unit">px</span>
                </div>
            `;
            div.querySelector('.remove-btn').addEventListener('click', () => { state.logos.splice(idx, 1); renderLogosFromState(); });
            div.querySelector('.logo-height-input').addEventListener('input', (e) => {
                logo.height = parseInt(e.target.value) || 20;
            });
            grid.appendChild(div);
        });
        count.textContent = state.logos.length;
        area.style.display = state.logos.length >= 6 ? 'none' : '';
    }

    function deleteDraft() {
        if (!confirm('确定要删除已保存的草稿吗？')) return;
        localStorage.removeItem(DRAFT_KEY);
        updateDraftUI();
        showToast('草稿已删除', 'success');
    }

    function hasDraft() {
        return !!localStorage.getItem(DRAFT_KEY);
    }

    function getDraftTime() {
        try {
            const json = localStorage.getItem(DRAFT_KEY);
            if (!json) return null;
            const data = JSON.parse(json);
            return data.timestamp || null;
        } catch { return null; }
    }

    function formatDraftTime(ts) {
        if (!ts) return '';
        const d = new Date(ts);
        const m = d.getMonth() + 1;
        const day = d.getDate();
        const h = String(d.getHours()).padStart(2, '0');
        const min = String(d.getMinutes()).padStart(2, '0');
        return `${m}月${day}日 ${h}:${min}`;
    }

    function updateDraftUI() {
        const btnLoad = $('#btnLoadDraft');
        const btnDelete = $('#btnDeleteDraft');
        const has = hasDraft();
        btnLoad.disabled = !has;
        btnDelete.style.display = has ? '' : 'none';

        // 如果有草稿，在表单顶部显示提示条
        const existingBar = $('.draft-info-bar');
        if (existingBar) existingBar.remove();

        if (has) {
            const ts = getDraftTime();
            const bar = document.createElement('div');
            bar.className = 'draft-info-bar';
            bar.innerHTML = `<i class="fas fa-file-alt"></i> 检测到上次保存的草稿 <span class="draft-time">${formatDraftTime(ts)}</span>
                <button class="btn-draft-restore" id="btnDraftBarRestore"><i class="fas fa-undo"></i> 恢复草稿</button>`;
            const container = $('#step1 .container');
            const firstCard = container.querySelector('.form-card');
            if (firstCard) container.insertBefore(bar, firstCard);
            bar.querySelector('#btnDraftBarRestore').addEventListener('click', () => {
                loadDraft();
                bar.remove();
            });
        }
    }

    // ===== Excel/CSV 一键导入 =====
    const FIELD_ALIAS_MAP = {
        '分享主题': 'shareTitle',
        '主题': 'shareTitle',
        '标题': 'shareTitle',
        '活动主题': 'shareTitle',
        '活动名称': 'shareTitle',
        '内容介绍': 'contentIntro',
        '简介': 'contentIntro',
        '活动介绍': 'contentIntro',
        '活动简介': 'contentIntro',
        '课程简介': 'contentIntro',
        '课程介绍': 'contentIntro',
        '嘉宾姓名': 'speakerNames',
        '讲师姓名': 'speakerNames',
        '嘉宾': 'speakerNames',
        '讲师': 'speakerNames',
        '分享嘉宾': 'speakerNames',
        '分享人': 'speakerNames',
        '嘉宾简介': 'speakerDescs',
        '讲师简介': 'speakerDescs',
        '嘉宾介绍': 'speakerDescs',
        '讲师介绍': 'speakerDescs',
        '内容大纲': 'contentOutline',
        '大纲': 'contentOutline',
        '议程': 'contentOutline',
        '课程大纲': 'contentOutline',
        '活动议程': 'contentOutline',
        '课程收益': 'courseBenefits',
        '收益': 'courseBenefits',
        '学习收益': 'courseBenefits',
        '课程价值': 'courseBenefits',
        '活动收益': 'courseBenefits',
        '分享时间': 'shareTime',
        '活动时间': 'shareTime',
        '时间': 'shareTime',
        '开始时间': 'shareTime',
        '分享形式': 'shareFormat',
        '活动形式': 'shareFormat',
        '形式': 'shareFormat',
        '活动类型': 'shareFormat',
        '落款': 'signature',
        '联系方式': 'signature',
        '联系人': 'signature',
        '签名': 'signature',
        '底部落款': 'signature',
    };

    const FIELD_DISPLAY_NAMES = {
        shareTitle: '分享主题',
        contentIntro: '内容介绍',
        speakerNames: '嘉宾姓名',
        speakerDescs: '嘉宾简介',
        contentOutline: '内容大纲',
        courseBenefits: '课程收益',
        shareTime: '分享时间',
        shareFormat: '分享形式',
        signature: '落款',
    };

    function parseExcelOrCsv(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = function (e) {
                try {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });
                    const sheetName = workbook.SheetNames[0];
                    const sheet = workbook.Sheets[sheetName];
                    // 转成二维数组
                    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
                    resolve(rows);
                } catch (err) {
                    reject(err);
                }
            };
            reader.onerror = reject;
            reader.readAsArrayBuffer(file);
        });
    }

    function mapRowsToFields(rows) {
        const result = {};
        for (const row of rows) {
            if (!row || row.length < 2) continue;
            const key = String(row[0]).trim();
            const val = String(row[1]).trim();
            if (!key || !val) continue;
            const fieldKey = FIELD_ALIAS_MAP[key];
            if (fieldKey) {
                result[fieldKey] = val;
            }
        }
        return result;
    }

    function applyImportedData(fields) {
        const filledFields = [];

        if (fields.shareTitle) {
            $('#shareTitle').value = fields.shareTitle;
            filledFields.push('shareTitle');
        }
        if (fields.contentIntro) {
            $('#contentIntro').value = fields.contentIntro;
            filledFields.push('contentIntro');
        }
        if (fields.contentOutline) {
            $('#contentOutline').value = fields.contentOutline;
            filledFields.push('contentOutline');
        }
        if (fields.courseBenefits) {
            $('#courseBenefits').value = fields.courseBenefits;
            filledFields.push('courseBenefits');
        }
        if (fields.signature) {
            $('#signature').value = fields.signature;
            filledFields.push('signature');
        }

        // 处理分享时间 - 尝试解析多种格式
        if (fields.shareTime) {
            const timeVal = parseFlexibleTime(fields.shareTime);
            if (timeVal) {
                $('#shareTime').value = timeVal;
            }
            filledFields.push('shareTime');
        }

        // 处理分享形式
        if (fields.shareFormat) {
            const formatSelect = $('#shareFormat');
            const options = Array.from(formatSelect.options);
            const match = options.find(opt =>
                opt.value === fields.shareFormat ||
                opt.value.includes(fields.shareFormat) ||
                fields.shareFormat.includes(opt.value)
            );
            if (match) {
                formatSelect.value = match.value;
            }
            filledFields.push('shareFormat');
        }

        // 处理嘉宾 - 支持逗号/顿号分隔多位嘉宾
        if (fields.speakerNames) {
            const names = fields.speakerNames.split(/[,，、;；\n]/g).map(s => s.trim()).filter(Boolean);
            const descs = fields.speakerDescs
                ? fields.speakerDescs.split(/[,，、;；\n]/g).map(s => s.trim())
                : [];

            // 清空现有嘉宾
            state.speakers = [];
            speakerIdCounter = 0;

            names.forEach((name, idx) => {
                const desc = descs[idx] || '';
                addSpeaker(name, desc);
            });

            filledFields.push('speakerNames');
            if (fields.speakerDescs) filledFields.push('speakerDescs');
        }

        return filledFields;
    }

    function parseFlexibleTime(str) {
        // 尝试标准 ISO 格式
        const d1 = new Date(str);
        if (!isNaN(d1.getTime())) {
            return toLocalDatetimeStr(d1);
        }
        // 尝试中文格式: 2026年3月20日 14:30
        const cnMatch = str.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?\s*(\d{1,2}):(\d{2})/);
        if (cnMatch) {
            const d = new Date(parseInt(cnMatch[1]), parseInt(cnMatch[2]) - 1, parseInt(cnMatch[3]), parseInt(cnMatch[4]), parseInt(cnMatch[5]));
            if (!isNaN(d.getTime())) return toLocalDatetimeStr(d);
        }
        // 尝试 YYYY-MM-DD HH:mm 或 YYYY/MM/DD HH:mm
        const stdMatch = str.match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})\s+(\d{1,2}):(\d{2})/);
        if (stdMatch) {
            const d = new Date(parseInt(stdMatch[1]), parseInt(stdMatch[2]) - 1, parseInt(stdMatch[3]), parseInt(stdMatch[4]), parseInt(stdMatch[5]));
            if (!isNaN(d.getTime())) return toLocalDatetimeStr(d);
        }
        return '';
    }

    function toLocalDatetimeStr(d) {
        const pad = (n) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function generateTemplateFile() {
        const templateData = [
            ['分享主题', ''],
            ['内容介绍', ''],
            ['讲师姓名', '（企微中英文名---BG+部门，多位讲师可用逗号分隔）'],
            ['讲师简介', '（与嘉宾姓名一一对应，用逗号分隔）'],
            ['内容大纲', '（每个要点用换行或编号分隔）'],
            ['课程收益', '（每条收益用换行或编号分隔）'],
            ['分享时间', '（如：2026-03-20 14:30 或 2026年3月20日 14:30）'],
            ['分享形式', '（可选：Q-learning线上直播 / 线下 / Q-learning线上直播+线下）'],
            ['落款', '关于本课程如有疑问，欢迎随时联系ericxyliu(刘晓轶)、v_yyunnchen(陈艺芸)，谢谢!'],
        ];
        const ws = XLSX.utils.aoa_to_sheet(templateData);
        // 设置列宽
        ws['!cols'] = [{ wch: 14 }, { wch: 60 }];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, '海报信息');
        XLSX.writeFile(wb, '学堂课程海报信息模板.xlsx');
    }

    function initExcelImport() {
        const area = $('#excelUploadArea');
        const input = $('#excelUpload');
        const placeholder = $('#excelPlaceholder');
        const result = $('#excelResult');

        area.addEventListener('click', (e) => {
            if (e.target.closest('.import-remove-btn')) return;
            if (result.style.display !== 'none') return; // 已有结果不再触发
            input.click();
        });

        area.addEventListener('dragover', (e) => {
            e.preventDefault();
            area.classList.add('dragover');
        });
        area.addEventListener('dragleave', () => area.classList.remove('dragover'));
        area.addEventListener('drop', async (e) => {
            e.preventDefault();
            area.classList.remove('dragover');
            if (e.dataTransfer.files.length > 0) {
                await handleImportFile(e.dataTransfer.files[0]);
            }
        });

        input.addEventListener('change', async () => {
            if (input.files.length > 0) {
                await handleImportFile(input.files[0]);
            }
            input.value = '';
        });

        // 移除按钮
        $('#excelRemoveBtn').addEventListener('click', (e) => {
            e.stopPropagation();
            result.style.display = 'none';
            placeholder.style.display = '';
            area.style.borderColor = '';
            showToast('已移除导入文件', 'info');
        });

        // 下载模板
        $('#btnDownloadTemplate').addEventListener('click', (e) => {
            e.stopPropagation();
            generateTemplateFile();
            showToast('模板文件已下载', 'success');
        });

        async function handleImportFile(file) {
            const ext = file.name.split('.').pop().toLowerCase();
            if (!['xlsx', 'xls', 'csv'].includes(ext)) {
                showToast('请上传 Excel (.xlsx/.xls) 或 CSV (.csv) 文件', 'error');
                return;
            }

            // 显示loading
            placeholder.style.display = 'none';
            result.style.display = 'none';
            const loading = document.createElement('div');
            loading.className = 'import-loading';
            loading.innerHTML = '<div class="spinner"></div><span>正在解析文件...</span>';
            area.appendChild(loading);

            try {
                if (typeof XLSX === 'undefined') {
                    throw new Error('XLSX库未加载，请刷新页面重试');
                }
                const rows = await parseExcelOrCsv(file);
                console.log('解析到的行数据:', rows);
                const fields = mapRowsToFields(rows);
                console.log('映射到的字段:', fields);
                const filledFields = applyImportedData(fields);

                loading.remove();

                if (filledFields.length === 0) {
                    placeholder.style.display = '';
                    showToast('未识别到有效字段，请检查文件格式是否正确（第一列为字段名，第二列为值）', 'error');
                    return;
                }

                // 显示结果
                $('#excelFileName').textContent = file.name;
                $('#excelFieldCount').textContent = `已填充 ${filledFields.length} 个字段`;
                const tagsEl = $('#excelFieldTags');
                tagsEl.innerHTML = '';
                filledFields.forEach(key => {
                    const name = FIELD_DISPLAY_NAMES[key] || key;
                    const tag = document.createElement('span');
                    tag.className = 'import-field-tag';
                    tag.innerHTML = `<i class="fas fa-check"></i> ${escHtml(name)}`;
                    tagsEl.appendChild(tag);
                });

                result.style.display = '';
                area.style.borderColor = 'var(--success)';
                showToast(`成功导入 ${filledFields.length} 个字段`, 'success');

            } catch (err) {
                loading.remove();
                placeholder.style.display = '';
                console.error('解析文件失败:', err);
                const errMsg = err.message || '未知错误';
                if (errMsg.includes('XLSX') || errMsg.includes('未加载')) {
                    showToast('Excel解析库未加载，请刷新页面后重试', 'error');
                } else {
                    showToast('文件解析失败：' + errMsg, 'error');
                }
            }
        }
    }

    // ===== 初始化 =====
    function init() {
        initTemplateSelector();
        initStylePickers();

        setupSingleUpload('bgUploadArea', 'bgUpload', 'bgPlaceholder', 'bgPreview', 'bgPreviewImg', 'bgImage');
        setupSingleUpload('qrcodeUploadArea', 'qrcodeUpload', 'qrcodePlaceholder', 'qrcodePreview', 'qrcodePreviewImg', 'qrcodeImage');
        setupSingleUpload('giftUploadArea', 'giftUpload', 'giftPlaceholder', 'giftPreview', 'giftPreviewImg', 'giftImage');
        initLogoUpload();
        initExcelImport();

        // Logo设置同步到state
        $('#logoGap').addEventListener('input', (e) => { state.logoGap = parseInt(e.target.value) || 16; });
        $('#logoDivider').addEventListener('change', (e) => { state.logoDivider = e.target.checked; });

        // 默认两位嘉宾
        addSpeaker(); addSpeaker();

        // 添加嘉宾按钮
        $('#btnAddSpeaker').addEventListener('click', () => addSpeaker());

        $('#btnReset').addEventListener('click', resetForm);

        // 草稿功能
        $('#btnSaveDraft').addEventListener('click', saveDraft);
        $('#btnLoadDraft').addEventListener('click', () => {
            if (!confirm('恢复草稿将覆盖当前所有填写内容，确定继续吗？')) return;
            loadDraft();
        });
        $('#btnDeleteDraft').addEventListener('click', deleteDraft);
        updateDraftUI();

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

        // 步骤三 — 代码编辑器（带行号）
        $('#btnBackToPrompt').addEventListener('click', () => goToStep(2));
        $('#btnPasteHtml').addEventListener('click', async () => {
            try {
                const text = await navigator.clipboard.readText();
                if (text) { $('#htmlEditor').value = text; updatePreview(); updateLineNumbers(); showToast('已粘贴', 'success'); }
            } catch { showToast('无法读取剪贴板，请手动粘贴', 'error'); }
        });
        $('#btnClearHtml').addEventListener('click', () => {
            if ($('#htmlEditor').value && !confirm('确定要清空编辑器吗？')) return;
            $('#htmlEditor').value = ''; updatePreview(); updateLineNumbers();
        });
        $('#btnRefreshPreview').addEventListener('click', updatePreview);
        $('#htmlEditor').addEventListener('input', () => {
            updatePreview();
            updateLineNumbers();
        });
        $('#htmlEditor').addEventListener('scroll', syncLineNumbersScroll);
        $('#htmlEditor').addEventListener('click', updateActiveLineNumber);
        $('#htmlEditor').addEventListener('keyup', updateActiveLineNumber);
        $('#htmlEditor').addEventListener('keydown', (e) => {
            if (e.key === 'Tab') {
                e.preventDefault();
                const ta = e.target, start = ta.selectionStart, end = ta.selectionEnd;
                ta.value = ta.value.substring(0, start) + '  ' + ta.value.substring(end);
                ta.selectionStart = ta.selectionEnd = start + 2;
                updateLineNumbers();
            }
        });
        $('#btnExport').addEventListener('click', exportImage);

        // 初始化行号
        updateLineNumbers();

        // 步骤指示器 — 点击可自由跳转到任意步骤
        $$('.step-indicator').forEach(ind => {
            ind.addEventListener('click', () => {
                const step = parseInt(ind.dataset.step);
                goToStep(step);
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
