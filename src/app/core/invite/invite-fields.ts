import type { VerificationTypeKey } from '../models';

/**
 * The candidate's part of each verification form.
 *
 * Field keys are the backend's column names, the same ones the BGV console uses
 * (frontend/src/app/core/constants/verification-components.ts). Only the fields a
 * candidate can answer are here: vendor, QA, status, dates and remarks stay with
 * the operations team.
 */
export type InviteFieldKind =
  | 'text'
  | 'number'
  | 'email'
  | 'tel'
  | 'textarea'
  /** Date only, sent as `DD-MM-YYYY`. */
  | 'date'
  /** Fixed list of strings. */
  | 'select'
  /** `{ id, name }` from a master table, sent as `<key>_id`. */
  | 'ref'
  /** One file, sent as the stored upload path. */
  | 'file'
  /** Several files, sent as an array of upload paths. */
  | 'files';

/** Master tables a candidate form reads. */
export type InviteRefTable = 'countries' | 'states' | 'districts';

export interface InviteField {
  key: string;
  label: string;
  kind: InviteFieldKind;
  ref?: InviteRefTable;
  /** Ref options narrowed by another field, e.g. district by `state` → `?state_id=`. */
  parent?: { key: string; param: string };
  options?: readonly string[];
  placeholder?: string;
  hint?: string;
  required?: boolean;
  /** Regex the trimmed value must match, with the message shown when it doesn't. */
  pattern?: { regex: RegExp; message: string };
  /** Columns in the two-column grid; `2` is the full row. */
  span?: 2;
  autocomplete?: string;
  /** For file fields. */
  accept?: string;
  /** Lucide icon shown inside the input. Defaults by kind (see `fieldIcon`). */
  icon?: string;
  /** How a `select` is drawn: a dropdown (default), radio pills or icon cards. */
  display?: 'select' | 'radios' | 'cards';
  /** Shown but not editable, e.g. the email the invite was sent to. */
  readonly?: boolean;
}

export interface InviteSection {
  title: string;
  fields: InviteField[];
}

export interface InviteTypeConfig {
  sections: InviteSection[];
  /** The candidate can add more than one entry, e.g. several employers. */
  repeatable?: { noun: string; max: number };
}

// ---- options (same lists as the console's VERIFICATION_OPTIONS) -----------

export const OPTIONS = {
  gender: ['Male', 'Female', 'Other'],
  maritalStatus: ['Single', 'Married', 'Divorced', 'Widowed'],
  identityDocumentType: ['Aadhaar card', 'PAN card', 'Passport', 'Voter ID', 'Driving licence'],
  documentType: ['Aadhaar card', 'PAN card', 'Passport', 'Voter ID', 'Driving licence', 'Birth certificate', 'Other'],
  pccDocumentType: ['Aadhaar card', 'Passport', 'Voter ID', 'Driving licence', 'Ration card'],
  courseLevel: ['10th', '12th', 'Diploma', 'Undergraduate', 'Postgraduate', 'Doctorate'],
  courseStatus: ['Completed', 'Pursuing', 'Discontinued'],
  educationDiscipline: ['Arts', 'Commerce', 'Science', 'Engineering', 'Medicine', 'Law', 'Management', 'Other'],
  employmentType: ['Full-time', 'Part-time', 'Contract', 'Internship'],
  referenceType: ['Professional', 'Personal', 'Academic'],
} as const satisfies Record<string, readonly string[]>;

// ---- validation patterns -------------------------------------------------

const MOBILE = { regex: /^(\+91[\s-]?)?[6-9]\d{9}$/, message: 'Enter a 10-digit mobile number.' };
const PINCODE = { regex: /^\d{6}$/, message: 'Enter a 6-digit pincode.' };
const YEAR = { regex: /^(19|20)\d{2}$/, message: 'Enter a year like 2019.' };

const DOC_ACCEPT = 'image/jpeg,image/png,application/pdf';

// ---- field helpers -------------------------------------------------------

