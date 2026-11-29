/**
 * Samaj Kalyan Post-Matric Scholarship Management System
 * A K INTERNATIONAL COLLEGE OF HOTEL MANAGEMENT, LAXMANGARH (SIKAR)
 * Course: Bachelor of Hotel Management (BHM)
 */

// Application State
let studentsData = [];
let currentRole = 'secretary'; // 'secretary', 'admin', 'student'
let currentFilters = {
    search: '',
    academicYear: 'ALL',
    status: 'ALL',
    yearOfStudy: 'ALL',
    caste: 'ALL',
    urgency: 'ALL'
};
let statusChartInstance = null;

// Default Credentials (Stored in localStorage, customizable by admin)
const DEFAULT_CREDS = {
    secretaryPin: '1234',
    adminPin: 'admin2026'
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initCredentials();
    loadStudentsData();
    setupEventListeners();
    renderDashboard();
    initChart();
    checkRoleAccess();
    updateClock();
    setInterval(updateClock, 1000);
});

// Initialize Credentials
function initCredentials() {
    if (!localStorage.getItem('scholarship_creds')) {
        localStorage.setItem('scholarship_creds', JSON.stringify(DEFAULT_CREDS));
    }
}

function getCredentials() {
    return JSON.parse(localStorage.getItem('scholarship_creds') || JSON.stringify(DEFAULT_CREDS));
}

function saveCredentials(creds) {
    localStorage.setItem('scholarship_creds', JSON.stringify(creds));
}

// Load Data from LocalStorage or Latest Published Default Dataset
function loadStudentsData() {
    const saved = localStorage.getItem('samaj_kalyan_students');
    const savedVersion = localStorage.getItem('samaj_kalyan_data_version') || '';
    const remoteVersion = window.DEFAULT_DATA_VERSION || '';
    const hasRemoteDefault = Array.isArray(window.DEFAULT_SCHOLARSHIP_DATA) && window.DEFAULT_SCHOLARSHIP_DATA.length > 0;

    // Auto-replace browser cache whenever GitHub Pages serves a newer published extension snapshot
    if (hasRemoteDefault && (!saved || (remoteVersion && savedVersion !== remoteVersion))) {
        studentsData = JSON.parse(JSON.stringify(window.DEFAULT_SCHOLARSHIP_DATA));
        if (remoteVersion) {
            localStorage.setItem('samaj_kalyan_data_version', remoteVersion);
        }
        saveStudentsData();
        return;
    }

    if (saved) {
        try {
            studentsData = JSON.parse(saved);
        } catch (e) {
            console.error('Failed to parse saved data, loading default', e);
            studentsData = JSON.parse(JSON.stringify(window.DEFAULT_SCHOLARSHIP_DATA || []));
            saveStudentsData();
        }
    } else {
        studentsData = JSON.parse(JSON.stringify(window.DEFAULT_SCHOLARSHIP_DATA || []));
        saveStudentsData();
    }
}

function isClosedApplication(student) {
    const st = (student?.current_status || '').toUpperCase();
    return st.includes('DISBURSED') || st.includes('REJECTED');
}

// Save Data to LocalStorage
function saveStudentsData() {
    localStorage.setItem('samaj_kalyan_students', JSON.stringify(studentsData));
    updateStats();
    if (statusChartInstance) {
        updateChart();
    }
}

// Live Clock in IST
function updateClock() {
    const el = document.getElementById('liveClock');
    if (el) {
        const now = new Date();
        el.innerText = now.toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
            dateStyle: 'medium',
            timeStyle: 'medium'
        });
    }
}

// Setup Event Listeners
function setupEventListeners() {
    // Search
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            currentFilters.search = e.target.value.trim().toLowerCase();
            renderStudentsTable();
        });
    }

    // Filter selects
    ['filterAcademicYear', 'filterStatus', 'filterYearOfStudy', 'filterCaste'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('change', (e) => {
                const key = id.replace('filter', '');
                currentFilters[key.charAt(0).toLowerCase() + key.slice(1)] = e.target.value;
                renderStudentsTable();
            });
        }
    });

    // Quick Urgency Pills
    document.querySelectorAll('.urgency-pill').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.urgency-pill').forEach(b => b.classList.remove('bg-indigo-700', 'text-white', 'ring-2', 'ring-indigo-400'));
            btn.classList.add('bg-indigo-700', 'text-white', 'ring-2', 'ring-indigo-400');
            currentFilters.urgency = btn.dataset.urgency;
            renderStudentsTable();
        });
    });

    // File Upload Handler (Excel / CSV)
    const excelUpload = document.getElementById('excelFileInput');
    if (excelUpload) {
        excelUpload.addEventListener('change', handleExcelUpload);
    }
}

// Role Switcher
function switchRole(targetRole) {
    const creds = getCredentials();
    if (targetRole === 'admin') {
        Swal.fire({
            title: 'Admin Access Required',
            text: 'Enter Administrator Passcode (Default: admin2026):',
            input: 'password',
            inputAttributes: {
                autocapitalize: 'off',
                placeholder: 'Enter admin passcode'
            },
            showCancelButton: true,
            confirmButtonText: 'Unlock Admin',
            confirmButtonColor: '#4f46e5'
        }).then((result) => {
            if (result.isConfirmed) {
                if (result.value === creds.adminPin) {
                    currentRole = 'admin';
                    checkRoleAccess();
                    Swal.fire({ icon: 'success', title: 'Admin Mode Enabled', text: 'Full editing, deletion, and settings unlocked.', timer: 1500, showConfirmButton: false });
                } else {
                    Swal.fire({ icon: 'error', title: 'Access Denied', text: 'Incorrect admin passcode.' });
                }
            }
        });
    } else if (targetRole === 'secretary') {
        currentRole = 'secretary';
        checkRoleAccess();
        Swal.fire({ icon: 'info', title: 'Secretary Mode Active', text: 'Operational desk for calling, WhatsApping, and updating student objections.', timer: 1500, showConfirmButton: false });
    } else if (targetRole === 'student') {
        currentRole = 'student';
        checkRoleAccess();
    }
}

function checkRoleAccess() {
    // Update role badges and buttons in header
    const roleBadge = document.getElementById('currentRoleBadge');
    if (roleBadge) {
        if (currentRole === 'admin') {
            roleBadge.className = 'px-3 py-1 text-xs font-bold rounded-full bg-red-100 text-red-800 border border-red-300';
            roleBadge.innerHTML = '<i class="fa-solid fa-shield-halved mr-1"></i> Administrator';
        } else if (currentRole === 'secretary') {
            roleBadge.className = 'px-3 py-1 text-xs font-bold rounded-full bg-blue-100 text-blue-800 border border-blue-300';
            roleBadge.innerHTML = '<i class="fa-solid fa-user-tie mr-1"></i> Secretary Desk';
        } else {
            roleBadge.className = 'px-3 py-1 text-xs font-bold rounded-full bg-green-100 text-green-800 border border-green-300';
            roleBadge.innerHTML = '<i class="fa-solid fa-graduation-cap mr-1"></i> Student View';
        }
    }

    // Toggle view sections
    const adminSecretarySection = document.getElementById('mainManagementSection');
    const studentSection = document.getElementById('studentPortalSection');

    if (currentRole === 'student') {
        if (adminSecretarySection) adminSecretarySection.classList.add('hidden');
        if (studentSection) studentSection.classList.remove('hidden');
    } else {
        if (adminSecretarySection) adminSecretarySection.classList.remove('hidden');
        if (studentSection) studentSection.classList.add('hidden');
    }

    // Toggle Admin-only controls
    const adminControls = document.querySelectorAll('.admin-only');
    adminControls.forEach(el => {
        if (currentRole === 'admin') {
            el.classList.remove('hidden');
        } else {
            el.classList.add('hidden');
        }
    });

    renderStudentsTable();
}

