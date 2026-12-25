export const DEVISE = 'FC'; // à changer ici si besoin
export const nb = (n: number) => Number(n || 0).toLocaleString('fr-FR');
export const argent = (n: number) => `${nb(n)} ${DEVISE}`;
export const jourISO = (d: Date | number = new Date()) => new Date(d).toLocaleDateString('sv-SE');

export const carte = 'bg-slate-900 border border-slate-800 rounded-xl p-6 mb-6';
export const champ = 'bg-slate-800 border border-slate-700 rounded px-3 py-2 text-white';

export function exporterCSV(nom: string, lignes: (string | number)[][]) {
  const cellule = (x: string | number) => {
    let t = String(x ?? '');
    if (typeof x === 'string' && /^[=+\-@]/.test(t)) t = "'" + t; // pas de formule dans Excel
    return `"${t.replace(/"/g, '""')}"`;
  };
  const texte = '\ufeff' + lignes.map(l => l.map(cellule).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texte], { type: 'text/csv;charset=utf-8' }));
  a.download = `${nom}_${jourISO()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

// Jour ouvré = jour où au moins un employé a pointé son arrivée.
export function bilanPresences(employes: any[], pointages: any[], debut: string, fin: string) {
  const arrivees = pointages.filter(p => p.type === 'in' && p.timestamp)
    .sort((a, b) => a.timestamp - b.timestamp);
  const dansPeriode = arrivees.filter(p => jourISO(p.timestamp) >= debut && jourISO(p.timestamp) <= fin);
  const joursOuverts = [...new Set(dansPeriode.map(p => jourISO(p.timestamp)))];

  return employes.map(e => {
    const premier = arrivees.find(p => p.employe === e.nom);
    const attendus = premier ? joursOuverts.filter(j => j >= jourISO(premier.timestamp)) : joursOuverts;
    const parJour = new Map<string, any>(); // seule la première arrivée du jour compte
    dansPeriode.filter(p => p.employe === e.nom).forEach(p => {
      const j = jourISO(p.timestamp);
      if (!parJour.has(j)) parJour.set(j, p);
    });
    return {
      id: e.id as string,
      nom: e.nom as string,
      poste: e.poste as string,
      presences: parJour.size,
      retards: [...parJour.values()].filter(p => p.statut === 'Retard').length,
      absences: attendus.filter(j => !parJour.has(j)).length,
    };
  });
}
