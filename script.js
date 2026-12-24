// Global data storage for courses and faculty
// Data is loaded via script tags in index.html (courses.js and faculty.js)

// Student data persistence functions
function saveStudentData() {
    const studentData = {
        studentName: document.getElementById('studentName').value,
        studentId: document.getElementById('studentId').value,
        section: document.getElementById('section').value
    };

    try {
        localStorage.setItem('nubtk_student_data', JSON.stringify(studentData));
        console.log('Student data saved to localStorage');
    } catch (error) {
        console.error('Error saving student data:', error);
    }
}

function loadStudentData() {
    try {
        const savedData = localStorage.getItem('nubtk_student_data');
        if (savedData) {
            const studentData = JSON.parse(savedData);

            // Auto-fill the fields if they exist
            if (studentData.studentName) {
                document.getElementById('studentName').value = studentData.studentName;
            }
            if (studentData.studentId) {
                document.getElementById('studentId').value = studentData.studentId;
            }
            if (studentData.section) {
                document.getElementById('section').value = studentData.section;
            }

            // Trigger input events to update the preview
            document.getElementById('studentName').dispatchEvent(new Event('input'));
            document.getElementById('studentId').dispatchEvent(new Event('input'));
            document.getElementById('section').dispatchEvent(new Event('input'));

            console.log('Student data loaded from localStorage');
        }
    } catch (error) {
        console.error('Error loading student data:', error);
    }
}

// Course code and title fill each other in. The lock stops the two listeners
// from re-triggering each other forever (each fill dispatches an input event).
let isCourseAutofilling = false;

// Auto-fill course title based on course code
function setupCourseCodeAutofill() {
    const courseCodeInput = document.getElementById('courseCode');
    const courseTitleInput = document.getElementById('courseTitle');

    console.log('Setting up course code autofill. coursesData:', coursesData ? 'loaded' : 'undefined');

    courseCodeInput.addEventListener('input', () => {
        if (isCourseAutofilling) return;
        const courseCode = courseCodeInput.value.trim().toUpperCase();
        console.log('Course code input:', courseCode);

        if (courseCode && coursesData && Array.isArray(coursesData)) {
            // Search across all departments
            let foundCourse = null;

            for (const dept of coursesData) {
                if (dept.courses && Array.isArray(dept.courses)) {
                    const course = dept.courses.find(c => c.code.toUpperCase() === courseCode);
                    if (course) {
                        foundCourse = course;
                        break;
                    }
                }
            }

            console.log('Found course:', foundCourse);
            if (foundCourse) {
                isCourseAutofilling = true;
                courseTitleInput.value = foundCourse.title;
                courseTitleInput.dispatchEvent(new Event('input'));
                isCourseAutofilling = false;
            }
        }
    });
}

// Auto-fill course code based on course title
function setupCourseTitleAutofill() {
    const courseCodeInput = document.getElementById('courseCode');
    const courseTitleInput = document.getElementById('courseTitle');

    console.log('Setting up course title autofill. coursesData:', coursesData ? 'loaded' : 'undefined');

    courseTitleInput.addEventListener('input', () => {
        if (isCourseAutofilling) return;
        const courseTitle = courseTitleInput.value.trim();
        console.log('Course title input:', courseTitle);

        if (courseTitle && coursesData && Array.isArray(coursesData)) {
            // Search across all departments
            let foundCourse = null;

            for (const dept of coursesData) {
                if (dept.courses && Array.isArray(dept.courses)) {
                    const course = dept.courses.find(c => c.title.toLowerCase() === courseTitle.toLowerCase());
                    if (course) {
                        foundCourse = course;
                        break;
                    }
                }
            }

            console.log('Found course by title:', foundCourse);
            if (foundCourse) {
                isCourseAutofilling = true;
                courseCodeInput.value = foundCourse.code;
                courseCodeInput.dispatchEvent(new Event('input'));
                isCourseAutofilling = false;
            }
        }
    });
}

// Store the last selected datalist option text for teacher
let lastTeacherDatalistText = null;

// Auto-fill teacher designation and department based on teacher name
function setupTeacherNameAutofill() {
    const teacherNameInput = document.getElementById('teacherName');
    const teacherDesignationInput = document.getElementById('teacherDesignation');
    const teacherDepartmentSelect = document.getElementById('teacherDepartment');
    const teacherNameList = document.getElementById('teacherNameList');

    console.log('Setting up teacher name autofill. facultyData:', facultyData ? 'loaded' : 'undefined');

    // Listen for when user selects from the datalist
    // The 'change' event fires when the input loses focus after a value change
    teacherNameInput.addEventListener('change', () => {
        const teacherName = teacherNameInput.value.trim();
        console.log('Teacher name changed:', teacherName);

        if (teacherName && facultyData && Array.isArray(facultyData)) {
            performTeacherAutofill(teacherName, lastTeacherDatalistText);
        }
    });

    // Also listen on input for immediate feedback
    teacherNameInput.addEventListener('input', () => {
        const teacherName = teacherNameInput.value.trim();
        console.log('Teacher name input:', teacherName);

        // Check if this matches a datalist option
        if (teacherNameList && teacherName) {
            const matchingOptions = Array.from(teacherNameList.options).filter(
                opt => opt.value === teacherName
            );

            // If there's exactly one match, store its text
            if (matchingOptions.length === 1) {
                lastTeacherDatalistText = matchingOptions[0].textContent;
                console.log('Stored single match option text:', lastTeacherDatalistText);
            } else if (matchingOptions.length > 1) {
                console.log('Multiple matches found, will use last selected option text');
                // Keep the previously stored text for now
            }
        }

        if (teacherName && facultyData && Array.isArray(facultyData)) {
            performTeacherAutofill(teacherName, lastTeacherDatalistText);
        }
    });

    // Add click listener on datalist to capture which option was clicked
    if (teacherNameList) {
        // When user interacts with input, track the current datalist options
        teacherNameInput.addEventListener('click', () => {
            // Set up a temporary listener to catch the selection
            const captureSelection = () => {
                setTimeout(() => {
                    const value = teacherNameInput.value.trim();
                    if (value && teacherNameList) {
                        const matchingOptions = Array.from(teacherNameList.options).filter(
                            opt => opt.value === value
                        );
                        if (matchingOptions.length > 0) {
                            // Try to find which one was likely selected based on visual position
                            // For now, just store the first match's text
                            lastTeacherDatalistText = matchingOptions[0].textContent;
                            console.log('Captured selection text:', lastTeacherDatalistText);
                        }
                    }
                }, 100);
            };
            teacherNameInput.addEventListener('blur', captureSelection, { once: true });
        });
    }
}

