const songs = [
  { title: 'Midnight Drive', artist: 'Ayaan S. · Noor K.', cover: 'cover-amber', tags: ['Punjabi', 'Energy'] },
  { title: 'Sajna', artist: 'Kavi & Noor', cover: 'cover-rose', tags: ['Punjabi', 'Romance'] },
  { title: 'Afterglow', artist: 'Zayn R. · Mira Kaur', cover: 'cover-moon', tags: ['Chill', 'Focus'] },
  { title: 'Highway Dreams', artist: 'Amar Gill', cover: 'cover-cobalt', tags: ['Energy', 'Punjabi'] }
];
let currentIndex = 0;
let playing = true;
let elapsed = 48;
let liked = new Set();
let activeSpotifyTrack = null;
const isNativeAndroid = Boolean(window.Capacitor && window.Capacitor.isNativePlatform?.());
let discordPresenceEnabled = localStorage.getItem('alex-discord-presence-enabled') === 'true';
let spotifyHomeTracks = [];
const spotifyTracksById = new Map();
const spotifySavedIds = new Set();
const miniTitle = document.getElementById('miniTitle');
const miniArtist = document.getElementById('miniArtist');
const miniCover = document.getElementById('miniCover');
const miniPlay = document.getElementById('miniPlay');
const progressFill = document.getElementById('progressFill');
const toast = document.getElementById('toast');
let toastTimer;