// Render Dashboard Statistics
function updateStats() {
    const total = studentsData.length;
    const instituteObjections = studentsData.filter(s => (s.current_status || '').toUpperCase().includes('OBJECTION BY INSTITUTE')).length;
    const verifierObjections = studentsData.filter(s => (s.current_status || '').toUpperCase().includes('OBJECTION BY VERIFIER')).length;
    const pendingVerifier = studentsData.filter(s => (s.current_status || '').toUpperCase().includes('PENDING WITH VERIFIER')).length;
    const disbursed = studentsData.filter(s => (s.current_status || '').toUpperCase().includes('DISBURSED')).length;
    const bankErrors = studentsData.filter(s => (s.current_status || '').toUpperCase().includes('ACCOUNT') || (s.current_status || '').toUpperCase().includes('IFSC')).length;
    const criticalOverdue = studentsData.filter(s => !isClosedApplication(s) && Number(s.pending_days || 0) >= 45).length;
    const warningDays = studentsData.filter(s => !isClosedApplication(s) && Number(s.pending_days || 0) >= 30 && Number(s.pending_days || 0) < 45).length;

    setText('statTotal', total);
    setText('statInstitute', instituteObjections);
    setText('statVerifier', verifierObjections);
    setText('statPendingVerifier', pendingVerifier);
    setText('statDisbursed', disbursed);
    setText('statBankErrors', bankErrors);
    setText('statCriticalOverdue', criticalOverdue);
    setText('statWarningDays', warningDays);

    // Red alert banner dynamic numbers
    setText('bannerCriticalCount', criticalOverdue);
    setText('bannerInstituteCount', instituteObjections);

    // Live dataset header badge & session dropdown counts
    const yearCounts = {};
    studentsData.forEach(s => {
        if (s.academic_year) yearCounts[s.academic_year] = (yearCounts[s.academic_year] || 0) + 1;
    });
    const activeYears = Object.keys(yearCounts).sort();
    const spanText = activeYears.length > 0 ? `${activeYears[0]} to ${activeYears[activeYears.length - 1]}` : '2022-27';
    setText('preloadedBadgeText', `${total} Applications (${spanText})`);

    if (window.DEFAULT_DATA_UPDATED_AT) {
        const dt = new Date(window.DEFAULT_DATA_UPDATED_AT);
        if (!isNaN(dt.getTime())) {
            setText('dataUpdatedBadge', `• Synced ${dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`);
        }
    }

    const yearSelect = document.getElementById('filterAcademicYear');
    if (yearSelect) {
        Array.from(yearSelect.options).forEach(opt => {
            if (opt.value === 'ALL') {
                opt.text = `All Sessions (${total} Apps)`;
            } else {
                const c = yearCounts[opt.value] || 0;
                opt.text = c > 0 ? `${opt.value} (${c} Apps)` : `${opt.value} (0)`;
            }
        });
    }
}

function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.innerText = text;
}

// Filter Logic
function getFilteredStudents() {
    return studentsData.filter(student => {
        // Search text
        if (currentFilters.search) {
            const q = currentFilters.search;
            const name = (student.student_name || '').toLowerCase();
            const father = (student.father_name || '').toLowerCase();
            const mob = (student.mobile_number || '').toLowerCase();
            const appId = (student.application_id || '').toLowerCase();
            const notes = (student.objection_details || '').toLowerCase();
            if (!name.includes(q) && !father.includes(q) && !mob.includes(q) && !appId.includes(q) && !notes.includes(q)) {
                return false;
            }
        }

        // Academic Year
        if (currentFilters.academicYear !== 'ALL') {
            if (student.academic_year !== currentFilters.academicYear) return false;
        }

        // Status
        if (currentFilters.status !== 'ALL') {
            const curStatus = (student.current_status || '').toUpperCase();
            if (currentFilters.status === 'INSTITUTE_OBJECTION') {
                if (!curStatus.includes('OBJECTION BY INSTITUTE')) return false;
            } else if (currentFilters.status === 'VERIFIER_OBJECTION') {
                if (!curStatus.includes('OBJECTION BY VERIFIER')) return false;
            } else if (currentFilters.status === 'STUDENT_CLARIFIED') {
                if (!curStatus.includes('CLARIFIED BY STUDENT')) return false;
            } else if (currentFilters.status === 'PENDING_VERIFIER') {
                if (!curStatus.includes('PENDING WITH VERIFIER')) return false;
            } else if (currentFilters.status === 'APPROVED_DLO') {
                if (!curStatus.includes('APPROVED BY DLO')) return false;
            } else if (currentFilters.status === 'DISBURSED') {
                if (!curStatus.includes('DISBURSED')) return false;
            } else if (currentFilters.status === 'WITHHELD') {
                if (!curStatus.includes('WITHHELD')) return false;
            } else if (currentFilters.status === 'REJECTED') {
                if (!curStatus.includes('REJECTED')) return false;
            } else if (currentFilters.status === 'BANK_ERROR') {
                if (!curStatus.includes('ACCOUNT') && !curStatus.includes('IFSC')) return false;
            }
        }

        // Year of study
        if (currentFilters.yearOfStudy !== 'ALL') {
            if ((student.year_of_study || '').toUpperCase() !== currentFilters.yearOfStudy) return false;
        }

        // Caste
        if (currentFilters.caste !== 'ALL') {
            const c = (student.caste_category || '').toUpperCase();
            if (currentFilters.caste === 'SBC') {
                if (c !== 'SBC' && c !== 'MBC' && !c.includes('SPECIAL BACKWARD')) return false;
            } else if (c !== currentFilters.caste) {
                return false;
            }
        }

        // Urgency
        if (currentFilters.urgency !== 'ALL') {
            const pDays = Number(student.pending_days || 0);
            if (currentFilters.urgency === 'OVERDUE_45') {
                if (isClosedApplication(student) || pDays < 45) return false;
            } else if (currentFilters.urgency === 'WARNING_30') {
                if (isClosedApplication(student) || pDays < 30 || pDays >= 45) return false;
            } else if (currentFilters.urgency === 'INSTITUTE_ACTION') {
                if (!(student.current_status || '').toUpperCase().includes('INSTITUTE')) return false;
            } else if (currentFilters.urgency === 'ZERO_ATTENDANCE') {
                if (Number(student.attendance_count || 0) > 0) return false;
            }
        }

        return true;
    });
}