function performTeacherAutofill(teacherName, datalistText) {
    const teacherDesignationInput = document.getElementById('teacherDesignation');
    const teacherDepartmentSelect = document.getElementById('teacherDepartment');

    let foundFaculty = null;
    let foundDepartment = null;
    let selectedDepartmentName = null;

    // If we have datalist text, extract department from it
    if (datalistText) {
        const match = datalistText.match(/\(([^)]+)\)$/);
        if (match) {
            selectedDepartmentName = match[1];
            console.log('Extracted department from datalist:', selectedDepartmentName);
        }
    }

    // Search for the teacher in the appropriate department
    for (const dept of facultyData) {
        // If we have a specific department from datalist, only match that department
        if (selectedDepartmentName && dept.department !== selectedDepartmentName) {
            continue;
        }

        const faculty = dept.faculty.find(f => f.name === teacherName);
        if (faculty) {
            foundFaculty = faculty;
            foundDepartment = dept;
            break;
        }
    }

    console.log('Found faculty:', foundFaculty, 'in department:', foundDepartment?.department);

    if (foundFaculty && foundDepartment) {
        // Auto-fill designation only if it exists
        if (foundFaculty.designation) {
            teacherDesignationInput.value = foundFaculty.designation;
            teacherDesignationInput.dispatchEvent(new Event('input'));
            console.log('Auto-filled designation:', foundFaculty.designation);
        } else {
            console.log('No designation found for this faculty member');
        }

        // Auto-fill department based on which department the teacher belongs to
        teacherDepartmentSelect.value = foundDepartment.departmentCode;
        teacherDepartmentSelect.dispatchEvent(new Event('change'));

        console.log('Auto-filled department:', foundDepartment.department);
    }
}

// Flag to prevent circular dependencies during autofill
let isAutoFilling = false;

// Auto-fill student ID based on student name
// DISABLED: Autofill only works for student ID, not for student name
function setupStudentNameAutofill() {
    // This function is intentionally disabled to prevent autofilling student ID when student name is entered
    // Datalist recommendations for student names will still work
    console.log('Student name autofill is disabled. Only datalist recommendations are available.');
}

// Auto-fill student name based on student ID
function setupStudentIdAutofill() {
    const studentNameInput = document.getElementById('studentName');
    const studentIdInput = document.getElementById('studentId');

    console.log('Setting up student ID autofill. studentsData:', studentsData ? 'loaded' : 'undefined');

    studentIdInput.addEventListener('input', () => {
        // Skip if we're currently auto-filling to prevent circular dependencies
        if (isAutoFilling) return;

        const studentId = studentIdInput.value.trim();
        console.log('Student ID input:', studentId);

        if (studentId && studentsData && studentsData.students && Array.isArray(studentsData.students)) {
            // Search for the student in the students array
            const foundStudent = studentsData.students.find(s => s.studentId === studentId);

            console.log('Found student:', foundStudent);

            if (foundStudent) {
                // Set flag to prevent circular dependency
                isAutoFilling = true;

                // Auto-fill student name
                studentNameInput.value = foundStudent.name;
                studentNameInput.dispatchEvent(new Event('input'));
                console.log('Auto-filled student name:', foundStudent.name);

                // Reset flag after a short delay
                setTimeout(() => {
                    isAutoFilling = false;
                }, 100);
            }
        }
    });
}

// Populate datalists with course codes, course titles, and teacher names for autocomplete
function populateDataLists() {
    // Populate course code datalist from all departments
    if (coursesData && Array.isArray(coursesData)) {
        const courseCodeList = document.getElementById('courseCodeList');
        if (courseCodeList) {
            courseCodeList.innerHTML = ''; // Clear existing options

            // Iterate through all departments and their courses
            coursesData.forEach(dept => {
                if (dept.courses && Array.isArray(dept.courses)) {
                    dept.courses.forEach(course => {
                        const option = document.createElement('option');
                        option.value = course.code;
                        option.textContent = `${course.code} - ${course.title} (${dept.department})`;
                        courseCodeList.appendChild(option);
                    });
                }
            });

            const totalCourses = coursesData.reduce((sum, dept) => {
                return sum + (dept.courses ? dept.courses.length : 0);
            }, 0);
            console.log('Populated course code datalist with', totalCourses, 'courses from', coursesData.length, 'departments');
        }

        // Populate course title datalist from all departments
        const courseTitleList = document.getElementById('courseTitleList');
        if (courseTitleList) {
            courseTitleList.innerHTML = ''; // Clear existing options

            // Iterate through all departments and their courses
            coursesData.forEach(dept => {
                if (dept.courses && Array.isArray(dept.courses)) {
                    dept.courses.forEach(course => {
                        const option = document.createElement('option');
                        option.value = course.title;
                        option.textContent = `${course.title} - ${course.code} (${dept.department})`;
                        courseTitleList.appendChild(option);
                    });
                }
            });

            console.log('Populated course title datalist with', coursesData.reduce((sum, dept) => sum + (dept.courses ? dept.courses.length : 0), 0), 'courses');
        }
    }

    // Populate teacher name datalist from all departments
    if (facultyData && Array.isArray(facultyData)) {
        const teacherNameList = document.getElementById('teacherNameList');
        if (teacherNameList) {
            teacherNameList.innerHTML = ''; // Clear existing options

            // Iterate through all departments and their faculty
            facultyData.forEach(dept => {
                dept.faculty.forEach(faculty => {
                    const option = document.createElement('option');
                    option.value = faculty.name;

                    // Build text content with optional designation
                    if (faculty.designation) {
                        option.textContent = `${faculty.name} - ${faculty.designation} (${dept.department})`;
                    } else {
                        option.textContent = `${faculty.name} (${dept.department})`;
                    }

                    teacherNameList.appendChild(option);
                });
            });

            const totalFaculty = facultyData.reduce((sum, dept) => sum + dept.faculty.length, 0);
            console.log('Populated teacher name datalist with', totalFaculty, 'faculty members from', facultyData.length, 'departments');
        }
    }

    // Populate student name and ID datalists
    if (studentsData && studentsData.students && Array.isArray(studentsData.students)) {
        const studentNameList = document.getElementById('studentNameList');
        const studentIdList = document.getElementById('studentIdList');

        if (studentNameList) {
            studentNameList.innerHTML = ''; // Clear existing options

            // Iterate through all students
            studentsData.students.forEach(student => {
                const option = document.createElement('option');
                option.value = student.name;
                option.textContent = `${student.name} - ${student.studentId} (${studentsData.department})`;
                studentNameList.appendChild(option);
            });

            console.log('Populated student name datalist with', studentsData.students.length, 'students from', studentsData.department);
        }

        if (studentIdList) {
            studentIdList.innerHTML = ''; // Clear existing options

            // Iterate through all students
            studentsData.students.forEach(student => {
                const option = document.createElement('option');
                option.value = student.studentId;
                option.textContent = `${student.studentId} - ${student.name} (${studentsData.department})`;
                studentIdList.appendChild(option);
            });

            console.log('Populated student ID datalist with', studentsData.students.length, 'student IDs from', studentsData.department);
        }
    }
}

