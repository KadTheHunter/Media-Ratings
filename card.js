/**
 * @typedef {Object} MediaItem
 * @property {string} [title]
 * @property {string} [rating]
 * @property {string} [review]
 * @property {string} [poster]
 * @property {string} [tier]
 * @property {boolean} [count]
 * @property {number} [weight]
 * @property {string} [watched]
 * @property {string} [hint]
 * @property {string} [artist]
 * @property {string} [series]
 * @property {number} [series_order]
 * @property {number} [tags]
 */

/**
 * Converts a YYYY-MM-DD string into a localized date string.
 * @param {string} dateStr - The date string to format (e.g., "2023-10-25")
 * @returns {string} The formatted date (e.g., "Oct 25, 2023")
 */
function formatDate(dateStr) {
    if (!dateStr) return '';

    const [year, month, day] = dateStr.split('-').map(Number);

    const date = new Date(year, month - 1, day);

    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

/**
 * Creates a DOM element for a media card.
 * @param {MediaItem} item - The media data object
 * @param {number} [index=0] - The global index of the card (used for eager/lazy loading)
 * @param {number} [eagerThreshold=8] - Number of cards to load eagerly
 * @returns {HTMLElement} The constructed article element
 */
function createCard(item, index = 0, eagerThreshold = 8) {
    const card = document.createElement('article');

    const isMusic = window.currentCategory === 'music';
    const isBooks = window.currentCategory === 'books';
    const isGames = window.currentCategory === 'videogames';
    if (isMusic) {
        card.className = 'card music';
    } else if (isBooks) {
        card.className = 'card books';
    } else if (isGames) {
        card.className = 'card games';
    } else {
        card.className = 'card';
    }

    let metadataHTML = '';
    if (isMusic && item.artist) {
        metadataHTML = `<p class="card-date">Artist: ${item.artist}</p>`;
    } else if (isBooks && item.series) {
        metadataHTML = `<p class="card-date">${item.series} #${item.series_order}</p>`;
    } else if (isGames && item.tags) {
        metadataHTML = `<p class="card-date">${item.tags.join(', ')}</p>`;
    } else if (!isMusic && !isBooks && !isGames && item.watched) {
        metadataHTML = `<p class="card-date">Finished Watching:<br>${formatDate(item.watched)}</p>`;
    }

    const loadingAttr = index < eagerThreshold ? 'eager' : 'lazy';
    const imgWidth = 200;
    const imgHeight = isMusic ? 200 : 300;
    const titleAttr = item.hint ? `title="${item.hint}"` : '';

    // Safely extract the number (works for "9.3", "9.3/10", or "☆☆☆☆☆ (9.3/10)")
    const ratingMatch = item.rating.match(/(\d+(\.\d+)?)/);
    const ratingNumber = ratingMatch ? parseFloat(ratingMatch[1]) : 0;
    const percentage = (ratingNumber / 10) * 100;

    card.innerHTML = `
        <div class="poster-container">
            <img src="${item.poster}" 
                 loading="${loadingAttr}" 
                 width="${imgWidth}" 
                 height="${imgHeight}"
                 alt="${item.title} Poster"
                 ${titleAttr}>
        </div>
        <div class="card-content">
            <h3 class="card-title">${item.title}</h3>
            <div class="card-rating">
                <span class="star-rating" style="--rating: ${percentage}%">★★★★★</span> (${ratingNumber}/10)
            </div>
            ${metadataHTML}
        </div>
    `;

    card.setAttribute('tabindex', '0');
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `View review for ${item.title}`);
    card.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault(); // Prevents page scroll when pressing Space
            openModal(item);
        }
    };

    card.onclick = () => openModal(item);
    return card;
}

// ==================== SORTING LOGIC ====================

/**
 * Extracts the numerical score from a rating string.
 * @param {string} ratingStr - The rating string (e.g., "☆☆☆☆☆ (9/10)")
 * @returns {number} The numerical score (e.g., 9)
 */
