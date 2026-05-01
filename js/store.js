// Initialize Supabase (Replace with your actual credentials)
const SUPABASE_URL = 'https://pvkenoihmzteglgcxhyw.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB2a2Vub2lobXp0ZWdsZ2N4aHl3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc0NTY2MTQsImV4cCI6MjA5MzAzMjYxNH0.e9EQSq1WMPpyqDDd_Z3jOHxDS7VTT_D-iSsU64ALZWE';
const supabaseDB = typeof supabase !== 'undefined' ? supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
console.log('Supabase Initialized:', !!supabaseDB);

class Store {
    constructor() {
        this.state = {
            user: JSON.parse(localStorage.getItem('user')) || null,
            items: [],
            rooms: [],
            users: [],
            bookings: [],
            repairs: [],
            damagedItems: [],
            logs: []
        };
        // We will call fetchAllData from app.js
    }

    async fetchAllData() {
        console.log('Fetching all data from Supabase...');
        if (!supabaseDB) return;

        try {
            // Fetch individually to prevent one failing table from breaking everything
            const itemsRes = await supabaseDB.from('items').select('*').order('name');
            if (!itemsRes.error && itemsRes.data) {
                this.state.items = itemsRes.data.map(i => ({
                    ...i,
                    assetId: i.asset_id || i.assetId // Map Supabase field to app field
                }));
            } else if (itemsRes.error) console.error('Items fetch error:', itemsRes.error);

            const roomsRes = await supabaseDB.from('rooms').select('*').order('id');
            if (!roomsRes.error && roomsRes.data) this.state.rooms = roomsRes.data;

            const bookingsRes = await supabaseDB.from('bookings').select('*').order('id', { ascending: false });
            if (!bookingsRes.error && bookingsRes.data) {
                this.state.bookings = bookingsRes.data.map(b => ({
                    ...b,
                    assetIds: Array.isArray(b.asset_ids) ? b.asset_ids : (typeof b.asset_ids === 'string' ? JSON.parse(b.asset_ids) : (b.assetIds || [])),
                    itemName: b.item_name || b.itemName,
                    itemId: b.item_id || b.itemId,
                    roomName: b.room_name || b.roomName,
                    roomId: b.room_id || b.roomId,
                    userId: b.user_id || b.userId,
                    userRole: b.user_role || b.userRole,
                    startTime: b.start_time || b.startTime,
                    endTime: b.end_time || b.endTime,
                    returnDate: b.return_date || b.returnDate,
                    created_at: b.created_at
                }));
            }

            const repairsRes = await supabaseDB.from('repairs').select('*').order('id', { ascending: false });
            if (!repairsRes.error && repairsRes.data) {
                this.state.repairs = repairsRes.data.map(r => ({
                    ...r,
                    assetIds: Array.isArray(r.asset_ids) ? r.asset_ids : (typeof r.asset_ids === 'string' ? JSON.parse(r.asset_ids) : r.asset_ids),
                    itemId: r.item_id || r.itemId,
                    itemName: r.item_name || r.itemName,
                    requestedDate: r.requested_date || r.requestedDate,
                    completedDate: r.completed_date || r.completedDate
                }));
            }

            const logsRes = await supabaseDB.from('logs').select('*').limit(50).order('id', { ascending: false });
            if (!logsRes.error && logsRes.data) this.state.logs = logsRes.data;

            const usersRes = await supabaseDB.from('users').select('*').order('fullname');
            if (!usersRes.error && usersRes.data) {
                this.state.users = usersRes.data.map(u => ({
                    ...u,
                    profilePic: u.profile_pic || u.profilePic
                }));
            }

            console.log('Data fetch complete.');
            
            // Auto-migration: if Supabase items are empty but local has data, push it up
            const localItems = JSON.parse(localStorage.getItem('items'));
            if (this.state.items.length === 0 && localItems && localItems.length > 0) {
                await this.syncLocalDataToSupabase();
            } else {
                this.save(); // Cache to local
            }
            return true;
        } catch (err) {
            console.error('Error in fetchAllData:', err);
            return false;
        }
    }

    async syncLocalDataToSupabase() {
        console.log('Migrating local data to Supabase...');
        const localItems = JSON.parse(localStorage.getItem('items')) || [];
        const localRooms = JSON.parse(localStorage.getItem('rooms')) || [];
        const localBookings = JSON.parse(localStorage.getItem('bookings')) || [];
        const localRepairs = JSON.parse(localStorage.getItem('repairs')) || [];

        try {
            // 1. Items
            if (localItems.length > 0) {
                const formattedItems = localItems.map(item => ({
                    id: item.id,
                    name: item.name,
                    model: item.model,
                    category: item.category,
                    image: item.image,
                    total: parseInt(item.total),
                    available: parseInt(item.available),
                    damaged: parseInt(item.damaged),
                    remark: item.remark,
                    asset_id: item.assetId || item.asset_id
                }));
                await supabaseDB.from('items').upsert(formattedItems);
            }

            // 2. Rooms
            if (localRooms.length > 0) {
                await supabaseDB.from('rooms').upsert(localRooms);
            }

            // 3. Bookings
            if (localBookings.length > 0) {
                const formattedBookings = localBookings.map(b => {
                    const { assetIds, ...rest } = b;
                    return { 
                        ...rest, 
                        asset_ids: Array.isArray(assetIds) ? assetIds : (typeof assetIds === 'string' ? JSON.parse(assetIds) : [])
                    };
                });
                await supabaseDB.from('bookings').upsert(formattedBookings);
            }

            // 4. Repairs
            if (localRepairs.length > 0) {
                const formattedRepairs = localRepairs.map(r => {
                    const { assetIds, ...rest } = r;
                    return { 
                        ...rest, 
                        asset_ids: Array.isArray(assetIds) ? assetIds : (typeof assetIds === 'string' ? JSON.parse(assetIds) : [])
                    };
                });
                await supabaseDB.from('repairs').upsert(formattedRepairs);
            }

            console.log('Migration successful.');
            await this.fetchAllData();
            return true;
        } catch (err) {
            console.error('Migration failed:', err);
            throw err;
        }
    }

