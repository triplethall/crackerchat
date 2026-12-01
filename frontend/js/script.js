import { getMessages, sendMessage } from './api.js';
import { connectChat } from './ws.js';

const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const chatMessages = document.getElementById('chat-messages');

const shownIds = new Set();       // все уже нарисованные id
const myMessageIds = new Set();   // id своих сообщений 
let isSending = false;            // идёт POST — откладываем отрисовку из ws
let pendingWsMessages = [];       // сообщения из ws, пришедшие во время POST

function formatTime(isoDate) {
    return new Date(isoDate).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function renderMessage(message, mine = false) {
    if (shownIds.has(message.id)) return;
    shownIds.add(message.id);

    const messageDiv = document.createElement('div');
    messageDiv.classList.add('message', mine ? 'outgoing' : 'incoming');

    const p = document.createElement('p');
    p.textContent = message.text;

    const time = document.createElement('span');
    time.classList = 'message-time';
    time.textContent = formatTime(message.date);

    messageDiv.append(p, time);
    chatMessages.appendChild(messageDiv);
}

async function loadMessages() {
    const data = await getMessages();
    const messages = data.results.slice().reverse();
    for (const message of messages) {
        renderMessage(message);
    }
    scrollToBottom();
}

function makeObject(text) {
    return text.split('\n')[0].slice(0, 255);
}

async function handleSend() {
    const text = messageInput.value.trim();
    if (text === '') return;

    messageInput.value = '';
    sendBtn.disabled = true;
    isSending = true;

    try {
        const message = await sendMessage({ object: makeObject(text), text });

        // Запоминаем id — теперь при отрисовке из ws это сообщение будет справа
        myMessageIds.add(message.id);
        renderMessage(message, true);
        scrollToBottom();
    } catch (error) {
        console.error(error);
        messageInput.value = text;
        alert(`Не получилось отправить.\n${error.message}`);
    } finally {
        sendBtn.disabled = false;
        isSending = false;

        // Теперь обрабатываем сообщения, пришедшие по ws, пока шёл POST
        for (const m of pendingWsMessages) {
            renderMessage(m, myMessageIds.has(m.id));
        }
        pendingWsMessages = [];
        scrollToBottom();
    }
}

sendBtn.addEventListener('click', handleSend);
messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        handleSend();
    }
});

loadMessages().catch((error) => {
    console.error(error);
    alert(`Не получилось загрузить сообщения.\n${error.message}`);
});

// Вебсокет
connectChat((message) => {
    // Если идёт отправка — откладываем, чтобы не нарисовать своё сообщение слева
    if (isSending) {
        pendingWsMessages.push(message);
        return;
    }
    renderMessage(message, myMessageIds.has(message.id));
    scrollToBottom();
});

// --- Смена темы ----
const themeToggleBtn = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');
const currentTheme = localStorage.getItem('theme');
if (currentTheme === 'dark') {
    document.body.classList.add('dark-theme');
    themeIcon.src = 'assets/moon.svg';
}

themeToggleBtn.addEventListener('click', () => {
    document.body.classList.toggle('dark-theme');
    if (document.body.classList.contains('dark-theme')) {
        themeIcon.src = 'assets/moon.svg';
        localStorage.setItem('theme', 'dark');
    } else {
        themeIcon.src = 'assets/sun.svg';
        localStorage.setItem('theme', 'light');
    }
});