// Render Students Table
function renderStudentsTable() {
    const tbody = document.getElementById('studentsTableBody');
    if (!tbody) return;

    const filtered = getFilteredStudents();
    setText('filteredCount', filtered.length);
    setText('totalCountInTable', studentsData.length);

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="10" class="px-6 py-12 text-center text-gray-500">
                    <i class="fa-solid fa-folder-open text-4xl text-gray-300 mb-3"></i>
                    <p class="text-base font-semibold">No scholarship records found matching criteria</p>
                    <p class="text-xs text-gray-400 mt-1">Try resetting search or filters</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filtered.map((item, index) => {
        const pendingDays = Number(item.pending_days || 0);
        const statusUpper = (item.current_status || '').toUpperCase();
        let daysBadge = '';
        if (statusUpper.includes('DISBURSED')) {
            daysBadge = `<span class="px-2.5 py-1 text-xs font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1 w-fit">
                <i class="fa-solid fa-circle-check text-emerald-600"></i> Disbursed
            </span>`;
        } else if (statusUpper.includes('REJECTED')) {
            daysBadge = `<span class="px-2.5 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-700 border border-gray-300 flex items-center gap-1 w-fit">
                <i class="fa-solid fa-ban text-gray-500"></i> Closed (${pendingDays}d)
            </span>`;
        } else if (pendingDays >= 45) {
            daysBadge = `<span class="px-2.5 py-1 text-xs font-extrabold rounded-full bg-red-100 text-red-800 border border-red-300 flex items-center gap-1 w-fit">
                <i class="fa-solid fa-triangle-exclamation text-red-600 animate-pulse"></i> ${pendingDays} Days (Critical)
            </span>`;
        } else if (pendingDays >= 30) {
            daysBadge = `<span class="px-2.5 py-1 text-xs font-bold rounded-full bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1 w-fit">
                <i class="fa-solid fa-clock text-amber-600"></i> ${pendingDays} Days (Warning)
            </span>`;
        } else {
            daysBadge = `<span class="px-2.5 py-1 text-xs font-medium rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1 w-fit">
                <i class="fa-solid fa-check text-emerald-600"></i> ${pendingDays} Days
            </span>`;
        }

        // Attendance styling matching portal (0 = Red, >=1 = Green)
        const attendance = Number(item.attendance_count || 0);
        const attendanceHtml = attendance === 0 
            ? `<span class="inline-flex items-center justify-center w-12 py-1 text-xs font-bold text-white bg-red-600 rounded-sm shadow-inner">0</span>`
            : `<span class="inline-flex items-center justify-center w-12 py-1 text-xs font-bold text-white bg-emerald-600 rounded-sm shadow-inner">${attendance}</span>`;

        // Status badge
        let statusBadge = '';
        if (statusUpper.includes('OBJECTION BY INSTITUTE')) {
            statusBadge = `<span class="px-2.5 py-1 text-xs font-bold rounded bg-rose-100 text-rose-900 border border-rose-300 inline-block">
                <i class="fa-solid fa-building-columns mr-1"></i> OBJECTION BY INSTITUTE
            </span>`;
        } else if (statusUpper.includes('OBJECTION BY VERIFIER')) {
            statusBadge = `<span class="px-2.5 py-1 text-xs font-bold rounded bg-orange-100 text-orange-900 border border-orange-300 inline-block">
                <i class="fa-solid fa-circle-exclamation mr-1"></i> OBJECTION BY VERIFIER SJE
            </span>`;
        } else if (statusUpper.includes('CLARIFIED BY STUDENT')) {
            statusBadge = `<span class="px-2.5 py-1 text-xs font-bold rounded bg-blue-100 text-blue-900 border border-blue-300 inline-block">
                <i class="fa-solid fa-reply mr-1"></i> CLARIFIED BY STUDENT
            </span>`;
        } else if (statusUpper.includes('DISBURSED')) {
            statusBadge = `<span class="px-2.5 py-1 text-xs font-bold rounded bg-emerald-100 text-emerald-900 border border-emerald-300 inline-block">
                <i class="fa-solid fa-circle-check mr-1"></i> SCHOLARSHIP DISBURSED
            </span>`;
        } else if (statusUpper.includes('APPROVED BY DLO')) {
            statusBadge = `<span class="px-2.5 py-1 text-xs font-bold rounded bg-teal-100 text-teal-900 border border-teal-300 inline-block">
                <i class="fa-solid fa-stamp mr-1"></i> APPROVED BY DLO-SJE
            </span>`;
        } else if (statusUpper.includes('WITHHELD')) {
            statusBadge = `<span class="px-2.5 py-1 text-xs font-bold rounded bg-red-100 text-red-900 border border-red-300 inline-block">
                <i class="fa-solid fa-hand mr-1"></i> APPLICATION WITHHELD (SJE)
            </span>`;
        } else if (statusUpper.includes('REJECTED')) {
            statusBadge = `<span class="px-2.5 py-1 text-xs font-bold rounded bg-gray-200 text-gray-800 border border-gray-400 inline-block">
                <i class="fa-solid fa-ban mr-1"></i> ${escapeHtml(item.current_status)}
            </span>`;
        } else if (statusUpper.includes('ACCOUNT') || statusUpper.includes('IFSC')) {
            statusBadge = `<span class="px-2.5 py-1 text-xs font-bold rounded bg-purple-100 text-purple-900 border border-purple-300 inline-block">
                <i class="fa-solid fa-credit-card mr-1"></i> INCORRECT ACC / IFSC
            </span>`;
        } else {
            statusBadge = `<span class="px-2.5 py-1 text-xs font-bold rounded bg-amber-50 text-amber-900 border border-amber-300 inline-block">
                <i class="fa-solid fa-hourglass-half mr-1"></i> ${escapeHtml(item.current_status || 'PENDING WITH SJE')}
            </span>`;
        }

        const fatherText = item.father_name ? `<span class="text-[11px] text-gray-500 block">S/O ${escapeHtml(item.father_name)}</span>` : '';

        return `
            <tr class="hover:bg-indigo-50/40 transition border-b border-gray-200 text-sm">
                <td class="px-4 py-3 font-semibold text-gray-700 text-center">${index + 1}</td>
                <td class="px-4 py-3">
                    <div class="font-bold text-gray-900 flex items-center gap-1.5">
                        ${escapeHtml(item.student_name)}
                    </div>
                    ${fatherText}
                    <div class="flex items-center gap-1 mt-1">
                        <span class="px-1.5 py-0.5 text-[11px] font-semibold bg-gray-100 text-gray-700 rounded border">BHM</span>
                        <span class="px-1.5 py-0.5 text-[11px] font-semibold bg-indigo-50 text-indigo-700 rounded border border-indigo-200">${escapeHtml(item.year_of_study || 'Year 1')}</span>
                        <span class="px-1.5 py-0.5 text-[11px] font-semibold bg-purple-50 text-purple-700 rounded border border-purple-200">${escapeHtml(item.academic_year || '')}</span>
                    </div>
                </td>
                <td class="px-4 py-3">
                    <div class="font-mono font-semibold text-gray-800 flex items-center gap-1">
                        ${escapeHtml(item.mobile_number)}
                    </div>
                    <div class="flex items-center gap-1.5 mt-1.5">
                        <button onclick="sendWhatsApp(${item.id})" 
                                class="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded border border-emerald-300 transition" 
                                title="Send WhatsApp alert with prefilled objection notice">
                            <i class="fa-brands fa-whatsapp text-emerald-600"></i> WhatsApp
                        </button>
                        <a href="tel:${escapeHtml(item.mobile_number)}" 
                           class="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded border border-blue-300 transition" 
                           title="Call student">
                            <i class="fa-solid fa-phone text-blue-600"></i> Call
                        </a>
                    </div>
                </td>
                <td class="px-4 py-3">
                    <span class="font-mono text-xs font-medium text-gray-700 block select-all">${escapeHtml(item.application_id)}</span>
                    <span class="text-[11px] text-gray-500 block mt-0.5">${escapeHtml(item.submit_date || '')}</span>
                    <span class="inline-block mt-1 text-[10px] uppercase font-bold px-1.5 py-0.2 bg-gray-100 text-gray-600 rounded">Caste: ${escapeHtml(item.caste_category || 'SC')}</span>
                </td>
                <td class="px-4 py-3">
                    ${statusBadge}
                </td>
                <td class="px-4 py-3 text-center">
                    ${attendanceHtml}
                </td>
                <td class="px-4 py-3">
                    ${daysBadge}
                </td>
                <td class="px-4 py-3 max-w-xs">
                    <p class="text-xs text-gray-800 leading-relaxed font-medium line-clamp-3" title="${escapeHtml(item.objection_details || '')}">
                        ${escapeHtml(item.objection_details || 'Pending review')}
                    </p>
                </td>
                <td class="px-4 py-3 text-center whitespace-nowrap">
                    <div class="flex items-center justify-center gap-1">
                        <button onclick="openEditModal(${item.id})" 
                                class="p-1.5 text-indigo-600 hover:text-indigo-900 hover:bg-indigo-50 rounded transition" 
                                title="Edit / Update Objection">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button onclick="openNoticeModal(${item.id})" 
                                class="p-1.5 text-amber-600 hover:text-amber-900 hover:bg-amber-50 rounded transition" 
                                title="Print Official Notice Slip">
                            <i class="fa-solid fa-print"></i>
                        </button>
                        ${currentRole === 'admin' ? `
                        <button onclick="deleteStudent(${item.id})" 
                                class="p-1.5 text-red-600 hover:text-red-900 hover:bg-red-50 rounded transition" 
                                title="Delete Record">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

// Chart.js Status Breakdown
function initChart() {
    const ctx = document.getElementById('statusChart');
    if (!ctx) return;

    const counts = getStatusCounts();

    statusChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Institute Objection', 'Verifier Objection', 'Student Clarified', 'Pending Verifier', 'Disbursed', 'Bank Error / Others'],
            datasets: [{
                data: [
                    counts.institute,
                    counts.verifier,
                    counts.clarified,
                    counts.pending,
                    counts.disbursed,
                    counts.others
                ],
                backgroundColor: [
                    '#f43f5e', // Rose
                    '#f97316', // Orange
                    '#3b82f6', // Blue
                    '#eab308', // Amber
                    '#10b981', // Emerald
                    '#8b5cf6'  // Purple
                ],
                borderWidth: 2,
                borderColor: '#ffffff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        boxWidth: 12,
                        font: { size: 11 }
                    }
                }
            },
            cutout: '65%'
        }
    });
}

