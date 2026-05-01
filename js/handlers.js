/**
 * Event handlers and Modal logic
 */

const Handlers = {
    // --- Modal Openers ---
    openBorrowModal(itemId) {
        const item = store.state.items.find(i => i.id === itemId);
        if (!item || item.available <= 0) return Utils.toast('สินค้าหมด หรือไม่สามารถยืมได้', 'error');

        document.getElementById('borrow-item-id').value = itemId;
        document.getElementById('borrow-item-name').value = `${item.name}  ${item.model}`;
        document.getElementById('borrow-max-qty').textContent = item.available;

        // Image & Info
        const asideImg = document.getElementById('borrow-aside-img');
        const asideName = document.getElementById('borrow-aside-name');
        const asideModel = document.getElementById('borrow-aside-model');
        if (asideImg) {
            asideImg.src = Utils.getItemImage(item.image);
            asideName.textContent = item.name;
            asideModel.textContent = item.model || '-';
        }

        const qtyInput = document.getElementById('borrow-qty');
        qtyInput.max = item.available;
        qtyInput.value = 1;

        const today = new Date().toISOString().split('T')[0];
        document.getElementById('borrow-date').value = today;
        document.getElementById('return-date').value = today;
        document.getElementById('borrow-end-time').value = '16:00';

        const container = document.getElementById('asset-selection-container');
        container.innerHTML = '';

        const user = JSON.parse(localStorage.getItem('user'));
        const isStaff = user && ['admin', 'engineering', 'comm_official'].includes(user.role);
        const assetGroup = document.getElementById('asset-selection-group');

        if (!isStaff) {
            if (assetGroup) assetGroup.style.display = 'none';
            qtyInput.readOnly = false;
        } else {
            if (assetGroup) assetGroup.style.display = 'block';
            qtyInput.readOnly = true;
            const allIds = Utils.parseAssetIdRange(item.assetId);
            const borrowedIds = store.state.bookings.filter(b => b.type === 'item' && b.itemId === itemId && b.status === 'Borrowed').flatMap(b => b.assetIds);
            const damagedIds = Utils.parseDamagedIds(item);
            const repairingIds = store.state.repairs.filter(r => r.itemId === itemId && r.status === 'Repairing').flatMap(r => r.assetIds);
            const unavailableIds = [...new Set([...borrowedIds, ...damagedIds, ...repairingIds])];

            allIds.forEach(id => {
                const isUnavailable = unavailableIds.includes(id);
                const label = document.createElement('label');
                label.className = isUnavailable ? 'disabled' : '';
                label.innerHTML = `<input type="checkbox" name="asset-id" value="${id}" ${isUnavailable ? 'disabled' : ''}> <span>${id} ${isUnavailable ? '(ไม่ว่าง)' : ''}</span>`;
                if (!isUnavailable) {
                    label.querySelector('input').onchange = () => { qtyInput.value = container.querySelectorAll('input:checked').length || 1; };
                }
                container.appendChild(label);
            });
        }
        document.getElementById('borrow-modal').classList.add('active');
    },

    openBookingModal(roomId, date = '', start = '', end = '') {
        const room = store.state.rooms.find(r => r.id === roomId);
        document.getElementById('booking-room-id').value = roomId;
        document.getElementById('booking-room-name').value = room.name;
        const dateInput = document.getElementById('booking-date');
        const today = new Date().toISOString().split('T')[0];
        dateInput.value = date || today;
        dateInput.readOnly = !!date;
        document.getElementById('booking-start-time').value = start;
        document.getElementById('booking-end-time').value = end;
        document.getElementById('booking-modal').classList.add('active');
    },

    openEditModal(itemId) {
        const item = store.state.items.find(i => i.id === itemId);
        if (!item) return;
        document.getElementById('edit-item-id').value = itemId;
        ['assetId', 'name', 'model', 'category', 'total', 'available', 'damaged', 'remark'].forEach(key => {
            const el = document.getElementById(`edit-${key.toLowerCase().replace('id', '-id')}`);
            if (el) el.value = item[key] || (key === 'damaged' ? 0 : '');
        });

        // Reset file input
        document.getElementById('edit-image-file').value = '';
        document.getElementById('edit-image-data').value = item.image || '';
        this.updateEditPreview(item.image);
        document.getElementById('edit-item-modal').classList.add('active');
    },

    updateEditPreview(val) {
        const preview = document.getElementById('edit-image-preview');
        const img = preview.querySelector('img');
        const placeholder = preview.querySelector('.no-image-placeholder');
        const deleteBtn = document.getElementById('btn-delete-image');

        if (val) {
            img.src = Utils.getItemImage(val);
            img.style.display = 'block';
            placeholder.style.display = 'none';
            deleteBtn.style.display = 'block';
        } else {
            img.src = '';
            img.style.display = 'none';
            placeholder.style.display = 'block';
            deleteBtn.style.display = 'none';
        }
    },

    openAddMemberModal() {
        document.getElementById('add-member-modal').classList.add('active');
    },

    openEditMemberModal(userId) {
        const user = store.state.users.find(u => u.id == userId);
        if (!user) return;
        ['id', 'prefix', 'fullname', 'username', 'password', 'phone', 'email', 'position', 'role', 'dept'].forEach(key => {
            const el = document.getElementById(`edit-mem-${key}`);
            if (el) el.value = user[key] || '';
        });
        const preview = document.getElementById('edit-mem-profile-preview');
        if (user.profilePic) {
            preview.innerHTML = `<img src="${user.profilePic}" alt="Profile">`;
            window.tempProfilePic = user.profilePic;
        } else {
            preview.innerHTML = '<i class="fa-solid fa-user"></i>';
            window.tempProfilePic = null;
        }
        document.getElementById('edit-member-modal').classList.add('active');
    },

    openReportDamageModal() {
        const items = store.state.items;
        const select = document.getElementById('report-damage-item-select');
        select.innerHTML = '<option value="">-- กรุณาเลือกรายการ --</option>' + items.map(i => `<option value="${i.id}">${i.name} (${i.model})</option>`).join('');
        const container = document.getElementById('report-damage-asset-selection');
        container.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: #999;">กรุณาเลือกรายการพัสดุก่อน</p>';
        select.onchange = (e) => {
            const item = items.find(i => i.id == e.target.value);
            container.innerHTML = '';
            if (item) {
                const allIds = Utils.parseAssetIdRange(item.assetId);
                const unavailableIds = [...new Set([
                    ...store.state.bookings.filter(b => b.type === 'item' && b.itemId === item.id && b.status === 'Borrowed').flatMap(b => b.assetIds),
                    ...Utils.parseDamagedIds(item),
                    ...store.state.repairs.filter(r => r.itemId === item.id && r.status === 'Repairing').flatMap(r => r.assetIds)
                ])];
                allIds.forEach(id => {
                    const isUn = unavailableIds.includes(id);
                    container.innerHTML += `<label style="opacity: ${isUn ? 0.5 : 1}"><input type="checkbox" value="${id}" ${isUn ? 'disabled' : ''}> <span style="${isUn ? 'color: #ff7675' : ''}">${id}</span></label>`;
                });
            }
        };
        document.getElementById('report-damage-modal').classList.add('active');
    },

    openRepairModal(itemId = null, assetId = '') {
        const items = store.state.items;
        const modal = document.getElementById('repair-modal');
        const form = document.getElementById('repair-form');
        form.innerHTML = `
            <input type="hidden" id="repair-item-id" value="${itemId || ''}">
            <div class="form-group">
                <label>เลือกรายการพัสดุ</label>
                <select id="repair-item-select" class="form-control" ${itemId ? 'disabled' : ''}>
                    <option value="">-- เลือก --</option>
                    ${items.map(i => `<option value="${i.id}" ${i.id === itemId ? 'selected' : ''}>${i.name}</option>`).join('')}
                </select>
            </div>
            <div class="form-group">
                <label>หมายเลขพัสดุ (Asset ID)</label>
                <div id="repair-asset-selection-container" class="scroll-container">
                    <p style="grid-column: 1/-1; text-align: center; color: #999;">กรุณาเลือกรายการพัสดุก่อน</p>
                </div>
            </div>
            <div class="form-group">
                <label>สาเหตุ/อาการที่พบ</label>
                <textarea id="repair-note" placeholder="ระบุรายละเอียดความเสียหาย..." required></textarea>
            </div>
            <div class="modal-actions" style="display: flex; gap: 1rem; margin-top: 1.5rem;">
                <button type="button" class="btn btn-secondary btn-block" onclick="document.getElementById('repair-modal').classList.remove('active')">ยกเลิก</button>
                <button type="submit" class="btn btn-primary btn-block">ยืนยันส่งซ่อม</button>
            </div>
        `;

        const updateAssets = (id) => {
            const item = items.find(i => i.id == id);
            const container = document.getElementById('repair-asset-selection-container');
            container.innerHTML = '';
            if (item) {
                const allIds = Utils.parseAssetIdRange(item.assetId);
                const unavailable = [...new Set([
                    ...store.state.repairs.filter(r => r.itemId === item.id && r.status === 'Repairing').flatMap(r => r.assetIds),
                    ...store.state.bookings.filter(b => b.type === 'item' && b.itemId === item.id && b.status === 'Borrowed').flatMap(b => b.assetIds)
                ])];
                allIds.forEach(id => {
                    const isUn = unavailable.includes(id);
                    container.innerHTML += `<label style="opacity: ${isUn ? 0.5 : 1}"><input type="checkbox" name="repair-asset-id" value="${id}" ${id === assetId ? 'checked' : ''} ${isUn ? 'disabled' : ''}> <span>${id}</span></label>`;
                });
                document.getElementById('repair-item-id').value = id;
            }
        };

        document.getElementById('repair-item-select').onchange = (e) => updateAssets(e.target.value);
        if (itemId) updateAssets(itemId);
        modal.classList.add('active');
    },

    openViolationReport(bookingId) {
        const v = store.state.bookings.find(b => b.id == bookingId);
        if (!v) return Utils.toast('ไม่พบข้อมูล', 'error');
        const user = store.getUserInfo(v.userId);
        const userViolations = store.state.bookings.filter(b => b.userId === v.userId && (b.status === 'Violation' || b.id == bookingId));

        document.getElementById('v-fullname').textContent = user.fullname || user.username;
        document.getElementById('v-position').textContent = user.position || '-';
        document.getElementById('v-dept').textContent = user.dept || '-';
        document.getElementById('v-items-list').innerHTML = userViolations.map((vi, idx) => {
            let due = vi.returnDate || vi.date;
            const diff = Math.floor((new Date() - new Date(due)) / 3600000);
            return `<tr><td class="text-center">${idx + 1}</td><td>${vi.type === 'item' ? vi.itemName : vi.roomName}</td><td class="text-center">${vi.assetIds?.join(', ') || '-'}</td><td class="text-center">${due}</td><td class="text-center text-danger">${Math.floor(diff / 24)} วัน ${diff % 24} ชม.</td></tr>`;
        }).join('');

        document.getElementById('v-report-date').textContent = new Date().toLocaleDateString('th-TH');
        document.getElementById('v-report-date-thai').textContent = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
        document.getElementById('v-booking-id').textContent = v.id;
        document.getElementById('violation-modal').classList.add('active');
    },

    openMyHistoryModal() {
        const user = JSON.parse(localStorage.getItem('user'));
        const bookings = store.state.bookings || [];
        const myItems = bookings.filter(b => b.userId === user.username && b.type === 'item' && (b.status === 'Borrowed' || b.status === 'Violation' || b.status === 'Returned'));
        const myRooms = bookings.filter(b => b.userId === user.username && b.type === 'room');

        let html = `
            <div style="display: flex; flex-direction: column; gap: 2rem;">
                <div>
                    <h4 style="margin-bottom: 1rem; color: var(--primary-color); border-bottom: 2px solid var(--glass-border); padding-bottom: 0.5rem;">
                        <i class="fa-solid fa-box"></i> รายการพัสดุของคุณ
                    </h4>
                    <div class="table-responsive">
                        <table style="font-size: 0.9rem;">
                            <thead>
                                <tr><th>รูปภาพ</th><th>ชื่อพัสดุ</th><th>ID</th><th>วันที่ยืม</th><th>กำหนดคืน</th><th class="text-center">สถานะ</th></tr>
                            </thead>
                            <tbody>
        `;

        if (myItems.length === 0) {
            html += '<tr><td colspan="6" class="text-center" style="padding: 2rem; color: var(--text-muted);">ไม่มีประวัติการยืมพัสดุ</td></tr>';
        } else {
            [...myItems].reverse().forEach(b => {
                const item = store.state.items.find(i => i.id === b.itemId);
                const assetIds = b.assetIds || ['-'];
                assetIds.forEach(aid => {
                    html += `
                        <tr>
                            <td class="text-center"><img src="${Utils.getItemImage(item ? item.image : null)}" style="width: 35px; border-radius: 4px;"></td>
                            <td>${b.itemName}</td>
                            <td><code>${aid}</code></td>
                            <td><small>${new Date(b.date).toLocaleDateString('th-TH')}</small></td>
                            <td><small>${new Date(b.returnDate).toLocaleDateString('th-TH')}</small></td>
                            <td class="text-center"><span class="badge ${Utils.getStatusColor(b.status)}">${b.status}</span></td>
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

                <div>
                    <h4 style="margin-bottom: 1rem; color: var(--accent-color); border-bottom: 2px solid var(--glass-border); padding-bottom: 0.5rem;">
                        <i class="fa-solid fa-door-open"></i> ประวัติการจองห้องเรียนของคุณ
                    </h4>
                    <div class="table-responsive">
                        <table style="font-size: 0.9rem;">
                            <thead>
                                <tr><th>วันที่</th><th>ห้อง</th><th>ช่วงเวลา</th><th class="text-center">สถานะ</th></tr>
                            </thead>
                            <tbody>
        `;

        if (myRooms.length === 0) {
            html += '<tr><td colspan="4" class="text-center" style="padding: 2rem; color: var(--text-muted);">ไม่มีประวัติการจองห้อง</td></tr>';
        } else {
            [...myRooms].reverse().forEach(r => {
                html += `
                    <tr>
                        <td>${new Date(r.date).toLocaleDateString('th-TH')}</td>
                        <td><strong>${r.roomName}</strong></td>
                        <td>${r.startTime} - ${r.endTime} น.</td>
                        <td class="text-center"><span class="badge ${Utils.getStatusColor(r.status)}">${r.status}</span></td>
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

        document.getElementById('my-history-content').innerHTML = html;
        document.getElementById('my-history-modal').classList.add('active');
    },

    openMyProfileModal() {
        const storedUser = JSON.parse(localStorage.getItem('user'));
        if (!storedUser) return;
        const user = store.state.users.find(u => String(u.username) === String(storedUser.username)) || storedUser;
        const displayName = (user.prefix ? user.prefix + ' ' : '') + (user.fullname || user.username);

        // Populate modal
        const avatar = document.getElementById('profile-modal-avatar');
        if (user.profilePic) {
            avatar.innerHTML = `<img src="${user.profilePic}" alt="Profile" style="width: 100%; height: 100%; object-fit: cover; border-radius: 12px;">`;
        } else {
            avatar.innerHTML = '<i class="fa-solid fa-user" style="font-size: 3rem;"></i>';
        }

        document.getElementById('profile-modal-name').textContent = displayName;
        document.getElementById('profile-modal-role-badge').innerHTML = Utils.getRoleBadge(user.role);
        document.getElementById('profile-modal-username').textContent = `@${user.username}`;
        document.getElementById('profile-modal-position').textContent = user.position || '-';
        document.getElementById('profile-modal-phone').textContent = user.phone || '-';
        document.getElementById('profile-modal-email').textContent = user.email || '-';
        document.getElementById('profile-modal-dept').textContent = user.dept || '-';

        document.getElementById('my-profile-modal').classList.add('active');
    },

    // --- Action Handlers ---
    async handleBorrow(e) {
        e.preventDefault();
        const itemId = parseInt(document.getElementById('borrow-item-id').value);
        const qty = parseInt(document.getElementById('borrow-qty').value);
        const user = JSON.parse(localStorage.getItem('user'));
        const isStaff = user && ['admin', 'engineering', 'comm_official'].includes(user.role);

        let assets = [];
        if (isStaff) {
            assets = Array.from(document.querySelectorAll('#asset-selection-container input:checked')).map(c => c.value);
            if (assets.length === 0) return Utils.toast('กรุณาเลือกหมายเลขพัสดุ', 'warning');
        } else {
            const item = store.state.items.find(i => i.id === itemId);
            const avail = Utils.parseAssetIdRange(item.assetId).filter(id => !store.state.bookings.filter(b => b.type === 'item' && b.itemId === itemId && b.status === 'Borrowed').flatMap(b => b.assetIds).includes(id) && !Utils.parseDamagedIds(item).includes(id));
            if (avail.length < qty) return Utils.toast('พัสดุไม่พอสำหรับการยืมจำนวนนี้', 'error');
            assets = avail.sort(() => 0.5 - Math.random()).slice(0, qty);
        }

        if (await store.borrowItem(itemId, qty, document.getElementById('return-date').value, assets, document.getElementById('borrow-start-time').value, document.getElementById('borrow-end-time').value, document.getElementById('borrow-date').value)) {
            document.getElementById('borrow-modal').classList.remove('active');
            Utils.toast('บันทึกการยืมพัสดุสำเร็จ', 'success');
            localStorage.setItem('lastPage', 'return');
            setTimeout(() => location.reload(), 500);
        }
    },

    async handleBooking(e) {
        e.preventDefault();
        const roomId = parseInt(document.getElementById('booking-room-id').value);
        const date = document.getElementById('booking-date').value;
        if (await store.bookRoom(roomId, date, document.getElementById('booking-start-time').value, document.getElementById('booking-end-time').value, document.getElementById('booking-note').value)) {
            document.getElementById('booking-modal').classList.remove('active');
            Utils.toast('จองห้องเรียนสำเร็จ', 'success');
            localStorage.setItem('lastPage', 'rooms');
            setTimeout(() => location.reload(), 500);
        } else {
            Utils.toast('ไม่สามารถจองได้ในเวลานี้', 'error');
        }
    },

    async handleEditItem(e) {
        e.preventDefault();
        const id = parseInt(document.getElementById('edit-item-id').value);
        const data = {
            assetId: document.getElementById('edit-asset-id').value,
            image: document.getElementById('edit-image-data').value,
            name: document.getElementById('edit-item-name').value,
            model: document.getElementById('edit-model').value,
            category: document.getElementById('edit-category').value,
            total: parseInt(document.getElementById('edit-total').value),
            available: parseInt(document.getElementById('edit-available').value),
            damaged: parseInt(document.getElementById('edit-damaged').value),
            remark: document.getElementById('edit-remark').value
        };
        if (await store.updateItem(id, data)) {
            document.getElementById('edit-item-modal').classList.remove('active');
            Utils.toast('แก้ไขข้อมูลพัสดุสำเร็จ', 'success');
            localStorage.setItem('lastPage', window.currentPage || 'inventory');
            setTimeout(() => location.reload(), 500);
        }
    },

    async handleRepair(e) {
        e.preventDefault();
        const id = parseInt(document.getElementById('repair-item-id').value);
        const assets = Array.from(document.querySelectorAll('#repair-asset-selection-container input:checked')).map(c => c.value);
        if (await store.repairItem(id, assets, document.getElementById('repair-note').value)) {
            store.state.damagedItems = store.state.damagedItems.filter(d => !(d.itemId === id && assets.includes(d.assetId)));
            store.save();
            document.getElementById('repair-modal').classList.remove('active');
            Utils.toast('ส่งซ่อมพัสดุเรียบร้อย', 'success');
            localStorage.setItem('lastPage', window.currentPage || 'repair');
            setTimeout(() => location.reload(), 500);
        }
    },

    async handleReportDamage(e) {
        e.preventDefault();
        const itemId = parseInt(document.getElementById('report-damage-item-select').value);
        const assets = Array.from(document.querySelectorAll('#report-damage-asset-selection input:checked')).map(c => c.value);
        const note = document.getElementById('report-damage-note').value;

        if (!itemId) return Utils.toast('กรุณาเลือกรายการพัสดุ', 'warning');
        if (assets.length === 0) return Utils.toast('กรุณาเลือกหมายเลขพัสดุ', 'warning');

        if (await store.reportDamage(itemId, assets, note)) {
            document.getElementById('report-damage-modal').classList.remove('active');
            e.target.reset();
            Utils.toast('บันทึกการแจ้งชำรุดเรียบร้อยแล้ว', 'success');
            localStorage.setItem('lastPage', window.currentPage || 'damaged');
            setTimeout(() => location.reload(), 500);
        }
    },

    async generateViolationPDF(bookingId, sendToTelegram = false) {
        const triggerBooking = store.state.bookings.find(b => b.id == bookingId);
        if (!triggerBooking) return;

        const user = store.getUserInfo(triggerBooking.userId);
        const reportArea = document.getElementById('violation-report-paper');
        const userViolations = store.state.bookings.filter(b => b.userId === triggerBooking.userId && b.status === 'Violation');

        const now = new Date();
        document.getElementById('v-report-date-thai').textContent = now.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
        document.getElementById('v-fullname').textContent = user.fullname || user.username;
        document.getElementById('v-position').textContent = user.position || '-';
        document.getElementById('v-dept').textContent = user.dept || '-';

        const tbody = document.getElementById('v-items-list');
        tbody.innerHTML = '';

        userViolations.forEach((v, index) => {
            let dueDateTime = new Date(v.returnDate || v.date);
            const diffMs = now - dueDateTime;
            const overdueText = `${Math.floor(diffMs / 86400000)} วัน ${Math.floor((diffMs % 86400000) / 3600000)} ชม.`;

            tbody.innerHTML += `
                <tr>
                    <td style="border: 1px solid #000; padding: 4px; text-align: center;">${index + 1}</td>
                    <td style="border: 1px solid #000; padding: 4px;">${v.type === 'item' ? v.itemName : v.roomName}</td>
                    <td style="border: 1px solid #000; padding: 4px; text-align: center;">${v.assetIds?.join(', ') || '-'}</td>
                    <td style="border: 1px solid #000; padding: 4px; text-align: center;">${dueDateTime.toLocaleDateString('th-TH')}</td>
                    <td style="border: 1px solid #000; padding: 4px; text-align: center; color: #d63031;">${overdueText}</td>
                </tr>
            `;
        });

        const opt = {
            margin: 10,
            filename: `Violation_${triggerBooking.userId}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        try {
            if (sendToTelegram && typeof html2pdf !== 'undefined') {
                const pdfBlob = await html2pdf().from(reportArea).set(opt).output('blob');
                store.notifyTelegramDocument(pdfBlob, opt.filename, `📄 ใบแจ้งความผิด: ${user.fullname || user.username}`);
            } else if (typeof html2pdf !== 'undefined') {
                html2pdf().from(reportArea).set(opt).save();
            } else {
                window.print();
            }
        } catch (error) {
            console.error('PDF Generation failed:', error);
            window.print();
        }
    }
};

// Map to window for HTML access
window.openBorrowModal = Handlers.openBorrowModal.bind(Handlers);
window.openBookingModal = Handlers.openBookingModal.bind(Handlers);
window.openEditModal = Handlers.openEditModal.bind(Handlers);
window.openAddMemberModal = Handlers.openAddMemberModal.bind(Handlers);
window.openEditMemberModal = Handlers.openEditMemberModal.bind(Handlers);
window.openReportDamageModal = Handlers.openReportDamageModal.bind(Handlers);
window.openRepairModal = Handlers.openRepairModal.bind(Handlers);
window.openViolationReport = Handlers.openViolationReport.bind(Handlers);
window.openMyHistoryModal = Handlers.openMyHistoryModal.bind(Handlers);
window.openMyProfileModal = Handlers.openMyProfileModal.bind(Handlers);
window.handleReportDamage = Handlers.handleReportDamage.bind(Handlers);
window.returnItem = async (id) => {
    if (confirm('ยืนยันการคืนพัสดุ?')) {
        if (await store.returnItem(id)) {
            Utils.toast('คืนพัสดุสำเร็จ', 'success');
            localStorage.setItem('lastPage', window.currentPage || 'return');
            setTimeout(() => location.reload(), 500);
        }
    }
};
window.cancelBooking = async (id) => {
    if (confirm('ยืนยันการคืนห้อง/ยกเลิกการจอง?')) {
        const res = await store.cancelBooking(id);
        if (res && res.success) {
            Utils.toast('คืนห้องสำเร็จ', 'success');
            localStorage.setItem('lastPage', window.currentPage || 'rooms');
            setTimeout(() => location.reload(), 500);
        }
    }
};
window.deleteUser = async (id) => {
    if (confirm('ยืนยันการลบสมาชิกออกจากระบบ?')) {
        await store.removeUser(id);
        Utils.toast('ลบสมาชิกสำเร็จ', 'success');
        localStorage.setItem('lastPage', window.currentPage || 'members');
        setTimeout(() => location.reload(), 500);
    }
};
window.completeRepair = async (id) => {
    if (confirm('ยืนยันการซ่อมเสร็จสิ้น?')) {
        if (await store.completeRepair(id)) {
            Utils.toast('บันทึกซ่อมเสร็จสิ้น', 'success');
            localStorage.setItem('lastPage', window.currentPage || 'repair');
            setTimeout(() => location.reload(), 500);
        }
    }
};
window.printReport = () => window.print();
window.Handlers = Handlers;
