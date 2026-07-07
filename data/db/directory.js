// Seed: directory schema — staff, residents, family/contacts, providers.
// Shapes mirror AnnalogDatabase (directory.caregiver / resident / party / resident_party_role).

export const STAFF = [
  { id: 'ad1', care_setting_id: 'cs1', given_name: 'Noelani', family_name: 'Akana', email: 'noelani@halealoha.example', phone: '808-555-0100', role_title: 'Administrator', hired_on: '2019-02-04', role: 'admin', photo_color: '#6A1B9A', active: true },
  { id: 'ad2', care_setting_id: 'cs1', given_name: 'David', family_name: 'Chun', email: 'david@halealoha.example', phone: '808-555-0101', role_title: 'Assistant Administrator', hired_on: '2021-06-15', role: 'admin', photo_color: '#283593', active: true },
  { id: 'cg1', care_setting_id: 'cs1', given_name: 'Malia', family_name: 'Kahale', email: 'malia@halealoha.example', phone: '808-555-0142', role_title: 'Lead Caregiver', hired_on: '2023-04-17', role: 'caregiver', photo_color: '#00695C', active: true },
  { id: 'cg2', care_setting_id: 'cs1', given_name: 'Keola', family_name: 'Silva', email: 'keola@halealoha.example', phone: '808-555-0143', role_title: 'Caregiver', hired_on: '2024-01-08', role: 'caregiver', photo_color: '#4527A0', active: true },
  { id: 'cg3', care_setting_id: 'cs1', given_name: 'Ana', family_name: 'Reyes', email: 'ana@halealoha.example', phone: '808-555-0144', role_title: 'Caregiver (Float)', hired_on: '2024-09-23', role: 'caregiver', photo_color: '#AD1457', active: true },
  { id: 'cg4', care_setting_id: 'cs1', given_name: 'Sam', family_name: 'Nakoa', email: 'sam@halealoha.example', phone: '808-555-0145', role_title: 'Night Caregiver', hired_on: '2022-11-30', role: 'caregiver', photo_color: '#37474F', active: true },
];

const addr = (line1, city = 'Hilo', postal_code = '96720') => ({ line1, city, state: 'HI', postal_code });

export const RESIDENTS = [
  { id: 'r1', care_setting_id: 'cs1', given_name: 'Eleanor', family_name: 'Watanabe', nickname: 'Ellie', dob: '1941-03-22', sex: 'female', gender: 'female', email: null, phone: '808-555-0101', mailing_address: addr('12 Plumeria Ln'), photo_color: '#8E24AA' },
  { id: 'r2', care_setting_id: 'cs1', given_name: 'Harold', family_name: 'Mendes', nickname: 'Hal', dob: '1938-11-04', sex: 'male', gender: 'male', email: null, phone: null, mailing_address: addr('88 Koa St'), photo_color: '#5D4037' },
  { id: 'r3', care_setting_id: 'cs1', given_name: 'Grace', family_name: 'Alvarez', nickname: null, dob: '1946-07-30', sex: 'female', gender: 'female', email: 'gracea@example.com', phone: '808-555-0134', mailing_address: addr('5 Ohia Ave', 'Keaau', '96749'), photo_color: '#00838F' },
  { id: 'r4', care_setting_id: 'cs1', given_name: 'Thomas', family_name: 'Ikeda', nickname: 'Tom', dob: '1935-01-15', sex: 'male', gender: 'male', email: null, phone: null, mailing_address: addr('210 Banyan Dr'), photo_color: '#455A64' },
  { id: 'r5', care_setting_id: 'cs1', given_name: 'Dorothy', family_name: 'Nakamura', nickname: 'Dot', dob: '1943-09-09', sex: 'female', gender: 'female', email: null, phone: '808-555-0177', mailing_address: addr('47 Lehua St'), photo_color: '#C2185B' },
  { id: 'r6', care_setting_id: 'cs1', given_name: 'Ruth', family_name: 'Kealoha', nickname: null, dob: '1940-05-18', sex: 'female', gender: 'female', email: null, phone: null, mailing_address: addr('9 Naio Pl'), photo_color: '#6A1B9A' },
  { id: 'r7', care_setting_id: 'cs1', given_name: 'George', family_name: 'Fonseca', nickname: null, dob: '1937-08-02', sex: 'male', gender: 'male', email: null, phone: '808-555-0188', mailing_address: addr('301 Kilauea Ave'), photo_color: '#2E7D32' },
  { id: 'r8', care_setting_id: 'cs1', given_name: 'Betty', family_name: 'Oshiro', nickname: 'Bets', dob: '1944-12-25', sex: 'female', gender: 'female', email: null, phone: null, mailing_address: addr('76 Mohouli St'), photo_color: '#EF6C00' },
  // r9 is the admissions-pipeline prospect — no bed/presence/care plan yet.
  { id: 'r9', care_setting_id: 'cs1', given_name: 'Walter', family_name: 'Pang', nickname: null, dob: '1942-10-11', sex: 'male', gender: 'male', email: null, phone: '808-555-0199', mailing_address: addr('14 Ainaola Dr'), photo_color: '#1565C0' },
];

// Two people per resident r1..r8: even index = emergency contact, odd = family. 4th element = POA.
const FAMILY = [
  ['r1', 'Susan Watanabe-Lee', 'daughter', true], ['r1', 'Mark Watanabe', 'son', false],
  ['r2', 'Carla Mendes', 'daughter', true], ['r2', 'Rico Mendes', 'son', false],
  ['r3', 'Luis Alvarez', 'son', false], ['r3', 'Maria Alvarez-Kim', 'daughter', false],
  ['r4', 'Jean Ikeda', 'wife', true], ['r4', 'Ken Ikeda', 'son', false],
  ['r5', 'Alan Nakamura', 'son', false], ['r5', 'Joy Nakamura', 'daughter-in-law', false],
  ['r6', 'Pua Kealoha', 'niece', true], ['r6', 'Moke Kealoha', 'nephew', false],
  ['r7', 'Tina Fonseca', 'daughter', false], ['r7', 'Paulo Fonseca', 'son', false],
  ['r8', 'Gail Oshiro-Tam', 'daughter', true], ['r8', 'Roy Oshiro', 'son', false],
];

export const PARTIES = FAMILY.map(([, name, relationship], i) => ({
  id: `p${i + 1}`, kind: 'person', name, relationship,
  phone: `808-555-02${String(10 + i)}`, email: null,
}));

export const PROVIDERS = [
  { id: 'pr1', name: 'Dr. Lisa Kim', npi: '1234567890', specialty: 'Geriatrics', phone: '808-555-0200' },
  { id: 'pr2', name: 'Dr. Ravi Patel', npi: '1098765432', specialty: 'Internal Medicine', phone: '808-555-0201' },
];

export const RESIDENT_PARTY_ROLES = [
  ...FAMILY.map(([rid], i) => ({
    id: `rpr${i + 1}`, resident_id: rid, party_id: `p${i + 1}`,
    role: i % 2 === 0 ? 'emergency_contact' : 'family',
  })),
  ...FAMILY.map(([rid, , , poa], i) =>
    (poa ? { id: `rpr-poa-${i + 1}`, resident_id: rid, party_id: `p${i + 1}`, role: 'poa' } : null))
    .filter(Boolean),
  // party_id holds a provider id for preferred_provider rows (api/residents.js resolves it in `providers`).
  ...RESIDENTS.filter((r) => r.id !== 'r9').map((r, i) => ({
    id: `rpr-pp-${r.id}`, resident_id: r.id, party_id: i % 2 === 0 ? 'pr1' : 'pr2', role: 'preferred_provider',
  })),
];