function updateChart() {
    if (!statusChartInstance) return;
    const counts = getStatusCounts();
    statusChartInstance.data.datasets[0].data = [
        counts.institute,
        counts.verifier,
        counts.clarified,
        counts.pending,
        counts.disbursed,
        counts.others
    ];
    statusChartInstance.update();
}

function getStatusCounts() {
    let institute = 0, verifier = 0, clarified = 0, pending = 0, disbursed = 0, others = 0;
    studentsData.forEach(s => {
        const st = (s.current_status || '').toUpperCase();
        if (st.includes('OBJECTION BY INSTITUTE')) institute++;
        else if (st.includes('OBJECTION BY VERIFIER')) verifier++;
        else if (st.includes('CLARIFIED BY STUDENT')) clarified++;
        else if (st.includes('PENDING WITH VERIFIER')) pending++;
        else if (st.includes('DISBURSED')) disbursed++;
        else others++;
    });
    return { institute, verifier, clarified, pending, disbursed, others };
}

// WhatsApp Integration with Exact Details
function sendWhatsApp(studentId) {
    const student = studentsData.find(s => s.id === studentId);
    if (!student) return;

    let cleanPhone = (student.mobile_number || '').replace(/[^0-9]/g, '');
    if (cleanPhone.length === 10) {
        cleanPhone = '91' + cleanPhone;
    }

    const college = 'A K International College of Hotel Management';
    const pendingDays = Number(student.pending_days || 0);

    const message = `*महत्वपूर्ण छात्रवृत्ति सूचना (Urgent Scholarship Alert)*%0A%0A` +
        `नमस्ते *${student.student_name}* ${student.father_name ? '(आत्मज श्री ' + student.father_name + ')' : ''},%0A` +
        `यह सूचना *${college}*, लक्ष्मणगढ़ (सीकर) के छात्रवृत्ति कार्यालय की तरफ से है।%0A%0A` +
        `आपकी समाज कल्याण उत्तर मैट्रिक छात्रवृत्ति (*BHM Course - ${student.year_of_study || 'Year 1'}*) में निम्नलिखित आक्षेप (Objection) लगा हुआ है:%0A` +
        `📋 *आवेदन आईडी:* ${student.application_id}%0A` +
        `⚠️ *वर्तमान स्थिति:* ${student.current_status}%0A` +
        `📝 *आक्षेप विवरण / कारण:* ${student.objection_details || 'दस्तावेज सुधार अपेक्षित'}%0A` +
        `⏳ *लंबित दिन:* ${pendingDays} दिन%0A%0A` +
        `🔴 *सरकारी नियम:* 45 दिन के भीतर आक्षेप का निवारण न करने पर छात्रवृत्ति स्थायी रूप से स्वतः निरस्त हो जाएगी।%0A%0A` +
        `👉 कृपया अपनी SSO ID (sso.rajasthan.gov.in) पर लॉगिन करके तुरंत वांछित दस्तावेज अपलोड करें अथवा आवश्यक दस्तावेजों के साथ कॉलेज कार्यालय में संपर्क करें।%0A%0A` +
        `- कॉलेज छात्रवृत्ति कार्यालय (A.K. International College)`;

    const url = `https://wa.me/${cleanPhone}?text=${message}`;
    window.open(url, '_blank');
}

