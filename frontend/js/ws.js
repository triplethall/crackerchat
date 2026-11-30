import { WS_URL } from './config.js';

let ws = null;                 // текущее соединение
let reconnectTimer = null;     // отложенная попытка переподключиться
let reconnectDelay = 1000;     // пауза перед следующей попыткой, мс
let closedByUs = false;        // true, если закрыли сами и переподключаться не надо

const MAX_RECONNECT_DELAY = 15000;

// Подключиться к чату. onMessage – что делать с каждым прилетевшим сообщением.
export function connectChat(onMessage) {
    closedByUs = false;
    ws = new WebSocket(WS_URL);

    ws.onopen = () => {
        // Соединились – пауза переподключения снова минимальная.
        reconnectDelay = 1000;
        console.log('чат: подключился');
    };

    ws.onmessage = (event) => {
        // event.data – всегда строка. Превращаем в объект; если сервер прислал
        // не JSON (такого быть не должно, но сеть – сеть), не даём уронить страницу.
        try {
            const message = JSON.parse(event.data);
            onMessage(message);
        } catch (error) {
            console.error('чат: пришёл не-JSON', event.data, error);
        }
    };

    ws.onclose = () => {
        if (closedByUs) return;
        // Соединение потеряно (бэк перезапустили, интернет моргнул).
        // Пробуем снова через паузу; с каждой неудачей пауза растёт.
        console.log(`чат: соединение потеряно, переподключение через ${reconnectDelay / 1000} с`);
        clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(() => connectChat(onMessage), reconnectDelay);
        reconnectDelay = Math.min(reconnectDelay * 2, MAX_RECONNECT_DELAY);
    };

    ws.onerror = () => {
        // onclose после ошибки сработает сам – здесь делать ничего не надо,
        // а закрываем явно, чтобы не зависеть от браузера.
        ws.close();
    };
}

// Отключиться и НЕ переподключаться (например, уходим со страницы чата).
export function disconnectChat() {
    closedByUs = true;
    clearTimeout(reconnectTimer);
    if (ws) ws.close();
}