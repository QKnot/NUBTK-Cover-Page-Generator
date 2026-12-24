/*
 * Word (.docx) export for the cover page templates.
 *
 * Builds a real, editable Word document with the `docx` library
 * (https://docx.js.org). The library is loaded on first use, so normal page
 * loads stay light. Each builder below mirrors the HTML template with the same
 * id in templates.js.
 *
 * Word has no flexbox, so layouts are built from paragraphs and tables:
 *  - Vertical gaps are always applied as "space before" on the next paragraph,
 *    or as an exact-height spacer paragraph before a table.
 *  - Parts pinned to the page bottom (signature lines, footer band, marks box)
 *    go in a first-page-only footer, so they sit at the bottom like the preview
 *    and do not repeat if the student adds pages after the cover.
 */
(function (global) {
    'use strict';

    const DOCX_LIBRARY_URL = 'https://cdn.jsdelivr.net/npm/docx@9.20.0/dist/index.iife.min.js';
    const A4 = { width: 11906, height: 16838 }; // twips

    // ---- Library loading ----------------------------------------------------

    let libraryPromise = null;

    function loadLibrary() {
        if (global.docx) return Promise.resolve(global.docx);
        if (!libraryPromise) {
            libraryPromise = new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = DOCX_LIBRARY_URL;
                script.async = true;
                script.onload = () => global.docx
                    ? resolve(global.docx)
                    : reject(new Error('The Word export library did not initialise.'));
                script.onerror = () => reject(new Error('Could not load the Word export library. Check your internet connection.'));
                document.head.appendChild(script);
            }).catch(error => {
                libraryPromise = null; // allow a retry
                throw error;
            });
        }
        return libraryPromise;
    }

    // ---- Images -------------------------------------------------------------

    // Read the type and pixel size from the file header, so no image decoding is needed.
    function sniffImage(bytes) {
        const u16 = i => (bytes[i] << 8) | bytes[i + 1];
        const u32 = i => ((bytes[i] << 24) >>> 0) + (bytes[i + 1] << 16) + (bytes[i + 2] << 8) + bytes[i + 3];
        if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
            return { type: 'png', width: u32(16), height: u32(20) };
        }
        if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
            return { type: 'gif', width: bytes[6] | (bytes[7] << 8), height: bytes[8] | (bytes[9] << 8) };
        }
        if (bytes[0] === 0xFF && bytes[1] === 0xD8) {
            let i = 2;
            while (i + 9 < bytes.length) {
                if (bytes[i] !== 0xFF) { i++; continue; }
                const marker = bytes[i + 1];
                if (marker === 0xFF) { i++; continue; }
                if (marker === 0x01 || (marker >= 0xD0 && marker <= 0xD8)) { i += 2; continue; }
                const isFrameHeader = marker >= 0xC0 && marker <= 0xCF &&
                    marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC;
                if (isFrameHeader) return { type: 'jpg', width: u16(i + 7), height: u16(i + 5) };
                i += 2 + u16(i + 2);
            }
        }
        return null;
    }

    async function loadLogoImages(logos) {
        const images = await Promise.all(logos.map(async logo => {
            try {
                const response = await fetch(logo.src);
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const data = new Uint8Array(await response.arrayBuffer());
                const info = sniffImage(data);
                if (!info || !info.width || !info.height) throw new Error('Unsupported image format');
                return { ...info, data, alt: logo.alt, box: { w: Number(logo.width) || 250, h: Number(logo.height) || 250 } };
            } catch (error) {
                console.warn('Logo left out of the Word file:', logo.src, error);
                return null;
            }
        }));
        return images.filter(Boolean);
    }

    // ---- Building blocks ----------------------------------------------------

    const px = v => Math.round(v * 15);          // CSS px -> twips
    const mm = v => Math.round(v * 56.6929);     // mm -> twips
    const fs = v => Math.round(v * 1.5);         // CSS px font size -> half-points
    const hex = c => String(c).replace('#', '').toUpperCase();

    // Rough line count for a text at a font size across a width (both CSS px).
    // Deliberately generous: overestimating only leaves a little more white space.
    function estimateLines(text, fontPx, widthPx) {
        const charsPerLine = Math.max(1, Math.floor(widthPx / (fontPx * 0.52)));
        return Math.max(1, Math.ceil(String(text || '').length / charsPerLine));
    }

    function createKit(D, accentHex) {
        const NONE = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
        const NO_BORDERS = { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE };
        const accent = hex(accentHex);

        const line = (widthPx, color) => ({
            style: D.BorderStyle.SINGLE,
            size: Math.max(2, Math.round(widthPx * 6)), // eighths of a point
            color: hex(color)
        });

        const run = (text, options = {}) => new D.TextRun({ text: String(text ?? ''), ...options });

        const para = (children, options = {}) => {
            const spacing = { before: 0, after: 0, ...(options.spacing || {}) };
            // A bare `line` would be an exact height; make it proportional (240 = single).
            if (spacing.line && !spacing.lineRule) spacing.lineRule = D.LineRuleType.AUTO;
            return new D.Paragraph({ ...options, children: [].concat(children), spacing });
        };

        const spacer = gapPx => new D.Paragraph({
            spacing: { before: 0, after: 0, line: Math.max(20, px(gapPx)), lineRule: D.LineRuleType.EXACT },
            children: [new D.TextRun({ text: '', size: 2 })]
        });

        const cell = (children, options = {}) => new D.TableCell({
            ...options,
            children: children.length ? children : [para([])],
            width: options.width ? { size: options.width, type: D.WidthType.DXA } : undefined
        });

        const table = (rows, widths, options = {}) => new D.Table({
            rows,
            width: { size: widths.reduce((a, b) => a + b, 0), type: D.WidthType.DXA },
            columnWidths: widths,
            layout: D.TableLayoutType.FIXED,
            borders: options.borders || NO_BORDERS,
            alignment: options.alignment
        });

        const row = (cells, options = {}) => new D.TableRow({ children: cells, ...options });

        const shade = fill => ({ type: D.ShadingType.CLEAR, color: 'auto', fill: hex(fill) });

        const margins = (vPx, hPx) => ({ top: px(vPx), bottom: px(vPx), left: px(hPx), right: px(hPx) });

        // A flow of blocks where each gap is applied once, as space before the next block.
        function flow() {
            const items = [];
            let pending = 0;
            return {
                items,
                gap(v) { pending += v; },
                p(children, options = {}) {
                    items.push(para(children, { ...options, spacing: { ...(options.spacing || {}), before: px(pending) } }));
                    pending = 0;
                },
                block(element) {
                    if (pending > 0) items.push(spacer(pending));
                    pending = 0;
                    items.push(element);
                },
                end() {
                    // Word needs a paragraph after a final table; keep it tiny.
                    items.push(spacer(Math.max(1, pending)));
                    return items;
                }
            };
        }

        // Image runs for the logos, each fitted into its (scaled) template box.
        // `pad` is the empty space above and below the images inside that box.
        function logoRuns(images, scale = 1) {
            const runs = [];
            let boxH = 0;
            let imgH = 0;
            images.forEach((img, i) => {
                const bw = img.box.w * scale;
                const bh = img.box.h * scale;
                const ratio = Math.min(bw / img.width, bh / img.height);
                const width = Math.round(img.width * ratio);
                const height = Math.round(img.height * ratio);
                if (i > 0) runs.push(run('     '));
                runs.push(new D.ImageRun({
                    type: img.type,
                    data: img.data,
                    transformation: { width, height },
                    altText: { name: img.alt || 'Logo', description: img.alt || 'Logo', title: img.alt || 'Logo' }
                }));
                boxH = Math.max(boxH, bh);
                imgH = Math.max(imgH, height);
            });
            return { runs, pad: Math.max(0, (boxH - imgH) / 2), height: imgH };
        }

        // Logos as a paragraph in a flow, centred inside their box like the preview.
        function logos(f, images, { scale = 1, align = D.AlignmentType.CENTER } = {}) {
            if (!images.length) return;
            const { runs, pad } = logoRuns(images, scale);
            f.gap(pad);
            f.p(runs, { alignment: align });
            f.gap(pad);
        }

        // Paragraph lines for the table cells shared by several templates.
        function cellLines(lines, { sizePx, gapPx, align } = {}) {
            return lines.map((parts, i) => para(
                [].concat(parts).map(part => typeof part === 'string' ? run(part, { size: fs(sizePx) }) : part),
                { alignment: align, spacing: { before: i === 0 ? 0 : px(gapPx) } }
            ));
        }

        return { D, NONE, NO_BORDERS, accent, line, run, para, spacer, cell, table, row, shade, margins, flow, logos, logoRuns, cellLines };
    }

    // Lines for the "Submitted To" / "Submitted By" cells.
    function teacherLines(d, { withUniversity = true } = {}) {
        const lines = [
            [d.teacher.name],
            [d.teacher.designation ? d.teacher.designation + ',' : ''],
            [`Department of ${d.teacher.department}`]
        ];
        if (withUniversity) lines.push([`${d.university}.`]);
        return lines;
    }

    function studentLines(d, k, sizePx, { withUniversity = false } = {}) {
        let lines;
        if (d.isGroup) {
            lines = [[k.run('Group Members:', { bold: true, size: fs(sizePx) })]]
                .concat(d.students.map((s, i) => [`${i + 1}. ${s.id ? `${s.name} (${s.id})` : s.name}`]))
                .concat([[`Section: ${d.section}`]]);
        } else {
            const s = d.students[0] || { name: '', id: '' };
            lines = [[`Name: ${s.name}`], [`Student ID: ${s.id}`], [`Section: ${d.section}`]];
        }
        if (withUniversity) lines.push([`${d.university}.`]);
        return lines;
    }

    function departmentLine(d, withAbbr) {
        if (!d.department) return 'Department of';
        return `Department of ${d.department}${withAbbr && d.departmentAbbr ? ` (${d.departmentAbbr})` : ''}`;
    }

    // A label in bold followed by a value, as one paragraph's runs.
    function labelled(k, label, value, sizePx) {
        return [k.run(label, { bold: true, size: fs(sizePx) }), k.run(value, { size: fs(sizePx) })];
    }

    // ---- Templates ----------------------------------------------------------

    const builders = {};

    builders.classic = (d, images, k) => {
        const { D } = k;
        const C = D.AlignmentType.CENTER;
        const width = A4.width - 2 * mm(20);
        const f = k.flow();

        k.logos(f, images);
        f.gap(20 + 20); // logo margin + logo row margin
        if (d.showUniversity) {
            f.gap(5);
            f.p(k.run(d.university, { bold: true, size: fs(22) }), { alignment: C });
            f.gap(5);
        }
        f.gap(5);
        f.p(k.run(departmentLine(d), { bold: true, size: fs(18) }), { alignment: C });
        f.gap(10);
        f.p(labelled(k, 'Course Code: ', d.courseCode, 16), { alignment: C });
        f.gap(10);
        f.p(labelled(k, 'Course Title: ', d.courseTitle, 16), { alignment: C });
        f.gap(10);
        f.p(k.run(d.coverType, { bold: true, size: fs(18) }), { alignment: C });
        f.gap(5);
        if (d.experimentNo) {
            f.gap(5);
            f.p(labelled(k, 'Experiment No: ', d.experimentNo, 16), { alignment: C });
            f.gap(5);
        }
        f.gap(10);
        if (d.title) f.p(labelled(k, 'Title: ', d.title, 16), { alignment: C });
        f.gap(10 + 30);

        const half = Math.round(width / 2);
        const border = k.line(1, '000000');
        const borders = { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border };
        const header = text => k.cell([k.para(k.run(text, { bold: true, size: fs(16) }), { alignment: C })], {
            width: half, shading: k.shade('F2F2F2'), margins: k.margins(8, 8)
        });
        const body = lines => k.cell(k.cellLines(lines, { sizePx: 16, gapPx: 5 }), {
            width: half, margins: k.margins(8, 8), verticalAlign: D.VerticalAlignTable.CENTER
        });
        f.block(k.table([
            k.row([header('Submitted To'), header('Submitted By')]),
            k.row([body(teacherLines(d)), body(studentLines(d, k, 16, { withUniversity: true }))])
        ], [half, width - half], { borders }));

        // Same as classicTableGap() in templates.js
        f.gap(Math.max(24, 200 - (d.students.length - 1) * 36 - (d.experimentNo ? 28 : 0) - (d.performanceDate ? 38 : 0)));
        if (d.performanceDate) {
            f.gap(10);
            f.p(labelled(k, 'Date of Performance: ', d.performanceDate, 16), { alignment: C });
            f.gap(10);
        }
        f.gap(10);
        f.p(labelled(k, 'Date of Submission: ', d.submissionDate, 16), { alignment: C });

        return {
            font: 'Times New Roman', color: '333333', size: fs(16),
            margin: { top: mm(20), right: mm(20), bottom: mm(20), left: mm(20) },
            children: f.items
        };
    };

    builders.formal = (d, images, k) => {
        const { D } = k;
        const C = D.AlignmentType.CENTER;
        const side = mm(19);
        const width = A4.width - 2 * side;
        const f = k.flow();

        k.logos(f, images);
        f.gap(10 + 6);
        if (d.showUniversity) {
            f.p(k.run(`${d.university}.`, { bold: true, size: fs(22), color: '111111' }), { alignment: C });
            f.gap(22);
        }
        f.p(k.run(departmentLine(d, true), { bold: true, size: fs(18), color: '111111' }), { alignment: C });
        f.gap(8 + 3);
        f.p(k.run(`Course Title: ${d.courseTitle}`, { size: fs(16) }), { alignment: C });
        f.gap(6);
        f.p(k.run(`Course Code: ${d.courseCode}`, { size: fs(18) }), { alignment: C });
        f.gap(3 + 34);

        // Cover type between two accent rules, about as wide as the text.
        const typeText = d.coverType || ' ';
        const typeWidth = px(typeText.length * (22 * 0.72 + 3) + 60);
        const typeIndent = Math.max(0, Math.round((width - typeWidth) / 2));
        const rule = { ...k.line(2, k.accent), space: 4 };
        f.p(k.run(d.coverType, { bold: true, size: fs(22), color: k.accent, characterSpacing: px(3) }), {
            alignment: C,
            border: { top: rule, bottom: rule },
            indent: { left: typeIndent, right: typeIndent }
        });
        f.gap(8);
        if (d.title) {
            f.gap(12);
            f.p(labelled(k, 'Title: ', d.title, 16), { alignment: C, indent: { left: px(24), right: px(24) } });
        }
        const lab = [];
        if (d.experimentNo) lab.push(...labelled(k, 'Experiment No: ', d.experimentNo, 15));
        if (d.performanceDate) {
            if (lab.length) lab.push(k.run('        '));
            lab.push(...labelled(k, 'Date of Performance: ', d.performanceDate, 15));
        }
        if (lab.length) {
            f.gap(10);
            f.p(lab, { alignment: C });
        }
        f.gap(34);

        const half = Math.round(width / 2);
        const border = k.line(1, '222222');
        const borders = { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border };
        const header = text => k.cell([k.para(k.run(text, { bold: true, size: fs(18), color: k.accent }), { alignment: C })], {
            width: half, shading: k.shade(d.accent.tint), margins: k.margins(10, 10)
        });
        const body = lines => k.cell(k.cellLines(lines, { sizePx: 15.5, gapPx: 5 }), {
            width: half, margins: k.margins(12, 14)
        });
        f.block(k.table([
            k.row([header('Submitted To'), header('Submitted By')]),
            k.row([body(teacherLines(d)), body(studentLines(d, k, 15.5))])
        ], [half, width - half], { borders }));
        f.gap(28);
        f.p(labelled(k, 'Date of Submission: ', d.submissionDate, 16), { alignment: C });

        // Signature lines, pinned to the bottom of the page.
        const sign = text => k.cell([k.para(k.run(text, { bold: true, size: fs(15) }), {
            alignment: C, border: { top: { ...k.line(1, '333333'), space: 4 } }
        })], { width: Math.round(width * 0.4) });
        const footer = [k.table([k.row([sign('Remarks'), k.cell([], { width: width - 2 * Math.round(width * 0.4) }), sign("Teacher's Signature")])],
            [Math.round(width * 0.4), width - 2 * Math.round(width * 0.4), Math.round(width * 0.4)])];

        const frameLine = style => ({ style, size: 18, color: k.accent, space: 24 });
        return {
            font: 'Times New Roman', color: '222222', size: fs(16),
            margin: { top: mm(17), right: side, bottom: mm(30), left: side, footer: mm(15) },
            borders: {
                pageBorders: { display: D.PageBorderDisplay.FIRST_PAGE, offsetFrom: D.PageBorderOffsetFrom.PAGE },
                pageBorderTop: frameLine(D.BorderStyle.THIN_THICK_SMALL_GAP),
                pageBorderLeft: frameLine(D.BorderStyle.THIN_THICK_SMALL_GAP),
                pageBorderBottom: frameLine(D.BorderStyle.THICK_THIN_SMALL_GAP),
                pageBorderRight: frameLine(D.BorderStyle.THICK_THIN_SMALL_GAP)
            },
            children: f.items,
            footer
        };
    };

    builders.modern = (d, images, k) => {
        const { D } = k;
        const C = D.AlignmentType.CENTER;
        const side = mm(15);
        const width = A4.width - 2 * side;
        const widthPx = width / 15;
        const f = k.flow();

        // Banner
        const bandLines = [];
        if (d.showUniversity) {
            bandLines.push(k.para(k.run(d.university, { bold: true, allCaps: true, size: fs(12), color: 'E4E8EF', characterSpacing: px(2.2) }), { alignment: C }));
        }
        bandLines.push(k.para(k.run(departmentLine(d), { bold: true, size: fs(21), color: 'FFFFFF' }), {
            alignment: C, spacing: { before: d.showUniversity ? px(6) : 0 }
        }));
        f.block(k.table([k.row([k.cell(bandLines, { width, shading: k.shade(d.accent.base), margins: k.margins(22, 28) })])], [width]));

        // Estimate block heights (px) to spread them evenly, like the preview's space-evenly.
        const logoH = images.length ? Math.max(...images.map(i => i.box.h)) * 0.72 : 0;
        const titleLines = d.title ? estimateLines(d.title, 17, widthPx * 0.85) : 0;
        const headingH = 50 + 14 + 4 + (titleLines ? 14 + titleLines * 26 : 0);
        const factRows = 1 + ((d.experimentNo || d.performanceDate) ? 1 : 0);
        const factsH = factRows * 70 + (factRows - 1) * 12;
        const cardLines = Math.max(4, (d.isGroup ? d.students.length + 1 : 2) + 2);
        const peopleH = 28 + 20 + 26 + cardLines * 22;
        const available = (297 - 12 - 30) * 3.7795 - (d.showUniversity ? 102 : 80);
        const blocks = [logoH, headingH, factsH, peopleH].filter(Boolean);
        const gap = Math.max(14, (available - blocks.reduce((a, b) => a + b, 0)) / (blocks.length + 1));

        if (images.length) {
            f.gap(gap);
            k.logos(f, images, { scale: 0.72 });
        }
        f.gap(gap);
        f.p(k.run(d.coverType, { bold: true, size: fs(38), color: k.accent, characterSpacing: px(4) }), { alignment: C });
        const ruleIndent = Math.round((width - px(64)) / 2);
        f.p(k.run('', { size: 2 }), {
            alignment: C,
            spacing: { line: 40, lineRule: D.LineRuleType.EXACT },
            border: { bottom: { ...k.line(4, k.accent), space: 1 } },
            indent: { left: ruleIndent, right: ruleIndent }
        });
        if (d.title) {
            f.gap(18);
            f.p(k.run(d.title, { size: fs(17), color: '444444' }), {
                alignment: C, indent: { left: Math.round(width * 0.075), right: Math.round(width * 0.075) },
                spacing: { line: 300 }
            });
        }
        f.gap(gap);

        // Course facts: tinted cells in a two-column grid.
        const gutter = px(12);
        const colW = Math.round((width - gutter) / 2);
        const fact = (label, value) => k.cell([
            k.para(k.run(label, { bold: true, allCaps: true, size: fs(10.5), color: k.accent, characterSpacing: px(1.4) })),
            k.para(k.run(value, { bold: true, size: fs(16), color: '1D2129' }), { spacing: { before: px(5) } })
        ], { width: colW, shading: k.shade(d.accent.tint), margins: k.margins(12, 16) });
        const gapCell = () => k.cell([], { width: width - 2 * colW });
        const factRowsEls = [k.row([fact('Course Code', d.courseCode), gapCell(), fact('Course Title', d.courseTitle)])];
        if (d.experimentNo || d.performanceDate) {
            factRowsEls.push(k.row([k.cell([], { width: colW }), gapCell(), k.cell([], { width: colW })], {
                height: { value: gutter, rule: D.HeightRule.EXACT }
            }));
            factRowsEls.push(k.row([
                d.experimentNo ? fact('Experiment No.', d.experimentNo) : k.cell([], { width: colW }),
                gapCell(),
                d.performanceDate ? fact('Date of Performance', d.performanceDate) : k.cell([], { width: colW })
            ]));
        }
        f.block(k.table(factRowsEls, [colW, width - 2 * colW, colW]));
        f.gap(gap);

        // People cards with an accent edge.
        const pGutter = px(16);
        const cardW = Math.round((width - pGutter) / 2);
        const lineRun = (text, color = '3A3F47', size = 13.5) => k.para(k.run(text, { size: fs(size), color }), { spacing: { line: 300 } });
        const card = (label, children) => k.cell([
            k.para(k.run(label, { bold: true, allCaps: true, size: fs(10.5), color: k.accent, characterSpacing: px(1.4) }), { spacing: { after: px(5) } }),
            ...children
        ], {
            width: cardW,
            shading: k.shade('F7F8FA'),
            margins: k.margins(14, 18),
            borders: { left: k.line(4, k.accent), top: k.NONE, bottom: k.NONE, right: k.NONE }
        });
        const name = text => k.para(k.run(text, { bold: true, size: fs(17), color: '1D2129' }), { spacing: { after: px(4) } });
        const muted = text => k.para(k.run(text, { size: fs(12), color: '7A808A' }), { spacing: { before: px(4) } });
        const students = d.isGroup
            ? d.students.map(s => lineRun(s.id ? `${s.name} (${s.id})` : s.name))
            : [name(d.students[0]?.name || ''), lineRun(`Student ID: ${d.students[0]?.id || ''}`)];
        f.block(k.table([k.row([
            card('Submitted To', [name(d.teacher.name), lineRun(d.teacher.designation), lineRun(`Department of ${d.teacher.department}`), muted(d.university)]),
            k.cell([], { width: width - 2 * cardW }),
            card(`Submitted By${d.isGroup ? ' (Group)' : ''}`, [...students, lineRun(`Section: ${d.section}`), muted(d.university)])
        ])], [cardW, width - 2 * cardW, cardW]));

        const footer = [k.table([k.row([k.cell([
            k.para(k.run(`Date of Submission: ${d.submissionDate}`, { bold: true, size: fs(14), color: 'FFFFFF', characterSpacing: px(0.5) }), { alignment: C })
        ], { width, shading: k.shade(d.accent.base), margins: k.margins(11, 11) })])], [width])];

        return {
            font: 'Calibri', color: '2B2F36', size: fs(16),
            margin: { top: mm(12), right: side, bottom: mm(30), left: side, footer: mm(12) },
            children: f.end(),
            footer
        };
    };

    builders.minimal = (d, images, k) => {
        const { D } = k;
        const L = D.AlignmentType.LEFT;
        const side = mm(24);
        const width = A4.width - 2 * side;
        const widthPx = width / 15;
        const sans = 'Calibri';
        const f = k.flow();

        k.logos(f, images, { scale: 0.5, align: L });
        f.gap(14);
        if (d.showUniversity) {
            f.p(k.run(d.university, { font: sans, bold: true, allCaps: true, size: fs(11), color: '666666', characterSpacing: px(2.4) }));
            f.gap(6);
        }
        f.p(k.run(departmentLine(d), { size: fs(16), color: '333333' }));

        // Two flexible gaps (above the headline block and above the details) share the free space.
        const headline = d.title || d.courseTitle;
        const course = [d.courseCode, d.title ? d.courseTitle : ''].filter(Boolean).join(' · ');
        const lab = [d.experimentNo ? `Experiment No. ${d.experimentNo}` : '', d.performanceDate ? `Performed on ${d.performanceDate}` : '']
            .filter(Boolean).join(' · ');
        const logoH = images.length ? Math.max(...images.map(i => i.box.h)) * 0.5 : 0;
        const headH = logoH + 14 + (d.showUniversity ? 20 : 0) + 25;
        const mainH = 12 + 20 + 12 + estimateLines(headline, 34, widthPx - 30) * 44 + 14 + (course ? 26 : 0) + (lab ? 26 : 0) + 12;
        const studentRows = studentLineCount(d, 14.5, widthPx / 2 - 15);
        const detailsH = 23 + 22 + 30 + Math.max(3, studentRows) * 28;
        const available = (297 - 24 - 32) * 3.7795; // the date sits in the footer
        const flexGap = Math.max(16, 0.85 * (available - headH - mainH - detailsH) / 2);

        // Headline block with an accent bar on its left (one continuous paragraph border).
        const bar = { left: { ...k.line(4, k.accent), space: 19 } };
        const barred = { border: bar, indent: { left: px(30) } };
        f.gap(flexGap);
        f.p(k.run(d.coverType, { font: sans, bold: true, allCaps: true, size: fs(13), color: k.accent, characterSpacing: px(3) }), barred);
        f.gap(12);
        f.p(k.run(headline, { bold: true, size: fs(34), color: '111111' }), barred);
        f.gap(14);
        if (course) {
            f.p(k.run(course, { size: fs(16), color: '555555' }), barred);
            f.gap(4);
        }
        if (lab) f.p(k.run(lab, { size: fs(16), color: '555555' }), barred);
        f.gap(flexGap);

        // Details: two columns under a thin rule.
        const gutter = px(30);
        const colW = Math.round((width - gutter) / 2);
        const label = text => k.para(k.run(text, { font: sans, bold: true, allCaps: true, size: fs(10.5), color: k.accent, characterSpacing: px(2) }), { spacing: { after: px(8) } });
        const name = text => k.para(k.run(text, { bold: true, size: fs(18), color: '111111' }), { spacing: { after: px(4) } });
        const lineP = text => k.para(k.run(text, { size: fs(14.5), color: '444444' }), { spacing: { line: 384 } });
        const column = children => k.cell(children, { width: colW, margins: { top: px(22), bottom: 0, left: 0, right: 0 } });
        const students = d.isGroup
            ? d.students.map(s => lineP(s.id ? `${s.name} (${s.id})` : s.name))
            : [name(d.students[0]?.name || ''), lineP(`ID: ${d.students[0]?.id || ''}`)];
        f.block(k.table([k.row([
            column([label('Submitted to'), name(d.teacher.name), lineP(d.teacher.designation), lineP(`Department of ${d.teacher.department}`)]),
            k.cell([], { width: width - 2 * colW }),
            column([label('Submitted by'), ...students, lineP(`Section: ${d.section}`)])
        ])], [colW, width - 2 * colW, colW], {
            borders: { ...k.NO_BORDERS, top: k.line(1, 'D9D9D9') }
        }));

        // Date pinned to the bottom of the page.
        const footer = [k.para([
            k.run('Date of Submission', { font: sans, bold: true, allCaps: true, size: fs(10.5), color: k.accent, characterSpacing: px(2) }),
            k.run(`   ${d.submissionDate}`, { size: fs(14.5), color: '444444' })
        ])];

        return {
            font: 'Georgia', color: '222222', size: fs(16),
            margin: { top: mm(24), right: side, bottom: mm(32), left: side, footer: mm(20) },
            children: f.end(),
            footer
        };
    };

    builders.lab = (d, images, k) => {
        const { D } = k;
        const C = D.AlignmentType.CENTER;
        const side = mm(18);
        const width = A4.width - 2 * side;
        const f = k.flow();

        k.logos(f, images, { scale: 0.66 });
        f.gap(6 + 6);
        if (d.showUniversity) {
            f.p(k.run(d.university, { bold: true, size: fs(22), color: '111111' }), { alignment: C });
            f.gap(6);
        }
        f.p(k.run(departmentLine(d), { bold: true, size: fs(17) }), { alignment: C });
        f.gap(18);

        // Cover type in a solid accent box, centred.
        const typeText = d.coverType || 'LAB REPORT';
        const boxW = Math.min(width, px(typeText.length * (20 * 0.72 + 3) + 68));
        f.block(k.table([k.row([k.cell([
            k.para(k.run(typeText, { bold: true, size: fs(20), color: 'FFFFFF', characterSpacing: px(3) }), { alignment: C })
        ], { width: boxW, shading: k.shade(d.accent.base), margins: k.margins(8, 10) })])], [boxW], { alignment: C }));
        f.gap(16);

        const border = k.line(1, '333333');
        const borders = { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border };
        const labelW = Math.round(width * 0.34);
        const info = [
            ['Course Code', d.courseCode],
            ['Course Title', d.courseTitle],
            ['Experiment No.', d.experimentNo],
            ['Experiment Name', d.title],
            ['Date of Performance', d.performanceDate],
            ['Date of Submission', d.submissionDate]
        ].map(([label, value]) => k.row([
            k.cell([k.para(k.run(label, { bold: true, size: fs(15.5), color: '1D1D1D' }))], { width: labelW, shading: k.shade(d.accent.tint), margins: k.margins(7, 12) }),
            k.cell([k.para(k.run(value, { size: fs(15.5) }))], { width: width - labelW, margins: k.margins(7, 12) })
        ]));
        f.block(k.table(info, [labelW, width - labelW], { borders }));
        f.gap(18);

        const half = Math.round(width / 2);
        const header = (text, w, sizePx) => k.cell([k.para(k.run(text, { bold: true, size: fs(sizePx), color: k.accent }), { alignment: C })], {
            width: w, shading: k.shade(d.accent.tint), margins: k.margins(8, 8)
        });
        const body = lines => k.cell(k.cellLines(lines, { sizePx: 15.5, gapPx: 4 }), { width: half, margins: k.margins(10, 12) });
        f.block(k.table([
            k.row([header('Submitted To', half, 17), header('Submitted By', width - half, 17)]),
            k.row([body(teacherLines(d)), body(studentLines(d, k, 15.5))])
        ], [half, width - half], { borders }));

        // Marks box, pinned to the bottom of the page.
        const third = Math.round(width / 3);
        const widths = [third, third, width - 2 * third];
        const footer = [k.table([
            k.row(['Marks Obtained', 'Remarks', "Teacher's Signature"].map((t, i) => header(t, widths[i], 14))),
            k.row(widths.map(w => k.cell([], { width: w })), { height: { value: mm(24), rule: D.HeightRule.ATLEAST } })
        ], widths, { borders })];

        return {
            font: 'Times New Roman', color: '222222', size: fs(16),
            margin: { top: mm(16), right: side, bottom: mm(50), left: side, footer: mm(15) },
            children: f.end(),
            footer
        };
    };

    // ---- Shared by the newer templates -----------------------------------------

    function labLine(d) {
        return [d.experimentNo ? `Experiment No. ${d.experimentNo}` : '', d.performanceDate ? `Performed on ${d.performanceDate}` : '']
            .filter(Boolean).join(' · ');
    }

    // Name + ID (or the group list), then section, as stacked paragraphs.
    function personBlocks(d, k, o) {
        const p = (text, opts) => k.para(k.run(text, opts.run), { alignment: o.align, spacing: opts.spacing || {} });
        const name = text => p(text, { run: { bold: true, size: fs(o.nameSize), color: o.nameColor }, spacing: { after: px(2) } });
        const line = text => p(text, { run: { size: fs(o.lineSize), color: o.lineColor }, spacing: { line: o.lineSpacing || 300 } });
        const teacher = [name(d.teacher.name), line(d.teacher.designation), line(`Department of ${d.teacher.department}`)];
        const students = d.isGroup
            ? d.students.map(s => line(s.id ? `${s.name} (${s.id})` : s.name))
            : [name(d.students[0]?.name || ''), line(`Student ID: ${d.students[0]?.id || ''}`)];
        students.push(line(`Section: ${d.section}`));
        return { teacher, students };
    }

    // How many lines the student block takes in a column (for spacing estimates).
    function studentLineCount(d, fontPx = 15, columnPx = 300) {
        if (!d.isGroup) return 3;
        return d.students.reduce((n, s) => n + estimateLines(s.id ? `${s.name} (${s.id})` : s.name, fontPx, columnPx), 0) + 1;
    }

    builders.sidebar = (d, images, k) => {
        const { D } = k;
        const L = D.AlignmentType.LEFT;
        const C = D.AlignmentType.CENTER;
        const edge = mm(12);
        const width = A4.width - 2 * edge;
        const sideW = mm(60);
        const mainW = width - sideW;
        const soft = 'DDE3EA';
        const label = (text, color) => k.para(k.run(text, { bold: true, allCaps: true, size: fs(11), color, characterSpacing: px(2.4) }));

        // Logo on a white box at the top of the side column.
        const innerPx = sideW / 15 - 36 - 20;
        const maxW = Math.max(1, ...images.map(i => i.box.w));
        const maxH = Math.max(1, ...images.map(i => i.box.h));
        const sideTop = [];
        if (images.length) {
            const { runs } = k.logoRuns(images, Math.min(0.6, innerPx / maxW, 150 / maxH));
            sideTop.push(k.table([k.row([k.cell([k.para(runs, { alignment: C })], {
                width: sideW - px(36), shading: k.shade('FFFFFF'), margins: k.margins(10, 10)
            })])], [sideW - px(36)]));
        }
        if (d.showUniversity) {
            sideTop.push(k.para(k.run(d.university, { bold: true, allCaps: true, size: fs(15), color: 'FFFFFF', characterSpacing: px(1) }), {
                spacing: { before: px(22), line: 324 }
            }));
        }
        sideTop.push(k.para(k.run(departmentLine(d), { size: fs(13.5), color: soft }), { spacing: { before: px(12), line: 348 } }));

        const headline = d.title || d.courseTitle;
        const course = text => k.para(k.run(text, { size: fs(15), color: '555555' }), { spacing: { line: 384 } });
        const mainTop = [
            k.para(k.run(d.coverType, { bold: true, allCaps: true, size: fs(13), color: k.accent, characterSpacing: px(3) })),
            k.para(k.run(headline, { bold: true, size: fs(32), color: '111111' }), { spacing: { before: px(12), after: px(16), line: 288 } }),
            course(`Course Code: ${d.courseCode}`)
        ];
        if (d.title) mainTop.push(course(`Course Title: ${d.courseTitle}`));
        if (labLine(d)) mainTop.push(course(labLine(d)));

        const people = personBlocks(d, k, { align: L, nameSize: 17, nameColor: '111111', lineSize: 14, lineColor: '444444', lineSpacing: 372 });
        const blockLabel = text => k.para(k.run(text, { bold: true, allCaps: true, size: fs(11), color: k.accent, characterSpacing: px(2.4) }), {
            spacing: { before: px(14), after: px(6) },
            border: { top: { ...k.line(1, 'DDE1E6'), space: 10 } }
        });
        const mainBottom = [
            blockLabel('Submitted To'), ...people.teacher,
            blockLabel(`Submitted By${d.isGroup ? ' (Group)' : ''}`), ...people.students
        ];

        const sideCell = (children, valign) => k.cell(children, {
            width: sideW, shading: k.shade(d.accent.base), margins: k.margins(16, 18), verticalAlign: valign
        });
        const mainCell = (children, valign) => k.cell(children, {
            width: mainW, margins: { top: px(4), bottom: px(4), left: mm(12), right: 0 }, verticalAlign: valign
        });
        const table = k.table([
            k.row([sideCell(sideTop, D.VerticalAlignTable.TOP), mainCell(mainTop, D.VerticalAlignTable.CENTER)],
                { height: { value: mm(163), rule: D.HeightRule.EXACT } }),
            k.row([sideCell([label('Date of Submission', soft),
                k.para(k.run(d.submissionDate, { bold: true, size: fs(18), color: 'FFFFFF' }), { spacing: { before: px(4) } })
            ], D.VerticalAlignTable.BOTTOM), mainCell(mainBottom, D.VerticalAlignTable.BOTTOM)],
                { height: { value: mm(107), rule: D.HeightRule.EXACT } })
        ], [sideW, mainW]);

        return {
            font: 'Calibri', color: '2B2F36', size: fs(16),
            margin: { top: edge, right: edge, bottom: edge, left: edge },
            children: [table, k.spacer(1)]
        };
    };

    builders.academic = (d, images, k) => {
        const { D } = k;
        const C = D.AlignmentType.CENTER;
        const side = mm(22);
        const width = A4.width - 2 * side;
        const widthPx = width / 15;
        const f = k.flow();

        const course = [d.courseCode, d.courseTitle].filter(Boolean).join(': ');
        const purpose = 'Submitted in partial fulfilment of the requirements of the course';
        const lab = labLine(d);

        // Spread the four blocks like the preview (the footer holds the bottom block).
        const titleLines = d.title ? estimateLines(`“${d.title}”`, 24, widthPx) : 0;
        const topH = 32 + (d.title ? 10 + 20 + 10 + titleLines * 32 : 0);
        const purposeH = estimateLines(purpose, 16, widthPx * 0.8) * 24 + 6 + 24 + (lab ? 24 : 0);
        const logoH = images.length ? Math.max(...images.map(i => i.box.h)) * 0.7 : 0;
        const peopleH = 26 + Math.max(4, studentLineCount(d, 15, widthPx / 2 - 15)) * 28;
        const available = (297 - 22 - 45) * 3.7795;
        const blocks = [topH, purposeH, logoH, peopleH].filter(Boolean);
        const gap = Math.max(14, 0.85 * (available - blocks.reduce((a, b) => a + b, 0)) / blocks.length);

        f.p(k.run(d.coverType, { bold: true, size: fs(26), color: k.accent, characterSpacing: px(2) }), { alignment: C });
        if (d.title) {
            f.gap(10);
            f.p(k.run('on', { italics: true, size: fs(16) }), { alignment: C });
            f.gap(10);
            f.p(k.run(`“${d.title}”`, { bold: true, size: fs(24), color: '111111' }), { alignment: C, spacing: { line: 312 } });
        }
        f.gap(gap);
        f.p(k.run(purpose, { italics: true, size: fs(16) }), { alignment: C, indent: { left: Math.round(width * 0.1), right: Math.round(width * 0.1) }, spacing: { line: 360 } });
        f.gap(6);
        f.p(k.run(course, { bold: true, size: fs(18) }), { alignment: C });
        if (lab) {
            f.gap(4);
            f.p(k.run(lab, { size: fs(15) }), { alignment: C });
        }
        if (images.length) {
            f.gap(gap);
            k.logos(f, images, { scale: 0.7 });
        }
        f.gap(gap);

        const people = personBlocks(d, k, { align: C, nameSize: 17, nameColor: '222222', lineSize: 15, lineColor: '222222', lineSpacing: 360 });
        const label = text => k.para(k.run(text, { bold: true, underline: {}, size: fs(15), color: k.accent }), { alignment: C, spacing: { after: px(8) } });
        const gutter = px(30);
        const colW = Math.round((width - gutter) / 2);
        f.block(k.table([k.row([
            k.cell([label('Submitted By'), ...people.students], { width: colW }),
            k.cell([], { width: width - 2 * colW }),
            k.cell([label('Submitted To'), ...people.teacher], { width: colW })
        ])], [colW, width - 2 * colW, colW]));

        const footer = [
            k.para(k.run(departmentLine(d), { bold: true, size: fs(17) }), { alignment: C }),
            ...(d.showUniversity ? [k.para(k.run(d.university, { bold: true, size: fs(19), color: '111111' }), { alignment: C, spacing: { before: px(4) } })] : []),
            k.para(k.run(`Date of Submission: ${d.submissionDate}`, { size: fs(15) }), { alignment: C, spacing: { before: px(10) } })
        ];

        return {
            font: 'Times New Roman', color: '222222', size: fs(16),
            margin: { top: mm(22), right: side, bottom: mm(45), left: side, footer: mm(18) },
            children: f.end(),
            footer
        };
    };

    builders.bold = (d, images, k) => {
        const { D } = k;
        const L = D.AlignmentType.LEFT;
        const R = D.AlignmentType.RIGHT;
        const side = mm(18);
        const width = A4.width - 2 * side;
        const widthPx = width / 15;
        const f = k.flow();

        // Header: university and department on the left, logo on the right, accent rule below.
        const headText = [];
        if (d.showUniversity) {
            headText.push(k.para(k.run(d.university, { bold: true, allCaps: true, size: fs(12), color: '555555', characterSpacing: px(2) })));
        }
        headText.push(k.para(k.run(departmentLine(d), { bold: true, size: fs(17), color: '111111' }), { spacing: { before: d.showUniversity ? px(6) : 0 } }));
        const logoW = Math.round(width * 0.35);
        const logo = images.length ? k.logoRuns(images, 0.36) : null;
        f.block(k.table([k.row([
            k.cell(headText, { width: width - logoW, verticalAlign: D.VerticalAlignTable.CENTER, margins: { top: 0, left: 0, right: 0, bottom: px(16) } }),
            k.cell(logo ? [k.para(logo.runs, { alignment: R })] : [], { width: logoW, verticalAlign: D.VerticalAlignTable.CENTER, margins: { top: 0, left: 0, right: 0, bottom: px(16) } })
        ])], [width - logoW, logoW], { borders: { ...k.NO_BORDERS, bottom: k.line(3, k.accent) } }));

        // The colour panel goes in the footer; size the bottom margin to fit it.
        const panelLines = Math.max(3, studentLineCount(d, 14, (width / 15 - 80) / 2));
        const panelH = 24 + 18 + 24 + 26 + panelLines * 24 + 16 + 12 + 20;
        const bottomMargin = mm(16) + px(panelH) + mm(4);

        // Centre the hero block between the header and the panel.
        const headH = Math.max(logo ? logo.height : 0, d.showUniversity ? 50 : 26) + 19;
        const titleLines = d.title ? estimateLines(d.title, 22, widthPx * 0.92) : 0;
        const heroH = 84 + 10 + 30 + 22 + 28 + (d.title ? 22 + titleLines * 31 : 0) + (labLine(d) ? 10 + 20 : 0);
        const available = 1123 - 68 - bottomMargin / 15 - headH;
        f.gap(Math.max(20, (available - heroH) / 2));

        f.p(k.run(d.courseCode, { bold: true, size: fs(76), color: k.accent }), { alignment: L });
        f.gap(10);
        f.p(k.run(d.courseTitle, { size: fs(24), color: '333333' }));
        f.gap(22);
        f.p(k.run(`  ${d.coverType}  `, { bold: true, size: fs(14), color: 'FFFFFF', characterSpacing: px(3), shading: k.shade(d.accent.base) }));
        if (d.title) {
            f.gap(22);
            f.p(k.run(d.title, { size: fs(22), color: '222222' }), { indent: { right: Math.round(width * 0.08) }, spacing: { line: 336 } });
        }
        if (labLine(d)) {
            f.gap(10);
            f.p(k.run(labLine(d), { size: fs(15), color: '555555' }));
        }

        const people = personBlocks(d, k, { align: L, nameSize: 18, nameColor: 'FFFFFF', lineSize: 14, lineColor: 'F2F4F7', lineSpacing: 372 });
        const label = text => k.para(k.run(text, { bold: true, allCaps: true, size: fs(11), color: d.accent.soft, characterSpacing: px(2) }), { spacing: { after: px(8) } });
        const innerW = width - 2 * px(28);
        const gutter = px(24);
        const colW = Math.round((innerW - gutter) / 2);
        const columns = k.table([k.row([
            k.cell([label('Submitted To'), ...people.teacher], { width: colW }),
            k.cell([], { width: innerW - 2 * colW }),
            k.cell([label(`Submitted By${d.isGroup ? ' (Group)' : ''}`), ...people.students], { width: colW })
        ])], [colW, innerW - 2 * colW, colW]);
        const date = k.para(k.run(`Date of Submission: ${d.submissionDate}`, { bold: true, size: fs(14), color: 'FFFFFF' }), {
            spacing: { before: px(16) },
            border: { top: { ...k.line(1, d.accent.soft), space: 8 } }
        });
        const footer = [k.table([k.row([k.cell([columns, date], {
            width, shading: k.shade(d.accent.base), margins: { top: px(24), bottom: px(18), left: px(28), right: px(28) }
        })])], [width])];

        return {
            font: 'Calibri', color: '222222', size: fs(16),
            margin: { top: mm(18), right: side, bottom: bottomMargin, left: side, footer: mm(16) },
            children: f.items,
            footer
        };
    };

    builders.elegant = (d, images, k) => {
        const { D } = k;
        const C = D.AlignmentType.CENTER;
        const side = mm(24);
        const width = A4.width - 2 * side;
        const widthPx = width / 15;
        const f = k.flow();

        const course = [d.courseCode, d.courseTitle].filter(Boolean).join(' — ');
        const lab = labLine(d);
        const ornament = () => f.p(k.run('—————————   ◆   —————————', { size: fs(12), color: k.accent }), { alignment: C });

        // Four blocks spread down the page: header, centre, people, date.
        const logoH = images.length ? Math.max(...images.map(i => i.box.h)) * 0.72 + 10 : 0;
        const headH = logoH + (d.showUniversity ? 18 : 0) + 6 + 21;
        const titleLines = d.title ? estimateLines(d.title, 21, widthPx * 0.88) : 0;
        const centreH = 16 + 20 + 30 + (d.title ? 14 + titleLines * 33 : 0) + 12 + 21 + (lab ? 12 + 21 : 0) + 20 + 16;
        const peopleH = 28 + Math.max(4, studentLineCount(d, 14.5, widthPx / 2 - 15)) * 28;
        const available = (297 - 22 - 32) * 3.7795; // the date sits in the footer
        const gap = Math.max(12, 0.85 * (available - headH - centreH - peopleH) / 3);

        k.logos(f, images, { scale: 0.72 });
        f.gap(10);
        if (d.showUniversity) {
            f.p(k.run(d.university, { allCaps: true, size: fs(13), color: '555555', characterSpacing: px(3) }), { alignment: C });
            f.gap(6);
        }
        f.p(k.run(departmentLine(d), { italics: true, size: fs(16) }), { alignment: C });
        f.gap(gap);

        ornament();
        f.gap(20);
        f.p(k.run(d.coverType, { allCaps: true, size: fs(24), color: k.accent, characterSpacing: px(6) }), { alignment: C });
        if (d.title) {
            f.gap(14);
            f.p(k.run(d.title, { italics: true, size: fs(21), color: '111111' }), {
                alignment: C, indent: { left: Math.round(width * 0.06), right: Math.round(width * 0.06) }, spacing: { line: 336 }
            });
        }
        f.gap(12);
        f.p(k.run(course, { size: fs(16) }), { alignment: C });
        if (lab) {
            f.gap(12);
            f.p(k.run(lab, { size: fs(16) }), { alignment: C });
        }
        f.gap(20);
        ornament();
        f.gap(gap);

        const people = personBlocks(d, k, { align: C, nameSize: 17, nameColor: '111111', lineSize: 14.5, lineColor: '2A2A2A', lineSpacing: 372 });
        const label = text => k.para(k.run(text, { italics: true, size: fs(15), color: k.accent }), { alignment: C, spacing: { after: px(8) } });
        const gutter = px(30);
        const colW = Math.round((width - gutter) / 2);
        f.block(k.table([k.row([
            k.cell([label('Presented to'), ...people.teacher], { width: colW }),
            k.cell([], { width: width - 2 * colW }),
            k.cell([label('Presented by'), ...people.students], { width: colW })
        ])], [colW, width - 2 * colW, colW]));

        const footer = [k.para(k.run(`Date of Submission: ${d.submissionDate}`, { size: fs(15) }), { alignment: C })];
        const frame = { style: D.BorderStyle.SINGLE, size: 6, color: k.accent, space: 31 };
        return {
            font: 'Georgia', color: '2A2A2A', size: fs(16),
            margin: { top: mm(22), right: side, bottom: mm(32), left: side, footer: mm(20) },
            footer,
            borders: {
                pageBorders: { display: D.PageBorderDisplay.FIRST_PAGE, offsetFrom: D.PageBorderOffsetFrom.PAGE },
                pageBorderTop: frame, pageBorderLeft: frame, pageBorderBottom: frame, pageBorderRight: frame
            },
            children: f.end()
        };
    };

    // ---- Document -------------------------------------------------------------

    function buildDocument(D, templateId, data, images) {
        const build = builders[templateId] || builders.classic;
        const k = createKit(D, data.accent.base);
        const layout = build(data, images, k);

        const section = {
            properties: {
                titlePage: Boolean(layout.footer),
                page: {
                    size: { width: A4.width, height: A4.height },
                    margin: { header: mm(10), footer: mm(10), ...layout.margin },
                    ...(layout.borders ? { borders: layout.borders } : {})
                }
            },
            children: layout.children
        };
        if (layout.footer) {
            section.footers = {
                first: new D.Footer({ children: layout.footer }),
                default: new D.Footer({ children: [new D.Paragraph({ children: [] })] })
            };
        }

        const title = [data.coverType, data.courseCode].filter(Boolean).join(' - ') || 'Cover Page';
        return new D.Document({
            creator: 'NUBTK Cover Page Generator',
            title,
            description: 'Cover page generated by the NUBTK Cover Page Generator',
            styles: {
                default: {
                    document: {
                        run: { font: layout.font, size: layout.size, color: layout.color },
                        paragraph: { spacing: { before: 0, after: 0 } }
                    }
                }
            },
            sections: [section]
        });
    }

    async function generateBlob(data, templateId) {
        const D = await loadLibrary();
        const images = await loadLogoImages(data.logos);
        return D.Packer.toBlob(buildDocument(D, templateId, data, images));
    }

    global.CoverDocx = { loadLibrary, generateBlob, buildDocument, sniffImage, builders };
})(typeof window !== 'undefined' ? window : globalThis);
