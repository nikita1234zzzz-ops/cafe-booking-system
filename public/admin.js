// Подключение к WebSocket
const socket = io();

// Глобальные переменные
let bookings = [];
let tableStatuses = {};
let currentFilter = { status: 'all', date: '' };

// Инициализация при загрузке
document.addEventListener('DOMContentLoaded', () => {
    loadBookings();
    loadTables();
    setupEventListeners();
    setupWebSocket();
});

// Загрузка бронирований
async function loadBookings() {
    try {
        const response = await fetch('/api/admin/bookings');
        bookings = await response.json();
        updateStats();
        renderBookings();
    } catch (error) {
        console.error('Ошибка загрузки бронирований:', error);
    }
}

// Загрузка статуса столов
async function loadTables() {
    try {
        const response = await fetch('/api/tables');
        tableStatuses = await response.json();
        renderTables();
    } catch (error) {
        console.error('Ошибка загрузки столов:', error);
    }
}

// Обновление статистики
function updateStats() {
    const today = new Date().toISOString().split('T')[0];
    
    const confirmed = bookings.filter(b => b.status === 'confirmed').length;
    const pending = bookings.filter(b => b.status === 'pending').length;
    const todayBookings = bookings.filter(b => b.date === today).length;
    
    document.getElementById('confirmedCount').textContent = confirmed;
    document.getElementById('pendingCount').textContent = pending;
    document.getElementById('todayCount').textContent = todayBookings;
    document.getElementById('notificationCount').textContent = pending;
}

// Рендеринг таблицы бронирований
function renderBookings() {
    const tbody = document.getElementById('bookingsTableBody');
    
    let filteredBookings = bookings;
    
    // Фильтрация по статусу
    if (currentFilter.status !== 'all') {
        filteredBookings = filteredBookings.filter(b => b.status === currentFilter.status);
    }
    
    // Фильтрация по дате
    if (currentFilter.date) {
        filteredBookings = filteredBookings.filter(b => b.date === currentFilter.date);
    }
    
    if (filteredBookings.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="no-data">Нет бронирований</td></tr>';
        return;
    }
    
    // Сортировка по дате (новые сначала)
    filteredBookings.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    tbody.innerHTML = filteredBookings.map(booking => `
        <tr>
            <td>#${booking.id.slice(-6)}</td>
            <td>Столик ${booking.tableNumber}</td>
            <td>${booking.firstName} ${booking.lastName}</td>
            <td>${booking.phone}</td>
            <td>${formatDate(booking.date)}</td>
            <td>${booking.time}</td>
            <td>${booking.guests}</td>
            <td>
                <span class="status-badge ${booking.status}">
                    ${getStatusText(booking.status)}
                </span>
            </td>
            <td>
                <div class="action-buttons">
                    ${booking.status === 'pending' ? `
                        <button class="action-btn confirm" onclick="updateBookingStatus('${booking.id}', 'confirmed')">
                            ✓ Подтвердить
                        </button>
                        <button class="action-btn reject" onclick="updateBookingStatus('${booking.id}', 'rejected')">
                            ✗ Отклонить
                        </button>
                    ` : ''}
                    <button class="action-btn view" onclick="showBookingDetails('${booking.id}')">
                        👁 Детали
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

// Рендеринг карточек столов
function renderTables() {
    const grid = document.getElementById('tablesGrid');
    
    const tableConfigs = [
        { id: 1, capacity: 2, location: 'У окна' },
        { id: 2, capacity: 2, location: 'У окна' },
        { id: 3, capacity: 4, location: 'У окна' },
        { id: 4, capacity: 2, location: 'Центр зала' },
        { id: 5, capacity: 4, location: 'Центр зала' },
        { id: 6, capacity: 4, location: 'Центр зала' },
        { id: 7, capacity: 2, location: 'У барной стойки' },
        { id: 8, capacity: 2, location: 'У барной стойки' },
        { id: 9, capacity: 6, location: 'VIP зона' },
        { id: 10, capacity: 2, location: 'Тихая зона' },
        { id: 11, capacity: 2, location: 'Тихая зона' },
        { id: 12, capacity: 8, location: 'Банкетная зона' }
    ];
    
    grid.innerHTML = tableConfigs.map(table => {
        const status = tableStatuses[table.id] || { occupied: false, currentGuests: 0 };
        return `
            <div class="table-card">
                <div class="table-card-header">
                    <h3>Столик #${table.id}</h3>
                    <div class="table-status-indicator ${status.occupied ? 'occupied' : 'free'}"></div>
                </div>
                <div class="table-info">
                    <p><strong>Вместимость:</strong> ${table.capacity} человек</p>
                    <p><strong>Расположение:</strong> ${table.location}</p>
                    <p><strong>Статус:</strong> ${status.occupied ? 'Занят' : 'Свободен'}</p>
                    ${status.occupied ? `<p><strong>Гостей сейчас:</strong> ${status.currentGuests}</p>` : ''}
                </div>
                <div class="toggle-group">
                    <button class="toggle-btn ${!status.occupied ? 'active' : ''}" 
                            onclick="toggleTableStatus(${table.id}, false, 0)">
                        Свободен
                    </button>
                    <button class="toggle-btn ${status.occupied ? 'active' : ''}" 
                            onclick="toggleTableStatus(${table.id}, true, ${table.capacity})">
                        Занят
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// Переключение статуса стола
async function toggleTableStatus(tableId, occupied, guests) {
    try {
        const response = await fetch(`/api/tables/${tableId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ 
                occupied, 
                currentGuests: occupied ? guests : 0 
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            tableStatuses[tableId] = result.table;
            renderTables();
        }
    } catch (error) {
        console.error('Ошибка обновления статуса стола:', error);
        alert('Ошибка при обновлении статуса стола');
    }
}

// Обновление статуса бронирования
async function updateBookingStatus(bookingId, status) {
    try {
        const response = await fetch(`/api/bookings/${bookingId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ status })
        });
        
        const result = await response.json();
        
        if (result.success) {
            const booking = bookings.find(b => b.id === bookingId);
            if (booking) {
                booking.status = status;
            }
            updateStats();
            renderBookings();
            
            // Показать уведомление
            showNotification(`Бронирование ${status === 'confirmed' ? 'подтверждено' : 'отклонено'}`);
        }
    } catch (error) {
        console.error('Ошибка обновления статуса:', error);
        alert('Ошибка при обновлении статуса бронирования');
    }
}

