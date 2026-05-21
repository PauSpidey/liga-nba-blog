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
const db    = getFirestore(fbApp);

const IMGBB_KEY = '4cc9dadc480900e02ed6276d7927c6c9';

async function uploadToImgBB(file) {
  const formData = new FormData();
  formData.append('image', file);
  const res  = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_KEY}`, { method: 'POST', body: formData });
  const data = await res.json();
  if (!data.success) throw new Error('Error al subir imagen');
  return data.data.url;
}

// ── Estado ──
let currentUser  = localStorage.getItem('liga_username') || null;
let selectedFile = null;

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
const fileInput        = document.getElementById('file-input');
const attachBtn        = document.getElementById('attach-btn');
const imagePreview     = document.getElementById('image-preview');
const previewImg       = document.getElementById('preview-img');
const removeImageBtn   = document.getElementById('remove-image');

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

function canSubmit() {
  return currentUser && (postContent.value.trim().length > 0 || selectedFile !== null);
}

function renderPost(post) {
  const card = document.createElement('div');
  card.className = 'post-card';
  card.dataset.id = post.id;
  const imgHtml = post.imageUrl
    ? `<img class="post-image" src="${post.imageUrl}" alt="imagen" loading="lazy">`
    : '';
  const textHtml = post.content
    ? `<div class="post-content">${escapeHtml(post.content)}</div>`
    : '';
  card.innerHTML = `
    <div class="post-header">
      <div class="avatar">${avatarLetter(post.username)}</div>
      <div class="post-user">
        <span class="post-username">${escapeHtml(post.username)}</span>
        <span class="post-date">${formatDate(post.created_at)}</span>
      </div>
    </div>
    ${textHtml}
    ${imgHtml}
  `;
  return card;
}

// ── Imagen en composer ──
attachBtn.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 8 * 1024 * 1024) {
    alert('La imagen no puede superar 8 MB.');
    fileInput.value = '';
    return;
  }
  selectedFile = file;
  previewImg.src = URL.createObjectURL(file);
  imagePreview.classList.remove('hidden');
  submitPostBtn.disabled = !canSubmit();
});

removeImageBtn.addEventListener('click', () => {
  URL.revokeObjectURL(previewImg.src);
  selectedFile = null;
  fileInput.value = '';
  previewImg.src = '';
  imagePreview.classList.add('hidden');
  submitPostBtn.disabled = !canSubmit();
});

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
  submitPostBtn.disabled = !canSubmit();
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
  submitPostBtn.disabled = !canSubmit();
});

submitPostBtn.addEventListener('click', async () => {
  if (!canSubmit()) return;

  submitPostBtn.disabled = true;
  submitPostBtn.classList.add('loading');
  submitPostBtn.textContent = 'Publicando...';

  try {
    let imageUrl = null;

    if (selectedFile) {
      imageUrl = await uploadToImgBB(selectedFile);
    }

    await addDoc(collection(db, 'posts'), {
      username: currentUser,
      content: postContent.value.trim(),
      imageUrl,
      created_at: serverTimestamp(),
    });

    postContent.value = '';
    charCount.textContent = '0 / 1000';
    if (selectedFile) {
      URL.revokeObjectURL(previewImg.src);
      selectedFile = null;
      fileInput.value = '';
      previewImg.src = '';
      imagePreview.classList.add('hidden');
    }
  } catch (err) {
    alert('Error al publicar. Intenta de nuevo.');
    console.error(err);
  }

  submitPostBtn.classList.remove('loading');
  submitPostBtn.textContent = 'Publicar 🏀';
  submitPostBtn.disabled = !canSubmit();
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

  const now  = Timestamp.now();
  const newQ = query(postsRef, orderBy('created_at'), startAfter(now));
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
