// YouTube Members & Auto-Dub Filter Extension
class YouTubeFilter {
  constructor() {
    this.settings = {
      blockMembers: true,
      blockAutoDub: true
    };
    this.blockedCount = 0;
    this.todayKey = new Date().toDateString();
    this.init();
  }

  async init() {
    await this.loadSettings();
    await this.loadBlockedCount();
    this.createObserver();
    this.filterExistingVideos();
  }

  async loadSettings() {
    try {
      const stored = await chrome.storage.sync.get(['ytFilterSettings']);
      if (stored.ytFilterSettings) {
        this.settings = { ...this.settings, ...stored.ytFilterSettings };
      }
      console.log('Loaded settings:', this.settings);
    } catch (error) {
      console.log('Using default settings');
    }

    // Listen for settings changes
    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'sync' && changes.ytFilterSettings) {
          this.settings = { ...this.settings, ...changes.ytFilterSettings.newValue };
          console.log('Settings updated:', this.settings);
        }
      });
    } catch (error) {
      console.log('Could not set up settings listener');
    }
  }

  createObserver() {
    // Observer for dynamically loaded content
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.addedNodes.length > 0) {
          this.filterNewVideos(mutation.addedNodes);
        }
      });
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  filterExistingVideos() {
    const videoElements = this.getVideoElements();
    videoElements.forEach(video => this.checkAndHideVideo(video));
  }

  filterNewVideos(nodes) {
    nodes.forEach(node => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const videos = node.matches && this.isVideoElement(node) 
          ? [node] 
          : Array.from(node.querySelectorAll ? node.querySelectorAll(this.getVideoSelectors()) : []);
        
        videos.forEach(video => this.checkAndHideVideo(video));
      }
    });
  }

  getVideoElements() {
    return document.querySelectorAll(this.getVideoSelectors());
  }

  getVideoSelectors() {
    return [
      'ytd-video-renderer',
      'ytd-grid-video-renderer', 
      'ytd-compact-video-renderer',
      'ytd-rich-item-renderer',
      'ytd-movie-renderer',
      'ytd-playlist-video-renderer'
    ].join(', ');
  }

  isVideoElement(element) {
    const selectors = [
      'ytd-video-renderer',
      'ytd-grid-video-renderer', 
      'ytd-compact-video-renderer',
      'ytd-rich-item-renderer',
      'ytd-movie-renderer',
      'ytd-playlist-video-renderer'
    ];
    return selectors.some(selector => element.matches(selector));
  }

  checkAndHideVideo(videoElement) {
    if (!videoElement || videoElement.classList.contains('yt-filter-processed')) {
      return;
    }

    videoElement.classList.add('yt-filter-processed');

    const shouldHide = this.shouldHideVideo(videoElement);
    if (shouldHide.hide) {
      this.hideVideo(videoElement, shouldHide.reason);
    }
  }

  shouldHideVideo(videoElement) {
    const text = videoElement.textContent.toLowerCase();
    const badges = videoElement.querySelectorAll('[aria-label], .badge, .ytd-badge-supported-renderer');
    
    // Check for members-only content
    if (this.settings.blockMembers) {
      // Look for members badge or text
      const memberIndicators = [
        'members only',
        'member',
        'members',
        'join this channel'
      ];
      
      if (memberIndicators.some(indicator => text.includes(indicator))) {
        return { hide: true, reason: 'Members Only' };
      }

      // Check badges
      for (let badge of badges) {
        const badgeText = (badge.getAttribute('aria-label') || badge.textContent || '').toLowerCase();
        if (badgeText.includes('member') || badgeText.includes('join')) {
          return { hide: true, reason: 'Members Only' };
        }
      }
    }

    // Check for auto-dubbed content
    if (this.settings.blockAutoDub) {
      const autoDubIndicators = [
        'auto-dubbed',
        'auto dubbed',
        'dubbed',
        'automatic captions',
        '[auto-generated]'
      ];
      
      if (autoDubIndicators.some(indicator => text.includes(indicator))) {
        return { hide: true, reason: 'Auto-Dubbed' };
      }

      // Check for language indicators that might suggest dubbing
      const titleElement = videoElement.querySelector('#video-title, .ytd-video-meta-block h3, a#video-title');
      if (titleElement) {
        const title = titleElement.textContent || '';
        // Look for common dubbing patterns like [Language] or (Dubbed)
        if (/\[(dubbed|dub)\]/i.test(title) || /\(dubbed\)/i.test(title)) {
          return { hide: true, reason: 'Auto-Dubbed' };
        }
      }
    }

    return { hide: false };
  }

  hideVideo(videoElement, reason) {
    videoElement.style.display = 'none';
    videoElement.classList.add('yt-filter-hidden');
    videoElement.setAttribute('data-filter-reason', reason);
    this.blockedCount++;
    console.log('Blocked video:', reason, 'Total blocked:', this.blockedCount);
    this.updateBlockedCount();
  }

  async loadBlockedCount() {
    try {
      const result = await chrome.storage.local.get([`blockedCount_${this.todayKey}`]);
      this.blockedCount = result[`blockedCount_${this.todayKey}`] || 0;
      console.log('Loaded blocked count:', this.blockedCount);
    } catch (error) {
      console.log('Could not load blocked count, starting at 0');
      this.blockedCount = 0;
    }
  }

  async updateBlockedCount() {
    // Save blocked count to storage for popup to read
    try {
      await chrome.storage.local.set({ [`blockedCount_${this.todayKey}`]: this.blockedCount });
      console.log('Saved blocked count:', this.blockedCount);
    } catch (error) {
      console.log('Could not save blocked count');
    }
  }
}

// Initialize the filter when page loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new YouTubeFilter();
  });
} else {
  new YouTubeFilter();
}