    migrateImages() {
        const mapping = {
            'ชุดทดลองวงจรดิจิทอล.jpg': 'item_1.jpg',
            'ชุดเพาเวอร์ซัพพลาย สำหรับชุดทดลอง.jpg': 'item_2.jpg',
            'ชุดทดลองวงจรตอบสนองความถี่ไฟฟ้ากระแสตรง.jpg': 'item_3.jpg',
            'ชุดทดลองวงจรตอบสนองความถี่ไฟฟ้ากระแสสลับ.jpg': 'item_4.jpg',
            'ชุดทดลอง.jpg': 'item_8.jpg',
            'มัลติมิเตอร์ (แบบดิจิทัล).jpg': 'item_9.jpg',
            'มัลติมิเตอร์ (แบบเข็ม).jpg': 'item_10.jpg',
            'เครื่อง Digital Storage Oscilloscope.jpg': 'item_11.jpg',
            'ET - BOARD V6.0.jpg': 'item_12.jpg',
            'โฟโต้บอร์ด.jpg': 'item_18.jpg',
            'ชุดทดลองวงจรอิเล็กทรอนิกส์.jpg': 'item_19.jpg',
            'ชุดทดลองวงจรไฟฟ้ากระแสตรง.jpg': 'item_20.jpg',
            'ชุดทดลองวงจรไฟฟ้ากระแสสลับ.jpg': 'item_21.jpg',
            'ครุต.jpg': 'garuda.jpg'
        };

        let changed = false;
        this.state.items.forEach(item => {
            if (mapping[item.image]) {
                item.image = mapping[item.image];
                changed = true;
            }
        });

        if (changed) {
            this.save();
        }
    }

    save() {
        try {
            localStorage.setItem('items', JSON.stringify(this.state.items));
            localStorage.setItem('rooms', JSON.stringify(this.state.rooms));

            // Strip large profile pics from users array before saving to localStorage to avoid quota issues
            const lightweightUsers = (this.state.users || []).map(u => {
                const { profilePic, ...rest } = u;
                return rest;
            });
            localStorage.setItem('users', JSON.stringify(lightweightUsers));

            localStorage.setItem('bookings', JSON.stringify(this.state.bookings));
            localStorage.setItem('repairs', JSON.stringify(this.state.repairs));
            localStorage.setItem('damagedItems', JSON.stringify(this.state.damagedItems));
            localStorage.setItem('logs', JSON.stringify(this.state.logs));
        } catch (e) {
            console.error('Storage Error (Quota likely exceeded):', e);
            if (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
                console.warn('LocalStorage is full. Some data may not be persisted locally, but session will continue.');
            }
        }
    }

    login(username, password) {
        // Mock login
        if (username && password) {
            this.state.user = { username, role: username === 'admin' ? 'admin' : 'user' };
            this.save();
            return true;
        }
        return false;
    }

    logout() {
        this.state.user = null;
        this.save();
    }

