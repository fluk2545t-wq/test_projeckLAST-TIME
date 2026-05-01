/**
 * Main Application Entry Point
 */

// Global Error Handler for Mobile Debugging
window.onerror = function(msg, url, line, col, error) {
    console.error('Global Error:', msg, url, line, col, error);
    if (window.Utils && window.Utils.toast) {
        window.Utils.toast(`ระบบขัดข้อง: ${msg}`, 'error');
    }
    return false;
};

window.onunhandledrejection = function(event) {
    console.error('Unhandled Promise Rejection:', event.reason);
    if (window.Utils && window.Utils.toast) {
        window.Utils.toast(`ระบบขัดข้อง (Promise): ${event.reason.message || event.reason}`, 'error');
    }
};

// Global Loading Helpers
window.showLoading = (text = 'กำลังดำเนินการ...') => {
    const overlay = document.getElementById('loading-overlay');
    const textEl = document.getElementById('loading-text');
    if (overlay && textEl) {
        textEl.textContent = text;
        overlay.style.display = 'flex';
    }
};

window.hideLoading = () => {
    const overlay = document.getElementById('loading-overlay');
    if (overlay) overlay.style.display = 'none';
};

document.addEventListener('DOMContentLoaded', async () => {
    // --- Selectors ---
    const app = document.getElementById('app');
    const authView = document.getElementById('auth-view');
    const registerView = document.getElementById('register-view');
    const dashboardView = document.getElementById('dashboard-view');
    const contentArea = document.getElementById('content-area');
    const navLinks = document.querySelectorAll('.nav-links li');
    const pageTitle = document.getElementById('page-title');
    const logoutBtn = document.getElementById('logout-btn');
    const userDisplayName = document.getElementById('user-display-name');
    const userRole = document.getElementById('user-role');

    // Initialize Render engine
    Render.init(contentArea);

    // --- State Initialization & Migrations ---
    const initApp = () => {
        // Migration: Ensure admin user exists
        const adminUser = store.state.users.find(u => u.username === 'admin');
        if (!adminUser) {
            store.state.users.push({
                id: 'admin-key', prefix: 'จ.อ.', fullname: 'นพโรจน์ สอนนนท์ฐีกูล',
                username: 'admin', password: '111452', role: 'admin',
                position: 'พนักงานวิทยุ (ชกท.๒๙๑)', dept: 'ฝ่ายสื่อสาร แผนกวิชาสื่อสาร'
            });
            store.save();
        }

        // Migration: Damaged items collection
        if (store.state.damagedItems.length === 0) {
            store.state.items.forEach(item => {
                if (item.damaged > 0) {
                    Utils.parseDamagedIds(item).forEach(aid => {
                        store.state.damagedItems.push({
                            id: Date.now() + Math.random(), itemId: item.id, assetId: aid,
                            reportedDate: new Date().toLocaleString(), timestamp: Date.now()
                        });
                    });
                }
            });
            store.save();
        }
    };

    // Optimized Startup Sequence
    const storedUser = localStorage.getItem('user');
    
    if (!storedUser) {
        // Not logged in: Show Auth view immediately, fetch data in background
        initApp();
        store.fetchAllData().catch(err => console.error('Background fetch failed:', err));
    } else {
        // Logged in: Show loading, sync data, then show Dashboard
        try {
            showLoading('กำลังซิงค์ข้อมูล...');
            await store.fetchAllData();
        } catch (err) {
            console.error('Initial data fetch failed:', err);
        } finally {
            hideLoading();
        }
        initApp();
    }
    // store.fetchUsersFromDB(); // fetchAllData already fetches users

    // Navigation initialization
    navLinks.forEach(li => {
        li.addEventListener('click', () => {
            const page = li.dataset.page;
            if (page) renderPage(page);
        });
    });

    // --- Auth Logic ---
    window.showAuth = () => {
        authView.classList.add('active');
        registerView.classList.remove('active');
        dashboardView.classList.remove('active');
        document.body.style.overflow = 'hidden';
    };

    window.showDashboard = () => {
        const user = JSON.parse(localStorage.getItem('user'));
        if (!user) return showAuth();

        authView.classList.remove('active');
        registerView.classList.remove('active');
        dashboardView.classList.add('active');
        document.body.style.overflow = 'auto';

        userDisplayName.textContent = (user.prefix || '') + (user.fullname || user.username);
        userRole.innerHTML = Utils.getRoleBadge(user.role);
        
        // Sidebar restrictions based on role
        document.querySelectorAll('.nav-links li').forEach(li => {
            const isAdmin = user.role === 'admin';
            const isStudent = user.role === 'student';

            // Admin only features (Members, Simulation, Sync, Full History, Violations)
            if (li.id === 'nav-members' || li.id === 'nav-sim' || li.id === 'nav-sync' || li.id === 'nav-history' || li.id === 'nav-violation') {
                li.style.display = isAdmin ? 'flex' : 'none';
            }

            // Dashboard is now visible to everyone (including students)
            if (li.id === 'nav-dashboard') {
                li.style.display = 'flex';
            }

            // Features hidden for students (Damaged Items, Repair)
            if (li.id === 'nav-damaged' || li.id === 'nav-repair') {
                li.style.display = isStudent ? 'none' : 'flex';
            }
        });

        const lastPage = localStorage.getItem('lastPage') || 'home';
        localStorage.removeItem('lastPage');
        renderPage(lastPage);
    };

    // Navigation
    window.renderPage = (page, params = null) => {
        const user = JSON.parse(localStorage.getItem('user'));

        // Permission Check: Prevent students from accessing damaged/repair pages
        if (user && user.role === 'student' && (page === 'damaged' || page === 'repair')) {
            Utils.toast('เฉพาะเจ้าหน้าที่เท่านั้นที่สามารถเข้าถึงส่วนนี้ได้', 'error');
            return Render.home();
        }

        window.currentPage = page;
        pageTitle.textContent = Utils.getTitle(page);
        
        // Update active nav
        navLinks.forEach(li => {
            li.classList.remove('active');
            if (li.dataset.page === page) li.classList.add('active');
        });

        // Close sidebar on mobile
        document.querySelector('.sidebar').classList.remove('active');
        document.getElementById('sidebar-overlay').classList.remove('active');

        // Render Page
        if (Render[page]) {
            Render[page](params);
        } else if (page === 'violation-list') {
            Render.violationList();
        } else if (page === 'my-profile') {
            Render.myProfile();
        } else {
            console.warn('Page not found:', page);
            Render.home();
        }
        
        window.scrollTo(0, 0);
    };

    // Mobile Menu Handler
    const menuToggle = document.getElementById('mobile-menu-toggle');
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.getElementById('sidebar-overlay');

    if (menuToggle && sidebar && overlay) {
        const toggleMenu = () => {
            sidebar.classList.toggle('active');
            overlay.classList.toggle('active');
        };

        menuToggle.addEventListener('click', toggleMenu);
        overlay.addEventListener('click', toggleMenu);
    }

    // --- Login Form ---
    document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = e.target.querySelector('button[type="submit"]');
        const originalBtnText = submitBtn.innerHTML;
        
        const u = e.target.username.value.trim();
        const p = e.target.password.value.trim();
        
        if (!u || !p) {
            Utils.toast('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน', 'error');
            return;
        }

        // Set Loading State
        showLoading('กำลังเข้าสู่ระบบ...');
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังเข้าสู่ระบบ...';

        // Force browser to paint UI before heavy async task
        setTimeout(async () => {
            try {
                console.log('Attempting login for:', u);
                const user = await store.authenticate(u, p);

                if (user) {
                    console.log('Login success:', user.username);
                    
                    try {
                        const { profilePic, ...lightweightUser } = user;
                        localStorage.setItem('user', JSON.stringify(lightweightUser));
                    } catch (storageErr) {
                        console.warn('Could not save current user to localStorage (Quota exceeded)');
                    }
                    
                    store.state.user = user;
                    showDashboard();
                    Utils.toast(`ยินดีต้อนรับคุณ ${user.fullname || user.username}`, 'success');
                } else {
                    console.log('Login failed: Invalid credentials');
                    Utils.toast('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 'error');
                }
            } catch (err) {
                console.error('Login Error Trace:', err);
                Utils.toast(`เกิดข้อผิดพลาด: ${err.message || 'ไม่สามารถติดต่อฐานข้อมูลได้'}`, 'error');
            } finally {
                // Restore Button State
                hideLoading();
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalBtnText;
            }
        }, 50);
    });

    // User Profile Sidebar Click
    const sidebarProfile = document.querySelector('.user-profile');
    if (sidebarProfile) {
        sidebarProfile.style.cursor = 'pointer';
        sidebarProfile.id = 'sidebar-profile-link';
        sidebarProfile.onclick = () => renderPage('my-profile');
    }

    // Logout
    logoutBtn.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent clicking logout from also opening profile
        if(confirm('ยืนยันการออกจากระบบ?')) {
            localStorage.removeItem('user');
            store.state.user = null;
            showAuth();
        }
    });

    // Image Upload helper
    const setupUpload = (id, prev) => {
        const input = document.getElementById(id);
        const preview = document.getElementById(prev);
        if (input && preview) {
            input.onchange = (e) => {
                if (!e.target.files[0]) return;
                const reader = new FileReader();
                reader.onload = (ev) => {
                    preview.innerHTML = `<img src="${ev.target.result}">`;
                    window.tempProfilePic = ev.target.result;
                };
                reader.readAsDataURL(e.target.files[0]);
            };
        }
    };
    setupUpload('reg-profile-pic', 'reg-profile-preview');
    setupUpload('add-mem-profile-pic', 'add-mem-profile-preview');
    setupUpload('edit-mem-profile-pic', 'edit-mem-profile-preview');

    // Registration
    document.getElementById('go-to-register').onclick = () => { authView.classList.remove('active'); registerView.classList.add('active'); };
    document.getElementById('go-to-login').onclick = () => { registerView.classList.remove('active'); authView.classList.add('active'); };

    // Parcel Image Edit Helper
    const editImageFile = document.getElementById('edit-image-file');
    const editImageData = document.getElementById('edit-image-data');
    const btnDeleteImage = document.getElementById('btn-delete-image');

    if (editImageFile) {
        editImageFile.onchange = (e) => {
            if (!e.target.files[0]) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                editImageData.value = ev.target.result;
                Handlers.updateEditPreview(ev.target.result);
            };
            reader.readAsDataURL(e.target.files[0]);
        };
    }

    if (btnDeleteImage) {
        btnDeleteImage.onclick = () => {
            if (confirm('ยืนยันลบรูปภาพพัสดุ?')) {
                editImageData.value = '';
                editImageFile.value = '';
                Handlers.updateEditPreview('');
            }
        };
    }

    // Form Submissions
    document.getElementById('register-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const password = document.getElementById('reg-password').value;
        const confirmPassword = document.getElementById('reg-confirm-password').value;

        if (password !== confirmPassword) {
            return Utils.toast('รหัสผ่านไม่ตรงกัน', 'error');
        }

        const userData = {
            id: Date.now().toString(),
            prefix: document.getElementById('reg-prefix').value,
            fullname: document.getElementById('reg-fullname').value,
            username: document.getElementById('reg-username').value,
            password: password,
            phone: document.getElementById('reg-phone').value,
            email: document.getElementById('reg-email').value,
            position: document.getElementById('reg-position').value,
            role: document.getElementById('reg-role').value,
            dept: document.getElementById('reg-dept').value,
            profilePic: window.tempProfilePic || null
        };

        console.log('Submitting registration form...');
        if (await store.addUser(userData)) {
            console.log('Registration successful, redirecting...');
            Utils.toast('สมัครสมาชิกสำเร็จ!', 'success');
            
            // Clear preview
            window.tempProfilePic = null;
            if (document.getElementById('reg-profile-preview')) {
                document.getElementById('reg-profile-preview').innerHTML = '<i class="fa-solid fa-user"></i>';
            }
            e.target.reset();

            // Redirect to Login
            setTimeout(() => {
                if (window.showAuth) {
                    window.showAuth();
                } else {
                    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
                    document.getElementById('auth-view').classList.add('active');
                }
            }, 500);
        } else {
            Utils.toast('ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว', 'error');
        }
    });

    document.getElementById('add-member-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const password = document.getElementById('add-mem-password').value;
        const confirmPassword = document.getElementById('add-mem-confirm-password').value;

        if (password !== confirmPassword) {
            return Utils.toast('รหัสผ่านไม่ตรงกัน', 'error');
        }

        const userData = {
            id: Date.now().toString(),
            prefix: document.getElementById('add-mem-prefix').value,
            fullname: document.getElementById('add-mem-fullname').value,
            username: document.getElementById('add-mem-username').value,
            password: password,
            phone: document.getElementById('add-mem-phone').value,
            email: document.getElementById('add-mem-email').value,
            position: document.getElementById('add-mem-position').value,
            role: document.getElementById('add-mem-role').value,
            dept: document.getElementById('add-mem-dept').value,
            profilePic: window.tempProfilePic || null
        };

        if (await store.addUser(userData)) {
            Utils.toast('เพิ่มสมาชิกสำเร็จ', 'success');
            document.getElementById('add-member-modal').classList.remove('active');
            e.target.reset();
            window.tempProfilePic = null;
            document.getElementById('add-mem-profile-preview').innerHTML = '<i class="fa-solid fa-user"></i>';
            Render.members();
            localStorage.setItem('lastPage', window.currentPage || 'members');
            setTimeout(() => location.reload(), 1500);
        } else {
            Utils.toast('ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว', 'error');
        }
    });

    document.getElementById('borrow-form').onsubmit = (e) => Handlers.handleBorrow(e);
    document.getElementById('booking-form').onsubmit = (e) => Handlers.handleBooking(e);
    document.getElementById('edit-item-form').onsubmit = (e) => Handlers.handleEditItem(e);
    document.getElementById('repair-form').onsubmit = (e) => Handlers.handleRepair(e);
    document.getElementById('report-damage-form').onsubmit = (e) => Handlers.handleReportDamage(e);
    
    document.getElementById('edit-member-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('edit-mem-id').value;
        const password = document.getElementById('edit-mem-password').value;

        const userData = {
            prefix: document.getElementById('edit-mem-prefix').value,
            fullname: document.getElementById('edit-mem-fullname').value,
            username: document.getElementById('edit-mem-username').value,
            password: password,
            phone: document.getElementById('edit-mem-phone').value,
            email: document.getElementById('edit-mem-email').value,
            position: document.getElementById('edit-mem-position').value,
            role: document.getElementById('edit-mem-role').value,
            dept: document.getElementById('edit-mem-dept').value,
            profilePic: window.tempProfilePic || null,
            updatedAt: new Date().toISOString()
        };

        if (await store.updateUser(id, userData)) {
            document.getElementById('edit-member-modal').classList.remove('active');
            Render.members();
            Utils.toast('แก้ไขข้อมูลสำเร็จ', 'success');
            localStorage.setItem('lastPage', window.currentPage || 'members');
            setTimeout(() => location.reload(), 1500);
        } else {
            Utils.toast('ไม่สามารถบันทึกข้อมูลได้ (ชื่อผู้ใช้อาจซ้ำ)', 'error');
        }
    });

    // Refresh button
    document.getElementById('refresh-btn')?.addEventListener('click', () => {
        renderPage(window.currentPage || 'home');
    });

    // Initial view
    // Initial view after data is ready
    if (localStorage.getItem('user')) showDashboard(); else showAuth();

    // Sidebar Scroll Helper
    const navLinksList = document.querySelector('.nav-links');
    const scrollDownBtn = document.getElementById('sidebar-scroll-down');

    if (navLinksList && scrollDownBtn) {
        const updateScrollHint = () => {
            const isScrollable = navLinksList.scrollHeight > navLinksList.clientHeight;
            const isAtBottom = navLinksList.scrollHeight - navLinksList.scrollTop <= navLinksList.clientHeight + 10;
            scrollDownBtn.style.display = (isScrollable && !isAtBottom) ? 'flex' : 'none';
        };

        navLinksList.addEventListener('scroll', updateScrollHint);
        window.addEventListener('resize', updateScrollHint);
        
        scrollDownBtn.onclick = () => {
            navLinksList.scrollBy({ top: 100, behavior: 'smooth' });
        };

        // Check initially and after page renders
        setTimeout(updateScrollHint, 500);
        
        // Observer for dynamic menu changes (like admin items appearing/disappearing)
        const observer = new MutationObserver(updateScrollHint);
        observer.observe(navLinksList, { childList: true, subtree: true });
    }

    // Periodic Checks
    setInterval(() => store.checkOverdueBookings(), 600000); // 10 mins
});

