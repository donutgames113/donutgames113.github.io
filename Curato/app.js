const SUPABASE_URL = 'https://wyvliczohxpyptwxnvfi.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_02EIiOlUVbNn5Lpn5cQWww_UF_uq9E5';
const REDIRECT_URL = 'https://donutgames113.github.io/Curato/index.html';
const UI_STYLES = new Set(['curato', 'flat', 'frutiger', 'liquid', 'retro', 'brutalist', 'editorial', 'y2k']);

const promptModes = {
    outfit: {
        placeholder: "Where are we going?",
        ariaLabel: "Describe the occasion you need an outfit for",
        instruction: `Create one considered, head-to-toe outfit using the most suitable archive pieces. Make clear recommendations rather than listing interchangeable options. Explain briefly why the key pieces work together and how to wear them. Account for the occasion, dress code, season, time, and weather when provided; include only relevant shoes and accessories. For clothing layers, ignore any stored "layerable" flag: decide from the actual item type, cut, fabric, thickness, and likely fit. Build a practical base-to-outer sequence (for example, tee or shirt under knit or overshirt under coat) only when the pieces can physically sit comfortably together. Avoid competing bulky layers, incompatible necklines or lengths, and layering delicate or structured pieces in ways that could distort or damage them. Do not treat every top as a layering piece; if a layer will not improve warmth, function, or the look, leave it out. Mention a useful missing layer only as a clearly labelled suggestion outside the archive.`,
        examples: [
            ["fa-plane-departure", "Tokyo solo trip", "An outfit for a Tokyo solo trip"],
            ["fa-sun", "Meeting the family", "An outfit for meeting the family"],
            ["fa-moon", "Late night in Soho", "An outfit for a late night in Soho"]
        ]
    },
    item: {
        placeholder: "What piece do you want to style?",
        ariaLabel: "Describe the piece you want help styling",
        instruction: `Make the specific archived piece the user names or describes the anchor of the answer. Give practical styling guidance for that piece (silhouette, colour, proportion, occasion, and suitable clothing layers where relevant), then recommend complementary archive pieces only when useful. Ignore any stored "layerable" flag and judge layering from garment type, cut, fabric, thickness, and fit; never force a layer that would be bulky, restrictive, or damaging. Build a complete outfit only if it helps answer the request. Respect a request about just one item or category, and do not substitute a different archive piece for the one requested.`,
        examples: [
            ["fa-shoe-prints", "Style these shoes", "How should I style my loafers?"],
            ["fa-shirt", "Build around a jacket", "Build a look around my leather jacket"],
            ["fa-spray-can-sparkles", "Pick a fragrance", "Which fragrance suits a summer evening?"]
        ]
    },
    wardrobe: {
        placeholder: "Ask about your wardrobe",
        ariaLabel: "Ask a question about your wardrobe",
        instruction: `Answer the wardrobe question directly using archive facts: counts, comparisons, brands, prices if present, wardrobe gaps, care, or organization as relevant. Distinguish known details from cautious inferences, and never invent missing information. Do not turn the answer into an outfit or layering recommendation unless the user specifically asks for styling advice.`,
        examples: [
            ["fa-chart-pie", "Find wardrobe gaps", "What is missing from my wardrobe?"],
            ["fa-tags", "Compare my pieces", "Which of my jackets is most versatile?"],
            ["fa-box-archive", "Organize my archive", "How should I organize my wardrobe?"]
        ]
    },
    packing: {
        placeholder: "Where are you travelling?",
        ariaLabel: "Describe your trip and packing needs",
        instruction: `Produce a practical packing list for the stated destination, trip length, activities, season, and weather. Group items by useful categories and suggest quantities only when the trip details support them. Prioritize suitable archive items and rewearable combinations. Treat layers as functional choices for expected conditions: recommend only garments that can comfortably layer together based on their type, cut, fabric, thickness, and fit, and ignore any stored "layerable" flag. Avoid redundant or impractical layers. Clearly separate archive items from useful items the user does not own; never present an unowned item as part of the archive.`,
        examples: [
            ["fa-suitcase", "Weekend city break", "Pack my archive for a weekend in Paris"],
            ["fa-umbrella", "Warm-weather escape", "What should I pack for five days in Lisbon?"],
            ["fa-mountain-sun", "Outdoor getaway", "Build a packing list for a week hiking in the Alps"]
        ]
    },
    general: {
        placeholder: "Ask Curato anything about style",
        ariaLabel: "Ask Curato a general fashion or style question",
        instruction: `Answer the fashion, style, or clothing question directly with clear, useful advice. Use the archive only when it materially helps answer the question; do not default to an outfit, packing list, or wardrobe audit. Give layering advice only when relevant, judging whether pieces work together from garment type, cut, fabric, thickness, and fit rather than any stored "layerable" flag. General recommendations beyond the archive are allowed when useful, but clearly distinguish them from items the user owns.`,
        examples: [
            ["fa-palette", "Understand colour", "What colours work well with olive green?"],
            ["fa-ruler-combined", "Improve the fit", "How should a blazer fit at the shoulders?"],
            ["fa-shirt", "Decode a dress code", "What does smart casual mean for a dinner?"]
        ]
    }
};

const supabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

let selectedCategory = "Other";
let selectedSubCategory = null;
let currentImageData = null;
let currentSortClass = "ALL";
let searchQuery = "";
let latestSuggestion = null;
let favoriteOutfits = [];
let consultationItems = [];
let wardrobeItems = [];
let wishlistItems = [];
let wearLogs = [];
let activeLibraryUserId = null;
let editingFavoriteOutfitId = null;
let selectedWardrobeItems = new Set();
let wardrobeSelectionMode = false;
let outfitCanvasOrder = [];
let pinnedAnchorItemId = null;
let pendingCanvasRequest = null;
let wearDraftItemIds = new Set();
let nextItemReference = 1;
let editingItemId = null;
let editingImageData = null;
let brandIconSource = null;

function recolorBrandIcon() {
    const canvas = document.getElementById('brand-icon');
    if (!canvas || !brandIconSource) return false;

    const context = canvas.getContext('2d');
    if (!context) {
        console.error('Unable to render the Curato brand icon: canvas is unavailable.');
        return false;
    }

    const imageData = context.createImageData(brandIconSource.width, brandIconSource.height);
    imageData.data.set(brandIconSource.data);
    if (document.body.dataset.colorTheme !== 'violet') {
        const styles = getComputedStyle(document.body);
        const primary = styles.getPropertyValue('--logo-primary').trim();
        const secondary = styles.getPropertyValue('--logo-secondary').trim();
        const primaryRgb = primary.match(/^#([\da-f]{6})$/i);
        const secondaryRgb = secondary.match(/^#([\da-f]{6})$/i);
        if (!primaryRgb || !secondaryRgb) {
            console.error('Unable to recolor the Curato brand icon: theme colors must be six-digit hex values.');
            return false;
        }

        const parseRgb = match => [
            parseInt(match[1].slice(0, 2), 16),
            parseInt(match[1].slice(2, 4), 16),
            parseInt(match[1].slice(4, 6), 16)
        ];
        const primaryColor = parseRgb(primaryRgb);
        const secondaryColor = parseRgb(secondaryRgb);
        const violetSource = [116, 85, 244];
        const yellowSource = [239, 205, 100];
        const pixels = imageData.data;

        for (let index = 0; index < pixels.length; index += 4) {
            if (pixels[index + 3] === 0) continue;

            const red = pixels[index];
            const green = pixels[index + 1];
            const blue = pixels[index + 2];
            if (Math.min(red, green, blue) > 235 && Math.max(red, green, blue) - Math.min(red, green, blue) < 16) continue;

            const violetDistance = (red - violetSource[0]) ** 2 + (green - violetSource[1]) ** 2 + (blue - violetSource[2]) ** 2;
            const yellowDistance = (red - yellowSource[0]) ** 2 + (green - yellowSource[1]) ** 2 + (blue - yellowSource[2]) ** 2;
            const color = violetDistance <= yellowDistance ? primaryColor : secondaryColor;
            pixels[index] = color[0];
            pixels[index + 1] = color[1];
            pixels[index + 2] = color[2];
        }
    }

    context.putImageData(imageData, 0, 0);
    return true;
}

function initializeBrandIcon() {
    const canvas = document.getElementById('brand-icon');
    const fallback = document.getElementById('brand-icon-fallback');
    if (!canvas || !fallback) return;

    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
        console.error('Unable to load the Curato brand icon: canvas is unavailable.');
        return;
    }

    const image = new Image();
    image.addEventListener('load', () => {
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        context.drawImage(image, 0, 0);
        brandIconSource = context.getImageData(0, 0, canvas.width, canvas.height);
        if (recolorBrandIcon()) {
            canvas.classList.remove('hidden');
            fallback.classList.add('hidden');
        }
    });
    image.addEventListener('error', () => {
        console.error('Unable to load the Curato brand icon image.');
    });
    image.src = new URL('./IconTransparent.png', import.meta.url).href;
}

function applyTheme(
    theme,
    colorTheme = localStorage.getItem('curato-color-theme') || 'violet',
    uiStyle = localStorage.getItem('curato-ui-style') || 'curato'
) {
    const isDark = theme === 'dark';
    const selectedUiStyle = UI_STYLES.has(uiStyle) ? uiStyle : 'curato';
    document.body.classList.toggle('dark-mode', isDark);
    document.body.dataset.colorTheme = colorTheme;
    document.body.dataset.uiStyle = selectedUiStyle;
    recolorBrandIcon();
    const toggle = document.getElementById('theme-toggle');
    if (toggle) {
        toggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
        toggle.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
        const modeLabel = toggle.querySelector('#theme-mode-label');
        if (modeLabel) modeLabel.textContent = isDark ? 'Dark mode' : 'Light mode';
    }
    document.querySelectorAll('#palette-modal [data-color-theme]').forEach(option => {
        option.setAttribute('aria-pressed', String(option.dataset.colorTheme === colorTheme));
    });
    document.querySelectorAll('#palette-modal [data-ui-style]').forEach(option => {
        option.setAttribute('aria-pressed', String(option.dataset.uiStyle === selectedUiStyle));
    });
    const styleLabel = document.querySelector(`#palette-modal [data-ui-style="${selectedUiStyle}"] .style-choice-name`);
    const styleModeLabel = document.getElementById('style-mode-label');
    if (styleLabel && styleModeLabel) styleModeLabel.textContent = styleLabel.textContent;
}

function initializeTheme() {
    initializeBrandIcon();
    const savedTheme = localStorage.getItem('curato-theme');
    const savedColorTheme = localStorage.getItem('curato-color-theme') || 'violet';
    if (['swiss', 'maximalist', 'claymorphic', 'retrofuturism', 'iridescent'].includes(localStorage.getItem('curato-ui-style'))) {
        localStorage.setItem('curato-ui-style', 'curato');
    }
    const systemPrefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    applyTheme(savedTheme || (systemPrefersDark ? 'dark' : 'light'), savedColorTheme);
    const paletteToggle = document.getElementById('palette-toggle');
    const paletteModal = document.getElementById('palette-modal');
    const setStyleFilter = category => {
        paletteModal?.querySelectorAll('[data-style-filter]').forEach(filter => {
            filter.setAttribute('aria-pressed', String(filter.dataset.styleFilter === category));
        });
        paletteModal?.querySelectorAll('[data-style-category]').forEach(option => {
            option.hidden = category !== 'all' && option.dataset.styleCategory !== category;
        });
    };
    const closePalette = () => {
        paletteModal?.classList.add('hidden');
        paletteModal?.classList.remove('flex');
        paletteToggle?.focus();
    };

    document.getElementById('theme-toggle')?.addEventListener('click', () => {
        const nextTheme = document.body.classList.contains('dark-mode') ? 'light' : 'dark';
        localStorage.setItem('curato-theme', nextTheme);
        applyTheme(nextTheme, document.body.dataset.colorTheme);
    });
    paletteToggle?.addEventListener('click', () => {
        const activeStyle = paletteModal?.querySelector(`[data-ui-style="${document.body.dataset.uiStyle}"]`);
        setStyleFilter(activeStyle?.dataset.styleCategory || 'all');
        paletteModal?.classList.remove('hidden');
        paletteModal?.classList.add('flex');
        paletteModal?.querySelector('#style-picker-summary')?.focus();
    });
    document.querySelectorAll('[data-close-palette]').forEach(button => {
        button.addEventListener('click', closePalette);
    });
    paletteModal?.addEventListener('click', event => {
        if (!(event.target instanceof Element)) return;
        const styleFilter = event.target.closest('[data-style-filter]');
        if (styleFilter && paletteModal.contains(styleFilter)) {
            const category = styleFilter.getAttribute('data-style-filter');
            if (!category) return;
            setStyleFilter(category);
            return;
        }

        const styleOption = event.target.closest('[data-ui-style]');
        if (styleOption && paletteModal.contains(styleOption)) {
            const uiStyle = styleOption.getAttribute('data-ui-style');
            if (!uiStyle || !UI_STYLES.has(uiStyle)) return;
            localStorage.setItem('curato-ui-style', uiStyle);
            applyTheme(
                document.body.classList.contains('dark-mode') ? 'dark' : 'light',
                document.body.dataset.colorTheme,
                uiStyle
            );
            return;
        }

        const colorOption = event.target.closest('[data-color-theme]');
        if (!colorOption || !paletteModal.contains(colorOption)) return;
        const colorTheme = colorOption.getAttribute('data-color-theme');
        if (!colorTheme) return;
        localStorage.setItem('curato-color-theme', colorTheme);
        applyTheme(document.body.classList.contains('dark-mode') ? 'dark' : 'light', colorTheme);
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && paletteModal && !paletteModal.classList.contains('hidden')) {
            closePalette();
        }
    });
}

function getOutfitItems(itemReferences) {
    const references = new Set(itemReferences);
    return consultationItems
        .filter(item => references.has(item.reference))
        .map(({ reference, ...item }) => item);
}

