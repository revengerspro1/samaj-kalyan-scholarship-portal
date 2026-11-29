# Samaj Kalyan Post-Matric Scholarship Portal
### A K International College of Hotel Management, Laxmangarh (Sikar)
**Course:** Bachelor of Hotel Management (BHM)  
**Department:** Social Justice and Empowerment (Samaj Kalyan Vibhag, Govt. of Rajasthan)

---

## 📌 Overview
This web application is specially built for the **College Secretary & Scholarship Incharge** to track, manage, and resolve objections in **Samaj Kalyan Post-Matric Scholarships (SC / ST)** for BHM students.

It includes **all 115 student scholarship applications** extracted across Sessions **2022-23 to 2025-26** (`2026-27` monitored too), with real-time Excel/JSON import/export, WhatsApp communication, printable objection notice slips, dual-role access control, and Chrome Extension v5.1.0 auto-publishing to GitHub Pages.

---

## 🚀 Key Features

### 1. 📋 Complete Student Database (2022–2027)
- **Session 2025-26:** 18 student applications
- **Session 2024-25:** 23 student applications
- **Session 2023-24:** 40 student applications
- **Session 2022-23:** 34 student applications
- Exact tracking of **Submit Date**, **Application ID**, **Attendance Count**, **Pending Days**, **Current Status**, **Bank / IFSC**, and chronological **Audit Trail**.

### 2. ⚠️ Critical Government Deadline Warnings
- **🔴 30-Day College Rule:** If the institute does not forward an application within 30 days, it is permanently cancelled.
- **🔴 45-Day Student Rule:** If a student does not rectify objections within 45 days, the application is permanently cancelled.
- **Dynamic Color Badges:**
  - `> 45 Days`: Red Critical Danger Pill (Immediate action required)
  - `30 - 45 Days`: Amber Warning Pill
  - `< 30 Days`: Green Safe Pill

### 3. 📲 1-Click WhatsApp & Phone Calls
- Click the **WhatsApp** button on any student row to automatically open WhatsApp with a polite, pre-filled Hindi & English message:
  - Mentions Student Name, Application ID, Current Objection, and Pending Days.
  - Warns about the 45-day deadline.
  - Gives Rajasthan SSO Portal link (`sso.rajasthan.gov.in`) to upload documents.
- Click the **Call** button to dial directly from your smartphone or PC.

### 4. 🖨️ Official Print Objection Notice Slips
- Click the **Print** icon on any student to generate a formal college notice slip.
- Includes College Header, Student Name, Application ID, BHM Year, Pending Days, Checklist of required documents (Income Certificate, Fee Receipt, Caste Certificate, Bank NPCI DBT Passbook), and signature lines for Secretary and Student.

### 5. 📊 Excel & CSV Integration (Pull & Push Data)
- **Upload Excel / CSV:** Secretary can drag and drop new `.xlsx` or `.csv` files anytime. Choose to **Append** new rows or **Replace** the database.
- **Export to Excel (.xlsx):** Download clean, filtered Excel sheets formatted with headers in 1 click.
- **Export to CSV:** For universal spreadsheet compatibility.
- **Reset to Default Data:** One-click restore of the published GitHub dataset (`data.js`).
- **Auto-Publish from Chrome Extension (`v5.1.0`):** Once a fine-grained GitHub token (`Contents: Read & Write`) is saved once in the Chrome Extension popup, finishing a full scrape automatically commits updated `data.js`, `scholarship_data.json`, and `scholarship_data.csv` to GitHub Pages and replaces cached browser data on next load. Local PC fallback: run `.\sync_to_github.ps1`.

### 6. ✍️ Manual Entry & Status Editing
- **Add Student Manually:** Form to register new scholarship applications with name, mobile, application ID, BHM year, caste category, status, attendance, and objection details.
- **Edit Modal:** Update objections, pending days, and status as soon as a student clears an objection.

### 7. 🔐 Role-Based Access Control
- **Secretary Desk (Default):** Fast daily operations, calling, WhatsApp notifications, updating objection remarks, printing notices.
- **Admin / Principal Portal (Passcode: `admin2026`):** Full control to delete records, reset database, and upload batch Excel sheets.
- **Student Self-Check Mode:** Students can enter their 10-digit mobile number or Application ID to see *only* their personal status without seeing other students' private data.

---

## 🌐 How to Host on GitHub Pages (Free in 2 Minutes)

You can host this website completely free on **GitHub Pages** with zero server costs:

### Step 1: Create a GitHub Repository
1. Go to [github.com](https://github.com) and sign in.
2. Click **New Repository** (green button).
3. Name the repository: `samaj-kalyan-scholarship-portal` (or any name you prefer).
4. Leave it as **Public** and do NOT check "Initialize with README".
5. Click **Create repository**.

### Step 2: Push This Folder to GitHub
Open PowerShell or Terminal in this folder (`C:\Users\ansh9\.gemini\antigravity\scratch\samaj-kalyan-scholarship-portal`) and run:

```bash
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/samaj-kalyan-scholarship-portal.git
git branch -M main
git push -u origin main
```

*(Replace `YOUR_GITHUB_USERNAME` with your actual GitHub username)*

### Step 3: Enable GitHub Pages
1. Go to your repository on GitHub.
2. Click **Settings** (top tab) -> **Pages** (left sidebar).
3. Under **Branch**, select `main` and folder `/ (root)`.
4. Click **Save**.
5. Within 30 seconds, your site is live at:
   `https://YOUR_GITHUB_USERNAME.github.io/samaj-kalyan-scholarship-portal/`

You can send this link to your secretary or bookmark it on your phone/computer!

---

## 💻 Running Locally (Offline)
No installation or server setup is required:
Simply double-click `index.html` to open it in any web browser (Chrome, Edge, Firefox, Safari).

---

## 📁 File Structure
```
samaj-kalyan-scholarship-portal/
├── index.html                  # Main responsive single-page web app
├── app.js                      # Application logic, filters, Excel import/export, WhatsApp generator
├── data.js                     # Versioned preloaded student records published to website
├── scholarship_data.json       # Clean JSON dataset
├── scholarship_data.csv        # Excel-ready CSV dataset
├── chrome-extension/           # MV3 Extension v5.1.0 with GitHub auto-publisher
├── sync_to_github.ps1          # Optional local PowerShell sync script
└── README.md                   # Documentation and user guide
```

---

## 📞 Default Passcodes
- **Secretary Mode:** Direct / Open Access
- **Admin Passcode:** `admin2026`