type Extra = Partial<InviteField>;
const text = (key: string, label: string, extra: Extra = {}): InviteField => ({ key, label, kind: 'text', ...extra });
const area = (key: string, label: string, extra: Extra = {}): InviteField => ({
  key,
  label,
  kind: 'textarea',
  span: 2,
  ...extra,
});
const date = (key: string, label: string, extra: Extra = {}): InviteField => ({ key, label, kind: 'date', ...extra });
const select = (key: string, label: string, options: readonly string[], extra: Extra = {}): InviteField => ({
  key,
  label,
  kind: 'select',
  options,
  ...extra,
});
const tel = (key: string, label: string, extra: Extra = {}): InviteField => ({
  key,
  label,
  kind: 'tel',
  pattern: MOBILE,
  placeholder: '98765 43210',
  ...extra,
});
const email = (key: string, label: string, extra: Extra = {}): InviteField => ({ key, label, kind: 'email', ...extra });
const file = (key: string, label: string, extra: Extra = {}): InviteField => ({
  key,
  label,
  kind: 'file',
  accept: DOC_ACCEPT,
  ...extra,
});
const files = (key: string, label: string, extra: Extra = {}): InviteField => ({
  key,
  label,
  kind: 'files',
  accept: DOC_ACCEPT,
  ...extra,
});

const state = (extra: Extra = {}): InviteField => ({ key: 'state', label: 'State', kind: 'ref', ref: 'states', ...extra });
const district = (extra: Extra = {}): InviteField => ({
  key: 'district',
  label: 'District',
  kind: 'ref',
  ref: 'districts',
  parent: { key: 'state', param: 'state_id' },
  hint: 'Pick a state first.',
  ...extra,
});
const country = (extra: Extra = {}): InviteField => ({
  key: 'country',
  label: 'Country',
  kind: 'ref',
  ref: 'countries',
  ...extra,
});
const pincode = (extra: Extra = {}): InviteField => text('pincode', 'Pincode', { pattern: PINCODE, placeholder: '400001', ...extra });

// ---- personal details (the employee record) ------------------------------

/** Step 1 for every invite. Keys are the `employees` columns plus parents' names. */
export const PERSONAL_SECTIONS: InviteSection[] = [
  {
    title: 'About you',
    fields: [
      text('first_name', 'First name', { required: true, autocomplete: 'given-name' }),
      text('last_name', 'Last name', { autocomplete: 'family-name' }),
      text('father_name', 'Father’s name', { required: true }),
      text('mother_name', 'Mother’s name'),
      select('gender', 'Gender', OPTIONS.gender, { required: true, display: 'radios', span: 2 }),
      date('date_of_birth', 'Date of birth', { required: true, autocomplete: 'bday' }),
      select('marital_status', 'Marital status', OPTIONS.maritalStatus, { icon: 'lucideHeart' }),
    ],
  },
  {
    title: 'Contact',
    fields: [
      email('email', 'Email', { hint: 'The address this invite was sent to.', autocomplete: 'email', readonly: true }),
      tel('mobile', 'Mobile number', { required: true, autocomplete: 'tel' }),
    ],
  },
];

// ---- the eight checks ----------------------------------------------------