// Global functions needed by HTML
window.openImageViewer = (e, src, title) => {
    const modal = document.getElementById('image-viewer-modal');
    const img = document.getElementById('full-image');
    const caption = document.getElementById('image-caption');
    if (modal && img) {
        img.src = src;
        if (caption) caption.textContent = title || '';
        modal.classList.add('active');
        modal.style.display = 'flex';
        modal.style.visibility = 'visible';
    }
};

window.runViolationSimulation = () => {
    const bookings = store.state.bookings.filter(b => b.status === 'Borrowed' || b.status === 'Confirmed');
    if (bookings.length === 0) return alert('ไม่มีรายการที่กำลังยืมหรือจองอยู่ในขณะนี้ (กรุณายืมของก่อนทดสอบ)');
    
    if (confirm('คุณต้องการจำลองสถานะ "ทำผิดระเบียบ (เกิน 24 ชม.)" ให้กับรายการล่าสุดใช่หรือไม่?')) {
        const last = bookings[bookings.length - 1];
        // Set date to 2 days ago
        const pastDate = new Date();
        pastDate.setDate(pastDate.getDate() - 2);
        
        if (last.type === 'item') {
            last.returnDate = pastDate.toISOString().split('T')[0];
            last.date = pastDate.toISOString();
        } else {
            last.date = pastDate.toISOString().split('T')[0];
        }
        
        store.checkOverdueBookings();
        renderPage('violation-list');
        alert('จำลองสถานะละเมิดระเบียบสำเร็จ! ระบบได้ส่งการแจ้งเตือนไปยังกลุ่ม Staff แล้ว');
    }
};