    async borrowItem(itemId, qty, returnDate, selectedAssets = [], startTime = '', endTime = '', borrowDate = '') {
        const item = this.state.items.find(i => i.id == itemId);
        if (item && item.available >= qty) {
            item.available -= qty;
            const newBookings = [];

            if (selectedAssets.length > 0) {
                selectedAssets.forEach((assetId, index) => {
                    newBookings.push({
                        id: Date.now() + index,
                        type: 'item',
                        item_id: itemId,
                        item_name: item.name,
                        user_id: this.state.user.username,
                        user_role: this.state.user.role,
                        qty: 1,
                        date: borrowDate || new Date().toISOString(),
                        start_time: startTime,
                        end_time: endTime,
                        return_date: returnDate,
                        asset_ids: [assetId],
                        status: 'Borrowed',
                        last_notify_time: null,
                        notify_count: 0
                    });
                });
            } else {
                newBookings.push({
                    id: Date.now(),
                    type: 'item',
                    item_id: itemId,
                    item_name: item.name,
                    user_id: this.state.user.username,
                    user_role: this.state.user.role,
                    qty: qty,
                    date: borrowDate || new Date().toISOString(),
                    start_time: startTime,
                    end_time: endTime,
                    return_date: returnDate,
                    asset_ids: ['-'],
                    status: 'Borrowed',
                    last_notify_time: null,
                    notify_count: 0
                });
            }

            // Update Supabase
            if (supabaseDB) {
                try {
                    await Promise.all([
                        supabaseDB.from('items').update({ available: item.available }).eq('id', itemId),
                        supabaseDB.from('bookings').insert(newBookings)
                    ]);
                } catch (err) {
                    console.error('Supabase Sync Error:', err);
                }
            }

            this.state.bookings.push(...newBookings.map(b => ({ 
                ...b, 
                assetIds: b.asset_ids,
                itemName: b.item_name,
                itemId: b.item_id,
                userId: b.user_id,
                userRole: b.user_role,
                startTime: b.start_time,
                endTime: b.end_time,
                returnDate: b.return_date,
                created_at: new Date().toISOString()
            })));
            this.log(`Borrowed ${qty} x ${item.name}`);
            this.save();

            // Notify Telegram
            const message = `📦 <b>มีการยืมพัสดุใหม่</b>\n` +
                `--------------------------\n` +
                `🔹 <b>รายการ:</b> ${item.name}\n` +
                `🔹 <b>Asset ID:</b> ${selectedAssets.join(', ') || '-'}\n` +
                `🔹 <b>จำนวน:</b> ${qty} เครื่อง\n` +
                `🔹 <b>วันที่ยืม:</b> ${new Date(borrowDate || new Date()).toLocaleDateString('th-TH')}\n` +
                `🔹 <b>ผู้ยืม:</b> ${this.getDisplayName(this.state.user)}\n` +
                `🔹 <b>กำหนดคืน:</b> ${returnDate ? new Date(returnDate).toLocaleDateString('th-TH') : '-'}\n` +
                `--------------------------`;
            this.notifyTelegram(message, this.state.user.role);

            return true;
        }
        return false;
    }

    async returnItem(bookingId) {
        const booking = this.state.bookings.find(b => b.id == bookingId);
        if (booking && (booking.status === 'Borrowed' || booking.status === 'Violation')) {
            const item = this.state.items.find(i => i.id == (booking.item_id || booking.itemId));
            if (item) {
                item.available += parseInt(booking.qty);
                booking.status = 'Returned';
                booking.returned_date = new Date().toISOString();

                if (supabaseDB) {
                    try {
                        await Promise.all([
                            supabaseDB.from('items').update({ available: item.available }).eq('id', item.id),
                            supabaseDB.from('bookings').update({ status: 'Returned', returned_date: booking.returned_date }).eq('id', bookingId)
                        ]);
                    } catch (err) {
                        console.error('Supabase Sync Error:', err);
                    }
                }

                this.log(`Returned ${booking.qty} x ${item.name}`);
                this.save();

                // Notify Telegram
                const message = `✅ <b>มีการคืนพัสดุเรียบร้อย</b>\n` +
                    `--------------------------\n` +
                    `🔹 <b>รายการ:</b> ${item.name}\n` +
                    `🔹 <b>Asset ID:</b> ${(booking.asset_ids || booking.assetIds || []).join(', ') || '-'}\n` +
                    `🔹 <b>จำนวน:</b> ${booking.qty} เครื่อง\n` +
                    `🔹 <b>วันที่ยืม:</b> ${new Date(booking.date).toLocaleDateString('th-TH')}\n` +
                    `🔹 <b>รอบเวลาที่ยืม:</b> ${booking.start_time || booking.startTime || '-'} - ${booking.end_time || booking.endTime || '-'} น.\n` +
                    `🔹 <b>ผู้คืน:</b> ${this.getDisplayName(this.state.user)}\n` +
                    `🔹 <b>วันที่คืน:</b> ${new Date().toLocaleDateString('th-TH')}\n` +
                    `--------------------------`;
                this.notifyTelegram(message, this.state.user.role);

                return true;
            }
        }
        return false;
    }

    async bookRoom(roomId, datetime, startTime, endTime, note) {
        // Prevent backward booking
        const [y, M, d] = datetime.split('-').map(Number);
        const [h, m] = startTime.split(':').map(Number);
        const bookingStart = new Date(y, M - 1, d, h, m, 0);
        const now = new Date();
        if (bookingStart < now) return false;

        // Overlap detection
        const isBooked = this.state.bookings.some(b => {
            if (b.type !== 'room' || String(b.room_id || b.roomId) !== String(roomId) || b.date !== datetime || b.status !== 'Confirmed') return false;
            return (startTime < (b.end_time || b.endTime)) && (endTime > (b.start_time || b.startTime));
        });
        if (isBooked) return false;

        const room = this.state.rooms.find(r => r.id == roomId);
        if (room) {
            const bookingData = {
                id: Date.now(),
                type: 'room',
                room_id: roomId,
                room_name: room.name,
                user_id: this.state.user.username,
                user_role: this.state.user.role,
                date: datetime,
                start_time: startTime,
                end_time: endTime,
                note,
                status: 'Confirmed'
            };

            if (supabaseDB) {
                try {
                    await supabaseDB.from('bookings').insert([bookingData]);
                } catch (err) {
                    console.error('Supabase Sync Error:', err);
                }
            }

            this.state.bookings.push({ 
                ...bookingData, 
                roomId, 
                roomName: room.name, 
                startTime, 
                endTime,
                userId: this.state.user.username,
                userRole: this.state.user.role,
                created_at: new Date().toISOString()
            });
            this.log(`Booked Room ${room.name} on ${datetime}`);
            this.save();

            // Notify Telegram
            const message = `🏫 <b>มีการจองห้องเรียน</b>\n` +
                `--------------------------\n` +
                `🔹 <b>ห้อง:</b> ${room.name}\n` +
                `🔹 <b>วันที่:</b> ${new Date(datetime).toLocaleDateString('th-TH')}\n` +
                `🔹 <b>เวลา:</b> ${startTime} - ${endTime} น.\n` +
                `🔹 <b>ผู้จอง:</b> ${this.getDisplayName(this.state.user)}\n` +
                `🔹 <b>หมายเหตุ:</b> ${note || '-'}\n` +
                `--------------------------`;
            this.notifyTelegram(message, this.state.user.role);

            return true;
        }
        return false;
    }

