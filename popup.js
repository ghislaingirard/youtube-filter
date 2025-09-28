// Popup script for YouTube Filter Extension
document.addEventListener('DOMContentLoaded', async () => {
  const blockMembersToggle = document.getElementById('blockMembers');
  const blockAutoDubToggle = document.getElementById('blockAutoDub');
  const refreshButton = document.getElementById('refreshPage');

  // Default settings
  let settings = {
    blockMembers: true,
    blockAutoDub: true
  };

  // Load saved settings
  try {
    const result = await chrome.storage.sync.get(['ytFilterSettings']);
    if (result.ytFilterSettings) {
      settings = { ...settings, ...result.ytFilterSettings };
    }
  } catch (error) {
    console.log('Could not load settings, using defaults');
  }

  // Apply settings to toggles
  blockMembersToggle.checked = settings.blockMembers;
  blockAutoDubToggle.checked = settings.blockAutoDub;

  // Save settings when toggles change
  const saveSettings = async () => {
    settings = {
      blockMembers: blockMembersToggle.checked,
      blockAutoDub: blockAutoDubToggle.checked
    };

    try {
      await chrome.storage.sync.set({ ytFilterSettings: settings });
      console.log('Settings saved');
    } catch (error) {
      console.log('Could not save settings');
    }
  };

  // Add event listeners
  blockMembersToggle.addEventListener('change', saveSettings);
  blockAutoDubToggle.addEventListener('change', saveSettings);

  // Refresh button functionality
  refreshButton.addEventListener('click', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab && tab.url.includes('youtube.com')) {
        await chrome.tabs.reload(tab.id);
        window.close();
      }
    } catch (error) {
      console.log('Could not refresh page');
    }
  });
});