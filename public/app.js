// Подключение к WebSocket для реального времени
const socket = io();

// Глобальные переменные
let scene, camera, renderer, controls;
let tables = [];
let selectedTable = null;
let currentView = '3d';
let tableStatuses = {};

// Конфигурация столов в кофейне
const tableConfigs = [
    { id: 1, x: -4, z: -3, capacity: 2, location: 'У окна', features: 'Вид на улицу, естественный свет' },
    { id: 2, x: -4, z: 0, capacity: 2, location: 'У окна', features: 'Вид на улицу, уютный уголок' },
    { id: 3, x: -4, z: 3, capacity: 4, location: 'У окна', features: 'Вид на улицу, просторный стол' },
    { id: 4, x: 0, z: -3, capacity: 2, location: 'Центр зала', features: 'Спокойная атмосфера' },
    { id: 5, x: 0, z: 0, capacity: 4, location: 'Центр зала', features: 'Удобный доступ' },
    { id: 6, x: 0, z: 3, capacity: 4, location: 'Центр зала', features: 'Семейный стол' },
    { id: 7, x: 4, z: -3, capacity: 2, location: 'У барной стойки', features: 'Вид на приготовление кофе' },
    { id: 8, x: 4, z: 0, capacity: 2, location: 'У барной стойки', features: 'Быстрое обслуживание' },
    { id: 9, x: 4, z: 3, capacity: 6, location: 'VIP зона', features: 'Большой стол, приватность' },
    { id: 10, x: -2, z: -5, capacity: 2, location: 'Тихая зона', features: 'Уединение, для работы' },
    { id: 11, x: 2, z: -5, capacity: 2, location: 'Тихая зона', features: 'Розетки, Wi-Fi' },
    { id: 12, x: 0, z: 5, capacity: 8, location: 'Банкетная зона', features: 'Для больших компаний' }
];

// Инициализация 3D сцены
function init3DScene() {
    const container = document.getElementById('canvas-container');
    const canvas = document.getElementById('cafeCanvas');
    
    // Создание сцены
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf5f7fa);
    
    // Камера
    camera = new THREE.PerspectiveCamera(
        60,
        container.clientWidth / container.clientHeight,
        0.1,
        1000
    );
    camera.position.set(0, 8, 10);
    camera.lookAt(0, 0, 0);
    
    // Рендерер
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    
    // Освещение
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 10, 5);
    directionalLight.castShadow = true;
    scene.add(directionalLight);
    
    const pointLight = new THREE.PointLight(0xffd700, 0.5, 50);
    pointLight.position.set(0, 5, 0);
    scene.add(pointLight);
    
    // Пол кофейни
    const floorGeometry = new THREE.PlaneGeometry(15, 15);
    const floorMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x8B7355,
        roughness: 0.8,
        metalness: 0.2
    });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    
    // Стены
    createWalls();
    
    // Барная стойка
    createBar();
    
    // Создание столов
    createTables();
    
    // Декор
    createDecor();
    
    // Обработка клика
    canvas.addEventListener('click', onTableClick);
    
    // Обработка изменения размера окна
    window.addEventListener('resize', onWindowResize);
    
    // Анимация
    animate();
}

function createWalls() {
    // Задняя стена
    const wallGeometry = new THREE.BoxGeometry(15, 5, 0.2);
    const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xE8DCC8 });
    
    const backWall = new THREE.Mesh(wallGeometry, wallMaterial);
    backWall.position.set(0, 2.5, -7.5);
    scene.add(backWall);
    
    // Левая стена (стеклянная - окна)
    const glassMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x87CEEB,
        transparent: true,
        opacity: 0.3,
        metalness: 0.5
    });
    const leftWall = new THREE.Mesh(wallGeometry, glassMaterial);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-7.5, 2.5, 0);
    scene.add(leftWall);
}

function createBar() {
    // Барная стойка
    const barGeometry = new THREE.BoxGeometry(2, 1.2, 6);
    const barMaterial = new THREE.MeshStandardMaterial({ color: 0x4A4A4A });
    const bar = new THREE.Mesh(barGeometry, barMaterial);
    bar.position.set(6, 0.6, 0);
    bar.castShadow = true;
    scene.add(bar);
    
    // Кофемашина (декоративная)
    const machineGeometry = new THREE.BoxGeometry(0.8, 0.6, 0.6);
    const machineMaterial = new THREE.MeshStandardMaterial({ color: 0x2C2C2C });
    const machine = new THREE.Mesh(machineGeometry, machineMaterial);
    machine.position.set(6, 1.5, -1);
    scene.add(machine);
}

