import {
  AlignmentType,
  BorderStyle,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';

const border = { style: BorderStyle.SINGLE, size: 4, color: '000000' };
const borders = { top: border, bottom: border, left: border, right: border };

export const docCell = (
  text: string | number,
  opts: { bold?: boolean; italics?: boolean; span?: number; rowSpan?: number; left?: boolean } = {},
) =>
  new TableCell({
    borders,
    columnSpan: opts.span,
    rowSpan: opts.rowSpan,
    verticalAlign: VerticalAlign.CENTER,
    margins: { top: 40, bottom: 40, left: 70, right: 70 },
    children: [
      new Paragraph({
        alignment: opts.left ? AlignmentType.LEFT : AlignmentType.CENTER,
        children: [
          new TextRun({
            text: String(text),
            bold: opts.bold,
            italics: opts.italics,
            size: 18,
            font: 'Times New Roman',
          }),
        ],
      }),
    ],
  });

export const docRow = (cells: TableCell[]) => new TableRow({ children: cells });

export const docPara = (
  text: string,
  opts: { bold?: boolean; before?: number; after?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType] } = {},
) =>
  new Paragraph({
    alignment: opts.align ?? AlignmentType.LEFT,
    spacing: { before: opts.before ?? 120, after: opts.after ?? 60 },
    children: [new TextRun({ text, bold: opts.bold, size: 20, font: 'Times New Roman' })],
  });

const docTable = (rows: TableRow[]) =>
  new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows });

const emptyRows = (count: number, cols: number, numbered = false) =>
  Array.from({ length: count }, (_, i) =>
    docRow([
      ...(numbered ? [docCell(`${i + 1}.`)] : []),
      ...Array.from({ length: numbered ? cols - 1 : cols }, () => docCell('')),
    ]),
  );

const OSC_NAMES = [
  'Sub-divisional Hospital, Sagara Taluk, Sagara, Karnataka',
  'Primary Health centre (Under Karuna trust), Gumballi, Karnataka (OSC)',
  'Taluk Hospital, Nanjangud, Karnataka',
  'Taluk General Hospital, KR. Pete, Mandya, Karnataka',
  'Gulbarga Institute of Medical Sciences, Kalaburgi, Karnataka',
  'Kodagu Institute of Medical Science, Kodagu, Karnataka',
  'Belagavi Institute of Medical Science, Belagavi, Karnataka',
  'Bidar Institute of Medical Sciences (BRIMS), Bidar, Karnatka',
  'All India Institute of Medical Sciences (AIIMS), Bhuvaneshwar, Orissa',
  'Karnataka Institute of Medical Sciences(KIMS), Hubli, Karnataka',
  'Indira Gandhi Institute of Medical Sciences (IGIMS), Patna, Bihar',
  'All India Institutes of Medical Sciences (AIIMS), Bhopal, Madhya Pradesh',
  'All India Institutes of Medical Sciences (AIIMS), Jodhpur, Rajasthan',
  'All India Institutes of Medical Sciences (AIIMS), Rishikesh, Uttarakhand',
  'Community Health Center, Malappuram, Kerala',
  'Gandhi Medical College, Bhopal, Madhya Pradesh',
  'Government Institute of Medical Sciences (GIMS), Greater Noida, Uttar Pradesh',
  'Government Medical College Hospital, Surguja, Chattisgarh',
  'Koppala District Teaching Hospital, Koppal, Karnataka',
  'LokNayak Hospital, New Delhi',
  'Mahatama Gandhi Memorial Medical college, Indore, Madhya Pradesh',
  'Subdivision Hospital, Kundapura, Karnataka',
  'Safdarjung Hospital, Delhi',
];