// Student Self-Service Lookup
function searchStudentSelf() {
    const input = document.getElementById('studentLookupInput').value.trim();
    const resultDiv = document.getElementById('studentLookupResult');
    if (!input) {
        Swal.fire({ icon: 'warning', title: 'Input Required', text: 'Please enter your 10-digit Mobile Number or Application ID' });
        return;
    }

    const cleanInput = input.toLowerCase();
    const match = studentsData.find(s => 
        (s.mobile_number || '').toLowerCase().includes(cleanInput) || 
        (s.application_id || '').toLowerCase().includes(cleanInput)
    );

    if (!match) {
        resultDiv.innerHTML = `
            <div class="bg-red-50 border border-red-200 text-red-800 rounded-lg p-6 text-center">
                <i class="fa-solid fa-circle-xmark text-4xl text-red-500 mb-2"></i>
                <h4 class="text-lg font-bold">No Record Found</h4>
                <p class="text-sm mt-1">We could not find any BHM scholarship record for "${escapeHtml(input)}".</p>
                <p class="text-xs text-gray-600 mt-2">Please double-check your mobile number or visit the college scholarship desk in person.</p>
            </div>
        `;
        resultDiv.classList.remove('hidden');
        return;
    }

    const pendingDays = Number(match.pending_days || 0);
    let alertBanner = '';
    if (pendingDays >= 45) {
        alertBanner = `
            <div class="bg-red-600 text-white p-4 rounded-lg font-bold flex items-center gap-3">
                <i class="fa-solid fa-triangle-exclamation text-2xl"></i>
                <div>
                    <div>CRITICAL ACTION REQUIRED (${pendingDays} Days Pending)</div>
                    <div class="text-xs font-normal">Your application is past 45 days and at immediate risk of permanent cancellation! Rectify on SSO immediately!</div>
                </div>
            </div>
        `;
    } else if (pendingDays >= 30) {
        alertBanner = `
            <div class="bg-amber-500 text-white p-4 rounded-lg font-bold flex items-center gap-3">
                <i class="fa-solid fa-clock text-2xl"></i>
                <div>
                    <div>URGENT ACTION NEEDED (${pendingDays} Days Pending)</div>
                    <div class="text-xs font-normal">Please resolve this objection before it reaches the 45-day deadline.</div>
                </div>
            </div>
        `;
    }

    resultDiv.innerHTML = `
        <div class="bg-white border-2 border-indigo-200 rounded-xl shadow-lg p-6 space-y-4">
            ${alertBanner}
            <div class="flex justify-between items-start border-b pb-4">
                <div>
                    <h3 class="text-xl font-black text-gray-900">${escapeHtml(match.student_name)}</h3>
                    ${match.father_name ? `<p class="text-xs text-gray-500">Father Name: <strong>${escapeHtml(match.father_name)}</strong></p>` : ''}
                    <p class="text-sm text-gray-600 mt-1">Course: <strong class="text-indigo-700">Bachelor of Hotel Management (BHM) - ${escapeHtml(match.year_of_study || '')}</strong></p>
                    <p class="text-xs text-gray-500">Academic Year: ${escapeHtml(match.academic_year || '')} | Institute: A K International College</p>
                </div>
                <div class="text-right">
                    <span class="text-xs font-bold text-gray-500 block">Application ID</span>
                    <span class="font-mono font-bold text-indigo-900 text-sm">${escapeHtml(match.application_id)}</span>
                </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div class="bg-gray-50 p-4 rounded-lg border">
                    <span class="text-xs font-bold text-gray-500 uppercase block">Current Scholarship Status</span>
                    <span class="text-base font-black text-rose-700 block mt-1">${escapeHtml(match.current_status)}</span>
                    <span class="text-xs text-gray-500 mt-2 block">Biometric Attendance: <strong>${match.attendance_count}</strong></span>
                    ${match.bank_name ? `<span class="text-xs text-gray-500 mt-1 block">Linked Bank: <strong>${escapeHtml(match.bank_name)}</strong> (${escapeHtml(match.ifsc || '')})</span>` : ''}
                </div>
                <div class="bg-gray-50 p-4 rounded-lg border">
                    <span class="text-xs font-bold text-gray-500 uppercase block">Objection Remarks & Instructions</span>
                    <p class="text-sm text-gray-800 font-medium mt-1 leading-relaxed">${escapeHtml(match.objection_details || 'Please contact college secretary.')}</p>
                </div>
            </div>

            <div class="bg-indigo-50 border border-indigo-100 p-4 rounded-lg text-sm text-indigo-950">
                <h5 class="font-bold flex items-center gap-1.5"><i class="fa-solid fa-list-check text-indigo-600"></i> What you must do:</h5>
                <ol class="list-decimal list-inside text-xs space-y-1 mt-2 text-indigo-900">
                    <li>Log in to Rajasthan SSO portal (<a href="https://sso.rajasthan.gov.in" target="_blank" class="underline font-bold text-indigo-700">sso.rajasthan.gov.in</a>).</li>
                    <li>Open <strong>SJMS (Scholarship)</strong> application and view the objection letter.</li>
                    <li>Upload the requested document (e.g. valid Income Certificate, Fee Receipt, Bank NPCI verification, or updated Marksheet).</li>
                    <li>Forward the application back to the institute.</li>
                </ol>
            </div>
        </div>
    `;
    resultDiv.classList.remove('hidden');
}

function setSelectValue(selectId, value, fallback = '') {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    const target = (value || fallback || '').trim();
    if (target && !Array.from(sel.options).some(o => o.value === target)) {
        const opt = document.createElement('option');
        opt.value = target;
        opt.text = target;
        sel.appendChild(opt);
    }
    sel.value = target;
}

// Edit Student Modal
function openEditModal(studentId) {
    const student = studentsData.find(s => s.id === studentId);
    if (!student) return;

    document.getElementById('editStudentId').value = student.id;
    document.getElementById('editStudentName').value = student.student_name || '';
    document.getElementById('editMobile').value = student.mobile_number || '';
    document.getElementById('editAppId').value = student.application_id || '';
    setSelectValue('editAcademicYear', student.academic_year, '2025-26');
    setSelectValue('editYearOfStudy', student.year_of_study, 'YEAR 1');
    setSelectValue('editCaste', student.caste_category, 'SC');
    setSelectValue('editStatus', student.current_status, 'PENDING WITH VERIFIER-SJE/ DEO/ DSEO');
    document.getElementById('editAttendance').value = student.attendance_count ?? 1;
    document.getElementById('editPendingDays').value = student.pending_days ?? 0;
    document.getElementById('editObjection').value = student.objection_details || '';

    document.getElementById('editStudentModal').classList.remove('hidden');
}

function closeEditModal() {
    document.getElementById('editStudentModal').classList.add('hidden');
}

function saveStudentEdit(e) {
    e.preventDefault();
    const id = Number(document.getElementById('editStudentId').value);
    const index = studentsData.findIndex(s => s.id === id);
    if (index === -1) return;

    studentsData[index].student_name = document.getElementById('editStudentName').value.trim();
    studentsData[index].mobile_number = document.getElementById('editMobile').value.trim();
    studentsData[index].application_id = document.getElementById('editAppId').value.trim();
    studentsData[index].academic_year = document.getElementById('editAcademicYear').value;
    studentsData[index].year_of_study = document.getElementById('editYearOfStudy').value;
    studentsData[index].caste_category = document.getElementById('editCaste').value;
    studentsData[index].current_status = document.getElementById('editStatus').value.trim();
    studentsData[index].attendance_count = Number(document.getElementById('editAttendance').value);
    studentsData[index].pending_days = Number(document.getElementById('editPendingDays').value);
    studentsData[index].objection_details = document.getElementById('editObjection').value.trim();

    saveStudentsData();
    closeEditModal();
    renderStudentsTable();
    Swal.fire({ icon: 'success', title: 'Student Updated', text: 'Changes saved successfully!', timer: 1500, showConfirmButton: false });
}

// Add Student Manually Modal
function openAddModal() {
    document.getElementById('addStudentForm').reset();
    document.getElementById('addStudentModal').classList.remove('hidden');
}

function closeAddModal() {
    document.getElementById('addStudentModal').classList.add('hidden');
}

