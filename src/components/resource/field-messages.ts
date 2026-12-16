// What a form says under a field. Rules are written in English once; staff reading Nepali get the
// same rule by its English, and the field's name is put in front when the form has it.
const NEPALI: Readonly<Record<string, string>> = {
  'Start with a capital letter; use A–Z, 0–9 or _':
    'ठूलो अक्षरबाट सुरु गर्नुहोस्; A–Z, 0–9 वा _ मात्र',
  'Lower-case words joined by hyphens': 'साना अक्षरका शब्द, बीचमा - राखेर',
  'An amount such as 450 or 450.50': '450 वा 450.50 जस्तो रकम',
  'A percentage such as 10 or 12.5': '10 वा 12.5 जस्तो प्रतिशत',
  'A whole number': 'पूरा संख्या',
  'A web address starting with https://': 'https:// बाट सुरु हुने web ठेगाना',
  'Choose an image': 'फोटो छान्नुहोस्',
  'A time such as 09:30': '09:30 जस्तो समय',
  'A colour such as #ffffff': '#ffffff जस्तो रंग',
  'An amount up to 10,00,00,000': '10,00,00,000 सम्मको रकम',
  'A percentage from 0 to 100': '0 देखि 100 सम्मको प्रतिशत',
  'A smaller whole number': 'सानो पूरा संख्या',
  'Digits only, such as 9801234567': 'अंक मात्र, जस्तै 9801234567',
  'A PAN is 9 digits': 'PAN 9 अंकको हुन्छ',
  '4 to 8 digits, such as 33074100': '4 देखि 8 अंक, जस्तै 33074100',
  'Capital letters, digits or -, such as KAP-050': 'ठूलो अक्षर, अंक वा -, जस्तै KAP-050',
  'Capital letters, digits or -, such as PANDIT-RAM': 'ठूलो अक्षर, अंक वा -, जस्तै PANDIT-RAM',
  'An amount such as 50 or 0.5': '50 वा 0.5 जस्तो परिमाण',
  'An amount such as 2 or 1.5': '2 वा 1.5 जस्तो परिमाण',
  'An amount such as 10 or 0.5': '10 वा 0.5 जस्तो परिमाण',
  'An amount such as 150 or -150': '150 वा -150 जस्तो रकम',
  'A quantity such as 10 or 2.5': '10 वा 2.5 जस्तो परिमाण',
  'A quantity such as 12 or 1.5': '12 वा 1.5 जस्तो परिमाण',
  'A site path such as /kits, or an https:// address':
    '/kits जस्तो site को path, वा https:// ठेगाना',
  '1 to 8 capital letters, such as H': '1 देखि 8 ठूला अक्षर, जस्तै H',
  '2 to 6 capital letters or digits, starting with a letter':
    '2 देखि 6 ठूला अक्षर वा अंक, अक्षरबाट सुरु',
  'At least 8 characters': 'कम्तीमा 8 अक्षर',
  'That is what the system already has': 'प्रणालीमा पहिल्यै यही संख्या छ',
  'None available at this branch': 'यो शाखामा स्टक छैन',
};

const nepali = () => globalThis.document?.documentElement.lang === 'ne';

// A rule's message in the panel's language.
function translate(message: string): string {
  if (!nepali()) return message;
  const atMost = /^At most (\d+) characters$/.exec(message);
  if (atMost) return `बढीमा ${atMost[1]} अक्षर`;
  const only = /^Only (.+) available at this branch$/.exec(message);
  if (only) return `यो शाखामा ${only[1]} मात्र छ`;
  return NEPALI[message] ?? message;
}

export function fieldProblem(message: string, label?: string): string {
  if (message === 'Required' || message === 'Pick at least one') {
    const pick = message !== 'Required';
    if (nepali()) {
      if (!label) return pick ? 'कम्तीमा एउटा छान्नुहोस्' : 'आवश्यक';
      return pick ? `${label}: कम्तीमा एउटा छान्नुहोस्` : `${label} आवश्यक छ`;
    }
    if (!label) return message;
    return pick ? `${label}: pick at least one` : `${label} is required`;
  }
  return label ? `${label}: ${translate(message)}` : translate(message);
}

// The API's own word on a field, which comes in English only.
export function apiFieldProblem(message: string, label: string): string {
  return nepali() ? `${label} मिलेन (${message})` : `${label}: ${message}`;
}