// Android draws its real system status bar; the Discord button opens the Android bot bridge setup there.
if (isNativeAndroid) document.body.classList.add('native-android');

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2100);
}
function updateDiscordButton() {
  const button = document.getElementById('discordRpc');
  button.classList.toggle('enabled', discordPresenceEnabled);
  button.title = discordPresenceEnabled ? 'Discord Rich Presence on · click to turn off' : 'Discord Rich Presence';
  button.setAttribute('aria-label', button.title);
}
function currentTrackForDiscord() {
  if (activeSpotifyTrack) return { title: activeSpotifyTrack.name, artist: activeSpotifyTrack.artists.map(item => item.name).join(', ') };
  const song = songs[currentIndex] || songs[0];
  return { title: song.title, artist: song.artist };
}
function mobileBridgeConfig() {
  return {
    baseUrl: localStorage.getItem('alex-discord-bridge-url') || '',
    key: localStorage.getItem('alex-discord-bridge-key') || ''
  };
}
async function mobileBridgeRequest(path, body, config = mobileBridgeConfig()) {
  if (!config.baseUrl || !config.key) throw new Error('Set the Discord bridge URL and access key first.');
  const response = await fetch(`${config.baseUrl.replace(/\/$/, '')}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${config.key}` },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Discord bridge returned ${response.status}.`);
  return result;
}
async function syncDiscordPresence() {
  if (!discordPresenceEnabled) return;
  const track = currentTrackForDiscord();
  try {
    if (isNativeAndroid) {
      await mobileBridgeRequest('/api/presence', { enabled: true, ...track, playing });
      return;
    }
    const response = await fetch('/api/rpc/presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: true, ...track, playing })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Discord RPC companion is unavailable.');
  } catch (error) {
    discordPresenceEnabled = false;
    localStorage.removeItem('alex-discord-presence-enabled');
    updateDiscordButton();
    showToast(error.message || 'Discord presence bridge is unavailable.');
  }
}
function setPlaying(next) {
  playing = next;
  miniPlay.innerHTML = playing ? '<span class="pause-bars"><i></i><i></i></span>' : '<span class="play-triangle mini-triangle"></span>';
  miniPlay.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  document.getElementById('featuredPlay').innerHTML = playing ? '<span class="pause-bars"><i></i><i></i></span>' : '<span class="play-triangle"></span>';
  document.getElementById('featuredPlay').setAttribute('aria-label', playing ? 'Pause Daily mix' : 'Play Daily mix');
  document.getElementById('miniPlayer').classList.toggle('paused', !playing);
  syncDiscordPresence();
}
function updateSong(index, start = true) {
  activeSpotifyTrack = null;
  miniCover.style.backgroundImage = '';
  currentIndex = (index + songs.length) % songs.length;
  const song = songs[currentIndex];
  miniTitle.textContent = song.title;
  miniArtist.textContent = song.artist;
  miniCover.className = `mini-art ${song.cover}`;
  miniCover.innerHTML = `<b>${song.title === 'Sajna' ? 'SAJ' : song.title === 'Afterglow' ? 'AFTER' : song.title === 'Highway Dreams' ? 'HIGHWAY' : 'AM'}</b><span class="equalizer"><i></i><i></i><i></i><i></i></span>`;
  document.querySelectorAll('.track-row').forEach(row => row.classList.toggle('is-playing', Number(row.dataset.track) === currentIndex));
  elapsed = 0;
  if (start) setPlaying(true);
  paintProgress();
}
function paintProgress() {
  const duration = [188, 176, 222, 211][currentIndex];
  progressFill.style.width = `${Math.min(100, elapsed / duration * 100)}%`;
}
function playRandom() {
  const next = Math.floor(Math.random() * songs.length);
  updateSong(next, true);
  showToast(`Smart Mix started · ${songs[next].title}`);
}

// Search sheet
const searchSheet = document.getElementById('searchSheet');
const searchInput = document.getElementById('searchInput');
function openSearch() {
  searchSheet.classList.add('open');
  searchSheet.setAttribute('aria-hidden', 'false');
  renderSearch('');
  setTimeout(() => searchInput.focus(), 80);
}
function closeSearch() {
  searchSheet.classList.remove('open');
  searchSheet.setAttribute('aria-hidden', 'true');
  searchInput.value = '';
  renderSearch('');
}
document.getElementById('searchOpen').addEventListener('click', openSearch);
document.getElementById('searchClose').addEventListener('click', closeSearch);
searchInput.addEventListener('input', () => renderSearch(searchInput.value.trim().toLowerCase()));
function renderSearch(query) {
  const container = document.getElementById('searchResults');
  container.replaceChildren();
  if (!query) {
    const hint = document.createElement('p'); hint.textContent = 'Try a song, artist, or a feeling.'; container.append(hint); return;
  }
  const matches = songs.map((song, index) => ({ ...song, index })).filter(song => `${song.title} ${song.artist} ${song.tags.join(' ')}`.toLowerCase().includes(query));
  if (!matches.length) { const empty = document.createElement('p'); empty.textContent = 'No matches yet. Try another search.'; container.append(empty); return; }
  matches.forEach(song => {
    const row = document.createElement('button'); row.className = 'result-row';
    const art = document.createElement('span'); art.className = `album-cover ${song.cover}`; art.innerHTML = `<b>${song.title.slice(0, 4).toUpperCase()}</b>`;
    const copy = document.createElement('span'); const title = document.createElement('strong'); const artist = document.createElement('small');
    title.textContent = song.title; artist.textContent = song.artist; copy.append(title, artist); row.append(art, copy);
    row.addEventListener('click', () => { updateSong(song.index); closeSearch(); showToast(`Playing ${song.title}`); });
    container.append(row);
  });
}

// Track list, likes, and genre filters
const trackList = document.getElementById('trackList');
trackList.addEventListener('click', event => {
  const heart = event.target.closest('.track-heart');
  if (heart) {
    event.stopPropagation();
    const row = heart.closest('.track-row');
    if (row.dataset.spotifyId) { toggleSpotifySaved(row.dataset.spotifyId, heart); return; }
    const index = Number(row.dataset.track);
    if (liked.has(index)) liked.delete(index); else liked.add(index);
    heart.classList.toggle('liked', liked.has(index));
    heart.textContent = liked.has(index) ? '♥' : '♡';
    updateSavedCount();
    return;
  }
  if (event.target.closest('.more-dots')) { event.stopPropagation(); showToast('Track options · coming soon'); return; }
  const row = event.target.closest('.track-row');
  if (row?.dataset.spotifyId) {
    const track = spotifyTracksById.get(row.dataset.spotifyId);
    if (track) playSpotifyTrack(track);
    return;
  }
  if (row) { updateSong(Number(row.dataset.track)); showToast(`Playing ${songs[currentIndex].title}`); }
});
trackList.addEventListener('keydown', event => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.track-row')) {
    event.preventDefault();
    if (event.target.dataset.spotifyId) { const track = spotifyTracksById.get(event.target.dataset.spotifyId); if (track) playSpotifyTrack(track); }
    else updateSong(Number(event.target.dataset.track));
  }
});
document.querySelectorAll('.genre-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.genre-chip').forEach(item => item.classList.remove('selected'));
    chip.classList.add('selected');
    const genre = chip.dataset.genre;
    document.querySelectorAll('.track-row').forEach(row => { row.hidden = genre !== 'For You' && !row.dataset.tags.split(' ').includes(genre); });
  });
});
function updateSavedCount() {
  const count = 14 + liked.size;
  document.querySelector('.saved-strip small').textContent = `${count} tracks · updated today`;
}

// Demo controls animate locally; Spotify catalog playback is handed to Spotify's official embed.
miniPlay.addEventListener('click', () => {
  if (activeSpotifyTrack) {
    window.open(activeSpotifyTrack.external_urls.spotify, '_blank', 'noopener,noreferrer');
    showToast('Opened this song in Spotify');
  } else setPlaying(!playing);
});
document.getElementById('featuredPlay').addEventListener('click', () => { if (currentIndex !== 0) updateSong(0); else setPlaying(!playing); });
document.getElementById('miniNext').addEventListener('click', () => { if (activeSpotifyTrack) { showToast('Choose the next Spotify track from search'); return; } const nextIndex = (currentIndex + 1) % songs.length; updateSong(nextIndex); showToast(`Up next · ${songs[nextIndex].title}`); });
document.getElementById('miniCover').addEventListener('click', () => showToast(`Now playing · ${songs[currentIndex].title}`));
document.getElementById('miniLike').addEventListener('click', event => {
  const button = event.currentTarget;
  button.classList.toggle('liked'); button.textContent = button.classList.contains('liked') ? '♥' : '♡';
  showToast(button.classList.contains('liked') ? 'Added to your liked songs' : 'Removed from liked songs');
});
document.getElementById('featuredLike').addEventListener('click', event => {
  event.currentTarget.classList.toggle('liked');
  event.currentTarget.textContent = event.currentTarget.classList.contains('liked') ? '♥' : '♡';
});
setInterval(() => { if (!playing) return; elapsed += 1; if (elapsed >= [188,176,222,211][currentIndex]) updateSong(currentIndex + 1); else paintProgress(); }, 1000);

// Shortcut actions and mood cards
for (const button of document.querySelectorAll('[data-tool]')) {
  button.addEventListener('click', () => {
    const tool = button.dataset.tool;
    if (tool === 'smart' || tool === 'radio') playRandom();
    else if (tool === 'stats') showToast('This week: 6h 24m listened · 32 songs');
    else if (tool === 'explore') document.querySelector('.genre-row').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    else showToast('Your Alex Music library is ready');
  });
}
document.querySelectorAll('.mood-card').forEach(card => card.addEventListener('click', () => {
  const mood = card.dataset.mood;
  const moodSong = mood === 'Late night' ? 2 : mood === 'Road trip' ? 0 : 1;
  updateSong(moodSong);
  showToast(`${mood} mix is on`);
}));
document.getElementById('deviceButton').addEventListener('click', () => showToast('Playing on this device · Phone speaker'));
document.querySelector('.tiny-play').addEventListener('click', () => { updateSong(0); showToast('Playing your liked songs'); });

// Bottom navigation keeps the primary app actions reachable by thumb.
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('current'));
    item.classList.add('current');
    const page = item.dataset.page;
    if (page === 'Home') document.querySelector('.music-app').scrollTo({ top: 0, behavior: 'smooth' });
    else if (page === 'Discover') document.querySelector('.made-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    else if (page === 'Library') document.querySelector('.local-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    else if (page === 'Activity') showToast('Your listening recap is ready');
    else showToast('This device · Phone speaker');
  });
});

// Make the horizontal rails feel natural when dragged on desktop and keyboard accessible.
document.addEventListener('keydown', event => { if (event.key === 'Escape' && searchSheet.classList.contains('open')) closeSearch(); });
updateSong(0, false);
setPlaying(true);

// Spotify Web API integration: public-client OAuth with PKCE, catalog search, official embeds.
const spotifySetupOverlay = document.getElementById('spotifySetup');
const spotifyClientInput = document.getElementById('spotifyClientId');
const spotifySetupStatus = document.getElementById('spotifySetupStatus');
let spotifyClientId = localStorage.getItem('alex-spotify-client-id') || '';
let spotifyAccess = localStorage.getItem('alex-spotify-access-token') || '';
let spotifyRefresh = localStorage.getItem('alex-spotify-refresh-token') || '';
let spotifyExpiresAt = Number(localStorage.getItem('alex-spotify-expires-at') || 0);
let spotifySearchSequence = 0;

function spotifyRedirectUri() { return `${location.origin}${location.pathname}`; }
function setSpotifyConnectionState(connected) {
  const button = document.getElementById('spotifyConnect');
  button.classList.toggle('connected', connected);
  button.setAttribute('aria-label', connected ? 'Spotify connected · manage connection' : 'Connect Spotify');
  button.title = connected ? 'Spotify connected' : 'Connect Spotify';
}
function showSpotifySetup() {
  spotifyClientInput.value = spotifyClientId;
  document.getElementById('redirectUri').textContent = spotifyRedirectUri();
  document.getElementById('disconnectSpotify').hidden = !spotifyRefresh && !spotifyAccess;
  document.getElementById('saveAndConnect').textContent = spotifyAccess ? 'Reconnect Spotify' : 'Save ID & connect Spotify';
  spotifySetupStatus.textContent = spotifyAccess ? 'Spotify is connected in this browser.' : 'You will need a Spotify Client ID from your developer dashboard.';
  spotifySetupOverlay.classList.add('open');
  spotifySetupOverlay.setAttribute('aria-hidden', 'false');
  setTimeout(() => spotifyClientInput.focus(), 50);
}
function hideSpotifySetup() {
  spotifySetupOverlay.classList.remove('open');
  spotifySetupOverlay.setAttribute('aria-hidden', 'true');
}
function encodeBase64Url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}
async function startSpotifyAuthorization() {
  spotifyClientId = spotifyClientInput.value.trim();
  if (!spotifyClientId) {
    spotifySetupStatus.textContent = 'Paste your Spotify Client ID first.';
    spotifyClientInput.focus();
    return;
  }
  localStorage.setItem('alex-spotify-client-id', spotifyClientId);
  const random = new Uint8Array(64); crypto.getRandomValues(random);
  const verifier = encodeBase64Url(random);
  const challenge = encodeBase64Url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  const stateBytes = new Uint8Array(24); crypto.getRandomValues(stateBytes);
  const state = encodeBase64Url(stateBytes);
  sessionStorage.setItem('alex-spotify-pkce-verifier', verifier);
  sessionStorage.setItem('alex-spotify-oauth-state', state);
  const auth = new URL('https://accounts.spotify.com/authorize');
  auth.searchParams.set('client_id', spotifyClientId);
  auth.searchParams.set('response_type', 'code');
  auth.searchParams.set('redirect_uri', spotifyRedirectUri());
  auth.searchParams.set('code_challenge_method', 'S256');
  auth.searchParams.set('code_challenge', challenge);
  auth.searchParams.set('state', state);
  auth.searchParams.set('scope', 'user-read-private user-read-recently-played user-library-read user-library-modify');
  location.assign(auth.toString());
}
async function exchangeSpotifyCode(code) {
  const verifier = sessionStorage.getItem('alex-spotify-pkce-verifier');
  const savedState = sessionStorage.getItem('alex-spotify-oauth-state');
  const returnedState = new URLSearchParams(location.search).get('state');
  if (!verifier || !savedState || returnedState !== savedState) throw new Error('Spotify sign-in state check failed. Please connect again.');
  const body = new URLSearchParams({
    client_id: spotifyClientId,
    grant_type: 'authorization_code',
    code,
    redirect_uri: spotifyRedirectUri(),
    code_verifier: verifier
  });
  const response = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  if (!response.ok) throw new Error(`Spotify token exchange failed (${response.status}). Check the registered redirect URI.`);
  const result = await response.json();
  storeSpotifyTokens(result);
  sessionStorage.removeItem('alex-spotify-pkce-verifier');
  sessionStorage.removeItem('alex-spotify-oauth-state');
  history.replaceState({}, document.title, spotifyRedirectUri());
  setSpotifyConnectionState(true);
  showToast('Spotify connected');
  await loadSpotifyHomeTracks();
}
function storeSpotifyTokens(result) {
  spotifyAccess = result.access_token;
  spotifyExpiresAt = Date.now() + Number(result.expires_in || 3600) * 1000;
  if (result.refresh_token) spotifyRefresh = result.refresh_token;
  localStorage.setItem('alex-spotify-access-token', spotifyAccess);
  localStorage.setItem('alex-spotify-expires-at', String(spotifyExpiresAt));
  if (spotifyRefresh) localStorage.setItem('alex-spotify-refresh-token', spotifyRefresh);
}
async function refreshSpotifyAccess() {
  if (!spotifyRefresh || !spotifyClientId) return null;
  const body = new URLSearchParams({ client_id: spotifyClientId, grant_type: 'refresh_token', refresh_token: spotifyRefresh });
  const response = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  if (!response.ok) {
    spotifyAccess = ''; spotifyRefresh = ''; spotifyExpiresAt = 0;
    localStorage.removeItem('alex-spotify-access-token'); localStorage.removeItem('alex-spotify-refresh-token'); localStorage.removeItem('alex-spotify-expires-at');
    setSpotifyConnectionState(false);
    return null;
  }
  storeSpotifyTokens(await response.json());
  return spotifyAccess;
}
async function getSpotifyAccess() {
  if (spotifyAccess && spotifyExpiresAt > Date.now() + 60000) return spotifyAccess;
  return refreshSpotifyAccess();
}
async function spotifyRequest(path, options = {}) {
  let token = await getSpotifyAccess();
  if (!token) throw new Error('Connect Spotify to search its music catalog.');
  const request = () => fetch(`https://api.spotify.com/v1${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) }
  });
  let response = await request();
  if (response.status === 401) {
    token = await refreshSpotifyAccess();
    if (token) response = await request();
  }
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail.error?.message || `Spotify request failed (${response.status})`);
  }
  if (response.status === 204) return null;
  return response.json();
}
function connectPrompt(message = 'Connect Spotify to search its full music catalog.') {
  const container = document.getElementById('searchResults');
  container.replaceChildren();
  const card = document.createElement('div'); card.className = 'spotify-connect-prompt';
  const mark = document.createElement('span'); mark.className = 'spotify-prompt-mark'; mark.textContent = 'S';
  const heading = document.createElement('strong'); heading.textContent = 'Your Spotify, in Alex Music';
  const copy = document.createElement('p'); copy.textContent = message;
  const button = document.createElement('button'); button.className = 'connect-spotify-button'; button.textContent = 'Connect Spotify'; button.addEventListener('click', showSpotifySetup);
  card.append(mark, heading, copy, button); container.append(card);
}
async function renderSearch(query) {
  const container = document.getElementById('searchResults');
  const sequence = ++spotifySearchSequence;
  container.replaceChildren();
  const token = await getSpotifyAccess();
  if (sequence !== spotifySearchSequence) return;
  if (!token) {
    connectPrompt(query ? 'Sign in to search Spotify tracks, artists, and albums.' : 'Search Spotify’s catalog after connecting your account.');
    return;
  }
  if (!query) {
    const hint = document.createElement('p'); hint.className = 'spotify-search-hint'; hint.textContent = 'Search Spotify’s catalog by track, artist, album, or mood.'; container.append(hint); return;
  }
  const loading = document.createElement('p'); loading.className = 'spotify-search-hint'; loading.textContent = 'Searching Spotify…'; container.append(loading);
  try {
    const params = new URLSearchParams({ q: query, type: 'track', limit: '12', market: 'from_token' });
    const data = await spotifyRequest(`/search?${params}`);
    if (sequence !== spotifySearchSequence) return;
    container.replaceChildren();
    const tracks = data.tracks?.items || [];
    if (!tracks.length) { const empty = document.createElement('p'); empty.className = 'spotify-search-hint'; empty.textContent = 'No Spotify tracks found for that search.'; container.append(empty); return; }
    tracks.forEach(track => {
      spotifyTracksById.set(track.id, track);
      const row = document.createElement('div'); row.className = 'spotify-result-row';
      const select = document.createElement('button'); select.className = 'spotify-result-main'; select.type = 'button';
      const cover = document.createElement('span'); cover.className = 'spotify-result-cover';
      const image = document.createElement('img'); image.alt = ''; image.loading = 'lazy'; image.src = track.album?.images?.[2]?.url || track.album?.images?.[0]?.url || '';
      cover.append(image);
      const copy = document.createElement('span'); copy.className = 'spotify-result-copy';
      const title = document.createElement('strong'); title.textContent = track.name;
      const artist = document.createElement('small'); artist.textContent = `${track.artists.map(item => item.name).join(', ')} · ${track.album.name}`;
      copy.append(title, artist); select.append(cover, copy);
      const duration = document.createElement('span'); duration.className = 'spotify-duration'; duration.textContent = `${Math.floor(track.duration_ms / 60000)}:${String(Math.floor(track.duration_ms / 1000) % 60).padStart(2, '0')}`;
      const link = document.createElement('a'); link.className = 'spotify-open-link'; link.href = track.external_urls.spotify; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.setAttribute('aria-label', `Open ${track.name} in Spotify`); link.textContent = '↗';
      select.addEventListener('click', () => playSpotifyTrack(track));
      row.append(select, duration, link); container.append(row);
    });
  } catch (error) {
    if (sequence !== spotifySearchSequence) return;
    container.replaceChildren();
    const message = document.createElement('p'); message.className = 'spotify-search-hint'; message.textContent = error.message;
    container.append(message);
    if (/connect|token|401/i.test(error.message)) {
      const button = document.createElement('button'); button.className = 'connect-spotify-button'; button.textContent = 'Reconnect Spotify'; button.addEventListener('click', showSpotifySetup); container.append(button);
    }
  }
}
function playSpotifyTrack(track) {
  activeSpotifyTrack = track;
  miniTitle.textContent = track.name;
  miniArtist.textContent = track.artists.map(item => item.name).join(', ');
  miniCover.className = 'mini-art spotify-mini-art';
  miniCover.style.backgroundImage = '';
  miniCover.replaceChildren();
  const imageUrl = track.album?.images?.[2]?.url || track.album?.images?.[0]?.url;
  if (imageUrl) { const image = document.createElement('img'); image.src = imageUrl; image.alt = ''; miniCover.append(image); }
  setPlaying(false);
  progressFill.style.width = '0%';
  if (!searchSheet.classList.contains('open')) openSearch();
  const container = document.getElementById('searchResults');
  container.querySelector('.spotify-embed-wrap')?.remove();
  const embedWrap = document.createElement('div'); embedWrap.className = 'spotify-embed-wrap';
  const embedTitle = document.createElement('strong'); embedTitle.textContent = `Listen to ${track.name}`;
  const frame = document.createElement('iframe');
  frame.title = `Spotify player: ${track.name}`;
  frame.src = `https://open.spotify.com/embed/track/${encodeURIComponent(track.id)}?utm_source=generator&theme=1`;
  frame.loading = 'lazy'; frame.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture'; frame.referrerPolicy = 'strict-origin-when-cross-origin';
  const openLink = document.createElement('a'); openLink.href = track.external_urls.spotify; openLink.target = '_blank'; openLink.rel = 'noopener noreferrer'; openLink.textContent = 'Open in Spotify ↗';
  embedWrap.append(embedTitle, frame, openLink); container.prepend(embedWrap);
  showToast('Spotify player ready · press play in the embedded player');
}
async function loadSpotifyHomeTracks() {
  try {
    const recent = await spotifyRequest('/me/player/recently-played?limit=4');
    let tracks = (recent.items || []).map(item => item.track).filter(Boolean);
    if (!tracks.length) {
      const saved = await spotifyRequest('/me/tracks?limit=4&market=from_token');
      tracks = (saved.items || []).map(item => item.track).filter(Boolean);
    }
    if (!tracks.length) return;
    spotifyHomeTracks = tracks;
    tracks.forEach(track => spotifyTracksById.set(track.id, track));
    const ids = tracks.map(track => track.id).join(',');
    const savedState = await spotifyRequest(`/me/tracks/contains?ids=${encodeURIComponent(ids)}`).catch(() => []);
    tracks.forEach((track, index) => { if (savedState[index]) spotifySavedIds.add(track.id); });
    const list = document.getElementById('trackList'); list.replaceChildren();
    tracks.forEach((track, index) => {
      const row = document.createElement('div'); row.className = 'track-row'; row.tabIndex = 0; row.setAttribute('role', 'button'); row.dataset.spotifyId = track.id; row.dataset.tags = 'Spotify';
      const art = document.createElement('span'); art.className = 'album-cover spotify-home-cover';
      const image = document.createElement('img'); image.alt = ''; image.loading = 'lazy'; image.src = track.album?.images?.[2]?.url || track.album?.images?.[0]?.url || ''; art.append(image);
      const info = document.createElement('span'); info.className = 'track-info';
      const title = document.createElement('strong'); title.textContent = track.name;
      const artist = document.createElement('small'); artist.textContent = track.artists.map(item => item.name).join(', '); info.append(title, artist);
      const duration = document.createElement('span'); duration.className = 'track-duration'; duration.textContent = `${Math.floor(track.duration_ms / 60000)}:${String(Math.floor(track.duration_ms / 1000) % 60).padStart(2, '0')}`;
      const heart = document.createElement('button'); heart.className = `track-heart${spotifySavedIds.has(track.id) ? ' liked' : ''}`; heart.setAttribute('aria-label', `Save ${track.name} to Spotify`); heart.textContent = spotifySavedIds.has(track.id) ? '♥' : '♡';
      const more = document.createElement('span'); more.className = 'more-dots'; more.textContent = '⋮';
      row.append(art, info, duration, heart, more); list.append(row);
    });
    document.querySelector('.section-heading .eyebrow').textContent = 'FROM YOUR SPOTIFY';
  } catch (error) {
    showToast('Spotify connected · search its catalog to get started');
  }
}
async function toggleSpotifySaved(id, button) {
  const wasSaved = spotifySavedIds.has(id);
  try {
    await spotifyRequest(`/me/tracks?ids=${encodeURIComponent(id)}`, { method: wasSaved ? 'DELETE' : 'PUT' });
    if (wasSaved) spotifySavedIds.delete(id); else spotifySavedIds.add(id);
    button.classList.toggle('liked', !wasSaved); button.textContent = wasSaved ? '♡' : '♥';
    button.setAttribute('aria-label', wasSaved ? 'Save track to Spotify' : 'Remove track from Spotify saved songs');
    showToast(wasSaved ? 'Removed from your Spotify saved songs' : 'Saved to your Spotify library');
  } catch (error) { showToast(error.message); }
}

