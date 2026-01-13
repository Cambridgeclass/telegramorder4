require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs');
const path = require('path');

// --- Configuration ---
const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
    console.error('ERROR: TELEGRAM_BOT_TOKEN is not defined in .env file');
    process.exit(1);
}

const adminChatId = process.env.ADMIN_CHAT_ID;
if (!adminChatId) {
    console.error('WARNING: ADMIN_CHAT_ID is not defined in .env file. Order notifications will not be sent.');
}

const bot = new TelegramBot(token, { polling: true });

// Menu Configuration
const MENU = [
    { id: 'barak', name: 'Barak 0.5', price: 30000, currency: 'сум' },
    { id: 'Xamir', name: 'Xamir 1kg', price: 18000, currency: 'сум' },
    { id: 'Lagman', name: 'Lagman 1kg', price: 19000, currency: 'сум' },
    { id: 'Galupsi', name: 'Galupsi 0.5kg', price: 35000, currency: 'сум' },
    { id: 'Kotlet', name: 'Kotlet 1kg', price: 70000, currency: 'сум' },
    { id: 'Frikadelki', name: 'Frikadelki 1kg', price: 60000, currency: 'сум' }
];

// Rate Limiting Config
// Limit: 3 orders per 10 minutes
const RATE_LIMIT_COUNT = 3;
const RATE_LIMIT_WINDOW = 10 * 60 * 1000; // 10 minutes in ms

// State Management (In-memory for simplicity)
const userStates = {}; // { chatId: { step, orderData } }
const userHistory = {}; // { userId: [timestamp1, timestamp2, ...] }

// Steps
const STEPS = {
    WAITING_FOR_MENU: 3,
    WAITING_FOR_NAME: 4,
    WAITING_FOR_SHOP_NAME: 5,
    WAITING_FOR_PHONE: 2,
    WAITING_FOR_LOCATION: 1
};

// File to store orders
const DATA_DIR = path.join(__dirname, 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR);
}

// --- Helper Functions ---

// Check Rate Limit
function checkRateLimit(userId) {
    const now = Date.now();
    if (!userHistory[userId]) {
        userHistory[userId] = [];
    }

    // Filter out old timestamps
    userHistory[userId] = userHistory[userId].filter(timestamp => now - timestamp < RATE_LIMIT_WINDOW);

    return userHistory[userId].length < RATE_LIMIT_COUNT;
}

// Record Order for Rate Limit
function recordOrderTimestamp(userId) {
    if (!userHistory[userId]) {
        userHistory[userId] = [];
    }
    userHistory[userId].push(Date.now());
}

// Save Order to File
function saveOrder(order) {
    let orders = [];
    if (fs.existsSync(ORDERS_FILE)) {
        try {
            orders = JSON.parse(fs.readFileSync(ORDERS_FILE));
        } catch (e) {
            console.error('Error reading orders file:', e);
        }
    }
    orders.push(order);
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2));
    console.log('New order saved:', order);
}

// --- Bot Logic ---

// Helper to get Menu Keyboard
function getMenuKeyboard() {
    const menuKeyboard = MENU.map(item => [{
        text: `${item.name} - ${item.price.toLocaleString()} ${item.currency}`,
        callback_data: item.id
    }]);
    menuKeyboard.push([{
        text: "🛒 Корзина / Оформить",
        callback_data: 'view_cart'
    }]);
    return menuKeyboard;
}

// Start Command
bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;

    // Reset state
    userStates[chatId] = {
        step: STEPS.WAITING_FOR_NAME,
        orderData: {
            userId: userId,
            username: msg.from.username || 'No Username',
            orderDate: new Date().toISOString()
        },
        cart: []
    };

    bot.sendMessage(chatId, "Добро пожаловать! Введите имя заказчика:");
});

