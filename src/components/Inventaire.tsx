import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { argent, carte, champ, exporterCSV } from './commun';

export default function Inventaire({ produits, ventes, appros }: any) {
  const [inventaires, setInventaires] = useState<any[]>([]);
  const [comptes, setComptes] = useState<Record<string, string>>({});

  useEffect(() => onSnapshot(
    collection(db, 'inventaires'),
    (s) => setInventaires(s.docs.map(d => ({ id: d.id, ...d.data() }) as any).sort((a, b) => b.timestamp - a.timestamp)),
    (error) => console.error('Lecture des inventaires refusée :', error),
  ), []);

  const dernier = inventaires[0];
  const depuis = dernier?.timestamp || 0;
  const quantite = (liste: any[], nom: string) => liste
    .filter(x => x.produitNom === nom && x.timestamp > depuis)
    .reduce((a, x) => a + Number(x.quantite), 0);

  const lignes = produits.map((p: any) => {
    const vendu = quantite(ventes, p.nom);
    const appro = quantite(appros, p.nom);
    const reference = dernier?.lignes.find((l: any) => l.produitId === p.id);
    const initial = reference ? reference.reference : Number(p.quantite) - appro + vendu;
    const theorique = initial + appro - vendu;
    const saisie = comptes[p.id];
    const compte = saisie === undefined || saisie === '' ? null : Math.max(0, Math.floor(Number(saisie)));
    const ecart = compte === null ? null : compte - theorique;
    return {
      produitId: p.id as string, nom: p.nom as string, initial, appro, vendu, theorique,
      appli: Number(p.quantite), compte, ecart,
      valeur: ecart === null ? 0 : ecart * (Number(p.prixAchat) || 0),
    };
  });
  const comptees = lignes.filter((l: any) => l.compte !== null);
  const perte = comptees.reduce((a: number, l: any) => a + l.valeur, 0);

  const valider = () => {
    if (!comptees.length || !confirm(`Valider le comptage de ${comptees.length} produit(s) ? Le stock sera remplacé par les quantités comptées.`)) return;
    const lot = writeBatch(db);
    lot.set(doc(collection(db, 'inventaires')), {
      timestamp: Date.now(),
      date: new Date().toLocaleDateString('fr-FR'),
      // "reference" = stock initial du prochain inventaire
      lignes: lignes.map((l: any) => ({ ...l, reference: l.compte ?? l.theorique })),
    });
    comptees.forEach((l: any) => lot.update(doc(db, 'produits', l.produitId), { quantite: l.compte }));
    lot.commit().catch((error) => {
      console.error(error);
      alert('Inventaire refusé par la base de données (vérifiez les règles Firebase).');
    });
    setComptes({});
  };

  const exporter = (nom: string, liste: any[]) => exporterCSV(nom, [
    ['Produit', 'Stock initial', 'Approvisionnement', 'Vente', 'Théorique', 'Stock application', 'Compté', 'Écart', 'Valeur écart'],
    ...liste.map(l => [l.nom, l.initial, l.appro, l.vendu, l.theorique, l.appli, l.compte ?? '', l.ecart ?? '', l.valeur]),
  ]);
  const couleur = (n: number | null) => !n ? 'text-slate-300' : n < 0 ? 'text-red-400 font-bold' : 'text-orange-400 font-bold';

  return (
    <div className={carte}>
      <h2 className="text-sm uppercase tracking-wider text-slate-400 mb-2">Inventaire et écarts</h2>
      <p className="text-xs text-slate-500 mb-4">
        {dernier ? `Depuis le dernier inventaire du ${dernier.date}.` : 'Premier inventaire : le stock initial est estimé. Ce comptage servira de point de départ.'}
        {' '}Théorique = initial + approvisionnement − vente. Écart = compté − théorique.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-slate-400 text-left">
            <tr><th className="p-2">Produit</th><th>Initial</th><th>Appro.</th><th>Vente</th><th>Théorique</th><th>Appli</th><th>Compté</th><th>Écart</th><th>Valeur</th></tr>
          </thead>
          <tbody>
            {lignes.map((l: any) => (
              <tr key={l.produitId} className="border-t border-slate-800">
                <td className="p-2">{l.nom}</td><td>{l.initial}</td><td>{l.appro}</td><td>{l.vendu}</td><td>{l.theorique}</td>
                <td className={couleur(l.appli - l.theorique)}>{l.appli}</td>
                <td><input type="number" min="0" value={comptes[l.produitId] ?? ''} onChange={e => setComptes({ ...comptes, [l.produitId]: e.target.value })} className={`${champ} w-24`} /></td>
                <td className={couleur(l.ecart)}>{l.ecart ?? '—'}</td>
                <td className={couleur(l.ecart)}>{l.ecart === null ? '—' : argent(l.valeur)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-slate-300 my-3">Valeur nette des écarts (prix d'achat) : <b className={couleur(perte)}>{argent(perte)}</b></p>
      <div className="flex flex-wrap gap-3">
        <button onClick={valider} disabled={!comptees.length} className="bg-green-500 disabled:bg-slate-700 text-slate-900 font-bold px-4 py-2 rounded">Valider l'inventaire</button>
        <button onClick={() => exporter('inventaire', lignes)} className={champ}>Exporter (Excel)</button>
      </div>
      {inventaires.length > 0 && (
        <div className="mt-6">
          <h3 className="text-xs uppercase text-slate-500 mb-2">Inventaires précédents</h3>
          {inventaires.map(i => (
            <button key={i.id} onClick={() => exporter('inventaire_' + i.date.replace(/\//g, '-'), i.lignes)} className={`${champ} text-sm mr-2 mb-2`}>{i.date} ⬇</button>
          ))}
        </div>
      )}
    </div>
  );
}