function updateWardrobeSelectionUI() {
    const catalogGrid = document.getElementById('catalog-grid');
    const toggleButton = document.getElementById('toggle-selection-btn');
    const actions = document.getElementById('selection-actions');
    const count = document.getElementById('selection-count');
    const saveButton = document.getElementById('save-selection-btn');
    const selectedCount = selectedWardrobeItems.size;
    const canvas = document.getElementById('outfit-canvas');
    const completeButton = document.getElementById('complete-canvas-look');

    catalogGrid?.classList.toggle('selection-mode', wardrobeSelectionMode);
    if (toggleButton) {
        toggleButton.setAttribute('aria-pressed', String(wardrobeSelectionMode));
        toggleButton.innerHTML = wardrobeSelectionMode
            ? '<i class="fa-solid fa-check mr-1"></i>Done selecting'
            : '<i class="fa-regular fa-square-check mr-1"></i>Select items';
    }
    actions?.classList.toggle('hidden', !wardrobeSelectionMode && selectedCount === 0);
    if (count) count.textContent = `${selectedCount} selected`;
    if (saveButton) saveButton.disabled = selectedCount === 0;
    canvas?.classList.toggle('hidden', !wardrobeSelectionMode && selectedCount === 0);
    if (completeButton) completeButton.disabled = selectedCount === 0;
    renderOutfitCanvas();
}

function renderOutfitCanvas() {
    const canvas = document.getElementById('outfit-canvas-items');
    const empty = document.getElementById('outfit-canvas-empty');
    if (!canvas || !empty) return;

    const orderedIds = [
        ...outfitCanvasOrder,
        ...[...selectedWardrobeItems].filter(id => !outfitCanvasOrder.includes(id))
    ].filter(id => selectedWardrobeItems.has(id));
    const selectedItems = orderedIds
        .map(id => wardrobeItems.find(item => String(item.id) === id))
        .filter(Boolean);

    empty.classList.toggle('hidden', selectedItems.length > 0);
    canvas.innerHTML = selectedItems.map((item, index) => {
        const id = String(item.id);
        const isAnchor = pinnedAnchorItemId === id;
        const tags = item.tags || {};
        const type = tags.subcategory || tags.category || 'Item';
        return `
            <article class="outfit-canvas-item${isAnchor ? ' is-anchor' : ''}" draggable="true" data-canvas-item="${escapeHTML(id)}" aria-label="${escapeHTML(item.name)}${isAnchor ? ', anchor piece' : ''}">
                <div class="outfit-canvas-item-image">
                    <img src="${escapeHTML(item.image_url)}" alt="" loading="lazy">
                    ${isAnchor ? '<span class="outfit-anchor-badge"><i class="fa-solid fa-thumbtack" aria-hidden="true"></i> Anchor</span>' : ''}
                </div>
                <strong title="${escapeHTML(item.name)}">${escapeHTML(item.name)}</strong>
                <span class="outfit-canvas-item-type">${escapeHTML(type)}</span>
                <div class="outfit-canvas-item-actions">
                    <button type="button" class="item-card-action" data-canvas-pin="${escapeHTML(id)}" aria-pressed="${isAnchor}" aria-label="${isAnchor ? 'Unpin' : 'Pin'} ${escapeHTML(item.name)} as the anchor"><i class="fa-solid fa-thumbtack" aria-hidden="true"></i>${isAnchor ? 'Unpin' : 'Pin anchor'}</button>
                    <div class="outfit-canvas-order-actions" role="group" aria-label="Reorder ${escapeHTML(item.name)}">
                        <button type="button" class="item-card-action" data-canvas-move="up" data-canvas-id="${escapeHTML(id)}" aria-label="Move ${escapeHTML(item.name)} left" ${index === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button>
                        <button type="button" class="item-card-action" data-canvas-move="down" data-canvas-id="${escapeHTML(id)}" aria-label="Move ${escapeHTML(item.name)} right" ${index === selectedItems.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>
                    </div>
                    <button type="button" class="item-card-action danger" data-canvas-remove="${escapeHTML(id)}" aria-label="Remove ${escapeHTML(item.name)} from canvas"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
                </div>
            </article>
        `;
    }).join('');

    canvas.querySelectorAll('[data-canvas-pin]').forEach(button => {
        button.addEventListener('click', () => {
            const id = button.dataset.canvasPin;
            pinnedAnchorItemId = pinnedAnchorItemId === id ? null : id;
            updateWardrobeSelectionUI();
        });
    });

    canvas.querySelectorAll('[data-canvas-move]').forEach(button => {
        button.addEventListener('click', () => {
            const id = button.dataset.canvasId;
            const index = orderedIds.indexOf(id);
            const nextIndex = index + (button.dataset.canvasMove === 'up' ? -1 : 1);
            if (index < 0 || nextIndex < 0 || nextIndex >= orderedIds.length) return;
            const nextOrder = [...orderedIds];
            [nextOrder[index], nextOrder[nextIndex]] = [nextOrder[nextIndex], nextOrder[index]];
            outfitCanvasOrder = nextOrder;
            updateWardrobeSelectionUI();
        });
    });

    canvas.querySelectorAll('[data-canvas-remove]').forEach(button => {
        button.addEventListener('click', () => {
            const id = button.dataset.canvasRemove;
            selectedWardrobeItems.delete(id);
            outfitCanvasOrder = outfitCanvasOrder.filter(itemId => itemId !== id);
            if (pinnedAnchorItemId === id) pinnedAnchorItemId = null;
            updateWardrobeSelectionUI();
            const catalogCard = Array.from(document.querySelectorAll('[data-item-card]'))
                .find(card => card.dataset.itemId === id);
            catalogCard?.classList.remove('is-selected');
            const selectButton = catalogCard?.querySelector('[data-select-wardrobe-item]');
            selectButton?.setAttribute('aria-pressed', 'false');
            selectButton?.setAttribute('aria-label', `Select ${catalogCard?.querySelector('img')?.alt || 'item'}`);
            if (selectButton) {
                selectButton.innerHTML = '<i class="fa-regular fa-square" aria-hidden="true"></i><span>Select</span>';
            }
        });
    });

    let draggedId = null;
    canvas.querySelectorAll('[data-canvas-item]').forEach(card => {
        card.addEventListener('dragstart', event => {
            draggedId = card.dataset.canvasItem;
            event.dataTransfer?.setData('text/plain', draggedId);
            if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
            card.classList.add('is-dragging');
        });
        card.addEventListener('dragend', () => {
            draggedId = null;
            card.classList.remove('is-dragging');
            canvas.querySelectorAll('.is-drop-target').forEach(target => target.classList.remove('is-drop-target'));
        });
        card.addEventListener('dragover', event => {
            event.preventDefault();
            card.classList.add('is-drop-target');
        });
        card.addEventListener('dragleave', () => card.classList.remove('is-drop-target'));
        card.addEventListener('drop', event => {
            event.preventDefault();
            card.classList.remove('is-drop-target');
            const sourceId = event.dataTransfer?.getData('text/plain') || draggedId;
            const targetId = card.dataset.canvasItem;
            if (!sourceId || sourceId === targetId) return;
            const nextOrder = [...orderedIds];
            const sourceIndex = nextOrder.indexOf(sourceId);
            const targetIndex = nextOrder.indexOf(targetId);
            if (sourceIndex < 0 || targetIndex < 0) return;
            nextOrder.splice(sourceIndex, 1);
            nextOrder.splice(targetIndex, 0, sourceId);
            outfitCanvasOrder = nextOrder;
            updateWardrobeSelectionUI();
        });
    });
}

function renderFavorites() {
    const list = document.getElementById('favorites-list');
    const empty = document.getElementById('favorites-empty');
    if (!list || !empty) return;

    empty.classList.toggle('hidden', favoriteOutfits.length > 0);
    list.innerHTML = favoriteOutfits.map(outfit => {
        const items = Array.isArray(outfit.items) ? outfit.items : [];
        const cards = items.map((item, index) => {
            const angle = ((index * 19) % 25) - 12;
            const x = ((index * 17) % 25) - 12;
            const y = ((index * 11) % 19) - 9;
            const hoverX = (index - (items.length - 1) / 2) * 55;
            const hoverY = index % 2 ? 12 : -8;
            return `<div class="favorite-card" style="--x:${x}px;--y:${y}px;--r:${angle}deg;--hover-x:${hoverX}px;--hover-y:${hoverY}px;--hover-r:${(index % 2 ? 2 : -2)}deg;z-index:${index + 1}" title="${escapeHTML(item.name)}">
                <img src="${escapeHTML(item.image_url)}" alt="${escapeHTML(item.name)}" loading="lazy">
            </div>`;
        }).join('');
        return `<article class="favorite-panel">
            <div class="favorite-stack" data-favorite-stack tabindex="0" aria-label="Tap to spread ${escapeHTML(outfit.title)}">
                ${cards}
                <div class="favorite-name">${escapeHTML(outfit.title)}</div>
            </div>
            <div>
                <button type="button" class="favorite-action" data-inspect-items="${escapeHTML(outfit.id)}"><i class="fa-solid fa-list-ul"></i> Items <span>(${items.length})</span></button>
                <ul class="favorite-items hidden" data-favorite-items>
                    ${items.map(item => `<li class="flex items-center gap-2 text-xs">
                        <img src="${escapeHTML(item.image_url)}" alt="" class="w-7 h-9 rounded object-cover border border-white/10">
                        <span>${escapeHTML(item.name)}</span>
                    </li>`).join('')}
                </ul>
            </div>
            <div class="favorite-actions">
                <input type="text" value="${escapeHTML(outfit.title)}" data-favorite-title="${escapeHTML(outfit.id)}" class="favorite-title" aria-label="Favorite outfit name">
                <button type="button" class="favorite-action" data-edit-favorite="${escapeHTML(outfit.id)}" aria-label="Edit outfit pieces"><i class="fa-solid fa-shirt" aria-hidden="true"></i><span class="hidden sm:inline">Edit pieces</span></button>
                <button type="button" class="favorite-action" data-rename-favorite="${escapeHTML(outfit.id)}" aria-label="Rename outfit"><i class="fa-solid fa-pen"></i><span class="hidden sm:inline">Rename</span></button>
                <button type="button" class="favorite-action danger" data-remove-favorite="${escapeHTML(outfit.id)}" aria-label="Remove outfit"><i class="fa-solid fa-trash-can"></i></button>
            </div>
        </article>`;
    }).join('');

    list.querySelectorAll('[data-favorite-stack]').forEach(stack => {
        stack.onclick = () => stack.classList.toggle('is-revealed');
        stack.onkeydown = event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                stack.classList.toggle('is-revealed');
            }
        };
    });
    list.querySelectorAll('[data-inspect-items]').forEach(button => {
        button.onclick = event => {
            event.stopPropagation();
            openItemInspector(button.dataset.inspectItems);
        };
    });
    list.querySelectorAll('[data-remove-favorite]').forEach(button => {
        button.onclick = event => {
            event.stopPropagation();
            removeFavorite(button.dataset.removeFavorite);
        };
    });
    list.querySelectorAll('[data-rename-favorite]').forEach(button => {
        button.onclick = event => {
            event.stopPropagation();
            const input = button.parentElement.querySelector('[data-favorite-title]');
            if (input) renameFavorite(button.dataset.renameFavorite, input.value);
        };
    });
    list.querySelectorAll('[data-edit-favorite]').forEach(button => {
        button.onclick = event => {
            event.stopPropagation();
            openFavoriteEditor(button.dataset.editFavorite);
        };
    });
}