function openSpotifySetup() {
  spotifyClientInput.value = spotifyClientId;
  document.getElementById('redirectUri').textContent = spotifyRedirectUri();
  document.getElementById('disconnectSpotify').hidden = !spotifyAccess && !spotifyRefresh;
  document.getElementById('saveAndConnect').textContent = spotifyAccess ? 'Reconnect Spotify' : 'Save ID & connect Spotify';
  spotifySetupStatus.textContent = spotifyAccess ? 'Spotify is connected in this browser.' : 'You will need a Spotify Client ID from your developer dashboard.';
  spotifySetupOverlay.classList.add('open'); spotifySetupOverlay.setAttribute('aria-hidden', 'false');
  setTimeout(() => spotifyClientInput.focus(), 50);
}
function closeSpotifySetup() { spotifySetupOverlay.classList.remove('open'); spotifySetupOverlay.setAttribute('aria-hidden', 'true'); }
document.getElementById('spotifyConnect').addEventListener('click', openSpotifySetup);
document.getElementById('spotifySetupClose').addEventListener('click', closeSpotifySetup);
spotifySetupOverlay.addEventListener('click', event => { if (event.target === spotifySetupOverlay) closeSpotifySetup(); });
document.getElementById('saveAndConnect').addEventListener('click', startSpotifyAuthorization);
document.getElementById('disconnectSpotify').addEventListener('click', () => {
  ['alex-spotify-access-token','alex-spotify-refresh-token','alex-spotify-expires-at'].forEach(key => localStorage.removeItem(key));
  spotifyAccess = ''; spotifyRefresh = ''; spotifyExpiresAt = 0; spotifyHomeTracks = []; spotifySavedIds.clear();
  setSpotifyConnectionState(false); closeSpotifySetup(); location.reload();
});
document.getElementById('copyRedirect').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(spotifyRedirectUri()); showToast('Redirect URI copied'); }
  catch { showToast('Copy the redirect URI shown above'); }
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeSpotifySetup(); });