function saveNewStudent(e) {
    e.preventDefault();
    const newStudent = {
        id: Date.now(),
        sr_no: studentsData.length + 1,
        academic_year: document.getElementById('addAcademicYear').value,
        submit_date: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
        student_name: document.getElementById('addStudentName').value.trim(),
        mobile_number: document.getElementById('addMobile').value.trim(),
        application_id: document.getElementById('addAppId').value.trim(),
        year_of_study: document.getElementById('addYearOfStudy').value,
        course: 'BHM',
        caste_category: document.getElementById('addCaste').value,
        scheme_name: 'SCHEME OF POST METRIC SCHOLARSHIP FOR THE SCHEDULE CASTE',
        current_status: document.getElementById('addStatus').value.trim(),
        attendance_count: Number(document.getElementById('addAttendance').value),
        pending_days: Number(document.getElementById('addPendingDays').value),
        objection_details: document.getElementById('addObjection').value.trim(),
        institute: 'A K INTERNATIONAL COLLEGE OF HOTEL MANAGEMENT, LAXMANGARH (SIKAR)'
    };

    studentsData.unshift(newStudent);
    saveStudentsData();
    closeAddModal();
    renderStudentsTable();
    Swal.fire({ icon: 'success', title: 'Student Added', text: 'New student added to scholarship database!', timer: 1500, showConfirmButton: false });
}

// Delete Student (Admin only)
function deleteStudent(id) {
    if (currentRole !== 'admin') {
        Swal.fire({ icon: 'error', title: 'Admin Only', text: 'Only administrators can delete student records.' });
        return;
    }

    const student = studentsData.find(s => s.id === id);
    if (!student) return;

    Swal.fire({
        title: `Delete ${student.student_name}?`,
        text: 'This will remove the student record from this portal.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#e11d48',
        confirmButtonText: 'Yes, Delete'
    }).then((result) => {
        if (result.isConfirmed) {
            studentsData = studentsData.filter(s => s.id !== id);
            saveStudentsData();
            renderStudentsTable();
            Swal.fire({ icon: 'success', title: 'Deleted', text: 'Student record removed.', timer: 1500, showConfirmButton: false });
        }
    });
}

// Print Notice Slip Modal
function openNoticeModal(id) {
    const student = studentsData.find(s => s.id === id);
    if (!student) return;

    const modalContent = document.getElementById('noticeSlipContent');
    const today = new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });
    const pendingDays = Number(student.pending_days || 0);

    modalContent.innerHTML = `
        <div class="p-6 bg-white border border-gray-300 rounded-lg text-gray-900 font-sans print:border-none print:p-0">
            <!-- Header -->
            <div class="text-center border-b-2 border-indigo-900 pb-4 mb-4">
                <h2 class="text-xl font-black uppercase text-indigo-950 tracking-wide">A K International College of Hotel Management</h2>
                <p class="text-xs font-semibold text-gray-600">Laxmangarh, Sikar, Rajasthan | Approved by Samaj Kalyan Vibhag</p>
                <div class="mt-2 inline-block px-4 py-1 bg-rose-50 border border-rose-300 rounded text-rose-900 text-xs font-bold uppercase">
                    उत्तर मैट्रिक छात्रवृत्ति आक्षेप सूचना पत्र (Post-Matric Scholarship Objection Notice)
                </div>
            </div>

            <!-- Student Info Table -->
            <div class="grid grid-cols-2 gap-y-2 text-xs border border-gray-200 p-3 rounded mb-4 bg-gray-50">
                <div><strong>Student Name / छात्र का नाम:</strong> <span class="text-sm font-bold">${escapeHtml(student.student_name)}</span></div>
                <div><strong>Father Name / पिता का नाम:</strong> <span class="font-bold">${escapeHtml(student.father_name || 'N/A')}</span></div>
                <div><strong>Date of Notice:</strong> ${today}</div>
                <div><strong>Course & Year:</strong> Bachelor of Hotel Management (${escapeHtml(student.year_of_study || '')})</div>
                <div><strong>Academic Year:</strong> ${escapeHtml(student.academic_year || '')}</div>
                <div><strong>Application ID:</strong> <span class="font-mono font-bold">${escapeHtml(student.application_id)}</span></div>
                <div><strong>Mobile No:</strong> ${escapeHtml(student.mobile_number)}</div>
                <div><strong>Bank Name:</strong> ${escapeHtml(student.bank_name || 'N/A')} (${escapeHtml(student.ifsc || '')})</div>
                <div><strong>Caste Category:</strong> ${escapeHtml(student.caste_category || '')}</div>
                <div><strong>Attendance Count:</strong> ${student.attendance_count}</div>
            </div>

            <!-- Objection Box -->
            <div class="border-2 border-rose-400 bg-rose-50 p-4 rounded-lg mb-4">
                <h4 class="text-xs font-bold uppercase text-rose-900 mb-1 flex items-center gap-1.5">
                    <i class="fa-solid fa-triangle-exclamation text-rose-600"></i> Current Objection Status / वर्तमान आक्षेप:
                </h4>
                <div class="text-base font-black text-rose-800">${escapeHtml(student.current_status)}</div>
                <div class="text-xs text-rose-950 mt-1.5 leading-relaxed"><strong>Details / आक्षेप कारण:</strong> ${escapeHtml(student.objection_details || 'Pending documentation/clarification')}</div>
                <div class="text-xs font-bold text-red-700 mt-2">Days Pending / लंबित दिन: ${pendingDays} दिन (समय सीमा: 45 दिन)</div>
            </div>

            <!-- Required Documents Checklist -->
            <div class="mb-4 text-xs">
                <h5 class="font-bold text-gray-800 mb-1">आवश्यक दस्तावेज (Checklist of Required Documents):</h5>
                <ul class="grid grid-cols-2 gap-1 text-[11px] text-gray-700">
                    <li>[ ] मूल आय प्रमाण पत्र (Valid Income Certificate)</li>
                    <li>[ ] जाति प्रमाण पत्र (Caste Certificate)</li>
                    <li>[ ] 10th / 12th / पूर्व वर्ष की मार्कशीट</li>
                    <li>[ ] कॉलेज फीस रसीद (College Fee Receipt)</li>
                    <li>[ ] बैंक खाता पासबुक / NPCI DBT Seeding Copy</li>
                    <li>[ ] बायोमेट्रिक उपस्थिति सत्यापन (Biometric Attendance)</li>
                </ul>
            </div>

            <!-- Warning Notice -->
            <div class="bg-amber-50 border border-amber-300 p-2.5 rounded text-[11px] text-amber-900 mb-6">
                <strong>चेतावनी:</strong> समाज कल्याण विभाग के नियमानुसार 45 दिन में आक्षेप दूर न करने पर छात्रवृत्ति स्थायी रूप से स्वतः निरस्त हो जाएगी। इसके लिए छात्र स्वयं जिम्मेदार होगा।
            </div>

            <!-- Signatures -->
            <div class="flex justify-between items-end pt-8 border-t text-xs text-gray-700">
                <div class="text-center">
                    <div class="w-36 border-b border-gray-400 mb-1"></div>
                    <div>विद्यार्थी के हस्ताक्षर (Student Signature)</div>
                </div>
                <div class="text-center">
                    <div class="w-36 border-b border-gray-400 mb-1"></div>
                    <div>सचिव / छात्रवृत्ति प्रभारी (Secretary / Incharge)</div>
                    <div class="text-[10px] text-gray-500">A K International College</div>
                </div>
            </div>
        </div>
    `;

    document.getElementById('noticeModal').classList.remove('hidden');
}

function closeNoticeModal() {
    document.getElementById('noticeModal').classList.add('hidden');
}

function printNotice() {
    window.print();
}