// Filter datalists based on selected department
function filterDataListsByDepartment(selectedDepartmentCode) {
    console.log('Filtering datalists by department:', selectedDepartmentCode);

    // Filter course code datalist
    if (coursesData && Array.isArray(coursesData)) {
        const courseCodeList = document.getElementById('courseCodeList');
        if (courseCodeList) {
            courseCodeList.innerHTML = ''; // Clear existing options

            // Sort and filter departments
            const sortedDepts = [...coursesData].sort((a, b) =>
                a.department.localeCompare(b.department)
            );

            sortedDepts.forEach(dept => {
                // If a department is selected, only show courses from that department
                if (selectedDepartmentCode && dept.departmentCode !== selectedDepartmentCode) {
                    return; // Skip this department
                }

                if (dept.courses && Array.isArray(dept.courses)) {
                    dept.courses.forEach(course => {
                        const option = document.createElement('option');
                        option.value = course.code;
                        option.textContent = `${course.code} - ${course.title} (${dept.department})`;
                        courseCodeList.appendChild(option);
                    });
                }
            });

            const totalCourses = courseCodeList.querySelectorAll('option').length;
            console.log('Filtered course code datalist:', totalCourses, 'courses');
        }

        // Filter course title datalist
        const courseTitleList = document.getElementById('courseTitleList');
        if (courseTitleList) {
            courseTitleList.innerHTML = ''; // Clear existing options

            // Sort and filter departments
            const sortedDepts = [...coursesData].sort((a, b) =>
                a.department.localeCompare(b.department)
            );

            sortedDepts.forEach(dept => {
                // If a department is selected, only show courses from that department
                if (selectedDepartmentCode && dept.departmentCode !== selectedDepartmentCode) {
                    return; // Skip this department
                }

                if (dept.courses && Array.isArray(dept.courses)) {
                    dept.courses.forEach(course => {
                        const option = document.createElement('option');
                        option.value = course.title;
                        option.textContent = `${course.title} - ${course.code} (${dept.department})`;
                        courseTitleList.appendChild(option);
                    });
                }
            });

            const totalCourses = courseTitleList.querySelectorAll('option').length;
            console.log('Filtered course title datalist:', totalCourses, 'courses');
        }
    }

    // Filter teacher name datalist
    if (facultyData && Array.isArray(facultyData)) {
        const teacherNameList = document.getElementById('teacherNameList');
        if (teacherNameList) {
            teacherNameList.innerHTML = ''; // Clear existing options

            // Sort and filter departments
            const sortedDepts = [...facultyData].sort((a, b) =>
                a.department.localeCompare(b.department)
            );

            sortedDepts.forEach(dept => {
                // If a department is selected, only show faculty from that department
                if (selectedDepartmentCode && dept.departmentCode !== selectedDepartmentCode) {
                    return; // Skip this department
                }

                if (dept.faculty && Array.isArray(dept.faculty)) {
                    dept.faculty.forEach(faculty => {
                        const option = document.createElement('option');
                        option.value = faculty.name;

                        // Build text content with optional designation
                        if (faculty.designation) {
                            option.textContent = `${faculty.name} - ${faculty.designation} (${dept.department})`;
                        } else {
                            option.textContent = `${faculty.name} (${dept.department})`;
                        }

                        teacherNameList.appendChild(option);
                    });
                }
            });

            const totalFaculty = teacherNameList.querySelectorAll('option').length;
            console.log('Filtered teacher name datalist:', totalFaculty, 'faculty members');
        }
    }
}

// Setup department change listener to filter datalists
function setupDepartmentFilter() {
    const departmentSelect = document.getElementById('department');

    if (departmentSelect) {
        departmentSelect.addEventListener('change', () => {
            const selectedDepartment = departmentSelect.value;

            // Filter datalists based on selected department
            // If no department is selected (empty string), show all options
            filterDataListsByDepartment(selectedDepartment || null);
        });

        console.log('Department filter listener set up');
    }
}


// ===== Cover page data and rendering =====

const UNIVERSITY_NAME = 'Northern University of Business & Technology Khulna';

// These logos already contain the university name, so the heading is hidden.
const LOGOS_WITH_UNIVERSITY_NAME = [
    'image/Nubtklogo5xx.png', 'image/Nubtklogo6xx.png', 'image/Nubtklogo7xx.png', 'image/Nubtklogo8xx.png'
];

const DEPARTMENT_ABBREVIATIONS = {
    computer_science: 'CSE',
    civil_engineering: 'CE',
    electrical_engineering: 'EEE',
    architecture: 'Arch',
    business_administration: 'BBA',
    economics: 'ECO',
    bangla: 'BNG',
    english: 'ELL',
    journalism: 'JMC',
    law: 'Law'
};

// Form fields saved in share links and saved cover pages, in form order.
const FORM_FIELDS = [
    'logoSelect', 'coverpagename', 'department',
    'courseTitle', 'courseCode', 'coverType', 'titleName', 'experimentNo', 'performanceDate',
    'teacherName', 'teacherDesignation', 'teacherDepartment',
    'studentId', 'studentName', 'section', 'submissionDate'
];

