/**
 * Utility functions for the application
 */

const Utils = {
    getStatusColor(status) {
        switch (status) {
            case 'Pending': return 'badge-warning';
            case 'Confirmed': return 'badge-success';
            case 'Borrowed': return 'badge-primary';
            case 'Returned': return 'badge-secondary';
            case 'Rejected': return 'badge-danger';
            case 'Cancelled': return 'badge-danger';
            case 'Violation': return 'badge-danger';
            case 'Repairing': return 'badge-warning';
            case 'Completed': return 'badge-success';
            default: return 'badge-secondary';
        }
    },

    getRoleBadge(role) {
        const badges = {
            admin: '<span class="badge" style="background: linear-gradient(135deg, #6366f1, #4f46e5); padding: 0.4rem 0.8rem;"><i class="fa-solid fa-user-shield"></i> ผู้ดูแลระบบ</span>',
            user: '<span class="badge" style="background: rgba(255,255,255,0.1); color: #94a3b8; border: 1px solid var(--glass-border);">ครูผู้สอน</span>',
            student: '<span class="badge" style="background: rgba(255,255,255,0.1); color: #94a3b8; border: 1px solid var(--glass-border);">นักเรียนจ่าอากาศ</span>',
            engineering: '<span class="badge" style="background: linear-gradient(135deg, #10b981, #059669); padding: 0.4rem 0.8rem;"><i class="fa-solid fa-gears"></i> งานวิศวกรรม</span>',
            comm_official: '<span class="badge" style="background: linear-gradient(135deg, #f59e0b, #d97706); padding: 0.4rem 0.8rem; color: #fff;"><i class="fa-solid fa-user-tie"></i> ข้าราชการแผนกสื่อสาร</span>'
        };
        return badges[role] || `<span class="badge badge-secondary">${role}</span>`;
    },

    getStatusBadge(status) {
        const colors = {
            'Borrowed': 'badge-primary',
            'Confirmed': 'badge-success',
            'Returned': 'badge-secondary',
            'Violation': 'badge-danger',
            'Cancelled': 'badge-secondary',
            'Repairing': 'badge-warning',
            'Completed': 'badge-success'
        };
        const labels = {
            'Borrowed': 'กำลังยืม',
            'Confirmed': 'จองแล้ว',
            'Returned': 'คืนแล้ว',
            'Violation': 'ผิดระเบียบ',
            'Cancelled': 'ยกเลิก',
            'Repairing': 'กำลังซ่อม',
            'Completed': 'ซ่อมเสร็จ'
        };
        return `<span class="badge ${colors[status] || ''}">${labels[status] || status}</span>`;
    },

    toast(message, type = 'info') {
        const container = document.getElementById('toast-container') || this.createToastContainer();
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        const icons = {
            success: 'fa-circle-check',
            error: 'fa-circle-xmark',
            warning: 'fa-circle-exclamation',
            info: 'fa-circle-info'
        };

        toast.innerHTML = `
            <i class="fa-solid ${icons[type]}"></i>
            <div class="toast-content">
                <div class="toast-title">${type.charAt(0).toUpperCase() + type.slice(1)}</div>
                <div class="toast-message">${message}</div>
            </div>
        `;
        
        container.appendChild(toast);
        
        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 4000);
    },

    createToastContainer() {
        const container = document.createElement('div');
        container.id = 'toast-container';
        document.body.appendChild(container);
        return container;
    },

    parseAssetIdRange(assetIdStr) {
        if (!assetIdStr || assetIdStr === '-') return [];

        const rangeMatch = assetIdStr.match(/^(.*?)(\d+)\s*[-–]\s*(\d+)$/);
        if (rangeMatch) {
            const prefix = rangeMatch[1];
            const startStr = rangeMatch[2];
            const startNum = parseInt(startStr);
            const endNum = parseInt(rangeMatch[3]);
            const padding = startStr.length;
            const ids = [];
            for (let i = startNum; i <= endNum; i++) {
                const paddedNum = i.toString().padStart(padding, '0');
                ids.push(`${prefix}${paddedNum}`);
            }
            return ids;
        }
        return assetIdStr.split(',').map(s => s.trim()).filter(s => s);
    },

    parseDamagedIds(item) {
        if (!item || !item.damaged || item.damaged === 0) return [];

        const allValidIds = this.parseAssetIdRange(item.assetId);
        const remarkText = (item.remark || '').replace(/ชำรุด/g, '');

        const words = remarkText.match(/[A-Za-z0-9-]+/g) || [];
        let foundIds = words.map(w => w.trim());

        if (allValidIds.length > 0) {
            foundIds = foundIds.filter(w => allValidIds.includes(w));
        } else {
            foundIds = foundIds.filter(w => w.length > 1);
        }

        foundIds = [...new Set(foundIds)];

        if (foundIds.length > 0) {
            return foundIds;
        }

        let result = [];
        for (let i = 1; i <= item.damaged; i++) {
            result.push(`เครื่องที่ ${i}`);
        }
        return result;
    },

    getTitle(page) {
        const titles = {
            'home': 'หน้าหลัก',
            'dashboard': 'Dashboard & Summary',
            'inventory': 'ยืมพัสดุ',
            'rooms': 'จองห้องเรียน',
            'history': 'ประวัติระบบ (ละเอียด)',
            'my-borrowings': 'รายการยืมและจองของฉัน',
            'members': 'จัดการสมาชิก',
            'repair': 'แจ้งซ่อมพัสดุ',
            'return': 'คืนพัสดุ',
            'register': 'สมัครสมาชิกใหม่',
            'damaged': 'รายการพัสดุชำรุด',
            'violation-list': 'รายการใบแจ้งความผิด (เกินกำหนด 24 ชม.)',
            'profile': 'ข้อมูลส่วนตัวผู้ดูแลระบบ / สมาชิก'
        };
        return titles[page] || 'หน้าแรก';
    },

    getItemImage(img) {
        if (!img) return 'items_images/item_8.jpg';
        if (img.startsWith('data:image')) return img;
        return `items_images/${img}`;
    }
};

window.Utils = Utils;
window.getStatusColor = Utils.getStatusColor;
window.getRoleBadge = Utils.getRoleBadge;
window.parseAssetIdRange = Utils.parseAssetIdRange;
window.parseDamagedIds = Utils.parseDamagedIds;
window.getTitle = Utils.getTitle;
