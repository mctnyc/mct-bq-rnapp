// --- Global State ---
let allReleases = [];
let allTypes = [];
let activeFilters = {
    search: '',
    type: 'All'
};

// --- Constant Settings ---
const TWEET_MAX_LEN = 280;
const CIRCUMFERENCE = 2 * Math.PI * 10; // Radius of SVG circle is 10

// --- Toast System ---
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let iconClass = 'fa-circle-info';
    if (type === 'success') iconClass = 'fa-circle-check';
    if (type === 'error') iconClass = 'fa-triangle-exclamation';
    
    toast.innerHTML = `
        <i class="fa-solid ${iconClass}"></i>
        <span>${message}</span>
    `;
    
    container.appendChild(toast);
    
    // Animate in
    setTimeout(() => toast.classList.add('show'), 10);
    
    // Remove after 3.5s
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// --- Theme Management ---
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    
    const themeBtn = document.getElementById('theme-toggle');
    themeBtn.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        showToast(`Theme switched to ${newTheme} mode!`, 'info');
    });
}

// --- Feed Data Fetching ---
async function fetchReleaseNotes(forceRefresh = false) {
    const spinner = document.getElementById('spinner');
    const refreshBtn = document.getElementById('refresh-btn');
    
    // UI state loading
    spinner.classList.add('spinning');
    refreshBtn.disabled = true;
    
    const loadingView = document.getElementById('loading-view');
    const errorView = document.getElementById('error-view');
    const timelineView = document.getElementById('timeline-view');
    const emptyView = document.getElementById('empty-view');
    
    if (allReleases.length === 0) {
        loadingView.style.display = 'block';
        timelineView.style.display = 'none';
    }
    errorView.style.display = 'none';
    emptyView.style.display = 'none';
    
    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP Error ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.error) {
            throw new Error(data.error);
        }
        
        allReleases = data.releases || [];
        allTypes = data.types || [];
        
        // Update Metadata UI
        const cacheBadge = document.getElementById('cache-badge');
        cacheBadge.style.display = data.cached ? 'inline-block' : 'none';
        
        const lastUpdatedText = document.getElementById('last-updated-text');
        lastUpdatedText.textContent = `Last updated: ${data.last_updated}`;
        
        if (data.warning) {
            showToast(data.warning, 'error');
        } else if (forceRefresh) {
            showToast('Feed refreshed successfully!', 'success');
        }
        
        // Populate stats, category filters and timeline
        updateStats();
        renderCategoryFilters();
        renderTimeline();
        
    } catch (err) {
        console.error(err);
        if (allReleases.length === 0) {
            document.getElementById('error-message').textContent = err.message || 'Could not fetch release notes.';
            errorView.style.display = 'block';
            loadingView.style.display = 'none';
        } else {
            showToast(`Failed to refresh: ${err.message}`, 'error');
        }
    } finally {
        spinner.classList.remove('spinning');
        refreshBtn.disabled = false;
        loadingView.style.display = 'none';
    }
}

// --- Dashboard Statistics ---
function updateStats() {
    let total = 0;
    let features = 0;
    let announcements = 0;
    let others = 0;
    
    allReleases.forEach(rel => {
        rel.updates.forEach(upd => {
            total++;
            const typeLower = upd.type.toLowerCase();
            if (typeLower.includes('feature')) {
                features++;
            } else if (typeLower.includes('announcement')) {
                announcements++;
            } else {
                others++;
            }
        });
    });
    
    animateCounter('stat-total', total);
    animateCounter('stat-features', features);
    animateCounter('stat-announcements', announcements);
    animateCounter('stat-issues', others);
}

function animateCounter(elementId, targetVal) {
    const el = document.getElementById(elementId);
    let current = parseInt(el.textContent) || 0;
    const duration = 800; // ms
    const startTime = performance.now();
    
    function update(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        // Easing out quad
        const ease = progress * (2 - progress);
        const currentVal = Math.round(current + (targetVal - current) * ease);
        el.textContent = currentVal;
        
        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }
    requestAnimationFrame(update);
}

// --- Category Filters Pills ---
function renderCategoryFilters() {
    const container = document.getElementById('category-pills-list');
    container.innerHTML = '';
    
    // Default 'All' pill
    const allPill = document.createElement('button');
    allPill.className = `pill ${activeFilters.type === 'All' ? 'active' : ''}`;
    allPill.textContent = 'All';
    allPill.addEventListener('click', () => setTypeFilter('All'));
    container.appendChild(allPill);
    
    allTypes.forEach(type => {
        const pill = document.createElement('button');
        pill.className = `pill ${activeFilters.type === type ? 'active' : ''}`;
        pill.textContent = type;
        pill.addEventListener('click', () => setTypeFilter(type));
        container.appendChild(pill);
    });
}

