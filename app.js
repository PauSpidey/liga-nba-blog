import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getFirestore, collection, addDoc, getDocs,
  query, orderBy, limit, onSnapshot, startAfter, serverTimestamp, Timestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBLNmdl3zORDKiPQG2dxoXMnZHKPXYuE88",
  authDomain: "nba2k-1e930.firebaseapp.com",
  projectId: "nba2k-1e930",
  storageBucket: "nba2k-1e930.firebasestorage.app",
  messagingSenderId: "494567825127",
  appId: "1:494567825127:web:f8360c9cd41577fae14c42",
};

const fbApp = initializeApp(firebaseConfig);
const db   = getFirestore(fbApp);

// ── Estado ──
let currentUser = localStorage.getItem('liga_username') || null;

// ── DOM ──
const modalOverlay     = document.getElementById('modal-overlay');
const usernameInput    = document.getElementById('username-input');
const saveUsernameBtn  = document.getElementById('save-username');
const currentUserName  = document.getElementById('current-user-name');
const changeUserBtn    = document.getElementById('change-user-btn');
const composerAvatar   = document.getElementById('composer-avatar');
const composerUsername = document.getElementById('composer-username');
const postContent      = document.getElementById('post-content');
const charCount        = document.getElementById('char-count');
const submitPostBtn    = document.getElementById('submit-post');
const feed             = document.getElementById('feed');

// ── Helpers ──
const avatarLetter = name => (name || '?').trim().charAt(0).toUpperCase();

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatDate(ts) {
  const d = ts?.toDate ? ts.toDate() : new Date();
  return d.toLocaleDateString('es-ES', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function renderPost(post) {
  const card = document.createElement('div');
  card.className = 'post-card';
  card.dataset.id = post.id;
  card.innerHTML = `
    <div class="post-header">
      <div class="avatar">${avatarLetter(post.username)}</div>
      <div class="post-user">
        <span class="post-username">${escapeHtml(post.username)}</span>
        <span class="post-date">${formatDate(post.created_at)}</span>
      </div>
    </div>
    <div class="post-content">${escapeHtml(post.content)}</div>
  `;
  return card;
}

// ── Modal username ──
function showModal() {
  modalOverlay.classList.remove('hidden');
  usernameInput.value = '';
  saveUsernameBtn.disabled = true;
  setTimeout(() => usernameInput.focus(), 50);
}

function hideModal() { modalOverlay.classList.add('hidden'); }

function setUser(name) {
  currentUser = name.trim();
  localStorage.setItem('liga_username', currentUser);
  currentUserName.textContent  = currentUser;
  composerAvatar.textContent   = avatarLetter(currentUser);
  composerUsername.textContent = currentUser;
  submitPostBtn.disabled = postContent.value.trim().length === 0;
  hideModal();
}

usernameInput.addEventListener('input', () => {
  saveUsernameBtn.disabled = usernameInput.value.trim().length < 2;
});
usernameInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !saveUsernameBtn.disabled) saveUsernameBtn.click();
});
saveUsernameBtn.addEventListener('click', () => {
  if (usernameInput.value.trim().length >= 2) setUser(usernameInput.value);
});
changeUserBtn.addEventListener('click', showModal);

// ── Composer ──
postContent.addEventListener('input', () => {
  const len = postContent.value.length;
  charCount.textContent = `${len} / 1000`;
  submitPostBtn.disabled = len === 0 || !currentUser;
});

submitPostBtn.addEventListener('click', async () => {
  const content = postContent.value.trim();
  if (!content || !currentUser) return;

  submitPostBtn.disabled = true;
  submitPostBtn.classList.add('loading');
  submitPostBtn.textContent = 'Publicando...';

  try {
    await addDoc(collection(db, 'posts'), {
      username: currentUser,
      content,
      created_at: serverTimestamp(),
    });
    postContent.value = '';
    charCount.textContent = '0 / 1000';
  } catch (err) {
    alert('Error al publicar. Intenta de nuevo.');
    console.error(err);
  }

  submitPostBtn.classList.remove('loading');
  submitPostBtn.textContent = 'Publicar 🏀';
  submitPostBtn.disabled = true;
});

// ── Feed ──
async function initFeed() {
  const postsRef = collection(db, 'posts');
  const q = query(postsRef, orderBy('created_at', 'desc'), limit(100));

  const snapshot = await getDocs(q);
  feed.innerHTML = '';
  if (snapshot.empty) {
    feed.innerHTML = '<div class="empty-state">Nadie ha publicado todavía. ¡Sé el primero! 🏀</div>';
  } else {
    snapshot.forEach(doc => feed.appendChild(renderPost({ id: doc.id, ...doc.data() })));
  }

  // Escucha posts nuevos en tiempo real
  const now   = Timestamp.now();
  const newQ  = query(postsRef, orderBy('created_at'), startAfter(now));
  onSnapshot(newQ, snap => {
    snap.docChanges().forEach(change => {
      if (change.type === 'added') {
        feed.querySelector('.empty-state')?.remove();
        feed.prepend(renderPost({ id: change.doc.id, ...change.doc.data() }));
      }
    });
  });
}

// ── Arranque ──
if (!currentUser) showModal(); else setUser(currentUser);
initFeed();