// Показать детали бронирования
function showBookingDetails(bookingId) {
    const booking = bookings.find(b => b.id === bookingId);
    if (!booking) return;
    
    const modal = document.getElementById('bookingDetailsModal');
    const modalBody = document.getElementById('modalBody');
    
    modalBody.innerHTML = `
        <div style="line-height: 2;">
            <p><strong>ID бронирования:</strong> #${booking.id}</p>
            <p><strong>Столик:</strong> #${booking.tableNumber}</p>
            <p><strong>Имя:</strong> ${booking.firstName} ${booking.lastName}</p>
            <p><strong>Email:</strong> ${booking.email}</p>
            <p><strong>Телефон:</strong> ${booking.phone}</p>
            <p><strong>Дата:</strong> ${formatDate(booking.date)}</p>
            <p><strong>Время:</strong> ${booking.time}</p>
            <p><strong>Количество гостей:</strong> ${booking.guests}</p>
            <p><strong>Статус:</strong> <span class="status-badge ${booking.status}">${getStatusText(booking.status)}</span></p>
            ${booking.notes ? `<p><strong>Особые пожелания:</strong> ${booking.notes}</p>` : ''}
            <p><strong>Создано:</strong> ${formatDateTime(booking.createdAt)}</p>
        </div>
        ${booking.status === 'pending' ? `
            <div style="display: flex; gap: 10px; margin-top: 20px;">
                <button class="action-btn confirm" style="flex: 1; padding: 12px;" 
                        onclick="updateBookingStatus('${booking.id}', 'confirmed'); closeDetailsModal();">
                    Подтвердить
                </button>
                <button class="action-btn reject" style="flex: 1; padding: 12px;" 
                        onclick="updateBookingStatus('${booking.id}', 'rejected'); closeDetailsModal();">
                    Отклонить
                </button>
            </div>
        ` : ''}
    `;
    
    modal.classList.add('show');
}

function closeDetailsModal() {
    const modal = document.getElementById('bookingDetailsModal');
    modal.classList.remove('show');
}

// Установка обработчиков событий
function setupEventListeners() {
    // Навигация
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const section = btn.dataset.section;
            
            // Обновление активной кнопки
            document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            // Обновление заголовка
            const titles = {
                'bookings': 'Бронирования',
                'tables': 'Управление столами',
                'stats': 'Статистика'
            };
            document.getElementById('section-title').textContent = titles[section];
            
            // Показ секции
            document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
            document.getElementById(`${section}-section`).classList.add('active');
        });
    });
    
    // Фильтры
    document.getElementById('statusFilter').addEventListener('change', (e) => {
        currentFilter.status = e.target.value;
        renderBookings();
    });
    
    document.getElementById('dateFilter').addEventListener('change', (e) => {
        currentFilter.date = e.target.value;
        renderBookings();
    });
    
    // Закрытие модального окна по клику вне его
    document.getElementById('bookingDetailsModal').addEventListener('click', (e) => {
        if (e.target.id === 'bookingDetailsModal') {
            closeDetailsModal();
        }
    });
}

// Настройка WebSocket
function setupWebSocket() {
    // Новое бронирование
    socket.on('newBooking', (booking) => {
        bookings.unshift(booking);
        updateStats();
        renderBookings();
        showNotification('Новое бронирование!');
        
        // Звуковое уведомление (опционально)
        playNotificationSound();
    });
    
    // Обновление бронирования
    socket.on('bookingUpdated', (updatedBooking) => {
        const index = bookings.findIndex(b => b.id === updatedBooking.id);
        if (index !== -1) {
            bookings[index] = updatedBooking;
            updateStats();
            renderBookings();
        }
    });
    
    // Обновление статуса стола
    socket.on('tableStatusUpdated', (data) => {
        tableStatuses[data.tableId] = { 
            occupied: data.occupied, 
            currentGuests: data.currentGuests 
        };
        renderTables();
    });
    
    // Получение текущего статуса столов
    socket.on('tablesStatus', (statuses) => {
        tableStatuses = statuses;
        renderTables();
    });
}

// Вспомогательные функции
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', { 
        day: 'numeric', 
        month: 'long', 
        year: 'numeric' 
    });
}

function formatDateTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString('ru-RU', { 
        day: 'numeric', 
        month: 'long', 
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function getStatusText(status) {
    const texts = {
        'pending': 'Ожидает',
        'confirmed': 'Подтверждено',
        'rejected': 'Отклонено'
    };
    return texts[status] || status;
}

function showNotification(message) {
    // Простое уведомление (можно улучшить)
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 15px 25px;
        border-radius: 10px;
        box-shadow: 0 5px 20px rgba(0,0,0,0.3);
        z-index: 10000;
        animation: slideIn 0.3s ease;
    `;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

function playNotificationSound() {
    // Создание простого звукового уведомления
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.5);
}

// Добавление стилей анимации
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

