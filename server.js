const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// Хранилище данных (в продакшене использовать базу данных)
let bookings = [];
let tableStatuses = {};

// Инициализация столов (12 столов в кофейне)
for (let i = 1; i <= 12; i++) {
  tableStatuses[i] = { occupied: false, currentGuests: 0 };
}

// API для получения доступных столов
app.get('/api/tables', (req, res) => {
  res.json(tableStatuses);
});

// API для получения броней по дате
app.get('/api/bookings/:date', (req, res) => {
  const date = req.params.date;
  const dayBookings = bookings.filter(b => b.date === date);
  res.json(dayBookings);
});

// API для создания брони
app.post('/api/bookings', (req, res) => {
  const booking = {
    id: Date.now().toString(),
    ...req.body,
    status: 'pending',
    createdAt: new Date().toISOString()
  };
  
  bookings.push(booking);
  
  // Отправка уведомления в реальном времени
  io.emit('newBooking', booking);
  
  res.json({ success: true, booking });
});

// API для обновления статуса брони (для админа)
app.put('/api/bookings/:id', (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  
  const booking = bookings.find(b => b.id === id);
  if (booking) {
    booking.status = status;
    io.emit('bookingUpdated', booking);
    res.json({ success: true, booking });
  } else {
    res.status(404).json({ success: false, message: 'Бронь не найдена' });
  }
});

// API для обновления статуса стола в реальном времени (для админа)
app.put('/api/tables/:id', (req, res) => {
  const tableId = parseInt(req.params.id);
  const { occupied, currentGuests } = req.body;
  
  if (tableStatuses[tableId]) {
    tableStatuses[tableId] = { occupied, currentGuests };
    io.emit('tableStatusUpdated', { tableId, ...tableStatuses[tableId] });
    res.json({ success: true, table: tableStatuses[tableId] });
  } else {
    res.status(404).json({ success: false, message: 'Стол не найден' });
  }
});

// API для получения всех броней (для админа)
app.get('/api/admin/bookings', (req, res) => {
  res.json(bookings);
});

// WebSocket соединения
io.on('connection', (socket) => {
  console.log('Новое подключение:', socket.id);
  
  // Отправка текущего состояния столов
  socket.emit('tablesStatus', tableStatuses);
  
  socket.on('disconnect', () => {
    console.log('Отключение:', socket.id);
  });
});

// Маршруты для страниц
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Сервер запущен на http://localhost:${PORT}`);
  console.log(`📱 Форма бронирования: http://localhost:${PORT}`);
  console.log(`⚙️  Админ-панель: http://localhost:${PORT}/admin`);
});