    async cancelBooking(bookingId) {
        const booking = this.state.bookings.find(b => b.id == bookingId);
        if (booking && booking.type === 'room') {
            const now = new Date();
            const dateStr = booking.date;
            const startStr = booking.start_time || booking.startTime;
            const [y, M, d] = dateStr.split('-').map(Number);
            const [h, m] = startStr.split(':').map(Number);
            const startDateTime = new Date(y, M - 1, d, h, m, 0);

            const isBeforeStart = now < startDateTime;
            const status = isBeforeStart ? 'Cancelled' : 'Returned';
            const actionTitle = isBeforeStart ? 'ยกเลิกการจองห้องเรียน' : 'คืนห้องเรียน';

            if (supabaseDB) {
                try {
                    await supabaseDB.from('bookings').update({ status }).eq('id', bookingId);
                } catch (err) {
                    console.error('Supabase Sync Error:', err);
                }
            }

            booking.status = status;
            this.log(`${actionTitle}: ${booking.room_name || booking.roomName}`);
            this.save();

            // Notify Telegram
            const emoji = isBeforeStart ? '❌' : '✅';
            const message = `${emoji} <b>${actionTitle}</b>\n` +
                `--------------------------\n` +
                `🔹 <b>ห้อง:</b> ${booking.room_name || booking.roomName}\n` +
                `🔹 <b>วันที่:</b> ${new Date(booking.date).toLocaleDateString('th-TH')}\n` +
                `🔹 <b>เวลา:</b> ${booking.start_time || booking.startTime} - ${booking.end_time || booking.endTime} น.\n` +
                `🔹 <b>ผู้ดำเนินการ:</b> ${this.getDisplayName(this.state.user)}\n` +
                `--------------------------`;
            this.notifyTelegram(message, this.state.user.role);

            return { success: true, isBeforeStart };
        }
        return { success: false };
    }

    removeBooking(bookingId) {
        const index = this.state.bookings.findIndex(b => b.id == bookingId);
        if (index !== -1) {
            const booking = this.state.bookings[index];
            // If deleting a 'Borrowed' item, should we restore available count?
            // Usually 'clear' in history might mean 'delete the record'.
            // But if it's still borrowed, it's safer to return it first or alert.
            // For now, let's just allow deletion as an admin tool.
            this.state.bookings.splice(index, 1);
            this.log(`Deleted booking record #${bookingId}`);
            this.save();
            return true;
        }
        return false;
    }

    checkOverdueBookings() {
        if (!this.state.user) return; // Only check if logged in (or could be global)

        const now = new Date();
        let changed = false;

        this.state.bookings.forEach(booking => {
            if (booking.status !== 'Borrowed' && booking.status !== 'Confirmed') return;

            let dueDateTime;
            try {
                if (booking.type === 'room') {
                    const [y, M, d] = booking.date.split('-').map(Number);
                    const [h, m] = booking.endTime.split(':').map(Number);
                    dueDateTime = new Date(y, M - 1, d, h, m, 0);
                } else {
                    const baseDate = booking.returnDate || booking.date.split('T')[0];
                    const [y, M, d] = baseDate.split('-').map(Number);
                    const [h, m] = (booking.endTime || '00:00').split(':').map(Number);
                    dueDateTime = new Date(y, M - 1, d, h, m, 0);
                }
            } catch (e) {
                return;
            }

            if (isNaN(dueDateTime.getTime())) return;

            if (now >= dueDateTime) {
                const diffMs = now - dueDateTime;
                const diffMins = Math.floor(diffMs / 60000);
                const diffHours = diffMs / (1000 * 60 * 60);

                // Handling Violation (24+ hours)
                if (diffHours >= 24) {
                    if (!booking.violationAlertSent) {
                        booking.status = 'Violation';
                        booking.violationAlertSent = true;
                        booking.violationDate = now.toISOString();
                        this.log(`CRITICAL: Violation detected for ${booking.type} ${booking.itemName || booking.roomName} by ${booking.userId}`);
                        this.sendViolationNotification(booking);
                        changed = true;
                    }
                    return;
                }

                // Notification logic for < 24 hours:
                // First notification at exactly dueDateTime (or first check after it)
                // Subsequent every 30 minutes
                const lastNotify = booking.lastNotifyTime ? new Date(booking.lastNotifyTime) : null;

                // If never notified, notify immediately
                // If notified, check if 30 minutes have passed
                const shouldNotify = !lastNotify || (now - lastNotify >= 30 * 60000);

                if (shouldNotify) {
                    this.sendOverdueNotification(booking, diffMins);
                    booking.lastNotifyTime = now.toISOString();
                    booking.notifyCount = (booking.notifyCount || 0) + 1;
                    changed = true;
                }
            }
        });

        if (changed) this.save();
    }