function setTypeFilter(type) {
    activeFilters.type = type;
    renderCategoryFilters();
    updateFilterSummary();
    renderTimeline();
}

// --- Filtering Logic ---
function getFilteredData() {
    const searchLower = activeFilters.search.toLowerCase().trim();
    const typeFilter = activeFilters.type;
    
    const filtered = [];
    
    allReleases.forEach(rel => {
        const matchedUpdates = rel.updates.filter(upd => {
            const matchesType = (typeFilter === 'All' || upd.type === typeFilter);
            const matchesSearch = (!searchLower || 
                upd.type.toLowerCase().includes(searchLower) || 
                upd.text.toLowerCase().includes(searchLower)
            );
            return matchesType && matchesSearch;
        });
        
        if (matchedUpdates.length > 0) {
            filtered.push({
                ...rel,
                updates: matchedUpdates
            });
        }
    });
    
    return filtered;
}

function updateFilterSummary() {
    const summary = document.getElementById('filter-summary');
    const searchVal = activeFilters.search;
    const typeVal = activeFilters.type;
    
    if (searchVal || typeVal !== 'All') {
        summary.style.display = 'flex';
        let text = 'Showing updates matching: ';
        let conditions = [];
        if (typeVal !== 'All') conditions.push(`category "<strong>${typeVal}</strong>"`);
        if (searchVal) conditions.push(`query "<strong>${searchVal}</strong>"`);
        summary.querySelector('.summary-text').innerHTML = text + conditions.join(' and ');
    } else {
        summary.style.display = 'none';
    }
}

// --- Rendering Release Cards ---
function renderTimeline() {
    const container = document.getElementById('timeline-view');
    const emptyView = document.getElementById('empty-view');
    
    const filtered = getFilteredData();
    
    if (filtered.length === 0) {
        container.style.display = 'none';
        emptyView.style.display = 'block';
        return;
    }
    
    emptyView.style.display = 'none';
    container.style.display = 'block';
    container.innerHTML = '';
    
    filtered.forEach(rel => {
        const group = document.createElement('div');
        group.className = 'timeline-group';
        
        // Date Header
        const header = document.createElement('div');
        header.className = 'timeline-date-header';
        
        // Extract tag anchor for link
        const dateAnchor = rel.date.replace(/[\s,]+/g, '_');
        
        header.innerHTML = `
            <div class="timeline-node-dot"></div>
            <h3>${rel.date}</h3>
            <a href="${rel.link}" target="_blank" rel="noopener" class="timeline-date-link" title="Open official release notes for this date">
                <i class="fa-solid fa-arrow-up-right-from-square"></i>
            </a>
        `;
        group.appendChild(header);
        
        // Cards Wrapper
        const cardsWrapper = document.createElement('div');
        cardsWrapper.className = 'timeline-cards';
        
        rel.updates.forEach(upd => {
            const card = document.createElement('article');
            card.className = 'release-card';
            
            const badgeClass = getBadgeClass(upd.type);
            
            card.innerHTML = `
                <div class="card-header">
                    <span class="type-badge ${badgeClass}">${upd.type}</span>
                    <div class="card-actions">
                        <button class="btn-tweet-action" title="Prepare tweet about this update">
                            <i class="fa-brands fa-x-twitter"></i>
                            <span>Tweet</span>
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    ${upd.html}
                </div>
            `;
            
            // Add click listener to Tweet button
            const tweetBtn = card.querySelector('.btn-tweet-action');
            tweetBtn.addEventListener('click', () => openTweetModal(rel.date, rel.link, upd));
            
            cardsWrapper.appendChild(card);
        });
        
        group.appendChild(cardsWrapper);
        container.appendChild(group);
    });
}

function getBadgeClass(type) {
    const t = type.toLowerCase();
    if (t.includes('feature')) return 'feature';
    if (t.includes('announcement')) return 'announcement';
    if (t.includes('changed') || t.includes('change')) return 'changed';
    if (t.includes('deprecation') || t.includes('deprecated')) return 'deprecation';
    if (t.includes('issue') || t.includes('bug') || t.includes('fixed') || t.includes('fix')) return 'issue';
    return 'general';
}

// --- Tweet Modal Logic ---
let activeTweetData = null;

function openTweetModal(date, link, update) {
    activeTweetData = { date, link, update };
    
    const modal = document.getElementById('tweet-modal');
    const textarea = document.getElementById('tweet-textarea');
    
    // Generate pre-populated tweet draft
    // Rule: Must fit within Twitter 280 characters limit
    const prefix = `BigQuery Update (${date}): `;
    const suffix = `\n\nRead details: ${link}\n#BigQuery #GoogleCloud`;
    
    const availableLen = TWEET_MAX_LEN - prefix.length - suffix.length;
    let rawText = update.text;
    
    // Truncate update text if it exceeds available space
    if (rawText.length > availableLen) {
        rawText = rawText.substring(0, availableLen - 3) + '...';
    }
    
    textarea.value = prefix + rawText + suffix;
    
    // Set focus and modal visible
    modal.style.display = 'flex';
    setTimeout(() => modal.classList.add('open'), 10);
    
    updateCharCounter();
    textarea.focus();
}

