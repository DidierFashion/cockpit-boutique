import { argent, bilanPresences, jourISO, nb } from './commun';

export default function TableauDeBord({ produits, ventes, depenses, employes, pointages }: any) {
  const auj = jourISO();
  const somme = (liste: any[], c: string, debut: string) => liste
    .filter(x => x.timestamp && jourISO(x.timestamp) >= debut)
    .reduce((a, x) => a + Number(x[c]), 0);
  const mois = auj.slice(0, 8) + '01';
  const presences = bilanPresences(employes, pointages, auj, auj);
  const total = (c: 'presences' | 'retards' | 'absences') => presences.reduce((a, l) => a + l[c], 0);
  const faible = produits.filter((p: any) => Number(p.quantite) < 5);

  const cartes = [
    ['Ventes du jour', argent(somme(ventes, 'total', auj)), 'text-green-400'],
    ['Dépenses du jour', argent(somme(depenses, 'montant', auj)), 'text-red-400'],
    ['Ventes du mois', argent(somme(ventes, 'total', mois)), 'text-green-400'],
    ['Ventes − dépenses (mois)', argent(somme(ventes, 'total', mois) - somme(depenses, 'montant', mois)), 'text-cyan-400'],
    ['Valeur du stock', argent(produits.reduce((a: number, p: any) => a + Number(p.prix) * Number(p.quantite), 0)), 'text-cyan-400'],
    ['Stock faible (< 5)', nb(faible.length), 'text-orange-400'],
    ["Présents aujourd'hui", nb(total('presences')), 'text-green-400'],
    ['Absents / Retards', `${total('absences')} / ${total('retards')}`, 'text-orange-400'],
  ];

  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {cartes.map(([titre, valeur, couleur]) => (
          <div key={titre} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-400 uppercase">{titre}</p>
            <p className={`text-2xl font-bold ${couleur}`}>{valeur}</p>
          </div>
        ))}
      </div>
      {faible.length > 0 && (
        <p className="bg-orange-500/10 border border-orange-500/30 text-orange-400 rounded-lg p-3 mb-6 text-sm">
          À réapprovisionner : {faible.map((p: any) => `${p.nom} (${p.quantite})`).join(', ')}
        </p>
      )}
    </>
  );
}