export function buildHeaderAndAcademicResearch(reportTitle: string) {
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 20 },
      children: [new TextRun({ text: 'संप्रेषणविकृतिरोकथामविभाग', size: 22, font: 'Times New Roman' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: '000000' } },
      spacing: { after: 120 },
      children: [new TextRun({ text: 'DEPARTMENT OF PREVENTION OF COMMUNICATION DISORDERS', bold: true, size: 22, font: 'Times New Roman' })],
    }),
    docPara(`महीनेकेविवरण / ${reportTitle}`, { bold: true, align: AlignmentType.CENTER, before: 60, after: 160 }),

    docPara('I)   ACADEMIC ACTIVITIES', { bold: true }),
    docPara('A)      Clinical Observation Posting of Students'),
    docTable([
      docRow([docCell('Internal (AIISH)', { bold: true, left: true, span: 3 })]),
      docRow([docCell('Class', { bold: true, left: true }), docCell('No. of students Newly posted', { bold: true }), docCell('No. of Students continuing', { bold: true })]),
      ...['I M.Sc. (SLP) students', 'I M.Sc. (Audiology) students', 'BASLP Internship students', 'II BASLP students', 'III BASLP students'].map((c) =>
        docRow([docCell(c, { left: true }), docCell(''), docCell('')]),
      ),
      docRow([docCell('Total', { bold: true, left: true }), docCell(''), docCell('')]),
      docRow([docCell('External', { bold: true, span: 3 })]),
      ...['BASLP Student (Intern)', 'B.Sc. (Spl. Ed) students of AIISH', 'PG ENT Students', 'MSW Students'].map((c) =>
        docRow([docCell(c, { left: true }), docCell(''), docCell('')]),
      ),
      docRow([docCell('Total', { bold: true, left: true }), docCell(''), docCell('')]),
    ]),

    docPara('B)      Seminars/Conferences/Workshops/Training Programs Organized:', { before: 180 }),
    docTable([
      docRow([
        docCell('Date', { bold: true }),
        docCell('Seminars/ Conferences/ Workshop and Conducted by', { bold: true }),
        docCell('Theme/Topic', { bold: true }),
        docCell('Coordinator', { bold: true }),
        docCell('Objectives', { bold: true }),
        docCell('Target Audience', { bold: true }),
        docCell('Number of Participants', { bold: true }),
      ]),
      ...emptyRows(1, 7),
    ]),
    docPara('Glimpses:', { bold: true, before: 120 }),

    docPara('C)      Staff Enrichment /In-house training Programmes (For own staff members):', { before: 180 }),
    docTable([
      docRow([docCell('Sl. No.', { bold: true }), docCell('Date', { bold: true }), docCell('Title of Presentation', { bold: true }), docCell('Presenters', { bold: true }), docCell('No of Staff attended', { bold: true })]),
      ...emptyRows(2, 5),
    ]),

    docPara('D)      Guest Lectures/ Invited Talks Organized', { before: 140 }),
    docPara('E)      Additional Academic Services rendered by the Faculty and Staff', { before: 60 }),
    ...['a. Invited Talks delivered:', 'b. Curriculum Development', 'c. Development of Materials to Support Learning', 'd. Service in Academic bodies such as BOS, BOI, Academic Council etc.', 'e. Participation in Committees/ Taskforces and Panels set up by other organizations/agencies.', 'f. Mentorship', 'g. Any Other (Please Specify)'].map((t) =>
      docPara(`     ${t}`, { before: 20, after: 20 }),
    ),

    docPara('II)  RESEARCH ACTIVITIES', { bold: true, before: 180 }),
    ...['A) Extramural Research Projects', 'B) Postgraduate Research Completed', 'C) Postgraduate Research Ongoing:', 'D) Research Papers presented at National/International Conferences/ Seminars', 'E) Research Papers Published in Journals', 'F) Papers published in Conference/Seminar Proceedings', 'G) Books published', 'H) Book chapters published', 'I) Books/Manuals/Seminar Proceedings edited', 'J) Journal Editorship', 'K) Scholarly Reviewing of Journal Articles / Conference Papers/Research Projects'].map((t) =>
      docPara(`     ${t}`, { before: 20, after: 20 }),
    ),

    docPara('III) EXTENSION ACTIVITIES', { bold: true, before: 180 }),
  ];
}