// Handle Callback Queries (Menu Selection)
bot.on('callback_query', (query) => {
    const chatId = query.message.chat.id;
    const data = query.data;
    const state = userStates[chatId];

    console.log(`[Callback] Chat: ${chatId}, Data: ${data}`);
    if (state) console.log(`[Callback] Step: ${state.step}`);
    else console.log(`[Callback] State is undefined`);

    if (!state || state.step !== STEPS.WAITING_FOR_MENU) {
        console.log(`[Callback] Invalid state or step. Expected ${STEPS.WAITING_FOR_MENU}, Got ${state ? state.step : 'null'}`);
        bot.answerCallbackQuery(query.id, { text: "Пожалуйста, начните заново с /start" });
        return;
    }

    // 1. View Cart
    if (data === 'view_cart') {
        if (!state.cart || state.cart.length === 0) {
            bot.answerCallbackQuery(query.id, { text: "Корзина пуста!" });
            return;
        }

        let cartText = "🛒 Ваша корзина:\n\n";
        let total = 0;
        const currency = state.cart[0].currency; // Assuming same currency

        // Aggregate items
        const aggregatedCart = {};
        state.cart.forEach(item => {
            if (!aggregatedCart[item.id]) {
                aggregatedCart[item.id] = { ...item, quantity: 0 };
            }
            aggregatedCart[item.id].quantity += 1;
        });

        Object.values(aggregatedCart).forEach(item => {
            const itemTotal = item.price * item.quantity;
            total += itemTotal;
            cartText += `${item.name} x${item.quantity} = ${itemTotal.toLocaleString()} ${item.currency}\n`;
        });

        cartText += `\nИтого: ${total.toLocaleString()} ${currency}`;

        bot.sendMessage(chatId, cartText, {
            reply_markup: {
                inline_keyboard: [
                    [{ text: "✅ Оформить заказ", callback_data: 'checkout_cart' }],
                    [{ text: "🗑 Очистить", callback_data: 'clear_cart' }],
                    [{ text: "⬅️ Меню", callback_data: 'back_to_menu' }]
                ]
            }
        });
        bot.answerCallbackQuery(query.id);
        return;
    }

    // 2. Checkout
    if (data === 'checkout_cart') {
        if (!state.cart || state.cart.length === 0) {
            bot.answerCallbackQuery(query.id, { text: "Корзина пуста!" });
            return;
        }

        // Calculate Total stored in state for final saving
        let total = 0;
        state.cart.forEach(item => total += item.price);
        state.orderData.total = total;
        state.orderData.currency = state.cart[0].currency;

        // Move to Phone step
        state.step = STEPS.WAITING_FOR_PHONE;
        bot.sendMessage(chatId, "Спасибо. Теперь отправьте ваш номер телефона (или напишите его).", {
            reply_markup: {
                keyboard: [[{
                    text: "Отправить мой номер",
                    request_contact: true
                }]],
                one_time_keyboard: true,
                resize_keyboard: true
            }
        });
        bot.answerCallbackQuery(query.id);
        return;
    }

    // 3. Clear Cart
    if (data === 'clear_cart') {
        state.cart = [];
        bot.answerCallbackQuery(query.id, { text: "Корзина очищена" });
        bot.sendMessage(chatId, "Корзина очищена. Выберите товар из меню:"); // Ideally show menu again or just confirm
        return;
    }

    // 4. Back to Menu
    if (data === 'back_to_menu') {
        bot.sendMessage(chatId, "Выберите товар из меню:", {
            reply_markup: {
                inline_keyboard: getMenuKeyboard()
            }
        });
        bot.answerCallbackQuery(query.id);
        return;
    }

    // 5. Add Item
    const selectedItem = MENU.find(item => item.id === data);
    if (selectedItem) {
        state.cart.push(selectedItem);
        bot.answerCallbackQuery(query.id, { text: `Добавлено: ${selectedItem.name}` });
    }
});

