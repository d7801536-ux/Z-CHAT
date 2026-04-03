// =====================================================================
// Z CHAT - CYBERPUNK SOCIAL NETWORK
// =====================================================================

// Firebase Configuration
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged, signOut, GoogleAuthProvider, signInWithPopup } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getDatabase, ref, push, onValue, remove, serverTimestamp, set, onDisconnect, get, update } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";
// 🔥 ADDED STORAGE IMPORTS
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js";

const firebaseConfig = {
    apiKey: "AIzaSyAhZXEXJmLaxcnz7nTKuwhDhSuYQSKtBQs",
    authDomain: "z-chat11.firebaseapp.com",
    databaseURL: "https://z-chat11-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "z-chat11",
    storageBucket: "z-chat11.firebasestorage.app",
    messagingSenderId: "373379915510",
    appId: "1:373379915510:web:8b4b4502f6facb40c6d6d7"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const storage = getStorage(app); // Initialize Storage

// =====================================================================
// APP STATE & DOM ELEMENTS
// =====================================================================
let currentUsername = localStorage.getItem('zchat_username') || null;
let currentChatId = null; 
let currentChatType = null; 
let messagesData = [];

// Arrays to power our new Discord-style system
let friendsList = [];
let groupsList = [];
let chatsList = [];
let mySentRequests = {};
let myIncomingRequests = {};

let typingTimeouts = {};
let isOnline = false;

// DOM Elements
const authScreen = document.getElementById('auth-screen');
const appScreen = document.getElementById('app-screen');
const usernameInput = document.getElementById('username-input');
const loginBtn = document.getElementById('login-btn');
const googleLoginBtn = document.getElementById('google-login-btn');
const displayUsername = document.getElementById('display-username');
const profileAvatar = document.getElementById('profile-avatar');
const statusBtn = document.getElementById('status-btn');
const streakCounter = document.getElementById('streak-counter');

// Sidebar
const mobileMenuToggle = document.getElementById('mobile-menu-toggle');
const sidebar = document.getElementById('sidebar');
const tabChats = document.getElementById('tab-chats');
const tabGroups = document.getElementById('tab-groups');
const tabFriends = document.getElementById('tab-friends');
const searchInput = document.getElementById('search-input');
const chatsListEl = document.getElementById('chats-list');
const groupsListEl = document.getElementById('groups-list');
const friendsListEl = document.getElementById('friends-list');
const createGroupBtn = document.getElementById('create-group-btn');
const zScannerBtn = document.getElementById('z-scanner-btn');

// Chat Area
const chatName = document.getElementById('chat-name');
const chatStatus = document.getElementById('chat-status');
const chatAvatar = document.getElementById('chat-avatar');
const messagesContainer = document.getElementById('messages-container');
const typingIndicator = document.getElementById('typing-indicator');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const emojiBtn = document.getElementById('emoji-btn');
const imageBtn = document.getElementById('image-btn');
const emojiPicker = document.getElementById('emoji-picker');

// Modals
const statusModal = document.getElementById('status-modal');
const scannerModal = document.getElementById('scanner-modal');
const closeStatusModal = document.getElementById('close-status-modal');
const closeScannerModal = document.getElementById('close-scanner-modal');
const statusInput = document.getElementById('status-input');
const saveStatusBtn = document.getElementById('save-status-btn');
const quickStatusBtns = document.querySelectorAll('.quick-status-btn');

// Sounds & Media
const notifySound = document.getElementById('notify-sound');
const imageUploadInput = document.getElementById('image-upload-input');
const themeSwitcherBtn = document.getElementById('theme-switcher-btn');

let currentTheme = localStorage.getItem('zchat_theme') || 'neon';

// =====================================================================
// UTILITY FUNCTIONS
// =====================================================================
function showAuthScreen() {
    authScreen.classList.remove('hidden');
    appScreen.classList.add('hidden');
}

function showAppScreen() {
    authScreen.classList.add('hidden');
    appScreen.classList.remove('hidden');
    applyTheme(currentTheme);
    updateStreak();
    loadUserData();
    setupPresence();
}

function updateStreak() {
    const lastDate = localStorage.getItem('zchat_last_login');
    const today = new Date().toDateString();
    let streak = parseInt(localStorage.getItem('zchat_streak')) || 0;

    if (lastDate !== today) {
        streak++;
        localStorage.setItem('zchat_last_login', today);
        localStorage.setItem('zchat_streak', streak);
    }
    streakCounter.innerHTML = `🔥 ${streak}`;
}

function generateChatId(user1, user2) {
    return [user1, user2].sort().join('_');
}

function formatTime(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showNotification(message, type = 'info') {
    const toast = document.createElement('div');
    toast.textContent = message;
    toast.className = `glass-card p-3 rounded-xl text-sm fixed bottom-6 right-6 z-50 font-bold border transition-all duration-300 animate-fade-in ${
        type === 'error' ? 'text-red-400 border-red-500/30' : 
        type === 'success' ? 'text-green-400 border-green-500/30' : 
        'text-cyan-100 border-cyan-500/30'
    } shadow-lg`;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function applyTheme(theme) {
    currentTheme = theme;
    localStorage.setItem('zchat_theme', theme);
    // Preserved original theme logic
}

// =====================================================================
// AUTHENTICATION
// =====================================================================
onAuthStateChanged(auth, async (user) => {
    if (user && currentUsername) {
        isOnline = true;
        showAppScreen();
    } else {
        isOnline = false;
        showAuthScreen();
    }
});

loginBtn.addEventListener('click', async () => {
    const name = usernameInput.value.trim();

    if (name.length < 3 || name.length > 20 || !/^[a-zA-Z0-9_-]+$/.test(name)) {
        usernameInput.classList.add('border-red-500');
        showNotification('Invalid username', 'error');
        return;
    }

    usernameInput.classList.remove('border-red-500');
    loginBtn.disabled = true;
    loginBtn.innerHTML = '<div class="animate-spin rounded-full h-5 w-5 border-b-2 border-cyan-400"></div>';

    try {
        currentUsername = name;
        localStorage.setItem('zchat_username', name);
        await signInAnonymously(auth);
    } catch (error) {
        showNotification("Authentication failed", 'error');
        loginBtn.disabled = false;
        loginBtn.textContent = 'Enter Z Chat';
    }
});

googleLoginBtn.addEventListener('click', async () => {
    const provider = new GoogleAuthProvider();
    googleLoginBtn.disabled = true;
    googleLoginBtn.innerHTML = '<div class="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>';

    try {
        const result = await signInWithPopup(auth, provider);
        const user = result.user;

        if (user?.displayName) {
            currentUsername = user.displayName.replace(/\s+/g, '_').toLowerCase();
        } else if (user?.email) {
            currentUsername = user.email.split('@')[0];
        } else {
            currentUsername = `google_${user.uid.substring(0, 8)}`;
        }

        localStorage.setItem('zchat_username', currentUsername);
        showAppScreen();
    } catch (error) {
        showNotification('Google sign-in failed', 'error');
        googleLoginBtn.disabled = false;
        googleLoginBtn.innerHTML = 'Continue with Google';
    }
});

// =====================================================================
// PRESENCE & USER SYSTEM (TASK 1)
// =====================================================================
function setupPresence() {
    if (!currentUsername) return;

    const userRef = ref(db, `users/${currentUsername}`);
    const connectionsRef = ref(db, `users/${currentUsername}/connections`);
    const lastOnlineRef = ref(db, `users/${currentUsername}/lastOnline`);

    // Master user record for searching
    update(userRef, {
        username: currentUsername,
        status: 'online',
        profilePic: '⚡', // Default, can be upgraded later
        lastOnline: serverTimestamp()
    });

    const connectedRef = ref(db, '.info/connected');
    onValue(connectedRef, (snap) => {
        if (snap.val() === true) {
            const con = push(connectionsRef);
            onDisconnect(con).remove();
            set(con, true);
            onDisconnect(lastOnlineRef).set(serverTimestamp());
            onDisconnect(ref(db, `users/${currentUsername}/status`)).set('offline');
        }
    });
}

function loadUserData() {
    if (!currentUsername) return;
    displayUsername.textContent = currentUsername;

    // Load incoming friend requests
    onValue(ref(db, `friendRequests/${currentUsername}`), (snap) => {
        myIncomingRequests = snap.val() || {};
        updateFriendsList();
    });

    // Load outgoing sent requests
    onValue(ref(db, `sentRequests/${currentUsername}`), (snap) => {
        mySentRequests = snap.val() || {};
    });

    // Load friends
    onValue(ref(db, `friends/${currentUsername}`), (snapshot) => {
        friendsList = [];
        snapshot.forEach((child) => {
            friendsList.push(child.key);
        });
        updateFriendsList();
        updateChatsList();
    });

    // Load groups
    onValue(ref(db, `userGroups/${currentUsername}`), (snapshot) => {
        groupsList = [];
        snapshot.forEach((child) => {
            groupsList.push({
                id: child.key,
                ...child.val()
            });
        });
        updateGroupsList();
        updateChatsList();
    });
}

// =====================================================================
// SIDEBAR & FRIEND SYSTEM (TASK 2)
// =====================================================================
mobileMenuToggle.addEventListener('click', () => {
    sidebar.classList.toggle('-translate-x-full');
});

tabChats.addEventListener('click', () => setActiveTab('chats'));
tabGroups.addEventListener('click', () => setActiveTab('groups'));
tabFriends.addEventListener('click', () => setActiveTab('friends'));

function setActiveTab(tab) {
    [tabChats, tabGroups, tabFriends].forEach(t => {
        t.classList.remove('text-cyan-400', 'border-cyan-500');
        t.classList.add('text-cyan-400/70', 'border-transparent');
    });

    chatsListEl.classList.add('hidden');
    groupsListEl.classList.add('hidden');
    friendsListEl.classList.add('hidden');

    if (tab === 'chats') {
        tabChats.classList.add('text-cyan-400', 'border-cyan-500');
        tabChats.classList.remove('text-cyan-400/70', 'border-transparent');
        chatsListEl.classList.remove('hidden');
    } else if (tab === 'groups') {
        tabGroups.classList.add('text-cyan-400', 'border-cyan-500');
        tabGroups.classList.remove('text-cyan-400/70', 'border-transparent');
        groupsListEl.classList.remove('hidden');
    } else if (tab === 'friends') {
        tabFriends.classList.add('text-cyan-400', 'border-cyan-500');
        tabFriends.classList.remove('text-cyan-400/70', 'border-transparent');
        friendsListEl.classList.remove('hidden');
    }
}

// Global Username Search
searchInput.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase().trim();
    
    if (!friendsListEl.classList.contains('hidden') && query.length >= 2) {
        searchGlobalUsers(query);
    } else if (!friendsListEl.classList.contains('hidden') && query.length < 2) {
        updateFriendsList(); // Restore default friend view
    } else {
        filterLocalLists(query); // Fallback local filter for chats/groups
    }
});

function searchGlobalUsers(query) {
    friendsListEl.innerHTML = '<div class="text-cyan-400/50 text-center py-8 animate-pulse">Searching Network...</div>';

    get(ref(db, 'users')).then((snapshot) => {
        friendsListEl.innerHTML = '';
        renderIncomingRequests(); // Keep pending requests visible at the top

        const resultsContainer = document.createElement('div');
        resultsContainer.className = 'mt-4 border-t border-cyan-500/20 pt-4';
        resultsContainer.innerHTML = '<h4 class="text-xs text-cyan-400/50 uppercase tracking-widest mb-2 px-2">Search Results</h4>';
        
        let found = false;

        snapshot.forEach(child => {
            const user = child.val();
            const username = user.username || child.key;

            if (username.toLowerCase().includes(query) && username !== currentUsername) {
                found = true;
                const isFriend = friendsList.includes(username);
                const isSent = mySentRequests[username];
                const isIncoming = myIncomingRequests[username];

                let btnHtml = '';
                if (isFriend) {
                    btnHtml = `<span class="text-xs text-cyan-500 font-bold bg-cyan-500/10 px-3 py-1.5 rounded-lg border border-cyan-500/30">Friends</span>`;
                } else if (isSent) {
                    btnHtml = `<span class="text-xs text-orange-400 font-bold bg-orange-400/10 px-3 py-1.5 rounded-lg border border-orange-500/30">Request Sent</span>`;
                } else if (isIncoming) {
                    btnHtml = `<button onclick="acceptRequest('${username}')" class="text-xs text-green-400 font-bold hover:bg-green-400/20 bg-green-400/10 px-3 py-1.5 rounded-lg border border-green-500/30 transition-colors">Accept</button>`;
                } else {
                    btnHtml = `<button onclick="sendRequest('${username}')" class="text-xs text-purple-400 font-bold hover:bg-purple-400/20 bg-purple-400/10 px-3 py-1.5 rounded-lg border border-purple-500/30 transition-colors shadow-[0_0_10px_rgba(168,85,247,0.2)]">Add Friend</button>`;
                }

                const item = document.createElement('div');
                item.className = 'flex items-center justify-between p-3 glass-btn rounded-xl mb-2 hover:shadow-cyan-500/20';
                item.innerHTML = `
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-400 to-cyan-500 flex items-center justify-center text-sm font-bold shadow-md text-white">
                            ${(user.profilePic !== '⚡' ? user.profilePic : username.charAt(0).toUpperCase())}
                        </div>
                        <div class="text-cyan-100 font-bold text-sm">${username}</div>
                    </div>
                    <div>${btnHtml}</div>
                `;
                resultsContainer.appendChild(item);
            }
        });

        if (found) friendsListEl.appendChild(resultsContainer);
        else friendsListEl.innerHTML += '<div class="text-cyan-400/50 text-center py-4 text-sm">No users found on the network.</div>';
    });
}

function filterLocalLists(query) {
    const chatItems = chatsListEl.querySelectorAll('.chat-item');
    chatItems.forEach(item => {
        item.style.display = item.textContent.toLowerCase().includes(query) ? 'block' : 'none';
    });
    const groupItems = groupsListEl.querySelectorAll('.group-item');
    groupItems.forEach(item => {
        item.style.display = item.textContent.toLowerCase().includes(query) ? 'block' : 'none';
    });
}

function renderIncomingRequests() {
    if (!myIncomingRequests || Object.keys(myIncomingRequests).length === 0) return;

    const reqContainer = document.createElement('div');
    reqContainer.className = 'mb-4';
    reqContainer.innerHTML = '<h4 class="text-xs text-yellow-400/70 uppercase tracking-widest mb-2 px-2">Pending Requests</h4>';

    Object.keys(myIncomingRequests).forEach(sender => {
        const item = document.createElement('div');
        item.className = 'flex items-center justify-between p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl mb-2';
        item.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-sm font-bold shadow-md text-black">
                    ${sender.charAt(0).toUpperCase()}
                </div>
                <div class="text-yellow-100 font-bold text-sm">${sender}</div>
            </div>
            <div class="flex gap-2">
                <button onclick="acceptRequest('${sender}')" class="p-2 bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/40 transition" title="Accept">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
                </button>
                <button onclick="rejectRequest('${sender}')" class="p-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/40 transition" title="Reject">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                </button>
            </div>
        `;
        reqContainer.appendChild(item);
    });
    friendsListEl.appendChild(reqContainer);
}

function updateFriendsList() {
    if (searchInput.value.trim().length >= 2 && !friendsListEl.classList.contains('hidden')) {
        searchGlobalUsers(searchInput.value.trim());
        return;
    }

    friendsListEl.innerHTML = '';
    renderIncomingRequests();

    if (friendsList.length === 0 && Object.keys(myIncomingRequests).length === 0) {
        friendsListEl.innerHTML = '<div class="text-cyan-400/50 text-center py-8">No friends yet. Use search to add friends!</div>';
        return;
    }

    if (friendsList.length > 0) {
        const friendsContainer = document.createElement('div');
        friendsContainer.innerHTML = '<h4 class="text-xs text-cyan-400/50 uppercase tracking-widest mb-2 px-2">My Friends</h4>';

        friendsList.forEach(friend => {
            const friendItem = document.createElement('div');
            friendItem.className = 'friend-item glass-btn p-3 rounded-xl cursor-pointer hover:shadow-lg hover:shadow-cyan-500/30 transition-all mb-2';
            friendItem.innerHTML = `
                <div class="flex items-center justify-between">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-400 to-cyan-500 flex items-center justify-center text-sm font-bold text-white shadow-md">
                            ${friend.charAt(0).toUpperCase()}
                        </div>
                        <div>
                            <div class="text-cyan-100 font-bold">${friend}</div>
                            <div class="text-cyan-300/70 text-xs">Click to chat</div>
                        </div>
                    </div>
                    <button onclick="event.stopPropagation(); removeFriend('${friend}')" class="text-red-400/50 hover:text-red-400 transition-colors p-2" title="Remove Friend">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                    </button>
                </div>
            `;
            friendItem.addEventListener('click', () => openPrivateChat(friend));
            friendsContainer.appendChild(friendItem);
        });
        friendsListEl.appendChild(friendsContainer);
    }
}

// Exposed Window functions for inline HTML triggers
window.sendRequest = async (target) => {
    await set(ref(db, `friendRequests/${target}/${currentUsername}`), true);
    await set(ref(db, `sentRequests/${currentUsername}/${target}`), true);
    showNotification(`Friend request sent to ${target}`, 'success');
    searchInput.dispatchEvent(new Event('input')); // Re-trigger search
};

window.acceptRequest = async (sender) => {
    await set(ref(db, `friends/${currentUsername}/${sender}`), true);
    await set(ref(db, `friends/${sender}/${currentUsername}`), true);
    await remove(ref(db, `friendRequests/${currentUsername}/${sender}`));
    await remove(ref(db, `sentRequests/${sender}/${currentUsername}`));
    showNotification(`You are now friends with ${sender}`, 'success');
    updateFriendsList();
    if (searchInput.value.trim().length >= 2) searchInput.dispatchEvent(new Event('input'));
};

window.rejectRequest = async (sender) => {
    await remove(ref(db, `friendRequests/${currentUsername}/${sender}`));
    await remove(ref(db, `sentRequests/${sender}/${currentUsername}`));
    updateFriendsList();
};

window.removeFriend = async (friendUsername) => {
    if (!confirm(`Remove ${friendUsername} from your friends list?`)) return;
    await remove(ref(db, `friends/${currentUsername}/${friendUsername}`));
    await remove(ref(db, `friends/${friendUsername}/${currentUsername}`));
    showNotification(`${friendUsername} removed`, 'info');
};

function updateGroupsList() {
    groupsListEl.innerHTML = '';
    if (groupsList.length === 0) {
        groupsListEl.innerHTML = '<div class="text-cyan-400/50 text-center py-8">No groups yet</div>';
        return;
    }
    groupsList.forEach(group => {
        const groupItem = document.createElement('div');
        groupItem.className = 'group-item glass-btn p-3 rounded-xl cursor-pointer hover:shadow-lg hover:shadow-purple-500/30 transition-all mb-2';
        groupItem.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-400 to-pink-500 flex items-center justify-center text-sm font-bold text-white shadow-md">👥</div>
                <div>
                    <div class="text-cyan-100 font-bold">${group.name || group.id}</div>
                    <div class="text-cyan-300/70 text-xs">Group Chat</div>
                </div>
            </div>
        `;
        groupItem.addEventListener('click', () => openGroupChat(group.id));
        groupsListEl.appendChild(groupItem);
    });
}

function updateChatsList() {
    chatsListEl.innerHTML = '';
    chatsList = [...friendsList.map(f => ({ type: 'private', id: f, name: f })),
                 ...groupsList.map(g => ({ type: 'group', id: g.id, name: g.name || g.id }))];

    if (chatsList.length === 0) {
        chatsListEl.innerHTML = '<div class="text-cyan-400/50 text-center py-8">No active chats</div>';
        return;
    }

    chatsList.forEach(chat => {
        const chatItem = document.createElement('div');
        chatItem.className = `chat-item glass-btn p-3 rounded-xl cursor-pointer hover:shadow-lg transition-all mb-2 ${
            currentChatId && currentChatId.includes(chat.id) ? 'shadow-cyan-500/30 border-cyan-500/50 bg-cyan-500/10' : 'hover:shadow-cyan-500/30'
        }`;
        chatItem.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br ${chat.type==='private' ? 'from-cyan-400 to-purple-500' : 'from-purple-400 to-pink-500'} flex items-center justify-center text-sm font-bold text-white shadow-md">
                    ${chat.type === 'private' ? chat.name.charAt(0).toUpperCase() : '👥'}
                </div>
                <div class="flex-1">
                    <div class="text-cyan-100 font-bold">${chat.name}</div>
                    <div class="text-cyan-300/50 text-xs truncate">Click to open</div>
                </div>
            </div>
        `;
        chatItem.addEventListener('click', () => {
            if (chat.type === 'private') openPrivateChat(chat.id);
            else openGroupChat(chat.id);
        });
        chatsListEl.appendChild(chatItem);
    });
}

// =====================================================================
// CHAT MANAGEMENT & IMAGE UPLOAD (TASK 3 & 4)
// =====================================================================
function openPrivateChat(friendUsername) {
    currentChatId = generateChatId(currentUsername, friendUsername);
    currentChatType = 'private';

    chatName.textContent = friendUsername;
    chatStatus.textContent = 'Encrypted Private Line';
    chatAvatar.innerHTML = friendUsername.charAt(0).toUpperCase();

    sidebar.classList.add('-translate-x-full');
    loadMessages();
    setupTypingListener();
    updateChatsList(); // refreshing selection highlights
}

function openGroupChat(groupId) {
    currentChatId = groupId;
    currentChatType = 'group';

    const group = groupsList.find(g => g.id === groupId);
    chatName.textContent = group?.name || groupId;
    chatStatus.textContent = `Group Terminal`;
    chatAvatar.innerHTML = '👥';

    sidebar.classList.add('-translate-x-full');
    loadMessages();
    setupTypingListener();
    updateChatsList();
}

function loadMessages() {
    if (!currentChatId) return;
    messagesContainer.innerHTML = '';
    messagesData = [];

    const messagesRef = ref(db, `messages/${currentChatId}`);
    onValue(messagesRef, (snapshot) => {
        messagesContainer.innerHTML = '';
        messagesData = [];
        snapshot.forEach((childSnapshot) => {
            const message = childSnapshot.val();
            message.id = childSnapshot.key;
            messagesData.push(message);
            renderMessage(message);
        });
        scrollToBottom();
    });
}

function renderMessage(message) {
    const isOwn = message.sender === currentUsername;
    const messageEl = document.createElement('div');
    messageEl.className = `flex ${isOwn ? 'justify-end' : 'justify-start'} mb-4 animate-message`;

    let contentHtml = '';
    
    // Safety handling for both Text and Image objects
    if (message.type === 'image' || message.imageUrl) {
        contentHtml += `<div class="mb-2"><img src="${escapeHtml(message.imageUrl)}" alt="Image" class="w-full max-w-[240px] h-auto max-h-[250px] object-cover rounded-xl border border-cyan-400/20 shadow-md cursor-pointer hover:opacity-90 transition-opacity" onclick="window.open(this.src, '_blank')" /></div>`;
    }
    
    if (message.text) {
        contentHtml += `<div class="text-cyan-100 whitespace-pre-wrap leading-relaxed">${escapeHtml(message.text)}</div>`;
    }

    const actionButtons = isOwn ? `
        <div class="mt-2 flex gap-2 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
            ${message.type !== 'image' ? `<button onclick="startEditMessage('${message.id}')" class="text-cyan-400/50 text-xs hover:text-cyan-300">Edit</button>` : ''}
            <button onclick="deleteMsg('${message.id}')" class="text-red-400/50 text-xs hover:text-red-400">Delete</button>
        </div>
    ` : '';

    messageEl.innerHTML = `
        <div class="max-w-[75%] group">
            ${!isOwn ? `<div class="text-cyan-300/70 text-xs mb-1 ml-1 font-bold tracking-wider">${message.sender}</div>` : ''}
            <div class="message-bubble-${isOwn ? 'own' : 'other'} p-3.5 rounded-2xl relative shadow-[0_4px_15px_rgba(0,0,0,0.2)] border border-white/5">
                ${contentHtml}
                <div class="text-cyan-300/40 text-[10px] mt-1.5 ${isOwn ? 'text-right' : 'text-left'} font-mono">${formatTime(message.timestamp)}</div>
                ${actionButtons}
            </div>
        </div>
    `;

    messagesContainer.appendChild(messageEl);
}

function scrollToBottom() {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// -- IMAGE PREVIEW SYSTEM UI --
const chatFooter = document.querySelector('footer');
chatFooter.style.position = 'relative';

const previewContainer = document.createElement('div');
previewContainer.id = 'image-preview-container';
previewContainer.className = 'hidden absolute bottom-full left-0 mb-3 ml-4 p-2 bg-black/95 rounded-xl border border-cyan-500/50 shadow-[0_0_20px_rgba(0,255,255,0.2)] flex items-start gap-2 z-50 backdrop-blur-md';
previewContainer.innerHTML = `
    <img id="image-preview-img" class="h-24 w-auto rounded-lg object-cover border border-white/10" />
    <button id="cancel-image-btn" class="text-white bg-red-500/80 hover:bg-red-500 rounded-full p-1.5 transition-colors shadow-lg shadow-red-500/20">
        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M6 18L18 6M6 6l12 12"></path></svg>
    </button>
`;
chatFooter.appendChild(previewContainer);

let selectedImageFile = null;

imageBtn.addEventListener('click', () => {
    imageUploadInput.click();
});

imageUploadInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
        showNotification('Invalid format. Please select an image file.', 'error');
        return;
    }

    selectedImageFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
        document.getElementById('image-preview-img').src = e.target.result;
        previewContainer.classList.remove('hidden');
        messageInput.focus();
    };
    reader.readAsDataURL(file);
});

document.getElementById('cancel-image-btn').addEventListener('click', () => {
    selectedImageFile = null;
    imageUploadInput.value = '';
    previewContainer.classList.add('hidden');
});

// -- SENDING MESSAGES --
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

async function sendMessage() {
    if (!currentChatId) return;

    const text = messageInput.value.trim();
    const file = selectedImageFile;

    if (!text && !file) return;

    // Fast UI reset
    messageInput.value = '';
    previewContainer.classList.add('hidden');
    selectedImageFile = null;
    imageUploadInput.value = '';
    sendBtn.innerHTML = '<div class="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>';
    sendBtn.disabled = true;

    try {
        const message = {
            sender: currentUsername,
            timestamp: Date.now()
        };

        if (file) {
            // Upload Image to Firebase Storage
            const safeName = file.name.replace(/[^a-zA-Z0-9.]/g, '_');
            const fileRef = storageRef(storage, `chat_images/${currentChatId}/${Date.now()}_${safeName}`);
            await uploadBytes(fileRef, file);
            const url = await getDownloadURL(fileRef);

            message.type = 'image';
            message.imageUrl = url;
            if (text) message.text = text; // Captions supported
        } else {
            message.type = 'text';
            message.text = text;
        }

        await push(ref(db, `messages/${currentChatId}`), message);
        notifySound.play().catch(() => {});
        stopTyping();
    } catch (error) {
        console.error('Failed to send:', error);
        showNotification('Failed to send message. Check connection.', 'error');
    } finally {
        sendBtn.innerHTML = `<svg class="w-6 h-6 group-hover:rotate-12 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"></path></svg>`;
        sendBtn.disabled = false;
        messageInput.focus();
    }
}

window.deleteMsg = async (messageId) => {
    if (!currentChatId || !messageId) return;
    if (!confirm('Delete this message permanently?')) return;
    try {
        await remove(ref(db, `messages/${currentChatId}/${messageId}`));
    } catch (err) {
        showNotification('Failed to delete', 'error');
    }
};

let editingMessageId = null;
function startEditMessage(messageId) {
    const msg = messagesData.find(m => m.id === messageId);
    if (!msg || msg.sender !== currentUsername || msg.type === 'image') return;
    editingMessageId = messageId;
    messageInput.value = msg.text;
    messageInput.focus();
}

async function saveEditMessage() {
    if (!editingMessageId || !currentChatId) return;
    const text = messageInput.value.trim();
    if (!text) return;

    try {
        await update(ref(db, `messages/${currentChatId}/${editingMessageId}`), { text });
        editingMessageId = null;
        messageInput.value = '';
    } catch (error) {
        showNotification('Failed to edit', 'error');
    }
}

sendBtn.addEventListener('click', () => {
    if (editingMessageId) saveEditMessage();
    else sendMessage();
});

// =====================================================================
// TYPING INDICATOR
// =====================================================================
messageInput.addEventListener('input', () => currentChatId && startTyping());

function startTyping() {
    if (!currentChatId) return;
    set(ref(db, `typing/${currentChatId}/${currentUsername}`), true);
    clearTimeout(typingTimeouts[currentChatId]);
    typingTimeouts[currentChatId] = setTimeout(stopTyping, 2000);
}

function stopTyping() {
    if (!currentChatId) return;
    remove(ref(db, `typing/${currentChatId}/${currentUsername}`));
}

function setupTypingListener() {
    if (!currentChatId) return;
    onValue(ref(db, `typing/${currentChatId}`), (snapshot) => {
        const typingUsers = [];
        snapshot.forEach((child) => {
            if (child.key !== currentUsername) typingUsers.push(child.key);
        });

        if (typingUsers.length > 0) {
            typingIndicator.innerHTML = `
                <div class="flex items-center gap-2">
                    <div class="flex space-x-1"><div class="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce"></div><div class="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce delay-100"></div><div class="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce delay-200"></div></div>
                    <span class="text-xs font-bold tracking-wider">${typingUsers.join(', ')} typing...</span>
                </div>`;
            typingIndicator.classList.remove('hidden');
        } else {
            typingIndicator.classList.add('hidden');
        }
    });
}

// =====================================================================
// EMOJI PICKER
// =====================================================================
emojiBtn.addEventListener('click', () => emojiPicker.classList.toggle('hidden'));
document.addEventListener('click', (e) => {
    if (!emojiBtn.contains(e.target) && !emojiPicker.contains(e.target)) {
        emojiPicker.classList.add('hidden');
    }
});
document.querySelectorAll('.emoji-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        messageInput.value += btn.textContent;
        emojiPicker.classList.add('hidden');
        messageInput.focus();
    });
});

// =====================================================================
// STATUS MANAGEMENT
// =====================================================================
statusBtn.addEventListener('click', () => statusModal.classList.remove('hidden'));
closeStatusModal.addEventListener('click', () => statusModal.classList.add('hidden'));

saveStatusBtn.addEventListener('click', async () => {
    const status = statusInput.value.trim();
    if (!currentUsername) return;
    try {
        await set(ref(db, `userStatus/${currentUsername}`), { status, timestamp: serverTimestamp() });
        statusBtn.textContent = status || 'Set status...';
        statusModal.classList.add('hidden');
        showNotification('Status updated!', 'success');
    } catch (error) {
        showNotification('Failed to update status', 'error');
    }
});
quickStatusBtns.forEach(btn => btn.addEventListener('click', () => statusInput.value = btn.dataset.status));

// =====================================================================
// Z-SCANNER
// =====================================================================
zScannerBtn.addEventListener('click', () => {
    scannerModal.classList.remove('hidden');
    if (messagesData.length === 0) return;
    
    const userCounts = {};
    messagesData.forEach(msg => { if (msg.sender !== currentUsername) userCounts[msg.sender] = (userCounts[msg.sender] || 0) + 1; });
    const mostActive = Object.entries(userCounts).sort((a, b) => b[1] - a[1])[0];
    document.getElementById('scanner-active-friend').textContent = mostActive ? `${mostActive[0]} (${mostActive[1]} msg)` : 'N/A';

    const recent = messagesData.slice(-10).map(m => m.text || 'Image').join(' ').substring(0, 100);
    document.getElementById('scanner-summary').textContent = recent || 'No texts';
});
closeScannerModal.addEventListener('click', () => scannerModal.classList.add('hidden'));

// =====================================================================
// GROUP CREATION
// =====================================================================
createGroupBtn.addEventListener('click', async () => {
    const name = prompt('Enter group name:');
    if (!name?.trim() || !currentUsername) return;
    try {
        const groupId = `group_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        await set(ref(db, `groups/${groupId}`), { id: groupId, name: name.trim(), creator: currentUsername, members: { [currentUsername]: true } });
        await set(ref(db, `userGroups/${currentUsername}/${groupId}`), { name: name.trim(), joinedAt: serverTimestamp() });
        showNotification('Group created!', 'success');
    } catch (error) {
        showNotification('Group creation failed', 'error');
    }
});

// =====================================================================
// INITIALIZATION
// =====================================================================
document.addEventListener('DOMContentLoaded', () => {
    setActiveTab('chats');
    if (currentUsername) signInAnonymously(auth).catch(() => showAuthScreen());
});