// Excel Export (.xlsx)
function exportToExcel() {
    if (typeof XLSX === 'undefined') {
        Swal.fire({ icon: 'error', title: 'SheetJS Missing', text: 'Excel library not ready. Try again in a moment.' });
        return;
    }

    const filtered = getFilteredStudents();
    const exportData = filtered.map((s, idx) => ({
        'Sr No': idx + 1,
        'Academic Year': s.academic_year,
        'Course': 'BHM',
        'Year of Study': s.year_of_study,
        'Student Name': s.student_name,
        'Father Name': s.father_name || '',
        'Mother Name': s.mother_name || '',
        'DOB': s.dob || '',
        'Mobile Number': s.mobile_number,
        'Application Id': s.application_id,
        'Caste Category': s.caste_category,
        'Current Status': s.current_status,
        'Attendance Count': s.attendance_count,
        'Pending Days': s.pending_days,
        'Objection Details': s.objection_details,
        'Bank Name': s.bank_name || '',
        'Bank Acc': s.bank_acc || '',
        'IFSC': s.ifsc || '',
        'Fee Amount': s.fee_amount || s.fee_receipt_amount || '',
        'Submit Date': s.submit_date,
        'Institute': s.institute || 'A K INTERNATIONAL COLLEGE OF HOTEL MANAGEMENT'
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Scholarship_Data');

    const fileName = `Samaj_Kalyan_BHM_Scholarships_${new Date().toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(workbook, fileName);

    Swal.fire({ icon: 'success', title: 'Excel Exported', text: `Downloaded ${exportData.length} records to ${fileName}`, timer: 1500, showConfirmButton: false });
}

// CSV Export
function exportToCSV() {
    const filtered = getFilteredStudents();
    const headers = ['Sr No', 'Academic Year', 'Course', 'Year', 'Student Name', 'Father Name', 'Mobile Number', 'Application ID', 'Caste', 'Current Status', 'Attendance', 'Pending Days', 'Objection Remarks', 'Bank', 'IFSC', 'Submit Date'];
    const rows = filtered.map((s, idx) => [
        idx + 1,
        `"${s.academic_year || ''}"`,
        '"BHM"',
        `"${s.year_of_study || ''}"`,
        `"${(s.student_name || '').replace(/"/g, '""')}"`,
        `"${(s.father_name || '').replace(/"/g, '""')}"`,
        `"${s.mobile_number || ''}"`,
        `"${s.application_id || ''}"`,
        `"${s.caste_category || ''}"`,
        `"${(s.current_status || '').replace(/"/g, '""')}"`,
        s.attendance_count ?? 0,
        s.pending_days ?? 0,
        `"${(s.objection_details || '').replace(/"/g, '""')}"`,
        `"${s.bank_name || ''}"`,
        `"${s.ifsc || ''}"`,
        `"${s.submit_date || ''}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', `Samaj_Kalyan_BHM_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Excel Upload Handler (.xlsx, .xls, .csv, .json)
function handleExcelUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    if (file.name.toLowerCase().endsWith('.json')) {
        handleScrapedJsonUpload(e);
        return;
    }

    const reader = new FileReader();
    reader.onload = function(event) {
        try {
            const data = new Uint8Array(event.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
            const jsonData = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });

            if (!jsonData || jsonData.length === 0) {
                Swal.fire({ icon: 'error', title: 'Empty File', text: 'No rows found in uploaded spreadsheet.' });
                return;
            }

            // Normalization
            const mappedRecords = jsonData.map((row, index) => {
                const getVal = (...keys) => {
                    for (const k of keys) {
                        for (const rowKey of Object.keys(row)) {
                            if (rowKey.toLowerCase().replace(/[^a-z0-9]/g, '').includes(k.toLowerCase().replace(/[^a-z0-9]/g, ''))) {
                                return row[rowKey];
                            }
                        }
                    }
                    return '';
                };

                return {
                    id: Date.now() + index,
                    sr_no: index + 1,
                    academic_year: getVal('academic year', 'year', 'session') || '2025-26',
                    submit_date: getVal('submit date', 'date', 'application date') || new Date().toLocaleDateString('en-IN'),
                    student_name: String(getVal('student name', 'name', 'vidyarthi') || 'Unknown').trim(),
                    father_name: String(getVal('father name', 'father', 'pita') || '').trim(),
                    mobile_number: String(getVal('mobile', 'phone', 'contact') || '').replace(/[^0-9]/g, ''),
                    application_id: String(getVal('application id', 'app id', 'scholarship id') || `APP-${Date.now()}-${index}`).trim(),
                    year_of_study: getVal('year of study', 'study year') || 'YEAR 1',
                    course: 'BHM',
                    caste_category: getVal('caste', 'category') || 'SC',
                    scheme_name: getVal('scheme') || 'SCHEME OF POST METRIC SCHOLARSHIP FOR THE SCHEDULE CASTE',
                    current_status: String(getVal('current status', 'status', 'sthiti') || 'PENDING WITH VERIFIER').trim(),
                    attendance_count: Number(getVal('attendance', 'upsthiti') || 1),
                    pending_days: Number(getVal('pending days', 'days', 'lambi') || 0),
                    objection_details: String(getVal('objection', 'remarks', 'reason', 'details') || 'Imported from Excel').trim(),
                    institute: 'A K INTERNATIONAL COLLEGE OF HOTEL MANAGEMENT, LAXMANGARH (SIKAR)'
                };
            });

            Swal.fire({
                title: `Import ${mappedRecords.length} Students?`,
                text: 'Do you want to append these records to current data, or replace existing data?',
                icon: 'question',
                showCancelButton: true,
                showDenyButton: true,
                confirmButtonText: 'Append to Existing',
                denyButtonText: 'Replace All Data',
                cancelButtonText: 'Cancel',
                confirmButtonColor: '#4f46e5',
                denyButtonColor: '#e11d48'
            }).then((result) => {
                if (result.isConfirmed) {
                    studentsData = [...mappedRecords, ...studentsData];
                    saveStudentsData();
                    renderStudentsTable();
                    Swal.fire({ icon: 'success', title: 'Data Appended', text: `Added ${mappedRecords.length} records!`, timer: 1500, showConfirmButton: false });
                } else if (result.isDenied) {
                    studentsData = mappedRecords;
                    saveStudentsData();
                    renderStudentsTable();
                    Swal.fire({ icon: 'success', title: 'Data Replaced', text: `Database now has ${mappedRecords.length} records!`, timer: 1500, showConfirmButton: false });
                }
            });

        } catch (err) {
            console.error('Failed to parse Excel file', err);
            Swal.fire({ icon: 'error', title: 'Upload Failed', text: 'Could not parse spreadsheet file. Please check format.' });
        }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
}

// Reset to Published Default Dataset
function resetToDefaultData() {
    const defList = Array.isArray(window.DEFAULT_SCHOLARSHIP_DATA) ? window.DEFAULT_SCHOLARSHIP_DATA : [];
    Swal.fire({
        title: 'Reset to Website Dataset?',
        text: `This will restore all ${defList.length} records from the latest published portal snapshot. Any local unsaved edits will be overwritten.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#4f46e5',
        confirmButtonText: 'Yes, Restore Default'
    }).then((result) => {
        if (result.isConfirmed) {
            studentsData = JSON.parse(JSON.stringify(defList));
            if (window.DEFAULT_DATA_VERSION) {
                localStorage.setItem('samaj_kalyan_data_version', window.DEFAULT_DATA_VERSION);
            }
            saveStudentsData();
            renderStudentsTable();
            Swal.fire({ icon: 'success', title: 'Restored', text: `All ${studentsData.length} records restored successfully!`, timer: 1500, showConfirmButton: false });
        }
    });
}

// =========================================================================
// SSO LIVE AUTO-SCRAPER MODAL & INTEGRATION HANDLERS
// =========================================================================
function openSsoModal() {
    const modal = document.getElementById('ssoScraperModal');
    if (modal) modal.classList.remove('hidden');
}

function closeSsoModal() {
    const modal = document.getElementById('ssoScraperModal');
    if (modal) modal.classList.add('hidden');
}

// Copy Auto-Scraper Script to Clipboard
async function copyScraperScript() {
    try {
        let scriptText = '';
        try {
            const resp = await fetch('sso_scholarship_scraper.js');
            if (resp.ok) {
                scriptText = await resp.text();
            }
        } catch (e) {
            console.warn('Fetch local scraper failed, using embedded fallback', e);
        }

        if (!scriptText) {
            scriptText = `// Visit GitHub repo to download sso_scholarship_scraper.js\nwindow.open('https://github.com/revengerspro1/samaj-kalyan-scholarship-portal/blob/main/sso_scholarship_scraper.js', '_blank');`;
        }

        await navigator.clipboard.writeText(scriptText);
        Swal.fire({
            icon: 'success',
            title: 'Auto-Scraper Copied! 📋',
            html: `
                <div class="text-left text-xs space-y-2 mt-2">
                    <p><strong>Next Steps on SSO Portal:</strong></p>
                    <ol class="list-decimal pl-4 space-y-1 text-slate-700">
                        <li>Log in to <strong>sso.rajasthan.gov.in</strong> and complete biometric fingerprint scan.</li>
                        <li>On <strong>InstituteDashboard.aspx</strong>, press <kbd class="px-1.5 py-0.5 bg-slate-100 border rounded font-mono font-bold">F12</kbd> to open Developer Tools.</li>
                        <li>Click the <strong>Console</strong> tab.</li>
                        <li>Press <kbd class="px-1.5 py-0.5 bg-slate-100 border rounded font-mono font-bold">Ctrl + V</kbd> and hit <kbd class="px-1.5 py-0.5 bg-slate-100 border rounded font-mono font-bold">Enter</kbd>.</li>
                    </ol>
                    <p class="text-indigo-600 font-semibold pt-1">The scraper will auto-dismiss popups, extract all forms for 2022–2027, and download your master Excel & JSON file!</p>
                </div>
            `,
            confirmButtonText: 'Got It!',
            confirmButtonColor: '#4f46e5'
        });
    } catch (err) {
        console.error('Clipboard copy failed:', err);
        Swal.fire({
            icon: 'info',
            title: 'Download Scraper Script',
            text: 'Could not write directly to clipboard. Please download the sso_scholarship_scraper.js file and copy its contents.',
            confirmButtonColor: '#4f46e5'
        });
    }
}

// Handle Scraped JSON File Upload
function handleScrapedJsonUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(event) {
        try {
            const rawJson = JSON.parse(event.target.result);
            if (!Array.isArray(rawJson) || rawJson.length === 0) {
                Swal.fire({ icon: 'error', title: 'Invalid JSON', text: 'Uploaded file must be a JSON array containing student records.' });
                return;
            }

            // Standardize and normalize imported scraped records
            const normalized = rawJson.map((item, idx) => {
                let pendingDays = item.pending_days !== undefined ? Number(item.pending_days) : 0;
                if (!pendingDays && item.current_status && item.current_status.includes('OBJECTION')) {
                    pendingDays = 45; // default flag if not specified
                }

                return {
                    id: item.id || Date.now() + idx,
                    sr_no: idx + 1,
                    academic_year: item.academic_year || '2025-26',
                    submit_date: item.submit_date || item.admission_date || new Date().toLocaleDateString('en-IN'),
                    student_name: (item.student_name || 'Unknown Student').toUpperCase().trim(),
                    father_name: (item.father_name || '').toUpperCase().trim(),
                    mother_name: (item.mother_name || '').toUpperCase().trim(),
                    dob: item.dob || '',
                    mobile_number: String(item.mobile_number || '').replace(/[^0-9]/g, ''),
                    email: item.email || '',
                    application_id: item.application_id || `APP-${Date.now()}-${idx}`,
                    year_of_study: item.year_of_study || (item.application_id && item.application_id.includes('YEAR 2') ? 'YEAR 2' : (item.application_id && item.application_id.includes('YEAR 3') ? 'YEAR 3' : 'YEAR 1')),
                    course: 'BHM',
                    caste_category: item.caste_category || 'SC',
                    scheme_name: item.scheme_name || 'SCHEME OF POST METRIC SCHOLARSHIP FOR THE SCHEDULE CASTE',
                    current_status: (item.current_status || 'PENDING WITH VERIFIER').trim(),
                    attendance_count: item.attendance_count !== undefined ? Number(item.attendance_count) : 1,
                    pending_days: pendingDays,
                    objection_details: item.objection_details || 'Verified on Rajasthan SSO Portal',
                    bank_name: item.bank_name || '',
                    bank_acc: item.bank_acc || '',
                    ifsc: item.ifsc || '',
                    jan_aadhar: item.jan_aadhar || '',
                    aadhaar: item.aadhaar || '',
                    district: item.district || 'SIKAR',
                    tehsil: item.tehsil || 'LAXMANGARH',
                    fee_receipt_amount: item.fee_amount || item.fee_receipt_amount || '70000.00',
                    institute: item.institute || 'A K INTERNATIONAL COLLEGE OF HOTEL MANAGEMENT, LAXMANGARH (SIKAR)',
                    audit_trail: item.audit_trail || []
                };
            });

            Swal.fire({
                title: `Import ${normalized.length} Scraped Records?`,
                text: `Found ${normalized.length} student records from Rajasthan SSO Portal. Merge with existing data, or replace everything?`,
                icon: 'question',
                showCancelButton: true,
                showDenyButton: true,
                confirmButtonText: 'Merge & Update',
                denyButtonText: 'Replace All Data',
                cancelButtonText: 'Cancel',
                confirmButtonColor: '#4f46e5',
                denyButtonColor: '#e11d48'
            }).then((result) => {
                if (result.isConfirmed) {
                    // Merge by application_id
                    const appMap = new Map();
                    studentsData.forEach(s => appMap.set(s.application_id, s));
                    normalized.forEach(s => appMap.set(s.application_id, s));
                    studentsData = Array.from(appMap.values());
                    saveStudentsData();
                    renderStudentsTable();
                    closeSsoModal();
                    Swal.fire({ icon: 'success', title: 'Data Merged!', text: `Total database now has ${studentsData.length} students!`, timer: 2000, showConfirmButton: false });
                } else if (result.isDenied) {
                    studentsData = normalized;
                    saveStudentsData();
                    renderStudentsTable();
                    closeSsoModal();
                    Swal.fire({ icon: 'success', title: 'Database Replaced!', text: `Loaded ${studentsData.length} records!`, timer: 2000, showConfirmButton: false });
                }
            });

        } catch (err) {
            console.error('Failed to parse JSON:', err);
            Swal.fire({ icon: 'error', title: 'Invalid JSON File', text: 'Could not read the JSON data. Ensure it was downloaded from the SSO Scraper.' });
        }
    };
    reader.readAsText(file);
    e.target.value = '';
}

// Utility: HTML Escaper
function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