function extractRatingScore(ratingStr) {
    const match = ratingStr.match(/(\d+(\.\d+)?)/);
    return match ? parseFloat(match[1]) : 0;
}

/**
 * Sorts the category data by Rating (desc), Weight (asc), and Watch Date (desc).
 * @param {MediaItem[]} data - The array of media items
 * @returns {MediaItem[]} A new, sorted array of media items
 */
function sortCategoryData(data) {
    return [...data].sort((a, b) => {
        // Highest rating first
        const scoreA = extractRatingScore(a.rating);
        const scoreB = extractRatingScore(b.rating);
        if (scoreA !== scoreB) return scoreB - scoreA;

        // Then lowest weight
        const weightA = a.weight ?? 9999;
        const weightB = b.weight ?? 9999;
        if (weightA !== weightB) return weightA - weightB;

        // Then newest watch date
        const dateA = a.watched ? new Date(a.watched) : new Date(0);
        const dateB = b.watched ? new Date(b.watched) : new Date(0);
        return dateB - dateA;   // newest on top
    });
}

// ==================== COLLAPSIBLE TIERS ====================

/**
 * Initializes click listeners for all tier headers to toggle their grid visibility.
 * @returns {void}
 */
function setupCollapsibleTiers() {
    const tierHeaders = document.querySelectorAll('.tier-header');

    const savedState = JSON.parse(localStorage.getItem('tierCollapseState') || '{}');

    tierHeaders.forEach(header => {
        header.setAttribute('tabindex', '0');
        header.setAttribute('role', 'button');
        header.onkeydown = function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                this.click();
            }
        };

        const gridId = header.id.replace('-header', '');
        const grid = document.getElementById(gridId);

        if (savedState[gridId] === true && grid) {
            grid.classList.add('collapsed');
            header.classList.add('collapsed');
            grid.style.display = 'none';
        }

        header.addEventListener('click', function(e) {
            if (e.target.closest('a, button')) return;
            if (!grid) return;

            const isCollapsed = grid.classList.contains('collapsed');

            if (isCollapsed) {
                grid.classList.remove('collapsed');
                header.classList.remove('collapsed');
                setTimeout(() => { grid.style.display = 'grid'; }, 10);
                savedState[gridId] = false;
            } else {
                grid.classList.add('collapsed');
                header.classList.add('collapsed');
                setTimeout(() => {
                    if (grid.classList.contains('collapsed')) grid.style.display = 'none';
                }, 300);
                savedState[gridId] = true;
            }

            localStorage.setItem('tierCollapseState', JSON.stringify(savedState));
        });
    });
}

/**
 * Calculates and renders the distribution progress bar for each tier.
 * @returns {void}
 */
function renderTierDistribution() {
    if (!window.categoryData) return;

    const rankedItems = window.categoryData.filter(item => item.tier !== 'unranked');
    const totalRanked = rankedItems.length;

    if (totalRanked === 0) return;

    const tiers = ['s', 'a', 'b', 'c', 'd'];

    tiers.forEach(tier => {
        const tierGrid = document.getElementById(`${tier}-tier`);
        if (!tierGrid) return;

        const itemsInTier = tierGrid.querySelectorAll('.card').length;

        if (itemsInTier > 0) {
            const percentage = ((itemsInTier / totalRanked) * 100).toFixed(1);

            const distBar = document.createElement('div');
            distBar.className = `tier-distribution tier-dist-${tier}`;

            distBar.style.setProperty('--fill-width', `${percentage}%`);

            const fill = document.createElement('div');
            fill.className = 'tier-distribution-fill';
            distBar.appendChild(fill);

            tierGrid.insertAdjacentElement('beforebegin', distBar);

            const header = distBar.previousElementSibling;
            if (header && header.classList.contains('tier-header')) {
                header.title = `${percentage}% of ranked library`;

                const syncWidth = () => {
                    distBar.style.width = `${header.offsetWidth}px`;
                };

                syncWidth();

                window.addEventListener('resize', syncWidth);
            }
        }
    });
}

