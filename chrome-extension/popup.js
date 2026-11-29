/**
 * Popup Script for Samaj Kalyan Auto-Extractor Extension
 */

const TARGET_SESSIONS = ['2022-23', '2023-24', '2024-25', '2025-26', '2026-27'];

document.addEventListener('DOMContentLoaded', () => {
    updatePopupUI();
    setInterval(updatePopupUI, 1000);

    document.getElementById('btnToggle').addEventListener('click', () => {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]?.id) {
                chrome.tabs.sendMessage(tabs[0].id, { action: 'togglePause' }, (response) => {
                    updatePopupUI();
                });
            }
        });
    });

    document.getElementById('btnExport').addEventListener('click', () => {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]?.id) {
                chrome.tabs.sendMessage(tabs[0].id, { action: 'exportData' });
            }
        });
    });

    document.getElementById('btnOpenPortal').addEventListener('click', () => {
        chrome.tabs.create({ url: 'https://sjmsnew.rajasthan.gov.in/scholarship/InstituteDashboard.aspx' });
    });
});

function updatePopupUI() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (!tabs[0]?.id) return;

        chrome.tabs.sendMessage(tabs[0].id, { action: 'getStatus' }, (response) => {
            if (chrome.runtime.lastError || !response) {
                document.getElementById('extStatus').innerText = "Navigate to sjmsnew.rajasthan.gov.in to start.";
                return;
            }

            const state = response.state || {};
            const count = response.count || 0;
            const currentYear = TARGET_SESSIONS[state.currentSessionIndex] || 'All Completed';

            document.getElementById('extSession').innerText = currentYear;
            document.getElementById('extCount').innerText = `${count} Forms`;

            if (state.isPaused) {
                document.getElementById('extStatus').innerText = "Scraper is currently paused. Click Resume.";
                document.getElementById('btnToggle').innerText = "▶ Resume Auto-Scraper";
                document.getElementById('btnToggle').className = "btn btn-success";
            } else {
                document.getElementById('extStatus').innerText = `Extracting record #${(state.currentRowIndex || 0) + 1} for ${currentYear}...`;
                document.getElementById('btnToggle').innerText = "⏸ Pause Auto-Scraper";
                document.getElementById('btnToggle').className = "btn btn-primary";
            }
        });
    });
}
