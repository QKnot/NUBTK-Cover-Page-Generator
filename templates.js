/*
 * Cover page templates.
 *
 * Each template turns a CoverData object (built by getCoverData() in script.js)
 * into the inner HTML of a `.cover-page` element. The same markup drives the
 * live preview, the template thumbnails, PDF export and printing. Styles live in
 * templates.css, scoped by the `tpl-<id>` class.
 *
 * The Word (.docx) version of each template lives in docx-export.js under the
 * same id, so a new template needs an entry in both files.
 *
 * CoverData shape:
 * {
 *   university, showUniversity, logos: [{ src, alt, width, height }],
 *   department, departmentAbbr, courseCode, courseTitle, coverType, title,
 *   experimentNo, performanceDate, submissionDate,
 *   teacher: { name, designation, department },
 *   students: [{ name, id }], isGroup, section,
 *   accent: { base, tint, soft }   // hex colours, see makeAccent()
 * }
 */
(function (global) {
    'use strict';

    // Every user-supplied value goes through esc() before it reaches innerHTML:
    // shared links carry form data, so unescaped values would allow script injection.
    function esc(value) {
        return String(value ?? '').replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));
    }

    const ACCENT_COLORS = [
        { name: 'Navy', hex: '#1F3A68' },
        { name: 'Maroon', hex: '#7A1F2B' },
        { name: 'Forest', hex: '#1E5631' },
        { name: 'Teal', hex: '#0F5E63' },
        { name: 'Purple', hex: '#4B2C6F' },
        { name: 'Charcoal', hex: '#333333' }
    ];
    const DEFAULT_ACCENT = ACCENT_COLORS[0].hex;

    function normalizeHex(hex) {
        return /^#[0-9a-f]{6}$/i.test(hex || '') ? hex.toUpperCase() : DEFAULT_ACCENT;
    }

    // Mix a colour with white. Done here rather than with CSS color-mix(),
    // which html2canvas (used for PDF export) cannot parse.
    function mixWithWhite(hex, amount) {
        const n = parseInt(hex.slice(1), 16);
        const channel = shift => {
            const c = (n >> shift) & 255;
            return Math.round(c + (255 - c) * amount).toString(16).padStart(2, '0');
        };
        return ('#' + channel(16) + channel(8) + channel(0)).toUpperCase();
    }

    function makeAccent(hex) {
        const base = normalizeHex(hex);
        return { base, tint: mixWithWhite(base, 0.93), soft: mixWithWhite(base, 0.8) };
    }

    // ---- Shared fragments -------------------------------------------------

    function logoBlock(d) {
        if (!d.logos.length) return '';
        const logos = d.logos.map(logo => {
            const w = Number(logo.width) || 250;
            const h = Number(logo.height) || 250;
            return `<div class="logo" style="--logo-w:${w}px;--logo-h:${h}px">` +
                `<img src="${esc(logo.src)}" alt="${esc(logo.alt)}"></div>`;
        }).join('');
        return `<div class="logo-container">${logos}</div>`;
    }

    function departmentLine(d, withAbbr) {
        if (!d.department) return 'Department of';
        const abbr = withAbbr && d.departmentAbbr ? ` (${d.departmentAbbr})` : '';
        return `Department of ${d.department}${abbr}`;
    }

    function studentLabel(student) {
        return student.id ? `${student.name} (${student.id})` : student.name;
    }

    // The "Submitted By" lines shared by the table-based templates.
    function submittedByRows(d) {
        if (!d.isGroup) {
            const s = d.students[0] || { name: '', id: '' };
            return `<p>Name: <span>${esc(s.name)}</span></p>` +
                `<p>Student ID: <span>${esc(s.id)}</span></p>` +
                `<p>Section: <span>${esc(d.section)}</span></p>`;
        }
        return '<p><strong>Group Members:</strong></p>' +
            d.students.map((s, i) => `<p>${i + 1}. ${esc(studentLabel(s))}</p>`).join('') +
            `<p>Section: <span>${esc(d.section)}</span></p>`;
    }

    function submittedToRows(d) {
        return `<p><span>${esc(d.teacher.name)}</span></p>` +
            `<p><span>${esc(d.teacher.designation ? d.teacher.designation + ',' : '')}</span></p>` +
            `<p>Department of <span>${esc(d.teacher.department)}</span></p>`;
    }

    // ---- Templates --------------------------------------------------------

    // Classic leaves 200px under its table. Group members and lab lines make the
    // page taller, so the gap shrinks to keep everything on one page.
    function classicTableGap(d) {
        const extraMembers = d.students.length - 1;
        return Math.max(24, 200 - extraMembers * 36 - (d.experimentNo ? 28 : 0) - (d.performanceDate ? 38 : 0));
    }

    const classic = {
        id: 'classic',
        name: 'Classic',
        description: 'The original NUBTK layout',
        usesAccent: false,
        render(d) {
            const tableGap = classicTableGap(d);
            const experiment = d.experimentNo
                ? `<p class="course-info"><strong>Experiment No: </strong><span>${esc(d.experimentNo)}</span></p>`
                : '';
            const performed = d.performanceDate
                ? `<p class="center-text"><strong>Date of Performance:</strong> <span>${esc(d.performanceDate)}</span></p>`
                : '';
            return `
                ${logoBlock(d)}
                <h1${d.showUniversity ? '' : ' style="display: none;"'}><span style="font-weight: 700;">${esc(d.university)}</span></h1>
                <h2><span style="font-weight: 700;">${esc(departmentLine(d))}</span></h2>
                <p class="course-info"><strong>Course Code: </strong><span>${esc(d.courseCode)}</span></p>
                <p class="course-info"><strong>Course Title: </strong><span>${esc(d.courseTitle)}</span></p>
                <h2>${esc(d.coverType)}</h2>
                ${experiment}
                <p class="center-text"><span>${d.title ? `<strong>Title:</strong> ${esc(d.title)}` : ''}</span></p>
                <table class="submission-table" style="margin-bottom: ${tableGap}px;">
                    <tr><th>Submitted To</th><th>Submitted By</th></tr>
                    <tr>
                        <td>${submittedToRows(d)}<p>${esc(d.university)}.</p></td>
                        <td>${submittedByRows(d)}<p>${esc(d.university)}.</p></td>
                    </tr>
                </table>
                ${performed}
                <p class="center-text"><strong>Date of Submission:</strong> <span>${esc(d.submissionDate)}</span></p>`;
        }
    };

    const formal = {
        id: 'formal',
        name: 'Formal',
        description: 'Double page border with a signature line',
        usesAccent: true,
        render(d) {
            const lab = [
                d.experimentNo ? `<span><strong>Experiment No:</strong> ${esc(d.experimentNo)}</span>` : '',
                d.performanceDate ? `<span><strong>Date of Performance:</strong> ${esc(d.performanceDate)}</span>` : ''
            ].filter(Boolean).join('');
            return `
                <div class="cv-frame"><div class="cv-frame-inner"></div></div>
                <div class="cv-body">
                    ${logoBlock(d)}
                    ${d.showUniversity ? `<div class="cv-uni">${esc(d.university)}.</div>` : ''}
                    <div class="cv-dept">${esc(departmentLine(d, true))}</div>
                    <div class="cv-course">Course Title: ${esc(d.courseTitle)}</div>
                    <div class="cv-course cv-code">Course Code: ${esc(d.courseCode)}</div>
                    <div class="cv-type">${esc(d.coverType)}</div>
                    ${d.title ? `<div class="cv-title"><strong>Title:</strong> ${esc(d.title)}</div>` : ''}
                    ${lab ? `<div class="cv-lab">${lab}</div>` : ''}
                    <table class="cv-table">
                        <tr><th>Submitted To</th><th>Submitted By</th></tr>
                        <tr>
                            <td>${submittedToRows(d)}<p>${esc(d.university)}.</p></td>
                            <td>${submittedByRows(d)}</td>
                        </tr>
                    </table>
                    <div class="cv-date"><strong>Date of Submission:</strong> ${esc(d.submissionDate)}</div>
                    <div class="cv-sign">
                        <div class="cv-sign-box"><span class="cv-sign-line"></span>Remarks</div>
                        <div class="cv-sign-box"><span class="cv-sign-line"></span>Teacher's Signature</div>
                    </div>
                </div>`;
        }
    };

    const modern = {
        id: 'modern',
        name: 'Modern',
        description: 'Colour banner with info cards',
        usesAccent: true,
        render(d) {
            const facts = [
                ['Course Code', d.courseCode],
                ['Course Title', d.courseTitle],
                ...(d.experimentNo ? [['Experiment No.', d.experimentNo]] : []),
                ...(d.performanceDate ? [['Date of Performance', d.performanceDate]] : [])
            ].map(([label, value]) =>
                `<div class="cv-fact"><div class="cv-label">${label}</div><div class="cv-value">${esc(value)}</div></div>`
            ).join('');
            const studentLines = d.isGroup
                ? d.students.map(s => `<div class="cv-line">${esc(studentLabel(s))}</div>`).join('')
                : `<div class="cv-name">${esc(d.students[0]?.name)}</div>` +
                  `<div class="cv-line">Student ID: ${esc(d.students[0]?.id)}</div>`;
            return `
                <div class="cv-band">
                    ${d.showUniversity ? `<div class="cv-uni">${esc(d.university)}</div>` : ''}
                    <div class="cv-dept">${esc(departmentLine(d))}</div>
                </div>
                <div class="cv-main">
                    ${logoBlock(d)}
                    <div class="cv-heading">
                        <div class="cv-type">${esc(d.coverType)}</div>
                        <div class="cv-rule"></div>
                        ${d.title ? `<div class="cv-title">${esc(d.title)}</div>` : ''}
                    </div>
                    <div class="cv-facts">${facts}</div>
                    <div class="cv-people">
                        <div class="cv-card">
                            <div class="cv-label">Submitted To</div>
                            <div class="cv-name">${esc(d.teacher.name)}</div>
                            <div class="cv-line">${esc(d.teacher.designation)}</div>
                            <div class="cv-line">Department of ${esc(d.teacher.department)}</div>
                            <div class="cv-line cv-muted">${esc(d.university)}</div>
                        </div>
                        <div class="cv-card">
                            <div class="cv-label">Submitted By${d.isGroup ? ' (Group)' : ''}</div>
                            ${studentLines}
                            <div class="cv-line">Section: ${esc(d.section)}</div>
                            <div class="cv-line cv-muted">${esc(d.university)}</div>
                        </div>
                    </div>
                </div>
                <div class="cv-footer">Date of Submission: ${esc(d.submissionDate)}</div>`;
        }
    };

    const minimal = {
        id: 'minimal',
        name: 'Minimal',
        description: 'Clean, left-aligned and elegant',
        usesAccent: true,
        render(d) {
            const headline = d.title || d.courseTitle;
            const course = [d.courseCode, d.title ? d.courseTitle : ''].filter(Boolean).join(' · ');
            const lab = [
                d.experimentNo ? `Experiment No. ${d.experimentNo}` : '',
                d.performanceDate ? `Performed on ${d.performanceDate}` : ''
            ].filter(Boolean).join(' · ');
            const students = d.isGroup
                ? d.students.map(s => `<div class="cv-line">${esc(studentLabel(s))}</div>`).join('')
                : `<div class="cv-name">${esc(d.students[0]?.name)}</div>` +
                  `<div class="cv-line">ID: ${esc(d.students[0]?.id)}</div>`;
            return `
                <div class="cv-head">
                    ${logoBlock(d)}
                    ${d.showUniversity ? `<div class="cv-uni">${esc(d.university)}</div>` : ''}
                    <div class="cv-dept">${esc(departmentLine(d))}</div>
                </div>
                <div class="cv-main">
                    <div class="cv-type">${esc(d.coverType)}</div>
                    <div class="cv-headline">${esc(headline)}</div>
                    ${course ? `<div class="cv-course">${esc(course)}</div>` : ''}
                    ${lab ? `<div class="cv-course">${esc(lab)}</div>` : ''}
                </div>
                <div class="cv-details">
                    <div>
                        <div class="cv-label">Submitted to</div>
                        <div class="cv-name">${esc(d.teacher.name)}</div>
                        <div class="cv-line">${esc(d.teacher.designation)}</div>
                        <div class="cv-line">Department of ${esc(d.teacher.department)}</div>
                    </div>
                    <div>
                        <div class="cv-label">Submitted by</div>
                        ${students}
                        <div class="cv-line">Section: ${esc(d.section)}</div>
                    </div>
                </div>
                <div class="cv-date"><span class="cv-label">Date of Submission</span> ${esc(d.submissionDate)}</div>`;
        }
    };

    const lab = {
        id: 'lab',
        name: 'Lab Report',
        description: 'Experiment details and a marks box',
        usesAccent: true,
        render(d) {
            const rows = [
                ['Course Code', d.courseCode],
                ['Course Title', d.courseTitle],
                ['Experiment No.', d.experimentNo],
                ['Experiment Name', d.title],
                ['Date of Performance', d.performanceDate],
                ['Date of Submission', d.submissionDate]
            ].map(([label, value]) => `<tr><th>${label}</th><td>${esc(value)}</td></tr>`).join('');
            return `
                ${logoBlock(d)}
                ${d.showUniversity ? `<div class="cv-uni">${esc(d.university)}</div>` : ''}
                <div class="cv-dept">${esc(departmentLine(d))}</div>
                <div class="cv-type">${esc(d.coverType || 'LAB REPORT')}</div>
                <table class="cv-info">${rows}</table>
                <table class="cv-table">
                    <tr><th>Submitted To</th><th>Submitted By</th></tr>
                    <tr>
                        <td>${submittedToRows(d)}<p>${esc(d.university)}.</p></td>
                        <td>${submittedByRows(d)}</td>
                    </tr>
                </table>
                <table class="cv-eval">
                    <tr><th>Marks Obtained</th><th>Remarks</th><th>Teacher's Signature</th></tr>
                    <tr><td></td><td></td><td></td></tr>
                </table>`;
        }
    };

    const COVER_TEMPLATES = [classic, formal, modern, minimal, lab];
    const DEFAULT_TEMPLATE_ID = classic.id;

    function getTemplate(id) {
        return COVER_TEMPLATES.find(t => t.id === id) || classic;
    }

    // Render a template into a `.cover-page` element and apply its accent colours.
    function renderCoverPage(element, templateId, data) {
        const template = getTemplate(templateId);
        element.className = `cover-page tpl-${template.id}`;
        element.style.setProperty('--accent', data.accent.base);
        element.style.setProperty('--accent-tint', data.accent.tint);
        element.style.setProperty('--accent-soft', data.accent.soft);
        element.innerHTML = template.render(data);
        return template;
    }

    global.CoverTemplates = {
        list: COVER_TEMPLATES,
        defaultId: DEFAULT_TEMPLATE_ID,
        accents: ACCENT_COLORS,
        defaultAccent: DEFAULT_ACCENT,
        get: getTemplate,
        render: renderCoverPage,
        makeAccent,
        normalizeHex,
        escapeHtml: esc
    };
})(window);