// ==================== SEARCH BAR ====================

/**
 * Initializes the search input listener to filter cards and auto-expand unranked tiers.
 * @returns {void}
 */
function setupSearch() {
    const searchInput = document.getElementById('searchInput');
    if (!searchInput) return;

    const tierGrids = document.querySelectorAll('.grid');
    const preSearchState = new Map();
    let isSearching = false;

    const urlParams = new URLSearchParams(window.location.search);
    const searchQuery = urlParams.get('search');
    if (searchQuery) {
        searchInput.value = searchQuery;
    }

    function performSearch(searchTerm) {
        let totalVisible = 0;

        const url = new URL(window.location);
        if (searchTerm) {
            url.searchParams.set('search', searchTerm);
        } else {
            url.searchParams.delete('search');
        }
        window.history.replaceState({}, '', url);

        const rMatch = searchTerm.match(/(?:^|\s)r:(.*?)(?=\s+[rm]:|$)/);
        const mMatch = searchTerm.match(/(?:^|\s)m:(.*?)(?=\s+[rm]:|$)/);

        let plainTerm = searchTerm
            .replace(/(?:^|\s)r:.*?(?=\s+[rm]:|$)/g, ' ')
            .replace(/(?:^|\s)m:.*?(?=\s+[rm]:|$)/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

        tierGrids.forEach(grid => {
            const cards = grid.querySelectorAll('.card');
            let gridHasVisibleCard = false;

            cards.forEach(card => {
                const title = card.querySelector('.card-title').textContent.toLowerCase();
                const itemData = window.categoryData.find(item => item.title.toLowerCase() === title);
                const review = itemData ? itemData.review.toLowerCase() : '';

                const hasR = rMatch !== null;
                const hasM = mMatch !== null;
                const hasPlain = plainTerm !== '';

                let matches;

                if (!hasR && !hasM && !hasPlain) {
                    matches = true;
                } else {
                    let rMatches = true;
                    let mMatches = true;
                    let plainMatches = true;

                    if (hasR) {
                        const rTerm = rMatch[1].trim().replace(/^["']|["']$/g, '').toLowerCase();
                        rMatches = review.includes(rTerm);
                    }

                    if (hasM) {
                        const mTerm = mMatch[1].trim().replace(/^["']|["']$/g, '').toLowerCase();
                        mMatches = checkMetadataMatch(itemData, mTerm);
                    }

                    if (hasPlain) {
                        plainMatches = title.includes(plainTerm.toLowerCase());
                    }

                    matches = rMatches && mMatches && plainMatches;
                }

                card.style.display = matches ? '' : 'none';
                if (matches) {
                    totalVisible++;
                    gridHasVisibleCard = true;
                }
            });

            const header = document.getElementById(grid.id + '-header');

            if (searchTerm !== '') {
                if (gridHasVisibleCard && grid.classList.contains('collapsed')) {
                    grid.classList.remove('collapsed');
                    grid.style.display = 'grid';
                    if (header) header.classList.remove('collapsed');
                }
            } else {
                const wasCollapsed = preSearchState.get(grid.id);

                if (wasCollapsed && !grid.classList.contains('collapsed')) {
                    grid.classList.add('collapsed');
                    if (header) header.classList.add('collapsed');
                    setTimeout(() => {
                        if (grid.classList.contains('collapsed')) grid.style.display = 'none';
                    }, 300);
                } else if (!wasCollapsed && grid.classList.contains('collapsed')) {
                    grid.classList.remove('collapsed');
                    grid.style.display = 'grid';
                    if (header) header.classList.remove('collapsed');
                }
            }
        });

        const totalCount = document.getElementById('total-count');
        if (totalCount) {
            totalCount.textContent = searchTerm === '' ? window.categoryData.length : totalVisible;
        }
    }

    function checkMetadataMatch(itemData, searchTerm) {
        if (!itemData) return false;

        const term = searchTerm.toLowerCase();

        if (itemData.watched) {
            const [year, month, day] = itemData.watched.split('-').map(Number);
            const dateObj = new Date(year, month - 1, day);
            const searchTargets = [
                itemData.watched,
                itemData.watched.replace(/-/g, ''),
                formatDate(itemData.watched),
                dateObj.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
                dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
                dateObj.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' }),
                String(month),
                String(day),
                String(year),
            ];
            if (searchTargets.some(target => target.toLowerCase().includes(term))) return true;
        }

        if (itemData.artist) {
            if (itemData.artist.toLowerCase().includes(term)) return true;
        }

        if (itemData.series) {
            if (itemData.series.toLowerCase().includes(term)) return true;
        }

        if (itemData.tags) {
            if (itemData.tags.some(tag => tag.toLowerCase().includes(term))) return true;
        }

        return false;
    }

    searchInput.addEventListener('input', (e) => {
        const searchTerm = e.target.value.toLowerCase().trim();

        if (searchTerm !== '' && !isSearching) {
            tierGrids.forEach(grid => {
                preSearchState.set(grid.id, grid.classList.contains('collapsed'));
            });
            isSearching = true;
        }

        if (searchTerm === '') {
            isSearching = false;
        }

        performSearch(searchTerm);
    });

    if (searchQuery) {
        performSearch(searchQuery.toLowerCase().trim());
    }
}

/**
 * Checks URL for item parameter and scrolls to/highlights that card
 * @return {void}
 */
function highlightItemFromURL() {
    const urlParams = new URLSearchParams(window.location.search);
    const itemTitle = urlParams.get('item');

    if (!itemTitle) return;

    const decodedTitle = decodeURIComponent(itemTitle).toLowerCase();

    let matchedItem = window.categoryData.find(item =>
        item.title.toLowerCase() === decodedTitle
    );

    if (!matchedItem) {
        matchedItem = window.categoryData.find(item =>
            item.title.toLowerCase().includes(decodedTitle)
        );
    }

    if (matchedItem) {
        openModal(matchedItem);
    }
}

// ==================== POPULATE CARDS ====================

/**
 * Calculates how many cards are currently visible in the viewport.
 * @returns {number} The estimated number of visible cards
 */
function getVisibleCardCount() {
    const grid = document.querySelector('.grid');
    if (!grid) return 8;

    const gridStyle = getComputedStyle(grid);
    const columns = gridStyle.gridTemplateColumns.split(' ').length;
    const viewportHeight = window.innerHeight;
    const gridTop = grid.getBoundingClientRect().top;
    const availableHeight = viewportHeight - gridTop;

    const cardHeight = 300;
    const visibleRows = Math.ceil(availableHeight / cardHeight);

    return columns * visibleRows;
}

/**
 * Loads data, sorts it, and populates the DOM with cards.
 * @returns {void}
 */
function populateCards() {
    if (!window.categoryData) {
        console.error('Failed to load category data. Check that data.yml exists and is valid.');
        return;
    }

    const totalCount = document.getElementById('total-count');
    const libraryCount = document.getElementById('library-count');
    const categoryDateEl = document.getElementById('category-date');
    if (categoryDateEl && window.categoryDate) {
        categoryDateEl.textContent = formatDate(window.categoryDate);
    } else if (categoryDateEl) {
        categoryDateEl.textContent = 'Unknown';
    }

    if (totalCount) {
        const ratedItems = window.categoryData.filter(item => item.tier !== 'unranked');
        totalCount.textContent = ratedItems.length;
    }

    if (libraryCount) {
        const libraryItems = window.categoryData.filter(item => item.count !== false);
        libraryCount.textContent = libraryItems.length;
    }

    const sortedData = sortCategoryData(window.categoryData);
    const eagerLoadCount = getVisibleCardCount();

    let globalIndex = 0;
    sortedData.forEach(item => {
        const tierGrid = document.getElementById(`${item.tier}-tier`);
        if (tierGrid) {
            tierGrid.appendChild(createCard(item, globalIndex, eagerLoadCount));
            globalIndex++;
        }
    });

    setupCollapsibleTiers();
    setupSearch();
    highlightItemFromURL();
    renderTierDistribution();
}



const surpriseBtn = document.getElementById('surpriseBtn');
if (surpriseBtn) {
    surpriseBtn.addEventListener('click', () => {
        if (!window.categoryData) return;

        const goodItems = window.categoryData.filter(item =>
            ['s', 'a', 'b'].includes(item.tier?.toLowerCase())
        );

        if (goodItems.length === 0) return;

        const randomItem = goodItems[Math.floor(Math.random() * goodItems.length)];
        openModal(randomItem);
    });
}



// ==================== MODAL ====================
const modal = document.getElementById('reviewModal');
const originalDocumentTitle = document.title;
const closeBtn = document.querySelector('.close');

/**
 * Opens the review modal and populates it with data.
 * @param {Object} item - The media data object
 * @returns {void}
 */
function openModal(item) {
    const modal = document.getElementById('reviewModal');
    const modalTitle = document.getElementById('modalTitle');
    const modalReview = document.getElementById('modalReview');

    modalTitle.textContent = item.title + ' Review';
    modalReview.innerHTML = item.review.replace(/\n/g, '<br>');

    const modalSeries = document.getElementById('modalSeries');
    if (modalSeries) {
        if (item.series) {
            const orderText = item.series_order ? ` (#${item.series_order})` : '';
            const safeSeries = item.series.replace(/'/g, "\\'");
            modalSeries.innerHTML = `Part of the <a href="#" class="series-link" onclick="searchBySeries('${safeSeries}')">${item.series}</a> series${orderText}`;
            modalSeries.style.display = 'block';
        } else {
            modalSeries.style.display = 'none';
        }
    }

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    document.title = `${item.title} Review | Kad's Media Ratings`;

    const url = new URL(window.location);
    url.searchParams.set('item', item.title);
    window.history.replaceState({}, '', url);

    setTimeout(() => { modal.classList.add('show'); }, 10);
}

function searchBySeries(seriesName) {
    closeModal();
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.value = `m:${seriesName}`;
        searchInput.dispatchEvent(new Event('input'));
    }
}

/**
 * Closes the review modal and restores body scrolling.
 * @returns {void}
 */
function closeModal() {
    modal.classList.remove('show');

    document.title = originalDocumentTitle;

    const url = new URL(window.location);
    url.searchParams.delete('item');
    window.history.replaceState({}, '', url);

    setTimeout(() => {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }, 300);
}

closeBtn.onclick = closeModal;

window.onclick = (event) => {
    if (event.target === modal) closeModal();
};

document.addEventListener('keydown', (event) => {
    const searchInput = document.getElementById('searchInput');
    const modal = document.getElementById('reviewModal');

    if (event.key === 'Escape') {
        if (modal && modal.classList.contains('show')) {
            closeModal();
        }
        else if (searchInput && document.activeElement === searchInput) {
            searchInput.blur();
        }
        return;
    }

    if (event.key === '/') {
        if (searchInput && (!modal || !modal.classList.contains('show')) && document.activeElement.tagName !== 'INPUT') {
            event.preventDefault();
            searchInput.focus();
        }
    }
});

// ==================== BACK TO TOP BUTTON ====================
const backToTopBtn = document.getElementById('backToTop');
if (backToTopBtn) {
    window.addEventListener('scroll', () => {
        if (window.scrollY > 300) {
            backToTopBtn.classList.add('visible');
        } else {
            backToTopBtn.classList.remove('visible');
        }
    });

    backToTopBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
}