    sendOverdueNotification(booking, diffMins) {
        const typeLabel = booking.type === 'item' ? 'คืนพัสดุ' : 'คืนห้องเรียน';
        const itemLabel = booking.type === 'item' ? 'รายการ' : 'ห้อง';
        const itemName = booking.type === 'item' ? booking.itemName : booking.roomName;
        const overdueText = diffMins === 0 ? 'ถึงกำหนดแล้ว' : `เกินกำหนดมาแล้ว ${diffMins} นาที`;

        let emoji = booking.notifyCount > 0 ? '⏰' : '⚠️';
        let title = booking.notifyCount > 0 ? `<b>แจ้งเตือนอีกครั้ง: ครบกำหนด${typeLabel}</b>` : `<b>แจ้งเตือน: ครบกำหนด${typeLabel}</b>`;

        const message = `${emoji} ${title}\n` +
            `--------------------------\n` +
            `🔹 <b>${itemLabel}:</b> ${itemName}\n` +
            `🔹 <b>ผู้ยืม/จอง:</b> ${this.getDisplayName(this.getUserInfo(booking.userId))}\n` +
            `🔹 <b>วันที่กำหนด:</b> ${new Date(booking.date || booking.returnDate).toLocaleDateString('th-TH')}\n` +
            `🔹 <b>เวลาที่กำหนด:</b> ${booking.startTime} - ${booking.endTime} น.\n` +
            `🔹 <b>สถานะ:</b> ยังไม่มีการคืน (${overdueText})\n` +
            `--------------------------`;

        this.notifyTelegram(message, booking.userRole);
    }

    sendViolationNotification(booking) {
        const typeLabel = booking.type === 'item' ? 'พัสดุ' : 'ห้องเรียน';
        const itemName = booking.type === 'item' ? booking.itemName : booking.roomName;

        const message = `🚨 <b>ประกาศเตือน: การทำผิดระเบียบ (Violation)</b> 🚨\n` +
            `--------------------------\n` +
            `ขณะนี้พบรายการที่<b>เกินกำหนดส่งคืนมากกว่า 24 ชั่วโมง</b>\n\n` +
            `🔹 <b>รายการ:</b> ${itemName}\n` +
            `🔹 <b>ผู้ทำรายการ:</b> ${this.getDisplayName(this.getUserInfo(booking.userId))}\n` +
            `🔹 <b>เวลาที่ควรคืน:</b> ${new Date(booking.date).toLocaleDateString('th-TH')} (${booking.endTime} น.)\n` +
            `🔹 <b>สถานะปัจจุบัน:</b> <pre>ทำผิดระเบียบการใช้งาน</pre>\n` +
            `--------------------------\n` +
            `📢 <i>ระบบกำลังดำเนินการส่ง "ใบแจ้งความผิด (PDF)" ไปยังกลุ่ม...</i>`;

        this.notifyTelegram(message, booking.userRole);

        // Trigger PDF generation if bridge exists
        if (window.onViolationDetected) {
            window.onViolationDetected(booking.id);
        }
    }

    async addItem(item) {
        this.state.items.push(item);
        this.log(`Added Item: ${item.name}`);
        this.save();

        if (supabaseDB) {
            try {
                const payload = {
                    id: item.id,
                    asset_id: item.assetId || item.asset_id,
                    name: item.name,
                    model: item.model,
                    category: item.category,
                    total: item.total,
                    available: item.available,
                    damaged: item.damaged,
                    remark: item.remark,
                    image: item.image
                };
                await supabaseDB.from('items').insert([payload]);
            } catch (err) {
                console.error('Supabase Add Item Error:', err);
            }
        }
        return true;
    }

    async deleteItem(id) {
        this.state.items = this.state.items.filter(i => i.id != id);
        this.log(`Deleted Item ID: ${id}`);
        this.save();

        if (supabaseDB) {
            try {
                await supabaseDB.from('items').delete().eq('id', id);
            } catch (err) {
                console.error('Supabase Delete Item Error:', err);
            }
        }
        return true;
    }