export function buildExtensionTailAndClosing() {
  return [
    docPara('Total no. of identified babies rehabilitated', { before: 180 }),
    docTable([
      docRow([docCell('Centers', { rowSpan: 2 }), docCell('Total rehabilitated', { span: 3 })]),
      docRow([docCell('Hearing aids/CI'), docCell('Total undergoing therapy'), docCell('ENT')]),
      ...['POCD AIISH', 'OSC', 'NBS'].map((c) => docRow([docCell(c), docCell(''), docCell(''), docCell('')])),
    ]),

    docPara('A)      Camp-based screening: Nil', { before: 140 }),
    docPara('B)      Elderly Screening:', { before: 60 }),
    docTable([
      docRow([docCell('Date', { rowSpan: 2 }), docCell('Name of the place', { rowSpan: 2 }), docCell('Total screened', { rowSpan: 2 }), docCell('Total identified with communication disorders', { span: 4 }), docCell('Total rehabilitated for communication disorders', { rowSpan: 2 })]),
      docRow([docCell('Hearing loss'), docCell('Speech language'), docCell('cognitive disorders'), docCell('swallowing disorders')]),
      ...emptyRows(1, 8),
    ]),

    docPara('C)      Bedside Screening in the hospitals', { before: 140 }),
    docTable([
      docRow([docCell('Hospital', { bold: true, rowSpan: 2 }), docCell('Total screened', { bold: true, rowSpan: 2 }), docCell('Total referred', { bold: true, span: 5 })]),
      docRow([docCell('Cognitive Communication disorder'), docCell('Language disorder'), docCell('Motor Speech disorder'), docCell('Swallowing disorder'), docCell('Multiple disorders')]),
      docRow([docCell('K R Hospital', { bold: true, left: true }), docCell(''), docCell(''), docCell(''), docCell(''), docCell(''), docCell('')]),
      docRow([docCell('Total', { bold: true, left: true }), docCell(''), docCell(''), docCell(''), docCell(''), docCell(''), docCell('')]),
    ]),

    docPara('Total no. of identified adults rehabilitated:', { before: 140 }),
    docTable([
      docRow([docCell('Centers'), docCell('Total rehabilitated(Hearing aids/CI)')]),
      docRow([docCell('POCD AIISH'), docCell('')]),
      ...emptyRows(2, 2),
    ]),

    docPara('D)      Industrial Screening:', { before: 140 }),
    docTable([
      docRow([docCell('S. No', { bold: true }), docCell('Date', { bold: true }), docCell('Name and place of the industry', { bold: true }), docCell('Center', { bold: true }), docCell('Total Screened', { bold: true }), docCell('Total no. of individuals ears identified with Hearing impairment', { bold: true })]),
      ...emptyRows(2, 6, true),
      docRow([docCell('Total', { bold: true, span: 2 }), docCell(''), docCell(''), docCell(''), docCell('')]),
    ]),

    docPara('Industrial Follow-up: Nil', { before: 120 }),
    docPara('E)      School Screening: Nil', { before: 60 }),
    docPara('F)      Assessment and Rehabilitation Services at the Outreach Service Centers', { before: 60 }),
    docPara('Assessment', { before: 60 }),
    docTable([
      docRow([docCell('SL no.', { rowSpan: 2 }), docCell('OSC', { bold: true, rowSpan: 2 }), docCell('Total Cases Registered', { bold: true, span: 2 }), docCell('Audiological Evaluation', { rowSpan: 2 }), docCell('SLP Evaluation', { rowSpan: 2 }), docCell('ENT', { rowSpan: 2 })]),
      docRow([docCell('New'), docCell('Follow up')]),
      ...OSC_NAMES.map((name, i) => docRow([docCell(`${i + 1}.`), docCell(name, { left: true }), docCell(''), docCell(''), docCell(''), docCell(''), docCell('')])),
      docRow([docCell(''), docCell('Total', { bold: true }), docCell(''), docCell(''), docCell(''), docCell(''), docCell('')]),
    ]),

    docPara('OSC Clinical Activities Summary', { before: 140 }),
    docTable([
      docRow([docCell('Total New cases registered in OSC'), docCell('Normal'), docCell('Hearing Loss identified'), docCell('Speech language disorders identified'), docCell('Multiple Disorders')]),
      ...emptyRows(1, 5),
    ]),

    docPara('Rehabilitation', { before: 140 }),
    docTable([
      docRow([docCell('Sl No.', { bold: true, rowSpan: 2 }), docCell('OSC', { bold: true, rowSpan: 2 }), docCell('Hearing Aids Issued', { bold: true, rowSpan: 2 }), docCell('Speech-language therapy', { bold: true, span: 3 })]),
      docRow([docCell('No. of clients'), docCell('Regular Therapy (No. of sessions)'), docCell('Tele therapy (No. of sessions)')]),
      ...OSC_NAMES.map((name, i) => docRow([docCell(`${i + 1}.`), docCell(name, { left: true }), docCell(''), docCell(''), docCell(''), docCell('')])),
      docRow([docCell(''), docCell('Total', { bold: true }), docCell(''), docCell(''), docCell(''), docCell('')]),
    ]),

    docPara('G)      Orientation and Sensitization Programs', { before: 160 }),
    docTable([
      docRow([docCell('I.   No. of Orientation/Webinar Programs at POCD:', { bold: true, left: true, span: 6 })]),
      docRow([docCell('S.No', { bold: true }), docCell('Date', { bold: true }), docCell('Name of the institute/ Hospital', { bold: true }), docCell('Target group', { bold: true }), docCell('Total participants', { bold: true }), docCell('Oriented by', { bold: true })]),
      ...emptyRows(19, 6, true),
      docRow([docCell('Total (POCD)', { span: 3 }), docCell(''), docCell(''), docCell('')]),
      docRow([docCell('II. No. of Orientation/webinar Programs at Outreach Service Centers:', { bold: true, left: true, span: 6 })]),
      ...emptyRows(5, 6, true),
      docRow([docCell('Total (OSC)', { span: 3 }), docCell(''), docCell(''), docCell('')]),
      docRow([docCell('III. No. of Orientation Programs at NBS centers:', { bold: true, left: true, span: 6 })]),
      ...emptyRows(10, 6, true),
      docRow([docCell('Total (NBS)', { span: 3 }), docCell(''), docCell(''), docCell('')]),
      docRow([docCell('Total (POCD+OSC+NBS)', { bold: true, span: 3 }), docCell(''), docCell(''), docCell('')]),
    ]),

    docPara('', { before: 100 }),
    docTable([
      docRow([docCell('S. No', { bold: true }), docCell('Target group', { bold: true }), docCell('Total no. of Beneficiaries', { bold: true })]),
      docRow([docCell('I', { bold: true }), docCell('Grass Root Level Workers', { bold: true, left: true, span: 2 })]),
      ...['a) ASHA Workers', 'b) Anganwadi Workers', 'c) Health Facilitator and Supervisors/Program Manager'].map((t) => docRow([docCell(t.slice(0, 2)), docCell(t.slice(3), { left: true }), docCell('')])),
      docRow([docCell('II', { bold: true }), docCell('Professionals', { bold: true, left: true, span: 2 })]),
      ...['a) School Teachers', 'b) Audiologists/Speech language Pathologists', 'c) Hospital staff', 'd) Medical Doctors', 'e) Nurses', 'f) PT/OT'].map((t) => docRow([docCell(t.slice(0, 2)), docCell(t.slice(3), { left: true }), docCell('')])),
      docRow([docCell('III', { bold: true }), docCell('', { span: 2 })]),
      ...['a) BASLP/MASLP Students', 'b) DHLS Students', 'c) Diploma Students', 'd) Medical Students', 'e) Nursing Students/Paramedical Students', 'f) Professional course students', 'g) School students'].map((t) => docRow([docCell(t.slice(0, 2)), docCell(t.slice(3), { left: true }), docCell('')])),
      docRow([docCell('IV', { bold: true }), docCell('Public', { bold: true, left: true, span: 2 })]),
      ...['a) General Public', 'b) Mothers/Parents of children with communication disorders', 'c) Post-Partum Mothers', 'd) Expectant mothers', 'e) Elderly Individuals'].map((t) => docRow([docCell(t.slice(0, 2)), docCell(t.slice(3), { left: true }), docCell('')])),
      docRow([docCell('V)', { bold: true }), docCell('Any other', { left: true }), docCell('')]),
      docRow([docCell('Total', { bold: true, span: 2 }), docCell('')]),
    ]),

    docPara('Glimpses of orientation /Staff enrichment program conducted at NBS', { bold: true, before: 140 }),
    docPara('H)      Radio programmes', { before: 80 }),
    docPara('I)      Social media based Public Education & Other Activities', { before: 40 }),
    docPara('J)      TV Programmes', { before: 40 }),

    docPara('IV)  CENTRAL FACILITIES', { bold: true, before: 160 }),
    docPara('A)      Public Information Activities'),
    docPara('i.      Major Events of the Year with a brief account:'),
    docPara('        Name of the event:\n        i. Date:\n        ii. Guest\'s details:\n        iii. Description of the event:'),
    docPara('Team with roles:', { bold: true, before: 80 }),
    docPara('ii.     Press Releases and Media Coverage'),
    docPara('iii.    Publication of newspaper and magazine articles'),
    docPara('iv.     Institute Publications'),
    docPara('B)      Material Development'),
    docTable([
      docRow([docCell('Sl No.', { bold: true }), docCell('MATERIAL', { bold: true }), docCell('LANGUAGE', { bold: true }), docCell('PREPARED BY', { bold: true }), docCell('VERIFIED BY', { bold: true }), docCell('STATUS', { bold: true })]),
      docRow([docCell('PUBLIC EDUCATION VIDEOS', { bold: true, left: true, span: 6 })]),
      ...['1', '2', '3'].map((n) => docRow([docCell(n), docCell(''), docCell(''), docCell(''), docCell(''), docCell('')])),
      docRow([docCell('PUBLIC EDUCATION PAMPHLETS', { bold: true, left: true, span: 6 })]),
      ...['1.', '2.'].map((n) => docRow([docCell(n), docCell(''), docCell(''), docCell(''), docCell(''), docCell('')])),
      docRow([docCell('POSTERS', { bold: true, left: true, span: 6 })]),
      ...['1.', '2.'].map((n) => docRow([docCell(n), docCell(''), docCell(''), docCell(''), docCell(''), docCell('')])),
    ]),

    docPara('V)   AWARDS AND HONORS RECEIVED BY FACULTY AND STAFF', { bold: true, before: 160 }),
    docPara('A)      Awards hoisted by the Institute:'),
    docPara('B)      Award hoisted by other organizations:'),
    docPara('VI)  OBSERVATION OF COMMEMORATIVE DAYS', { bold: true, before: 120 }),
    docPara('VII) MAJOR EVENTS OF THE YEAR', { bold: true, before: 120 }),
    docPara('iv.     Name of the event\nv.      Date\nvi.     Guest\'s details\nvii.    Description of the event'),
    docPara('VIII)   EMINENT VISITORS:', { bold: true, before: 120 }),
  ];
}
