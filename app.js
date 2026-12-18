const messageArea = document.getElementById('messageArea');
const messageForm = document.getElementById('messageForm');
const messageInput = document.getElementById('messageInput');
const searchInput = document.getElementById('searchInput');
const searchEmpty = document.getElementById('searchEmpty');
const toast = document.getElementById('toast');
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

// Switch the active channel and keep the heading/composer in sync.
document.querySelectorAll('.channel[data-channel]').forEach(channel => {
  channel.addEventListener('click', () => {
    document.querySelectorAll('.channel[data-channel]').forEach(item => item.classList.remove('active'));
    channel.classList.add('active');
    const name = channel.dataset.channel;
    document.getElementById('currentChannel').textContent = name;
    messageInput.placeholder = `Message #${name}`;
    if (window.innerWidth <= 760) document.querySelector('.channel-sidebar').classList.remove('mobile-open');
  });
});

// Submit a message locally so the prototype feels like a real chat UI.
messageForm.addEventListener('submit', event => {
  event.preventDefault();
  const text = messageInput.value.trim();
  if (!text) return;
  const article = document.createElement('article');
  article.className = 'message';
  article.dataset.searchable = `you ${text}`.toLowerCase();
  article.innerHTML = `<div class="avatar ava-red">Y<span class="status online"></span></div><div class="message-body"><div class="message-heading"><strong>You</strong><span class="role-badge role-you">YOU</span><time>now</time></div><p></p></div>`;
  article.querySelector('p').textContent = text;
  messageArea.appendChild(article);
  messageInput.value = '';
  messageArea.scrollTop = messageArea.scrollHeight;
  applySearch();
});

function applySearch() {
  const query = searchInput.value.trim().toLowerCase();
  const messages = [...messageArea.querySelectorAll('.message')];
  let matches = 0;
  messages.forEach(message => {
    const found = !query || message.dataset.searchable.toLowerCase().includes(query);
    message.hidden = !found;
    if (found) matches++;
  });
  searchEmpty.classList.toggle('visible', !!query && matches === 0);
}
searchInput.addEventListener('input', applySearch);

// Lightweight reactions: clicking adds one more reaction count.
document.addEventListener('click', event => {
  const reaction = event.target.closest('.reaction');
  if (reaction) {
    const count = reaction.querySelector('span');
    if (count) count.textContent = Number(count.textContent) + 1;
    reaction.classList.toggle('reacted');
    reaction.style.borderColor = reaction.classList.contains('reacted') ? '#e84754' : '';
  }
  if (event.target.closest('.add-reaction')) showToast('Reaction picker coming soon ✨');
  if (event.target.closest('#inviteButton')) showToast('Invite link copied to clipboard');
  if (event.target.closest('#workspaceMenu')) showToast('Workspace menu');
  if (event.target.closest('.add-server')) showToast('Create or join a community');
  if (event.target.closest('.group-plus')) showToast('Create a channel');
  if (event.target.closest('[data-open-campfire]')) openCampfire();
  else if (event.target.closest('.quick-link')) showToast('This feature is coming soon');
  if (event.target.closest('.user-action.settings')) openSettings();
  if (event.target.closest('.show-more')) showToast('Showing the most active members');
});

document.getElementById('membersToggle').addEventListener('click', () => {
  if (window.innerWidth <= 1180) document.getElementById('memberSidebar').classList.toggle('open');
});

document.querySelector('.server-icon.selected').addEventListener('click', () => {
  if (window.innerWidth <= 760) document.querySelector('.channel-sidebar').classList.toggle('mobile-open');
});

document.querySelectorAll('.composer-tools button, .composer-add, .icon-button').forEach(button => {
  if (button.id === 'membersToggle' || button.id === 'settingsShortcut' || button.id === 'mobileMenu') return;
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-label') === 'Add emoji') messageInput.value += ' 😊';
    else if (button.getAttribute('aria-label') !== 'Send message') showToast(`${button.getAttribute('aria-label') || 'Option'} coming soon`);
  });
});

// On desktop the member list is part of the grid; on smaller screens, the toggle opens it.
window.addEventListener('resize', () => {
  const members = document.getElementById('memberSidebar');
  if (window.innerWidth > 1180) members.classList.remove('open');
});

function openSettings() {
  closeCampfire();
  const overlay = document.getElementById('settingsOverlay');
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
  document.getElementById('settingsClose').focus();
}
function closeSettings() {
  const overlay = document.getElementById('settingsOverlay');
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden', 'true');
}

document.getElementById('settingsShortcut').addEventListener('click', openSettings);
document.querySelectorAll('.user-action.settings').forEach(button => button.addEventListener('click', openSettings));
document.getElementById('settingsClose').addEventListener('click', closeSettings);
document.querySelector('.desktop-close').addEventListener('click', closeSettings);
document.getElementById('settingsBack').addEventListener('click', closeSettings);
document.getElementById('settingsOverlay').addEventListener('click', event => {
  if (event.target.id === 'settingsOverlay') closeSettings();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeSettings();
});