function openFavoriteEditor(id) {
    const outfit = favoriteOutfits.find(entry => String(entry.id) === String(id));
    const modal = document.getElementById('favorite-editor-modal');
    const title = document.getElementById('favorite-editor-title');
    const list = document.getElementById('favorite-editor-items');
    const empty = document.getElementById('favorite-editor-empty');
    const status = document.getElementById('favorite-editor-status');
    if (!outfit || !modal || !title || !list || !empty) return;

    editingFavoriteOutfitId = String(outfit.id);
    title.textContent = `Edit “${outfit.title}”`;
    status?.classList.add('hidden');
    const outfitItems = Array.isArray(outfit.items) ? outfit.items : [];
    const candidates = new Map();
    outfitItems.forEach(item => {
        if (item?.id !== undefined && item?.id !== null) candidates.set(String(item.id), item);
    });
    wardrobeItems.forEach(item => candidates.set(String(item.id), item));
    const items = [...candidates.values()];
    empty.classList.toggle('hidden', items.length > 0);
    list.innerHTML = items.map(item => {
        const id = String(item.id);
        const selected = outfitItems.some(outfitItem => String(outfitItem.id) === id);
        return `
            <label class="favorite-editor-item">
                <input type="checkbox" name="favorite-item" value="${escapeHTML(id)}" ${selected ? 'checked' : ''}>
                <img src="${escapeHTML(item.image_url || new URL('./IconTransparent.png', import.meta.url).href)}" alt="" loading="lazy">
                <span>${escapeHTML(item.name || 'Unnamed item')}</span>
            </label>
        `;
    }).join('');

    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

async function syncFavoriteOutfitItem(itemId, updates, userId) {
    const { data: outfits, error: loadError } = await supabase
        .from('favorite_outfits')
        .select('id,items')
        .eq('user_id', userId);
    if (loadError) throw loadError;

    for (const outfit of outfits || []) {
        const items = Array.isArray(outfit.items) ? outfit.items : [];
        let changed = false;
        const nextItems = items.map(item => {
            if (String(item.id) !== String(itemId)) return item;
            changed = true;
            return { ...item, ...updates };
        });
        if (!changed) continue;

        const { error } = await supabase
            .from('favorite_outfits')
            .update({ items: nextItems })
            .eq('id', outfit.id)
            .eq('user_id', userId);
        if (error) throw error;

        const cachedOutfit = favoriteOutfits.find(entry => String(entry.id) === String(outfit.id));
        if (cachedOutfit) cachedOutfit.items = nextItems;
    }
    renderFavorites();
}

function openItemInspector(id) {
    const favorite = favoriteOutfits.find(outfit => outfit.id === id);
    const modal = document.getElementById('item-inspector-modal');
    const title = document.getElementById('item-inspector-title');
    const itemList = document.getElementById('item-inspector-list');
    if (!favorite || !modal || !title || !itemList) return;

    title.innerText = favorite.title;
    itemList.innerHTML = (favorite.items || []).map(item => `
        <div class="inspector-item">
            <img src="${escapeHTML(item.image_url)}" alt="${escapeHTML(item.name)}">
            <div class="min-w-0">
                <div class="inspector-item-name">${escapeHTML(item.name)}</div>
                <div class="inspector-meta">${escapeHTML(item.tags?.brand || 'Independent')}</div>
                <div class="inspector-meta">${escapeHTML(item.tags?.subcategory || item.tags?.category || 'Item')}</div>
            </div>
        </div>
    `).join('');

    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function openConsultationItemInspector(item) {
    const modal = document.getElementById('item-inspector-modal');
    const title = document.getElementById('item-inspector-title');
    const itemList = document.getElementById('item-inspector-list');
    if (!item || !modal || !title || !itemList) return;

    const tags = item.tags || {};
    const details = Object.entries(tags)
        .filter(([key, value]) => value !== null && value !== undefined && value !== '')
        .map(([key, value]) => `
            <div class="item-detail-row">
                <span>${escapeHTML(key.replace(/_/g, ' '))}</span>
                <strong>${escapeHTML(String(value))}</strong>
            </div>
        `).join('');

    title.innerText = item.name;
    itemList.innerHTML = `
        <div class="consultation-inspector-item">
            <img src="${escapeHTML(item.image_url)}" alt="${escapeHTML(item.name)}">
            <div class="consultation-inspector-details">
                <div class="inspector-item-name">${escapeHTML(item.name)}</div>
                ${details}
            </div>
        </div>
    `;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

async function loadFavorites() {
    const userId = await getCurrentUserId();
    if (!userId) {
        alert("Connect your account to view favorites.");
        return;
    }
    const { data, error } = await supabase.from('favorite_outfits')
        .select('id,title,items,created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
    if (error) throw error;
    if (await getCurrentUserId() !== userId) return;
    favoriteOutfits = data || [];
    renderFavorites();
}

async function renameFavorite(id, title) {
    const userId = await getCurrentUserId();
    if (!userId) {
        alert("Connect your account to manage favorites.");
        return;
    }
    const nextTitle = title.trim();
    if (!nextTitle) {
        alert("Favorite name cannot be empty.");
        return;
    }

    const { error } = await supabase
        .from('favorite_outfits')
        .update({ title: nextTitle })
        .eq('id', id)
        .eq('user_id', userId);

    if (error) {
        alert("Favorite rename failed: " + error.message);
        return;
    }

    const favorite = favoriteOutfits.find(outfit => outfit.id === id);
    if (favorite) favorite.title = nextTitle;
    renderFavorites();
}

async function removeFavorite(id) {
    const userId = await getCurrentUserId();
    if (!userId) {
        alert("Connect your account to manage favorites.");
        return;
    }
    const { error } = await supabase.from('favorite_outfits')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);
    if (error) {
        alert("Favorite removal failed: " + error.message);
        return;
    }
    favoriteOutfits = favoriteOutfits.filter(outfit => outfit.id !== id);
    renderFavorites();
}

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>'"]/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
    })[character]);
}

async function getCurrentUserId() {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) throw error;
    return session?.user.id || null;
}

// ========================================
// AI RESPONSE RENDERER
// ========================================

function renderAIResponse(text, itemReferences = []) {

    const selectedItems = Array.isArray(itemReferences)
        ? itemReferences
            .map(reference => consultationItems.find(item => item.reference === reference))
            .filter(Boolean)
        : [];

    let html = '';

    if (selectedItems.length) {
        html += `
            <div class="ai-item-strip">
                ${selectedItems.map(item => `
                    <button type="button" class="ai-item-card" data-consultation-reference="${item.reference}" aria-label="Inspect ${escapeHTML(item.name)}">
                        <img src="${escapeHTML(item.image_url)}" alt="${escapeHTML(item.name)}" loading="lazy">
                        <span>${escapeHTML(item.name)}</span>
                    </button>
                `).join('')}
            </div>
        `;
    }

    // Clean markdown artifacts
    text = text
        .replace(/```markdown/g, '')
        .replace(/```/g, '')
        .trim();

    text = text.replace(/### Styling Notes\s*[\r\n]+([\s\S]*?)(?=\n### |\n## |$)/i, (_, body) => {
        const compact = body
            .replace(/\s+/g, ' ')
            .trim();
        return `### Styling Notes\n${compact || 'Confident, polished, and easy.'}`;
    });

    // Split into sections
    const lines = text.split('\n');

    let inList = false;

    lines.forEach(line => {

        line = line.trim();

        // Empty line
        if (!line) {
            if (inList) {
                html += '</ul>';
                inList = false;
            }
            return;
        }

        // H2
        if (line.startsWith('## ')) {

            if (inList) {
                html += '</ul>';
                inList = false;
            }

            html += `
                <h2 class="text-3xl font-extralight text-[#d4ff6a] mb-6 mt-2 tracking-tight">
                    ${escapeHTML(line.replace('## ', ''))}
                </h2>
            `;

            return;
        }

        // H3
        if (line.startsWith('### ')) {

            if (inList) {
                html += '</ul>';
                inList = false;
            }

            html += `
                <h3 class="text-[10px] uppercase tracking-[0.3em] text-white/40 mt-10 mb-4">
                    ${escapeHTML(line.replace('### ', ''))}
                </h3>
            `;

            return;
        }

        // Bullet points
        if (
            line.startsWith('- ') ||
            line.startsWith('* ')
        ) {

            if (!inList) {
                html += `<ul class="space-y-4 mt-4">`;
                inList = true;
            }

            const clean = escapeHTML(line.replace(/^[-*]\s/, ''))
            .replace(
                /\*\*(.*?)\*\*/g,
                '<strong class="text-white font-medium">$1</strong>'
            );

            html += `
                <li class="flex gap-4 items-start">
                    <div class="w-1.5 h-1.5 rounded-full bg-[#d4ff6a] mt-2 shrink-0"></div>
                    <div class="response-copy">
                        ${clean}
                    </div>
                </li>
            `;

            return;
        }

        // Quote block
        if (line.startsWith('> ')) {

            if (inList) {
                html += '</ul>';
                inList = false;
            }

            html += `
                <blockquote class="border-l border-[#d4ff6a]/50 pl-6 py-2 mt-8 text-white/50 italic text-sm leading-relaxed">
                    ${escapeHTML(line.replace('> ', ''))}
                </blockquote>
            `;

            return;
        }

        // Regular paragraph
        if (inList) {
            html += '</ul>';
            inList = false;
        }

        html += `
            <p class="response-copy">
                ${escapeHTML(line).replace(
                    /\*\*(.*?)\*\*/g,
                    '<strong class="text-white font-medium">$1</strong>'
                )}
            </p>
        `;
    });

    if (inList) {
        html += '</ul>';
    }

    return html;
}

function decodeConsultationTags(taggedResponse) {
    const source = taggedResponse
        .replace(/```(?:text|xml)?\s*/gi, '')
        .replace(/```/g, '')
        .trim();
    const tagPattern = /<(header|text|item)>([\s\S]*?)<\/\1>/g;
    const sections = [];
    const itemReferences = [];
    let cursor = 0;

    for (const match of source.matchAll(tagPattern)) {
        if (source.slice(cursor, match.index).trim()) {
            throw new Error("Consultant returned content outside the allowed tags.");
        }

        const [, tag, value] = match;
        const content = value.trim();
        if (!content) {
            throw new Error("Consultant returned an empty tagged section.");
        }

        if (tag === 'header') {
            sections.push(`## ${content}`);
        } else if (tag === 'text') {
            sections.push(content);
        } else {
            if (!/^\d+$/.test(content)) {
                throw new Error("Consultant returned an invalid archive item reference.");
            }
            const reference = Number(content);
            if (!Number.isSafeInteger(reference) || itemReferences.includes(reference)) {
                throw new Error("Consultant returned an invalid or duplicate archive item reference.");
            }
            itemReferences.push(reference);
        }

        cursor = match.index + match[0].length;
    }

    if (!sections.length || source.slice(cursor).trim()) {
        throw new Error("Consultant returned an incomplete tagged response.");
    }

    return {
        response: sections.join('\n\n'),
        item_references: itemReferences
    };
}

// ========================================
// GEMINI
// ========================================

async function callGeminiAPI(base64, mimeType, promptText, responseFormat = 'json') {

    const keyInput =
        document.getElementById('user-api-key');

    const modelSelect =
        document.getElementById('model-select');

    const { data: { session } } =
        await supabase.auth.getSession();

    const activeKey =
        keyInput?.value.trim() ||
        session?.user?.user_metadata?.gemini_api_key;

    const activeModel =
        modelSelect?.value ||
        session?.user?.user_metadata?.preferred_model ||
        "gemini-3.8-flash";

    if (!activeKey) {

        alert("Missing Gemini API key.");

        throw new Error(
            "Missing Gemini API key."
        );
    }

    const url =
        `https://generativelanguage.googleapis.com/v1beta/models/${activeModel}:generateContent?key=${activeKey}`;

    const body = {
        contents: [{
            parts: [{
                text: promptText
            }]
        }]
    };

    if (base64) {

        body.contents[0].parts.push({

            inline_data: {
                mime_type: mimeType,
                data: base64
            }
        });
    }

    const response = await fetch(url, {

        method: 'POST',

        headers: {
            'Content-Type': 'application/json'
        },

        body: JSON.stringify(body)
    });

    const result = await response.json();

    if (!response.ok) {

        console.error(result);

        throw new Error(
            result.error?.message ||
            "Gemini API error"
        );
    }

    const resultText =
        result.candidates?.[0]?.content?.parts?.[0]?.text || "";

    if (responseFormat === 'json') {

        try {

            const cleaned =
                resultText
                    .replace(/```json/g, '')
                    .replace(/```/g, '')
                    .trim();

            const start = cleaned.indexOf('{');
            const end = cleaned.lastIndexOf('}');
            const jsonText = start >= 0 && end > start
                ? cleaned.slice(start, end + 1)
                : cleaned;

            return JSON.parse(jsonText);

        } catch (err) {

            console.error(
                "JSON parse error:",
                resultText
            );

            return null;
        }
    }

    return resultText;
}

// ========================================
// SORTING
// ========================================

