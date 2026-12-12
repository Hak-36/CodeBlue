import { supabase } from '../supabaseClient';

export interface PrescriptionCheckResult {
  requiresPrescription: boolean;
  matchedTerm: string | null;
  category: string | null;
}

const RESTRICTED_DRUG_GROUPS: Array<{ category: string; terms: string[] }> = [
  {
    category: 'Antibiotic (Schedule H / H1)',
    terms: [
      'amoxicillin', 'augmentin', 'moxikind', 'azithromycin', 'azithral', 'azee',
      'ciprofloxacin', 'ciplox', 'ofloxacin', 'ornidazole', 'cefixime', 'taxim',
      'zifi', 'cephalexin', 'doxycycline', 'metronidazole', 'flagyl', 'clindamycin',
      'levofloxacin', 'levoflox', 'linezolid', 'meropenem', 'ceftriaxone', 'monocef',
    ],
  },
  {
    category: 'Sedative / Sleep / Anxiety (Schedule H1 / X)',
    terms: [
      'alprazolam', 'alprax', 'restyl', 'clonazepam', 'clonotril', 'zapiz',
      'lorazepam', 'ativan', 'diazepam', 'valium', 'zolpidem', 'zolfresh',
      'nitrazepam', 'etizolam', 'etizola', 'midazolam',
    ],
  },
  {
    category: 'Strong Painkiller / Opioid / Neuropathic (Schedule H / H1)',
    terms: [
      'tramadol', 'ultracet', 'tapentadol', 'tydal', 'codeine', 'corex',
      'morphine', 'fentanyl', 'diclofenac', 'voveran', 'aceclofenac', 'zerodol',
      'ketorolac', 'ketorol', 'nimesulide', 'nise', 'etoricoxib', 'nucoxia',
      'pregabalin', 'gabapentin',
    ],
  },
  {
    category: 'Steroid (Schedule H)',
    terms: [
      'prednisolone', 'wysolone', 'omnacortil', 'methylprednisolone', 'medrol',
      'dexamethasone', 'dexona', 'betamethasone', 'betnesol', 'hydrocortisone',
      'deflazacort',
    ],
  },
  {
    category: 'Cardiac / Blood Pressure / Blood Thinner (Schedule H)',
    terms: [
      'amlodipine', 'amlong', 'stamlo', 'telmisartan', 'telma', 'atenolol',
      'metoprolol', 'betaloc', 'losartan', 'losar', 'ramipril', 'cardace',
      'atorvastatin', 'lipitor', 'atorva', 'rosuvastatin', 'rosuvas',
      'clopidogrel', 'clopilet', 'ecosprin', 'warfarin', 'nitroglycerin', 'sorbitrate',
    ],
  },
  {
    category: 'Diabetes / Insulin (Schedule H)',
    terms: [
      'metformin', 'glycomet', 'glimepiride', 'amaryl', 'sitagliptin', 'januvia',
      'insulin', 'lantus', 'novorapid', 'mixtard', 'huminsulin',
    ],
  },
  {
    category: 'Psychiatric / Anti-Seizure (Schedule H)',
    terms: [
      'sertraline', 'escitalopram', 'nexito', 'fluoxetine', 'paroxetine',
      'amitriptyline', 'risperidone', 'olanzapine', 'quetiapine',
      'levetiracetam', 'levera', 'phenytoin', 'eptoin', 'valproate', 'carbamazepine',
    ],
  },
  {
    category: 'High-Risk Hormonal / Retinoid (Schedule H)',
    terms: [
      'mifepristone', 'misoprostol', 'isotretinoin', 'sotret', 'sildenafil', 'tadalafil',
    ],
  },
];

function isOneEditAway(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
    } else {
      edits += 1;
      if (edits > 1) return false;
      if (a.length > b.length) i += 1;
      else if (b.length > a.length) j += 1;
      else {
        i += 1;
        j += 1;
      }
    }
  }

  if (i < a.length || j < b.length) edits += 1;
  return edits <= 1;
}

export function checkPrescriptionRequired(medicineInput: string): PrescriptionCheckResult {
  const normalized = medicineInput.toLowerCase().trim();
  if (normalized.length < 3) {
    return { requiresPrescription: false, matchedTerm: null, category: null };
  }

  const tokens = normalized.split(/[^a-z0-9]+/).filter((t) => t.length >= 3);

  for (const group of RESTRICTED_DRUG_GROUPS) {
    for (const term of group.terms) {
      if (normalized.includes(term)) {
        return {
          requiresPrescription: true,
          matchedTerm: term,
          category: group.category,
        };
      }

      if (term.length >= 6) {
        const fuzzyMatch = tokens.some(
          (token) => token.length >= 6 && isOneEditAway(token, term)
        );
        if (fuzzyMatch) {
          return {
            requiresPrescription: true,
            matchedTerm: term,
            category: group.category,
          };
        }
      }
    }
  }

  return { requiresPrescription: false, matchedTerm: null, category: null };
}

function compressImageToJpeg(file: File, maxWidth = 1200, quality = 0.82): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const width = Math.round(img.width * scale);
      const height = Math.round(img.height * scale);

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Image compression is not supported in this browser.'));
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Failed to process prescription photo.'));
            return;
          }
          resolve(blob);
        },
        'image/jpeg',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image file.'));
    };

    img.src = objectUrl;
  });
}

export async function uploadPrescriptionPhoto(file: File): Promise<string> {
  const compressedBlob = await compressImageToJpeg(file);
  const filePath = `rx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;

  const { error } = await supabase.storage
    .from('prescriptions')
    .upload(filePath, compressedBlob, {
      contentType: 'image/jpeg',
      upsert: false,
    });

  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  const { data } = supabase.storage.from('prescriptions').getPublicUrl(filePath);
  return data.publicUrl;
}