export const INVITE_CONFIG: Record<VerificationTypeKey, InviteTypeConfig> = {
  identity: {
    repeatable: { noun: 'ID', max: 3 },
    sections: [
      {
        title: 'Document',
        fields: [
          select('document_type', 'Which ID are you uploading?', OPTIONS.identityDocumentType, { required: true, display: 'cards', span: 2 }),
          text('doc_number', 'ID number', { required: true, icon: 'lucideHash' }),
          text('name', 'Name on ID', { hint: 'Exactly as printed.' }),
          text('father_name', 'Father’s name on ID'),
          date('dob', 'Date of birth on ID'),
        ],
      },
      {
        title: 'Upload',
        fields: [
          file('front_file', 'Front side', { required: true }),
          file('back_file', 'Back side', { hint: 'Skip if the back is blank.' }),
        ],
      },
    ],
  },

  address: {
    sections: [
      {
        title: 'Address',
        fields: [
          area('current_address', 'Full address', {
            required: true,
            placeholder: 'House / flat, building, street, area',
            autocomplete: 'street-address',
          }),
          text('landmark', 'Landmark', { icon: 'lucideFlag', placeholder: 'e.g. Opposite the post office' }),
          state({ required: true }),
          district({ required: true }),
          pincode({ required: true }),
          text('post_office', 'Post office'),
          text('nearest_police_station', 'Nearest police station'),
          text('duration_of_stay', 'Living here for', { placeholder: 'e.g. 3 years', required: true }),
        ],
      },
      {
        title: 'Someone at this address',
        fields: [
          text('reference_name', 'Name', { hint: 'A family member or neighbour we can ask.' }),
          tel('reference_number', 'Mobile number'),
          text('reference_relation', 'Relation to you', { placeholder: 'e.g. Mother' }),
        ],
      },
      {
        title: 'Proof of address',
        fields: [
          file('proof_file', 'Address proof', {
            required: true,
            hint: 'A utility bill, rent agreement or bank statement from the last 3 months.',
          }),
        ],
      },
    ],
  },

  education: {
    repeatable: { noun: 'qualification', max: 5 },
    sections: [
      {
        title: 'Institution',
        fields: [
          text('college_name', 'College / school name', { required: true, span: 2, icon: 'lucideLandmark' }),
          text('institute', 'University / board'),
          country(),
        ],
      },
      {
        title: 'Course',
        fields: [
          text('course_name', 'Course name', { required: true, placeholder: 'e.g. B.Com' }),
          select('course_level', 'Level', OPTIONS.courseLevel, { required: true }),
          select('course_status', 'Status', OPTIONS.courseStatus, { required: true }),
          select('education_discipline', 'Discipline', OPTIONS.educationDiscipline),
          text('enrollment_number', 'Enrollment / roll number', { required: true }),
          text('cgpa', 'CGPA / percentage'),
          text('passing_year', 'Passing year', { pattern: YEAR, placeholder: 'YYYY' }),
        ],
      },
      {
        title: 'Documents',
        fields: [
          file('degree_file', 'Degree / certificate', { required: true }),
          file('marksheet_file', 'Final marksheet'),
        ],
      },
    ],
  },

  employment: {
    repeatable: { noun: 'employer', max: 5 },
    sections: [
      {
        title: 'Company',
        fields: [
          text('company_name', 'Company name', { required: true, span: 2, icon: 'lucideBuilding2' }),
          select('employment_type', 'Employment type', OPTIONS.employmentType, { required: true }),
          country(),
        ],
      },
      {
        title: 'Your role',
        fields: [
          text('employee_code', 'Employee ID'),
          text('designation', 'Designation', { required: true }),
          text('department', 'Department'),
          text('salary', 'Last drawn salary (CTC)', { placeholder: 'e.g. 6,00,000 per year' }),
          date('joining_date', 'Joining date', { required: true }),
          date('last_date', 'Last working day', { hint: 'Leave blank if you still work here.' }),
        ],
      },
      {
        title: 'Reporting manager',
        fields: [
          text('supervisor_name', 'Name'),
          text('supervisor_title', 'Designation'),
          tel('supervisor_number', 'Mobile number'),
          email('supervisor_email', 'Email'),
        ],
      },
      {
        title: 'HR contact',
        fields: [text('hr_name', 'Name'), tel('hr_number', 'Mobile number'), email('hr_email', 'Email')],
      },
      {
        title: 'Documents',
        fields: [
          file('appointment_letter_file', 'Appointment letter'),
          file('resignation_letter_file', 'Relieving / resignation letter'),
          files('payslips', 'Latest payslips', { hint: 'Up to 3 months.' }),
        ],
      },
    ],
  },

  reference: {
    repeatable: { noun: 'reference', max: 3 },
    sections: [
      {
        title: 'Referee',
        fields: [
          select('reference_type', 'Type', OPTIONS.referenceType, { required: true }),
          text('reference_name', 'Full name', { required: true }),
          text('reference_company_name', 'Company'),
          text('association_with_reference', 'How you know them', { placeholder: 'e.g. Former manager' }),
          text('known_since', 'Known since', { pattern: YEAR, placeholder: 'YYYY' }),
          tel('reference_number', 'Mobile number', { required: true }),
          email('reference_email', 'Email'),
        ],
      },
    ],
  },

  pcc: {
    sections: [
      {
        title: 'Address for police verification',
        fields: [
          area('address', 'Full address', { required: true }),
          state({ required: true }),
          district({ required: true }),
          text('landmark', 'Landmark'),
          pincode({ required: true }),
          text('police_station', 'Police station'),
          date('residing_from', 'Living here since', { required: true }),
          date('residing_to', 'Living here until', { hint: 'Leave blank if you still live here.' }),
        ],
      },
      {
        title: 'Local area',
        fields: [
          text('sub_division', 'Sub division'),
          text('tehsil', 'Tehsil / taluka / mandal'),
          text('block', 'Block'),
          text('patwar_circle', 'Patwar circle'),
        ],
      },
      {
        title: 'Documents',
        fields: [
          select('document_type', 'ID you are submitting', OPTIONS.pccDocumentType, { required: true }),
          file('photo_file', 'Passport-size photo', { required: true, accept: 'image/jpeg,image/png' }),
          file('signature_file', 'Signature', { required: true, accept: 'image/jpeg,image/png' }),
          file('birth_certificate_file', 'Birth certificate'),
        ],
      },
    ],
  },

  icr: {
    sections: [
      {
        title: 'Address',
        fields: [
          area('address', 'Full address', { required: true }),
          text('landmark', 'Landmark'),
          state({ required: true }),
          district({ required: true }),
          pincode({ required: true }),
        ],
      },
      {
        title: 'ID proof',
        fields: [file('front_file', 'Front side', { required: true }), file('back_file', 'Back side')],
      },
    ],
  },

  document: {
    repeatable: { noun: 'document', max: 5 },
    sections: [
      {
        title: 'Document',
        fields: [
          select('document_type', 'Type', OPTIONS.documentType, { required: true }),
          text('doc_number', 'Document number', { required: true, icon: 'lucideHash' }),
          text('name', 'Name on document'),
          text('issuing_authority', 'Issued by'),
          date('issue_date', 'Date of issue'),
          date('expiry_date', 'Date of expiry'),
        ],
      },
      {
        title: 'Upload',
        fields: [file('front_file', 'Front side', { required: true }), file('back_file', 'Back side')],
      },
    ],
  },
};

