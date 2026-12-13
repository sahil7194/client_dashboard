/** The eight background checks, with the icon and tint each keeps across the app. */
export type CheckType = 'identity' | 'education' | 'address' | 'employment' | 'icr' | 'pcc' | 'reference' | 'document';

export interface CheckTypeMeta {
  key: CheckType;
  label: string;
  /** Short column header. */
  short: string;
  /** Lucide icon registered in icons.ts. */
  icon: string;
  /** Tile background, icon colour and bar colour. */
  tile: string;
  ink: string;
  bar: string;
}

export const CHECK_TYPES: readonly CheckTypeMeta[] = [
  { key: 'identity', label: 'Identity', short: 'ID', icon: 'lucideIdCard', tile: '#e9f2ff', ink: '#0065ff', bar: '#0065ff' },
  { key: 'education', label: 'Education', short: 'Edu', icon: 'lucideGraduationCap', tile: '#f0edff', ink: '#5243aa', bar: '#6554c0' },
  { key: 'address', label: 'Address', short: 'Addr', icon: 'lucideMapPin', tile: '#e6fcff', ink: '#00849a', bar: '#00b8d9' },
  { key: 'employment', label: 'Employment', short: 'Emp', icon: 'lucideBriefcase', tile: '#e3fcef', ink: '#00875a', bar: '#36b37e' },
  { key: 'icr', label: 'ICR', short: 'ICR', icon: 'lucideScale', tile: '#ebecf0', ink: '#42526e', bar: '#6b778c' },
  { key: 'pcc', label: 'PCC', short: 'PCC', icon: 'lucideShieldUser', tile: '#fff1ed', ink: '#de350b', bar: '#ff7452' },
  { key: 'reference', label: 'Reference', short: 'Ref', icon: 'lucideUserCheck', tile: '#fff7e6', ink: '#b76e00', bar: '#ffab00' },
  { key: 'document', label: 'Document', short: 'Doc', icon: 'lucideFileText', tile: '#ffecf6', ink: '#ae2e6b', bar: '#e774bb' },
];

export function checkType(key: CheckType): CheckTypeMeta {
  return CHECK_TYPES.find(t => t.key === key)!;
}

export function isCheckType(key: string): key is CheckType {
  return CHECK_TYPES.some(t => t.key === key);
}

/** Check types a lot asks for, from its `settings.verifications` (`<type>_verification` keys). */
export function lotCheckTypes(settings: { verifications?: Record<string, unknown> } | null | undefined): CheckTypeMeta[] {
  const keys = Object.keys(settings?.verifications ?? {}).map(k => k.replace(/_verifications?$/, ''));
  return CHECK_TYPES.filter(t => keys.includes(t.key));
}