const REQUIRED_FIELDS = [
    ['department', 'Department'],
    ['courseTitle', 'Course Title'],
    ['courseCode', 'Course Code'],
    ['coverType', 'Type of Cover Page'],
    ['teacherName', "Teacher's Name"],
    ['teacherDesignation', "Teacher's Designation"],
    ['studentId', 'Student ID'],
    ['studentName', 'Student Name'],
    ['section', 'Semester and Section'],
    ['submissionDate', 'Date of Submission']
];

const MAX_GROUP_MEMBERS = 5; // in addition to the main student
const TEMPLATE_KEY = 'nubtk_template';
const ACCENT_KEY = 'nubtk_accent';

let currentTemplateId = CoverTemplates.defaultId;
let currentAccent = CoverTemplates.defaultAccent;

function getValue(id) {
    const el = document.getElementById(id);
    return el ? el.value.trim() : '';
}

function formatDate(inputDate) {
    // Read the yyyy-mm-dd parts directly: new Date('yyyy-mm-dd') is parsed
    // as UTC and shows the previous day in timezones west of UTC.
    const [year, month, day] = String(inputDate || '').split('-');
    if (!year || !month || !day) return '';
    return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`;
}

function getSelectedLogoOptions() {
    const logoSelect = document.getElementById('logoSelect');
    const selected = Array.from(logoSelect.selectedOptions);
    return selected.length ? selected : [logoSelect.options[0]];
}

function getCoverData() {
    const departmentSelect = document.getElementById('department');
    const department = departmentSelect.value;
    const teacherDepartment = getValue('teacherDepartment');
    const logos = getSelectedLogoOptions().map(option => ({
        src: option.value,
        alt: option.text.trim(),
        width: Number(option.dataset.width) || 250,
        height: Number(option.dataset.height) || 250
    }));
    const students = [
        { name: getValue('studentName'), id: getValue('studentId') },
        ...getGroupMembers()
    ];

    return {
        university: UNIVERSITY_NAME,
        showUniversity: !logos.some(logo => LOGOS_WITH_UNIVERSITY_NAME.includes(logo.src.replace(/^\.\//, ''))),
        logos,
        department: department ? departmentSelect.options[departmentSelect.selectedIndex].text : '',
        departmentAbbr: DEPARTMENT_ABBREVIATIONS[department] || '',
        courseCode: getValue('courseCode'),
        courseTitle: getValue('courseTitle'),
        coverType: getValue('coverType'),
        title: getValue('titleName'),
        experimentNo: getValue('experimentNo'),
        performanceDate: formatDate(getValue('performanceDate')),
        submissionDate: formatDate(getValue('submissionDate')),
        teacher: {
            name: getValue('teacherName'),
            designation: getValue('teacherDesignation'),
            department: DEPARTMENT_ABBREVIATIONS[teacherDepartment] || DEPARTMENT_ABBREVIATIONS[department] || 'N/A'
        },
        students,
        isGroup: students.length > 1,
        section: getValue('section'),
        accent: CoverTemplates.makeAccent(currentAccent)
    };
}

// Re-render the preview. Called on every form change.
function updateContent() {
    const content = document.getElementById('content');
    if (!content) return;
    CoverTemplates.render(content, currentTemplateId, getCoverData());

    // The preview is exactly what gets exported, so warn when it overflows the page.
    const overflowing = content.clientHeight > 0 && content.scrollHeight > content.clientHeight + 2;
    document.getElementById('previewWarning').classList.toggle('hidden', !overflowing);

    scheduleThumbnailRender();
}

function onFieldChange(event) {
    event.target.classList.remove('field-error');
    updateContent();
}

function addInputListeners() {
    document.querySelectorAll('#inputSection input, #inputSection select').forEach(input => {
        input.addEventListener('input', onFieldChange);
        input.addEventListener('change', onFieldChange);
    });
}

// ===== Template and accent picker =====

let thumbnailTimer = null;

function scheduleThumbnailRender() {
    clearTimeout(thumbnailTimer);
    thumbnailTimer = setTimeout(renderTemplateThumbnails, 150);
}

// Thumbnails are live renders of each template with the current data.
function renderTemplateThumbnails() {
    const data = getCoverData();
    document.querySelectorAll('.template-card').forEach(card => {
        CoverTemplates.render(card.querySelector('.cover-page'), card.dataset.template, data);
    });
}

function setupTemplatePicker() {
    const options = document.getElementById('templateOptions');
    CoverTemplates.list.forEach(template => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'template-card';
        card.dataset.template = template.id;
        card.title = template.description;
        card.setAttribute('role', 'radio');
        card.innerHTML = `<div class="template-thumb"><div class="cover-page"></div></div>` +
            `<span class="template-card-name">${CoverTemplates.escapeHtml(template.name)}</span>`;
        card.addEventListener('click', () => selectTemplate(template.id));
        options.appendChild(card);
    });

    const picker = document.getElementById('accentPicker');
    CoverTemplates.accents.forEach(accent => {
        const swatch = document.createElement('button');
        swatch.type = 'button';
        swatch.className = 'accent-swatch';
        swatch.dataset.accent = accent.hex;
        swatch.style.backgroundColor = accent.hex;
        swatch.title = accent.name;
        swatch.setAttribute('role', 'radio');
        swatch.setAttribute('aria-label', accent.name);
        swatch.addEventListener('click', () => selectAccent(accent.hex));
        picker.appendChild(swatch);
    });

    try {
        currentTemplateId = CoverTemplates.get(localStorage.getItem(TEMPLATE_KEY)).id;
        currentAccent = CoverTemplates.normalizeHex(localStorage.getItem(ACCENT_KEY));
    } catch (error) {
        console.error('Error loading template preference:', error);
    }
    syncTemplatePicker();
}

function syncTemplatePicker() {
    const template = CoverTemplates.get(currentTemplateId);
    document.querySelectorAll('.template-card').forEach(card => {
        const active = card.dataset.template === template.id;
        card.classList.toggle('active', active);
        card.setAttribute('aria-checked', String(active));
    });
    document.querySelectorAll('.accent-swatch').forEach(swatch => {
        const active = swatch.dataset.accent === currentAccent;
        swatch.classList.toggle('active', active);
        swatch.setAttribute('aria-checked', String(active));
        swatch.disabled = !template.usesAccent;
    });
    const picker = document.getElementById('accentPicker');
    picker.classList.toggle('is-disabled', !template.usesAccent);
    picker.title = template.usesAccent ? 'Accent colour' : `The ${template.name} template is black and white`;
    revealActiveTemplate();
}

// On narrow screens the cards scroll sideways: keep the active one in view.
function revealActiveTemplate() {
    const options = document.getElementById('templateOptions');
    const card = options.querySelector('.template-card.active');
    if (!card) return;
    const box = options.getBoundingClientRect();
    const rect = card.getBoundingClientRect();
    if (rect.left < box.left || rect.right > box.right) {
        options.scrollLeft += rect.left - box.left - 8;
    }
}

function selectTemplate(id) {
    currentTemplateId = CoverTemplates.get(id).id;
    try {
        localStorage.setItem(TEMPLATE_KEY, currentTemplateId);
    } catch (error) {
        console.error('Error saving template preference:', error);
    }
    if (currentTemplateId === 'lab') {
        document.getElementById('labDetails').open = true;
    }
    syncTemplatePicker();
    updateContent();
}

function selectAccent(hex) {
    currentAccent = CoverTemplates.normalizeHex(hex);
    try {
        localStorage.setItem(ACCENT_KEY, currentAccent);
    } catch (error) {
        console.error('Error saving accent preference:', error);
    }
    syncTemplatePicker();
    updateContent();
}

// ===== Group members =====

function findStudentById(studentId) {
    if (!studentId || !studentsData || !Array.isArray(studentsData.students)) return null;
    return studentsData.students.find(s => s.studentId === studentId) || null;
}

function getGroupMembers() {
    return Array.from(document.querySelectorAll('#groupMembersList .member-row'))
        .map(row => ({
            id: row.querySelector('.member-id').value.trim(),
            name: row.querySelector('.member-name').value.trim()
        }))
        .filter(member => member.id || member.name);
}

function updateAddMemberButton() {
    const count = document.querySelectorAll('#groupMembersList .member-row').length;
    const button = document.getElementById('addMemberBtn');
    button.disabled = count >= MAX_GROUP_MEMBERS;
    button.title = button.disabled ? `Up to ${MAX_GROUP_MEMBERS} extra members fit on one page` : 'Add a group member';
}

function addMemberRow(member = {}, { focus = false } = {}) {
    const list = document.getElementById('groupMembersList');
    if (list.children.length >= MAX_GROUP_MEMBERS) return;

    const row = document.createElement('div');
    row.className = 'member-row';
    row.innerHTML = `
        <input type="text" class="member-id" placeholder="Student ID" list="studentIdList" aria-label="Group member student ID">
        <input type="text" class="member-name" placeholder="Student name" list="studentNameList" aria-label="Group member name">
        <button type="button" class="remove-member-btn" title="Remove member" aria-label="Remove member">&times;</button>`;
    const idInput = row.querySelector('.member-id');
    const nameInput = row.querySelector('.member-name');
    idInput.value = member.id || '';
    nameInput.value = member.name || '';

    idInput.addEventListener('input', () => {
        const student = findStudentById(idInput.value.trim());
        if (student) nameInput.value = student.name;
        updateContent();
    });
    nameInput.addEventListener('input', updateContent);
    row.querySelector('.remove-member-btn').addEventListener('click', () => {
        row.remove();
        updateAddMemberButton();
        updateContent();
    });

    list.appendChild(row);
    updateAddMemberButton();
    if (focus) idInput.focus();
}

function setGroupMembers(members) {
    document.getElementById('groupMembersList').innerHTML = '';
    members.slice(0, MAX_GROUP_MEMBERS).forEach(member => addMemberRow(member));
    updateAddMemberButton();
}

function setupGroupMembers() {
    document.getElementById('addMemberBtn').addEventListener('click', () => {
        addMemberRow({}, { focus: true });
        updateContent();
    });
    updateAddMemberButton();
}

// ===== Validation and export =====

function getMissingFields() {
    return REQUIRED_FIELDS.filter(([id]) => {
        // The Lab Report template prints "LAB REPORT" when no type is given.
        if (id === 'coverType' && currentTemplateId === 'lab') return false;
        return !getValue(id);
    });
}

// Highlight missing fields and take the user to the first one.
function validateForExport() {
    document.querySelectorAll('.field-error').forEach(el => el.classList.remove('field-error'));
    const missing = getMissingFields();
    if (missing.length === 0) return true;

    missing.forEach(([id]) => document.getElementById(id).classList.add('field-error'));
    showNotification(`Please fill in: ${missing.map(([, label]) => label).join(', ')}`, 'error', 5000);
    switchTab('edit');
    const first = document.getElementById(missing[0][0]);
    first.scrollIntoView({ behavior: 'smooth', block: 'center' });
    first.focus({ preventScroll: true });
    return false;
}

function getFileBaseName() {
    const name = getValue('coverpagename') || getValue('studentName') || 'CoverPage';
    return name.replace(/\s+/g, '_').replace(/[\\/:*?"<>|]+/g, '') || 'CoverPage';
}

function triggerDownload(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function withBusyButton(button, label, task) {
    const original = button.innerHTML;
    button.disabled = true;
    button.textContent = label;
    try {
        return await task();
    } finally {
        button.disabled = false;
        button.innerHTML = original;
    }
}

async function downloadPdf() {
    if (!validateForExport()) return;
    // Save student data first, so it is kept even if PDF generation fails
    saveStudentData();
    updateContent();

    const element = document.getElementById('content');
    if (typeof jspdf === 'undefined' || typeof html2canvas === 'undefined') {
        showNotification('The PDF library did not load. Check your internet connection.', 'error');
        return;
    }

    await withBusyButton(document.getElementById('download'), 'Preparing…', async () => {
        try {
            const doc = new jspdf.jsPDF({
                unit: 'mm',
                format: 'a4',
                orientation: 'portrait',
                compress: true,
                precision: 16
            });
            const width = doc.internal.pageSize.getWidth();
            const height = doc.internal.pageSize.getHeight();
            const canvas = await html2canvas(element, {
                scale: 6,
                logging: false,
                useCORS: true,
                letterRendering: true,
                allowTaint: true,
                backgroundColor: '#ffffff',
                imageTimeout: 0,
                removeContainer: true,
                width: element.offsetWidth,
                height: element.offsetHeight,
                windowWidth: element.offsetWidth,
                windowHeight: element.offsetHeight
            });
            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            // Add image with exact dimensions to prevent border artifacts
            doc.addImage(imgData, 'JPEG', 0, 0, width, height, undefined, 'SLOW');
            doc.save(`${getFileBaseName()}.pdf`);
        } catch (error) {
            console.error('Error creating PDF:', error);
            showNotification('Could not create the PDF. Please try again.', 'error');
        }
    });
}

async function downloadDocx() {
    if (!validateForExport()) return;
    saveStudentData();

    await withBusyButton(document.getElementById('downloadDocx'), 'Preparing…', async () => {
        try {
            const blob = await CoverDocx.generateBlob(getCoverData(), currentTemplateId);
            triggerDownload(blob, `${getFileBaseName()}.docx`);
            showNotification('Word file downloaded. You can edit it in Word or Google Docs.');
        } catch (error) {
            console.error('Error creating DOCX:', error);
            showNotification(error.message || 'Could not create the Word file. Please try again.', 'error');
        }
    });
}

// Browser printing gives sharp vector text, and "Save as PDF" in the print dialog.
function printCover() {
    if (!validateForExport()) return;
    saveStudentData();
    updateContent();

    // The browser suggests the page title as the PDF file name.
    const originalTitle = document.title;
    document.title = getFileBaseName();
    window.addEventListener('afterprint', () => { document.title = originalTitle; }, { once: true });
    window.print();
}

// ===== Demo placeholders =====

document.querySelectorAll('.demo-input').forEach(input => {
    input.addEventListener('focus', function () {
        this.setAttribute('placeholder', this.dataset.demo);
    });

    input.addEventListener('blur', function () {
        this.setAttribute('placeholder', '');
    });
});

// ===== Form data: share links, QR codes and saved cover pages =====

function collectFormData() {
    const data = {};
    FORM_FIELDS.forEach(id => {
        const el = document.getElementById(id);
        if (el) data[id] = el.value;
    });
    const members = getGroupMembers();
    if (members.length) data.groupMembers = members;
    data.template = currentTemplateId;
    data.accent = currentAccent;
    return data;
}

// Fill the form from saved or shared data. Values are set directly, without
// firing the autofill listeners, so a custom title or designation in the data
// is not replaced by the catalogue's version.
function applyFormData(data) {
    if (!data || typeof data !== 'object') return;

    FORM_FIELDS.forEach(id => {
        if (id === 'logoSelect' || data[id] === undefined || data[id] === null) return;
        const el = document.getElementById(id);
        if (el) el.value = String(data[id]);
    });

    // Older links stored the logo in a `logoSelection` array as well.
    const logo = data.logoSelect || (Array.isArray(data.logoSelection) ? data.logoSelection[0] : '');
    const logoSelect = document.getElementById('logoSelect');
    if (logo && Array.from(logoSelect.options).some(option => option.value === logo)) {
        logoSelect.value = logo;
    }

    const members = Array.isArray(data.groupMembers) ? data.groupMembers : [];
    setGroupMembers(members.map(m => ({ id: String(m?.id ?? ''), name: String(m?.name ?? '') })));

    if (data.template) currentTemplateId = CoverTemplates.get(String(data.template)).id;
    if (data.accent) currentAccent = CoverTemplates.normalizeHex(String(data.accent));
    if (data.experimentNo || data.performanceDate) {
        document.getElementById('labDetails').open = true;
    }

    document.querySelectorAll('.field-error').forEach(el => el.classList.remove('field-error'));
    filterDataListsByDepartment(getValue('department') || null);
    syncTemplatePicker();
    updateContent();
}

function parseSharedData(raw) {
    try {
        return JSON.parse(raw);
    } catch {
        // Some older links were encoded twice.
        return JSON.parse(decodeURIComponent(raw));
    }
}

function generateShareableLink() {
    const data = collectFormData();
    data.logoSelection = [data.logoSelect]; // read by older versions of the site
    const encodedData = encodeURIComponent(JSON.stringify(data));
    return `${window.location.origin}${window.location.pathname}?data=${encodedData}`;
}

// Returns true when the page was opened from a share link.
function loadSharedData() {
    const sharedData = new URLSearchParams(window.location.search).get('data');
    if (!sharedData) return false;
    try {
        applyFormData(parseSharedData(sharedData));
        return true;
    } catch (error) {
        console.error('Error loading shared data:', error);
        showNotification('This share link is invalid or incomplete.', 'error');
        return false;
    }
}

async function shortenUrl(longUrl) {
    try {
        const response = await fetch(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(longUrl)}`);
        if (!response.ok) throw new Error('Network response was not ok');
        return await response.text();
    } catch (error) {
        console.error('Error shortening URL:', error);
        return longUrl;
    }
}