export function sectionFields(sections: InviteSection[]): InviteField[] {
  return sections.flatMap(s => s.fields);
}

/** Icon inside the input, from the field or its kind; null for none. */
export function fieldIcon(f: InviteField): string | null {
  if (f.icon) return f.icon;
  if (/(^|_)name$/.test(f.key)) return 'lucideUser';
  switch (f.kind) {
    case 'date':
      return 'lucideCalendar';
    case 'email':
      return 'lucideMail';
    default:
      return null;
  }
}

/** Icons for the ID-type cards. */
export const OPTION_ICONS: Record<string, string> = {
  'Aadhaar card': 'lucideIdCard',
  'PAN card': 'lucideIdCard',
  Passport: 'lucideBookUser',
  'Voter ID': 'lucideVote',
  'Driving licence': 'lucideCar',
};

/** Section header icons, by section title. */
export const SECTION_ICONS: Record<string, string> = {
  'About you': 'lucideUsers',
  Contact: 'lucidePhone',
  Document: 'lucideFileText',
  Upload: 'lucideUpload',
  Address: 'lucideHouse',
  'Address for police verification': 'lucideHouse',
  'Someone at this address': 'lucideUsers',
  'Proof of address': 'lucideFileText',
  Institution: 'lucideLandmark',
  Course: 'lucideGraduationCap',
  Documents: 'lucidePaperclip',
  Company: 'lucideBuilding2',
  'Your role': 'lucideBriefcase',
  'Reporting manager': 'lucideUser',
  'HR contact': 'lucidePhone',
  Referee: 'lucideUserCheck',
  'Local area': 'lucideMapPin',
  'ID proof': 'lucideIdCard',
};
