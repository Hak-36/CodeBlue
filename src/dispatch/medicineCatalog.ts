export interface MedicineSuggestion {
  id: string;
  brand: string;
  salt: string;
  category: string;
  aliases?: string[];
}

export const MEDICINE_CATALOG: MedicineSuggestion[] = [
  // Fever & Pain
  { id: 'dolo-650', brand: 'Dolo 650', salt: 'Paracetamol 650mg', category: 'Fever / Pain', aliases: ['calpol', 'crocin', 'pacimol'] },
  { id: 'calpol-500', brand: 'Calpol 500', salt: 'Paracetamol 500mg', category: 'Fever / Pain', aliases: ['crocin 500'] },
  { id: 'combiflam', brand: 'Combiflam', salt: 'Ibuprofen 400mg + Paracetamol 325mg', category: 'Pain / Fever' },
  { id: 'zerodol-sp', brand: 'Zerodol-SP', salt: 'Aceclofenac 100mg + Paracetamol 325mg + Serratiopeptidase 15mg', category: 'Pain / Swelling' },
  { id: 'voveran-50', brand: 'Voveran 50', salt: 'Diclofenac Sodium 50mg', category: 'Acute Pain' },
  { id: 'ultracet', brand: 'Ultracet', salt: 'Tramadol 37.5mg + Paracetamol 325mg', category: 'Severe Pain' },
  { id: 'meftal-spas', brand: 'Meftal-Spas', salt: 'Mefenamic Acid 250mg + Dicyclomine 10mg', category: 'Abdominal Cramps' },

  // Cardiac & Emergency Chest Pain
  { id: 'sorbitrate-5', brand: 'Sorbitrate 5mg', salt: 'Isosorbide Dinitrate 5mg', category: 'Cardiac / Angina' },
  { id: 'ecosprin-75', brand: 'Ecosprin 75', salt: 'Aspirin 75mg', category: 'Blood Thinner / Cardiac' },
  { id: 'ecosprin-150', brand: 'Ecosprin 150', salt: 'Aspirin 150mg', category: 'Blood Thinner / Cardiac' },
  { id: 'clopilet-75', brand: 'Clopilet 75', salt: 'Clopidogrel 75mg', category: 'Blood Thinner / Cardiac' },
  { id: 'telma-40', brand: 'Telma 40', salt: 'Telmisartan 40mg', category: 'Blood Pressure' },
  { id: 'amlong-5', brand: 'Amlong 5', salt: 'Amlodipine 5mg', category: 'Blood Pressure', aliases: ['stamlo 5'] },
  { id: 'atorva-10', brand: 'Atorva 10', salt: 'Atorvastatin 10mg', category: 'Cholesterol', aliases: ['lipitor'] },

  // Respiratory & Asthma
  { id: 'asthalin-inhaler', brand: 'Asthalin Inhaler', salt: 'Salbutamol 100mcg', category: 'Asthma / Breathing' },
  { id: 'budecort-200', brand: 'Budecort 200 Inhaler', salt: 'Budesonide 200mcg', category: 'Asthma / Respiratory' },
  { id: 'foracort-200', brand: 'Foracort 200 Inhaler', salt: 'Formoterol 6mcg + Budesonide 200mcg', category: 'Asthma / COPD' },
  { id: 'montair-lc', brand: 'Montair-LC', salt: 'Montelukast 10mg + Levocetirizine 5mg', category: 'Allergy / Wheezing', aliases: ['montek lc'] },
  { id: 'deriphyllin', brand: 'Deriphyllin Retard 150', salt: 'Etofylline + Theophylline 150mg', category: 'Breathing / Bronchodilator' },

  // Allergy & Steroids
  { id: 'cetirizine-10', brand: 'Cetzine 10', salt: 'Cetirizine 10mg', category: 'Allergy', aliases: ['okacet', 'zyrtec'] },
  { id: 'allegra-120', brand: 'Allegra 120', salt: 'Fexofenadine 120mg', category: 'Allergy' },
  { id: 'avil-25', brand: 'Avil 25', salt: 'Pheniramine Maleate 25mg', category: 'Acute Allergy' },
  { id: 'wysolone-10', brand: 'Wysolone 10', salt: 'Prednisolone 10mg', category: 'Steroid', aliases: ['omnacortil 10'] },
  { id: 'dexona', brand: 'Dexona 0.5mg', salt: 'Dexamethasone 0.5mg', category: 'Steroid' },

  // Antibiotics
  { id: 'augmentin-625', brand: 'Augmentin 625 Duo', salt: 'Amoxicillin 500mg + Clavulanic Acid 125mg', category: 'Antibiotic', aliases: ['moxikind cv 625', 'clavam 625'] },
  { id: 'azithral-500', brand: 'Azithral 500', salt: 'Azithromycin 500mg', category: 'Antibiotic', aliases: ['azee 500'] },
  { id: 'taxim-o-200', brand: 'Taxim-O 200', salt: 'Cefixime 200mg', category: 'Antibiotic', aliases: ['zifi 200'] },
  { id: 'ciplox-500', brand: 'Ciplox 500', salt: 'Ciprofloxacin 500mg', category: 'Antibiotic' },
  { id: 'norflox-tz', brand: 'Norflox-TZ', salt: 'Norfloxacin 400mg + Tinidazole 600mg', category: 'GI Infection' },
  { id: 'flagyl-400', brand: 'Flagyl 400', salt: 'Metronidazole 400mg', category: 'Antibiotic' },

  // Gastro, Acidity & Vomiting
  { id: 'pan-40', brand: 'Pan 40', salt: 'Pantoprazole 40mg', category: 'Acidity / Gastric', aliases: ['pantocid 40'] },
  { id: 'pan-d', brand: 'Pan-D', salt: 'Pantoprazole 40mg + Domperidone 30mg', category: 'Acidity / Nausea', aliases: ['pantocid dsr'] },
  { id: 'emeset-4', brand: 'Emeset 4', salt: 'Ondansetron 4mg', category: 'Vomiting / Nausea', aliases: ['vomikind 4', 'ondem 4'] },
  { id: 'electral-ors', brand: 'Electral Powder', salt: 'Oral Rehydration Salts (ORS)', category: 'Dehydration' },
  { id: 'digene', brand: 'Digene Gel / Tablet', salt: 'Magnesium Hydroxide + Simethicone', category: 'Antacid' },

  // Diabetes & Insulin
  { id: 'glycomet-500', brand: 'Glycomet 500', salt: 'Metformin 500mg', category: 'Diabetes' },
  { id: 'amaryl-1', brand: 'Amaryl 1mg', salt: 'Glimepiride 1mg', category: 'Diabetes' },
  { id: 'human-mixtard', brand: 'Human Mixtard 30/70', salt: 'Biphasic Isophane Insulin', category: 'Insulin / Diabetes' },
  { id: 'lantus', brand: 'Lantus SoloStar', salt: 'Insulin Glargine 100 IU/ml', category: 'Insulin / Diabetes' },

  // Anxiety, Sleep & Seizure
  { id: 'alprax-0.5', brand: 'Alprax 0.5', salt: 'Alprazolam 0.5mg', category: 'Anxiety / Sedative', aliases: ['restyl 0.5'] },
  { id: 'clonotril-0.5', brand: 'Clonotril 0.5', salt: 'Clonazepam 0.5mg', category: 'Anxiety / Seizure', aliases: ['zapiz 0.5'] },
  { id: 'levera-500', brand: 'Levera 500', salt: 'Levetiracetam 500mg', category: 'Anti-Seizure' },
];

