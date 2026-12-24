# NUBTK Cover Page Generator
----------------------------

The Cover-Page-Generator is an open-source project designed to streamline the creation of cover pages for Northern University of Business & Technology Khulna(NUBTK). 

## Input Section 
-----------------
- `Select Logos`: You can select different types of logos for your cover page. `Note`: If you don't select any logo, the first logo will be used by default.
- `Cover page name`: You can customize the cover page PDF name using this section. `Note`: If you don't fill in this section, the student's name will be used automatically.
- `Department of` and `Teacher's Department`: Click the arrow to pick a department from the list, or type your own. You can also edit a picked name, for example to add a department that is not in the list.
- `Teacher's Department (Optional)`: A department picked from the list prints as its short form (for example `CSE`). A typed department prints exactly as you wrote it. If you leave it empty, the student's department is used.
- `Lab Report Details (Optional)`: `Experiment No.` and `Date of Performance`. They appear on the cover when filled; the `Lab Report` template always lists them. Use the `Clear` button next to the date to remove it.
- `Group Members (Optional)`: For group work, click `Add Member` to add up to 5 more students. Typing a known Student ID fills in the name.

##### Other Input Sections 
`Department of, Course Title, Course Code, Type of Cover Page, Title, Teacher's Name, Teacher's Designation, Student Name, Student ID, Semester and Section, Date of Submission` should be filled.  
`Note`: If a required field is empty when you download, the generator tells you which fields are missing and highlights them.

## Templates
-----------
Choose a design above the preview. Each thumbnail is a live preview of your own data.

| Template | Best for |
|----------|----------|
| `Classic` | The original NUBTK layout (default). |
| `Formal` | A double page border with `Remarks` and `Teacher's Signature` lines. |
| `Modern` | A colour banner with information cards. |
| `Minimal` | A clean, left-aligned layout that puts the title first. |
| `Lab Report` | An experiment details table and a `Marks Obtained / Remarks / Teacher's Signature` box. |
| `Sidebar` | A colour side column with the logo, university and submission date. |
| `Academic` | A centred thesis or project report style with "Submitted in partial fulfilment" wording. |
| `Bold` | A large course code with a colour panel at the bottom for the submission details. |
| `Elegant` | A centred serif layout with a thin frame and ornament dividers. |

Every template except `Classic` can use an `Accent` colour: pick one of the 17 colours, or use the colour wheel at the end to choose any colour. A very light colour is darkened automatically so white text on it stays readable. Your template and colour are remembered for next time and are included in share links and saved cover pages.

## Preview the Cover Page 
-------------------------
Every update in the input section updates the preview section. Before downloading, please check the preview section to ensure the information is correct, as the cover page will be exactly the same.

## Button Feature's
-------------------------

- With the `Download PDF` button, you can download the PDF. `Note`: All required fields must be filled.
- With the `Download DOCX` button, you can download an editable Word file of the selected template. Open it in Microsoft Word, Google Docs or LibreOffice to make changes.
- With the `Print` button, you can print the cover page or choose `Save as PDF` in the print dialog. This gives a PDF with sharp, selectable text.
- With the `Share` button, you can share the current cover page data using a short link (made free with is.gd, or TinyURL when set up; see [analytics/README.md](analytics/README.md)). If a short link can't be made, the full link is shown instead and works the same. Anyone with the link can open the cover page details, so share it only with people you trust.

    - Using the `Copy Link` button, you can copy the link to your current cover page data. You can share this link with others, and it will provide the exact same cover page.

    - Using the `Mail` button, you can share the link through mail.

    - Using the `NUBTK` button, you can share the link with [haquenubtk@gmail.com](mailto:haquenubtk@gmail.com), located at Northern University of Business Technology Khulna, 4th floor, Mehedi vai.

    - With the `Generate QR Code` button, you can generate a QR code for the current input data, allowing you to share the link locally.
        - Below the QR code, you can download the QR code. <br> <br>
- Use the `Scan QR Code` button to scan another cover page data and automatically fill in the data in the input section.

If it's overwhelming to fill in all the input sections, you can enter your common data like `Student Name, Student ID, Semester and Section, Session` and other information, then go to `share button -> copy link`. You can save the link in your browser as a bookmark or by any other method. When you trigger the link, your cover page data will be filled in automatically. <br> <br>


## Additional Information
-------------------------

For more details on how to set up and customize the Cover-Page-Generator project, please refer to the project's source code:

- `templates.js` and `templates.css`: the cover page templates (preview, PDF and print).
- `docx-export.js`: the Word (.docx) version of each template.
- `script.js`: the form, autofill, sharing and saving.

To add a template, add an entry to `templates.js` with its styles in `templates.css`, and a builder with the same id in `docx-export.js`. This is an open-source project, so you are encouraged to share ideas and code with others to enhance its development. 

## Contribute
--------------
To contribute to this project, please check out the [repository](https://github.com/QKnot/NUBTK-Cover-Page-Generator) and feel free to [contact](https://qknot.github.io/Portfolio/) for more information.

### Contributors
- [Sourav Mondal](https://github.com/sourav739397)

**Note:** For the best experience, please switch to desktop mode when using a mobile browser, as there are some screen responsiveness issues that we are currently working to resolve.