function createTables() {
    tableConfigs.forEach(config => {
        const tableGroup = new THREE.Group();
        tableGroup.userData = config;
        
        // Столешница
        const size = config.capacity <= 2 ? 0.8 : (config.capacity <= 4 ? 1.2 : 1.8);
        const tableGeometry = new THREE.CylinderGeometry(size, size, 0.1, 32);
        const tableMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x8B4513,
            roughness: 0.6,
            metalness: 0.3
        });
        const tableTop = new THREE.Mesh(tableGeometry, tableMaterial);
        tableTop.position.y = 0.75;
        tableTop.castShadow = true;
        tableGroup.add(tableTop);
        
        // Ножка стола
        const legGeometry = new THREE.CylinderGeometry(0.1, 0.1, 0.7, 16);
        const legMaterial = new THREE.MeshStandardMaterial({ color: 0x654321 });
        const leg = new THREE.Mesh(legGeometry, legMaterial);
        leg.position.y = 0.35;
        tableGroup.add(leg);
        
        // Стулья
        const chairCount = config.capacity;
        const angleStep = (Math.PI * 2) / chairCount;
        const chairDistance = size + 0.6;
        
        for (let i = 0; i < chairCount; i++) {
            const angle = angleStep * i;
            const chair = createChair();
            chair.position.x = Math.cos(angle) * chairDistance;
            chair.position.z = Math.sin(angle) * chairDistance;
            chair.rotation.y = angle + Math.PI;
            tableGroup.add(chair);
        }
        
        // Номер стола
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.width = 128;
        canvas.height = 128;
        context.fillStyle = 'white';
        context.fillRect(0, 0, 128, 128);
        context.fillStyle = 'black';
        context.font = 'bold 60px Arial';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(config.id.toString(), 64, 64);
        
        const texture = new THREE.CanvasTexture(canvas);
        const labelMaterial = new THREE.MeshBasicMaterial({ map: texture });
        const labelGeometry = new THREE.CircleGeometry(0.3, 32);
        const label = new THREE.Mesh(labelGeometry, labelMaterial);
        label.rotation.x = -Math.PI / 2;
        label.position.y = 0.81;
        tableGroup.add(label);
        
        // Позиционирование группы
        tableGroup.position.set(config.x, 0, config.z);
        
        scene.add(tableGroup);
        tables.push(tableGroup);
    });
}

function createChair() {
    const chairGroup = new THREE.Group();
    
    // Сиденье
    const seatGeometry = new THREE.BoxGeometry(0.4, 0.05, 0.4);
    const chairMaterial = new THREE.MeshStandardMaterial({ color: 0x654321 });
    const seat = new THREE.Mesh(seatGeometry, chairMaterial);
    seat.position.y = 0.4;
    seat.castShadow = true;
    chairGroup.add(seat);
    
    // Спинка
    const backGeometry = new THREE.BoxGeometry(0.4, 0.4, 0.05);
    const back = new THREE.Mesh(backGeometry, chairMaterial);
    back.position.y = 0.6;
    back.position.z = -0.175;
    chairGroup.add(back);
    
    // Ножки (4 штуки)
    const legGeometry = new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8);
    const positions = [
        [-0.15, 0.2, -0.15],
        [0.15, 0.2, -0.15],
        [-0.15, 0.2, 0.15],
        [0.15, 0.2, 0.15]
    ];
    
    positions.forEach(pos => {
        const leg = new THREE.Mesh(legGeometry, chairMaterial);
        leg.position.set(...pos);
        chairGroup.add(leg);
    });
    
    return chairGroup;
}

function createDecor() {
    // Растения
    const plantPositions = [
        [-6, 0, -6],
        [-6, 0, 6],
        [6, 0, 6]
    ];
    
    plantPositions.forEach(pos => {
        const potGeometry = new THREE.CylinderGeometry(0.3, 0.25, 0.4, 16);
        const potMaterial = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
        const pot = new THREE.Mesh(potGeometry, potMaterial);
        pot.position.set(pos[0], 0.2, pos[2]);
        scene.add(pot);
        
        const plantGeometry = new THREE.SphereGeometry(0.4, 8, 8);
        const plantMaterial = new THREE.MeshStandardMaterial({ color: 0x228B22 });
        const plant = new THREE.Mesh(plantGeometry, plantMaterial);
        plant.position.set(pos[0], 0.6, pos[2]);
        scene.add(plant);
    });
}

function updateTableColors() {
    tables.forEach(tableGroup => {
        const tableId = tableGroup.userData.id;
        const tableTop = tableGroup.children[0];
        const status = tableStatuses[tableId];
        
        let color;
        if (selectedTable && selectedTable.userData.id === tableId) {
            color = 0xFFD700; // Золотой - выбран
        } else if (status && status.occupied) {
            color = 0xFF6B6B; // Красный - занят
        } else {
            color = 0x66BB6A; // Зеленый - свободен
        }
        
        tableTop.material.color.setHex(color);
    });
}