function isCloseTypo(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 || a.length < 4 || b.length < 4) {
    return false;
  }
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

export function searchMedicines(query: string, limit = 5): MedicineSuggestion[] {
  const q = query.toLowerCase().trim();
  if (q.length < 2) return [];

  const queryTokens = q.split(/[^a-z0-9]+/).filter((t) => t.length >= 3);

  const scored = MEDICINE_CATALOG.map((item) => {
    const brandLower = item.brand.toLowerCase();
    const saltLower = item.salt.toLowerCase();
    const aliasesLower = (item.aliases ?? []).map((a) => a.toLowerCase());

    let score = 0;

    if (brandLower.startsWith(q)) score = 100;
    else if (saltLower.startsWith(q)) score = 90;
    else if (aliasesLower.some((a) => a.startsWith(q))) score = 85;
    else if (brandLower.includes(q)) score = 75;
    else if (saltLower.includes(q)) score = 65;
    else if (aliasesLower.some((a) => a.includes(q))) score = 60;
    else if (queryTokens.length > 0) {
      const targetWords = `${brandLower} ${saltLower} ${aliasesLower.join(' ')}`
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4);

      const hasFuzzyWord = queryTokens.some((qt) =>
        targetWords.some((tw) => isCloseTypo(qt, tw))
      );
      if (hasFuzzyWord) score = 45;
    }

    return { item, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((entry) => entry.item);
}

export function findExactBrandSalt(input: string): MedicineSuggestion | null {
  const normalized = input.toLowerCase().trim();
  if (!normalized) return null;

  for (const item of MEDICINE_CATALOG) {
    if (item.brand.toLowerCase() === normalized) return item;
    if (item.aliases?.some((a) => a.toLowerCase() === normalized)) return item;
  }
  return null;
}