document.getElementById('mobileMenu').addEventListener('click', () => {
  document.querySelector('.channel-sidebar').classList.toggle('mobile-open');
});
document.querySelectorAll('.mobile-nav-item').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.mobile-nav-item').forEach(nav => nav.classList.remove('active'));
    item.classList.add('active');
    if (item.dataset.mobileNav === 'settings') openSettings();
    else if (item.dataset.mobileNav === 'rewards') openCampfire();
    else document.querySelector('.channel-sidebar').classList.remove('mobile-open');
  });
});

document.querySelectorAll('.settings-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.settings-tab').forEach(item => item.classList.remove('selected'));
    tab.classList.add('selected');
    document.getElementById('settingsTitle').textContent = tab.dataset.settingsTab;
  });
});
document.querySelectorAll('.theme-swatch').forEach(swatch => {
  swatch.addEventListener('click', () => {
    document.querySelectorAll('.theme-swatch').forEach(item => item.classList.remove('selected'));
    swatch.classList.add('selected');
    document.documentElement.style.setProperty('--red', swatch.dataset.theme);
    document.documentElement.style.setProperty('--red2', swatch.dataset.theme);
  });
});
document.querySelectorAll('.toggle-switch').forEach(toggle => {
  toggle.addEventListener('click', () => {
    toggle.classList.toggle('on');
    toggle.setAttribute('aria-checked', String(toggle.classList.contains('on')));
    if (toggle.getAttribute('aria-label').includes('compact')) {
      document.body.classList.toggle('compact-mode', toggle.classList.contains('on'));
    }
  });
});

const campfireOverlay = document.getElementById('campfireOverlay');
let kindlingBalance = Number(localStorage.getItem('ember-kindling') ?? 260);
let claimedQuests = JSON.parse(localStorage.getItem('ember-claimed-quests') || '[]');
let redeemedPerks = JSON.parse(localStorage.getItem('ember-redeemed-perks') || '[]');

function renderKindling() {
  document.getElementById('kindlingBalance').textContent = kindlingBalance;
  document.getElementById('seasonProgressText').textContent = kindlingBalance;
  const progress = Math.min(100, Math.round(kindlingBalance / 4));
  document.getElementById('seasonProgressBar').style.width = `${progress}%`;
  document.querySelector('.progress-foot span:last-child').textContent = `${Math.max(0, 400 - kindlingBalance)} to go`;
  document.querySelectorAll('[data-claim]').forEach(button => {
    if (claimedQuests.includes(button.dataset.claim)) {
      button.textContent = 'Done ✓';
      button.disabled = true;
    }
  });
  document.querySelectorAll('[data-reward]').forEach(button => {
    if (redeemedPerks.includes(button.dataset.reward)) {
      button.textContent = 'Added ✓';
      button.disabled = true;
    } else if (kindlingBalance < Number(button.dataset.cost)) {
      button.disabled = true;
    } else {
      button.disabled = false;
    }
  });
}
function openCampfire() {
  closeSettings();
  document.querySelector('.channel-sidebar').classList.remove('mobile-open');
  campfireOverlay.classList.add('open');
  campfireOverlay.setAttribute('aria-hidden', 'false');
  renderKindling();
  document.getElementById('campfireClose').focus();
}
function closeCampfire() {
  if (!campfireOverlay) return;
  campfireOverlay.classList.remove('open');
  campfireOverlay.setAttribute('aria-hidden', 'true');
}

document.getElementById('campfireClose').addEventListener('click', closeCampfire);
campfireOverlay.addEventListener('click', event => {
  if (event.target === campfireOverlay) closeCampfire();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeCampfire();
});
document.querySelectorAll('[data-claim]').forEach(button => {
  button.addEventListener('click', () => {
    if (claimedQuests.includes(button.dataset.claim)) return;
    const reward = button.dataset.claim === 'welcome' ? 25 : button.dataset.claim === 'share' ? 20 : 35;
    claimedQuests.push(button.dataset.claim);
    kindlingBalance += reward;
    localStorage.setItem('ember-kindling', String(kindlingBalance));
    localStorage.setItem('ember-claimed-quests', JSON.stringify(claimedQuests));
    renderKindling();
    showToast(`+${reward} Kindling for showing up ✦`);
  });
});
document.querySelectorAll('[data-reward]').forEach(button => {
  button.addEventListener('click', () => {
    const cost = Number(button.dataset.cost);
    if (redeemedPerks.includes(button.dataset.reward)) return;
    if (kindlingBalance < cost) {
      showToast('A few more community sparks needed ✨');
      return;
    }
    kindlingBalance -= cost;
    redeemedPerks.push(button.dataset.reward);
    localStorage.setItem('ember-kindling', String(kindlingBalance));
    localStorage.setItem('ember-redeemed-perks', JSON.stringify(redeemedPerks));
    renderKindling();
    showToast('A little extra glow, just for you ✦');
  });
});
document.querySelector('.vote-button').addEventListener('click', event => {
  event.currentTarget.textContent = 'Voted ✓';
  event.currentTarget.disabled = true;
  showToast('Your vote is in for next week’s prompt');
});