// Handle Messages
bot.on('message', (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const text = msg.text;

    // Ignore commands like /start
    if (text === '/start') return;

    const state = userStates[chatId];
    if (!state) {
        bot.sendMessage(chatId, "Напишите /start для начала оформления заказа.");
        return;
    }

    // Step 1: Name
    if (state.step === STEPS.WAITING_FOR_NAME) {
        state.orderData.customerName = text;
        state.step = STEPS.WAITING_FOR_SHOP_NAME;
        bot.sendMessage(chatId, "Введите имя магазина:");
        return;
    }

    // Step 2: Shop Name
    if (state.step === STEPS.WAITING_FOR_SHOP_NAME) {
        state.orderData.shopName = text;
        state.step = STEPS.WAITING_FOR_MENU;

        bot.sendMessage(chatId, "Теперь выберите товар из меню:", {
            reply_markup: {
                inline_keyboard: getMenuKeyboard()
            }
        });
        return;
    }

    // Step 3: Phone
    if (state.step === STEPS.WAITING_FOR_PHONE) {
        if (msg.contact) {
            state.orderData.phone = msg.contact.phone_number;
        } else {
            state.orderData.phone = text;
        }

        state.step = STEPS.WAITING_FOR_LOCATION;
        bot.sendMessage(chatId, "Пожалуйста, отправьте вашу геолокацию или напишите адрес вручную.");
        return;
    }

    // Step 4: Location (Finalize)
    if (state.step === STEPS.WAITING_FOR_LOCATION) {
        if (msg.location) {
            state.orderData.location = `Lat: ${msg.location.latitude}, Long: ${msg.location.longitude}`;
        } else {
            state.orderData.location = text;
        }

        // Enforce Rate Limit before finalizing
        if (!checkRateLimit(userId)) {
            bot.sendMessage(chatId, "⚠️ Вы превысили лимит заказов (максимум 3 заказа за 10 минут). Пожалуйста, подождите немного.");
            delete userStates[chatId]; // Clear state
            return;
        }

        // Finalize Order
        // Add items to orderData
        state.orderData.items = state.cart.map(item => ({
            id: item.id,
            name: item.name,
            price: item.price,
            currency: item.currency
        }));

        recordOrderTimestamp(userId);
        saveOrder(state.orderData);

        // Generate Order Summary
        let orderSummary = "✅ Ваш заказ принят!\n\n";
        // Aggregate for display
        const aggregatedCart = {};
        state.cart.forEach(item => {
            if (!aggregatedCart[item.id]) {
                aggregatedCart[item.id] = { ...item, quantity: 0 };
            }
            aggregatedCart[item.id].quantity += 1;
        });

        Object.values(aggregatedCart).forEach(item => {
            orderSummary += `${item.name} x${item.quantity}\n`;
        });

        orderSummary += `\nИтого: ${state.orderData.total.toLocaleString()} ${state.orderData.currency}\n`;
        orderSummary += `\nЗаказчик: ${state.orderData.customerName}`;
        orderSummary += `\nМагазин: ${state.orderData.shopName}`;
        orderSummary += `\nТелефон: ${state.orderData.phone}`;
        orderSummary += `\nАдрес/Локация: ${state.orderData.location}`;
        orderSummary += `\n\nСпасибо за заказ!`;

        bot.sendMessage(chatId, orderSummary, {
            reply_markup: { remove_keyboard: true }
        });

        // Notify admin via Telegram
        if (adminChatId) {
            let adminNotification = "🔔 НОВЫЙ ЗАКАЗ!\n\n";
            adminNotification += `👤 Заказчик: ${state.orderData.customerName}\n`;
            adminNotification += `🏪 Магазин: ${state.orderData.shopName}\n`;
            adminNotification += `📱 Телефон: ${state.orderData.phone}\n`;
            adminNotification += `📍 Адрес: ${state.orderData.location}\n\n`;
            adminNotification += "📦 Товары:\n";

            // Aggregate items for admin notification
            const aggregatedForAdmin = {};
            state.cart.forEach(item => {
                if (!aggregatedForAdmin[item.id]) {
                    aggregatedForAdmin[item.id] = { ...item, quantity: 0 };
                }
                aggregatedForAdmin[item.id].quantity += 1;
            });

            Object.values(aggregatedForAdmin).forEach(item => {
                const itemTotal = item.price * item.quantity;
                adminNotification += `  • ${item.name} x${item.quantity} = ${itemTotal.toLocaleString()} ${item.currency}\n`;
            });

            adminNotification += `\n💰 Итого: ${state.orderData.total.toLocaleString()} ${state.orderData.currency}\n`;
            adminNotification += `\n🆔 User ID: ${state.orderData.userId}\n`;
            adminNotification += `👤 Username: @${state.orderData.username}\n`;
            adminNotification += `📅 Дата: ${new Date(state.orderData.orderDate).toLocaleString('ru-RU')}`;

            bot.sendMessage(adminChatId, adminNotification)
                .then(() => {
                    console.log('Order notification sent to admin');
                })
                .catch((error) => {
                    console.error('Error sending notification to admin:', error);
                });
        } else {
            console.log('Admin chat ID not configured. Order logged to console only.');
            console.log(`New Order from ${state.orderData.username}: ${JSON.stringify(state.orderData)} `);
        }

        delete userStates[chatId]; // Clear state
        return;
    }
});

console.log("Bot is running...");