async function shareLink() {
    const shortLink = await shortenUrl(generateShareableLink());
    document.getElementById('shareModal').style.display = 'block';

    document.getElementById('copyLink').onclick = function () {
        navigator.clipboard.writeText(shortLink).then(() => {
            showNotification('Short link copied to clipboard!');
        });
    };

    document.getElementById('shareMail').onclick = function () {
        const subject = encodeURIComponent('Cover Page Generator Data');
        const body = encodeURIComponent(`Check out my cover page data through the following link: ${shortLink}`);
        window.location.href = `mailto:?subject=${subject}&body=${body}`;
    };

    document.getElementById('shareMailNubtk').onclick = function () {
        const recipient = 'haquenubtk@gmail.com';
        const subject = encodeURIComponent('Cover Page Generator Data');
        const body = encodeURIComponent(`Check out my cover page data through the following link: ${shortLink}`);
        window.location.href = `mailto:${recipient}?subject=${subject}&body=${body}`;
    };
}

function showNotification(message, type = 'success', duration = 3000) {
    const notification = document.getElementById('notification');
    notification.textContent = message;
    notification.classList.remove('error', 'info');
    if (type !== 'success') notification.classList.add(type);
    notification.classList.add('show');

    clearTimeout(showNotification.timer);
    showNotification.timer = setTimeout(() => {
        notification.classList.remove('show');
    }, duration);
}