    async reportDamage(itemId, assetIds, note) {
        const item = this.state.items.find(i => i.id == itemId);
        if (item && assetIds.length > 0) {
            const qty = assetIds.length;
            item.damaged += qty;
            item.available -= qty;

            // Update Remark with damaged IDs
            let currentRemark = item.remark === '-' ? '' : item.remark;
            let currentIds = currentRemark.replace(/ ชำรุด/g, '').split(/[;,\s]/).filter(s => s && s.length > 0);
            let updatedIds = [...new Set([...currentIds, ...assetIds])];
            item.remark = updatedIds.join(', ') + ' ชำรุด';

            const damagedRecords = assetIds.map(aid => ({
                id: Date.now() + Math.random(),
                item_id: itemId,
                asset_id: aid,
                note,
                reported_date: new Date().toLocaleString(),
                timestamp: Date.now()
            }));

            if (supabaseDB) {
                try {
                    await Promise.all([
                        supabaseDB.from('items').update({ damaged: item.damaged, available: item.available, remark: item.remark }).eq('id', itemId),
                        supabaseDB.from('damaged_items').insert(damagedRecords)
                    ]);
                } catch (err) {
                    console.error('Supabase Sync Error:', err);
                }
            }

            this.state.damagedItems.push(...damagedRecords.map(r => ({ ...r, itemId: r.item_id, assetId: r.asset_id, reportedDate: r.reported_date })));
            this.log(`Reported damage: ${qty} x ${item.name}`);
            this.save();
            
            // Notify Telegram
            const message = `🚨 <b>แจ้งเตือน: พบพัสดุชำรุด</b>\n` +
                `--------------------------\n` +
                `🔹 <b>รายการ:</b> ${item.name}\n` +
                `🔹 <b>Asset ID:</b> ${assetIds.join(', ')}\n` +
                `🔹 <b>จำนวน:</b> ${qty} เครื่อง\n` +
                `🔹 <b>อาการ/สาเหตุ:</b> ${note || '-'}\n` +
                `🔹 <b>ผู้แจ้ง:</b> ${this.getDisplayName(this.state.user)}\n` +
                `🔹 <b>วัน-เวลา:</b> ${new Date().toLocaleString('th-TH')}\n` +
                `--------------------------`;
            this.notifyTelegram(message, this.state.user.role);
            
            return true;
        }
        return false;
    }

    async repairItem(itemId, assetIds, note) {
        const item = this.state.items.find(i => i.id == itemId);
        if (item && assetIds.length > 0) {
            const damagedIds = Utils.parseDamagedIds(item);
            let movedToDamaged = 0;

            assetIds.forEach(aid => {
                if (!damagedIds.includes(aid)) movedToDamaged++;
            });

            if (movedToDamaged > 0) {
                item.available -= movedToDamaged;
                item.damaged += movedToDamaged;
                let currentIds = item.remark === '-' ? [] : item.remark.replace(/ ชำรุด/g, '').split(/[;,\s]/).filter(s => s);
                item.remark = [...new Set([...currentIds, ...assetIds])].join(', ') + ' ชำรุด';
            }

            const repairData = {
                id: Date.now(),
                item_id: itemId,
                item_name: item.name,
                asset_ids: assetIds,
                note,
                status: 'Repairing',
                requested_date: new Date().toLocaleString()
            };

            if (supabaseDB) {
                try {
                    await Promise.all([
                        supabaseDB.from('items').update({ available: item.available, damaged: item.damaged, remark: item.remark }).eq('id', itemId),
                        supabaseDB.from('repairs').insert([repairData])
                    ]);
                } catch (err) {
                    console.error('Supabase Sync Error:', err);
                }
            }

            this.state.repairs.push({ ...repairData, itemId, assetIds, itemName: item.name, requestedDate: repairData.requested_date });
            this.log(`Sent to repair: ${item.name}`);
            this.save();
            
            // Notify Telegram
            const message = `🛠️ <b>แจ้งเตือน: ส่งซ่อมพัสดุ</b>\n` +
                `--------------------------\n` +
                `🔹 <b>รายการ:</b> ${item.name}\n` +
                `🔹 <b>Asset ID:</b> ${assetIds.join(', ')}\n` +
                `🔹 <b>จำนวน:</b> ${assetIds.length} เครื่อง\n` +
                `🔹 <b>อาการ:</b> ${note || '-'}\n` +
                `🔹 <b>ผู้ส่งซ่อม:</b> ${this.getDisplayName(this.state.user)}\n` +
                `🔹 <b>วัน-เวลา:</b> ${new Date().toLocaleString('th-TH')}\n` +
                `--------------------------`;
            this.notifyTelegram(message, this.state.user.role);
            
            return true;
        }
        return false;
    }

    async completeRepair(repairId) {
        const repair = this.state.repairs.find(r => r.id == repairId);
        if (repair && repair.status === 'Repairing') {
            const item = this.state.items.find(i => i.id == (repair.item_id || repair.itemId));
            if (item) {
                const qty = (repair.asset_ids || repair.assetIds).length;
                item.damaged -= qty;
                item.available += qty;

                let remarkParts = item.remark.replace(/ ชำรุด/g, '').split(/[;,\s]/).filter(s => s && s.length > 0);
                remarkParts = remarkParts.filter(id => !(repair.asset_ids || repair.assetIds).includes(id.trim()));
                item.remark = remarkParts.length > 0 ? remarkParts.join(', ') + ' ชำรุด' : '-';

                repair.status = 'Completed';
                repair.completedDate = new Date().toLocaleString();

                if (supabaseDB) {
                    try {
                        await Promise.all([
                            supabaseDB.from('items').update({ damaged: item.damaged, available: item.available, remark: item.remark }).eq('id', item.id),
                            supabaseDB.from('repairs').update({ status: 'Completed', completed_date: repair.completedDate }).eq('id', repairId)
                        ]);
                    } catch (err) {
                        console.error('Supabase Sync Error:', err);
                    }
                }

                this.log(`Repair Completed: ${item.name}`);
                this.save();

                // Notify Telegram
                const message = `🛠️ <b>พัสดุซ่อมเสร็จสิ้น</b>\n` +
                    `--------------------------\n` +
                    `🔹 <b>รายการ:</b> ${item.name}\n` +
                    `🔹 <b>Asset ID:</b> ${(repair.asset_ids || repair.assetIds || []).join(', ')}\n` +
                    `🔹 <b>สถานะ:</b> ซ่อมเสร็จแล้วและกลับเข้าสต็อก\n` +
                    `🔹 <b>ผู้ดำเนินการ:</b> ${this.getDisplayName(this.state.user)}\n` +
                    `--------------------------`;
                this.notifyTelegram(message, this.state.user.role);

                return true;
            }
        }
        return false;
    }