async function finishSpotifyCallback() {
  const params = new URLSearchParams(location.search);
  const code = params.get('code');
  const oauthError = params.get('error');
  if (oauthError) { history.replaceState({}, document.title, spotifyRedirectUri()); showToast('Spotify connection was cancelled'); return; }
  if (!code) return;
  try {
    spotifyClientId = localStorage.getItem('alex-spotify-client-id') || '';
    if (!spotifyClientId) throw new Error('Spotify Client ID is missing.');
    await exchangeSpotifyCode(code);
  } catch (error) {
    history.replaceState({}, document.title, spotifyRedirectUri());
    openSpotifySetup(); spotifySetupStatus.textContent = error.message;
  }
}
function openAndroidDiscordSetup() {
  const config = mobileBridgeConfig();
  document.getElementById('discordBridgeUrl').value = config.baseUrl;
  document.getElementById('discordBridgeKey').value = config.key;
  document.getElementById('toggleDiscordBridge').hidden = !config.baseUrl || !config.key;
  document.getElementById('toggleDiscordBridge').textContent = discordPresenceEnabled ? 'Turn bot presence off' : 'Enable bot presence';
  document.getElementById('discordBridgeStatus').textContent = config.baseUrl && config.key
    ? 'Saved bridge settings on this device. Test the connection before enabling presence.'
    : 'Enter the HTTPS URL and access key from your Discord bridge setup.';
  const overlay = document.getElementById('androidDiscordSetup');
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
}
function closeAndroidDiscordSetup() {
  const overlay = document.getElementById('androidDiscordSetup');
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden', 'true');
}
async function saveAndTestDiscordBridge() {
  const status = document.getElementById('discordBridgeStatus');
  const button = document.getElementById('saveDiscordBridge');
  button.disabled = true;
  status.textContent = 'Checking bridge…';
  try {
    const parsed = new URL(document.getElementById('discordBridgeUrl').value.trim());
    if (parsed.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(parsed.hostname)) {
      throw new Error('Use HTTPS for a remote bridge URL.');
    }
    if (parsed.pathname !== '/' || parsed.search || parsed.hash) throw new Error('Enter only the server base URL, without a path.');
    const config = { baseUrl: parsed.origin, key: document.getElementById('discordBridgeKey').value.trim() };
    if (!config.key) throw new Error('Enter the bridge access key.');
    const result = await mobileBridgeRequest('/api/status', null, config);
    if (!result.connected) throw new Error('Discord bot is not connected yet.');
    localStorage.setItem('alex-discord-bridge-url', config.baseUrl);
    localStorage.setItem('alex-discord-bridge-key', config.key);
    discordPresenceEnabled = Boolean(result.enabled);
    localStorage.setItem('alex-discord-presence-enabled', String(discordPresenceEnabled));
    updateDiscordButton();
    document.getElementById('toggleDiscordBridge').hidden = false;
    document.getElementById('toggleDiscordBridge').textContent = discordPresenceEnabled ? 'Turn bot presence off' : 'Enable bot presence';
    status.textContent = 'Connected to your Discord bot bridge.';
    showToast('Discord bot bridge connected');
  } catch (error) {
    status.textContent = error.message || 'Could not reach the Discord bridge.';
  } finally {
    button.disabled = false;
  }
}
async function toggleAndroidDiscordPresence() {
  const statusLabel = document.getElementById('discordBridgeStatus');
  const button = document.getElementById('toggleDiscordBridge');
  button.disabled = true;
  try {
    const status = await mobileBridgeRequest('/api/status');
    const enabled = !status.enabled;
    const track = currentTrackForDiscord();
    const result = await mobileBridgeRequest('/api/presence', { enabled, ...track, playing });
    discordPresenceEnabled = enabled;
    localStorage.setItem('alex-discord-presence-enabled', String(enabled));
    updateDiscordButton();
    button.textContent = enabled ? 'Turn bot presence off' : 'Enable bot presence';
    statusLabel.textContent = enabled ? 'Bot presence is enabled. Song and play state will update as you use Alex Music.' : 'Bot presence is off.';
  } catch (error) {
    statusLabel.textContent = error.message || 'Could not update bot presence.';
  } finally {
    button.disabled = false;
  }
}

