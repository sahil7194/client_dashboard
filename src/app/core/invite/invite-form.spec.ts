import { INVITE_CONFIG, sectionFields } from './invite-fields';
import { buildGroup, displayValue, errorText, toApiDate, toBody } from './invite-form';

describe('invite form helpers', () => {
  const employment = sectionFields(INVITE_CONFIG.employment.sections);
  const address = sectionFields(INVITE_CONFIG.address.sections);

  it('converts date input values to the API format', () => {
    expect(toApiDate('2024-03-07')).toBe('07-03-2024');
    expect(toApiDate('')).toBeNull();
  });

  it('shapes a body like the console: refs as _id, blanks as null', () => {
    const raw = buildGroup(address).getRawValue();
    raw['state'] = { id: 4, name: 'Maharashtra' };
    raw['current_address'] = '  12 Lake Road ';
    const body = toBody(address, raw);
    expect(body['state_id']).toBe(4);
    expect(body['state']).toBeUndefined();
    expect(body['current_address']).toBe('12 Lake Road');
    expect(body['landmark']).toBeNull();
  });

  it('sends files as stored paths', () => {
    const files = employment.find(f => f.kind === 'files' || f.kind === 'file')!;
    const raw = { [files.key]: files.kind === 'files' ? ['uploads/abc-letter.pdf'] : 'uploads/abc-letter.pdf' };
    expect(toBody([files], raw)[files.key]).toEqual(raw[files.key]);
  });

  it('marks required fields and explains them', () => {
    const g = buildGroup(employment);
    const req = employment.find(f => f.required && f.kind === 'text')!;
    expect(g.controls[req.key].invalid).toBe(true);
    expect(errorText(req, g.controls[req.key].errors)).toMatch(/^Enter your /);
  });

  it('shows upload names without the stored prefix', () => {
    const file = { key: 'f', label: 'File', kind: 'file' as const };
    expect(displayValue(file, 'uploads/0123456789abcdef01234567-degree.pdf')).toBe('degree.pdf');
  });
});