function displayReadmeContent() {
    fetch('README.md')
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.text();
        })
        .then(data => {
            document.getElementById('readmeContent').innerHTML = marked.parse(data);
            document.getElementById('readmeModal').style.display = 'block';
        })
        .catch(error => {
            console.error('Error:', error);
            alert('Error: ' + error.message);
        });
}

// ===== Modals =====

function closeModal(modal) {
    if (modal.id === 'qrScannerModal') {
        closeScanner();
        return;
    }
    modal.style.display = 'none';
}

function setupModals() {
    document.querySelectorAll('.modal').forEach(modal => {
        const closeButton = modal.querySelector(':scope > .modal-content > .close');
        if (closeButton) closeButton.addEventListener('click', () => closeModal(modal));
    });
    // Click on the dimmed backdrop, or press Escape, to close
    window.addEventListener('click', event => {
        if (event.target.classList && event.target.classList.contains('modal')) closeModal(event.target);
    });
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        document.querySelectorAll('.modal').forEach(modal => {
            if (modal.style.display === 'block') closeModal(modal);
        });
    });
}

// ===== Logo =====

function saveLogoSelection() {
    const logoSelect = document.getElementById('logoSelect');
    try {
        localStorage.setItem('nubtk_logo_selection', logoSelect.value);
    } catch (error) {
        console.error('Error saving logo selection:', error);
    }
}

