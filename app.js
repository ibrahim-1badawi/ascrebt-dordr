// Global state
let episodes = [];
let currentEpisode = 0;

// Initialize the app
document.addEventListener('DOMContentLoaded', async () => {
    try {
        await loadContent();
        await parseEpisodes();
        renderTabs();
        if (episodes.length > 0) {
            showEpisode(0);
        } else {
            showError('لم يتم العثور على حلقات');
        }
    } catch (error) {
        console.error('Error initializing app:', error);
        showError('حدث خطأ في تحميل المحتوى');
    }
});

// Load content from document.html
async function loadContent() {
    const response = await fetch('document.html');
    const html = await response.text();
    
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const container = doc.querySelector('.container');
    
    if (!container) {
        throw new Error('Content container not found');
    }
    
    return container.innerHTML;
}

// Parse episodes from content
async function parseEpisodes() {
    const content = await loadContent();
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${content}</div>`, 'text/html');
    const allParagraphs = Array.from(doc.querySelectorAll('p'));
    
    let currentEpisodeData = null;
    let currentSection = [];
    
    allParagraphs.forEach(p => {
        const text = p.textContent.trim();
        
        // Check if this is an episode title
        if (text.includes('سكريبت الحلقة')) {
            // Save previous episode if exists
            if (currentEpisodeData) {
                currentEpisodeData.content.push(currentSection.join('\n'));
                episodes.push(currentEpisodeData);
            }
            
            // Extract episode number and title
            const match = text.match(/الحلقة\s+(.*?):\s+"(.*?)"/);
            let episodeNum = 'غير محدد';
            let episodeTitle = 'عنوان غير محدد';
            
            if (match) {
                episodeNum = match[1];
                episodeTitle = match[2];
            }
            
            // Extract Juz info
            const juzMatch = text.match(/\(الجزء\s+(.*?)\)/);
            const juzInfo = juzMatch ? juzMatch[1] : '';
            
            currentEpisodeData = {
                number: episodeNum,
                title: episodeTitle,
                juz: juzInfo,
                content: []
            };
            currentSection = [];
        } else if (currentEpisodeData && text) {
            currentSection.push(p.outerHTML);
        }
    });
    
    // Add last episode
    if (currentEpisodeData) {
        currentEpisodeData.content.push(currentSection.join('\n'));
        episodes.push(currentEpisodeData);
    }
    
    console.log(`Parsed ${episodes.length} episodes`);
}

// Render tabs for all episodes
function renderTabs() {
    const tabsWrapper = document.getElementById('tabsWrapper');
    tabsWrapper.innerHTML = '';
    
    episodes.forEach((episode, index) => {
        const button = document.createElement('button');
        button.className = 'tab-button';
        if (index === 0) button.classList.add('active');
        
        button.innerHTML = `
            <div>الحلقة ${episode.number}</div>
        `;
        
        button.addEventListener('click', () => showEpisode(index));
        tabsWrapper.appendChild(button);
    });
}

// Show specific episode
function showEpisode(index) {
    if (!episodes || episodes.length === 0 || !episodes[index]) {
        showError('الحلقة غير موجودة');
        return;
    }
    
    currentEpisode = index;
    const episode = episodes[index];
    
    // Update active tab
    document.querySelectorAll('.tab-button').forEach((btn, i) => {
        btn.classList.toggle('active', i === index);
    });
    
    // Render episode content
    const contentWrapper = document.getElementById('contentWrapper');
    contentWrapper.innerHTML = `
        <div class="episode-content">
            <h1 class="episode-title">${episode.title}</h1>
            <p class="episode-subtitle">الحلقة ${episode.number} - ${episode.juz}</p>
            ${processContent(episode.content.join('\n'))}
        </div>
    `;
    
    // Show and update navigation buttons
    updateNavigationButtons();
    
    // Smooth scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Update navigation buttons state
function updateNavigationButtons() {
    const navButtons = document.getElementById('navButtons');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    
    if (!navButtons || !prevBtn || !nextBtn) return;
    
    // Show navigation buttons
    navButtons.style.display = 'flex';
    
    // Update button states
    prevBtn.disabled = currentEpisode === 0;
    nextBtn.disabled = currentEpisode === episodes.length - 1;
    
    // Add click event listeners
    prevBtn.onclick = () => {
        if (currentEpisode > 0) {
            showEpisode(currentEpisode - 1);
        }
    };
    
    nextBtn.onclick = () => {
        if (currentEpisode < episodes.length - 1) {
            showEpisode(currentEpisode + 1);
        }
    };
}

// Process and format content
function processContent(html) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
    const container = doc.querySelector('div');
    
    let processedHTML = '';
    let currentSection = null;
    let inList = false;
    
    Array.from(container.children).forEach(element => {
        const text = element.textContent.trim();
        
        // Skip empty elements
        if (!text) return;
        
        // Check if this is a section title (starts with **)
        if (text.startsWith('**') && text.endsWith('**')) {
            // Close previous list if open
            if (inList) {
                processedHTML += `</ul>`;
                inList = false;
            }
            
            // Close previous section
            if (currentSection) {
                processedHTML += `</div></div>`;
            }
            
            // Start new section
            const sectionTitle = text.replace(/\*\*/g, '').trim();
            processedHTML += `
                <div class="section">
                    <h2 class="section-title">${sectionTitle}</h2>
                    <div class="section-content">
            `;
            currentSection = sectionTitle;
        }
        // Check if this contains Quran verse (has Tashkeel)
        else if (containsQuranVerse(text) && !text.includes('**') && text.length > 20) {
            if (inList) {
                processedHTML += `</ul>`;
                inList = false;
            }
            processedHTML += `<div class="quran-verse">${formatQuranVerse(text)}</div>`;
        }
        // Check if this is a numbered list item
        else if (/^\d+\.\s+\*\*/.test(text)) {
            if (!inList) {
                processedHTML += `<ul class="content-list">`;
                inList = true;
            }
            
            const listMatch = text.match(/^\d+\.\s+\*\*(.*?)\*\*:?\s*(.*)/);
            if (listMatch) {
                const title = listMatch[1].trim();
                const content = listMatch[2].trim();
                processedHTML += `
                    <li>
                        <div class="list-title">${title}</div>
                        ${content ? `<div>${formatInlineQuran(content)}</div>` : ''}
                    </li>
                `;
            }
        }
        else {
            // Close list if we're in one
            if (inList) {
                processedHTML += `</ul>`;
                inList = false;
            }
            
            // Regular paragraph - highlight Quran quotes
            let formattedText = formatInlineQuran(text);
            processedHTML += `<p>${formattedText}</p>`;
        }
    });
    
    // Close open list
    if (inList) {
        processedHTML += `</ul>`;
    }
    
    // Close last section
    if (currentSection) {
        processedHTML += `</div></div>`;
    }
    
    return processedHTML;
}

// Format inline Quran verses within text
function formatInlineQuran(text) {
    // First, handle bold text with **
    text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    
    // Highlight text in quotes that contains Tashkeel
    return text.replace(/"([^"]+)"/g, (match, quote) => {
        if (containsQuranVerse(quote)) {
            return `<span class="quran-verse" style="display: inline-block; padding: 0.25rem 0.75rem; font-size: 1.15em; margin: 0 0.25rem; border-radius: 6px;">${formatQuranVerse(quote)}</span>`;
        }
        return `<span style="color: var(--accent-emerald);">"${quote}"</span>`;
    });
}

// Check if text contains Quran verse (has Arabic diacritics/Tashkeel)
function containsQuranVerse(text) {
    // Check for Arabic diacritics (Tashkeel marks)
    const tashkeelRegex = /[\u064B-\u065F]/;
    return tashkeelRegex.test(text);
}

// Format Quran verse with proper styling
function formatQuranVerse(text) {
    // Remove extra quotes if present
    return text.replace(/^["']|["']$/g, '').trim();
}

// Show error message
function showError(message) {
    const contentWrapper = document.getElementById('contentWrapper');
    contentWrapper.innerHTML = `
        <div class="error-message" style="text-align: center; padding: 4rem; color: #ef4444;">
            <svg style="width: 64px; height: 64px; margin: 0 auto 1rem;" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
            </svg>
            <h2>${message}</h2>
            <p style="margin-top: 1rem; color: #94a3b8;">يرجى التحقق من الملف والمحاولة مرة أخرى</p>
        </div>
    `;
}

// Keyboard navigation
document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' && currentEpisode > 0) {
        showEpisode(currentEpisode - 1);
    } else if (e.key === 'ArrowLeft' && currentEpisode < episodes.length - 1) {
        showEpisode(currentEpisode + 1);
    }
});

// Scroll to top button functionality
const scrollTopBtn = document.getElementById('scrollTopBtn');

if (scrollTopBtn) {
    window.addEventListener('scroll', () => {
        if (window.pageYOffset > 300) {
            scrollTopBtn.classList.add('visible');
        } else {
            scrollTopBtn.classList.remove('visible');
        }
    });

    scrollTopBtn.addEventListener('click', () => {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });
}
