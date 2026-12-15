(() => {
    const STORAGE_KEY_TEXT = 'persian_md_reader_content';
    const STORAGE_KEY_THEME = 'persian_md_reader_theme';

    const PERSIAN_CHAR_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
    const LATIN_CHAR_REGEX = /[A-Za-z]/;

    const SAMPLE_MARKDOWN = `# راهنمای تست Persian Markdown Reader

این ابزار برای خواندن متون **فارسی** که شامل کلمات و اصطلاحات **English** هستند طراحی شده است.

## مثال جملات ترکیبی (BiDi)

GitHub Pages یک سرویس رایگان برای میزبانی وب‌سایت‌های استاتیک است.

در توسعه نرم‌افزار، استفاده از \`git commit\` و نوشتن \`Clean Code\` باعث می‌شود نگهداری پروژه در آینده خیلی ساده‌تر شود.

- پشتیبانی کامل از **Bold**، *Italic* و [لینک‌ها](https://github.com)
- تشخیص هوشمند جهت جملات حتی وقتی جمله با یک کلمه انگلیسی مثل \`API\` یا \`Docker\` شروع می‌شود
- نمایش صحیح بلوک‌های کد به صورت \`LTR\`:

\`\`\`javascript
function greet(name) {
    console.log(\`Hello, \${name}!\`);
}
\`\`\`

> نکته: روی آیکون پایین صفحه کلیک کنید تا متن اصلاح‌شده را در حالت تمام‌صفحه (Full-Page) ببینید. با کلید \`Esc\` هم می‌توانید برگردید.

| ویژگی | وضعیت | توضیح |
| :--- | :---: | :--- |
| RTL + BiDi | فعال | مناسب جملات ترکیبی فارسی و انگلیسی |
| Full-Page Mode | فعال | دکمه شناور در پایین پیش‌نمایش |
| Dark Mode | فعال | تغییر تم از نوار بالا |

Pure English paragraph: This paragraph has no Persian characters, so it automatically aligns Left-to-Right (LTR) for natural reading.
`;

    const inputEl = document.getElementById('markdown-input');
    const previewEl = document.getElementById('preview-content');
    const charCountEl = document.getElementById('char-count');
    const editorPane = document.getElementById('editor-pane');
    const previewPane = document.getElementById('preview-pane');
    const resizerEl = document.getElementById('resizer');
    const fileInputEl = document.getElementById('file-input');
    const btnSample = document.getElementById('btn-sample');
    const btnClear = document.getElementById('btn-clear');
    const btnTheme = document.getElementById('btn-theme');
    const btnFullscreen = document.getElementById('btn-fullscreen');
    const btnCopyHtml = document.getElementById('btn-copy-html');
    const hljsLight = document.getElementById('hljs-light');
    const hljsDark = document.getElementById('hljs-dark');

    // Configure marked
    if (window.marked) {
        marked.setOptions({
            gfm: true,
            breaks: true,
        });
    }

    /**
     * Apply smart BiDi direction per block element:
     * - If a block contains any Persian/Arabic characters, force dir="rtl"
     *   (fixes sentences starting with English words like "GitHub Pages یک...").
     * - If a block has no Persian characters and has Latin characters, force dir="ltr".
     */
    function applySmartBiDi(container) {
        const blockSelector = 'p, h1, h2, h3, h4, h5, h6, li, blockquote, td, th';
        const blocks = container.querySelectorAll(blockSelector);

        blocks.forEach((el) => {
            const text = el.textContent || '';
            if (PERSIAN_CHAR_REGEX.test(text)) {
                el.setAttribute('dir', 'rtl');
            } else if (LATIN_CHAR_REGEX.test(text)) {
                el.setAttribute('dir', 'ltr');
            } else {
                el.setAttribute('dir', 'auto');
            }
        });

        // Keep code blocks and inline code strictly LTR
        container.querySelectorAll('pre, code').forEach((codeEl) => {
            codeEl.setAttribute('dir', 'ltr');
        });
    }

    /**
     * Wrap tables in a scrollable container and attach column resize handles
     * on header/first-row cells with RTL/LTR-aware drag direction.
     */
    function initResizableTables(container) {
        container.querySelectorAll('table').forEach((table) => {
            if (!table.parentElement.classList.contains('table-wrapper')) {
                const wrapper = document.createElement('div');
                wrapper.className = 'table-wrapper';
                table.parentNode.insertBefore(wrapper, table);
                wrapper.appendChild(table);
            }

            const firstRow = table.querySelector('thead tr') || table.querySelector('tr');
            if (!firstRow) return;

            const cells = Array.from(firstRow.children);
            cells.forEach((cell) => {
                const handle = document.createElement('span');
                handle.className = 'col-resizer';
                handle.setAttribute('aria-hidden', 'true');
                cell.appendChild(handle);

                handle.addEventListener('mousedown', (e) => {
                    e.preventDefault();
                    const isRtl = getComputedStyle(table).direction === 'rtl';
                    const startX = e.clientX;
                    const startCellWidth = cell.getBoundingClientRect().width;
                    const startTableWidth = table.getBoundingClientRect().width;

                    // Lock all column widths before resizing so sibling columns stay steady
                    cells.forEach((c) => {
                        c.style.width = `${c.getBoundingClientRect().width}px`;
                    });
                    table.style.tableLayout = 'fixed';
                    table.style.width = `${startTableWidth}px`;

                    handle.classList.add('active');
                    document.body.style.userSelect = 'none';
                    document.body.style.cursor = 'col-resize';

                    const onMouseMove = (moveEvent) => {
                        const rawDelta = moveEvent.clientX - startX;
                        const delta = isRtl ? -rawDelta : rawDelta;
                        const nextCellWidth = Math.max(50, startCellWidth + delta);
                        const appliedDelta = nextCellWidth - startCellWidth;

                        cell.style.width = `${nextCellWidth}px`;
                        table.style.width = `${Math.max(startTableWidth + appliedDelta, 50)}px`;
                    };

                    const onMouseUp = () => {
                        handle.classList.remove('active');
                        document.body.style.userSelect = '';
                        document.body.style.cursor = '';
                        window.removeEventListener('mousemove', onMouseMove);
                        window.removeEventListener('mouseup', onMouseUp);
                    };

                    window.addEventListener('mousemove', onMouseMove);
                    window.addEventListener('mouseup', onMouseUp);
                });
            });
        });
    }

    function renderMarkdown() {
        const raw = inputEl.value;
        charCountEl.textContent = `${raw.length.toLocaleString('fa-IR')} کاراکتر`;
        localStorage.setItem(STORAGE_KEY_TEXT, raw);

        if (!raw.trim()) {
            previewEl.innerHTML = '<p class="preview-empty">متن Markdown خود را در ستون سمت راست Paste کنید...</p>';
            return;
        }

        const rawHtml = window.marked ? marked.parse(raw) : raw;
        const cleanHtml = window.DOMPurify ? DOMPurify.sanitize(rawHtml) : rawHtml;
        previewEl.innerHTML = cleanHtml;

        applySmartBiDi(previewEl);
        initResizableTables(previewEl);

        if (window.hljs) {
            previewEl.querySelectorAll('pre code').forEach((block) => {
                hljs.highlightElement(block);
            });
        }
    }

    // Theme management
    function setTheme(theme) {
        const isDark = theme === 'dark';
        document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
        if (hljsLight && hljsDark) {
            hljsLight.disabled = isDark;
            hljsDark.disabled = !isDark;
        }
        localStorage.setItem(STORAGE_KEY_THEME, isDark ? 'dark' : 'light');
    }

    function initTheme() {
        const savedTheme = localStorage.getItem(STORAGE_KEY_THEME);
        if (savedTheme) {
            setTheme(savedTheme);
            return;
        }
        const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        setTheme(prefersDark ? 'dark' : 'light');
    }

    // Full-page preview toggle
    function toggleFullscreen(forceState) {
        const nextState = typeof forceState === 'boolean'
            ? forceState
            : !document.body.classList.contains('is-fullscreen');

        document.body.classList.toggle('is-fullscreen', nextState);
        btnFullscreen.setAttribute('aria-pressed', String(nextState));
        btnFullscreen.title = nextState
            ? 'بازگشت به نمای دو ستونه (Esc)'
            : 'نمایش تمام‌صفحه متن (Esc برای خروج)';
    }

    // Split pane resizer
    function initResizer() {
        let isResizing = false;

        resizerEl.addEventListener('mousedown', () => {
            isResizing = true;
            resizerEl.classList.add('active');
            document.body.style.userSelect = 'none';
        });

        window.addEventListener('mousemove', (e) => {
            if (!isResizing) return;

            const isMobile = window.innerWidth <= 768;
            if (isMobile) return;

            const totalWidth = window.innerWidth;
            // In RTL flex: editorPane is on the right, previewPane is on the left
            const rightWidth = totalWidth - e.clientX;
            const minWidth = 240;
            const maxWidth = totalWidth - minWidth;

            if (rightWidth >= minWidth && rightWidth <= maxWidth) {
                const editorPercent = (rightWidth / totalWidth) * 100;
                editorPane.style.flex = `0 0 ${editorPercent}%`;
                previewPane.style.flex = `1 1 ${100 - editorPercent}%`;
            }
        });

        window.addEventListener('mouseup', () => {
            if (!isResizing) return;
            isResizing = false;
            resizerEl.classList.remove('active');
            document.body.style.userSelect = '';
        });
    }

    // Drag & Drop .md file into editor
    function initFileHandling() {
        const loadFile = (file) => {
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                inputEl.value = ev.target.result || '';
                renderMarkdown();
            };
            reader.readAsText(file, 'UTF-8');
        };

        fileInputEl.addEventListener('change', (e) => {
            loadFile(e.target.files[0]);
            fileInputEl.value = '';
        });

        editorPane.addEventListener('dragover', (e) => {
            e.preventDefault();
            editorPane.classList.add('drag-over');
        });

        editorPane.addEventListener('dragleave', () => {
            editorPane.classList.remove('drag-over');
        });

        editorPane.addEventListener('drop', (e) => {
            e.preventDefault();
            editorPane.classList.remove('drag-over');
            const file = e.dataTransfer.files[0];
            loadFile(file);
        });
    }

    // Event bindings
    inputEl.addEventListener('input', renderMarkdown);

    btnSample.addEventListener('click', () => {
        inputEl.value = SAMPLE_MARKDOWN;
        renderMarkdown();
    });

    btnClear.addEventListener('click', () => {
        inputEl.value = '';
        renderMarkdown();
        inputEl.focus();
    });

    btnTheme.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        setTheme(current === 'dark' ? 'light' : 'dark');
    });

    btnFullscreen.addEventListener('click', () => toggleFullscreen());

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && document.body.classList.contains('is-fullscreen')) {
            toggleFullscreen(false);
        }
    });

    btnCopyHtml.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(previewEl.innerHTML);
            const original = btnCopyHtml.textContent;
            btnCopyHtml.textContent = 'کپی شد!';
            setTimeout(() => {
                btnCopyHtml.textContent = original;
            }, 1500);
        } catch {
            btnCopyHtml.textContent = 'خطا در کپی';
        }
    });

    // Initialize
    initTheme();
    initResizer();
    initFileHandling();

    const savedContent = localStorage.getItem(STORAGE_KEY_TEXT);
    inputEl.value = savedContent !== null ? savedContent : SAMPLE_MARKDOWN;
    renderMarkdown();
})();