// Department logos also select their department.
function handleLogoSelection({ autoSelectDepartment = true } = {}) {
    const option = getSelectedLogoOptions()[0];
    if (autoSelectDepartment && option && option.dataset.department) {
        const departmentSelect = document.getElementById('department');
        departmentSelect.value = option.dataset.department;
        departmentSelect.dispatchEvent(new Event('change'));
    }
    updateContent();
}

function setupLogoSelection() {
    const logoSelect = document.getElementById('logoSelect');
    logoSelect.addEventListener('change', () => {
        handleLogoSelection();
        saveLogoSelection();
    });

    try {
        const savedLogo = localStorage.getItem('nubtk_logo_selection');
        if (savedLogo && Array.from(logoSelect.options).some(option => option.value === savedLogo)) {
            logoSelect.value = savedLogo;
            handleLogoSelection();
        }
    } catch (error) {
        console.error('Error loading logo selection:', error);
    }
}

function setupLogoPreview() {
    const previewLogoBtn = document.getElementById('previewLogoBtn');
    const logoPreviewModal = document.getElementById('logoPreviewModal');
    const previewLogoImage = document.getElementById('previewLogoImage');
    const logoSelect = document.getElementById('logoSelect');

    previewLogoBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (logoSelect.value) {
            previewLogoImage.src = logoSelect.value;
            logoPreviewModal.style.display = 'block';
        } else {
            showNotification('Please select a logo first', 'info');
        }
    });

    // Update preview image when logo selection changes
    logoSelect.addEventListener('change', () => {
        if (logoPreviewModal.style.display === 'block') {
            previewLogoImage.src = logoSelect.value;
        }
    });
}

// ===== QR codes =====

async function generateAndShowQRCode() {
    const shortLink = await shortenUrl(generateShareableLink());
    const qr = qrcode(0, 'M');
    qr.addData(shortLink);
    qr.make();

    document.getElementById('qrcode').innerHTML = qr.createImgTag(5);
    document.getElementById('qrCodeModal').style.display = 'block';
}

function downloadQRCode() {
    const qrCodeImg = document.querySelector('#qrcode img');
    if (!qrCodeImg) return;
    const link = document.createElement('a');
    link.download = 'qrcode.png';
    link.href = qrCodeImg.src;
    link.click();
}

// Created on first use, so a failed scanner library load does not break the page.
let html5QrCode = null;

function startQRScanner() {
    if (typeof Html5Qrcode === 'undefined') {
        showNotification('The QR scanner did not load. Check your internet connection.', 'error');
        return;
    }
    html5QrCode = html5QrCode || new Html5Qrcode('reader');
    document.getElementById('qrScannerModal').style.display = 'block';

    html5QrCode.start(
        { facingMode: 'environment' },
        {
            fps: 10,
            qrbox: { width: 250, height: 250 }
        },
        onScanSuccess,
        onScanFailure
    ).catch((err) => {
        console.error(`Unable to start scanning: ${err}`);
        showNotification('Unable to start the QR scanner. Please check your camera permissions.', 'error');
    });
}

function closeScanner() {
    document.getElementById('qrScannerModal').style.display = 'none';
    if (html5QrCode && html5QrCode.isScanning) {
        html5QrCode.stop().catch(err => console.error(err));
    }
}

async function onScanSuccess(decodedText) {
    closeScanner();

    try {
        // Follow the short link to the full URL that carries the data
        const response = await fetch(decodedText, { method: 'HEAD', redirect: 'follow' });
        const encodedData = new URL(response.url).searchParams.get('data');
        if (!encodedData) throw new Error('No data found in the URL');

        applyFormData(parseSharedData(encodedData));
        showNotification('Form fields have been populated from the QR code.');
    } catch (error) {
        console.error('Error parsing QR code data:', error);
        showNotification('Error parsing QR code data. Please try again.', 'error');
    }
}

function onScanFailure(error) {
    console.warn(`QR code scanning failed: ${error}`);
}

// ===== Edit / Preview tabs =====

function switchTab(tab) {
    const editing = tab === 'edit';
    document.getElementById('editTab').classList.toggle('active', editing);
    document.getElementById('previewTab').classList.toggle('active', !editing);
    document.getElementById('inputSection').classList.toggle('hidden', !editing);
    document.getElementById('outputSection').classList.toggle('hidden', editing);
    if (!editing) {
        // Re-render once visible, so the overflow check can measure the page
        updateContent();
        revealActiveTemplate();
    }
}

// ===== Saved Cover Page Instances =====

const SAVED_INSTANCES_KEY = 'nubtk_saved_instances';