function onTableClick(event) {
    const canvas = document.getElementById('cafeCanvas');
    const rect = canvas.getBoundingClientRect();
    
    const mouse = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, camera);
    
    const intersects = raycaster.intersectObjects(scene.children, true);
    
    for (let intersect of intersects) {
        let obj = intersect.object;
        while (obj.parent && !obj.userData.id) {
            obj = obj.parent;
        }
        
        if (obj.userData.id) {
            const tableId = obj.userData.id;
            const status = tableStatuses[tableId];
            
            if (status && status.occupied) {
                alert('Этот столик занят. Пожалуйста, выберите другой.');
                return;
            }
            
            selectedTable = obj;
            updateTableColors();
            showTableInfo(obj.userData);
            showBookingForm();
            
            // Плавная прокрутка к форме
            setTimeout(() => {
                document.getElementById('bookingFormSection').scrollIntoView({ 
                    behavior: 'smooth', 
                    block: 'start' 
                });
            }, 300);
            
            return;
        }
    }
}

function showTableInfo(tableData) {
    const info = document.getElementById('selectedTableInfo');
    document.getElementById('selectedTableNumber').textContent = tableData.id;
    document.getElementById('selectedTableCapacity').textContent = tableData.capacity;
    document.getElementById('selectedTableLocation').textContent = tableData.location;
    document.getElementById('selectedTableFeatures').textContent = tableData.features;
    info.style.display = 'block';
}

function showBookingForm() {
    document.getElementById('bookingFormSection').style.display = 'block';
}

function animate() {
    requestAnimationFrame(animate);
    
    // Плавное вращение камеры в 3D режиме
    if (currentView === '3d') {
        const time = Date.now() * 0.0001;
        camera.position.x = Math.sin(time) * 12;
        camera.position.z = Math.cos(time) * 12;
        camera.position.y = 8;
        camera.lookAt(0, 0, 0);
    }
    
    renderer.render(scene, camera);
}

function onWindowResize() {
    const container = document.getElementById('canvas-container');
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
}

// Переключение видов
document.querySelectorAll('.view-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        currentView = btn.dataset.view;
        
        if (currentView === 'top') {
            camera.position.set(0, 15, 0);
            camera.lookAt(0, 0, 0);
        } else {
            camera.position.set(0, 8, 10);
            camera.lookAt(0, 0, 0);
        }
    });
});

// Обработка формы бронирования
document.getElementById('bookingForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if (!selectedTable) {
        alert('Пожалуйста, выберите столик');
        return;
    }
    
    const formData = {
        tableId: selectedTable.userData.id,
        tableNumber: selectedTable.userData.id,
        firstName: document.getElementById('firstName').value,
        lastName: document.getElementById('lastName').value,
        phone: document.getElementById('phone').value,
        email: document.getElementById('email').value,
        date: document.getElementById('date').value,
        time: document.getElementById('time').value,
        guests: document.getElementById('guests').value,
        notes: document.getElementById('notes').value
    };
    
    try {
        const response = await fetch('/api/bookings', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(formData)
        });
        
        const result = await response.json();
        
        if (result.success) {
            showConfirmModal(formData);
            document.getElementById('bookingForm').reset();
        }
    } catch (error) {
        console.error('Ошибка при бронировании:', error);
        alert('Произошла ошибка. Попробуйте еще раз.');
    }
});

function showConfirmModal(data) {
    const modal = document.getElementById('confirmModal');
    document.getElementById('modalTableNumber').textContent = data.tableNumber;
    document.getElementById('modalDate').textContent = new Date(data.date).toLocaleDateString('ru-RU');
    document.getElementById('modalTime').textContent = data.time;
    document.getElementById('modalGuests').textContent = data.guests;
    modal.classList.add('show');
}

function closeModal() {
    const modal = document.getElementById('confirmModal');
    modal.classList.remove('show');
    
    // Сброс выбора
    selectedTable = null;
    updateTableColors();
    document.getElementById('selectedTableInfo').style.display = 'none';
    document.getElementById('bookingFormSection').style.display = 'none';
    
    // Прокрутка вверх
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// WebSocket события
socket.on('tablesStatus', (statuses) => {
    tableStatuses = statuses;
    updateTableColors();
});

socket.on('tableStatusUpdated', (data) => {
    tableStatuses[data.tableId] = { occupied: data.occupied, currentGuests: data.currentGuests };
    updateTableColors();
});

socket.on('newBooking', (booking) => {
    console.log('Новое бронирование:', booking);
});

socket.on('bookingUpdated', (booking) => {
    console.log('Бронирование обновлено:', booking);
});

// Установка минимальной даты (сегодня)
const today = new Date().toISOString().split('T')[0];
document.getElementById('date').min = today;

// Инициализация при загрузке страницы
window.addEventListener('DOMContentLoaded', () => {
    init3DScene();
    
    // Загрузка текущего статуса столов
    fetch('/api/tables')
        .then(res => res.json())
        .then(data => {
            tableStatuses = data;
            updateTableColors();
        });
});

