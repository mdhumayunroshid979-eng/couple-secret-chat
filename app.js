let currentMode = 'create';
let currentRoom = '';
let currentUser = '';

const $ = (id) => document.getElementById(id);
const roomsKey = 'coupleSecretRooms';
const broadcast = 'BroadcastChannel' in window ? new BroadcastChannel('couple-chat') : null;

function readRooms() {
    try { return JSON.parse(localStorage.getItem(roomsKey)) || {}; }
    catch (_) { return {}; }
}

function writeRooms(rooms) {
    localStorage.setItem(roomsKey, JSON.stringify(rooms));
    if (broadcast) broadcast.postMessage({ type: 'rooms-updated' });
}

function switchTab(mode) {
    currentMode = mode;
    $('tabCreate').classList.toggle('active', mode === 'create');
    $('tabJoin').classList.toggle('active', mode === 'join');
    $('actionBtn').textContent = mode === 'create' ? 'Create & Enter Room 💌' : 'Join Room 💞';
    hideError();
}

function showError(message) {
    $('errorText').textContent = message;
    $('errorText').style.display = 'block';
}

function hideError() {
    $('errorText').style.display = 'none';
}

async function handleRoomAction() {
    const name = $('userNameInput').value.trim();
    const room = $('roomIdInput').value.trim();
    const password = $('roomPassInput').value;

    if (!name) return showError('Please enter your name.');
    if (!room) return showError('Please enter a room ID.');
    if (password.length < 4) return showError('Password must be at least 4 characters.');

    const rooms = readRooms();
    if (currentMode === 'create') {
        if (rooms[room]) return showError('This room already exists. Choose another ID or use Join Room.');
        rooms[room] = { password, messages: [], createdAt: Date.now() };
        writeRooms(rooms);
    } else {
        if (!rooms[room]) return showError('Room not found on this browser.');
        if (rooms[room].password !== password) return showError('Incorrect room password.');
    }

    enterRoom(room, name);
}

function enterRoom(room, name) {
    currentRoom = room;
    currentUser = name;
    $('authCard').style.display = 'none';
    $('chatScreen').style.display = 'flex';
    $('headerRoomName').textContent = `Room: ${room}`;
    $('headerUserName').textContent = `● ${name} is here`;
    renderMessages();
    $('messageInput').focus();
}

function escapeHtml(text) {
    const span = document.createElement('span');
    span.textContent = text;
    return span.innerHTML;
}

function renderMessages() {
    const room = readRooms()[currentRoom];
    const box = $('chatBox');
    box.innerHTML = '';

    if (!room) {
        box.innerHTML = '<div class="notice">This room no longer exists.</div>';
        return;
    }

    if (!room.messages.length) {
        box.innerHTML = '<div class="notice">Start the conversation with a little message 💕</div>';
    }

    room.messages.forEach((message) => {
        const div = document.createElement('div');
        div.className = `message ${message.sender === currentUser ? 'sent' : 'received'}`;
        div.innerHTML = `
            <span class="sender-label">${escapeHtml(message.sender)}</span>
            ${escapeHtml(message.text)}
            <span class="time">${new Date(message.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        `;
        box.appendChild(div);
    });
    box.scrollTop = box.scrollHeight;
}

function sendMessage() {
    const input = $('messageInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    sendQuick(text);
}

function sendQuick(text) {
    if (!currentRoom) return;
    const rooms = readRooms();
    const room = rooms[currentRoom];
    if (!room) return;
    room.messages = room.messages || [];
    room.messages.push({ sender: currentUser, text, time: Date.now() });
    writeRooms(rooms);
    renderMessages();
}

function sendAtoZ() {
    sendQuick('A, B, C… let’s play the A-Z love game! 💕');
}

function handleEnter(event) {
    if (event.key === 'Enter') sendMessage();
}

function exitRoom() {
    currentRoom = '';
    currentUser = '';
    $('chatScreen').style.display = 'none';
    $('authCard').style.display = 'block';
    $('roomPassInput').value = '';
}

function deleteCurrentRoom() {
    if (!currentRoom) return;
    if (!confirm(`Delete room "${currentRoom}"?`)) return;
    const rooms = readRooms();
    delete rooms[currentRoom];
    writeRooms(rooms);
    exitRoom();
}

function showCopyModal(shareText, shareLink) {
    let modal = $('shareModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'shareModal';
        modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px;z-index:9999;';
        modal.innerHTML = `
            <div style="background:#fff;width:100%;max-width:360px;border-radius:18px;padding:18px;text-align:left;box-shadow:0 12px 30px rgba(0,0,0,.25)">
                <h3 style="color:#ff4b6e;font-size:16px;margin-bottom:8px">Share Room Link</h3>
                <textarea id="shareTextArea" readonly style="width:100%;height:95px;border:1.5px solid #ffd6e0;border-radius:12px;padding:10px;font-size:13px;resize:none"></textarea>
                <div style="display:flex;gap:8px;margin-top:12px">
                    <button id="copyModalBtn" style="flex:1;background:#ff4b6e;color:#fff;border:none;padding:10px;border-radius:10px;font-weight:bold;cursor:pointer">Copy All</button>
                    <button id="closeModalBtn" style="background:#ffeef2;color:#ff4b6e;border:none;padding:10px 14px;border-radius:10px;font-weight:bold;cursor:pointer">Close</button>
                </div>
            </div>`;
        document.body.appendChild(modal);
        modal.querySelector('#closeModalBtn').onclick = () => { modal.style.display = 'none'; };
    }

    const textarea = modal.querySelector('#shareTextArea');
    textarea.value = `${shareText}\n\nDirect Link: ${shareLink}`;
    modal.style.display = 'flex';
    textarea.focus();
    textarea.select();
    modal.querySelector('#copyModalBtn').onclick = async () => {
        textarea.select();
        textarea.setSelectionRange(0, textarea.value.length);
        try { await navigator.clipboard.writeText(textarea.value); }
        catch (_) { document.execCommand('copy'); }
        alert('Full invite text and link copied!');
    };
}

async function shareRoom() {
    const baseUrl = window.location.href.split('?')[0];
    const shareLink = `${baseUrl}?room=${encodeURIComponent(currentRoom)}`;
    const text = `💕 Come join our private chat room!\n🔗 Link: ${shareLink}\n🆔 Room ID: ${currentRoom}`;
    if (navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(text);
            alert('Full room link and ID copied! (Share the password separately)');
            return;
        } catch (_) {}
    }
    showCopyModal(text, shareLink);
}

window.switchTab = switchTab;
window.handleRoomAction = handleRoomAction;
window.sendMessage = sendMessage;
window.sendQuick = sendQuick;
window.sendAtoZ = sendAtoZ;
window.handleEnter = handleEnter;
window.exitRoom = exitRoom;
window.deleteCurrentRoom = deleteCurrentRoom;
window.shareRoom = shareRoom;

window.addEventListener('storage', (event) => {
    if (event.key === roomsKey && currentRoom) renderMessages();
});
if (broadcast) broadcast.onmessage = () => {
    if (currentRoom) renderMessages();
};

const linkedRoom = new URLSearchParams(window.location.search).get('room');
if (linkedRoom) {
    $('roomIdInput').value = linkedRoom;
    switchTab('join');
}