function closeTweetModal() {
    const modal = document.getElementById('tweet-modal');
    modal.classList.remove('open');
    setTimeout(() => {
        modal.style.display = 'none';
        activeTweetData = null;
    }, 300);
}

function updateCharCounter() {
    const textarea = document.getElementById('tweet-textarea');
    const counterText = document.getElementById('char-count');
    const progressCircle = document.getElementById('char-progress');
    const submitBtn = document.getElementById('tweet-submit-btn');
    
    const len = textarea.value.length;
    const remaining = TWEET_MAX_LEN - len;
    
    counterText.textContent = remaining;
    
    // Reset/Setup progress ring SVG details
    progressCircle.style.strokeDasharray = `${CIRCUMFERENCE} ${CIRCUMFERENCE}`;
    
    const percent = Math.min(len / TWEET_MAX_LEN, 1);
    const offset = CIRCUMFERENCE - percent * CIRCUMFERENCE;
    progressCircle.style.strokeDashoffset = offset;
    
    // Dynamic styles based on lengths
    progressCircle.classList.remove('warning', 'error');
    counterText.classList.remove('warning', 'error');
    
    if (remaining < 0) {
        progressCircle.classList.add('error');
        counterText.classList.add('error');
        submitBtn.disabled = true;
    } else if (remaining <= 30) {
        progressCircle.classList.add('warning');
        counterText.classList.add('warning');
        submitBtn.disabled = false;
    } else {
        submitBtn.disabled = false;
    }
}

function submitTweet() {
    const textarea = document.getElementById('tweet-textarea');
    const tweetText = textarea.value.trim();
    
    if (tweetText.length > TWEET_MAX_LEN) {
        showToast('Tweet is too long!', 'error');
        return;
    }
    
    // Encode text and open X Web Intent in new window
    const xIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    window.open(xIntentUrl, '_blank', 'noopener,noreferrer');
    
    closeTweetModal();
    showToast('Redirected to X (Twitter) to post your tweet!', 'success');
}

// --- Search Handler ---
function handleSearch(e) {
    activeFilters.search = e.target.value;
    
    const clearBtn = document.getElementById('search-clear-btn');
    if (activeFilters.search) {
        clearBtn.style.display = 'block';
    } else {
        clearBtn.style.display = 'none';
    }
    
    updateFilterSummary();
    renderTimeline();
}

function clearSearch() {
    const searchInput = document.getElementById('search-input');
    searchInput.value = '';
    activeFilters.search = '';
    document.getElementById('search-clear-btn').style.display = 'none';
    updateFilterSummary();
    renderTimeline();
}

// --- Setup Event Listeners ---
function setupListeners() {
    // Refresh handlers
    document.getElementById('refresh-btn').addEventListener('click', () => fetchReleaseNotes(true));
    document.getElementById('error-retry-btn').addEventListener('click', () => fetchReleaseNotes(true));
    
    // Search handlers
    const searchInput = document.getElementById('search-input');
    searchInput.addEventListener('input', handleSearch);
    document.getElementById('search-clear-btn').addEventListener('click', clearSearch);
    
    // Filter resets
    document.getElementById('reset-filters-btn').addEventListener('click', resetFilters);
    document.getElementById('empty-reset-btn').addEventListener('click', resetFilters);
    document.getElementById('empty-reset-btn').addEventListener('click', resetFilters);
    
    // Modal Close
    document.getElementById('modal-close-btn').addEventListener('click', closeTweetModal);
    document.getElementById('modal-cancel-btn').addEventListener('click', closeTweetModal);
    
    // Close modal on background click
    document.getElementById('tweet-modal').addEventListener('click', (e) => {
        if (e.target.id === 'tweet-modal') {
            closeTweetModal();
        }
    });
    
    // Textarea input watcher
    document.getElementById('tweet-textarea').addEventListener('input', updateCharCounter);
    
    // Submit Tweet handler
    document.getElementById('tweet-submit-btn').addEventListener('click', submitTweet);
}

function resetFilters() {
    activeFilters.search = '';
    activeFilters.type = 'All';
    
    document.getElementById('search-input').value = '';
    document.getElementById('search-clear-btn').style.display = 'none';
    
    renderCategoryFilters();
    updateFilterSummary();
    renderTimeline();
    showToast('Filters cleared!', 'info');
}

// --- App Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    setupListeners();
    fetchReleaseNotes(false);
});
