/**
 * Page rendering functions
 */

const Render = {
    contentArea: null,

    init(area) {
        this.contentArea = area;
    },

    dashboard() {
        const user = JSON.parse(localStorage.getItem('user'));
        const bookings = store.state.bookings || [];
        const items = store.state.items || [];

        const totalItems = items.reduce((acc, i) => acc + (parseInt(i.total) || 0), 0);
        const damagedCount = items.reduce((acc, i) => acc + (parseInt(i.damaged) || 0), 0);
        const availableCount = items.reduce((acc, i) => acc + (parseInt(i.available) || 0), 0);
        const repairCount = store.state.repairs.filter(r => r.status === 'Repairing').reduce((acc, r) => acc + (r.assetIds ? r.assetIds.length : (r.asset_ids ? r.asset_ids.length : 1)), 0);
        
        // Calculate borrowed items based on actual booking records (sum of quantities)
        const borrowedCount = bookings
            .filter(b => b.status === 'Borrowed' || b.status === 'Confirmed')
            .reduce((acc, b) => acc + (parseInt(b.qty) || 0), 0);

        // --- Calculate Statistics ---
        const itemUsage = {};
        const categoryUsage = {};

        bookings.filter(b => b.type === 'item').forEach(b => {
            const qty = parseInt(b.qty) || 0;
            // Item Usage
            itemUsage[b.itemName] = (itemUsage[b.itemName] || 0) + qty;

            // Category Usage
            const item = items.find(i => i.id == b.itemId || i.name === b.itemName);
            if (item) {
                categoryUsage[item.category] = (categoryUsage[item.category] || 0) + qty;
            }
        });

        // Top Categories
        const topCategories = Object.entries(categoryUsage)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);

        // Top Items
        const topItems = Object.entries(itemUsage)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);

        this.contentArea.innerHTML = `
            <div class="stat-grid" style="grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));">
                <div class="stat-card glass">
                    <div class="stat-icon" style="background: rgba(99, 102, 241, 0.2); color: #6366f1;"><i class="fa-solid fa-boxes-stacked"></i></div>
                    <div class="stat-info"><h3>${totalItems}</h3><p>พัสดุทั้งหมด</p></div>
                </div>
                <div class="stat-card glass">
                    <div class="stat-icon" style="background: rgba(16, 185, 129, 0.2); color: #10b981;"><i class="fa-solid fa-check-circle"></i></div>
                    <div class="stat-info"><h3>${availableCount}</h3><p>พร้อมใช้งาน</p></div>
                </div>
                <div class="stat-card glass">
                    <div class="stat-icon" style="background: rgba(245, 158, 11, 0.2); color: #f59e0b;"><i class="fa-solid fa-calendar-check"></i></div>
                    <div class="stat-info"><h3>${borrowedCount}</h3><p>ถูกยืม/จอง</p></div>
                </div>
                <div class="stat-card glass">
                    <div class="stat-icon" style="background: rgba(239, 68, 68, 0.2); color: #ef4444;"><i class="fa-solid fa-triangle-exclamation"></i></div>
                    <div class="stat-info"><h3>${damagedCount}</h3><p>ชำรุด</p></div>
                </div>
                <div class="stat-card glass">
                    <div class="stat-icon" style="background: rgba(139, 92, 246, 0.2); color: #8b5cf6;"><i class="fa-solid fa-screwdriver-wrench"></i></div>
                    <div class="stat-info"><h3>${repairCount}</h3><p>ส่งซ่อม</p></div>
                </div>
            </div>

            <div class="grid-2 mt-1">
                <div class="card glass">
                    <h3 style="margin-bottom: 1rem;"><i class="fa-solid fa-chart-pie"></i> สถิติการยืมตามหมวดหมู่</h3>
                    <div style="height: 300px; position: relative;">
                        <canvas id="categoryChart"></canvas>
                    </div>
                </div>
                <div class="card glass">
                    <h3 style="margin-bottom: 1rem;"><i class="fa-solid fa-chart-bar"></i> 5 อันดับพัสดุที่ถูกยืมบ่อย</h3>
                    <div style="height: 300px; position: relative;">
                        <canvas id="itemChart"></canvas>
                    </div>
                </div>
            </div>

            <div class="card glass mt-1">
                <h3 style="margin-bottom: 1rem;"><i class="fa-solid fa-chart-line"></i> สรุปภาพรวมสถานะพัสดุ</h3>
                <div style="height: 250px; position: relative;">
                    <canvas id="mainChart"></canvas>
                </div>
            </div>
        `;

        // 1. Main Chart
        const ctxMain = document.getElementById('mainChart').getContext('2d');
        new Chart(ctxMain, {
            type: 'bar',
            data: {
                labels: ['พัสดุทั้งหมด', 'พร้อมใช้งาน', 'ถูกยืม/ถูกจอง', 'ชำรุด', 'ส่งซ่อม'],
                datasets: [{
                    label: 'จำนวน (ชิ้น)',
                    data: [totalItems, availableCount, borrowedCount, damagedCount, repairCount],
                    backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'],
                    borderRadius: 8
                }]
            },
            options: { 
                responsive: true, 
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
                    x: { grid: { display: false }, ticks: { color: '#fff' } }
                }
            }
        });

        // 2. Category Usage Chart (Doughnut)
        const ctxCat = document.getElementById('categoryChart').getContext('2d');
        if (topCategories.length > 0) {
            new Chart(ctxCat, {
                type: 'doughnut',
                data: {
                    labels: topCategories.map(c => c[0]),
                    datasets: [{
                        data: topCategories.map(c => c[1]),
                        backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'],
                        borderWidth: 0,
                        hoverOffset: 15
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: { color: '#fff', padding: 20, font: { size: 12, family: 'Sarabun' } }
                        },
                        tooltip: { backgroundColor: 'rgba(0,0,0,0.8)', padding: 12 }
                    },
                    cutout: '70%'
                }
            });
        } else {
            ctxCat.font = "14px Sarabun";
            ctxCat.fillStyle = "#94a3b8";
            ctxCat.textAlign = "center";
            ctxCat.fillText("ยังไม่มีข้อมูลการยืม", ctxCat.canvas.width/2, ctxCat.canvas.height/2);
        }

        // 3. Top Borrowed Items Chart (Horizontal Bar)
        const ctxItem = document.getElementById('itemChart').getContext('2d');
        if (topItems.length > 0) {
            new Chart(ctxItem, {
                type: 'bar',
                data: {
                    labels: topItems.map(i => i[0]),
                    datasets: [{
                        label: 'จำนวนครั้งที่ยืม',
                        data: topItems.map(i => i[1]),
                        backgroundColor: 'rgba(99, 102, 241, 0.7)',
                        hoverBackgroundColor: '#6366f1',
                        borderRadius: 6,
                        barThickness: 20
                    }]
                },
                options: {
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        x: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
                        y: { grid: { display: false }, ticks: { color: '#fff', font: { size: 11, family: 'Sarabun' } } }
                    }
                }
            });
        } else {
            ctxItem.font = "14px Sarabun";
            ctxItem.fillStyle = "#94a3b8";
            ctxItem.textAlign = "center";
            ctxItem.fillText("ยังไม่มีข้อมูลการยืม", ctxItem.canvas.width/2, ctxItem.canvas.height/2);
        }
    },

    home() {
        const storedUser = JSON.parse(localStorage.getItem('user'));
        const user = store.state.users.find(u => u.username === storedUser.username) || storedUser;
        const bookings = store.state.bookings || [];

        let html = `
            <div class="grid-2 fade-in">
                <div class="card glass" style="display: flex; flex-direction: column; justify-content: center; min-height: 300px;">
                    <div style="text-align: center; margin-bottom: 2rem;">
                        <div class="user-avatar" style="width: 100px; height: 100px; margin: 0 auto 1.5rem; border: 3px solid var(--primary-color); box-shadow: 0 10px 20px rgba(0,0,0,0.2); border-radius: 20px;">
                            ${user.profilePic ? `<img src="${user.profilePic}" alt="Profile" style="border-radius: 18px;">` : '<i class="fa-solid fa-user" style="font-size: 3rem;"></i>'}
                        </div>
                        <h2 style="font-size: 1.8rem; margin-bottom: 0.5rem; color: #fff;">สวัสดี, ${user.prefix || ''} ${user.fullname || user.username}</h2>
                        <div style="margin-bottom: 1.5rem;">${Utils.getRoleBadge(user.role)}</div>
                    </div>
                    <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 1rem;">
                        <button class="btn btn-primary" onclick="renderPage('inventory')" style="height: 60px;">
                            <i class="fa-solid fa-box-open"></i> ยืมพัสดุใหม่
                        </button>
                        ${user.role !== 'student' ? `
                        <button class="btn btn-primary" onclick="renderPage('rooms')" style="height: 60px; background: linear-gradient(135deg, #ec4899, #db2777); box-shadow: 0 8px 16px -4px rgba(236, 72, 153, 0.4);">
                            <i class="fa-solid fa-chalkboard-user"></i> จองห้องเรียน
                        </button>
                        ` : ''}
                        <button class="btn btn-secondary" onclick="renderPage('return')" style="height: 60px;">
                            <i class="fa-solid fa-rotate-left"></i> คืนพัสดุ / ห้อง
                        </button>
                        <button class="btn btn-secondary" onclick="renderPage('my-profile')" style="height: 60px;">
                            <i class="fa-solid fa-address-card"></i> ข้อมูลส่วนตัว
                        </button>
                    </div>
                </div>

                <div class="card" style="display: flex; flex-direction: column; gap: 1rem;">
                    <h3 style="margin-bottom: 0.5rem; display: flex; align-items: center; gap: 0.8rem;">
                        <i class="fa-solid fa-clock-rotate-left" style="color: var(--primary-color);"></i> กิจกรรมล่าสุด
                    </h3>
                    <div class="table-responsive" style="max-height: 250px; overflow-y: hidden;">
                        <table style="font-size: 0.9rem;">
                            <thead><tr><th>วัน-เวลา</th><th>รายการ</th><th>ประเภท</th><th>โดย</th><th class="text-center">สถานะ</th></tr></thead>
                            <tbody>
        `;

        if (bookings.length === 0) {
            html += `<tr><td colspan="5" class="text-center" style="padding: 2rem;">ยังไม่มีประวัติกิจกรรมในระบบ</td></tr>`;
        } else {
            const displayBookings = [...bookings].slice(-2).reverse();
            displayBookings.forEach(book => {
                const date = new Date(book.date).toLocaleString('th-TH', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
                const icon = book.type === 'item' ? '<i class="fa-solid fa-box" style="color: var(--secondary-color);"></i>' : '<i class="fa-solid fa-door-open" style="color: var(--accent-color);"></i>';

                let itemImg = '';
                if (book.type === 'item') {
                    const itm = store.state.items.find(i => i.id === book.itemId || i.name === book.itemName);
                    const iSrc = Utils.getItemImage(itm ? itm.image : null);
                    itemImg = `<div class="image-frame" style="width: 32px; height: 32px; border-radius: 4px; display: inline-flex; vertical-align: middle; margin-right: 8px;"><img src="${iSrc}" style="width: 100%; height: 100%; object-fit: cover;"></div>`;
                }

                html += `
                <tr>
                    <td><small style="color: #dfe6e9;">${date}</small></td>
                    <td>${itemImg}<strong>${book.type === 'item' ? book.itemName : book.roomName}</strong></td>
                    <td>${icon} ${book.type === 'item' ? 'พัสดุ' : 'ห้อง'}</td>
                    <td><span class="badge badge-secondary" style="font-weight: 400;">${book.userId}</span></td>
                    <td class="text-center"><span class="badge ${getStatusColor(book.status)}">${book.status}</span></td>
                </tr>
                `;
            });
        }
        html += `</tbody></table></div><div style="text-align: center; margin-top: 1.2rem; padding-top: 1rem; border-top: 1px solid var(--glass-border);"><a href="#" onclick="renderPage('history'); return false;">ดูประวัติการใช้งานทั้งหมด <i class="fa-solid fa-chevron-right"></i></a></div></div></div>`;
        this.contentArea.innerHTML = html;
    },

    profile() {
        const storedUser = JSON.parse(localStorage.getItem('user'));
        if (!storedUser) return;
        const user = store.state.users.find(u => String(u.username) === String(storedUser.username)) || storedUser;
        const displayName = (user.prefix ? user.prefix + ' ' : '') + (user.fullname || user.username);

        let html = `
            <div class="card glass animate-fade-in" style="max-width: 850px; margin: 0 auto; padding: 2rem; border-radius: 28px;">
                <div style="display: flex; gap: 3rem; align-items: start; flex-wrap: wrap; justify-content: center;">
                    <div style="flex: 0 0 200px; text-align: center;">
                        <div class="user-avatar" style="width: 200px; height: 200px; border-radius: 28px; border: 5px solid var(--primary-color); box-shadow: 0 20px 40px rgba(0,0,0,0.3); margin-bottom: 1.5rem;">
                             ${user.profilePic ? `<img src="${user.profilePic}" alt="Profile" style="border-radius: 24px;">` : `<i class="fa-solid fa-user" style="font-size: 6rem;"></i>`}
                        </div>
                        <div class="badge badge-primary" style="padding: 0.6rem 1.5rem; font-size: 1rem; border-radius: 50px;">
                            <i class="fa-solid fa-shield-check"></i> ข้อมูลสมาชิก
                        </div>
                    </div>
                    <div style="flex: 1; min-width: 300px;">
                        <h2 style="margin-bottom: 1.5rem; color: #fff; font-size: 2rem; display: flex; align-items: center; gap: 1rem;">
                            <i class="fa-solid fa-address-card" style="color: var(--primary-color);"></i> รายละเอียดข้อมูลส่วนตัว
                        </h2>
                        <div class="table-responsive" style="background: rgba(0,0,0,0.2); border-radius: 20px; padding: 1rem; border: 1px solid var(--glass-border);">
                            <table style="margin: 0; width: 100%; border-collapse: separate; border-spacing: 0 0.8rem;">
                                <tbody>
                                    <tr><td style="width: 140px; color: var(--secondary-color); border: none;">ชื่อ-นามสกุล :</td><td style="color: #fff; border: none;"><strong>${displayName}</strong></td></tr>
                                    <tr><td style="color: var(--secondary-color); border: none;">ไอดีผู้ใช้ :</td><td style="color: var(--primary-color); border: none;">@${user.username}</td></tr>
                                    <tr><td style="color: var(--secondary-color); border: none;">บทบาท :</td><td style="border: none;">${getRoleBadge(user.role)}</td></tr>
                                    <tr><td style="color: var(--secondary-color); border: none;">ตำแหน่ง :</td><td style="color: #fff; border: none;">${user.position || '-'}</td></tr>
                                    <tr><td style="color: var(--secondary-color); border: none;">เบอร์โทรศัพท์ :</td><td style="color: #fff; border: none;">${user.phone || '-'}</td></tr>
                                    <tr><td style="color: var(--secondary-color); border: none;">อีเมล :</td><td style="color: #fff; border: none;">${user.email || '-'}</td></tr>
                                    <tr><td style="color: var(--secondary-color); border: none;">แผนก/กรม :</td><td style="color: #fff; border: none;">${user.dept || '-'}</td></tr>
                                </tbody>
                            </table>
                        </div>
                        <div style="margin-top: 1.5rem;"><button class="btn btn-secondary btn-block" onclick="renderPage('home')"><i class="fa-solid fa-house"></i> กลับหน้าหลัก</button></div>
                    </div>
                </div>
            </div>
        `;
        this.contentArea.innerHTML = html;
    },

    inventory(searchTerm = '') {
        const items = store.state.items;
        const user = JSON.parse(localStorage.getItem('user'));

        const filteredItems = searchTerm
            ? items.filter(i => i.name.toLowerCase().includes(searchTerm.toLowerCase()) || (i.assetId && i.assetId.toLowerCase().includes(searchTerm.toLowerCase())))
            : items;

        const categories = [...new Set(filteredItems.map(item => item.category))];

        let html = `
            <div class="card animate-fade-in" style="margin-bottom: 2rem; padding: 1.5rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
                    <div style="display: flex; align-items: center; gap: 1rem; flex-grow: 1; max-width: 500px;">
                        <i class="fa-solid fa-magnifying-glass" style="color: var(--text-muted);"></i>
                        <input type="text" id="inventory-search" placeholder="ค้นหาชื่อพัสดุ หรือ รหัสสินทรัพย์..." 
                            value="${searchTerm}" 
                            oninput="Render.inventory(this.value)"
                            style="background: transparent; border: none; border-bottom: 2px solid var(--glass-border); padding: 0.5rem; border-radius: 0; width: 100%; color: #fff;">
                    </div>
                    <div style="display: flex; gap: 0.8rem;">
                        <span class="badge badge-secondary" style="font-weight: 400;">ทั้งหมด ${filteredItems.length} รายการ</span>
                    </div>
                </div>
            </div>
        `;

        if (filteredItems.length === 0) {
            html += `<div class="card text-center animate-fade-in"><p style="padding: 3rem; color: var(--text-muted);">ไม่พบรายการที่ค้นหา</p></div>`;
        } else {
            categories.forEach(cat => {
                const catItems = filteredItems.filter(i => i.category === cat);
                html += `
                    <div class="card animate-fade-in" style="margin-bottom: 2rem;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
                            <h3 style="margin: 0; font-size: 1.2rem; display: flex; align-items: center; gap: 0.8rem;">
                                <i class="fa-solid fa-folder-open" style="color: var(--primary-color);"></i> ${cat}
                            </h3>
                            <span class="badge" style="background: rgba(99, 102, 241, 0.1); color: var(--primary-color); border: 1px solid rgba(99, 102, 241, 0.2);">${catItems.length} รายการ</span>
                        </div>
                        <div class="table-responsive">
                        <table>
                            <thead>
                                <tr><th>รูปภาพ</th><th>รหัสสินทรัพย์</th><th>ชื่อรายการ</th><th>รุ่น-แบบ</th><th class="text-center">คงเหลือ</th><th>สถานะ</th><th>จัดการ</th></tr>
                            </thead>
                            <tbody>
                `;

                catItems.forEach(item => {
                    const status = item.available > 0 ? '<span class="badge badge-success">พร้อมใช้งาน</span>' : '<span class="badge badge-danger">หมด</span>';
                    
                    const repairingCount = store.state.repairs
                        .filter(r => r.itemId === item.id && r.status === 'Repairing')
                        .reduce((acc, r) => acc + r.assetIds.length, 0);

                    const repairBadge = repairingCount > 0 ? `<div style="margin-top: 5px;"><span class="badge badge-warning" style="font-size: 0.7rem;"><i class="fa-solid fa-screwdriver-wrench"></i> ซ่อม ${repairingCount}</span></div>` : '';

                    let actionBtns = `<button class="btn btn-sm btn-primary" onclick="window.openBorrowModal(${item.id})">ยืม</button>`;
                    if (user && user.role === 'admin') {
                        actionBtns += ` <button class="btn btn-sm btn-secondary" onclick="window.openEditModal(${item.id})"><i class="fa-solid fa-pen-to-square"></i></button>`;
                    }

                    html += `
                        <tr>
                            <td class="text-center">
                                <div class="image-frame thumb-frame" style="border-radius: 12px;" onclick="window.openImageViewer(event, '${Utils.getItemImage(item.image)}', '${item.name.replace(/'/g, "\\'")}')">
                                    <img src="${Utils.getItemImage(item.image)}" alt="${item.name}">
                                </div>
                            </td>
                            <td><code style="font-size: 0.9rem; color: var(--primary-color); font-weight: 600;">${item.assetId || '-'}</code></td>
                            <td><strong>${item.name}</strong></td>
                            <td style="color: var(--text-muted); font-size: 0.9rem;">${item.model || '-'}</td>
                            <td class="text-center">
                                <div style="font-weight: 700; font-size: 1.1rem;">${item.available}</div>
                                <div style="font-size: 0.75rem; color: var(--text-muted);">จากทั้งหมด ${item.total}</div>
                            </td>
                            <td>${status}${repairBadge}</td>
                            <td>${actionBtns}</td>
                        </tr>
                    `;
                });
                html += `</tbody></table></div></div>`;
            });
        }
        this.contentArea.innerHTML = html;

        // Focus search input after re-render
        if (searchTerm) {
            const searchInput = document.getElementById('inventory-search');
            if (searchInput) {
                searchInput.focus();
                searchInput.setSelectionRange(searchTerm.length, searchTerm.length);
            }
        }
    },

    rooms(selectedDate = null) {
        const rooms = store.state.rooms;
        const bookings = store.state.bookings;
        if (!selectedDate) selectedDate = new Date().toISOString().split('T')[0];

        const slots = [
            { start: '08:00', end: '09:00' }, { start: '09:00', end: '10:00' },
            { start: '10:00', end: '11:00' }, { start: '11:00', end: '12:00' },
            { start: '12:00', end: '13:00' }, { start: '13:00', end: '14:00' },
            { start: '14:00', end: '15:00' }, { start: '15:00', end: '16:00' }
        ];

        let html = `
            <div class="card" style="margin-bottom: 2rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
                    <div><h3><i class="fa-solid fa-calendar-days"></i> ตารางการจองห้องเรียน</h3></div>
                    <div style="display: flex; align-items: center; gap: 1rem;">
                        <label>เลือกวันที่:</label>
                        <input type="date" value="${selectedDate}" onchange="renderPage('rooms', this.value)" style="padding: 0.6rem 1rem; border-radius: 12px; background: rgba(255,255,255,0.1); color: white;">
                    </div>
                </div>
            </div>
            <div class="card" style="padding: 0; overflow: hidden;">
                <div class="table-responsive">
                    <table style="margin: 0;">
                        <thead><tr style="background: rgba(108, 92, 231, 0.1);"><th style="width: 150px; text-align: center;">เวลา / ห้อง</th>
                        ${rooms.map(r => `<th style="text-align: center;">${r.name}<br><small>${r.capacity} คน</small></th>`).join('')}</tr></thead>
                        <tbody>
        `;

        slots.forEach(slot => {
            html += `<tr><td style="text-align: center; font-weight: 600;">${slot.start} - ${slot.end}</td>`;
            rooms.forEach(room => {
                const booking = bookings.find(b => {
                    if (b.type !== 'room' || String(b.roomId) !== String(room.id) || b.date !== selectedDate || b.status !== 'Confirmed') return false;
                    
                    // Check if the current slot [slot.start - slot.end] overlaps with [b.startTime - b.endTime]
                    // Since slots are 1-hour blocks, we check if slot.start is >= b.startTime AND slot.start < b.endTime
                    return slot.start >= b.startTime && slot.start < b.endTime;
                });

                if (booking) {
                    html += `<td style="padding: 0.5rem;"><div style="background: rgba(255,118,117,0.15); border: 1px solid #ff7675; border-radius: 8px; padding: 0.6rem; text-align: center;"><div style="font-weight: 700;">${booking.userId}</div></div></td>`;
                } else {
                    const [y, M, d] = selectedDate.split('-').map(Number);
                    const [sh, sm] = slot.start.split(':').map(Number);
                    const isPast = new Date(y, M - 1, d, sh, sm) < new Date();
                    html += `<td style="padding: 0.5rem; text-align: center;">${isPast ? '<div style="opacity: 0.5;">หมดเวลา</div>' : `<button class="btn btn-sm btn-block" style="border: 1px dashed #55efc4; color: #55efc4;" onclick="window.openBookingModal(${room.id}, '${selectedDate}', '${slot.start}', '${slot.end}')">ว่าง</button>`}</td>`;
                }
            });
            html += '</tr>';
        });

        html += '</tbody></table></div></div>';
        this.contentArea.innerHTML = html;
    },

    history() {
        const user = JSON.parse(localStorage.getItem('user'));
        if (!user || user.role !== 'admin') {
            this.contentArea.innerHTML = '<div class="card"><p class="text-danger">เฉพาะผู้ดูแลระบบเท่านั้น</p></div>';
            return;
        }
        const bookings = store.state.bookings || [];
        let html = `<div class="card"><h3>ประวัติระบบ</h3><div class="table-responsive"><table><thead><tr><th>วันเวลาที่ทำรายการ</th><th>ประเภท</th><th>รายการ</th><th>ผู้ยืม/จอง</th><th>รายละเอียด</th><th>สถานะ</th></tr></thead><tbody>`;
        [...bookings].reverse().forEach(book => {
            const itemName = book.item_name || book.itemName || '-';
            const roomName = book.room_name || book.roomName || '-';
            const userId = book.user_id || book.userId || '-';
            const startTime = book.start_time || book.startTime || '-';
            const endTime = book.end_time || book.endTime || '-';
            
            // Use actual creation time if available, fallback to date
            const realDate = book.created_at ? new Date(book.created_at) : new Date(book.date);
            
            html += `<tr><td><small>${realDate.toLocaleString('th-TH')}</small></td><td>${book.type === 'item' ? 'พัสดุ' : 'ห้อง'}</td><td><strong>${book.type === 'item' ? itemName : roomName}</strong></td><td>${userId}</td><td>${book.type === 'item' ? `จำนวน: ${book.qty}` : `${startTime}-${endTime}`}</td><td><span class="badge ${getStatusColor(book.status)}">${book.status}</span></td></tr>`;
        });
        this.contentArea.innerHTML = html + '</tbody></table></div></div>';
    },

    myBorrowings() {
        const user = JSON.parse(localStorage.getItem('user'));
        const bookings = store.state.bookings || [];
        const myItems = bookings.filter(b => b.userId === user.username && b.type === 'item' && b.status === 'Borrowed');
        const myRooms = bookings.filter(b => b.userId === user.username && b.type === 'room');

        let html = '<div style="display: flex; flex-direction: column; gap: 2rem;"><div class="card"><h3>พัสดุที่คุณกำลังยืม</h3><div class="table-responsive"><table><thead><tr><th>รูปภาพ</th><th>ชื่อพัสดุ</th><th>ID</th><th>วันที่ยืม</th><th>กำหนดคืน</th><th>จัดการ</th></tr></thead><tbody>';
        if (myItems.length === 0) html += '<tr><td colspan="6" class="text-center">ไม่มีรายการ</td></tr>';
        myItems.forEach(b => {
            b.assetIds.forEach(aid => {
                const item = store.state.items.find(i => i.id === b.itemId);
                html += `<tr><td class="text-center"><img src="${Utils.getItemImage(item ? item.image : null)}" style="width: 40px;"></td><td>${b.itemName}</td><td><code>${aid}</code></td><td>${new Date(b.date).toLocaleDateString()}</td><td>${new Date(b.returnDate).toLocaleDateString()}</td><td><button class="btn btn-sm btn-primary" onclick="window.returnItem(${b.id})">คืน</button></td></tr>`;
            });
        });
        html += '</tbody></table></div></div><div class="card"><h3>ประวัติการจองห้อง</h3><div class="table-responsive"><table><thead><tr><th>วันที่</th><th>ห้อง</th><th>ช่วงเวลา</th><th>สถานะ</th></tr></thead><tbody>';
        if (myRooms.length === 0) html += '<tr><td colspan="4" class="text-center">ไม่มีรายการ</td></tr>';
        myRooms.forEach(r => {
            html += `<tr><td>${new Date(r.date).toLocaleDateString()}</td><td>${r.roomName}</td><td>${r.startTime}-${r.endTime}</td><td><span class="badge ${getStatusColor(r.status)}">${r.status}</span></td></tr>`;
        });
        this.contentArea.innerHTML = html + '</tbody></table></div></div></div>';
    },

    members() {
        const users = store.state.users || [];
        let html = '<div class="card"><h3>จัดการสมาชิก</h3><button class="btn btn-primary btn-sm mb-1" onclick="window.openAddMemberModal()">+ เพิ่มสมาชิก</button><div class="table-responsive"><table><thead><tr><th>ชื่อ-นามสกุล</th><th>Username</th><th>สังกัด</th><th>Role</th><th>จัดการ</th></tr></thead><tbody>';
        users.forEach(u => {
            html += `<tr><td>${u.prefix || ''} ${u.fullname || '-'}</td><td><code>${u.username}</code></td><td>${u.dept || '-'}</td><td>${getRoleBadge(u.role)}</td><td><button class="btn btn-sm btn-secondary" onclick="window.openEditMemberModal('${u.id}')">แก้ไข</button> <button class="btn btn-sm btn-danger" onclick="window.deleteUser('${u.id}')">ลบ</button></td></tr>`;
        });
        this.contentArea.innerHTML = html + '</tbody></table></div></div>';
    },

    damaged(searchTerm = '', page = 1) {
        const pageSize = 10;
        let allDamagedItems = [];

        // Expand items with multiple damaged units into individual rows
        store.state.items.filter(item => item.damaged > 0).forEach(item => {
            parseDamagedIds(item).forEach(aid => {
                allDamagedItems.push({
                    id: item.id,
                    assetId: aid,
                    name: item.name,
                    model: item.model || '-'
                });
            });
        });

        // Apply Search Filter
        if (searchTerm) {
            const s = searchTerm.toLowerCase();
            allDamagedItems = allDamagedItems.filter(i =>
                i.name.toLowerCase().includes(s) ||
                i.assetId.toLowerCase().includes(s) ||
                i.model.toLowerCase().includes(s)
            );
        }

        // Pagination Logic
        const totalItems = allDamagedItems.length;
        const totalPages = Math.ceil(totalItems / pageSize) || 1;
        const currentPage = Math.max(1, Math.min(page, totalPages));
        const startIndex = (currentPage - 1) * pageSize;
        const pagedItems = allDamagedItems.slice(startIndex, startIndex + pageSize);

        let html = `
            <div class="card animate-fade-in" style="margin-bottom: 2rem; padding: 1.5rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1.5rem;">
                    <div>
                        <h3 style="margin: 0; color: var(--danger);"><i class="fa-solid fa-triangle-exclamation"></i> รายการพัสดุชำรุด</h3>
                        <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.3rem;">พบพัสดุชำรุดทั้งหมด ${totalItems} รายการ</p>
                    </div>
                    <div style="display: flex; align-items: center; gap: 1rem; flex-grow: 1; max-width: 400px;">
                        <i class="fa-solid fa-magnifying-glass" style="color: var(--text-muted);"></i>
                        <input type="text" id="damaged-search" placeholder="ค้นชื่อ หรือ รหัสพัสดุ..." 
                            value="${searchTerm}" 
                            oninput="Render.damaged(this.value, 1)"
                            style="background: transparent; border: none; border-bottom: 2px solid var(--glass-border); padding: 0.5rem; width: 100%; color: #fff; border-radius: 0;">
                    </div>
                    <button class="btn btn-danger btn-sm" onclick="window.openReportDamageModal()">
                        <i class="fa-solid fa-plus"></i> แจ้งชำรุดใหม่
                    </button>
                </div>
            </div>

            <div class="card glass animate-fade-in" style="padding: 0; overflow: hidden; border-radius: 24px;">
                <div class="table-responsive">
                    <table style="margin: 0;">
                        <thead style="background: rgba(239, 68, 68, 0.1);">
                            <tr>
                                <th style="width: 180px;">รหัสพัสดุ (ID)</th>
                                <th>รายการพัสดุ</th>
                                <th>รุ่น / แบบ</th>
                                <th class="text-center">จัดการ</th>
                            </tr>
                        </thead>
                        <tbody>
        `;

        if (pagedItems.length === 0) {
            html += `<tr><td colspan="4" class="text-center" style="padding: 4rem; color: var(--text-muted);">ไม่พบรายการที่ค้นหา</td></tr>`;
        } else {
            pagedItems.forEach(item => {
                html += `
                    <tr>
                        <td><code style="color: var(--danger); font-weight: 600; font-size: 0.95rem;">${item.assetId}</code></td>
                        <td><strong style="color: #fff;">${item.name}</strong></td>
                        <td style="color: var(--text-muted);">${item.model}</td>
                        <td class="text-center">
                            <button class="btn btn-sm btn-warning" onclick="window.openRepairModal(${item.id}, '${item.assetId}')" style="padding: 0.4rem 1rem;">
                                <i class="fa-solid fa-screwdriver-wrench"></i> ส่งซ่อม
                            </button>
                        </td>
                    </tr>
                `;
            });
        }

        html += `</tbody></table></div>`;

        // Pagination Controls
        if (totalPages > 1) {
            html += `
                <div style="display: flex; justify-content: center; align-items: center; gap: 1.5rem; padding: 1.5rem; border-top: 1px solid var(--glass-border); background: rgba(0,0,0,0.1);">
                    <button class="btn btn-sm btn-secondary" ${currentPage === 1 ? 'disabled' : ''} onclick="Render.damaged('${searchTerm}', ${currentPage - 1})">
                        <i class="fa-solid fa-chevron-left"></i> ก่อนหน้า
                    </button>
                    <span style="font-weight: 600; color: var(--primary-color);">หน้า ${currentPage} / ${totalPages}</span>
                    <button class="btn btn-sm btn-secondary" ${currentPage === totalPages ? 'disabled' : ''} onclick="Render.damaged('${searchTerm}', ${currentPage + 1})">
                        ถัดไป <i class="fa-solid fa-chevron-right"></i>
                    </button>
                </div>
            `;
        }

        html += `</div>`;
        this.contentArea.innerHTML = html;

        // Maintain focus on search input
        if (searchTerm) {
            const searchInput = document.getElementById('damaged-search');
            if (searchInput) {
                searchInput.focus();
                searchInput.setSelectionRange(searchTerm.length, searchTerm.length);
            }
        }
    },

    repair() {
        const repairs = store.state.repairs.filter(r => r.status === 'Repairing');
        let html = '<div class="card"><h3>รายการแจ้งซ่อม</h3><button class="btn btn-warning btn-sm mb-1" onclick="window.openRepairModal()">+ ส่งซ่อมใหม่</button><div class="table-responsive"><table><thead><tr><th>วันที่</th><th>รายการ</th><th>ID</th><th>อาการ</th><th>จัดการ</th></tr></thead><tbody>';
        if (repairs.length === 0) html += '<tr><td colspan="5" class="text-center">ไม่มีรายการซ่อม</td></tr>';
        repairs.forEach(r => {
            const reqDate = r.requestedDate || r.requested_date || '-';
            const itemName = r.itemName || r.item_name || '-';
            html += `<tr><td>${reqDate}</td><td>${itemName}</td><td><code>${(r.assetIds || r.asset_ids || []).join(', ')}</code></td><td>${r.note}</td><td><button class="btn btn-sm btn-primary" onclick="window.completeRepair(${r.id})">ซ่อมเสร็จ</button></td></tr>`;
        });
        this.contentArea.innerHTML = html + '</tbody></table></div></div>';
    },

    return() {
        const user = JSON.parse(localStorage.getItem('user'));
        const bookings = store.state.bookings || [];
        const isPending = (b) => (b.status === 'Borrowed' || b.status === 'Confirmed' || b.status === 'Violation');
        const isForUser = (b) => (user.role === 'admin' || b.userId === user.username);
        const pendingItems = bookings.filter(b => b.type === 'item' && isPending(b) && isForUser(b));
        const activeRooms = bookings.filter(b => b.type === 'room' && isPending(b) && isForUser(b));

        let html = `
            <div class="grid-2 animate-fade-in">
                <!-- Left Side: Items -->
                <div class="card glass">
                    <h3 style="margin-bottom: 1.5rem; display: flex; align-items: center; gap: 0.8rem;">
                        <i class="fa-solid fa-box-open" style="color: var(--primary-color);"></i> รายการคืนพัสดุ
                    </h3>
                    <div class="table-responsive">
                        <table style="font-size: 0.9rem;">
                            <thead>
                                <tr>
                                    <th>พัสดุ (ID)</th>
                                    <th>ผู้ยืม</th>
                                    <th>กำหนดคืน</th>
                                    <th class="text-center">จัดการ</th>
                                </tr>
                            </thead>
                            <tbody>
        `;

        if (pendingItems.length === 0) {
            html += `<tr><td colspan="4" class="text-center" style="padding: 2.5rem; color: var(--text-muted);">ไม่มีรายการพัสดุค้างคืน</td></tr>`;
        } else {
            pendingItems.forEach(b => {
                b.assetIds.forEach(aid => {
                    const isOverdue = new Date(b.returnDate) < new Date();
                    html += `
                        <tr>
                            <td>
                                <strong>${b.itemName}</strong><br>
                                <code style="font-size: 0.75rem; color: var(--primary-color);">#${aid}</code>
                            </td>
                            <td><span class="badge badge-secondary" style="font-weight: 400;">${b.userId}</span></td>
                            <td class="${isOverdue ? 'text-danger' : ''}" style="font-weight: ${isOverdue ? '600' : '400'};">
                                ${new Date(b.returnDate).toLocaleDateString('th-TH')}
                            </td>
                            <td class="text-center">
                                <button class="btn btn-sm btn-primary" onclick="window.returnItem(${b.id})">คืน</button>
                            </td>
                        </tr>
                    `;
                });
            });
        }

        html += `
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Right Side: Rooms -->
                <div class="card glass">
                    <h3 style="margin-bottom: 1.5rem; display: flex; align-items: center; gap: 0.8rem;">
                        <i class="fa-solid fa-door-open" style="color: var(--accent-color);"></i> รายการคืนห้องเรียน
                    </h3>
                    <div class="table-responsive">
                        <table style="font-size: 0.9rem;">
                            <thead>
                                <tr>
                                    <th>ห้องเรียน</th>
                                    <th>ผู้จอง</th>
                                    <th>วัน-เวลา</th>
                                    <th class="text-center">จัดการ</th>
                                </tr>
                            </thead>
                            <tbody>
        `;

        if (activeRooms.length === 0) {
            html += `<tr><td colspan="4" class="text-center" style="padding: 2.5rem; color: var(--text-muted);">ไม่มีรายการห้องเรียนค้างคืน</td></tr>`;
        } else {
            activeRooms.forEach(r => {
                html += `
                    <tr>
                        <td><strong>${r.roomName}</strong></td>
                        <td><span class="badge badge-secondary" style="font-weight: 400;">${r.userId}</span></td>
                        <td>
                            <small style="display: block; color: var(--text-main);">${new Date(r.date).toLocaleDateString('th-TH')}</small>
                            <small style="color: var(--text-muted);">${r.startTime} - ${r.endTime}</small>
                        </td>
                        <td class="text-center">
                            <button class="btn btn-sm btn-secondary" onclick="window.cancelBooking(${r.id})">คืนห้อง</button>
                        </td>
                    </tr>
                `;
            });
        }

        html += `
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;

        this.contentArea.innerHTML = html;
    },

    violationList() {
        const violations = store.state.bookings.filter(b => b.status === 'Violation');
        let html = '<div class="card"><h3>ใบแจ้งความผิด</h3><div class="table-responsive"><table><thead><tr><th>วันที่</th><th>ผู้ทำรายการ</th><th>รายการ</th><th>จัดการ</th></tr></thead><tbody>';
        if (violations.length === 0) html += '<tr><td colspan="4" class="text-center">ไม่พบรายการผิดระเบียบ</td></tr>';
        violations.forEach(v => {
            html += `<tr><td>${new Date(v.violationDate).toLocaleDateString()}</td><td>${v.userId}</td><td>${v.type === 'item' ? v.itemName : v.roomName}</td><td><button class="btn btn-sm btn-primary" onclick="window.openViolationReport('${v.id}')">เปิดรายงาน</button></td></tr>`;
        });
        this.contentArea.innerHTML = html + '</tbody></table></div></div>';
    },

    myProfile() {
        const storedUser = JSON.parse(localStorage.getItem('user'));
        if (!storedUser) return this.home();
        const user = store.state.users.find(u => String(u.username) === String(storedUser.username)) || storedUser;
        const displayName = (user.prefix ? user.prefix + ' ' : '') + (user.fullname || user.username);

        this.contentArea.innerHTML = `
            <div class="fade-in">
                <div class="card glass shadow-lg" style="max-width: 800px; margin: 2rem auto; border-radius: 32px; overflow: hidden; border: 1px solid var(--glass-border);">
                    <div style="background: linear-gradient(135deg, var(--primary-color), var(--accent-color)); padding: 4rem 2rem; text-align: center; position: relative;">
                        <div class="user-avatar" style="width: 160px; height: 160px; margin: 0 auto; border: 6px solid rgba(255,255,255,0.2); box-shadow: 0 15px 35px rgba(0,0,0,0.2); background: #fff; border-radius: 28px;">
                            ${user.profilePic ?
                `<img src="${user.profilePic}" alt="Profile" style="width: 100%; height: 100%; object-fit: cover; border-radius: 24px;">` :
                '<i class="fa-solid fa-user" style="font-size: 5rem; color: var(--primary-color); line-height: 148px;"></i>'}
                        </div>
                        <h1 style="color: white; margin-top: 1.5rem; font-size: 2.2rem; font-weight: 700;">${displayName}</h1>
                        <div style="margin-top: 0.8rem;">${Utils.getRoleBadge(user.role)}</div>
                    </div>

                    <div style="padding: 3rem;">
                        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 2rem;">
                            <div class="profile-info-item" style="background: rgba(255,255,255,0.05); padding: 1.5rem; border-radius: 20px; border: 1px solid var(--glass-border);">
                                <label style="display: block; font-size: 0.85rem; color: var(--secondary-color); margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 1px;">ชื่อผู้ใช้</label>
                                <div style="font-size: 1.2rem; font-weight: 600; color: var(--primary-color);">@${user.username}</div>
                            </div>
                            <div class="profile-info-item" style="background: rgba(255,255,255,0.05); padding: 1.5rem; border-radius: 20px; border: 1px solid var(--glass-border);">
                                <label style="display: block; font-size: 0.85rem; color: var(--secondary-color); margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 1px;">ตำแหน่ง</label>
                                <div style="font-size: 1.2rem; font-weight: 600;">${user.position || '-'}</div>
                            </div>
                            <div class="profile-info-item" style="background: rgba(255,255,255,0.05); padding: 1.5rem; border-radius: 20px; border: 1px solid var(--glass-border);">
                                <label style="display: block; font-size: 0.85rem; color: var(--secondary-color); margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 1px;">เบอร์โทรศัพท์</label>
                                <div style="font-size: 1.2rem; font-weight: 600;">${user.phone || '-'}</div>
                            </div>
                            <div class="profile-info-item" style="background: rgba(255,255,255,0.05); padding: 1.5rem; border-radius: 20px; border: 1px solid var(--glass-border);">
                                <label style="display: block; font-size: 0.85rem; color: var(--secondary-color); margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 1px;">อีเมล</label>
                                <div style="font-size: 1.1rem; font-weight: 600;">${user.email || '-'}</div>
                            </div>
                            <div class="profile-info-item" style="background: rgba(255,255,255,0.05); padding: 1.5rem; border-radius: 20px; border: 1px solid var(--glass-border); grid-column: 1 / -1;">
                                <label style="display: block; font-size: 0.85rem; color: var(--secondary-color); margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 1px;">แผนก / สังกัด</label>
                                <div style="font-size: 1.2rem; font-weight: 600;">${user.dept || '-'}</div>
                            </div>
                        </div>

                        <div style="margin-top: 3rem; text-align: center;">
                            <button class="btn btn-secondary" onclick="renderPage('home')" style="padding: 1rem 3rem; border-radius: 15px; font-weight: 600;">
                                <i class="fa-solid fa-arrow-left"></i> กลับหน้าหลัก
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }
};

window.Render = Render;
