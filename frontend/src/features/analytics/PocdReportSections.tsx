const td = 'border border-black px-2 py-1 text-[13px] text-black';
const tdL = `${td} text-left`;
const tdC = `${td} text-center`;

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

export function PocdReportHeader({ title }: { title: string }) {
  return (
    <div className="font-serif text-black space-y-3">
      <div className="text-center border-b-2 border-black pb-2">
        <p className="text-[15px]">संप्रेषणविकृतिरोकथामविभाग</p>
        <p className="text-[15px] font-bold">DEPARTMENT OF PREVENTION OF COMMUNICATION DISORDERS</p>
      </div>
      <p className="text-center font-bold text-[15px]">महीनेकेविवरण / {title}</p>

      <div className="space-y-2 pt-2">
        <p className="font-bold text-[14px]">I) ACADEMIC ACTIVITIES</p>
        <p className="text-[13px] pl-4">A) Clinical Observation Posting of Students</p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <tbody>
              <tr><td colSpan={3} className={`${tdL} font-bold`}>Internal (AIISH)</td></tr>
              <tr>
                <td className={`${tdL} font-bold`}>Class</td>
                <td className={`${tdC} font-bold`}>No. of students Newly posted</td>
                <td className={`${tdC} font-bold`}>No. of Students continuing</td>
              </tr>
              {['I M.Sc. (SLP) students', 'I M.Sc. (Audiology) students', 'BASLP Internship students', 'II BASLP students', 'III BASLP students'].map((c) => (
                <tr key={c}><td className={tdL}>{c}</td><td className={tdC} /><td className={tdC} /></tr>
              ))}
              <tr><td className={`${tdL} font-bold`}>Total</td><td className={tdC} /><td className={tdC} /></tr>
              <tr><td colSpan={3} className={`${tdC} font-bold`}>External</td></tr>
              {['BASLP Student (Intern)', 'B.Sc. (Spl. Ed) students of AIISH', 'PG ENT Students', 'MSW Students'].map((c) => (
                <tr key={c}><td className={tdL}>{c}</td><td className={tdC} /><td className={tdC} /></tr>
              ))}
              <tr><td className={`${tdL} font-bold`}>Total</td><td className={tdC} /><td className={tdC} /></tr>
            </tbody>
          </table>
        </div>

        <p className="text-[13px] pl-4 pt-2">B) Seminars/Conferences/Workshops/Training Programs Organized:</p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {['Date', 'Seminars/ Conferences/ Workshop and Conducted by', 'Theme/Topic', 'Coordinator', 'Objectives', 'Target Audience', 'Number of Participants'].map((h) => (
                  <th key={h} className={`${tdC} font-bold`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>{Array.from({ length: 7 }).map((_, i) => <td key={i} className={`${tdC} h-7`} />)}</tr>
            </tbody>
          </table>
        </div>
        <p className="font-bold text-[13px]">Glimpses:</p>

        <p className="text-[13px] pl-4 pt-2">C) Staff Enrichment /In-house training Programmes (For own staff members):</p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {['Sl. No.', 'Date', 'Title of Presentation', 'Presenters', 'No of Staff attended'].map((h) => (
                  <th key={h} className={`${tdC} font-bold`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[0, 1].map((r) => (
                <tr key={r}>{Array.from({ length: 5 }).map((_, i) => <td key={i} className={`${tdC} h-7`} />)}</tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="text-[13px] space-y-0.5 pl-4 pt-2">
          <p>D) Guest Lectures/ Invited Talks Organized</p>
          <p>E) Additional Academic Services rendered by the Faculty and Staff</p>
          <div className="pl-6 space-y-0.5">
            <p>a. Invited Talks delivered:</p>
            <p>b. Curriculum Development</p>
            <p>c. Development of Materials to Support Learning</p>
            <p>d. Service in Academic bodies such as BOS, BOI, Academic Council etc.</p>
            <p>e. Participation in Committees/ Taskforces and Panels set up by other organizations/agencies.</p>
            <p>f. Mentorship</p>
            <p>g. Any Other (Please Specify)</p>
          </div>
        </div>

        <p className="font-bold text-[14px] pt-2">II) RESEARCH ACTIVITIES</p>
        <div className="text-[13px] pl-6 space-y-0.5">
          {[
            'A) Extramural Research Projects',
            'B) Postgraduate Research Completed',
            'C) Postgraduate Research Ongoing:',
            'D) Research Papers presented at National/International Conferences/ Seminars',
            'E) Research Papers Published in Journals',
            'F) Papers published in Conference/Seminar Proceedings',
            'G) Books published',
            'H) Book chapters published',
            'I) Books/Manuals/Seminar Proceedings edited',
            'J) Journal Editorship',
            'K) Scholarly Reviewing of Journal Articles / Conference Papers/Research Projects',
          ].map((x) => <p key={x}>{x}</p>)}
        </div>

        <p className="font-bold text-[14px] pt-2">III) EXTENSION ACTIVITIES</p>
      </div>
    </div>
  );
}

export function PocdReportFooter() {
  return (
    <div className="font-serif text-black space-y-4 pt-2">
      <p className="text-[13px] pl-4">Total no. of identified babies rehabilitated</p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th rowSpan={2} className={tdC}>Centers</th>
              <th colSpan={3} className={tdC}>Total rehabilitated</th>
            </tr>
            <tr>
              <th className={tdC}>Hearing aids/CI</th>
              <th className={tdC}>Total undergoing therapy</th>
              <th className={tdC}>ENT</th>
            </tr>
          </thead>
          <tbody>
            {['POCD AIISH', 'OSC', 'NBS'].map((c) => (
              <tr key={c}><td className={tdC}>{c}</td><td className={tdC} /><td className={tdC} /><td className={tdC} /></tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="text-[13px] pl-4 space-y-1">
        <p>A) Camp-based screening: Nil</p>
        <p>B) Elderly Screening:</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th rowSpan={2} className={tdC}>Date</th>
              <th rowSpan={2} className={tdC}>Name of the place</th>
              <th rowSpan={2} className={tdC}>Total screened</th>
              <th colSpan={4} className={tdC}>Total identified with communication disorders</th>
              <th rowSpan={2} className={tdC}>Total rehabilitated for communication disorders</th>
            </tr>
            <tr>
              <th className={tdC}>Hearing loss</th>
              <th className={tdC}>Speech language</th>
              <th className={tdC}>cognitive disorders</th>
              <th className={tdC}>swallowing disorders</th>
            </tr>
          </thead>
          <tbody>
            <tr>{Array.from({ length: 8 }).map((_, i) => <td key={i} className={`${tdC} h-7`} />)}</tr>
          </tbody>
        </table>
      </div>

      <p className="text-[13px] pl-4">C) Bedside Screening in the hospitals</p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th rowSpan={2} className={`${tdC} font-bold`}>Hospital</th>
              <th rowSpan={2} className={`${tdC} font-bold`}>Total screened</th>
              <th colSpan={5} className={`${tdC} font-bold`}>Total referred</th>
            </tr>
            <tr>
              <th className={tdC}>Cognitive Communication disorder</th>
              <th className={tdC}>Language disorder</th>
              <th className={tdC}>Motor Speech disorder</th>
              <th className={tdC}>Swallowing disorder</th>
              <th className={tdC}>Multiple disorders</th>
            </tr>
          </thead>
          <tbody>
            <tr><td className={`${tdL} font-bold`}>K R Hospital</td>{Array.from({ length: 6 }).map((_, i) => <td key={i} className={tdC} />)}</tr>
            <tr><td className={`${tdL} font-bold`}>Total</td>{Array.from({ length: 6 }).map((_, i) => <td key={i} className={tdC} />)}</tr>
          </tbody>
        </table>
      </div>

      <p className="text-[13px] pl-4">Total no. of identified adults rehabilitated:</p>
      <table className="w-full border-collapse">
        <thead>
          <tr><th className={tdC}>Centers</th><th className={tdC}>Total rehabilitated(Hearing aids/CI)</th></tr>
        </thead>
        <tbody>
          <tr><td className={tdC}>POCD AIISH</td><td className={tdC} /></tr>
        </tbody>
      </table>

      <div className="text-[13px] pl-4 space-y-1">
        <p>D) Industrial Screening:</p>
        <p>Industrial Follow-up: Nil</p>
        <p>E) School Screening: Nil</p>
        <p>F) Assessment and Rehabilitation Services at the Outreach Service Centers</p>
      </div>

      <p className="text-[13px] pl-4">Assessment ({OSC_NAMES.length} OSCs)</p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th rowSpan={2} className={tdC}>SL no.</th>
              <th rowSpan={2} className={`${tdC} font-bold`}>OSC</th>
              <th colSpan={2} className={`${tdC} font-bold`}>Total Cases Registered</th>
              <th rowSpan={2} className={tdC}>Audiological Evaluation</th>
              <th rowSpan={2} className={tdC}>SLP Evaluation</th>
              <th rowSpan={2} className={tdC}>ENT</th>
            </tr>
            <tr>
              <th className={tdC}>New</th>
              <th className={tdC}>Follow up</th>
            </tr>
          </thead>
          <tbody>
            {OSC_NAMES.map((name, i) => (
              <tr key={name}>
                <td className={tdC}>{i + 1}.</td>
                <td className={tdL}>{name}</td>
                <td className={tdC} /><td className={tdC} /><td className={tdC} /><td className={tdC} /><td className={tdC} />
              </tr>
            ))}
            <tr><td className={tdC} /><td className={`${tdC} font-bold`}>Total</td><td className={tdC} /><td className={tdC} /><td className={tdC} /><td className={tdC} /><td className={tdC} /></tr>
          </tbody>
        </table>
      </div>

      <div className="text-[13px] space-y-1 pt-2">
        <p>G) Orientation and Sensitization Programs (POCD / OSC / NBS & Target group beneficiaries)</p>
        <p>H) Radio programmes | I) Social media based Public Education & Other Activities | J) TV Programmes</p>
        <p className="font-bold pt-2">IV) CENTRAL FACILITIES (Public Information Activities & Material Development)</p>
        <p className="font-bold">V) AWARDS AND HONORS RECEIVED BY FACULTY AND STAFF</p>
        <p className="font-bold">VI) OBSERVATION OF COMMEMORATIVE DAYS</p>
        <p className="font-bold">VII) MAJOR EVENTS OF THE YEAR</p>
        <p className="font-bold">VIII) EMINENT VISITORS</p>
      </div>
    </div>
  );
}