    log(action) {
        this.state.logs.unshift({
            id: Date.now(),
            user: this.state.user.username,
            action,
            timestamp: new Date().toLocaleString()
        });
    }

    async notifyTelegram(message, role = 'user') {
        const staffRoles = ['admin', 'engineering', 'comm_official'];
        let config = {
            botToken: '8426551920:AAHBXWCVUwD11Q950fdwe1-xUsTEry9Z4q8', // New Bot (General)
            chatId: '8554838755'
        };

        if (staffRoles.includes(role)) {
            config = {
                botToken: '8029547967:AAHwHLa0yVhtTqtBb_FSR39HGHSTfF_9sCk', // Original Bot (Staff)
                chatId: '8554838755'
            };
        }

        const url = `https://api.telegram.org/bot${config.botToken}/sendMessage`;

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    chat_id: config.chatId,
                    text: message,
                    parse_mode: 'HTML'
                })
            });
            if (!response.ok) {
                const errorText = await response.text();
                console.error('Telegram notification failed:', errorText);
            } else {
                console.log('Telegram notification sent successfully to', role);
            }
        } catch (error) {
            console.error('Error sending Telegram notification:', error);
        }
    }

    async notifyTelegramDocument(blob, filename, caption = '', role = 'user') {
        const staffRoles = ['admin', 'engineering', 'comm_official'];
        let config = {
            botToken: '8426551920:AAHBXWCVUwD11Q950fdwe1-xUsTEry9Z4q8', // New Bot (General)
            chatId: '8554838755'
        };

        if (staffRoles.includes(role)) {
            config = {
                botToken: '8029547967:AAHwHLa0yVhtTqtBb_FSR39HGHSTfF_9sCk', // Original Bot (Staff)
                chatId: '8554838755'
            };
        }

        const url = `https://api.telegram.org/bot${config.botToken}/sendDocument`;

        const formData = new FormData();
        formData.append('chat_id', config.chatId);
        formData.append('document', blob, filename);
        if (caption) formData.append('caption', caption);

        try {
            const response = await fetch(url, {
                method: 'POST',
                body: formData
            });
            if (!response.ok) {
                const errorText = await response.text();
                console.error('Telegram document sending failed:', errorText);
            } else {
                console.log('Telegram document sent successfully to', role);
            }
        } catch (error) {
            console.error('Error sending Telegram document:', error);
        }
    }

    async authenticate(username, password) {
        console.log('Authenticating:', username);

        // 1. Try Supabase first
        if (supabaseDB) {
            try {
                const { data, error } = await supabaseDB
                    .from('users')
                    .select('*')
                    .or(`username.ilike.${username},fullname.ilike.${username}`)
                    .eq('password', password)
                    .maybeSingle();

                if (error) {
                    console.error('Supabase Auth Query Error:', error);
                    throw new Error(`ฐานข้อมูลขัดข้อง: ${error.message}`);
                }

                if (data) {
                    const user = {
                        id: data.id,
                        prefix: data.prefix,
                        fullname: data.fullname,
                        username: data.username,
                        password: data.password,
                        phone: data.phone,
                        email: data.email,
                        position: data.position,
                        role: data.role,
                        dept: data.dept,
                        profilePic: data.profile_pic
                    };

                    // Sync to local
                    const idx = this.state.users.findIndex(u => u.username.toLowerCase() === user.username.toLowerCase());
                    if (idx === -1) {
                        this.state.users.push(user);
                    } else {
                        this.state.users[idx] = user;
                    }
                    this.save();
                    console.log('Authenticated via Supabase:', user.username);
                    return user;
                } else {
                    console.log('No matching user found in Supabase.');
                }
            } catch (err) {
                console.error('Supabase Auth error catch:', err);
                // Rethrow critical DB errors
                if (err.message && err.message.includes('ฐานข้อมูล')) throw err;
            }
        }

        // 2. Fallback to local state (for admin or offline)
        const localUser = this.state.users.find(u =>
            (u.username.toLowerCase() === username.toLowerCase() || (u.fullname && u.fullname.toLowerCase() === username.toLowerCase())) &&
            u.password === password
        );

        if (localUser) {
            console.log('Authenticated via local state');
            return localUser;
        }

        return null;
    }

    async addUser(user) {
        console.log('addUser called for:', user.username);
        if (!user || !user.username) return false;

        const normalizedUsername = user.username.toLowerCase();

        // Check if username exists locally first (for speed)
        if (this.state.users.some(u => u.username.toLowerCase() === normalizedUsername)) {
            return false;
        }

        // Save to Supabase
        if (supabaseDB) {
            try {
                const { data, error } = await supabaseDB
                    .from('users')
                    .insert([{
                        id: user.id,
                        prefix: user.prefix,
                        fullname: user.fullname,
                        username: user.username,
                        password: user.password,
                        phone: user.phone,
                        email: user.email,
                        position: user.position,
                        role: user.role,
                        dept: user.dept,
                        profile_pic: user.profilePic
                    }]);

                if (error) {
                    console.error('Supabase Error:', error);
                    if (error.code === '23505') return false; // Duplicate username
                    // If supabaseDB fails, we still proceed with local for offline support (optional)
                }
                console.log('Supabase sync finished');
            } catch (err) {
                console.error('Connection failed:', err);
            }
        }

        console.log('Adding user to local state');
        this.state.users.push(user);
        this.save();
        return true;
    }

    async removeUser(userId) {
        if (supabaseDB) {
            await supabaseDB.from('users').delete().eq('id', userId);
        }
        this.state.users = this.state.users.filter(u => u.id != userId);
        this.save();
    }

    async updateUser(id, updatedData) {
        const index = this.state.users.findIndex(u => u.id == id);
        if (index !== -1) {
            const user = this.state.users[index];

            if (updatedData.username && updatedData.username !== user.username) {
                if (this.state.users.some(u => u.username.toLowerCase() === updatedData.username.toLowerCase())) {
                    return false;
                }
            }

            // Update Supabase
            if (supabaseDB) {
                const updatePayload = {
                    id: id,
                    prefix: updatedData.prefix,
                    fullname: updatedData.fullname,
                    username: updatedData.username,
                    password: updatedData.password,
                    phone: updatedData.phone,
                    email: updatedData.email,
                    position: updatedData.position,
                    role: updatedData.role,
                    dept: updatedData.dept,
                    profile_pic: updatedData.profilePic,
                    updated_at: new Date().toISOString()
                };
                const { error } = await supabaseDB.from('users').upsert([updatePayload]);
                if (error) console.error('Supabase Update Error:', error);
            }

            this.state.users[index] = { ...user, ...updatedData };
            this.save();
            return true;
        }
        return false;
    }

    getUserInfo(username) {
        return this.state.users.find(u => u.username === username) || { prefix: '', fullname: username, position: '-', dept: '-' };
    }

    getDisplayName(user) {
        if (!user) return '-';
        const prefix = user.prefix ? `${user.prefix} ` : '';
        return `${prefix}${user.fullname || user.username}`;
    }

    async updateItem(itemId, updatedData) {
        const index = this.state.items.findIndex(i => i.id == itemId);
        if (index !== -1) {
            this.state.items[index] = { ...this.state.items[index], ...updatedData };
            
            if (supabaseDB) {
                try {
                    const updatePayload = {
                        name: updatedData.name,
                        model: updatedData.model,
                        category: updatedData.category,
                        image: updatedData.image,
                        total: updatedData.total,
                        available: updatedData.available,
                        damaged: updatedData.damaged,
                        remark: updatedData.remark,
                        asset_id: updatedData.assetId || updatedData.asset_id,
                        updated_at: new Date().toISOString()
                    };
                    await supabaseDB.from('items').update(updatePayload).eq('id', itemId);
                } catch (err) {
                    console.error('Supabase Item Update Error:', err);
                }
            }

            this.log(`Updated item: ${this.state.items[index].name}`);
            this.save();
            return true;
        }
        return false;
    }

    getStats() {
        return {
            totalItems: this.state.items.reduce((acc, i) => acc + i.total, 0),
            borrowedItems: this.state.bookings.filter(b => b.type === 'item' && b.status === 'Borrowed').reduce((acc, b) => acc + parseInt(b.qty), 0),
            activeBookings: this.state.bookings.filter(b => b.type === 'room' && new Date(b.date) >= new Date()).length,
            totalUsers: this.state.users.length
        };
    }

    async fetchUsersFromDB() {
        if (!supabaseDB) return;
        try {
            const { data, error } = await supabaseDB
                .from('users')
                .select('*');

            if (error) throw error;

            if (data && data.length > 0) {
                // Map Supabase fields back to app fields if necessary
                const users = data.map(u => ({
                    id: u.id,
                    prefix: u.prefix,
                    fullname: u.fullname,
                    username: u.username,
                    password: u.password,
                    phone: u.phone,
                    email: u.email,
                    position: u.position,
                    role: u.role,
                    dept: u.dept,
                    profilePic: u.profile_pic,
                    createdAt: u.created_at
                }));

                // Merge Supabase users with local state (don't overwrite local admin if not in DB)
                const currentUsers = [...this.state.users];
                users.forEach(remoteUser => {
                    const idx = currentUsers.findIndex(u => u.username.toLowerCase() === remoteUser.username.toLowerCase());
                    if (idx !== -1) {
                        currentUsers[idx] = { ...currentUsers[idx], ...remoteUser };
                    } else {
                        currentUsers.push(remoteUser);
                    }
                });

                this.state.users = currentUsers;
                this.save();
                console.log('Users synced and merged from Supabase. Total users:', this.state.users.length);
            }
        } catch (err) {
            console.error('Sync Error:', err);
        }
    }
}

const store = new Store();