window.onViolationDetected = (bookingId) => {
    Handlers.generateViolationPDF(bookingId, true);
};

window.syncDataToCloud = async () => {
    if (confirm('คุณต้องการอัปโหลดข้อมูลจากเครื่องนี้ (Local) ไปยังระบบ Cloud (Supabase) หรือไม่?\n\n*หมายเหตุ: ข้อมูลที่มีอยู่เดิมบน Cloud จะถูกอัปเดตตามข้อมูลจากเครื่องนี้*')) {
        Utils.toast('กำลังอัปโหลดข้อมูล...', 'info');
        try {
            await store.syncLocalDataToSupabase();
            Utils.toast('อัปโหลดข้อมูลสำเร็จ!', 'success');
            setTimeout(() => location.reload(), 1500);
        } catch (err) {
            Utils.toast('เกิดข้อผิดพลาดในการอัปโหลด', 'error');
        }
    }
};

    // Registration Scroll Helper
    const regCard = document.querySelector('#register-view .auth-card');
    const regScrollHint = document.getElementById('reg-scroll-hint');

    if (regCard && regScrollHint) {
        const updateRegScrollHint = () => {
            const isScrollable = regCard.scrollHeight > regCard.clientHeight;
            const isAtBottom = regCard.scrollHeight - regCard.scrollTop <= regCard.clientHeight + 20;
            regScrollHint.style.display = (isScrollable && !isAtBottom) ? 'flex' : 'none';
        };

        regCard.addEventListener('scroll', updateRegScrollHint);
        window.addEventListener('resize', updateRegScrollHint);
        
        // Check when registration view becomes active
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.attributeName === 'class' && regCard.closest('#register-view').classList.contains('active')) {
                    setTimeout(updateRegScrollHint, 300);
                }
            });
        });
        observer.observe(regCard.closest('#register-view'), { attributes: true });
    }

// Close modal handlers
document.querySelectorAll('.close-modal, .close-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const modal = btn.closest('.modal');
        if (modal) {
            modal.classList.remove('active');
            if (modal.id === 'image-viewer-modal') {
                modal.style.display = 'none';
                modal.style.visibility = 'hidden';
            }
        }
    });
});