function sortItems(items) {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    let filtered = items;

    if (normalizedQuery) {
        filtered = filtered.filter(item => {
            const haystack = [
                item.name,
                item.tags?.brand,
                item.tags?.category,
                item.tags?.subcategory,
                item.tags?.color,
                item.tags?.material,
                ...(Object.values(item.tags || {}))
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            return haystack.includes(normalizedQuery);
        });
    }

    if (currentSortClass === "ALL") {
        return filtered;
    }

    return filtered.filter(i => {

        if (currentSortClass === "TOPS") {
            return i.tags?.subcategory === "Top" || i.tags?.category === "Top";
        }

        if (currentSortClass === "BOTTOMS") {
            return i.tags?.subcategory === "Bottom" || i.tags?.category === "Bottom";
        }

        if (currentSortClass === "Other") {
            return i.tags?.category === "Other"
                && i.tags?.subcategory !== "Top"
                && i.tags?.subcategory !== "Bottom";
        }

        return i.tags?.category === currentSortClass;
    });
}

function getWearLogStorageKey(userId = activeLibraryUserId) {
    return `curato-wear-logs-${userId || 'guest'}`;
}

function getLocalDateInputValue(dayOffset = 0) {
    const date = new Date();
    date.setDate(date.getDate() + dayOffset);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function updateWearDraftUI() {
    const count = document.getElementById('wear-selected-count');
    const submit = document.getElementById('wear-log-submit');
    const search = document.getElementById('wear-item-search');
    const visibleCount = document.getElementById('wear-visible-count');
    const selectVisibleButton = document.getElementById('wear-select-visible');
    const clearSelectionButton = document.getElementById('wear-clear-selection');
    const visibleItems = getVisibleWearItems(search?.value);
    if (count) count.textContent = `${wearDraftItemIds.size} selected`;
    if (submit) submit.disabled = wearDraftItemIds.size === 0;
    if (visibleCount) visibleCount.textContent = `${visibleItems.length} shown`;
    if (selectVisibleButton) {
        selectVisibleButton.disabled = visibleItems.length === 0
            || visibleItems.every(item => wearDraftItemIds.has(String(item.id)));
    }
    if (clearSelectionButton) clearSelectionButton.disabled = wearDraftItemIds.size === 0;
}

function getVisibleWearItems(query = '') {
    const searchQuery = String(query || '').trim().toLowerCase();
    return wardrobeItems.filter(item => {
        const searchText = [item.name, item.tags?.brand, item.tags?.category, item.tags?.subcategory]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
        return searchText.includes(searchQuery);
    });
}

function readWearLogs(userId) {
    try {
        const savedLogs = localStorage.getItem(getWearLogStorageKey(userId));
        if (!savedLogs) return [];
        const parsedLogs = JSON.parse(savedLogs);
        if (!Array.isArray(parsedLogs)) throw new Error('Wear history must be a list.');
        return parsedLogs.filter(log =>
            log
            && typeof log.id === 'string'
            && typeof log.date === 'string'
            && Array.isArray(log.items)
        );
    } catch (error) {
        console.error('Unable to load wear history:', error);
        return [];
    }
}

function renderWishlist() {
    const list = document.getElementById('wishlist-list');
    const empty = document.getElementById('wishlist-empty');
    if (!list || !empty) return;

    empty.classList.toggle('hidden', wishlistItems.length > 0);
    list.innerHTML = wishlistItems.map(item => {
        const tags = item.tags || {};
        const productUrl = getSafeExternalUrl(tags.product_url);
        return `
            <article class="wishlist-card">
                <img src="${escapeHTML(item.image_url || new URL('./IconTransparent.png', import.meta.url).href)}" alt="${escapeHTML(item.name)}" loading="lazy">
                <div class="wishlist-card-body">
                    <div><h2 class="truncate text-sm font-bold">${escapeHTML(item.name)}</h2><p class="mt-1 text-xs text-[var(--muted)]">${escapeHTML(tags.brand || 'Wishlist')}</p></div>
                    <div class="wishlist-card-actions">
                        ${productUrl ? `<a class="item-card-action" href="${escapeHTML(productUrl)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>View item</a>` : ''}
                        <button type="button" class="item-card-action" data-edit-wishlist-item="${escapeHTML(String(item.id))}"><i class="fa-solid fa-pen" aria-hidden="true"></i>Edit</button>
                        <button type="button" class="item-card-action" data-move-wishlist-item="${escapeHTML(String(item.id))}"><i class="fa-solid fa-shirt" aria-hidden="true"></i>Move to wardrobe</button>
                        <button type="button" class="item-card-action danger" data-delete-wishlist-item="${escapeHTML(String(item.id))}" aria-label="Remove ${escapeHTML(item.name)} from wishlist"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>
                    </div>
                </div>
            </article>
        `;
    }).join('');

    list.querySelectorAll('[data-edit-wishlist-item]').forEach(button => {
        button.addEventListener('click', () => {
            const item = wishlistItems.find(entry => String(entry.id) === button.dataset.editWishlistItem);
            openItemEditor(item);
        });
    });

    list.querySelectorAll('[data-move-wishlist-item]').forEach(button => {
        button.addEventListener('click', async () => {
            const item = wishlistItems.find(entry => String(entry.id) === button.dataset.moveWishlistItem);
            const userId = await getCurrentUserId();
            if (!item || !userId) {
                alert('Connect your account to manage your wishlist.');
                return;
            }
            button.disabled = true;
            try {
                const { error } = await supabase.from('items')
                    .update({ tags: { ...(item.tags || {}), collection: 'wardrobe' } })
                    .eq('id', item.id)
                    .eq('user_id', userId);
                if (error) throw error;
                await fetchItems();
            } catch (error) {
                console.error('Unable to move wishlist item:', error);
                alert(`Could not move item to wardrobe: ${error.message}`);
                button.disabled = false;
            }
        });
    });

    list.querySelectorAll('[data-delete-wishlist-item]').forEach(button => {
        button.addEventListener('click', () => deleteItem(button.dataset.deleteWishlistItem));
    });
}

function renderWearTracker() {
    const picker = document.getElementById('wear-item-picker');
    const list = document.getElementById('wear-log-list');
    const empty = document.getElementById('wear-log-empty');
    const stats = document.getElementById('wear-stats');
    if (!picker || !list || !empty || !stats) return;

    const visibleItems = getVisibleWearItems(document.getElementById('wear-item-search')?.value);
    picker.innerHTML = visibleItems.length
        ? visibleItems.map(item => `
            <label class="wear-item-tile">
                <input type="checkbox" value="${escapeHTML(String(item.id))}" aria-label="Select ${escapeHTML(item.name)}" ${wearDraftItemIds.has(String(item.id)) ? 'checked' : ''}>
                <span class="wear-item-photo">
                    <img src="${escapeHTML(item.image_url)}" alt="" loading="lazy">
                </span>
                <strong title="${escapeHTML(item.name)}">${escapeHTML(item.name)}</strong>
                <span class="wear-item-meta">${escapeHTML(item.tags?.brand || item.tags?.subcategory || item.tags?.category || '')}</span>
            </label>
        `).join('')
        : `<p class="py-3 text-xs text-[var(--muted)]">${wardrobeItems.length ? 'No pieces match that search.' : 'Add wardrobe pieces to start tracking what you wear.'}</p>`;
    updateWearDraftUI();

    const wearCounts = new Map();
    let totalWears = 0;
    wearLogs.forEach(log => {
        log.items.forEach(item => {
            const key = String(item.id || item.name);
            const wear = wearCounts.get(key) || { name: item.name, count: 0 };
            wear.count += 1;
            wearCounts.set(key, wear);
            totalWears += 1;
        });
    });
    const mostWorn = [...wearCounts.values()].sort((a, b) => b.count - a.count)[0];
    const metrics = [
        [String(wearLogs.length), 'Outfits logged'],
        [String(totalWears), 'Total item wears'],
        [String(wearCounts.size), 'Different pieces'],
        [mostWorn ? mostWorn.name : '—', 'Most worn']
    ];
    stats.innerHTML = metrics.map(([value, label]) => `
        <div class="wear-stat-card"><strong title="${escapeHTML(value)}">${escapeHTML(value)}</strong><span>${escapeHTML(label)}</span></div>
    `).join('');

    const orderedLogs = [...wearLogs].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    empty.classList.toggle('hidden', orderedLogs.length > 0);
    list.innerHTML = orderedLogs.map(log => `
        <article class="wear-log-card">
            <div class="mb-3 flex items-start justify-between gap-3">
                <h3 class="text-sm font-bold">${escapeHTML(new Date(`${log.date}T00:00:00`).toLocaleDateString(undefined, { dateStyle: 'long' }))}</h3>
                <button type="button" class="item-card-action danger" data-delete-wear-log="${escapeHTML(log.id)}" aria-label="Delete wear log"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>
            </div>
            <p class="text-xs leading-relaxed">${log.items.map(item => escapeHTML(item.name)).join(' · ')}</p>
            ${log.notes ? `<p class="mt-3 whitespace-pre-line text-xs leading-relaxed text-[var(--muted)]">${escapeHTML(log.notes)}</p>` : ''}
        </article>
    `).join('');

    list.querySelectorAll('[data-delete-wear-log]').forEach(button => {
        button.addEventListener('click', () => {
            wearLogs = wearLogs.filter(log => log.id !== button.dataset.deleteWearLog);
            localStorage.setItem(getWearLogStorageKey(), JSON.stringify(wearLogs));
            renderWearTracker();
        });
    });
}

function getSafeExternalUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch {
        return '';
    }
}

// ========================================
// FETCH ITEMS
// ========================================

async function fetchItems() {
    const userId = await getCurrentUserId();
    if (userId !== activeLibraryUserId) {
        wardrobeItems = [];
        wishlistItems = [];
        consultationItems = [];
        favoriteOutfits = [];
        outfitCanvasOrder = [];
        pinnedAnchorItemId = null;
        pendingCanvasRequest = null;
        wearLogs = readWearLogs(userId);
        wearDraftItemIds.clear();
        selectedWardrobeItems.clear();
        latestSuggestion = null;
        document.getElementById('save-outfit-btn')?.classList.add('hidden');
        activeLibraryUserId = userId;
        renderFavorites();
    }

    let data = [];
    if (userId) {
        const result = await supabase
            .from('items')
            .select('id,name,image_url,tags')
            .eq('user_id', userId)
            .order('id', { ascending: false });

        if (result.error) {
            console.error(result.error);
            return;
        }
        if (userId !== activeLibraryUserId || await getCurrentUserId() !== userId) return;
        data = result.data || [];
    }

    wishlistItems = data.filter(item => item.tags?.collection === 'wishlist');
    wardrobeItems = data.filter(item => item.tags?.collection !== 'wishlist');
    const availableIds = new Set(wardrobeItems.map(item => String(item.id)));
    selectedWardrobeItems = new Set(
        [...selectedWardrobeItems].filter(id => availableIds.has(id))
    );
    outfitCanvasOrder = outfitCanvasOrder.filter(id => selectedWardrobeItems.has(id));
    if (pinnedAnchorItemId && !selectedWardrobeItems.has(pinnedAnchorItemId)) {
        pinnedAnchorItemId = null;
    }
    const filtered = sortItems(wardrobeItems);
    renderWishlist();
    renderWearTracker();

    const countEl =
        document.getElementById('item-count');

    if (countEl) {

        countEl.innerText =
            filtered.length
                .toString()
                .padStart(2, '0')
            + " ITEMS";
    }

    const catalogGrid =
        document.getElementById('catalog-grid');

    if (!catalogGrid) return;

    catalogGrid.classList.toggle('selection-mode', wardrobeSelectionMode);
    catalogGrid.innerHTML = filtered.map(item => {
        const tags = item.tags || {};
        const category = tags.subcategory || tags.category || 'Item';
        const productUrl = getSafeExternalUrl(tags.product_url);
        const itemId = String(item.id);
        const isSelected = selectedWardrobeItems.has(itemId);
        const detailEntries = Object.entries(tags)
            .filter(([key, value]) => value !== null && value !== undefined && value !== '' && key !== 'brand' && key !== 'category' && key !== 'subcategory')
            .map(([key, value]) => `
                <div class="item-detail-row">
                    <span>${escapeHTML(key.replace(/_/g, ' '))}</span>
                    <strong>${escapeHTML(String(value))}</strong>
                </div>
            `).join('');

        return `
            <article class="item-card group${isSelected ? ' is-selected' : ''}" data-item-card data-item-id="${escapeHTML(itemId)}" tabindex="0" aria-expanded="false">
                <div class="img-container">
                    <img src="${escapeHTML(item.image_url)}" loading="lazy" alt="${escapeHTML(item.name)}">
                    <button type="button" class="item-select-button" data-select-wardrobe-item="${escapeHTML(itemId)}" aria-pressed="${isSelected}" aria-label="${isSelected ? 'Remove' : 'Select'} ${escapeHTML(item.name)}">
                        <i class="${isSelected ? 'fa-solid fa-check' : 'fa-regular fa-square'}" aria-hidden="true"></i>
                        <span>${isSelected ? 'Selected' : 'Select'}</span>
                    </button>
                </div>
                <div class="mt-5">
                    <p class="text-[11px] font-medium uppercase tracking-widest text-white/90">${escapeHTML(item.name)}</p>
                    <p class="text-[9px] text-white/30 uppercase tracking-[0.15em] mt-1">
                        ${escapeHTML(tags.brand || 'Independent')} • ${escapeHTML(category)}
                    </p>
                </div>
                <div class="item-details" aria-hidden="true">
                    <div class="item-detail-row">
                        <span>Category</span>
                        <strong>${escapeHTML(tags.category || 'Other')}</strong>
                    </div>
                    ${tags.subcategory ? `
                        <div class="item-detail-row">
                            <span>Type</span>
                            <strong>${escapeHTML(tags.subcategory)}</strong>
                        </div>
                    ` : ''}
                    ${detailEntries}
                    <div class="item-card-actions">
                        ${productUrl ? `<a class="item-card-action" href="${escapeHTML(productUrl)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>Product link</a>` : ''}
                        <button type="button" class="item-card-action" data-edit-item="${escapeHTML(String(item.id))}"><i class="fa-solid fa-pen"></i> Edit</button>
                        <button type="button" class="item-card-action danger" data-delete-item="${escapeHTML(String(item.id))}"><i class="fa-solid fa-trash-can"></i> Delete</button>
                    </div>
                </div>
            </article>
        `;
    }).join('');

    catalogGrid.querySelectorAll('[data-item-card]').forEach(card => {
        const itemId = card.dataset.itemId;
        const selectButton = card.querySelector('[data-select-wardrobe-item]');
        const toggleSelection = () => {
            if (selectedWardrobeItems.has(itemId)) {
                selectedWardrobeItems.delete(itemId);
                outfitCanvasOrder = outfitCanvasOrder.filter(id => id !== itemId);
                if (pinnedAnchorItemId === itemId) pinnedAnchorItemId = null;
            } else {
                selectedWardrobeItems.add(itemId);
                outfitCanvasOrder.push(itemId);
            }
            const isSelected = selectedWardrobeItems.has(itemId);
            card.classList.toggle('is-selected', isSelected);
            selectButton?.setAttribute('aria-pressed', String(isSelected));
            selectButton?.setAttribute('aria-label', `${isSelected ? 'Remove' : 'Select'} ${card.querySelector('img')?.alt || 'item'}`);
            if (selectButton) {
                selectButton.innerHTML = `<i class="${isSelected ? 'fa-solid fa-check' : 'fa-regular fa-square'}" aria-hidden="true"></i><span>${isSelected ? 'Selected' : 'Select'}</span>`;
            }
            updateWardrobeSelectionUI();
        };
        const toggle = () => {
            if (wardrobeSelectionMode) {
                toggleSelection();
                return;
            }
            const expanded = card.getAttribute('aria-expanded') === 'true';
            card.setAttribute('aria-expanded', String(!expanded));
            card.querySelector('.item-details')?.setAttribute('aria-hidden', String(expanded));
        };

        card.addEventListener('click', toggle);
        card.addEventListener('keydown', event => {
            if (event.target !== card) return;
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                toggle();
            }
        });
        selectButton?.addEventListener('click', event => {
            event.stopPropagation();
            toggleSelection();
        });
    });

    catalogGrid.querySelectorAll('[data-edit-item]').forEach(button => {
        button.addEventListener('click', event => {
            event.stopPropagation();
            openItemEditor(data.find(item => String(item.id) === button.dataset.editItem));
        });
    });

    catalogGrid.querySelectorAll('[data-delete-item]').forEach(button => {
        button.addEventListener('click', async event => {
            event.stopPropagation();
            await deleteItem(button.dataset.deleteItem);
        });
    });
    updateWardrobeSelectionUI();
}

function openItemEditor(item) {
    if (!item) return;
    editingItemId = item.id;
    editingImageData = null;
    const nameField = document.getElementById('edit-item-name');
    const brandField = document.getElementById('edit-item-brand');
    const typeField = document.getElementById('edit-item-type');
    const tags = item.tags || {};
    const nextType = tags.subcategory && ['Top', 'Bottom'].includes(tags.subcategory)
        ? tags.subcategory
        : (tags.category || 'Other');
    const productUrlWrap = document.getElementById('edit-item-product-url-wrap');
    const productUrlField = document.getElementById('edit-item-product-url');

    if (nameField) nameField.value = item.name || '';
    if (brandField) brandField.value = tags.brand || '';
    if (typeField) typeField.value = nextType;
    if (productUrlWrap) productUrlWrap.classList.toggle('hidden', tags.collection !== 'wishlist');
    if (productUrlField) productUrlField.value = tags.product_url || '';

    const preview = document.getElementById('edit-item-preview');
    preview.src = item.image_url;
    preview.classList.remove('hidden');
    const modal = document.getElementById('item-editor-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

async function deleteItem(id) {
    if (!window.confirm('Delete this piece from your library?')) return;
    const userId = await getCurrentUserId();
    if (!userId) {
        alert("Connect your account to manage your library.");
        return;
    }
    const { error } = await supabase.from('items')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);
    if (error) {
        console.error(error);
        alert(`Delete failed: ${error.message}`);
        return;
    }
    await fetchItems();
}

// ========================================
// COMPRESS IMAGE
// ========================================

async function compressImage(
    file,
    maxWidth = 900,
    quality = 0.75
) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read the selected photo.'));
        image.onerror = () => reject(new Error('That photo could not be opened. Try another image.'));
        reader.onload = () => {
            if (typeof reader.result !== 'string') {
                reject(new Error('Could not read the selected photo.'));
                return;
            }
            image.src = reader.result;
        };
        image.onload = () => {
            const canvas = document.createElement('canvas');
            const scale = Math.min(1, maxWidth / image.width);
            canvas.width = Math.max(1, Math.round(image.width * scale));
            canvas.height = Math.max(1, Math.round(image.height * scale));
            const context = canvas.getContext('2d');
            if (!context) {
                reject(new Error('Photo processing is unavailable in this browser.'));
                return;
            }
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            canvas.toBlob(blob => {
                if (!blob) {
                    reject(new Error('Could not prepare that photo for upload.'));
                    return;
                }
                const compressedReader = new FileReader();
                compressedReader.onerror = () => reject(new Error('Could not prepare that photo for upload.'));
                compressedReader.onload = () => {
                    if (typeof compressedReader.result !== 'string') {
                        reject(new Error('Could not prepare that photo for upload.'));
                        return;
                    }
                    resolve(compressedReader.result);
                };
                compressedReader.readAsDataURL(blob);
            }, 'image/jpeg', quality);
        };
        reader.readAsDataURL(file);
    });
}

// ========================================
// UPLOAD TO STORAGE
// ========================================

async function uploadImageToStorage(base64Data) {

    const response =
        await fetch(base64Data);

    const blob =
        await response.blob();

    const fileName =
        `wardrobe-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2)}.jpg`;

    const { error: uploadError } =
        await supabase
            .storage
            .from('wardrobe-images')
            .upload(fileName, blob, {
                contentType: 'image/jpeg',
                upsert: false
            });

    if (uploadError) {
        throw uploadError;
    }

    const { data } =
        supabase
            .storage
            .from('wardrobe-images')
            .getPublicUrl(fileName);

    return data.publicUrl;
}

// ========================================
// DOM READY
// ========================================

document.addEventListener('DOMContentLoaded', () => {
    initializeTheme();
    const autoTagToggle = document.getElementById('auto-item-tagging');
    const autoTagSetting = 'curato-auto-item-tagging';
    if (autoTagToggle instanceof HTMLInputElement) {
        autoTagToggle.checked = localStorage.getItem(autoTagSetting) === 'true';
        autoTagToggle.addEventListener('change', () => {
            localStorage.setItem(autoTagSetting, String(autoTagToggle.checked));
        });
    }

    const workspacePreferenceTargets = {
        'ai-tools': document.getElementById('ai-consultation-section'),
        'compact-catalog': document.getElementById('catalog-grid')
    };
    document.querySelectorAll('[data-workspace-preference]').forEach(input => {
        const preference = input.dataset.workspacePreference;
        const target = workspacePreferenceTargets[preference];
        if (!(input instanceof HTMLInputElement) || !target) return;

        const storageKey = `curato-workspace-${preference}`;
        const savedValue = localStorage.getItem(storageKey);
        const enabled = savedValue === null
            ? input.checked
            : savedValue === 'true';
        input.checked = enabled;
        target.classList.toggle('hidden', !enabled && preference !== 'compact-catalog');
        target.classList.toggle('catalog-compact', enabled && preference === 'compact-catalog');

        input.addEventListener('change', () => {
            localStorage.setItem(storageKey, String(input.checked));
            target.classList.toggle('hidden', !input.checked && preference !== 'compact-catalog');
            target.classList.toggle('catalog-compact', input.checked && preference === 'compact-catalog');
        });
    });

    const catalogGrid = document.getElementById('catalog-grid');
    const catalogViewButtons = document.querySelectorAll('[data-catalog-view]');
    const applyCatalogView = view => {
        catalogGrid?.classList.toggle('catalog-list', view === 'list');
        catalogViewButtons.forEach(button => {
            const selected = button.dataset.catalogView === view;
            button.classList.toggle('active', selected);
            button.setAttribute('aria-pressed', String(selected));
        });
    };
    const savedCatalogView = localStorage.getItem('curato-catalog-view') === 'list'
        ? 'list'
        : 'grid';
    applyCatalogView(savedCatalogView);
    catalogViewButtons.forEach(button => {
        button.addEventListener('click', () => {
            const view = button.dataset.catalogView;
            if (view !== 'list' && view !== 'grid') return;
            localStorage.setItem('curato-catalog-view', view);
            applyCatalogView(view);
        });
    });

    const appTabs = Array.from(document.querySelectorAll('[data-show-view]'))
        .filter(button => getComputedStyle(button).display !== 'none');
    appTabs.forEach((button, index) => {
        button.tabIndex = button.getAttribute('aria-selected') === 'true' ? 0 : -1;
        button.addEventListener('click', () => {
            const target = button.dataset.showView;
            document.querySelectorAll('[data-app-view]').forEach(view => {
                view.classList.toggle('hidden', view.dataset.appView !== target);
            });
            appTabs.forEach(tab => {
                const selected = tab === button;
                tab.setAttribute('aria-selected', String(selected));
                tab.tabIndex = selected ? 0 : -1;
            });
        });
        button.addEventListener('keydown', event => {
            let nextIndex = index;
            if (event.key === 'ArrowRight') nextIndex = (index + 1) % appTabs.length;
            else if (event.key === 'ArrowLeft') nextIndex = (index + appTabs.length - 1) % appTabs.length;
            else if (event.key === 'Home') nextIndex = 0;
            else if (event.key === 'End') nextIndex = appTabs.length - 1;
            else return;
            event.preventDefault();
            appTabs[nextIndex].focus();
            appTabs[nextIndex].click();
        });
    });

    const wishlistForm = document.getElementById('wishlist-form');
    const wishlistName = document.getElementById('wishlist-name');
    const wishlistBrand = document.getElementById('wishlist-brand');
    const wishlistUrl = document.getElementById('wishlist-url');
    const wishlistImage = document.getElementById('wishlist-image');
    const wishlistStatus = document.getElementById('wishlist-status');
    const wishlistAddButton = document.getElementById('wishlist-add-button');
    wishlistForm?.addEventListener('submit', async event => {
        event.preventDefault();
        const userId = await getCurrentUserId();
        if (!userId) {
            alert('Connect your account before adding wishlist items.');
            return;
        }

        const productUrl = wishlistUrl.value.trim();
        if (productUrl && !getSafeExternalUrl(productUrl)) {
            alert('Enter a product link that starts with http:// or https://.');
            return;
        }

        wishlistAddButton.disabled = true;
        wishlistAddButton.textContent = 'SAVING...';
        wishlistStatus.classList.add('hidden');
        try {
            let imageUrl = new URL('./IconTransparent.png', import.meta.url).href;
            let imageData = null;
            let itemName = wishlistName.value.trim();
            let brand = wishlistBrand.value.trim();
            const tags = {
                category: 'Other',
                subcategory: null,
                layerable: false,
                collection: 'wishlist',
                product_url: productUrl
            };
            const imageFile = wishlistImage.files[0];
            if (imageFile) {
                imageData = await compressImage(imageFile, 900, 0.75);
                if (autoTagToggle?.checked) {
                    try {
                        wishlistStatus.textContent = 'Identifying item details…';
                        wishlistStatus.classList.remove('hidden');
                        const mimeType = imageData.match(/^data:([^;]+)/)?.[1] || 'image/png';
                        const guess = await callGeminiAPI(
                            imageData.split(',')[1],
                            mimeType,
                            'Identify this clothing or style item. Return ONLY valid JSON: {"name":"string","brand":"string","category":"Watch|Fragrance|Shoes|Other","subcategory":"Top|Bottom|null"}'
                        );
                        const matchingButton = Array.from(catButtons).find(button =>
                            button.dataset.val === guess?.category
                            && (button.dataset.sub || null) === (guess?.subcategory || null)
                        );
                        if (!guess || typeof guess.name !== 'string' || !guess.name.trim() || !matchingButton) {
                            throw new Error('AI returned incomplete item details.');
                        }
                        itemName = guess.name.trim();
                        if (typeof guess.brand === 'string') brand = guess.brand.trim();
                        tags.category = guess.category;
                        tags.subcategory = guess.subcategory || null;
                        tags.layerable = tags.subcategory === 'Top';
                    } catch (error) {
                        console.error('Automatic wishlist tagging failed:', error);
                        wishlistStatus.textContent = `Auto-tagging failed; the item will use your entered details. ${error.message}`;
                    }
                }
                imageUrl = await uploadImageToStorage(imageData);
            }

            const { error } = await supabase.from('items').insert([{
                user_id: userId,
                name: itemName,
                image_url: imageUrl,
                tags: {
                    ...tags,
                    brand
                }
            }]);
            if (error) throw error;
            wishlistForm.reset();
            if (wishlistStatus.textContent.startsWith('Identifying')) wishlistStatus.classList.add('hidden');
            await fetchItems();
        } catch (error) {
            console.error('Unable to add wishlist item:', error);
            alert(`Could not add item to wishlist: ${error.message}`);
        } finally {
            wishlistAddButton.disabled = false;
            wishlistAddButton.innerHTML = '<i class="fa-solid fa-plus mr-2"></i>Add to wishlist';
        }
    });

    const wearDate = document.getElementById('wear-date');
    const wearLogForm = document.getElementById('wear-log-form');
    if (wearDate) wearDate.value = getLocalDateInputValue();
    document.querySelectorAll('[data-wear-date-offset]').forEach(button => {
        button.addEventListener('click', () => {
            if (wearDate) wearDate.value = getLocalDateInputValue(Number(button.dataset.wearDateOffset));
        });
    });
    document.getElementById('wear-item-search')?.addEventListener('input', renderWearTracker);
    document.getElementById('wear-select-visible')?.addEventListener('click', () => {
        getVisibleWearItems(document.getElementById('wear-item-search')?.value)
            .forEach(item => wearDraftItemIds.add(String(item.id)));
        renderWearTracker();
    });
    document.getElementById('wear-clear-selection')?.addEventListener('click', () => {
        wearDraftItemIds.clear();
        renderWearTracker();
    });
    document.getElementById('wear-item-picker')?.addEventListener('change', event => {
        const input = event.target.closest('input[type="checkbox"]');
        if (!input) return;
        if (input.checked) wearDraftItemIds.add(input.value);
        else wearDraftItemIds.delete(input.value);
        updateWearDraftUI();
    });
    wearLogForm?.addEventListener('submit', event => {
        event.preventDefault();
        const items = wardrobeItems
            .filter(item => wearDraftItemIds.has(String(item.id)))
            .map(({ id, name, image_url, tags }) => ({ id, name, image_url, tags }));
        if (!items.length) {
            return;
        }
        wearLogs.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            date: wearDate.value,
            notes: document.getElementById('wear-notes').value.trim(),
            items
        });
        localStorage.setItem(getWearLogStorageKey(), JSON.stringify(wearLogs));
        wearDraftItemIds.clear();
        wearLogForm.reset();
        if (wearDate) wearDate.value = getLocalDateInputValue();
        const notesDetails = document.querySelector('.wear-notes-details');
        if (notesDetails) notesDetails.open = false;
        renderWearTracker();
    });

    document.getElementById('wear-ai-insights')?.addEventListener('click', async event => {
        if (!wearLogs.length) {
            alert('Log a few outfits first to get useful insights.');
            return;
        }
        const button = event.currentTarget;
        const result = document.getElementById('wear-ai-result');
        button.disabled = true;
        button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Analyzing';
        try {
            const history = wearLogs.map(log =>
                `${log.date}: ${log.items.map(item => item.name).join(', ')}${log.notes ? ` (${log.notes})` : ''}`
            ).join('\n');
            const insights = await callGeminiAPI(
                null,
                null,
                `Review this user's logged clothing wear history. Offer a concise, evidence-based summary of repeat wears, underused pieces, and any visible patterns. Do not invent motivations or facts. If there is too little data for a pattern, say so.\n\nWEAR HISTORY:\n${history}`,
                'text'
            );
            if (!insights.trim()) throw new Error('AI returned no wear insights.');
            result.textContent = insights;
            result.classList.remove('hidden');
        } catch (error) {
            console.error('Unable to generate wear insights:', error);
            alert(`Could not generate wear insights: ${error.message}`);
        } finally {
            button.disabled = false;
            button.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i>AI insights';
        }
    });

    const authBtn =
        document.getElementById('auth-btn');
    const authModal = document.getElementById('auth-modal');
    const githubAuthBtn = document.getElementById('github-auth-btn');
    const discordAuthBtn = document.getElementById('discord-auth-btn');
    const emailAuthForm = document.getElementById('email-auth-form');
    const authEmail = document.getElementById('auth-email');
    const authStatus = document.getElementById('auth-status');
    const accountModal = document.getElementById('account-modal');
    const accountEmail = document.getElementById('account-email');
    const accountName = document.getElementById('account-name');
    const accountApiKey = document.getElementById('account-api-key');
    const accountModel = document.getElementById('account-model');
    const accountForm = document.getElementById('account-settings-form');
    const accountSaveButton = document.getElementById('account-save-btn');
    const accountProviders = document.getElementById('account-providers');
    const accountStatus = document.getElementById('account-status');
    const accountExportButton = document.getElementById('account-export-btn');
    const accountSignOutButton = document.getElementById('account-sign-out-btn');

    const keyInput =
        document.getElementById('user-api-key');

    const modelSelect =
        document.getElementById('model-select');

    const dropZone =
        document.getElementById('drop-zone');

    const previewImg =
        document.getElementById('preview-img');

    const dropText =
        document.getElementById('drop-text');

    const photoActions = document.getElementById('photo-actions');
    const chooseImageButton = document.getElementById('choose-image-btn');
    const changeImageButton = document.getElementById('change-image-btn');
    const removeImageButton = document.getElementById('remove-image-btn');
    const entryStatus = document.getElementById('item-entry-status');

    const nameInput =
        document.getElementById('item-name');

    const brandInput =
        document.getElementById('item-brand');

    const saveBtn =
        document.getElementById('save-btn');

    const askBtn =
        document.getElementById('ask-btn');

    const promptTypeSelect =
        document.getElementById('prompt-type');

    const promptInput =
        document.getElementById('occasion-input');

    const formalityControl =
        document.getElementById('formality-control');

    const formalitySlider =
        document.getElementById('formality-slider');

    const formalityValue =
        document.getElementById('formality-value');

    const formalityLevels = ['Casual', 'Relaxed', 'Elevated casual', 'Smart casual', 'Business', 'Formal'];

    const updateFormalityValue = () => {
        if (formalityValue && formalitySlider) {
            const value = Number(formalitySlider.value);
            formalityValue.textContent = formalityLevels[value];
            const width = formalitySlider.clientWidth;
            if (width > 0) {
                const thumbRadius = 14;
                const position = value / (formalityLevels.length - 1);
                const progress = (thumbRadius + (width - thumbRadius * 2) * position) / width * 100;
                formalitySlider.style.setProperty('--formality-progress', `${progress}%`);
            }
        }
    };

    const promptExamples =
        Array.from(document.querySelectorAll('[data-prompt-example]'));

    const suggestionBox =
        document.getElementById('ai-suggestion');

    const saveOutfitBtn =
        document.getElementById('save-outfit-btn');

    const updatePromptMode = () => {
        const mode = promptModes[promptTypeSelect.value] || promptModes.outfit;
        const isOutfitMode = promptTypeSelect.value === 'outfit';
        promptInput.placeholder = mode.placeholder;
        promptInput.setAttribute('aria-label', mode.ariaLabel);
        formalityControl?.classList.toggle('hidden', !isOutfitMode);
        if (formalitySlider) formalitySlider.disabled = !isOutfitMode;
        updateFormalityValue();
        promptExamples.forEach((button, index) => {
            const example = mode.examples[index];
            button.querySelector('i').className = `fa-solid ${example[0]}`;
            button.querySelector('span').textContent = example[1];
            button.dataset.prompt = example[2];
        });
        saveOutfitBtn?.classList.add('hidden');
    };

    formalitySlider?.addEventListener('input', updateFormalityValue);
    window.addEventListener('resize', updateFormalityValue);
    promptTypeSelect?.addEventListener('change', updatePromptMode);
    promptExamples.forEach(button => {
        button.addEventListener('click', () => {
            promptInput.value = button.dataset.prompt;
            promptInput.focus();
        });
    });
    updateFormalityValue();
    updatePromptMode();

    const favoritesBtn =
        document.getElementById('favorites-btn');

    const favoritesModal =
        document.getElementById('favorites-modal');

    const itemInspectorModal =
        document.getElementById('item-inspector-modal');
    const itemEditorModal = document.getElementById('item-editor-modal');
    const itemEditorForm = document.getElementById('item-editor-form');
    const editItemFile = document.getElementById('edit-item-file');
    const editItemPreview = document.getElementById('edit-item-preview');
    const editItemSubmit = document.getElementById('edit-item-submit');
    const favoriteEditorModal = document.getElementById('favorite-editor-modal');
    const favoriteEditorForm = document.getElementById('favorite-editor-form');
    const favoriteEditorSave = document.getElementById('favorite-editor-save');

    document.querySelectorAll('[data-close-favorite-editor]').forEach(button => {
        button.addEventListener('click', () => {
            favoriteEditorModal?.classList.add('hidden');
            favoriteEditorModal?.classList.remove('flex');
            editingFavoriteOutfitId = null;
        });
    });

    favoriteEditorForm?.addEventListener('submit', async event => {
        event.preventDefault();
        const outfit = favoriteOutfits.find(entry => String(entry.id) === editingFavoriteOutfitId);
        if (!outfit) return;

        const status = document.getElementById('favorite-editor-status');
        const checkedIds = new Set(
            Array.from(favoriteEditorForm.querySelectorAll('input[name="favorite-item"]:checked'))
                .map(input => input.value)
        );
        if (checkedIds.size === 0) {
            status.textContent = 'Choose at least one piece for this outfit.';
            status.classList.remove('hidden');
            return;
        }

        const currentItems = new Map(wardrobeItems.map(item => [String(item.id), item]));
        const savedItems = new Map(
            (Array.isArray(outfit.items) ? outfit.items : [])
                .filter(item => item?.id !== undefined && item?.id !== null)
                .map(item => [String(item.id), item])
        );
        const itemOrder = [
            ...(Array.isArray(outfit.items) ? outfit.items.map(item => String(item.id)) : []),
            ...wardrobeItems.map(item => String(item.id))
        ].filter((id, index, ids) => checkedIds.has(id) && ids.indexOf(id) === index);
        const nextItems = itemOrder.map(id => currentItems.get(id) || savedItems.get(id)).filter(Boolean);

        favoriteEditorSave.disabled = true;
        favoriteEditorSave.textContent = 'SAVING...';
        status.classList.add('hidden');
        try {
            const userId = await getCurrentUserId();
            if (!userId) throw new Error('Connect your account to edit saved outfits.');
            const { error } = await supabase.from('favorite_outfits')
                .update({ items: nextItems })
                .eq('id', outfit.id)
                .eq('user_id', userId);
            if (error) throw error;

            outfit.items = nextItems;
            renderFavorites();
            favoriteEditorModal?.classList.add('hidden');
            favoriteEditorModal?.classList.remove('flex');
            editingFavoriteOutfitId = null;
        } catch (error) {
            console.error('Unable to update saved outfit pieces:', error);
            status.textContent = `Could not save outfit changes: ${error.message}`;
            status.classList.remove('hidden');
        } finally {
            favoriteEditorSave.disabled = false;
            favoriteEditorSave.textContent = 'Save outfit';
        }
    });

    const openFavorites = async () => {
        try {
            await loadFavorites();
            favoritesModal?.classList.remove('hidden');
            favoritesModal?.classList.add('flex');
        } catch (err) {
            console.error(err);
            alert("Favorites failed to load: " + err.message);
        }
    };

    favoritesBtn?.addEventListener('click', openFavorites);
    document.querySelectorAll('[data-close-favorites]').forEach(button => {
        button.addEventListener('click', () => {
            favoritesModal?.classList.add('hidden');
            favoritesModal?.classList.remove('flex');
        });
    });
    document.querySelectorAll('[data-close-item-inspector]').forEach(button => {
        button.addEventListener('click', () => {
            itemInspectorModal?.classList.add('hidden');
            itemInspectorModal?.classList.remove('flex');
        });
        document.querySelectorAll('[data-close-item-editor]').forEach(button => {
            button.addEventListener('click', () => {
                itemEditorModal?.classList.add('hidden');
                itemEditorModal?.classList.remove('flex');
                editingItemId = null;
                editingImageData = null;
            });
        });

        editItemFile?.addEventListener('change', async event => {
            const file = event.target.files[0];
            if (!file) return;
            editingImageData = await compressImage(file, 900, 0.75);
            editItemPreview.src = editingImageData;
            editItemPreview.classList.remove('hidden');
        });

        itemEditorForm?.addEventListener('submit', async event => {
            event.preventDefault();
            if (!editingItemId) return;
            editItemSubmit.disabled = true;
            editItemSubmit.innerText = 'SAVING...';
            try {
                const userId = await getCurrentUserId();
                if (!userId) throw new Error('Connect your account to edit your library.');

                let imageUrl;
                if (editingImageData) {
                    imageUrl = await uploadImageToStorage(editingImageData);
                }
                const currentItem = await supabase.from('items')
                    .select('tags')
                    .eq('id', editingItemId)
                    .eq('user_id', userId)
                    .single();
                if (currentItem.error) throw currentItem.error;

                const rawType = document.getElementById('edit-item-type')?.value || 'Other';
                const isLayeringType = rawType === 'Top' || rawType === 'Bottom';
                const tags = {
                    ...(currentItem.data.tags || {}),
                    brand: document.getElementById('edit-item-brand').value.trim(),
                    category: isLayeringType ? 'Other' : rawType,
                    subcategory: isLayeringType ? rawType : null,
                    layerable: rawType === 'Top'
                };
                if (tags.collection === 'wishlist') {
                    const productUrl = document.getElementById('edit-item-product-url').value.trim();
                    if (productUrl && !getSafeExternalUrl(productUrl)) {
                        throw new Error('Enter a product link that starts with http:// or https://.');
                    }
                    tags.product_url = productUrl;
                }
                const updates = {
                    name: document.getElementById('edit-item-name').value.trim(),
                    tags
                };
                if (imageUrl) updates.image_url = imageUrl;
                const { error } = await supabase.from('items')
                    .update(updates)
                    .eq('id', editingItemId)
                    .eq('user_id', userId);
                if (error) throw error;

                let outfitSyncError = null;
                try {
                    await syncFavoriteOutfitItem(editingItemId, updates, userId);
                } catch (error) {
                    outfitSyncError = error;
                    console.error('Item saved, but saved outfits could not be refreshed:', error);
                }

                itemEditorModal.classList.add('hidden');
                itemEditorModal.classList.remove('flex');
                editingItemId = null;
                editingImageData = null;
                await fetchItems();
                if (outfitSyncError) {
                    alert(`Piece updated, but saved outfits could not be refreshed: ${outfitSyncError.message}`);
                }
            } catch (err) {
                console.error(err);
                alert(`Update failed: ${err.message}`);
            } finally {
                editItemSubmit.disabled = false;
                editItemSubmit.innerText = 'SAVE CHANGES';
            }
        });
    });

    saveOutfitBtn?.addEventListener('click', async () => {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
            alert("Connect your account to save favorite outfits.");
            return;
        }
        saveOutfitBtn.disabled = true;
        saveOutfitBtn.innerText = "SAVING...";
        try {
            const outfitItems = getOutfitItems(latestSuggestion?.item_references || []);
            if (!outfitItems.length) {
                alert("The consultation did not reference any archived pieces to save.");
                return;
            }
            const title = document.getElementById('occasion-input')?.value.trim() || "Curated outfit";
            const { error } = await supabase.from('favorite_outfits').insert([{
                user_id: session.user.id,
                title: title.length > 60 ? `${title.slice(0, 60)}...` : title,
                items: outfitItems
            }]);
            if (error) throw error;
            saveOutfitBtn.innerText = "SAVED TO FAVORITES";
            await loadFavorites();
        } catch (err) {
            console.error(err);
            alert("Favorite save failed: " + err.message);
        } finally {
            saveOutfitBtn.disabled = false;
            if (saveOutfitBtn.innerText === "SAVING...") {
                saveOutfitBtn.innerText = "SAVE OUTFIT TO FAVORITES";
            }
        }
    });

    // ========================================
    // AUTH
    // ========================================

    const setAuthStatus = message => {
        if (!authStatus) return;
        authStatus.textContent = message;
        authStatus.classList.toggle('hidden', !message);
    };

    const closeAuthModal = () => {
        authModal?.classList.add('hidden');
        authModal?.classList.remove('flex');
        setAuthStatus('');
    };

    const setAccountStatus = message => {
        if (!accountStatus) return;
        accountStatus.textContent = message;
        accountStatus.classList.toggle('hidden', !message);
    };

    const closeAccountModal = () => {
        accountModal?.classList.add('hidden');
        accountModal?.classList.remove('flex');
        setAccountStatus('');
    };

    const renderAccountProviders = user => {
        if (!accountProviders) return;
        const providerNames = {
            github: 'GitHub',
            discord: 'Discord'
        };
        const connectedProviders = new Set(
            (user.identities || [])
                .filter(identity => Object.hasOwn(providerNames, identity.provider))
                .map(identity => identity.provider)
        );
        const connected = (user.identities || [])
            .filter(identity => Object.hasOwn(providerNames, identity.provider))
            .map(identity => {
            const name = providerNames[identity.provider] || identity.provider;
            const identityEmail = identity.identity_data?.email;
            return `<div class="account-provider">
                <span class="text-sm font-semibold">${escapeHTML(name)}</span>
                <span class="text-xs text-[var(--muted)]">${escapeHTML(identityEmail || 'Connected')}</span>
            </div>`;
            });
        if (user.email && !connectedProviders.has('email')) {
            connected.unshift(`<div class="account-provider">
                <span class="text-sm font-semibold">Email sign-in</span>
                <span class="text-xs text-[var(--muted)]">${escapeHTML(user.email)}</span>
            </div>`);
        }
        const available = Object.entries(providerNames)
            .filter(([provider]) => !connectedProviders.has(provider))
            .map(([provider, name]) => `<button type="button" class="account-provider text-left transition hover:border-[var(--purple)]" data-link-provider="${provider}">
                <span class="text-sm font-semibold"><i class="fa-solid fa-plus mr-2 text-[var(--purple)]"></i>${name}</span>
                <span class="text-xs text-[var(--muted)]">Add</span>
            </button>`);

        accountProviders.innerHTML = [...connected, ...available].join('') ||
            '<p class="text-sm text-[var(--muted)]">No sign-in methods are available.</p>';

        accountProviders.querySelectorAll('[data-link-provider]').forEach(button => {
            button.addEventListener('click', async () => {
                const provider = button.dataset.linkProvider;
                if (!provider) return;
                button.disabled = true;
                setAccountStatus(`Connecting ${providerNames[provider]}...`);
                const { error } = await supabase.auth.linkIdentity({
                    provider,
                    options: { redirectTo: REDIRECT_URL }
                });
                if (error) {
                    setAccountStatus(`Could not connect ${providerNames[provider]}: ${error.message}`);
                    button.disabled = false;
                }
            });
        });
    };

    const openAccountModal = session => {
        if (!session || !accountModal) return;
        const metadata = session.user.user_metadata || {};
        if (accountEmail) accountEmail.textContent = session.user.email || '';
        if (accountName) accountName.value = metadata.full_name || '';
        if (accountApiKey) accountApiKey.value = metadata.gemini_api_key || '';
        if (accountModel) {
            const preferredModel = metadata.preferred_model;
            const isAvailableModel = Array.from(accountModel.options).some(option => option.value === preferredModel);
            accountModel.value = isAvailableModel
                ? preferredModel
                : modelSelect?.value || accountModel.options[0].value;
        }
        renderAccountProviders(session.user);
        accountModal.classList.remove('hidden');
        accountModal.classList.add('flex');
        setAccountStatus('');
    };

    const openAuthModal = () => {
        authModal?.classList.remove('hidden');
        authModal?.classList.add('flex');
        authEmail?.focus();
    };

    document.querySelectorAll('[data-close-account]').forEach(button => {
        button.addEventListener('click', closeAccountModal);
    });

    accountForm?.addEventListener('submit', async event => {
        event.preventDefault();
        accountSaveButton.disabled = true;
        setAccountStatus('Saving account settings...');
        const { data, error } = await supabase.auth.updateUser({
            data: {
                full_name: accountName?.value.trim() || '',
                gemini_api_key: accountApiKey?.value.trim() || '',
                preferred_model: accountModel?.value || ''
            }
        });
        accountSaveButton.disabled = false;
        if (error) {
            setAccountStatus(`Could not save settings: ${error.message}`);
            return;
        }
        if (keyInput) keyInput.value = accountApiKey?.value.trim() || '';
        if (modelSelect && accountModel) modelSelect.value = accountModel.value;
        if (data.user) renderAccountProviders(data.user);
        setAccountStatus('Account settings saved.');
    });

    accountExportButton?.addEventListener('click', async () => {
        accountExportButton.disabled = true;
        setAccountStatus('Preparing your data export...');
        try {
            const { data: { session }, error: sessionError } = await supabase.auth.getSession();
            if (sessionError) throw sessionError;
            if (!session) throw new Error('Sign in again to export your data.');

            const [itemsResult, favoritesResult] = await Promise.all([
                supabase.from('items').select('*').eq('user_id', session.user.id),
                supabase.from('favorite_outfits').select('*').eq('user_id', session.user.id)
            ]);
            if (itemsResult.error) throw itemsResult.error;
            if (favoritesResult.error) throw favoritesResult.error;

            const withoutImages = value => {
                if (Array.isArray(value)) return value.map(withoutImages);
                if (!value || typeof value !== 'object') return value;
                return Object.fromEntries(
                    Object.entries(value)
                        .filter(([key]) => !/^(?:image|photo)(?:_|$)/i.test(key))
                        .map(([key, nestedValue]) => [key, withoutImages(nestedValue)])
                );
            };
            const settings = {};
            for (let index = 0; index < localStorage.length; index += 1) {
                const key = localStorage.key(index);
                if (key?.startsWith('curato-')) {
                    settings[key] = localStorage.getItem(key);
                }
            }
            const exportData = {
                exported_at: new Date().toISOString(),
                account: {
                    id: session.user.id,
                    email: session.user.email,
                    profile: session.user.user_metadata || {}
                },
                settings,
                items: withoutImages(itemsResult.data || []),
                favorite_outfits: withoutImages(favoritesResult.data || [])
            };
            const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
            const downloadUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = downloadUrl;
            link.download = `curato-data-${new Date().toISOString().slice(0, 10)}.json`;
            link.click();
            window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
            setAccountStatus('Your data export has been downloaded.');
        } catch (error) {
            console.error(error);
            setAccountStatus(`Export failed: ${error.message}`);
        } finally {
            accountExportButton.disabled = false;
        }
    });

    accountSignOutButton?.addEventListener('click', async () => {
        accountSignOutButton.disabled = true;
        const { error } = await supabase.auth.signOut();
        accountSignOutButton.disabled = false;
        if (error) {
            setAccountStatus(`Sign out failed: ${error.message}`);
            return;
        }
        closeAccountModal();
        window.location.reload();
    });

    document.querySelectorAll('[data-close-auth]').forEach(button => {
        button.addEventListener('click', closeAuthModal);
    });

    const signInWithProvider = async provider => {
        setAuthStatus('Opening sign in...');
        const { error } = await supabase.auth.signInWithOAuth({
            provider,
            options: { redirectTo: REDIRECT_URL }
        });
        if (error) {
            setAuthStatus(error.message);
        }
    };

    githubAuthBtn?.addEventListener('click', () => signInWithProvider('github'));
    discordAuthBtn?.addEventListener('click', () => signInWithProvider('discord'));

    emailAuthForm?.addEventListener('submit', async event => {
        event.preventDefault();
        const email = authEmail?.value.trim();
        if (!email) return;

        const submitButton = emailAuthForm.querySelector('button[type="submit"]');
        if (submitButton) submitButton.disabled = true;
        setAuthStatus('Sending your sign-in link...');

        const { error } = await supabase.auth.signInWithOtp({
            email,
            options: { emailRedirectTo: REDIRECT_URL }
        });

        if (submitButton) submitButton.disabled = false;
        setAuthStatus(error ? error.message : 'Check your inbox for your sign-in link.');
    });

    if (authBtn) {

        authBtn.onclick = async () => {

            const { data: { session } } =
                await supabase.auth.getSession();

            if (session) {
                openAccountModal(session);
            } else {
                openAuthModal();
            }
        };
    }

    // ========================================
    // SETTINGS
    // ========================================

    if (keyInput) {

        keyInput.onblur = async () => {

            const { data: { session } } =
                await supabase.auth.getSession();

            if (
                session &&
                keyInput.value
            ) {

                await supabase.auth.updateUser({

                    data: {
                        gemini_api_key:
                            keyInput.value.trim()
                    }
                });
            }
        };
    }

    if (modelSelect) {

        modelSelect.onchange = async () => {

            const { data: { session } } =
                await supabase.auth.getSession();

            if (session) {

                await supabase.auth.updateUser({

                    data: {
                        preferred_model:
                            modelSelect.value
                    }
                });
            }
        };
    }

    // ========================================
    // AUTH STATE
    // ========================================

    supabase.auth.onAuthStateChange((_, session) => {

        if (session) {
            closeAuthModal();

            if (authBtn) {
                const displayName = session.user.user_metadata?.full_name || session.user.email || 'Account';
                const label = authBtn.querySelector('span');
                if (label) label.textContent = displayName.length > 20 ? `${displayName.slice(0, 17)}...` : displayName;
                authBtn.setAttribute('aria-label', `Open account for ${displayName}`);
                authBtn.title = 'Manage account';
            }

            if (keyInput) {

                keyInput.value =
                    session.user.user_metadata?.gemini_api_key || "";
            }

            if (modelSelect) {

                modelSelect.value =
                    session.user.user_metadata?.preferred_model ||
                    "gemini-3.8-flash";
            }

            fetchItems();

        } else {

            if (authBtn) {
                const label = authBtn.querySelector('span');
                if (label) label.textContent = 'Connect';
                authBtn.setAttribute('aria-label', 'Connect your account');
                authBtn.title = 'Connect your account';
            }
            closeAccountModal();
            fetchItems();

        }
    });

    // ========================================
    // CATEGORY BUTTONS
    // ========================================

    const catButtons =
        document.querySelectorAll('.cat-opt');

    catButtons.forEach(btn => {

        btn.onclick = () => {

            catButtons.forEach(
                b => {
                    b.classList.remove('active');
                    b.setAttribute('aria-pressed', 'false');
                }
            );

            btn.classList.add('active');
            btn.setAttribute('aria-pressed', 'true');

            selectedCategory =
                btn.dataset.val;

            selectedSubCategory =
                btn.dataset.sub || null;
        };
    });

    // ========================================
    // SORT BUTTONS
    // ========================================

    const sortButtons =
        document.querySelectorAll('.sort-opt');

    sortButtons.forEach(btn => {

        btn.onclick = () => {

            sortButtons.forEach(
                b => b.classList.remove('active')
            );

            btn.classList.add('active');

            currentSortClass =
                btn.dataset.sort;

            fetchItems();
        };
    });

    const searchInput = document.getElementById('item-search-input');
    const searchButton = document.getElementById('search-items-btn');

    const applySearch = () => {
        searchQuery = searchInput?.value.trim() || '';
        fetchItems();
    };

    searchInput?.addEventListener('input', applySearch);
    searchInput?.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
            event.preventDefault();
            applySearch();
        }
    });
    searchButton?.addEventListener('click', applySearch);

    const selectionToggleButton = document.getElementById('toggle-selection-btn');
    const clearSelectionButton = document.getElementById('clear-selection-btn');
    const saveSelectionButton = document.getElementById('save-selection-btn');

    selectionToggleButton?.addEventListener('click', () => {
        wardrobeSelectionMode = !wardrobeSelectionMode;
        updateWardrobeSelectionUI();
    });

    clearSelectionButton?.addEventListener('click', () => {
        selectedWardrobeItems.clear();
        outfitCanvasOrder = [];
        pinnedAnchorItemId = null;
        wardrobeSelectionMode = false;
        fetchItems();
    });

    document.getElementById('complete-canvas-look')?.addEventListener('click', () => {
        const selectedIds = [
            ...outfitCanvasOrder.filter(id => selectedWardrobeItems.has(id)),
            ...[...selectedWardrobeItems].filter(id => !outfitCanvasOrder.includes(id))
        ];
        const selectedItems = selectedIds
            .map(id => wardrobeItems.find(item => String(item.id) === id))
            .filter(Boolean);
        if (!selectedItems.length) return;

        pendingCanvasRequest = {
            itemIds: selectedItems.map(item => String(item.id)),
            anchorId: pinnedAnchorItemId
        };
        promptTypeSelect.value = 'outfit';
        promptTypeSelect.dispatchEvent(new Event('change'));
        const anchor = selectedItems.find(item => String(item.id) === pinnedAnchorItemId);
        promptInput.value = anchor
            ? `Complete a head-to-toe outfit using my selected pieces, with ${anchor.name} as the anchor.`
            : 'Complete a head-to-toe outfit using all my selected pieces.';
        askBtn.click();
    });

    saveSelectionButton?.addEventListener('click', async () => {
        if (selectedWardrobeItems.size === 0) return;

        try {
            const { data: { session }, error: sessionError } = await supabase.auth.getSession();
            if (sessionError) throw sessionError;
            if (!session) {
                alert("Connect your account to save favorite outfits.");
                return;
            }

            const title = window.prompt('Name this outfit', 'My outfit')?.trim();
            if (!title) {
                if (title === '') alert("Outfit name cannot be empty.");
                return;
            }

            const orderedSelection = [
                ...outfitCanvasOrder,
                ...[...selectedWardrobeItems].filter(id => !outfitCanvasOrder.includes(id))
            ];
            const outfitItems = orderedSelection
                .filter(id => selectedWardrobeItems.has(id))
                .map(id => wardrobeItems.find(item => String(item.id) === id))
                .filter(Boolean)
                .map(({ id, name, image_url, tags }) => ({ id, name, image_url, tags }));
            if (!outfitItems.length) {
                alert("Select at least one wardrobe item to save.");
                return;
            }

            saveSelectionButton.disabled = true;
            saveSelectionButton.innerText = 'SAVING...';
            const { error } = await supabase.from('favorite_outfits').insert([{
                user_id: session.user.id,
                title: title.length > 60 ? `${title.slice(0, 60)}...` : title,
                items: outfitItems
            }]);
            if (error) throw error;

            selectedWardrobeItems.clear();
            outfitCanvasOrder = [];
            pinnedAnchorItemId = null;
            wardrobeSelectionMode = false;
            updateWardrobeSelectionUI();
            alert("Outfit saved to favorites.");
        } catch (err) {
            console.error(err);
            alert("Outfit save failed: " + err.message);
        } finally {
            saveSelectionButton.disabled = selectedWardrobeItems.size === 0;
            saveSelectionButton.innerHTML = '<i class="fa-regular fa-bookmark mr-2"></i>Save as outfit';
        }
    });

    // ========================================
    // FILE INPUT
    // ========================================

    const fileInput =
        document.getElementById('file-input');

    const updatePhotoPreview = () => {
        const hasPhoto = Boolean(currentImageData);
        previewImg?.classList.toggle('hidden', !hasPhoto);
        dropText?.classList.toggle('hidden', hasPhoto);
        photoActions?.classList.toggle('hidden', !hasPhoto);
        photoActions?.classList.toggle('flex', hasPhoto);
        dropZone?.classList.toggle('has-photo', hasPhoto);
    };

    const handleImageFile = async file => {
        if (!file) return;
        const autoTagStatus = document.getElementById('auto-tag-status');
        if (!file.type.startsWith('image/')) {
            entryStatus.textContent = 'Choose an image file to add a photo.';
            entryStatus.classList.remove('hidden');
            if (fileInput) fileInput.value = '';
            return;
        }
        if (file.size > 15 * 1024 * 1024) {
            entryStatus.textContent = 'That photo is over 15 MB. Choose a smaller image.';
            entryStatus.classList.remove('hidden');
            if (fileInput) fileInput.value = '';
            return;
        }

        currentImageData = null;
        saveBtn.disabled = true;
        entryStatus.textContent = 'Preparing photo…';
        entryStatus.classList.remove('hidden');
        autoTagStatus?.classList.add('hidden');
        if (autoTagStatus) autoTagStatus.textContent = '';
        try {
            const compressedDataUrl = await compressImage(file, 900, 0.75);
            currentImageData = compressedDataUrl;
            if (previewImg) {
                previewImg.src = compressedDataUrl;
                previewImg.alt = `Selected photo: ${file.name}`;
            }
            updatePhotoPreview();
            entryStatus.textContent = 'Photo ready.';
            if (autoTagToggle?.checked) {
                if (autoTagStatus) {
                    autoTagStatus.textContent = 'Identifying item details…';
                    autoTagStatus.classList.remove('hidden');
                }
                try {
                    const mimeType = compressedDataUrl.match(/^data:([^;]+)/)?.[1] || 'image/png';
                    const guess = await callGeminiAPI(
                        compressedDataUrl.split(',')[1],
                        mimeType,
                        'Identify this clothing or style item. Return ONLY valid JSON: {"name":"string","brand":"string","category":"Watch|Fragrance|Shoes|Other","subcategory":"Top|Bottom|null"}'
                    );
                    if (!guess || typeof guess !== 'object' || typeof guess.name !== 'string' || !guess.name.trim()) {
                        throw new Error('AI did not return usable item details.');
                    }
                    const matchingButton = Array.from(catButtons).find(button =>
                        button.dataset.val === guess.category
                        && (button.dataset.sub || null) === (guess.subcategory || null)
                    );
                    if (!matchingButton) throw new Error('AI returned an unsupported item category.');
                    nameInput.value = guess.name.trim();
                    if (brandInput && typeof guess.brand === 'string') brandInput.value = guess.brand.trim();
                    matchingButton.click();
                    autoTagStatus.textContent = 'Details filled in. Check them before saving.';
                } catch (error) {
                    console.error('Automatic item tagging failed:', error);
                    autoTagStatus.textContent = `Photo added. Auto-tagging didn’t work: ${error.message}`;
                    autoTagStatus.classList.remove('hidden');
                }
            }
        } catch (error) {
            currentImageData = null;
            updatePhotoPreview();
            entryStatus.textContent = error.message;
            if (fileInput) fileInput.value = '';
        } finally {
            saveBtn.disabled = false;
        }
    };

    chooseImageButton?.addEventListener('click', () => fileInput?.click());
    changeImageButton?.addEventListener('click', () => fileInput?.click());
    removeImageButton?.addEventListener('click', () => {
        currentImageData = null;
        if (fileInput) fileInput.value = '';
        updatePhotoPreview();
        entryStatus.textContent = 'Photo removed. You can still add this item without one.';
        entryStatus.classList.remove('hidden');
        document.getElementById('auto-tag-status')?.classList.add('hidden');
    });

    fileInput?.addEventListener('change', async event => {
        await handleImageFile(event.target.files[0]);
    });
    dropZone?.addEventListener('dragover', event => {
        event.preventDefault();
        dropZone.classList.add('is-dragging');
    });
    dropZone?.addEventListener('dragleave', event => {
        if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove('is-dragging');
    });
    dropZone?.addEventListener('drop', async event => {
        event.preventDefault();
        dropZone.classList.remove('is-dragging');
        await handleImageFile(event.dataTransfer.files[0]);
    });

    // ========================================
    // SAVE ITEM
    // ========================================

    if (saveBtn) {

        saveBtn.onclick = async () => {
            const name = nameInput?.value.trim() || '';
            if (!name) {
                entryStatus.textContent = 'Add an item name to continue.';
                entryStatus.classList.remove('hidden');
                nameInput?.focus();
                return;
            }

            saveBtn.disabled = true;
            saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-2" aria-hidden="true"></i>Adding item…';
            entryStatus.classList.add('hidden');
            try {
                const userId = await getCurrentUserId();
                if (!userId) {
                    entryStatus.textContent = 'Connect your account to add items to your wardrobe.';
                    entryStatus.classList.remove('hidden');
                    document.getElementById('auth-btn')?.click();
                    return;
                }

                const imageUrl = currentImageData
                    ? await uploadImageToStorage(currentImageData)
                    : new URL('./IconTransparent.png', import.meta.url).href;
                const { error } = await supabase.from('items').insert([{
                    user_id: userId,
                    name,
                    image_url: imageUrl,
                    tags: {
                        brand: brandInput?.value.trim() || '',
                        category: selectedCategory,
                        subcategory: selectedSubCategory,
                        layerable: selectedSubCategory === 'Top'
                    }
                }]);
                if (error) throw error;

                currentImageData = null;
                if (fileInput) fileInput.value = '';
                if (previewImg) previewImg.removeAttribute('src');
                updatePhotoPreview();
                nameInput.value = '';
                if (brandInput) brandInput.value = '';
                catButtons[0]?.click();
                document.getElementById('auto-tag-status')?.classList.add('hidden');
                entryStatus.textContent = `${name} added to your wardrobe.`;
                entryStatus.classList.remove('hidden');
                await fetchItems();
                nameInput?.focus();
            } catch (error) {
                console.error('Unable to add wardrobe item:', error);
                entryStatus.textContent = `Could not add item: ${error.message}`;
                entryStatus.classList.remove('hidden');
            } finally {
                saveBtn.disabled = false;
                saveBtn.innerHTML = '<i class="fa-solid fa-plus mr-2" aria-hidden="true"></i>Add to wardrobe';
            }
        };
    }

    [nameInput, brandInput].forEach(input => {
        input?.addEventListener('keydown', event => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            saveBtn?.click();
        });
    });

    // ========================================
    // AI CONSULT
    // ========================================

    if (askBtn) {

        askBtn.onclick = async () => {

            const promptEl =
                document.getElementById('occasion-input');

            const userPrompt =
                (promptEl.value || "").trim();

            if (!userPrompt) {

                alert(
                    "Please enter a question for the consultant."
                );

                return;
            }

            const canvasRequest = pendingCanvasRequest;
            pendingCanvasRequest = null;

            askBtn.innerText =
                "CONSULTING...";

            askBtn.disabled = true;
            promptTypeSelect.disabled = true;
            if (formalitySlider) formalitySlider.disabled = true;
            latestSuggestion = null;
            saveOutfitBtn?.classList.add('hidden');

            try {

                const promptType = promptTypeSelect.value;
                const promptMode = promptModes[promptType] || promptModes.outfit;
                const formality = formalityLevels[Number(formalitySlider.value)];
                const formalityGuidance = {
                    Casual: 'Use relaxed everyday pieces and casual footwear; do not recommend tailoring, dress shoes, or occasionwear.',
                    Relaxed: 'Keep the whole look informal and easy; avoid business tailoring and formal footwear.',
                    'Elevated casual': 'Choose refined everyday pieces and thoughtful finishing details, keeping the outfit relaxed and short of smart casual.',
                    'Smart casual': 'Build a deliberately balanced look: polished but not business-formal, relaxed but not sloppy.',
                    Business: 'Use polished, structured separates and refined footwear; avoid casual basics and black-tie/occasionwear.',
                    Formal: 'Use the most elevated formal pieces and footwear available in the archive; do not downgrade the look to smart casual or business.'
                };
                const formalityInstruction = promptType === 'outfit'
                    ? `\nNON-NEGOTIABLE OUTFIT FORMALITY: ${formality.toUpperCase()} (selected on the formality control). This setting is the user's explicit instruction and takes priority over any conflicting or implied formality in the free-text request or occasion. ${formalityGuidance[formality]} Keep every recommended piece, footwear choice, and styling detail consistent with ${formality.toLowerCase()} formality. Do not offer a different formality as an alternative and do not silently compromise. If the archive lacks enough appropriate pieces, say clearly that it cannot satisfy the selected level and identify only the closest available archive look; do not describe that look as meeting the requirement. Before responding, check the formality of the complete proposed outfit against this exact level and rewrite it if any piece or styling choice pulls it away from the target. A mandatory event dress code does not change the selected target: briefly flag any conflict, but still honor the selected formality as far as the archive allows.\n`
                    : '';

                const userId = await getCurrentUserId();
                const { data: items, error: dbError } = userId
                    ? await supabase
                        .from('items')
                        .select('id,name,image_url,tags')
                        .eq('user_id', userId)
                    : { data: [], error: null };

                if (dbError) {
                    throw dbError;
                }
                if (await getCurrentUserId() !== userId) {
                    throw new Error('Your account changed during the consultation. Please try again.');
                }

                nextItemReference = 1;
                consultationItems = (items || []).map(item => ({
                    ...item,
                    reference: nextItemReference++
                }));

                const canvasItems = canvasRequest
                    ? canvasRequest.itemIds
                        .map(id => consultationItems.find(item => String(item.id) === id))
                        .filter(Boolean)
                    : [];
                if (canvasRequest && canvasItems.length !== canvasRequest.itemIds.length) {
                    throw new Error('One or more canvas pieces are no longer in your wardrobe. Refresh your wardrobe and try again.');
                }
                const canvasAnchor = canvasRequest?.anchorId
                    ? canvasItems.find(item => String(item.id) === canvasRequest.anchorId)
                    : null;
                if (canvasRequest?.anchorId && !canvasAnchor) {
                    throw new Error('The pinned anchor piece is no longer available. Choose another anchor and try again.');
                }
                const canvasInstruction = canvasRequest
                    ? `\nVISUAL OUTFIT CANVAS:\nThe selected pieces appear left to right in the user's canvas; this visual order is not a required layering sequence. Complete the outfit around these pieces and include every one; do not replace them with alternatives. If two selected pieces are physically incompatible or conflict with the requested occasion, explain that clearly instead of silently omitting either piece.\n${canvasItems.map(item => `- [${item.reference}] ${item.name}`).join('\n')}\n${canvasAnchor ? `PINNED ANCHOR: [${canvasAnchor.reference}] ${canvasAnchor.name} is the fixed focal piece. Build the outfit around it; do not substitute another anchor.` : 'No piece is pinned; balance the selected pieces together.'}\n`
                    : '';

                const wardrobeContext =
                    consultationItems.length > 0

                    ? consultationItems.map(i => {
                        const stylingTags = Object.fromEntries(
                            Object.entries(i.tags || {}).filter(([key]) => key !== 'layerable')
                        );
                        return `- [${i.reference}] ${i.name} (${i.tags?.brand || 'Independent'}, ${i.tags?.category || 'Item'}; item details: ${JSON.stringify(stylingTags)})`;
                    }).join('\n')

                    : "The user's archive is currently empty.";

                const finalPrompt = `
You are Curato, an elite personal fashion archivist and stylist.

Your tone is:
- refined
- cinematic
- minimal
- confident
- emotionally intelligent
- never cringe
- never overly verbose

Use the user's archive as the source of truth for owned items.

Use archive items accurately; never invent an item or details that are not present in the archive. When naming an archived item, use its exact name and include its wardrobe reference using an item tag. If an item has multiple parts, they do not necessarily need to be worn together. If an item has a detachable part (such as a pendant, strap, lining, hood, or charm), explain both attached and detached styling when relevant.

SELECTED CONSULTATION TYPE: ${promptType.toUpperCase()}
${promptMode.instruction}
${formalityInstruction}
${canvasInstruction}

WARDROBE:

${wardrobeContext}

USER REQUEST:

"${userPrompt}"

OUTPUT CONTRACT — FOLLOW EXACTLY:
1. Return only the tags described here, with no preamble, wrapper, or markdown code fence.
2. Use <header>...</header> for a section heading, <text>...</text> for user-facing prose or markdown, and <item>...</item> for a wardrobe reference number.
3. Tags must be properly closed and have no attributes or nested tags. Text contents may use simple markdown and line breaks.
4. Use one or more header/text sections in a natural reading order. Keep headings concise and match the selected consultation type.
5. After the user-facing sections, add one <item>NUMBER</item> tag for each archived item named or recommended. NUMBER must exactly match that item's bracketed reference in WARDROBE. Never add a tag for an item not mentioned.
6. Do not include reference numbers in header or text contents. If no archived items are relevant, omit item tags.
7. Make the selected consultation type visibly shape the answer: outfit = one complete look; item = advice anchored on the requested piece; wardrobe = direct archive-based answer; packing = a grouped packing list; general = a direct style answer. Do not substitute one format for another just because the request mentions clothes. For outfit consultations, the NON-NEGOTIABLE OUTFIT FORMALITY setting outranks conflicting user-request wording and inferred occasion styling; explicitly flag archive or dress-code conflicts rather than changing the target.
8. Keep advice elegant and practical, and do not use emojis.

Example format only:
<header>The Look</header>
<text>Wear the archived navy jacket with the clean white shirt for a balanced, versatile combination.</text>
<item>2</item>

FINAL CHECK BEFORE ANSWERING:
- Every tag is properly closed and contains only its intended value.
- Each archive item mentioned in the text has exactly one matching item tag.
- No wardrobe reference numbers appear in user-facing text.
- For outfit consultations, the complete recommendation matches the selected formality level; if not, rewrite it before returning.
`;

                const taggedResult =
                    await callGeminiAPI(
                        null,
                        null,
                        finalPrompt,
                        'text'
                    );
                const result = decodeConsultationTags(taggedResult);
                const references = result?.item_references;
                const uniqueReferences = Array.isArray(references)
                    ? new Set(references)
                    : new Set();
                const validReferences = Array.isArray(references)
                    && references.every(reference =>
                        Number.isInteger(reference)
                        && consultationItems.some(item => item.reference === reference)
                    );
                if (
                    !result?.response
                    || !Array.isArray(references)
                    || uniqueReferences.size !== references.length
                    || !validReferences
                ) {
                    throw new Error("Consultant returned an invalid response format.");
                }

                if (suggestionBox) {

                    suggestionBox.innerHTML =
                        renderAIResponse(result.response, result.item_references);

                    suggestionBox.querySelectorAll('.ai-vibe-row, .ai-vibe-pill').forEach(element => {
                        element.remove();
                    });
                    suggestionBox.onclick = event => {
                        const card = event.target.closest('[data-consultation-reference]');
                        if (!card || !suggestionBox.contains(card)) return;
                        const reference = Number(card.dataset.consultationReference);
                        const item = consultationItems.find(entry => entry.reference === reference);
                        openConsultationItemInspector(item);
                    };
                    suggestionBox.onkeydown = event => {
                        const card = event.target.closest('[data-consultation-reference]');
                        if (!card || (event.key !== 'Enter' && event.key !== ' ')) return;
                        event.preventDefault();
                        const reference = Number(card.dataset.consultationReference);
                        const item = consultationItems.find(entry => entry.reference === reference);
                        openConsultationItemInspector(item);
                    };

                    suggestionBox.classList.remove('hidden');

                    suggestionBox.scrollIntoView({
                        behavior: 'smooth'
                    });
                }
                latestSuggestion = result;
                if (
                    (promptType === 'outfit' || promptType === 'item')
                    && references.length > 0
                ) {
                    saveOutfitBtn?.classList.remove('hidden');
                } else {
                    saveOutfitBtn?.classList.add('hidden');
                }

            } catch (err) {

                console.error(
                    "Consultant Error:",
                    err
                );

                alert(
                    "Consultation failed: "
                    + err.message
                );

            } finally {

                askBtn.innerText =
                    "CONSULT ARCHIVE";

                askBtn.disabled = false;
                promptTypeSelect.disabled = false;
                if (formalitySlider) {
                    formalitySlider.disabled = promptTypeSelect.value !== 'outfit';
                }
            }
        };
    }
});
