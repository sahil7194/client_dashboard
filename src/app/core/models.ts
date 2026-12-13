/** `{ id, name }` references the API returns for every *_id relation. */
export interface Ref {
  id: number;
  name: string;
}

/** The eight background checks (same keys as the BGV console and API). */
export type VerificationTypeKey =
  | 'identity'
  | 'address'
  | 'icr'
  | 'education'
  | 'employment'
  | 'reference'
  | 'pcc'
  | 'document';

export interface VerificationTypeMeta {
  key: VerificationTypeKey;
  label: string;
  /** Step title shown to the candidate. */
  title: string;
  /** One line under the step title. */
  description: string;
  /** Lucide icon name registered in app.config.ts. */
  icon: string;
  /** Tinted icon tile, same colours as the console. */
  tileClass: string;
  iconClass: string;
}

/** In the order the candidate fills them in. */
export const VERIFICATION_TYPES: readonly VerificationTypeMeta[] = [
  {
    key: 'identity',
    label: 'Identity',
    title: 'Identity proof',
    description: 'A government ID that shows your name and date of birth.',
    icon: 'lucideIdCard',
    tileClass: 'bg-[#e9f2ff]',
    iconClass: 'text-[#0065ff]',
  },
  {
    key: 'address',
    label: 'Address',
    title: 'Current address',
    description: 'Where you live now. Someone may visit to confirm it.',
    icon: 'lucideMapPin',
    tileClass: 'bg-[#e6fcff]',
    iconClass: 'text-[#00849a]',
  },
  {
    key: 'education',
    label: 'Education',
    title: 'Education',
    description: 'Your highest qualification first. Add more if asked.',
    icon: 'lucideGraduationCap',
    tileClass: 'bg-[#f0edff]',
    iconClass: 'text-[#5243aa]',
  },
  {
    key: 'employment',
    label: 'Employment',
    title: 'Employment history',
    description: 'Your current or most recent employer first.',
    icon: 'lucideBriefcase',
    tileClass: 'bg-[#e3fcef]',
    iconClass: 'text-[#00875a]',
  },
  {
    key: 'reference',
    label: 'Reference',
    title: 'References',
    description: 'People who know your work and can be contacted.',
    icon: 'lucideUserCheck',
    tileClass: 'bg-[#fff7e6]',
    iconClass: 'text-[#b76e00]',
  },
  {
    key: 'pcc',
    label: 'PCC',
    title: 'Police clearance',
    description: 'Details the police need to issue a clearance certificate.',
    icon: 'lucideShieldUser',
    tileClass: 'bg-[#fff1ed]',
    iconClass: 'text-[#de350b]',
  },
  {
    key: 'icr',
    label: 'ICR',
    title: 'Court record check',
    description: 'The address used to search civil and criminal court records.',
    icon: 'lucideScale',
    tileClass: 'bg-[#ebecf0]',
    iconClass: 'text-[#42526e]',
  },
  {
    key: 'document',
    label: 'Document',
    title: 'Other documents',
    description: 'Any other document your employer asked for.',
    icon: 'lucideFileText',
    tileClass: 'bg-[#ffecf6]',
    iconClass: 'text-[#ae2e6b]',
  },
];

export function verificationType(key: VerificationTypeKey): VerificationTypeMeta {
  return VERIFICATION_TYPES.find(t => t.key === key)!;
}