setSpotifyConnectionState(Boolean(spotifyAccess));
updateDiscordButton();
document.getElementById('discordRpc').addEventListener('click', async () => {
  if (isNativeAndroid) { openAndroidDiscordSetup(); return; }
  try {
    const statusResponse = await fetch('/api/rpc/status', { cache: 'no-store' });
    if (!statusResponse.ok) throw new Error('Start the desktop helper first: npm run discord:rpc');
    const status = await statusResponse.json();
    if (!status.connected) { showToast('Open Discord desktop, then try again'); return; }
    const enabled = !status.enabled;
    const track = currentTrackForDiscord();
    const response = await fetch('/api/rpc/presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled, ...track, playing })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Discord RPC could not be updated.');
    discordPresenceEnabled = enabled;
    localStorage.setItem('alex-discord-presence-enabled', String(enabled));
    updateDiscordButton();
    showToast(enabled ? 'Discord Rich Presence is on' : 'Discord Rich Presence is off');
  } catch (error) {
    showToast(error.message || 'Start the desktop helper first: npm run discord:rpc');
  }
});
document.getElementById('androidDiscordClose').addEventListener('click', closeAndroidDiscordSetup);
document.getElementById('androidDiscordSetup').addEventListener('click', event => {
  if (event.target.id === 'androidDiscordSetup') closeAndroidDiscordSetup();
});
document.getElementById('saveDiscordBridge').addEventListener('click', saveAndTestDiscordBridge);
document.getElementById('toggleDiscordBridge').addEventListener('click', toggleAndroidDiscordPresence);
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeAndroidDiscordSetup(); });
finishSpotifyCallback();