function getInstanceDisplayName(data) {
    const parts = [];
    if (data.coverType) parts.push(data.coverType.toUpperCase());
    if (data.courseCode) parts.push(data.courseCode);
    if (parts.length > 0) return parts.join(' — ');
    if (data.courseTitle) return data.courseTitle;
    if (data.teacherName) return data.teacherName;
    return new Date().toLocaleDateString();
}

function getSavedInstances() {
    try {
        return JSON.parse(localStorage.getItem(SAVED_INSTANCES_KEY)) || [];
    } catch {
        return [];
    }
}

function saveSavedInstances(instances) {
    localStorage.setItem(SAVED_INSTANCES_KEY, JSON.stringify(instances));
}

function saveInstance() {
    const data = collectFormData();
    const instances = getSavedInstances();
    instances.unshift({
        id: Date.now().toString(),
        name: getInstanceDisplayName(data),
        savedAt: new Date().toISOString(),
        data: data
    });
    try {
        saveSavedInstances(instances);
    } catch (error) {
        console.error('Error saving cover page:', error);
        showNotification('Could not save: browser storage is full or disabled.', 'error');
        return;
    }
    renderSavedInstances();
    showNotification('Cover page data saved!');
}

function loadInstance(id) {
    const instance = getSavedInstances().find(inst => inst.id === id);
    if (!instance) return;
    applyFormData(instance.data);
    showNotification(`Loaded: ${instance.name}`);
}

function deleteInstance(id) {
    if (!confirm('Delete this saved cover page?')) return;
    saveSavedInstances(getSavedInstances().filter(inst => inst.id !== id));
    renderSavedInstances();
    showNotification('Saved cover page deleted.');
}

function renderSavedInstances() {
    const container = document.getElementById('savedInstancesList');
    if (!container) return;

    const instances = getSavedInstances();
    container.innerHTML = '';

    if (instances.length === 0) {
        container.innerHTML = `
            <p class="empty-state" id="emptyStateMsg">
                <i class="fas fa-folder-open"></i> No saved cover pages yet. Fill the form and click "Save Current".
            </p>`;
        return;
    }

    const esc = CoverTemplates.escapeHtml;
    instances.forEach(inst => {
        const card = document.createElement('div');
        card.className = 'instance-card';
        card.title = `Click to load: ${inst.name}`;

        const dateStr = new Date(inst.savedAt).toLocaleDateString('en-GB', {
            day: '2-digit', month: 'short', year: 'numeric'
        });

        card.innerHTML = `
            <button class="instance-card-delete" title="Delete">&times;</button>
            <div class="instance-card-name">${esc(inst.name)}</div>
            <div class="instance-card-date"><i class="fas fa-clock" style="margin-right:4px;font-size:10px;"></i>${esc(dateStr)}</div>
        `;
        card.querySelector('.instance-card-delete').addEventListener('click', event => {
            event.stopPropagation();
            deleteInstance(inst.id);
        });
        card.addEventListener('click', () => loadInstance(inst.id));
        container.appendChild(card);
    });
}

// ===== Visitor counter =====

// Web app URL of the Google Apps Script in analytics/visitor-stats.gs.
// Leave empty to hide the counter. Setup steps: analytics/README.md
const VISITOR_STATS_URL = '';
const VISITOR_STATS_REFRESH_MS = 60 * 1000;

async function updateVisitorStats() {
    const badge = document.getElementById('visitorStats');
    try {
        const response = await fetch(VISITOR_STATS_URL);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const stats = await response.json();
        if (stats.error || !Number.isFinite(stats.totalVisitors)) throw new Error('No stats');

        const online = Number(stats.activeNow) || 0;
        badge.innerHTML = '';
        const dot = document.createElement('span');
        dot.className = 'visitor-stats-dot';
        badge.append(dot, `${online.toLocaleString()} online now · ${stats.totalVisitors.toLocaleString()} visitors`);
        badge.classList.remove('hidden');
    } catch (error) {
        // Keep the footer clean: hide the badge rather than show an error or a 0.
        console.warn('Visitor stats unavailable:', error);
        badge.classList.add('hidden');
    }
}

function setupVisitorStats() {
    if (!VISITOR_STATS_URL) return;
    updateVisitorStats();
    setInterval(() => {
        if (!document.hidden) updateVisitorStats();
    }, VISITOR_STATS_REFRESH_MS);
}

// ===== Start-up =====

// Function to set the current date as the default submission date
function setCurrentDate() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    document.getElementById('submissionDate').value = `${year}-${month}-${day}`;
}

document.addEventListener('DOMContentLoaded', () => {
    // Autocomplete lists and autofill
    populateDataLists();
    setupCourseCodeAutofill();
    setupCourseTitleAutofill();
    setupTeacherNameAutofill();
    setupStudentNameAutofill();
    setupStudentIdAutofill();
    setupDepartmentFilter();

    setupTemplatePicker();
    setupGroupMembers();
    addInputListeners();
    setupModals();

    // Today's date is the default; a share link can override it below
    setCurrentDate();
    setupLogoSelection();

    // A share link fills the whole form; otherwise restore the saved student details
    if (!loadSharedData()) {
        loadStudentData();
    }
    updateContent();

    // Buttons
    document.getElementById('download').addEventListener('click', downloadPdf);
    document.getElementById('downloadDocx').addEventListener('click', downloadDocx);
    document.getElementById('printCover').addEventListener('click', printCover);
    document.getElementById('shareButton').addEventListener('click', shareLink);
    document.getElementById('generateQRCode').addEventListener('click', generateAndShowQRCode);
    document.getElementById('downloadQRCode').addEventListener('click', downloadQRCode);
    document.getElementById('scanQRCode').addEventListener('click', startQRScanner);
    document.getElementById('cancelScan').addEventListener('click', closeScanner);
    document.getElementById('saveInstanceBtn').addEventListener('click', saveInstance);
    const userGuideButton = document.getElementById('userGuideButton');
    if (userGuideButton) userGuideButton.addEventListener('click', displayReadmeContent);
    setupLogoPreview();
    renderSavedInstances();

    // Tabs: show the preview by default
    document.getElementById('editTab').addEventListener('click', () => switchTab('edit'));
    document.getElementById('previewTab').addEventListener('click', () => switchTab('preview'));
    switchTab('preview');

    setupVisitorStats();
});
