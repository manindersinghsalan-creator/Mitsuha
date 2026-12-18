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
const miniTitle = document.getElementById('miniTitle');
const miniArtist = document.getElementById('miniArtist');
const miniCover = document.getElementById('miniCover');
const miniPlay = document.getElementById('miniPlay');
const progressFill = document.getElementById('progressFill');
const toast = document.getElementById('toast');
let toastTimer;

// Hide the mock status inset inside the native wrapper; Android draws its real system status bar.
if (window.Capacitor && window.Capacitor.isNativePlatform?.()) document.body.classList.add('native-android');

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2100);
}
function setPlaying(next) {
  playing = next;
  miniPlay.innerHTML = playing ? '<span class="pause-bars"><i></i><i></i></span>' : '<span class="play-triangle mini-triangle"></span>';
  miniPlay.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  document.getElementById('featuredPlay').innerHTML = playing ? '<span class="pause-bars"><i></i><i></i></span>' : '<span class="play-triangle"></span>';
  document.getElementById('featuredPlay').setAttribute('aria-label', playing ? 'Pause Daily mix' : 'Play Daily mix');
  document.getElementById('miniPlayer').classList.toggle('paused', !playing);
}
function updateSong(index, start = true) {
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
    const index = Number(row.dataset.track);
    if (liked.has(index)) liked.delete(index); else liked.add(index);
    heart.classList.toggle('liked', liked.has(index));
    heart.textContent = liked.has(index) ? '♥' : '♡';
    updateSavedCount();
    return;
  }
  if (event.target.closest('.more-dots')) { event.stopPropagation(); showToast('Track options · coming soon'); return; }
  const row = event.target.closest('.track-row');
  if (row) { updateSong(Number(row.dataset.track)); showToast(`Playing ${songs[currentIndex].title}`); }
});
trackList.addEventListener('keydown', event => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.track-row')) { event.preventDefault(); updateSong(Number(event.target.dataset.track)); }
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

// Player controls are visual prototype controls; a streaming/audio service is not connected yet.
miniPlay.addEventListener('click', () => setPlaying(!playing));
document.getElementById('featuredPlay').addEventListener('click', () => { if (currentIndex !== 0) updateSong(0); else setPlaying(!playing); });
document.getElementById('miniNext').addEventListener('click', () => { const nextIndex = (currentIndex + 1) % songs.length; updateSong(nextIndex); showToast(`Up next · ${songs[nextIndex].title}`); });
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
